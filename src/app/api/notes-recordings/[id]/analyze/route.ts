import { z } from "zod";
import { getPool } from "@/db";
import { isAuthError } from "@/lib/api-helpers";
import { requireAppUser } from "@/lib/auth";
import { localLectureSummary } from "@/lib/notes-recordings";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export const maxDuration = 300;

function responseText(payload: unknown) {
  const data = payload as { output_text?: string; output?: Array<{ content?: Array<{ text?: string }> }> };
  return data.output_text || data.output?.flatMap((item) => item.content || []).map((item) => item.text || "").join("\n").trim() || "";
}

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const pool = getPool();
  let id = "";
  let userId = "";
  try {
    const session = await requireAppUser();
    userId = session.userId;
    const limit = checkRateLimit(`recordings:analyze:${userId}`, { limit: 5, windowMs: 60_000 });
    if (!limit.ok) return rateLimitResponse(limit.retryAfterSeconds);

    id = z.string().uuid().parse((await context.params).id);
    const result = await pool.query<{
      audio_data: Buffer | null;
      mime_type: string;
      file_name: string;
      transcript: string;
      course_name: string;
      lesson_label: string | null;
    }>(
      `SELECT COALESCE(o.file_data, r.audio_data) AS audio_data,
              r.mime_type,
              r.file_name,
              r.transcript,
              r.course_name,
              r.lesson_label
         FROM lecture_recordings r
         LEFT JOIN notebook_material_objects o
           ON o.id = r.object_id AND o.user_id = r.user_id
        WHERE r.id = $1 AND r.user_id = $2`,
      [id, userId],
    );
    const row = result.rows[0];
    if (!row) return Response.json({ error: "Gravação não encontrada." }, { status: 404 });

    await pool.query(`UPDATE lecture_recordings SET status = 'processing', updated_at = now() WHERE id = $1 AND user_id = $2`, [id, userId]);
    const apiKey = process.env.OPENAI_API_KEY;
    let transcript = row.transcript;
    if (!transcript.trim()) {
      if (!apiKey) {
        return Response.json({ error: "Transcrição indisponível neste servidor." }, { status: 503 });
      }
      if (!row.audio_data || !row.audio_data.length) {
        return Response.json({ error: "Arquivo de áudio não encontrado." }, { status: 404 });
      }
      if (row.audio_data.length > 25 * 1024 * 1024) {
        return Response.json({ error: "A gravação é muito longa para uma única transcrição. Divida-a em partes menores." }, { status: 413 });
      }
      const audio = new Uint8Array(row.audio_data.length);
      audio.set(row.audio_data);
      const form = new FormData();
      form.set("model", process.env.OPENAI_TRANSCRIPTION_MODEL || "gpt-4o-mini-transcribe");
      form.set("language", "pt");
      form.set("file", new File([audio], row.file_name, { type: row.mime_type }));
      const transcriptionResponse = await fetch("https://api.openai.com/v1/audio/transcriptions", {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}` },
        body: form,
      });
      if (!transcriptionResponse.ok) {
        throw new Error("TRANSCRIPTION_UPSTREAM_FAILED");
      }
      transcript = String(((await transcriptionResponse.json()) as { text?: string }).text || "").trim();
    }

    let summary = localLectureSummary(transcript);
    if (apiKey && transcript) {
      const summaryResponse = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({
          model: process.env.OPENAI_SUMMARY_MODEL || "gpt-4.1-mini",
          input: `Você é um tutor universitário. Transforme a transcrição abaixo em uma anotação de aula fiel, em português do Brasil, usando Markdown. Inclua: resumo executivo, conceitos-chave, explicações organizadas, exemplos/fórmulas citados, dúvidas ou pontos incertos, perguntas para revisão e próximos passos. Não invente informações. Disciplina: ${row.course_name}. Aula: ${row.lesson_label || "não informada"}.\n\nTRANSCRIÇÃO:\n${transcript.slice(0, 180_000)}`,
        }),
      });
      if (summaryResponse.ok) summary = responseText(await summaryResponse.json()) || summary;
    }

    await pool.query(
      `UPDATE lecture_recordings SET transcript = $3, summary = $4, status = 'complete', updated_at = now() WHERE id = $1 AND user_id = $2`,
      [id, userId, transcript, summary],
    );
    return Response.json({ transcript, summary, status: "complete" });
  } catch (error) {
    if (id && userId) {
      await pool.query(`UPDATE lecture_recordings SET status = 'error', updated_at = now() WHERE id = $1 AND user_id = $2`, [id, userId]).catch(() => undefined);
    }
    if (isAuthError(error)) return Response.json({ error: "Acesso não autorizado." }, { status: 401 });
    if (error instanceof z.ZodError) return Response.json({ error: "Gravação inválida." }, { status: 400 });
    return Response.json({ error: "Não foi possível analisar a aula." }, { status: 500 });
  }
}
