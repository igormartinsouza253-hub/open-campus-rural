import assert from "node:assert/strict";
import test from "node:test";
import { localLectureSummary, recordingExtension } from "./notes-recordings.ts";

test("escolhe extensões compactas compatíveis com o gravador", () => {
  assert.equal(recordingExtension("audio/webm;codecs=opus"), "webm");
  assert.equal(recordingExtension("audio/mp4"), "m4a");
  assert.equal(recordingExtension("audio/ogg"), "ogg");
});

test("gera um resumo local utilizável quando a IA externa não está disponível", () => {
  const summary = localLectureSummary("Fotossíntese converte energia luminosa em energia química. A clorofila participa da absorção da luz. A glicose armazena energia para a planta. O processo também libera oxigênio.");
  assert.match(summary, /Resumo da aula/);
  assert.match(summary, /Para revisar/);
  assert.match(summary, /Fotossíntese|clorofila|glicose/i);
});
