import "server-only";

import { auth, currentUser } from "@clerk/nextjs/server";
import { getPool } from "@/db";

export async function requireClerkUser() {
  const session = await auth();
  if (!session.userId) throw new Error("UNAUTHENTICATED");
  const user = await currentUser();
  const email = user?.primaryEmailAddress?.emailAddress?.toLowerCase();
  if (!email) throw new Error("EMAIL_REQUIRED");
  return { clerkUserId: session.userId, email, user };
}

export async function requireAppUser() {
  const identity = await requireClerkUser();
  const result = await getPool().query<{ id: string }>(
    `INSERT INTO app_users (clerk_user_id, email)
     VALUES ($1, $2)
     ON CONFLICT (clerk_user_id)
     DO UPDATE SET email = EXCLUDED.email, updated_at = now()
     RETURNING id`,
    [identity.clerkUserId, identity.email],
  );
  return { ...identity, userId: result.rows[0].id };
}

export const requireRegisteredDevice = requireAppUser;
export const requireNotesStorageSession = requireAppUser;
