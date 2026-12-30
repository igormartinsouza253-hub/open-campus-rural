import assert from "node:assert/strict";
import test from "node:test";
import { normalizeNotebookLink, notebookLinkHost, reconcileNotebookMetadata } from "./notebook-links.ts";

test("normaliza links de recursos externos do caderno", () => {
  assert.equal(normalizeNotebookLink("notebooklm.google.com/notebook/123"), "https://notebooklm.google.com/notebook/123");
  assert.equal(normalizeNotebookLink("https://drive.google.com/file/abc"), "https://drive.google.com/file/abc");
  assert.equal(notebookLinkHost("https://www.youtube.com/watch?v=1"), "youtube.com");
});

test("bloqueia protocolos inseguros nos links do caderno", () => {
  assert.equal(normalizeNotebookLink("javascript:alert(1)"), null);
  assert.equal(normalizeNotebookLink("data:text/html,teste"), null);
});

test("preserva links remotos quando o dispositivo novo ainda não possui metadados", () => {
  const remote = [{ id: "link-1", label: "NotebookLM", url: "https://notebooklm.google.com/" }];
  assert.deepEqual(reconcileNotebookMetadata(undefined, remote), remote);
});

test("mantém a remoção explícita feita no dispositivo atual", () => {
  const remote = [{ id: "link-1", label: "Drive", url: "https://drive.google.com/" }];
  assert.deepEqual(reconcileNotebookMetadata([], remote), []);
});
