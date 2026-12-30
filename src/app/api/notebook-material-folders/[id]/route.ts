import { z } from "zod";
import { getPool } from "@/db";
import { requireNotesStorageSession as requireRegisteredDevice } from "@/lib/auth";
import { safeMaterialName } from "@/lib/notebook-materials";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try { const session = await requireRegisteredDevice(); const { id } = await context.params; z.string().uuid().parse(id); const { name } = z.object({ name: z.string().min(1).max(120) }).parse(await request.json()); const result = await getPool().query(`UPDATE notebook_material_folders SET name=$3,updated_at=now() WHERE id=$1 AND user_id=$2`, [id, session.userId, safeMaterialName(name)]); return Response.json({ ok: Boolean(result.rowCount) }); }
  catch (error) { return Response.json({ error: error instanceof z.ZodError ? "Nome inválido." : "Não foi possível renomear a pasta." }, { status: error instanceof z.ZodError ? 400 : 500 }); }
}

export async function DELETE(_: Request, context: { params: Promise<{ id: string }> }) {
  const client = await getPool().connect();
  try { const session = await requireRegisteredDevice(); const { id } = await context.params; z.string().uuid().parse(id); await client.query("BEGIN"); const folder = await client.query<{ notebook_id: string }>(`SELECT notebook_id FROM notebook_material_folders WHERE id=$1 AND user_id=$2 FOR UPDATE`, [id, session.userId]); if (!folder.rows[0]) { await client.query("ROLLBACK"); return new Response(null, { status: 404 }); } await client.query(`UPDATE notebook_material_files SET folder_id=NULL,updated_at=now() WHERE folder_id=$1 AND user_id=$2`, [id, session.userId]); await client.query(`UPDATE notebook_material_folders SET parent_id=NULL,updated_at=now() WHERE parent_id=$1 AND user_id=$2`, [id, session.userId]); await client.query(`DELETE FROM notebook_material_folders WHERE id=$1 AND user_id=$2`, [id, session.userId]); await client.query("COMMIT"); return new Response(null, { status: 204 }); }
  catch { await client.query("ROLLBACK"); return new Response(null, { status: 500 }); } finally { client.release(); }
}
