import { z } from "zod";
import { getPool } from "@/db";
import { requireAppUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const schema = z.object({ endpoint: z.url(), keys: z.object({ p256dh: z.string().min(20), auth: z.string().min(8) }) });

const ALLOWED_PUSH_HOSTS = [
  "fcm.googleapis.com",
  "web.push.apple.com",
];
const ALLOWED_PUSH_SUFFIXES = [
  ".push.services.mozilla.com",
  ".notify.windows.com",
];

function isAllowedPushEndpoint(endpoint: string): boolean {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  const host = url.hostname.toLowerCase();
  if (ALLOWED_PUSH_HOSTS.includes(host)) return true;
  return ALLOWED_PUSH_SUFFIXES.some((suffix) => host.endsWith(suffix));
}

export async function POST(request: Request) {
  try {
    const session = await requireAppUser();
    const limit = checkRateLimit(`push-subscribe:${session.userId}`, { limit: 10, windowMs: 60_000 });
    if (!limit.ok) return rateLimitResponse(limit.retryAfterSeconds);
    const subscription = schema.parse(await request.json());
    if (!isAllowedPushEndpoint(subscription.endpoint)) {
      return Response.json({ error: "Endpoint de notificação não permitido." }, { status: 400 });
    }
    const result = await getPool().query(
      `INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (endpoint) DO UPDATE SET p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth
       WHERE push_subscriptions.user_id = EXCLUDED.user_id
       RETURNING id`,
      [session.userId, subscription.endpoint, subscription.keys.p256dh, subscription.keys.auth],
    );
    if (result.rowCount === 0) {
      return Response.json({ error: "Este endpoint já está inscrito para outra conta." }, { status: 409 });
    }
    return Response.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Não foi possível ativar notificações.");
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await requireAppUser();
    const limit = checkRateLimit(`push-subscribe:${session.userId}`, { limit: 10, windowMs: 60_000 });
    if (!limit.ok) return rateLimitResponse(limit.retryAfterSeconds);
    const body = await request.json().catch(() => null) as { endpoint?: unknown } | null;
    const endpoint = typeof body?.endpoint === "string" ? body.endpoint : null;
    if (endpoint) {
      await getPool().query("DELETE FROM push_subscriptions WHERE user_id = $1 AND endpoint = $2", [session.userId, endpoint]);
    } else {
      await getPool().query("DELETE FROM push_subscriptions WHERE user_id = $1", [session.userId]);
    }
    return Response.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Não foi possível desativar as notificações.");
  }
}
