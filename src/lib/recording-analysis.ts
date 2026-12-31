import { localLectureSummary } from "./notes-recordings.ts";

export const OPENAI_TIMEOUT_MS = 120_000;
export const MAX_TRANSCRIPTION_BYTES = 25 * 1024 * 1024;

export type AnalyzeRecordingState = {
  id: string;
  transcript: string;
  summary: string;
  courseName: string;
  lessonLabel?: string | null;
  mimeType: string;
  fileName: string;
  audioData: Uint8Array | null;
  sizeBytes?: number;
  storageBackend: string;
  storageKey: string | null;
};

export type RecordingAnalysisStore = {
  markProcessing: () => Promise<void>;
  saveComplete: (transcript: string, summary: string) => Promise<void>;
  saveError: (patch?: { transcript?: string }) => Promise<void>;
};

export type RecordingAnalysisResult = { status: number; body: Record<string, unknown> };
type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

function responseText(payload: unknown) {
  const data = payload as { output_text?: string; output?: Array<{ content?: Array<{ text?: string }> }> };
  return data.output_text || data.output?.flatMap((item) => item.content || []).map((item) => item.text || "").join("\n").trim() || "";
}

function isTimeout(error: unknown) {
  return error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
}

export async function analyzeRecording(input: {
  recording: AnalyzeRecordingState;
  apiKey?: string;
  regenerate?: boolean;
  downloadAudio?: () => Promise<Uint8Array | null>;
  fetchImpl?: FetchLike;
  store: RecordingAnalysisStore;
}): Promise<RecordingAnalysisResult> {
  const { recording, regenerate = false, store } = input;
  const fetchImpl: FetchLike = input.fetchImpl ?? ((url, init) => fetch(url, init));
  const apiKey = input.apiKey?.trim();
  const existingTranscript = recording.transcript.trim();
  const existingSummary = recording.summary.trim();

  if (!regenerate && existingTranscript && existingSummary) {
    await store.saveComplete(recording.transcript, recording.summary);
    return { status: 200, body: { transcript: recording.transcript, summary: recording.summary, status: "complete" } };
  }

  await store.markProcessing();

  async function fail(status: number, message: string, patch?: { transcript?: string }): Promise<RecordingAnalysisResult> {
    await store.saveError(patch);
    return { status, body: { error: message } };
  }

  let transcript = regenerate ? "" : existingTranscript;
  let transcriptChanged = false;

  if (!transcript) {
    if (!apiKey) return fail(503, "Transcrição indisponível neste servidor. Configure a chave da OpenAI para transcrever.");
    if ((recording.sizeBytes ?? 0) > MAX_TRANSCRIPTION_BYTES) {
      return fail(413, "A gravação tem mais de 25 MB e não pode ser transcrita de uma vez. Divida-a em partes menores ou envie um áudio menor.");
    }
    let bytes: Uint8Array | null = recording.audioData && recording.audioData.length ? recording.audioData : null;
    if (!bytes && recording.storageBackend === "onedrive" && recording.storageKey && input.downloadAudio) {
      try {
        bytes = await input.downloadAudio();
      } catch {
        return fail(502, "Não foi possível baixar o áudio gravado no OneDrive. Tente novamente.");
      }
    }
    if (!bytes || !bytes.length) return fail(404, "Arquivo de áudio não encontrado para transcrição.");
    if (bytes.length > MAX_TRANSCRIPTION_BYTES) {
      return fail(413, "A gravação tem mais de 25 MB e não pode ser transcrita de uma vez. Divida-a em partes menores ou envie um áudio menor.");
    }
    try {
      const form = new FormData();
      form.set("model", process.env.OPENAI_TRANSCRIPTION_MODEL || "gpt-4o-mini-transcribe");
      form.set("language", "pt");
      form.set("file", new File([new Uint8Array(bytes)], recording.fileName, { type: recording.mimeType }));
      const response = await fetchImpl("https://api.openai.com/v1/audio/transcriptions", {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}` },
        body: form,
        signal: AbortSignal.timeout(OPENAI_TIMEOUT_MS),
      });
      if (!response.ok) {
        return fail(502, `A OpenAI não concluiu a transcrição (status ${response.status}). Tente novamente.`);
      }
      transcript = String(((await response.json()) as { text?: string }).text || "").trim();
      if (!transcript) return fail(502, "A transcrição não retornou texto. Tente novamente.");
      transcriptChanged = true;
    } catch (error) {
      return fail(isTimeout(error) ? 504 : 502, isTimeout(error) ? "A transcrição demorou demais e foi interrompida. Tente novamente." : "Não foi possível conectar ao serviço de transcrição. Tente novamente.");
    }
  }

  let summary = regenerate ? "" : existingSummary;
  if (!summary) {
    summary = localLectureSummary(transcript);
    if (apiKey && transcript) {
      try {
        const summaryResponse = await fetchImpl("https://api.openai.com/v1/responses", {
          method: "POST",
          headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
          body: JSON.stringify({
            model: process.env.OPENAI_SUMMARY_MODEL || "gpt-4.1-mini",
            input: `Você é um tutor universitário. Transforme a transcrição abaixo em uma anotação de aula fiel, em português do Brasil, usando Markdown. Inclua: resumo executivo, conceitos-chave, explicações organizadas, exemplos/fórmulas citados, dúvidas ou pontos incertos, perguntas para revisão e próximos passos. Não invente informações. Disciplina: ${recording.courseName}. Aula: ${recording.lessonLabel || "não informada"}.\n\nTRANSCRIÇÃO:\n${transcript.slice(0, 180_000)}`,
          }),
          signal: AbortSignal.timeout(OPENAI_TIMEOUT_MS),
        });
        if (!summaryResponse.ok) {
          return fail(502, `O áudio foi transcrito, mas o resumo não foi gerado (status ${summaryResponse.status}). Tente novamente para gerar o resumo.`, transcriptChanged ? { transcript } : undefined);
        }
        summary = responseText(await summaryResponse.json()) || summary;
      } catch (error) {
        return fail(isTimeout(error) ? 504 : 502, isTimeout(error) ? "O resumo demorou demais e foi interrompido. Tente novamente para gerar o resumo." : "O áudio foi transcrito, mas não foi possível gerar o resumo. Tente novamente para gerar o resumo.", transcriptChanged ? { transcript } : undefined);
      }
    }
  }

  await store.saveComplete(transcript, summary);
  return { status: 200, body: { transcript, summary, status: "complete" } };
}
