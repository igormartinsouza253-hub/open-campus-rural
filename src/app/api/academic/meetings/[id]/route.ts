import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { manualCourseMeetings } from "@/db/schema";
import { dayLabelFromNumber, manualMeetingUpdateSchema } from "@/lib/academic-manual";
import { handleApiError, uuidParamSchema } from "@/lib/api-helpers";
import { requireRegisteredDevice } from "@/lib/auth";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireRegisteredDevice();
    const id = uuidParamSchema.parse((await context.params).id);
    const body = manualMeetingUpdateSchema.parse(await request.json());
    const [meeting] = await getDb()
      .update(manualCourseMeetings)
      .set({
        ...(body.day !== undefined ? { day: body.day, dayLabel: dayLabelFromNumber(body.day) } : {}),
        ...(body.startTime !== undefined ? { startTime: body.startTime } : {}),
        ...(body.endTime !== undefined ? { endTime: body.endTime } : {}),
        ...(body.location !== undefined ? { location: body.location } : {}),
      })
      .where(and(eq(manualCourseMeetings.id, id), eq(manualCourseMeetings.userId, session.userId)))
      .returning();
    if (!meeting) return Response.json({ error: "Horário não encontrado." }, { status: 404 });
    return Response.json({ meeting });
  } catch (error) {
    return handleApiError(error, "Não foi possível atualizar o horário.");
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
      .delete(manualCourseMeetings)
      .where(and(eq(manualCourseMeetings.id, id), eq(manualCourseMeetings.userId, session.userId)))
      .returning({ id: manualCourseMeetings.id });
    if (!deleted) return Response.json({ error: "Horário não encontrado." }, { status: 404 });
    return Response.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Não foi possível remover o horário.");
  }
}
