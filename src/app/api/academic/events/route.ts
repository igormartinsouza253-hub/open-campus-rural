import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { manualCalendarEvents } from "@/db/schema";
import { manualEventCreateSchema } from "@/lib/academic-manual";
import { handleApiError } from "@/lib/api-helpers";
import { requireRegisteredDevice } from "@/lib/auth";

export async function GET() {
  try {
    const session = await requireRegisteredDevice();
    const events = await getDb()
      .select()
      .from(manualCalendarEvents)
      .where(eq(manualCalendarEvents.userId, session.userId))
      .orderBy(asc(manualCalendarEvents.startDate));
    return Response.json({ events });
  } catch (error) {
    return handleApiError(error, "Não foi possível listar os eventos.");
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireRegisteredDevice();
    const body = manualEventCreateSchema.parse(await request.json());
    const [event] = await getDb()
      .insert(manualCalendarEvents)
      .values({
        userId: session.userId,
        courseId: body.courseId ?? null,
        title: body.title,
        description: body.description,
        startDate: body.startDate,
        endDate: body.endDate || body.startDate,
        category: body.category,
        courseCode: body.courseCode ?? null,
      })
      .returning();
    return Response.json({ event }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Não foi possível cadastrar o evento.");
  }
}
