import assert from "node:assert/strict";
import test from "node:test";
import { analyzeRecording, MAX_TRANSCRIPTION_BYTES, type AnalyzeRecordingState, type RecordingAnalysisStore } from "./recording-analysis.ts";

function recording(overrides: Partial<AnalyzeRecordingState> = {}): AnalyzeRecordingState {
  return {
    id: "123e4567-e89b-42d3-a456-426614174000",
    transcript: "",
    summary: "",
    courseName: "Sistemas de Informação",
    lessonLabel: "Aula 1",
    mimeType: "audio/webm",
    fileName: "aula.webm",
    audioData: new Uint8Array([1, 2, 3]),
    storageBackend: "postgres",
    storageKey: null,
    ...overrides,
  };
}

function memoryStore() {
  const events: string[] = [];
  const errors: Array<{ transcript?: string } | undefined> = [];
  const store: RecordingAnalysisStore = {
    async markProcessing() { events.push("processing"); },
    async saveComplete(transcript, summary) { events.push(`complete:${transcript}:${summary}`); },
    async saveError(patch) { events.push("error"); errors.push(patch); },
  };
  return { store, events, errors };
}

test("não regenera transcrição e resumo já existentes sem ação explícita", async () => {
  const { store, events } = memoryStore();
  let calls = 0;
  const result = await analyzeRecording({
    recording: recording({ transcript: "Transcrição pronta", summary: "Resumo pronto" }),
    apiKey: "test-key",
    store,
    fetchImpl: async () => { calls += 1; return new Response("{}"); },
  });
  assert.equal(result.status, 200);
  assert.equal(result.body.status, "complete");
  assert.equal(calls, 0);
  assert.deepEqual(events, ["complete:Transcrição pronta:Resumo pronto"]);
});

test("sem chave OpenAI restaura o status para error com mensagem clara", async () => {
  const { store, events } = memoryStore();
  const result = await analyzeRecording({ recording: recording(), store, fetchImpl: async () => { throw new Error("não deveria chamar"); } });
  assert.equal(result.status, 503);
  assert.match(String(result.body.error), /OpenAI/);
  assert.deepEqual(events, ["processing", "error"]);
});

test("áudio ausente restaura o status para error", async () => {
  const { store, events } = memoryStore();
  const result = await analyzeRecording({ recording: recording({ audioData: null }), apiKey: "test-key", store, fetchImpl: async () => { throw new Error("não deveria chamar"); } });
  assert.equal(result.status, 404);
  assert.deepEqual(events, ["processing", "error"]);
});

test("áudio acima de 25 MB é recusado de forma recuperável sem chamar a OpenAI", async () => {
  const { store, events } = memoryStore();
  let calls = 0;
  const result = await analyzeRecording({
    recording: recording({ audioData: new Uint8Array(MAX_TRANSCRIPTION_BYTES + 1) }),
    apiKey: "test-key",
    store,
    fetchImpl: async () => { calls += 1; return new Response("{}"); },
  });
  assert.equal(result.status, 413);
  assert.match(String(result.body.error), /25 MB/);
  assert.equal(calls, 0);
  assert.deepEqual(events, ["processing", "error"]);
});

test("recusa pelo size_bytes da gravação antes de baixar do OneDrive", async () => {
  const { store, events } = memoryStore();
  let downloads = 0;
  let calls = 0;
  const result = await analyzeRecording({
    recording: recording({ audioData: null, sizeBytes: MAX_TRANSCRIPTION_BYTES + 1, storageBackend: "onedrive", storageKey: "item-1" }),
    apiKey: "test-key",
    store,
    downloadAudio: async () => { downloads += 1; return new Uint8Array([1]); },
    fetchImpl: async () => { calls += 1; return new Response("{}"); },
  });
  assert.equal(result.status, 413);
  assert.match(String(result.body.error), /25 MB/);
  assert.equal(downloads, 0);
  assert.equal(calls, 0);
  assert.deepEqual(events, ["processing", "error"]);
});

test("baixa o áudio do OneDrive quando file_data está vazio e conclui", async () => {
  const { store, events } = memoryStore();
  const urls: string[] = [];
  const result = await analyzeRecording({
    recording: recording({ audioData: null, storageBackend: "onedrive", storageKey: "item-1" }),
    apiKey: "test-key",
    store,
    downloadAudio: async () => new Uint8Array([4, 5, 6]),
    fetchImpl: async (url) => {
      urls.push(url);
      if (url.endsWith("/audio/transcriptions")) return Response.json({ text: "Fotossíntese converte luz em energia química." });
      return Response.json({ output_text: "## Resumo\n\nAula sobre fotossíntese." });
    },
  });
  assert.equal(result.status, 200);
  assert.equal(result.body.status, "complete");
  assert.deepEqual(urls, ["https://api.openai.com/v1/audio/transcriptions", "https://api.openai.com/v1/responses"]);
  assert.equal(events[0], "processing");
  assert.match(events[1], /^complete:Fotossíntese/);
});

test("timeout da OpenAI restaura o status para error", async () => {
  const { store, events } = memoryStore();
  const timeout = new Error("tempo esgotado");
  timeout.name = "TimeoutError";
  const result = await analyzeRecording({
    recording: recording(),
    apiKey: "test-key",
    store,
    fetchImpl: async () => { throw timeout; },
  });
  assert.equal(result.status, 504);
  assert.match(String(result.body.error), /demorou demais/);
  assert.deepEqual(events, ["processing", "error"]);
});

test("erro da OpenAI na transcrição restaura o status para error", async () => {
  const { store, events } = memoryStore();
  const result = await analyzeRecording({
    recording: recording(),
    apiKey: "test-key",
    store,
    fetchImpl: async () => new Response("erro", { status: 500 }),
  });
  assert.equal(result.status, 502);
  assert.deepEqual(events, ["processing", "error"]);
});

test("falha no resumo preserva a transcrição e restaura o status para error", async () => {
  const { store, events, errors } = memoryStore();
  const result = await analyzeRecording({
    recording: recording(),
    apiKey: "test-key",
    store,
    fetchImpl: async (url) => {
      if (url.endsWith("/audio/transcriptions")) return Response.json({ text: "Aula sobre grafos e árvores." });
      return new Response("erro", { status: 503 });
    },
  });
  assert.equal(result.status, 502);
  assert.deepEqual(events, ["processing", "error"]);
  assert.equal(errors[0]?.transcript, "Aula sobre grafos e árvores.");
});

test("com transcrição existente gera apenas o resumo sem transcrever de novo", async () => {
  const { store } = memoryStore();
  const urls: string[] = [];
  const result = await analyzeRecording({
    recording: recording({ transcript: "Texto já transcrito.", summary: "" }),
    apiKey: "test-key",
    store,
    fetchImpl: async (url) => {
      urls.push(url);
      return Response.json({ output_text: "## Resumo\n\nPronto." });
    },
  });
  assert.equal(result.status, 200);
  assert.deepEqual(urls, ["https://api.openai.com/v1/responses"]);
});
