import { z } from "zod";
import { getPool } from "@/db";
import { requireAppUser } from "@/lib/auth";
import type { AcademicNotificationPreferences } from "@/lib/academic-types";
import { handleApiError } from "@/lib/api-helpers";

const defaults: AcademicNotificationPreferences = { notices: true, quietHours: { enabled: true, start: "22:00", end: "07:00" } };
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const schema = z.object({ notices: z.boolean(), quietHours: z.object({ enabled: z.boolean(), start: time, end: time }) });

export async function GET() {
  try {
    const session = await requireAppUser();
    const result = await getPool().query<{ preferences: AcademicNotificationPreferences }>(
      "SELECT preferences FROM push_subscriptions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1",
      [session.userId],
    );
    const saved = result.rows[0]?.preferences;
    return Response.json({
      preferences: saved ? { ...defaults, notices: saved.notices ?? defaults.notices, quietHours: { ...defaults.quietHours, ...saved.quietHours } } : defaults,
      subscribed: Boolean(result.rows[0]),
    });
  } catch (error) { return handleApiError(error, "Não foi possível carregar as preferências."); }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireAppUser();
    const preferences = schema.parse(await request.json());
    const result = await getPool().query(
      "UPDATE push_subscriptions SET preferences = $1::jsonb WHERE user_id = $2",
      [JSON.stringify(preferences), session.userId],
    );
    if (!result.rowCount) return Response.json({ error: "Ative os alertas neste aparelho antes de personalizá-los." }, { status: 409 });
    return Response.json({ ok: true, preferences });
  } catch (error) { return handleApiError(error, "Não foi possível salvar as preferências."); }
}
