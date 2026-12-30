import { z } from "zod";
import { getPool } from "@/db";
import { requireNotesStorageSession as requireRegisteredDevice } from "@/lib/auth";

const idSchema = z.string().uuid();
const patchSchema = z.object({ title: z.string().min(1).max(240).optional(), lessonLabel: z.string().max(240).nullable().optional(), transcript: z.string().max(1_000_000).optional(), summary: z.string().max(300_000).optional() }).refine((value) => Object.keys(value).length > 0);

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const [session, { id }, payload] = await Promise.all([requireRegisteredDevice(), context.params, request.json().then((body) => patchSchema.parse(body))]);
    idSchema.parse(id);
    const result = await getPool().query(`UPDATE lecture_recordings SET title = COALESCE($3, title), lesson_label = CASE WHEN $4::boolean THEN $5 ELSE lesson_label END, transcript = COALESCE($6, transcript), summary = COALESCE($7, summary), updated_at = now() WHERE id = $1 AND user_id = $2 RETURNING id`, [id, session.userId, payload.title ?? null, Object.prototype.hasOwnProperty.call(payload, "lessonLabel"), payload.lessonLabel ?? null, payload.transcript ?? null, payload.summary ?? null]);
    if (!result.rowCount) return Response.json({ error: "Gravação não encontrada." }, { status: 404 });
    return Response.json({ ok: true });
  } catch (error) {
    return Response.json({ error: error instanceof z.ZodError ? "Alterações inválidas." : "Não foi possível atualizar a gravação." }, { status: error instanceof z.ZodError ? 400 : 500 });
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireRegisteredDevice(); const { id } = await context.params; idSchema.parse(id); const client = await getPool().connect();
    try { await client.query("BEGIN"); const result = await client.query<{ object_id: string | null }>(`DELETE FROM lecture_recordings WHERE id = $1 AND user_id = $2 RETURNING object_id`, [id, session.userId]); const objectId = result.rows[0]?.object_id; if (objectId) await client.query(`DELETE FROM notebook_material_objects object WHERE object.id=$1 AND object.user_id=$2 AND NOT EXISTS (SELECT 1 FROM notebook_material_files file WHERE file.object_id=object.id) AND NOT EXISTS (SELECT 1 FROM lecture_recordings recording WHERE recording.object_id=object.id)`, [objectId, session.userId]); await client.query("COMMIT"); return Response.json({ ok: Boolean(result.rowCount) }, { status: result.rowCount ? 200 : 404 }); } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  } catch { return Response.json({ error: "Não foi possível excluir a gravação." }, { status: 500 }); }
}
