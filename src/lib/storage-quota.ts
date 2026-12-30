import "server-only";

import { getPool } from "@/db";

export const USER_STORAGE_QUOTA_BYTES = 250 * 1024 * 1024; // 250 MB por usuário

export async function getUserStorageUsageBytes(userId: string): Promise<number> {
  const result = await getPool().query<{ total: string }>(
    `SELECT (
       COALESCE((SELECT SUM(size_bytes) FROM notebook_material_objects WHERE user_id = $1), 0)
       + COALESCE((SELECT SUM(size_bytes) FROM lecture_recordings WHERE user_id = $1 AND object_id IS NULL), 0)
     )::text AS total`,
    [userId],
  );
  return Number(result.rows[0]?.total || 0);
}

export async function hasUserStorageQuota(userId: string, additionalBytes: number): Promise<boolean> {
  if (additionalBytes <= 0) return true;
  const used = await getUserStorageUsageBytes(userId);
  return used + additionalBytes <= USER_STORAGE_QUOTA_BYTES;
}
