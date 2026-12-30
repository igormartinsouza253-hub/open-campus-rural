import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { manualComplementaryActivities } from "@/db/schema";
import { manualComplementaryCreateSchema } from "@/lib/academic-manual";
import { handleApiError } from "@/lib/api-helpers";
import { requireRegisteredDevice } from "@/lib/auth";

export async function GET() {
  try {
    const session = await requireRegisteredDevice();
    const activities = await getDb()
      .select()
      .from(manualComplementaryActivities)
      .where(eq(manualComplementaryActivities.userId, session.userId))
      .orderBy(desc(manualComplementaryActivities.createdAt));
    return Response.json({ activities });
  } catch (error) {
    return handleApiError(error, "Não foi possível listar as horas complementares.");
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireRegisteredDevice();
    const body = manualComplementaryCreateSchema.parse(await request.json());
    const submittedAt = body.submittedAt || new Intl.DateTimeFormat("pt-BR").format(new Date());
    const [activity] = await getDb()
      .insert(manualComplementaryActivities)
      .values({
        userId: session.userId,
        submittedAt,
        category: body.category,
        type: body.type,
        description: body.description,
        hours: body.hours,
        status: body.status,
      })
      .returning();
    return Response.json({ activity }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Não foi possível registrar a atividade complementar.");
  }
}
