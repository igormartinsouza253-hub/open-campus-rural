import { z } from "zod";
import { getPool } from "@/db";
import { requireNotesStorageSession as requireRegisteredDevice } from "@/lib/auth";
import { NOTEBOOK_MATERIAL_NOTEBOOK_MAX_BYTES, NOTEBOOK_MATERIAL_USER_MAX_BYTES } from "@/lib/notebook-materials";

const schema = z.object({ notebookId: z.string().min(1).max(180), notebookName: z.string().min(1).max(240), courseCode: z.string().min(1).max(80), period: z.string().min(1).max(40), folderId: z.string().uuid().nullable().optional() });
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireRegisteredDevice(); const { id } = await context.params; z.string().uuid().parse(id); const payload = schema.parse(await request.json()); const client = await getPool().connect();
    try {
      await client.query("BEGIN"); await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [session.userId]);
      if (payload.folderId) { const folder = await client.query(`SELECT 1 FROM notebook_material_folders WHERE id=$1 AND user_id=$2 AND notebook_id=$3`, [payload.folderId, session.userId, payload.notebookId]); if (!folder.rowCount) { await client.query("ROLLBACK"); return Response.json({ error: "Pasta não encontrada." }, { status: 404 }); } }
      const source = await client.query<{ size_bytes: number }>(`SELECT size_bytes FROM notebook_material_files WHERE id=$1 AND user_id=$2 AND deleted_at IS NULL`, [id, session.userId]); if (!source.rows[0]) { await client.query("ROLLBACK"); return Response.json({ error: "Arquivo não encontrado." }, { status: 404 }); }
      const quota = await client.query<{ user_bytes: string; notebook_bytes: string }>(`SELECT COALESCE(sum(size_bytes) FILTER (WHERE deleted_at IS NULL),0)::text user_bytes,COALESCE(sum(size_bytes) FILTER (WHERE deleted_at IS NULL AND notebook_id=$2),0)::text notebook_bytes FROM notebook_material_files WHERE user_id=$1`, [session.userId, payload.notebookId]);
      if (Number(quota.rows[0].user_bytes) + source.rows[0].size_bytes > NOTEBOOK_MATERIAL_USER_MAX_BYTES || Number(quota.rows[0].notebook_bytes) + source.rows[0].size_bytes > NOTEBOOK_MATERIAL_NOTEBOOK_MAX_BYTES) { await client.query("ROLLBACK"); return Response.json({ error: "O destino não possui espaço disponível para esta cópia." }, { status: 413 }); }
      const result = await client.query(`INSERT INTO notebook_material_files (user_id,notebook_id,notebook_name,course_code,period,folder_id,object_id,display_name,original_name,mime_type,size_bytes,sha256,file_data,source) SELECT user_id,$3,$4,$5,$6,$7,object_id,display_name,original_name,mime_type,size_bytes,sha256,NULL,source FROM notebook_material_files WHERE id=$1 AND user_id=$2 AND deleted_at IS NULL RETURNING id`, [id, session.userId, payload.notebookId, payload.notebookName, payload.courseCode, payload.period, payload.folderId || null]);
      await client.query("COMMIT"); return Response.json({ id: result.rows[0].id }, { status: 201 });
    } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  } catch (error) { return Response.json({ error: error instanceof z.ZodError ? "Destino inválido." : "Não foi possível copiar o arquivo." }, { status: error instanceof z.ZodError ? 400 : 500 }); }
}
