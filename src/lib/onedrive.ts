import "server-only";

import { createHash, createHmac, createSign, randomUUID, timingSafeEqual } from "node:crypto";
import { getPool } from "@/db";
import { decryptOneDriveRefreshToken, encryptOneDriveRefreshToken } from "@/lib/crypto";
import { safeOneDriveItemName } from "@/lib/notebook-materials";

const GRAPH_ROOT = "https://graph.microsoft.com/v1.0";
export const ONEDRIVE_SCOPES = "openid profile offline_access User.Read Files.ReadWrite.AppFolder";
export const ONEDRIVE_CHUNK_BYTES = 3_276_800;
export const ONEDRIVE_STATE_COOKIE = "campus_rural_onedrive_state";
export const ONEDRIVE_VERIFIER_COOKIE = "campus_rural_onedrive_verifier";

type TokenResponse = { access_token: string; refresh_token?: string; expires_in?: number; scope?: string; error?: string; error_description?: string };
type ConnectionRow = {
  tenant_id: string; microsoft_user_id: string; email: string | null; display_name: string | null; drive_id: string;
  refresh_token_ciphertext: string; refresh_token_iv: string; refresh_token_auth_tag: string; scope: string;
};
type UploadTokenPayload = { uploadUrl: string; userId: string; parentId: string; fileName: string; sizeBytes: number; exp: number };
type OAuthStatePayload = { nonce: string; userId: string; exp: number };
type CachedAccessToken = { value: string; expiresAt: number };

const accessTokenCache = new Map<string, CachedAccessToken>();
const refreshInFlight = new Map<string, Promise<string>>();

function requiredEnv(name: "ONEDRIVE_TENANT_ID" | "ONEDRIVE_CLIENT_ID" | "ONEDRIVE_CLIENT_PRIVATE_KEY" | "ONEDRIVE_CERT_THUMBPRINT" | "DEVICE_COOKIE_SECRET") {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} não configurada`);
  return value;
}

function base64url(value: Buffer | string) {
  return Buffer.from(value).toString("base64url");
}

function oneDriveStateKey() {
  return createHash("sha256").update(`onedrive-state:${requiredEnv("DEVICE_COOKIE_SECRET")}`).digest();
}

export function createOneDriveState(userId: string, nonce: string) {
  const encoded = base64url(JSON.stringify({ nonce, userId, exp: Math.floor(Date.now() / 1000) + 10 * 60 } satisfies OAuthStatePayload));
  const signature = createHmac("sha256", oneDriveStateKey()).update(encoded).digest("base64url");
  return `${encoded}.${signature}`;
}

export function verifyOneDriveState(value: string) {
  const [encoded, signature] = value.split(".");
  if (!encoded || !signature) throw new Error("OAUTH_STATE_INVALID");
  const expected = createHmac("sha256", oneDriveStateKey()).update(encoded).digest();
  const received = Buffer.from(signature, "base64url");
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) throw new Error("OAUTH_STATE_INVALID");
  const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as OAuthStatePayload;
  if (!payload.userId || !payload.nonce || payload.exp < Math.floor(Date.now() / 1000)) throw new Error("OAUTH_STATE_INVALID");
  return payload;
}

function tokenEndpoint() {
  return `https://login.microsoftonline.com/${requiredEnv("ONEDRIVE_TENANT_ID")}/oauth2/v2.0/token`;
}

function privateKey() {
  return requiredEnv("ONEDRIVE_CLIENT_PRIVATE_KEY").replace(/\\n/g, "\n");
}

function clientAssertion() {
  const clientId = requiredEnv("ONEDRIVE_CLIENT_ID");
  const now = Math.floor(Date.now() / 1000);
  const thumbprint = requiredEnv("ONEDRIVE_CERT_THUMBPRINT").replace(/[^a-f0-9]/gi, "");
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT", x5t: base64url(Buffer.from(thumbprint, "hex")) }));
  const payload = base64url(JSON.stringify({ aud: tokenEndpoint(), exp: now + 600, iss: clientId, jti: randomUUID(), nbf: now - 60, sub: clientId }));
  const unsigned = `${header}.${payload}`;
  const signer = createSign("RSA-SHA256"); signer.update(unsigned); signer.end();
  return `${unsigned}.${base64url(signer.sign(privateKey()))}`;
}

async function tokenRequest(fields: Record<string, string>) {
  const body = new URLSearchParams({
    client_id: requiredEnv("ONEDRIVE_CLIENT_ID"),
    client_assertion_type: "urn:ietf:params:oauth:client-assertion-type:jwt-bearer",
    client_assertion: clientAssertion(),
    ...fields,
  });
  const response = await fetch(tokenEndpoint(), { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body, cache: "no-store", signal: AbortSignal.timeout(20_000) });
  const data = await response.json() as TokenResponse;
  if (!response.ok || !data.access_token) throw new Error(data.error_description || data.error || "Falha ao autenticar no OneDrive");
  return data;
}

export function oneDriveAuthorizeUrl(redirectUri: string, state: string, codeChallenge: string) {
  const url = new URL(`https://login.microsoftonline.com/${requiredEnv("ONEDRIVE_TENANT_ID")}/oauth2/v2.0/authorize`);
  url.search = new URLSearchParams({ client_id: requiredEnv("ONEDRIVE_CLIENT_ID"), response_type: "code", redirect_uri: redirectUri, response_mode: "query", scope: ONEDRIVE_SCOPES, state, code_challenge: codeChallenge, code_challenge_method: "S256", prompt: "select_account" }).toString();
  return url;
}

export async function exchangeOneDriveCode(code: string, redirectUri: string, codeVerifier: string) {
  return tokenRequest({ grant_type: "authorization_code", code, redirect_uri: redirectUri, code_verifier: codeVerifier, scope: ONEDRIVE_SCOPES });
}

export async function saveOneDriveConnection(userId: string, token: TokenResponse) {
  if (!token.refresh_token) throw new Error("O OneDrive não retornou autorização renovável");
  const [profileResponse, appRootResponse] = await Promise.all([
    fetch(`${GRAPH_ROOT}/me?$select=id,displayName,mail,userPrincipalName`, { headers: { authorization: `Bearer ${token.access_token}` }, cache: "no-store" }),
    fetch(`${GRAPH_ROOT}/me/drive/special/approot?$select=id,parentReference`, { headers: { authorization: `Bearer ${token.access_token}` }, cache: "no-store" }),
  ]);
  if (!profileResponse.ok || !appRootResponse.ok) throw new Error(`Não foi possível validar a conta do OneDrive (perfil ${profileResponse.status}, pasta ${appRootResponse.status})`);
  const profile = await profileResponse.json() as { id: string; displayName?: string; mail?: string; userPrincipalName?: string };
  const appRoot = await appRootResponse.json() as { id: string; parentReference?: { driveId?: string } };
  const driveId = appRoot.parentReference?.driveId;
  if (!driveId) throw new Error("O OneDrive não informou o drive da pasta do aplicativo");
  const encrypted = encryptOneDriveRefreshToken(token.refresh_token, userId);
  await getPool().query(
    `INSERT INTO onedrive_connections (user_id,tenant_id,microsoft_user_id,email,display_name,drive_id,refresh_token_ciphertext,refresh_token_iv,refresh_token_auth_tag,scope)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
     ON CONFLICT (user_id) DO UPDATE SET tenant_id=EXCLUDED.tenant_id,microsoft_user_id=EXCLUDED.microsoft_user_id,email=EXCLUDED.email,display_name=EXCLUDED.display_name,drive_id=EXCLUDED.drive_id,refresh_token_ciphertext=EXCLUDED.refresh_token_ciphertext,refresh_token_iv=EXCLUDED.refresh_token_iv,refresh_token_auth_tag=EXCLUDED.refresh_token_auth_tag,scope=EXCLUDED.scope,updated_at=now()`,
    [userId, requiredEnv("ONEDRIVE_TENANT_ID"), profile.id, profile.mail || profile.userPrincipalName || null, profile.displayName || null, driveId, encrypted.ciphertext, encrypted.iv, encrypted.authTag, token.scope || ONEDRIVE_SCOPES],
  );
}

export async function getOneDriveConnection(userId: string) {
  const result = await getPool().query<ConnectionRow>(`SELECT tenant_id,microsoft_user_id,email,display_name,drive_id,refresh_token_ciphertext,refresh_token_iv,refresh_token_auth_tag,scope FROM onedrive_connections WHERE user_id=$1`, [userId]);
  return result.rows[0] || null;
}

export async function getOneDriveAccessToken(userId: string) {
  const cached = accessTokenCache.get(userId);
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached.value;
  const activeRefresh = refreshInFlight.get(userId);
  if (activeRefresh) return activeRefresh;
  const refresh = (async () => {
    const connection = await getOneDriveConnection(userId);
    if (!connection) throw new Error("ONEDRIVE_NOT_CONNECTED");
    const refreshToken = decryptOneDriveRefreshToken({ ciphertext: connection.refresh_token_ciphertext, iv: connection.refresh_token_iv, authTag: connection.refresh_token_auth_tag }, userId);
    const token = await tokenRequest({ grant_type: "refresh_token", refresh_token: refreshToken, scope: ONEDRIVE_SCOPES });
    if (token.refresh_token && token.refresh_token !== refreshToken) {
      const encrypted = encryptOneDriveRefreshToken(token.refresh_token, userId);
      await getPool().query(`UPDATE onedrive_connections SET refresh_token_ciphertext=$2,refresh_token_iv=$3,refresh_token_auth_tag=$4,scope=$5,updated_at=now() WHERE user_id=$1`, [userId, encrypted.ciphertext, encrypted.iv, encrypted.authTag, token.scope || connection.scope]);
    }
    accessTokenCache.set(userId, { value: token.access_token, expiresAt: Date.now() + Math.max(5 * 60, token.expires_in || 3600) * 1000 });
    return token.access_token;
  })();
  refreshInFlight.set(userId, refresh);
  try { return await refresh; } finally { refreshInFlight.delete(userId); }
}

async function graphJsonWithToken<T>(accessToken: string, path: string, init?: RequestInit) {
  let lastStatus = 500; let lastDetail = "";
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const response = await fetch(`${GRAPH_ROOT}${path}`, { ...init, headers: { authorization: `Bearer ${accessToken}`, "content-type": "application/json", ...init?.headers }, cache: "no-store", signal: AbortSignal.timeout(20_000) });
    if (response.ok) return response.json() as Promise<T>;
    lastStatus = response.status; lastDetail = await response.text().catch(() => "");
    if (response.status !== 429 && response.status < 500) break;
    const retryAfter = Number(response.headers.get("retry-after"));
    await new Promise((resolve) => setTimeout(resolve, Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 5_000) : 350 * (attempt + 1)));
  }
  throw new Error(`Microsoft Graph respondeu ${lastStatus}${lastDetail ? `: ${lastDetail.slice(0, 500)}` : ""}`);
}

async function graphJson<T>(userId: string, path: string, init?: RequestInit) {
  return graphJsonWithToken<T>(await getOneDriveAccessToken(userId), path, init);
}

export async function deleteOneDriveAppFolder(userId: string) {
  const connection = await getOneDriveConnection(userId);
  if (!connection) return;
  const accessToken = await getOneDriveAccessToken(userId);
  const rootResponse = await fetch(`${GRAPH_ROOT}/me/drive/special/approot?$select=id`, {
    headers: { authorization: `Bearer ${accessToken}` }, cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  if (rootResponse.status === 404) return;
  if (!rootResponse.ok) throw new Error("ONEDRIVE_APPROOT_LOOKUP_FAILED");
  const root = await rootResponse.json() as { id?: string };
  if (!root.id) throw new Error("ONEDRIVE_APPROOT_INVALID");
  const deleted = await fetch(`${GRAPH_ROOT}/me/drive/items/${encodeURIComponent(root.id)}`, {
    method: "DELETE", headers: { authorization: `Bearer ${accessToken}` },
    cache: "no-store", signal: AbortSignal.timeout(20_000),
  });
  if (!deleted.ok && deleted.status !== 404) throw new Error("ONEDRIVE_APPROOT_DELETE_FAILED");
  accessTokenCache.delete(userId);
}
export async function validateOneDriveConnection(userId: string) {
  const appRoot = await graphJson<{ id: string; name?: string; parentReference?: { driveId?: string } }>(userId, "/me/drive/special/approot?$select=id,name,parentReference");
  if (!appRoot.id) throw new Error("ONEDRIVE_APPROOT_UNAVAILABLE");
  return { driveId: appRoot.parentReference?.driveId || null, folderName: appRoot.name || null };
}

async function ensureFolder(accessToken: string, parentId: string, name: string) {
  const safeName = safeOneDriveItemName(name);
  const children = await graphJsonWithToken<{ value: Array<{ id: string; name: string; folder?: unknown }> }>(accessToken, `/me/drive/items/${encodeURIComponent(parentId)}/children?$select=id,name,folder&$top=200`);
  const existing = children.value.find((item) => item.folder && item.name.localeCompare(safeName, undefined, { sensitivity: "accent" }) === 0);
  if (existing) return existing.id;
  return (await graphJsonWithToken<{ id: string }>(accessToken, `/me/drive/items/${encodeURIComponent(parentId)}/children`, { method: "POST", body: JSON.stringify({ name: safeName, folder: {}, "@microsoft.graph.conflictBehavior": "rename" }) })).id;
}

async function materialFolder(userId: string, input: { courseCode: string; courseName: string; period: string; kind?: "recording" | "material"; folderName?: string }) {
  const accessToken = await getOneDriveAccessToken(userId);
  const appRoot = await graphJsonWithToken<{ id: string }>(accessToken, "/me/drive/special/approot?$select=id");
  const notebooksId = await ensureFolder(accessToken, appRoot.id, "Cadernos");
  const courseId = await ensureFolder(accessToken, notebooksId, `${input.period} - ${input.courseCode} - ${input.courseName}`);
  let targetId = await ensureFolder(accessToken, courseId, input.kind === "material" ? "Materiais" : "Gravações");
  if (input.kind === "material" && input.folderName) targetId = await ensureFolder(accessToken, targetId, input.folderName);
  return { targetId, accessToken };
}

export async function createOneDriveUploadSession(userId: string, input: { fileName: string; sizeBytes: number; courseCode: string; courseName: string; period: string; kind?: "recording" | "material"; folderName?: string }) {
  const { targetId, accessToken } = await materialFolder(userId, input);
  const fileName = safeOneDriveItemName(input.fileName);
  const session = await graphJsonWithToken<{ uploadUrl: string; expirationDateTime: string }>(accessToken, `/me/drive/items/${encodeURIComponent(targetId)}:/${encodeURIComponent(fileName)}:/createUploadSession`, { method: "POST", body: JSON.stringify({ item: { "@microsoft.graph.conflictBehavior": "rename" } }) });
  const exp = Math.min(Math.floor(new Date(session.expirationDateTime).getTime() / 1000), Math.floor(Date.now() / 1000) + 60 * 60 * 24);
  return { uploadToken: signUploadToken({ uploadUrl: session.uploadUrl, userId, parentId: targetId, fileName, sizeBytes: input.sizeBytes, exp }), chunkBytes: ONEDRIVE_CHUNK_BYTES, expirationDateTime: session.expirationDateTime };
}

export async function uploadOneDriveBytes(userId: string, input: {
  fileName: string;
  bytes: Uint8Array;
  mimeType: string;
  courseCode: string;
  courseName: string;
  period: string;
  folderName?: string;
}) {
  const { targetId, accessToken } = await materialFolder(userId, { ...input, kind: "material" });
  const fileName = safeOneDriveItemName(input.fileName);
  const response = await fetch(`${GRAPH_ROOT}/me/drive/items/${encodeURIComponent(targetId)}:/${encodeURIComponent(fileName)}:/content`, {
    method: "PUT",
    headers: { authorization: `Bearer ${accessToken}`, "content-type": input.mimeType },
    body: Buffer.from(input.bytes),
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`O OneDrive recusou o arquivo (${response.status})${detail ? `: ${detail.slice(0, 500)}` : ""}`);
  }
  const uploaded = await response.json() as { id?: string; name?: string; size?: number; file?: { mimeType?: string } };
  if (!uploaded.id || !uploaded.name || typeof uploaded.size !== "number") throw new Error("O OneDrive não confirmou o arquivo enviado.");
  return uploaded as { id: string; name: string; size: number; file?: { mimeType?: string } };
}

function uploadTokenSecret() {
  return createHash("sha256").update(`onedrive-upload:${requiredEnv("DEVICE_COOKIE_SECRET")}`).digest();
}

export function signUploadToken(payload: UploadTokenPayload) {
  const encoded = base64url(JSON.stringify(payload));
  const signature = createHmac("sha256", uploadTokenSecret()).update(encoded).digest("base64url");
  return `${encoded}.${signature}`;
}

export function verifyUploadToken(token: string, userId: string) {
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) throw new Error("UPLOAD_TOKEN_INVALID");
  const expected = createHmac("sha256", uploadTokenSecret()).update(encoded).digest();
  const received = Buffer.from(signature, "base64url");
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) throw new Error("UPLOAD_TOKEN_INVALID");
  const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as UploadTokenPayload;
  if (payload.userId !== userId || payload.exp < Math.floor(Date.now() / 1000)) throw new Error("UPLOAD_TOKEN_EXPIRED");
  return payload;
}

export async function verifyUploadedItem(userId: string, itemId: string, upload: UploadTokenPayload) {
  const item = await graphJson<{ id: string; name: string; size: number; parentReference?: { id?: string }; file?: { mimeType?: string } }>(userId, `/me/drive/items/${encodeURIComponent(itemId)}?$select=id,name,size,parentReference,file`);
  if (item.parentReference?.id !== upload.parentId || item.size !== upload.sizeBytes) throw new Error("UPLOAD_ITEM_MISMATCH");
  return item;
}

export async function resolveUploadedItem(userId: string, upload: UploadTokenPayload) {
  const accessToken = await getOneDriveAccessToken(userId);
  const response = await fetch(`${GRAPH_ROOT}/me/drive/items/${encodeURIComponent(upload.parentId)}/children?$select=id,name,size,parentReference,file&$top=200`, {
    headers: { authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!response.ok) throw new Error("UPLOAD_ITEM_LOOKUP_FAILED");
  const data = await response.json() as { value?: Array<{ id: string; name: string; size: number; parentReference?: { id?: string }; file?: { mimeType?: string } }> };
  const exact = data.value?.find((item) => item.name === upload.fileName && item.size === upload.sizeBytes);
  if (!exact) throw new Error("UPLOAD_ITEM_NOT_READY");
  return exact;
}

export async function oneDriveDownloadUrl(userId: string, itemId: string) {
  const accessToken = await getOneDriveAccessToken(userId);
  const response = await fetch(`${GRAPH_ROOT}/me/drive/items/${encodeURIComponent(itemId)}/content`, { headers: { authorization: `Bearer ${accessToken}` }, redirect: "manual", cache: "no-store" });
  const location = response.headers.get("location");
  if (![301, 302, 303, 307, 308].includes(response.status) || !location) throw new Error("ONEDRIVE_DOWNLOAD_FAILED");
  return location;
}

export async function oneDriveFilePrefix(userId: string, itemId: string, length = 8192) {
  const url = await oneDriveDownloadUrl(userId, itemId);
  const response = await fetch(url, { headers: { range: `bytes=0-${length - 1}` }, cache: "no-store" });
  if (!response.ok) throw new Error("ONEDRIVE_READ_FAILED");
  const bytes = new Uint8Array(await response.arrayBuffer());
  return bytes.slice(0, length);
}
