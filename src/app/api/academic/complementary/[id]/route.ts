import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { manualComplementaryActivities } from "@/db/schema";
import { handleApiError, uuidParamSchema } from "@/lib/api-helpers";
import { requireRegisteredDevice } from "@/lib/auth";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireRegisteredDevice();
    const id = uuidParamSchema.parse((await context.params).id);
    const [deleted] = await getDb()
      .delete(manualComplementaryActivities)
      .where(and(eq(manualComplementaryActivities.id, id), eq(manualComplementaryActivities.userId, session.userId)))
      .returning({ id: manualComplementaryActivities.id });
    if (!deleted) return Response.json({ error: "Atividade não encontrada." }, { status: 404 });
    return Response.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Não foi possível remover a atividade complementar.");
  }
}
