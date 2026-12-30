import { getDb } from "@/db";
import { manualCourseMeetings } from "@/db/schema";
import { dayLabelFromNumber, manualMeetingCreateSchema } from "@/lib/academic-manual";
import { handleApiError } from "@/lib/api-helpers";
import { requireRegisteredDevice } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const session = await requireRegisteredDevice();
    const body = manualMeetingCreateSchema.parse(await request.json());
    const [meeting] = await getDb()
      .insert(manualCourseMeetings)
      .values({
        userId: session.userId,
        courseId: body.courseId,
        day: body.day,
        dayLabel: dayLabelFromNumber(body.day),
        startTime: body.startTime,
        endTime: body.endTime,
        location: body.location ?? null,
      })
      .returning();
    return Response.json({ meeting }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Não foi possível cadastrar o horário.");
  }
}
