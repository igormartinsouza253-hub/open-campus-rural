import { z } from "zod";
import { getDb } from "@/db";
import { noticeStates } from "@/db/schema";
import { handleApiError } from "@/lib/api-helpers";
import { requireRegisteredDevice } from "@/lib/auth";

const bodySchema = z.object({
  ids: z.array(z.string().min(1).max(200)).min(1).max(500),
  read: z.boolean().optional(),
  archived: z.boolean().optional(),
});

export async function PATCH(request: Request) {
  try {
    const session = await requireRegisteredDevice();
    const body = bodySchema.parse(await request.json());
    const db = getDb();
    const now = new Date();

    await Promise.all(body.ids.map((noticeId) => db
      .insert(noticeStates)
      .values({
        userId: session.userId,
        noticeId,
        readAt: body.read ? now : null,
        archived: body.archived ?? false,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [noticeStates.userId, noticeStates.noticeId],
        set: {
          ...(body.read !== undefined ? { readAt: body.read ? now : null } : {}),
          ...(body.archived !== undefined ? { archived: body.archived } : {}),
          updatedAt: now,
        },
      })));

    return Response.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Não foi possível atualizar os avisos.");
  }
}
