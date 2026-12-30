import { getDb } from "@/db";
import { manualCourseAssessments } from "@/db/schema";
import { manualAssessmentCreateSchema } from "@/lib/academic-manual";
import { handleApiError } from "@/lib/api-helpers";
import { requireRegisteredDevice } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const session = await requireRegisteredDevice();
    const body = manualAssessmentCreateSchema.parse(await request.json());
    const [assessment] = await getDb()
      .insert(manualCourseAssessments)
      .values({
        userId: session.userId,
        courseId: body.courseId,
        groupLabel: body.groupLabel,
        label: body.label,
        grade: body.grade ?? null,
        weight: body.weight,
        maxGrade: body.maxGrade,
        dueDate: body.dueDate ?? null,
      })
      .returning();
    return Response.json({ assessment }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Não foi possível cadastrar a avaliação.");
  }
}
