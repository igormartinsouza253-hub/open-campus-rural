import { getDb } from "@/db";
import { academicProfiles } from "@/db/schema";
import { manualProfileSchema } from "@/lib/academic-manual";
import { loadUserAcademicSnapshot } from "@/lib/academic-manual-store";
import { handleApiError } from "@/lib/api-helpers";
import { requireRegisteredDevice } from "@/lib/auth";

export async function GET() {
  try {
    const session = await requireRegisteredDevice();
    const { snapshot, hasData, sourceStatus } = await loadUserAcademicSnapshot(session.userId);
    return Response.json({
      snapshot,
      sourceStatus,
      syncedAt: new Date().toISOString(),
      hasSnapshot: hasData,
    });
  } catch (error) {
    return handleApiError(error, "Não foi possível carregar os dados acadêmicos.");
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireRegisteredDevice();
    const body = manualProfileSchema.parse(await request.json());
    const db = getDb();
    await db
      .insert(academicProfiles)
      .values({
        userId: session.userId,
        courseName: body.courseName,
        currentPeriod: body.currentPeriod,
        entryPeriod: body.entryPeriod ?? null,
        curriculumCode: body.curriculumCode ?? null,
        requiredHours: body.requiredHours ?? null,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: academicProfiles.userId,
        set: {
          courseName: body.courseName,
          currentPeriod: body.currentPeriod,
          entryPeriod: body.entryPeriod ?? null,
          curriculumCode: body.curriculumCode ?? null,
          requiredHours: body.requiredHours ?? null,
          updatedAt: new Date(),
        },
      });
    const { snapshot, hasData, sourceStatus } = await loadUserAcademicSnapshot(session.userId);
    return Response.json({ snapshot, hasSnapshot: hasData, sourceStatus });
  } catch (error) {
    return handleApiError(error, "Não foi possível atualizar o perfil acadêmico.");
  }
}
