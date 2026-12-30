import { asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { manualCourses } from "@/db/schema";
import { manualCourseCreateSchema } from "@/lib/academic-manual";
import { handleApiError } from "@/lib/api-helpers";
import { requireRegisteredDevice } from "@/lib/auth";

export async function GET() {
  try {
    const session = await requireRegisteredDevice();
    const courses = await getDb()
      .select()
      .from(manualCourses)
      .where(eq(manualCourses.userId, session.userId))
      .orderBy(desc(manualCourses.period), asc(manualCourses.code));
    return Response.json({ courses });
  } catch (error) {
    return handleApiError(error, "Não foi possível listar as disciplinas.");
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireRegisteredDevice();
    const body = manualCourseCreateSchema.parse(await request.json());
    const [course] = await getDb()
      .insert(manualCourses)
      .values({
        userId: session.userId,
        code: body.code,
        name: body.name,
        period: body.period,
        classCode: body.classCode,
        professor: body.professor ?? null,
        status: body.status,
        hours: body.hours ?? null,
        scheduleCode: body.scheduleCode,
        attendancePercent: body.attendancePercent ?? null,
        startDate: body.startDate ?? null,
        endDate: body.endDate ?? null,
        source: body.source,
      })
      .returning();
    return Response.json({ course }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Não foi possível cadastrar a disciplina.");
  }
}
