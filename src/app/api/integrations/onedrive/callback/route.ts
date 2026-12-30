import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { exchangeOneDriveCode, ONEDRIVE_STATE_COOKIE, ONEDRIVE_VERIFIER_COOKIE, saveOneDriveConnection, verifyOneDriveState } from "@/lib/onedrive";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || url.origin;
  const destination = new URL("/app/configuracoes", appUrl);
  try {
    const cookieStore = await cookies();
    const state = cookieStore.get(ONEDRIVE_STATE_COOKIE)?.value;
    const verifier = cookieStore.get(ONEDRIVE_VERIFIER_COOKIE)?.value;
    const code = url.searchParams.get("code");
    if (!state || !verifier || !code || url.searchParams.get("state") !== state) throw new Error("OAUTH_STATE_INVALID");
    const statePayload = verifyOneDriveState(state);
    const redirectUri = process.env.ONEDRIVE_REDIRECT_URI;
    if (!redirectUri) throw new Error("ONEDRIVE_REDIRECT_URI não configurada");
    const token = await exchangeOneDriveCode(code, redirectUri, verifier);
    await saveOneDriveConnection(statePayload.userId, token);
    destination.searchParams.set("onedrive", "connected");
  } catch (error) {
    console.error("[onedrive/callback]", error instanceof Error ? error.message : error);
    destination.searchParams.set("onedrive", "error");
  }
  const response = NextResponse.redirect(destination);
  response.cookies.delete(ONEDRIVE_STATE_COOKIE);
  response.cookies.delete(ONEDRIVE_VERIFIER_COOKIE);
  return response;
}
