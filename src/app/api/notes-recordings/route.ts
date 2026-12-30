import { z } from "zod";
import { createHash } from "node:crypto";
import { getPool } from "@/db";
import { requireAppUser } from "@/lib/auth";
import { canonicalNotebookMaterialMime } from "@/lib/notebook-materials";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { hasUserStorageQuota } from "@/lib/storage-quota";
import { handleApiError, isAuthError } from "@/lib/api-helpers";

export const maxDuration = 60;

const querySchema = z.object({ noteId: z.string().min(1).max(160) });

type RecordingRow = {
  id: string; note_id: string; course_code: string; course_name: string; period: string; lesson_label: string | null;
  title: string; file_name: string; mime_type: string; size_bytes: number; duration_seconds: number; transcript: string;
  summary: string; status: string; created_at: Date; updated_at: Date;
};

function serialize(row: RecordingRow) {
  return { id: row.id, noteId: row.note_id, courseCode: row.course_code, courseName: row.course_name, period: row.period, lessonLabel: row.lesson_label || undefined, title: row.title, fileName: row.file_name, mimeType: row.mime_type, sizeBytes: row.size_bytes, durationSeconds: row.duration_seconds, transcript: row.transcript, summary: row.summary, status: row.status, createdAt: row.created_at.toISOString(), updatedAt: row.updated_at.toISOString() };
}

export async function GET(request: Request) {
  try {
    const session = await requireAppUser();
    const { noteId } = querySchema.parse(Object.fromEntries(new URL(request.url).searchParams));
    const result = await getPool().query<RecordingRow>(`SELECT id, note_id, course_code, course_name, period, lesson_label, title, file_name, mime_type, size_bytes, duration_seconds, transcript, summary, status, created_at, updated_at FROM lecture_recordings WHERE user_id = $1 AND note_id = $2 ORDER BY created_at DESC`, [session.userId, noteId]);
    return Response.json({ recordings: result.rows.map(serialize) });
  } catch (error) {
    return handleApiError(error, "Não foi possível carregar as gravações.");
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireAppUser();
    const limit = checkRateLimit(`recordings:upload:${session.userId}`, { limit: 15, windowMs: 60_000 });
    if (!limit.ok) return rateLimitResponse(limit.retryAfterSeconds);
    const form = await request.formData();
    const audio = form.get("audio");
    if (!(audio instanceof File) || !audio.type.startsWith("audio/")) return Response.json({ error: "Arquivo de áudio inválido." }, { status: 400 });
    if (audio.size > 80 * 1024 * 1024) return Response.json({ error: "A gravação excede 80 MB. Divida a aula em duas partes." }, { status: 413 });
    if (!(await hasUserStorageQuota(session.userId, audio.size))) {
      return Response.json({ error: "Sua cota de armazenamento de 250 MB foi atingida. Remova arquivos ou gravações antigas." }, { status: 413 });
    }
    const fields = z.object({ noteId: z.string().min(1).max(160), courseCode: z.string().min(1).max(40), courseName: z.string().min(1).max(240), period: z.string().min(1).max(20), lessonLabel: z.string().max(240).optional(), title: z.string().min(1).max(240), durationSeconds: z.coerce.number().int().min(0).max(24 * 60 * 60) }).parse(Object.fromEntries([...form.entries()].filter(([, value]) => typeof value === "string")));
    const bytes = Buffer.from(await audio.arrayBuffer()); const mimeType = canonicalNotebookMaterialMime(audio.name, audio.type, bytes);
    if (!mimeType?.startsWith("audio/")) return Response.json({ error: "O conteúdo da gravação não corresponde a um áudio permitido." }, { status: 415 });
    const sha256 = createHash("sha256").update(bytes).digest("hex"); const client = await getPool().connect();
    try { await client.query("BEGIN"); const object = await client.query<{ id: string }>(`INSERT INTO notebook_material_objects (user_id,sha256,mime_type,size_bytes,file_data) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (user_id,sha256) DO UPDATE SET sha256=EXCLUDED.sha256 RETURNING id`, [session.userId, sha256, mimeType, bytes.length, bytes]); const result = await client.query<RecordingRow>(`INSERT INTO lecture_recordings (user_id, note_id, course_code, course_name, period, lesson_label, title, file_name, mime_type, object_id, audio_data, size_bytes, duration_seconds) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NULL,$11,$12) RETURNING id, note_id, course_code, course_name, period, lesson_label, title, file_name, mime_type, size_bytes, duration_seconds, transcript, summary, status, created_at, updated_at`, [session.userId, fields.noteId, fields.courseCode, fields.courseName, fields.period, fields.lessonLabel || null, fields.title, audio.name, mimeType, object.rows[0].id, bytes.length, fields.durationSeconds]); await client.query("COMMIT"); return Response.json({ recording: serialize(result.rows[0]) }, { status: 201 }); } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  } catch (error) {
    if (isAuthError(error)) return Response.json({ error: "Acesso não autorizado." }, { status: 401 });
    const invalid = error instanceof z.ZodError;
    return Response.json({ error: invalid ? "Dados da gravação inválidos." : "Não foi possível salvar a gravação." }, { status: invalid ? 400 : 500 });
  }
}
