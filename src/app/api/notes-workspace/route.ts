import { z } from "zod";
import { getPool } from "@/db";
import { requireNotesStorageSession as requireRegisteredDevice } from "@/lib/auth";
import { inspectNotebookMaterialReferences } from "@/lib/notebook-material-references";
import { MATERIAL_OBJECT_RETENTION_SQL } from "@/lib/material-object-retention";

const payloadSchema = z.object({
  baseRevision: z.number().int().min(0).nullable(),
  workspace: z.object({ notebooks: z.array(z.unknown()).max(500), trash: z.array(z.unknown()).max(500).optional(), preferences: z.record(z.string(), z.unknown()).optional() }),
});

type WorkspaceRow = { data: { notebooks: unknown[]; trash?: unknown[]; preferences?: Record<string, unknown> }; revision: number; updated_at: Date };

export async function GET() {
  try {
    const session = await requireRegisteredDevice();
    const result = await getPool().query<WorkspaceRow>(
      `SELECT data, revision, updated_at FROM notes_workspaces WHERE user_id = $1`,
      [session.userId],
    );
    const row = result.rows[0];
    return Response.json({ workspace: row ? row.data : null, revision: row?.revision ?? null, updatedAt: row?.updated_at.toISOString() ?? null });
  } catch (error) {
    const unauthorized = error instanceof Error && /sess|device|access|auth/i.test(error.message);
    return Response.json({ error: unauthorized ? "Sua sessão expirou." : "Não foi possível carregar suas notas." }, { status: unauthorized ? 401 : 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const [session, payload] = await Promise.all([requireRegisteredDevice(), request.json().then((body) => payloadSchema.parse(body))]);
    const serialized = JSON.stringify(payload.workspace);
    if (serialized.length > 2_000_000) return Response.json({ error: "O workspace excedeu o limite de sincronização." }, { status: 413 });

    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      const currentResult = await client.query<WorkspaceRow>(
        `SELECT data, revision, updated_at FROM notes_workspaces WHERE user_id = $1 FOR UPDATE`,
        [session.userId],
      );
      const current = currentResult.rows[0];
      if (current && payload.baseRevision !== current.revision) {
        await client.query("ROLLBACK");
        return Response.json({ conflict: true, workspace: current.data, revision: current.revision, updatedAt: current.updated_at.toISOString() }, { status: 409 });
      }
      const nextRevision = (current?.revision ?? 0) + 1;
      const saved = await client.query<WorkspaceRow>(
        `INSERT INTO notes_workspaces (user_id, data, revision, updated_at)
         VALUES ($1, $2::jsonb, $3, now())
         ON CONFLICT (user_id) DO UPDATE SET data = EXCLUDED.data, revision = EXCLUDED.revision, updated_at = now()
         RETURNING data, revision, updated_at`,
        [session.userId, serialized, nextRevision],
      );
      const materialState = inspectNotebookMaterialReferences(payload.workspace);
      await client.query(`DELETE FROM notebook_material_references WHERE user_id=$1`, [session.userId]);
      if (materialState.references.length) {
        await client.query(
          `INSERT INTO notebook_material_references (user_id,material_id,note_id,kind)
           SELECT $1, file.id, item.note_id, item.kind
           FROM jsonb_to_recordset($2::jsonb) AS item(material_id uuid,note_id text,kind text)
           INNER JOIN notebook_material_files AS file ON file.id=item.material_id AND file.user_id=$1
           ON CONFLICT DO NOTHING`,
          [session.userId, JSON.stringify(materialState.references.map((item) => ({ material_id: item.materialId, note_id: item.noteId, kind: item.kind })))],
        );
      }
      await client.query(
        `UPDATE notebook_material_files
         SET deleted_at=CASE WHEN notebook_id=ANY($2::text[]) THEN NULL ELSE COALESCE(deleted_at,now()) END,
             deleted_reason=CASE WHEN notebook_id=ANY($2::text[]) THEN NULL ELSE COALESCE(deleted_reason,'notebook_orphan') END,
             updated_at=now()
         WHERE user_id=$1 AND (deleted_at IS NULL OR deleted_reason='notebook_orphan')`,
        [session.userId, materialState.notebookIds],
      );
      await client.query(
        `DELETE FROM notebook_material_files AS file
         WHERE file.user_id=$1 AND file.deleted_at < now() - interval '30 days'
           AND NOT EXISTS (SELECT 1 FROM notebook_material_references ref WHERE ref.material_id=file.id)`,
        [session.userId],
      );
      await client.query(`DELETE FROM notebook_material_objects AS object WHERE object.user_id=$1 AND ${MATERIAL_OBJECT_RETENTION_SQL}`, [session.userId]);
      await client.query("COMMIT");
      const row = saved.rows[0];
      return Response.json({ workspace: row.data, revision: row.revision, updatedAt: row.updated_at.toISOString() });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    const invalid = error instanceof z.ZodError;
    const unauthorized = error instanceof Error && /sess|device|access|auth/i.test(error.message);
    return Response.json({ error: invalid ? "Os dados das notas são inválidos." : unauthorized ? "Sua sessão expirou." : "Não foi possível sincronizar suas notas." }, { status: invalid ? 400 : unauthorized ? 401 : 500 });
  }
}
