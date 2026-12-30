import { z } from "zod";
import { getPool } from "@/db";
import { requireNotesStorageSession } from "@/lib/auth";
import { canonicalNotebookMaterialMime, isSupportedNotebookMaterial } from "@/lib/notebook-materials";
import { oneDriveFilePrefix, verifyUploadedItem, verifyUploadToken } from "@/lib/onedrive";

const schema = z.object({
  uploadToken: z.string().min(40), itemId: z.string().min(1).max(240), mimeType: z.string().min(1).max(160),
  notebookId: z.string().min(1).max(180), notebookName: z.string().min(1).max(240), courseCode: z.string().min(1).max(80), period: z.string().min(1).max(40), folderId: z.string().uuid().nullable().optional(),
});
type FileRow = { id: string; notebook_id: string; folder_id: string | null; display_name: string; original_name: string; mime_type: string; size_bytes: number; source: string; deleted_at: Date | null; created_at: Date; updated_at: Date };
function fileJson(row: FileRow) { return { id: row.id, notebookId: row.notebook_id, folderId: row.folder_id, displayName: row.display_name, originalName: row.original_name, mimeType: row.mime_type, sizeBytes: row.size_bytes, source: row.source, deletedAt: row.deleted_at?.toISOString() || null, createdAt: row.created_at.toISOString(), updatedAt: row.updated_at.toISOString() }; }

export async function POST(request: Request) {
  try {
    const session = await requireNotesStorageSession(); const input = schema.parse(await request.json()); const upload = verifyUploadToken(input.uploadToken, session.userId); const item = await verifyUploadedItem(session.userId, input.itemId, upload);
    if (!isSupportedNotebookMaterial(item.name, input.mimeType)) return Response.json({ error: "Formato de arquivo não permitido." }, { status: 415 });
    const prefix = await oneDriveFilePrefix(session.userId, item.id); const mimeType = canonicalNotebookMaterialMime(item.name, input.mimeType, prefix);
    if (!mimeType) return Response.json({ error: "O conteúdo do arquivo não corresponde ao formato informado." }, { status: 415 });
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      if (input.folderId) { const folder = await client.query(`SELECT 1 FROM notebook_material_folders WHERE id=$1 AND user_id=$2 AND notebook_id=$3`, [input.folderId, session.userId, input.notebookId]); if (!folder.rowCount) throw new Error("FOLDER_NOT_FOUND"); }
      const object = await client.query<{ id: string }>(`INSERT INTO notebook_material_objects (user_id,sha256,mime_type,size_bytes,storage_backend,storage_key,file_data) VALUES ($1,$2,$3,$4,'onedrive',$5,NULL) ON CONFLICT (user_id,sha256) DO UPDATE SET storage_backend='onedrive',storage_key=EXCLUDED.storage_key RETURNING id`, [session.userId, `onedrive:${item.id}`, mimeType, item.size, item.id]);
      const result = await client.query<FileRow>(`INSERT INTO notebook_material_files (user_id,notebook_id,notebook_name,course_code,period,folder_id,object_id,display_name,original_name,mime_type,size_bytes,sha256,file_data) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$8,$9,$10,$11,NULL) RETURNING id,notebook_id,folder_id,display_name,original_name,mime_type,size_bytes,source,deleted_at,created_at,updated_at`, [session.userId, input.notebookId, input.notebookName, input.courseCode, input.period, input.folderId || null, object.rows[0].id, item.name, mimeType, item.size, `onedrive:${item.id}`]);
      await client.query("COMMIT"); return Response.json({ file: fileJson(result.rows[0]) }, { status: 201 });
    } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  } catch (error) {
    console.error("[onedrive/complete-material]", error instanceof Error ? error.message : error);
    return Response.json({ error: error instanceof z.ZodError ? "Dados do arquivo inválidos." : "O arquivo chegou ao OneDrive, mas não pôde ser adicionado ao caderno." }, { status: error instanceof z.ZodError ? 400 : 500 });
  }
}
