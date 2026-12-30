import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { manualCourses } from "@/db/schema";
import { manualCourseUpdateSchema } from "@/lib/academic-manual";
import { handleApiError, uuidParamSchema } from "@/lib/api-helpers";
import { requireRegisteredDevice } from "@/lib/auth";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireRegisteredDevice();
    const id = uuidParamSchema.parse((await context.params).id);
    const body = manualCourseUpdateSchema.parse(await request.json());
    const [course] = await getDb()
      .update(manualCourses)
      .set({
        ...(body.code !== undefined ? { code: body.code } : {}),
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.period !== undefined ? { period: body.period } : {}),
        ...(body.classCode !== undefined ? { classCode: body.classCode } : {}),
        ...(body.professor !== undefined ? { professor: body.professor } : {}),
        ...(body.status !== undefined ? { status: body.status } : {}),
        ...(body.hours !== undefined ? { hours: body.hours } : {}),
        ...(body.scheduleCode !== undefined ? { scheduleCode: body.scheduleCode } : {}),
        ...(body.attendancePercent !== undefined ? { attendancePercent: body.attendancePercent } : {}),
        ...(body.startDate !== undefined ? { startDate: body.startDate } : {}),
        ...(body.endDate !== undefined ? { endDate: body.endDate } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(manualCourses.id, id), eq(manualCourses.userId, session.userId)))
      .returning();
    if (!course) return Response.json({ error: "Disciplina não encontrada." }, { status: 404 });
    return Response.json({ course });
  } catch (error) {
    return handleApiError(error, "Não foi possível atualizar a disciplina.");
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
      .delete(manualCourses)
      .where(and(eq(manualCourses.id, id), eq(manualCourses.userId, session.userId)))
      .returning({ id: manualCourses.id });
    if (!deleted) return Response.json({ error: "Disciplina não encontrada." }, { status: 404 });
    return Response.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Não foi possível remover a disciplina.");
  }
}
