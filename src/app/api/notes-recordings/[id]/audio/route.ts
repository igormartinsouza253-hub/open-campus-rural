import { z } from "zod";
import { getPool } from "@/db";
import { requireNotesStorageSession as requireRegisteredDevice } from "@/lib/auth";
import { oneDriveDownloadUrl } from "@/lib/onedrive";
import { isAuthError } from "@/lib/api-helpers";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireRegisteredDevice(); const { id } = await context.params; z.string().uuid().parse(id);
    const result = await getPool().query<{ audio_data: Buffer | null; mime_type: string; file_name: string; storage_backend: string; storage_key: string | null }>(`SELECT COALESCE(object.file_data,recording.audio_data) audio_data,recording.mime_type,recording.file_name,COALESCE(object.storage_backend,'postgres') storage_backend,object.storage_key FROM lecture_recordings recording LEFT JOIN notebook_material_objects object ON object.id=recording.object_id WHERE recording.id = $1 AND recording.user_id = $2`, [id, session.userId]);
    const row = result.rows[0]; if (!row) return new Response(null, { status: 404 });
    if (row.storage_backend === "onedrive" && row.storage_key) return Response.redirect(await oneDriveDownloadUrl(session.userId, row.storage_key), 302);
    if (!row.audio_data) return new Response(null, { status: 404 }); const total = row.audio_data.length; const range = request.headers.get("range");
    if (range) { const match = range.match(/^bytes=(\d*)-(\d*)$/); const start = match?.[1] ? Number(match[1]) : Math.max(0, total - Number(match?.[2] || 0)); const end = Math.min(match?.[1] && match?.[2] ? Number(match[2]) : total - 1, total - 1); if (!match || !Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start >= total || end < start) return new Response(null, { status: 416, headers: { "content-range": `bytes */${total}` } }); const slice = row.audio_data.subarray(start, end + 1); const body = new Uint8Array(slice.length); body.set(slice); return new Response(body, { status: 206, headers: { "content-type": row.mime_type, "content-length": String(body.length), "content-range": `bytes ${start}-${end}/${total}`, "accept-ranges": "bytes", "cache-control": "private, max-age=3600", "x-content-type-options": "nosniff" } }); }
    const body = new Uint8Array(row.audio_data.length); body.set(row.audio_data); return new Response(body, { headers: { "content-type": row.mime_type, "content-length": String(total), "content-disposition": `inline; filename="${row.file_name.replace(/["\r\n]/g, "_")}"`, "accept-ranges": "bytes", "cache-control": "private, max-age=3600", "x-content-type-options": "nosniff" } });
  } catch (error) { return new Response(null, { status: isAuthError(error) ? 401 : error instanceof z.ZodError ? 400 : 500 }); }
}
