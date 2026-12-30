import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { manualCourseAssessments } from "@/db/schema";
import { manualAssessmentUpdateSchema } from "@/lib/academic-manual";
import { handleApiError, uuidParamSchema } from "@/lib/api-helpers";
import { requireRegisteredDevice } from "@/lib/auth";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireRegisteredDevice();
    const id = uuidParamSchema.parse((await context.params).id);
    const body = manualAssessmentUpdateSchema.parse(await request.json());
    const [assessment] = await getDb()
      .update(manualCourseAssessments)
      .set({
        ...(body.groupLabel !== undefined ? { groupLabel: body.groupLabel } : {}),
        ...(body.label !== undefined ? { label: body.label } : {}),
        ...(body.grade !== undefined ? { grade: body.grade } : {}),
        ...(body.weight !== undefined ? { weight: body.weight } : {}),
        ...(body.maxGrade !== undefined ? { maxGrade: body.maxGrade } : {}),
        ...(body.dueDate !== undefined ? { dueDate: body.dueDate } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(manualCourseAssessments.id, id), eq(manualCourseAssessments.userId, session.userId)))
      .returning();
    if (!assessment) return Response.json({ error: "Avaliação não encontrada." }, { status: 404 });
    return Response.json({ assessment });
  } catch (error) {
    return handleApiError(error, "Não foi possível atualizar a avaliação.");
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireRegisteredDevice();
    const id = uuidParamSchema.parse((await context.params).id);
    const [deleted] = await getDb()
      .delete(manualCourseAssessments)
      .where(and(eq(manualCourseAssessments.id, id), eq(manualCourseAssessments.userId, session.userId)))
      .returning({ id: manualCourseAssessments.id });
    if (!deleted) return Response.json({ error: "Avaliação não encontrada." }, { status: 404 });
    return Response.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Não foi possível remover a avaliação.");
  }
}
