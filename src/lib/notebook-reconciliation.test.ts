import assert from "node:assert/strict";
import test from "node:test";
import { academicNotebookId, academicNotebookSourceKey, consolidateAcademicNotebooks } from "./notebook-reconciliation.ts";

type NotebookFixture = {
  id: string;
  name: string;
  code: string;
  professor: string;
  period: string;
  color: string;
  custom?: boolean;
  sourceKey?: string;
  modules: Array<{ id: string; name: string; notes: Array<{ id: string; title?: string; html?: string; updatedAt: string }> }>;
};

function notebook(overrides: Partial<NotebookFixture> = {}): NotebookFixture {
  return {
    id: "old-id",
    name: "Disciplina Exemplo",
    code: "DISC101",
    professor: "Prof. Exemplo C",
    period: "2026.2",
    color: "#176b45",
    sourceKey: "2026.2|DISC101|T01",
    modules: [],
    ...overrides,
  };
}

test("a identidade acadêmica não depende da turma nem do professor", () => {
  assert.equal(academicNotebookSourceKey("2026.2", " disc 101 "), "2026.2|DISC101");
  assert.equal(academicNotebookId("2026.2", "DISC101"), "sigaa-2026-2-DISC101");
});

test("consolida cadernos duplicados e preserva o que contém notas", () => {
  const populated = notebook({
    modules: [{ id: "calculo-1", name: "Limites", notes: [{ id: "note-1", title: "Aula inicial", html: "<p>Conteúdo</p>", updatedAt: "2026-08-10T10:00:00.000Z" }] }],
  });
  const duplicate = notebook({ id: "new-id", professor: "Prof. Exemplo C", sourceKey: "2026.2|DISC101|T02", modules: [] });

  const result = consolidateAcademicNotebooks([populated, duplicate]);

  assert.equal(result.length, 1);
  assert.equal(result[0].id, "old-id");
  assert.equal(result[0].modules[0].notes[0].id, "note-1");
});

test("mantém cadernos pessoais separados de disciplinas do SIGAA", () => {
  const academic = notebook();
  const personal = notebook({ id: "personal", custom: true, sourceKey: undefined });
  assert.equal(consolidateAcademicNotebooks([academic, personal]).length, 2);
});

test("mescla notas diferentes existentes nos dois duplicados", () => {
  const first = notebook({ modules: [{ id: "module", name: "Unidade 1", notes: [{ id: "a", updatedAt: "2026-08-10T10:00:00.000Z" }] }] });
  const second = notebook({ id: "other", modules: [{ id: "module", name: "Unidade 1", notes: [{ id: "b", updatedAt: "2026-08-11T10:00:00.000Z" }] }] });
  const [merged] = consolidateAcademicNotebooks([first, second]);
  assert.deepEqual(merged.modules[0].notes.map((note) => note.id).sort(), ["a", "b"]);
});
