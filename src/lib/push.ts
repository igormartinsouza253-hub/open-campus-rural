import "server-only";

import webpush from "web-push";
import { getPool } from "@/db";
import type { AcademicNotificationCategory, AcademicNotificationPreferences } from "@/lib/academic-types";

export type AcademicPushChange = { category: AcademicNotificationCategory; title: string; body: string; url: string };
const defaultPreferences: AcademicNotificationPreferences = { notices: true, quietHours: { enabled: true, start: "22:00", end: "07:00" } };

function configurePush() {
  const subject = process.env.VAPID_SUBJECT;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!subject || !publicKey || !privateKey) return false;
  webpush.setVapidDetails(subject, publicKey, privateKey);
  return true;
}

function isQuiet(preferences: AcademicNotificationPreferences) {
  if (!preferences.quietHours.enabled) return false;
  const parts = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date());
  const current = `${parts.find((part) => part.type === "hour")?.value || "00"}:${parts.find((part) => part.type === "minute")?.value || "00"}`;
  const { start, end } = preferences.quietHours;
  return start <= end ? current >= start && current < end : current >= start || current < end;
}

export async function notifyAcademicChanges(userId: string, changes: AcademicPushChange[]) {
  if (!changes.length || !configurePush()) return;
  const { rows } = await getPool().query<{ id: string; endpoint: string; p256dh: string; auth: string; preferences: AcademicNotificationPreferences | null }>(
    `SELECT id, endpoint, p256dh, auth, preferences
       FROM push_subscriptions
      WHERE user_id = $1`,
    [userId],
  );
  await Promise.allSettled(rows.map(async (subscription) => {
    const preferences = {
      ...defaultPreferences,
      ...subscription.preferences,
      quietHours: { ...defaultPreferences.quietHours, ...subscription.preferences?.quietHours },
    };
    if (isQuiet(preferences)) return;
    const allowed = changes.filter((change) => preferences[change.category]);
    if (!allowed.length) return;
    const payload = {
      title: "Campus Rural",
      body: "Você tem novas atualizações na sua conta.",
      url: "/app",
    };
    try {
      await webpush.sendNotification({ endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } }, JSON.stringify(payload));
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) await getPool().query("DELETE FROM push_subscriptions WHERE id = $1", [subscription.id]);
    }
  }));
}
