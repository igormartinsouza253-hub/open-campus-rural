import { z } from "zod";
import { getPool } from "@/db";
import { requireNotesStorageSession } from "@/lib/auth";
import { verifyUploadedItem, verifyUploadToken } from "@/lib/onedrive";

const schema = z.object({
  uploadToken: z.string().min(40), itemId: z.string().min(1).max(240), mimeType: z.string().regex(/^audio\//),
  noteId: z.string().min(1).max(160), courseCode: z.string().min(1).max(80), courseName: z.string().min(1).max(240),
  period: z.string().min(1).max(40), lessonLabel: z.string().max(240).optional(), title: z.string().min(1).max(240), durationSeconds: z.number().int().min(0).max(24 * 60 * 60),
  notebook: z.object({ id: z.string().min(1).max(180), name: z.string().min(1).max(240), code: z.string().min(1).max(80), period: z.string().min(1).max(40), folderId: z.string().uuid().nullable().optional() }).optional(),
});

type RecordingRow = { id: string; note_id: string; course_code: string; course_name: string; period: string; lesson_label: string | null; title: string; file_name: string; mime_type: string; size_bytes: number; duration_seconds: number; transcript: string; summary: string; status: string; created_at: Date; updated_at: Date };
function serialize(row: RecordingRow) { return { id: row.id, noteId: row.note_id, courseCode: row.course_code, courseName: row.course_name, period: row.period, lessonLabel: row.lesson_label || undefined, title: row.title, fileName: row.file_name, mimeType: row.mime_type, sizeBytes: row.size_bytes, durationSeconds: row.duration_seconds, transcript: row.transcript, summary: row.summary, status: row.status, createdAt: row.created_at.toISOString(), updatedAt: row.updated_at.toISOString() }; }

export async function POST(request: Request) {
  try {
    const session = await requireNotesStorageSession();
    const input = schema.parse(await request.json());
    const upload = verifyUploadToken(input.uploadToken, session.userId);
    const item = await verifyUploadedItem(session.userId, input.itemId, upload);
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      const object = await client.query<{ id: string }>(`INSERT INTO notebook_material_objects (user_id,sha256,mime_type,size_bytes,storage_backend,storage_key,file_data) VALUES ($1,$2,$3,$4,'onedrive',$5,NULL) ON CONFLICT (user_id,sha256) DO UPDATE SET storage_backend='onedrive',storage_key=EXCLUDED.storage_key RETURNING id`, [session.userId, `onedrive:${item.id}`, input.mimeType, item.size, item.id]);
      const result = await client.query<RecordingRow>(`INSERT INTO lecture_recordings (user_id,note_id,course_code,course_name,period,lesson_label,title,file_name,mime_type,object_id,audio_data,size_bytes,duration_seconds) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NULL,$11,$12) RETURNING id,note_id,course_code,course_name,period,lesson_label,title,file_name,mime_type,size_bytes,duration_seconds,transcript,summary,status,created_at,updated_at`, [session.userId, input.noteId, input.courseCode, input.courseName, input.period, input.lessonLabel || null, input.title, item.name, input.mimeType, object.rows[0].id, item.size, input.durationSeconds]);
      if (input.notebook) await client.query(`INSERT INTO notebook_material_files (user_id,notebook_id,notebook_name,course_code,period,folder_id,object_id,display_name,original_name,mime_type,size_bytes,sha256,file_data) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$8,$9,$10,$11,NULL)`, [session.userId, input.notebook.id, input.notebook.name, input.notebook.code, input.notebook.period, input.notebook.folderId || null, object.rows[0].id, item.name, input.mimeType, item.size, `onedrive:${item.id}`]);
      await client.query("COMMIT");
      return Response.json({ recording: serialize(result.rows[0]) }, { status: 201 });
    } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  } catch (error) {
    console.error("[onedrive/complete]", error instanceof Error ? error.message : error);
    return Response.json({ error: error instanceof z.ZodError ? "Dados da gravação inválidos." : "O arquivo chegou ao OneDrive, mas não pôde ser vinculado à nota." }, { status: error instanceof z.ZodError ? 400 : 500 });
  }
}
