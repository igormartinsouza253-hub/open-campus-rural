import { z } from "zod";
import { getPool } from "@/db";
import { requireNotesStorageSession as requireRegisteredDevice } from "@/lib/auth";
import { safeMaterialName } from "@/lib/notebook-materials";

const schema = z.object({ notebookId: z.string().min(1).max(180), name: z.string().min(1).max(120), parentId: z.string().uuid().nullable().optional() });
export async function POST(request: Request) {
  try { const session = await requireRegisteredDevice(); const payload = schema.parse(await request.json()); const pool = getPool(); if (payload.parentId) { const parent = await pool.query(`SELECT 1 FROM notebook_material_folders WHERE id=$1 AND user_id=$2 AND notebook_id=$3`, [payload.parentId, session.userId, payload.notebookId]); if (!parent.rowCount) return Response.json({ error: "Pasta superior não encontrada neste caderno." }, { status: 404 }); } const result = await pool.query<{ id: string }>(`INSERT INTO notebook_material_folders (user_id,notebook_id,parent_id,name) VALUES ($1,$2,$3,$4) RETURNING id`, [session.userId, payload.notebookId, payload.parentId || null, safeMaterialName(payload.name)]); return Response.json({ id: result.rows[0].id }, { status: 201 }); }
  catch (error) { return Response.json({ error: error instanceof z.ZodError ? "Pasta inválida." : "Não foi possível criar a pasta." }, { status: error instanceof z.ZodError ? 400 : 500 }); }
}
