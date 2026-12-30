import { z } from "zod";
import { getPool } from "@/db";
import { requireNotesStorageSession as requireRegisteredDevice } from "@/lib/auth";
import { isInlineNotebookMaterial } from "@/lib/notebook-materials";
import { oneDriveDownloadUrl } from "@/lib/onedrive";

function disposition(name: string, download: boolean) { const safe = name.replace(/["\r\n]/g, "_"); return `${download ? "attachment" : "inline"}; filename="${safe}"; filename*=UTF-8''${encodeURIComponent(name)}`; }
type ContentRow = { file_data: Buffer | null; mime_type: string; display_name: string; size_bytes: number; sha256: string | null; storage_backend: string; storage_key: string | null; updated_at: Date };

function parseRange(value: string, total: number) {
  const match = value.match(/^bytes=(\d*)-(\d*)$/);
  if (!match || (!match[1] && !match[2]) || total <= 0) return null;
  let start: number; let end: number;
  if (!match[1]) { const suffix = Number(match[2]); if (!Number.isInteger(suffix) || suffix <= 0) return null; start = Math.max(0, total - suffix); end = total - 1; }
  else { start = Number(match[1]); end = match[2] ? Number(match[2]) : total - 1; }
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start >= total || end < start) return null;
  return { start, end: Math.min(end, total - 1) };
}

function contentHeaders(row: ContentRow, total: number, download: boolean) {
  const forceDownload = download || !isInlineNotebookMaterial(row.mime_type);
  return { "content-type": row.mime_type, "content-length": String(total), "accept-ranges": "bytes", "content-disposition": disposition(row.display_name, forceDownload), "cache-control": "private, max-age=3600", "etag": `"${row.sha256 || `${total}-${row.updated_at.getTime()}`}"`, "last-modified": row.updated_at.toUTCString(), "x-content-type-options": "nosniff", "content-security-policy": "sandbox; default-src 'none'" };
}

async function findContent(id: string, userId: string, includeBytes: boolean) {
  const dataColumn = includeBytes ? `COALESCE(object.file_data,file.file_data)` : `NULL::bytea`;
  const result = await getPool().query<ContentRow>(`SELECT ${dataColumn} AS file_data,file.mime_type,file.display_name,file.size_bytes,file.sha256,COALESCE(object.storage_backend,'postgres') storage_backend,object.storage_key,file.updated_at FROM notebook_material_files file LEFT JOIN notebook_material_objects object ON object.id=file.object_id WHERE file.id=$1 AND file.user_id=$2 AND file.deleted_at IS NULL`, [id, userId]);
  return result.rows[0] || null;
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireRegisteredDevice(); const { id } = await context.params; z.string().uuid().parse(id);
    const row = await findContent(id, session.userId, true); if (!row) return new Response(null, { status: 404 });
    if (row.storage_backend === "onedrive" && row.storage_key) {
      const rangeHeader = request.headers.get("range");
      const download = new URL(request.url).searchParams.get("download") === "1";
      const upstream = await fetch(await oneDriveDownloadUrl(session.userId, row.storage_key), {
        headers: rangeHeader ? { range: rangeHeader } : undefined,
        cache: "no-store",
      });
      if (!upstream.ok) return new Response(null, { status: 502 });
      const headers = contentHeaders(row, row.size_bytes, download);
      headers["content-length"] = upstream.headers.get("content-length") || String(row.size_bytes);
      const contentRange = upstream.headers.get("content-range");
      return new Response(upstream.body, {
        status: upstream.status,
        headers: { ...headers, ...(contentRange ? { "content-range": contentRange } : {}) },
      });
    }
    if (row.storage_backend !== "postgres") return Response.json({ error: "O provedor externo deste arquivo não está configurado." }, { status: 503 });
    const bytes = row.file_data; if (!bytes) return new Response(null, { status: 404 });
    const total = bytes.length; const rangeHeader = request.headers.get("range"); const download = new URL(request.url).searchParams.get("download") === "1"; const headers = contentHeaders(row, total, download);
    if (request.headers.get("if-none-match") === headers.etag) return new Response(null, { status: 304, headers });
    if (rangeHeader) { const range = parseRange(rangeHeader, total); if (!range) return new Response(null, { status: 416, headers: { ...headers, "content-range": `bytes */${total}`, "content-length": "0" } }); const slice = bytes.subarray(range.start, range.end + 1); return new Response(new Uint8Array(slice), { status: 206, headers: { ...headers, "content-length": String(slice.length), "content-range": `bytes ${range.start}-${range.end}/${total}` } }); }
    return new Response(new Uint8Array(bytes), { headers });
  } catch (error) { const unauthorized = error instanceof Error && /sess|device|access|auth/i.test(error.message); console.error("[notes/material-content] não foi possível servir o arquivo", error); return new Response(null, { status: unauthorized ? 401 : 500 }); }
}

export async function HEAD(_: Request, context: { params: Promise<{ id: string }> }) {
  try { const session = await requireRegisteredDevice(); const { id } = await context.params; z.string().uuid().parse(id); const row = await findContent(id, session.userId, false); if (!row) return new Response(null, { status: 404 }); return new Response(null, { headers: contentHeaders(row, row.size_bytes, false) }); }
  catch (error) { const unauthorized = error instanceof Error && /sess|device|access|auth/i.test(error.message); return new Response(null, { status: unauthorized ? 401 : 500 }); }
}
