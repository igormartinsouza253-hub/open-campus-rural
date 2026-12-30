import { z } from "zod";
import { createHash } from "node:crypto";
import { getPool } from "@/db";
import { requireAppUser } from "@/lib/auth";
import { handleApiError, isAuthError } from "@/lib/api-helpers";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { hasUserStorageQuota } from "@/lib/storage-quota";
import { canonicalNotebookMaterialMime, isSupportedNotebookMaterial, NOTEBOOK_MATERIAL_BATCH_MAX_BYTES, NOTEBOOK_MATERIAL_MAX_BYTES, NOTEBOOK_MATERIAL_NOTEBOOK_MAX_BYTES, NOTEBOOK_MATERIAL_USER_MAX_BYTES, safeMaterialName } from "@/lib/notebook-materials";

export const maxDuration = 60;

const querySchema = z.object({ notebookId: z.string().min(1).max(180), page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(200).default(100), query: z.string().max(120).default("") });
const metadataSchema = z.object({
  notebookId: z.string().min(1).max(180), notebookName: z.string().min(1).max(240),
  courseCode: z.string().min(1).max(80), period: z.string().min(1).max(40),
  folderId: z.string().uuid().optional(),
});

type FileRow = { id: string; notebook_id: string; folder_id: string | null; display_name: string; original_name: string; mime_type: string; size_bytes: number; source: string; deleted_at: Date | null; created_at: Date; updated_at: Date };
type FolderRow = { id: string; notebook_id: string; parent_id: string | null; name: string; created_at: Date; updated_at: Date };

function fileJson(row: FileRow) { return { id: row.id, notebookId: row.notebook_id, folderId: row.folder_id, displayName: row.display_name, originalName: row.original_name, mimeType: row.mime_type, sizeBytes: row.size_bytes, source: row.source, deletedAt: row.deleted_at?.toISOString() || null, createdAt: row.created_at.toISOString(), updatedAt: row.updated_at.toISOString() }; }
function folderJson(row: FolderRow) { return { id: row.id, notebookId: row.notebook_id, parentId: row.parent_id, name: row.name, createdAt: row.created_at.toISOString(), updatedAt: row.updated_at.toISOString() }; }

export async function GET(request: Request) {
  try {
    const session = await requireAppUser();
    const { notebookId, page, limit, query } = querySchema.parse(Object.fromEntries(new URL(request.url).searchParams));
    const pool = getPool();
    const [files, deletedFiles, folders, usage, total] = await Promise.all([
      pool.query<FileRow>(`SELECT id, notebook_id, folder_id, display_name, original_name, mime_type, size_bytes, source, deleted_at, created_at, updated_at FROM notebook_material_files WHERE user_id=$1 AND notebook_id=$2 AND deleted_at IS NULL AND ($3='' OR display_name ILIKE '%' || $3 || '%') ORDER BY updated_at DESC,id DESC LIMIT $4 OFFSET $5`, [session.userId, notebookId, query, limit, (page - 1) * limit]),
      pool.query<FileRow>(`SELECT id, notebook_id, folder_id, display_name, original_name, mime_type, size_bytes, source, deleted_at, created_at, updated_at FROM notebook_material_files WHERE user_id=$1 AND notebook_id=$2 AND deleted_at IS NOT NULL ORDER BY deleted_at DESC LIMIT 100`, [session.userId, notebookId]),
      pool.query<FolderRow>(`SELECT id, notebook_id, parent_id, name, created_at, updated_at FROM notebook_material_folders WHERE user_id=$1 AND notebook_id=$2 ORDER BY lower(name)`, [session.userId, notebookId]),
      pool.query<{ bytes: string }>(`SELECT COALESCE(sum(size_bytes),0)::text AS bytes FROM notebook_material_files WHERE user_id=$1 AND notebook_id=$2 AND deleted_at IS NULL`, [session.userId, notebookId]),
      pool.query<{ count: string }>(`SELECT count(*)::text AS count FROM notebook_material_files WHERE user_id=$1 AND notebook_id=$2 AND deleted_at IS NULL AND ($3='' OR display_name ILIKE '%' || $3 || '%')`, [session.userId, notebookId, query]),
    ]);
    const totalFiles = Number(total.rows[0]?.count || 0);
    return Response.json({ files: files.rows.map(fileJson), deletedFiles: deletedFiles.rows.map(fileJson), folders: folders.rows.map(folderJson), usageBytes: Number(usage.rows[0]?.bytes || 0), maxFileBytes: NOTEBOOK_MATERIAL_MAX_BYTES, page, hasMore: page * limit < totalFiles, totalFiles });
  } catch (error) {
    return handleApiError(error, "Não foi possível carregar a biblioteca.");
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireAppUser();
    const limit = checkRateLimit(`materials:upload:${session.userId}`, { limit: 30, windowMs: 60_000 });
    if (!limit.ok) return rateLimitResponse(limit.retryAfterSeconds);
    const form = await request.formData();
    const fields = Object.fromEntries([...form.entries()].filter(([, value]) => typeof value === "string"));
    const metadata = metadataSchema.parse(typeof fields.metadata === "string" ? JSON.parse(fields.metadata) : fields);
    const allFiles = form.getAll("files").filter((value): value is File => value instanceof File && value.size > 0);
    if (allFiles.length > 20) return Response.json({ error: "Envie no máximo 20 arquivos por vez." }, { status: 413 });
    const files = allFiles;
    if (!files.length) return Response.json({ error: "Selecione pelo menos um arquivo." }, { status: 400 });
    if (files.some((file) => file.size > NOTEBOOK_MATERIAL_MAX_BYTES)) return Response.json({ error: "Cada arquivo pode ter no máximo 50 MB." }, { status: 413 });
    const batchBytes = files.reduce((total, file) => total + file.size, 0);
    if (batchBytes > NOTEBOOK_MATERIAL_BATCH_MAX_BYTES) return Response.json({ error: "Envie no máximo 120 MB por vez." }, { status: 413 });
    if (!(await hasUserStorageQuota(session.userId, batchBytes))) {
      return Response.json({ error: "Sua cota de armazenamento de 250 MB foi atingida." }, { status: 413 });
    }
    if (files.some((file) => !isSupportedNotebookMaterial(file.name, file.type))) return Response.json({ error: "Um dos arquivos possui um formato não permitido." }, { status: 415 });
    const pool = getPool(); const client = await pool.connect();
    const created: ReturnType<typeof fileJson>[] = [];
    try {
      await client.query("BEGIN");
      await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [session.userId]);
      if (metadata.folderId) { const folder = await client.query(`SELECT 1 FROM notebook_material_folders WHERE id=$1 AND user_id=$2 AND notebook_id=$3`, [metadata.folderId, session.userId, metadata.notebookId]); if (!folder.rowCount) { await client.query("ROLLBACK"); return Response.json({ error: "Pasta de destino não encontrada." }, { status: 404 }); } }
      const quota = await client.query<{ user_bytes: string; notebook_bytes: string }>(`SELECT COALESCE(sum(size_bytes) FILTER (WHERE deleted_at IS NULL),0)::text user_bytes, COALESCE(sum(size_bytes) FILTER (WHERE deleted_at IS NULL AND notebook_id=$2),0)::text notebook_bytes FROM notebook_material_files WHERE user_id=$1`, [session.userId, metadata.notebookId]);
      if (Number(quota.rows[0].user_bytes) + batchBytes > NOTEBOOK_MATERIAL_USER_MAX_BYTES) { await client.query("ROLLBACK"); return Response.json({ error: "O limite de 2 GB da sua biblioteca foi atingido." }, { status: 413 }); }
      if (Number(quota.rows[0].notebook_bytes) + batchBytes > NOTEBOOK_MATERIAL_NOTEBOOK_MAX_BYTES) { await client.query("ROLLBACK"); return Response.json({ error: "Este caderno atingiu o limite de 500 MB." }, { status: 413 }); }
      for (const file of files) {
        const name = safeMaterialName(file.name); const bytes = Buffer.from(await file.arrayBuffer());
        const mimeType = canonicalNotebookMaterialMime(name, file.type, bytes);
        if (!mimeType) throw new z.ZodError([{ code: "custom", path: ["files", name], message: "O conteúdo do arquivo não corresponde a um formato permitido." }]);
        const sha256 = createHash("sha256").update(bytes).digest("hex");
        const object = await client.query<{ id: string }>(`INSERT INTO notebook_material_objects (user_id,sha256,mime_type,size_bytes,file_data) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (user_id,sha256) DO UPDATE SET sha256=EXCLUDED.sha256 RETURNING id`, [session.userId, sha256, mimeType, bytes.length, bytes]);
        const result = await client.query<FileRow>(`INSERT INTO notebook_material_files (user_id,notebook_id,notebook_name,course_code,period,folder_id,object_id,display_name,original_name,mime_type,size_bytes,sha256,file_data) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,NULL) RETURNING id,notebook_id,folder_id,display_name,original_name,mime_type,size_bytes,source,deleted_at,created_at,updated_at`, [session.userId, metadata.notebookId, metadata.notebookName, metadata.courseCode, metadata.period, metadata.folderId || null, object.rows[0].id, name, name, mimeType, bytes.length, sha256]);
        created.push(fileJson(result.rows[0]));
      }
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
    return Response.json({ files: created }, { status: 201 });
  } catch (error) {
    if (isAuthError(error)) return Response.json({ error: "Acesso não autorizado." }, { status: 401 });
    const name = error instanceof Error ? error.name : "UnknownError";
    const message = error instanceof Error ? error.message : String(error);
    const code = typeof error === "object" && error && "code" in error ? String(error.code) : "unknown";
    const constraint = typeof error === "object" && error && "constraint" in error ? String(error.constraint) : "none";
    console.error(`[notes/materials] upload failed name=${name} code=${code} constraint=${constraint} message=${message}`);
    return Response.json({ error: error instanceof z.ZodError ? "Dados do arquivo inválidos." : "Não foi possível salvar os arquivos." }, { status: error instanceof z.ZodError ? 400 : 500 });
  }
}
