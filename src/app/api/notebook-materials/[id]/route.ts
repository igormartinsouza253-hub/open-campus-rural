import { z } from "zod";
import { getPool } from "@/db";
import { requireNotesStorageSession as requireRegisteredDevice } from "@/lib/auth";
import { safeMaterialName } from "@/lib/notebook-materials";
import { MATERIAL_OBJECT_RETENTION_SQL } from "@/lib/material-object-retention";

const patchSchema = z.object({ displayName: z.string().min(1).max(240).optional(), folderId: z.string().uuid().nullable().optional(), notebookId: z.string().min(1).max(180).optional(), notebookName: z.string().min(1).max(240).optional(), courseCode: z.string().min(1).max(80).optional(), period: z.string().min(1).max(40).optional(), restore: z.boolean().optional() });

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireRegisteredDevice(); const { id } = await context.params; z.string().uuid().parse(id);
    const payload = patchSchema.parse(await request.json()); const pool = getPool();
    const current = await pool.query<{ notebook_id: string }>(`SELECT notebook_id FROM notebook_material_files WHERE id=$1 AND user_id=$2`, [id, session.userId]);
    if (!current.rows[0]) return Response.json({ error: "Arquivo não encontrado." }, { status: 404 });
    const notebookId = payload.notebookId || current.rows[0].notebook_id;
    if (payload.folderId) {
      const folder = await pool.query(`SELECT 1 FROM notebook_material_folders WHERE id=$1 AND user_id=$2 AND notebook_id=$3`, [payload.folderId, session.userId, notebookId]);
      if (!folder.rowCount) return Response.json({ error: "Pasta de destino não encontrada." }, { status: 404 });
    }
    const result = await pool.query(`UPDATE notebook_material_files SET display_name=COALESCE($3,display_name), folder_id=CASE WHEN $9 THEN $4 ELSE folder_id END, notebook_id=COALESCE($5,notebook_id), notebook_name=COALESCE($6,notebook_name), course_code=COALESCE($7,course_code), period=COALESCE($8,period), deleted_at=CASE WHEN $10 THEN NULL ELSE deleted_at END, deleted_reason=CASE WHEN $10 THEN NULL ELSE deleted_reason END, updated_at=now() WHERE id=$1 AND user_id=$2 RETURNING id`, [id, session.userId, payload.displayName ? safeMaterialName(payload.displayName) : null, payload.folderId === undefined ? null : payload.folderId, payload.notebookId || null, payload.notebookName || null, payload.courseCode || null, payload.period || null, payload.folderId !== undefined, payload.restore === true]);
    return Response.json({ ok: Boolean(result.rowCount) });
  } catch (error) { return Response.json({ error: error instanceof z.ZodError ? "Alteração inválida." : "Não foi possível alterar o arquivo." }, { status: error instanceof z.ZodError ? 400 : 500 }); }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const client = await getPool().connect();
  try {
    const session = await requireRegisteredDevice(); const { id } = await context.params; z.string().uuid().parse(id); const permanent = new URL(request.url).searchParams.get("permanent") === "1";
    await client.query("BEGIN");
    const current = await client.query<{ object_id: string | null; deleted_at: Date | null; references: number }>(`SELECT file.object_id,file.deleted_at,count(ref.id)::int references FROM notebook_material_files file LEFT JOIN notebook_material_references ref ON ref.material_id=file.id WHERE file.id=$1 AND file.user_id=$2 GROUP BY file.id`, [id, session.userId]);
    const file = current.rows[0]; if (!file) { await client.query("ROLLBACK"); return new Response(null, { status: 404 }); }
    if (file.references > 0) { await client.query("ROLLBACK"); return Response.json({ error: "Este arquivo está sendo usado por uma nota e não pode ser excluído." }, { status: 409 }); }
    if (!permanent) await client.query(`UPDATE notebook_material_files SET deleted_at=now(),deleted_reason='manual',updated_at=now() WHERE id=$1 AND user_id=$2`, [id, session.userId]);
    else { if (!file.deleted_at) { await client.query("ROLLBACK"); return Response.json({ error: "Mova o arquivo para a lixeira antes de excluí-lo definitivamente." }, { status: 409 }); } await client.query(`DELETE FROM notebook_material_files WHERE id=$1 AND user_id=$2`, [id, session.userId]); if (file.object_id) await client.query(`DELETE FROM notebook_material_objects object WHERE object.id=$1 AND object.user_id=$2 AND ${MATERIAL_OBJECT_RETENTION_SQL}`, [file.object_id, session.userId]); }
    await client.query("COMMIT"); return new Response(null, { status: 204 });
  } catch (error) { await client.query("ROLLBACK"); const unauthorized = error instanceof Error && /sess|device|access|auth/i.test(error.message); return new Response(null, { status: unauthorized ? 401 : 500 }); } finally { client.release(); }
}
