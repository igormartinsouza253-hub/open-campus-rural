import { z } from "zod";
import { getPool } from "@/db";
import { isAuthError } from "@/lib/api-helpers";
import { requireAppUser } from "@/lib/auth";
import { oneDriveDownloadUrl } from "@/lib/onedrive";
import { analyzeRecording, MAX_TRANSCRIPTION_BYTES } from "@/lib/recording-analysis";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export const maxDuration = 300;

type RecordingAnalysisMetaRow = {
  size_bytes: number;
  object_size_bytes: number | null;
  storage_backend: string;
  storage_key: string | null;
  mime_type: string;
  file_name: string;
  transcript: string;
  summary: string;
  course_name: string;
  lesson_label: string | null;
};

type RecordingAnalysisBlobRow = {
  audio_data: Buffer | null;
  object_file_data: Buffer | null;
};

function toBytes(value: Buffer | null | undefined) {
  if (!value || !value.length) return null;
  const bytes = new Uint8Array(value.length);
  bytes.set(value);
  return bytes;
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const pool = getPool();
  let id = "";
  let userId = "";
  try {
    const session = await requireAppUser();
    userId = session.userId;
    const limit = checkRateLimit(`recordings:analyze:${userId}`, { limit: 5, windowMs: 60_000 });
    if (!limit.ok) return rateLimitResponse(limit.retryAfterSeconds);

    id = z.string().uuid().parse((await context.params).id);
    const body = await request.json().catch(() => null) as { regenerate?: unknown } | null;
    const regenerate = new URL(request.url).searchParams.get("regenerate") === "1" || body?.regenerate === true;

    const metaResult = await pool.query<RecordingAnalysisMetaRow>(
      `SELECT r.size_bytes,
              o.size_bytes AS object_size_bytes,
              COALESCE(o.storage_backend, 'postgres') AS storage_backend,
              o.storage_key,
              r.mime_type,
              r.file_name,
              r.transcript,
              r.summary,
              r.course_name,
              r.lesson_label
         FROM lecture_recordings r
         LEFT JOIN notebook_material_objects o
           ON o.id = r.object_id AND o.user_id = r.user_id
        WHERE r.id = $1 AND r.user_id = $2`,
      [id, userId],
    );
    const row = metaResult.rows[0];
    if (!row) return Response.json({ error: "Gravação não encontrada." }, { status: 404 });

    const sizeBytes = Math.max(row.object_size_bytes ?? 0, row.size_bytes ?? 0);
    const transcript = row.transcript || "";
    const summary = row.summary || "";
    const needsBytes = (regenerate || !transcript.trim()) && sizeBytes <= MAX_TRANSCRIPTION_BYTES;

    let audioData: Uint8Array | null = null;
    if (needsBytes) {
      const blobResult = await pool.query<RecordingAnalysisBlobRow>(
        `SELECT r.audio_data,
                o.file_data AS object_file_data
           FROM lecture_recordings r
           LEFT JOIN notebook_material_objects o
             ON o.id = r.object_id AND o.user_id = r.user_id
          WHERE r.id = $1 AND r.user_id = $2`,
        [id, userId],
      );
      const blob = blobResult.rows[0];
      audioData = toBytes(blob?.object_file_data) || toBytes(blob?.audio_data);
    }

    const analysis = await analyzeRecording({
      recording: {
        id,
        transcript,
        summary,
        courseName: row.course_name,
        lessonLabel: row.lesson_label,
        mimeType: row.mime_type,
        fileName: row.file_name,
        audioData,
        sizeBytes,
        storageBackend: row.storage_backend,
        storageKey: row.storage_key,
      },
      apiKey: process.env.OPENAI_API_KEY,
      regenerate,
      downloadAudio: async () => {
        if (!row.storage_key || sizeBytes > MAX_TRANSCRIPTION_BYTES) return null;
        const downloadUrl = await oneDriveDownloadUrl(userId, row.storage_key);
        const downloadResponse = await fetch(downloadUrl, { cache: "no-store", signal: AbortSignal.timeout(120_000) });
        if (!downloadResponse.ok) throw new Error("ONEDRIVE_AUDIO_DOWNLOAD_FAILED");
        return new Uint8Array(await downloadResponse.arrayBuffer());
      },
      store: {
        async markProcessing() {
          await pool.query(`UPDATE lecture_recordings SET status = 'processing', updated_at = now() WHERE id = $1 AND user_id = $2`, [id, userId]);
        },
        async saveComplete(transcript, summary) {
          await pool.query(
            `UPDATE lecture_recordings SET transcript = $3, summary = $4, status = 'complete', updated_at = now() WHERE id = $1 AND user_id = $2`,
            [id, userId, transcript, summary],
          );
        },
        async saveError(patch) {
          await pool.query(
            `UPDATE lecture_recordings SET status = 'error', transcript = COALESCE($3, transcript), updated_at = now() WHERE id = $1 AND user_id = $2`,
            [id, userId, patch?.transcript ?? null],
          );
        },
      },
    });
    return Response.json(analysis.body, { status: analysis.status });
  } catch (error) {
    if (id && userId) {
      await pool.query(`UPDATE lecture_recordings SET status = 'error', updated_at = now() WHERE id = $1 AND user_id = $2`, [id, userId]).catch(() => undefined);
    }
    if (isAuthError(error)) return Response.json({ error: "Acesso não autorizado." }, { status: 401 });
    if (error instanceof z.ZodError) return Response.json({ error: "Gravação inválida." }, { status: 400 });
    return Response.json({ error: "Não foi possível analisar a aula. Tente novamente." }, { status: 500 });
  }
}
