import assert from "node:assert/strict";
import test from "node:test";
import { inspectNotebookMaterialReferences } from "./notebook-material-references.ts";

test("encontra imagens e materiais pessoais referenciados pelas notas", () => {
  const embedded = "123e4567-e89b-42d3-a456-426614174000";
  const linked = "123e4567-e89b-42d3-a456-426614174001";
  const result = inspectNotebookMaterialReferences({ notebooks: [{ id: "book-1", modules: [{ notes: [{ id: "note-1", html: `<img src=\"/api/notebook-materials/${embedded}/content\">`, academicLinks: { materialIds: [linked, "sigaa-material"] } }] }] }], trash: [{ notebookId: "book-trash" }] });
  assert.deepEqual(result.notebookIds.sort(), ["book-1", "book-trash"]);
  assert.deepEqual(result.references, [{ materialId: embedded, noteId: "note-1", kind: "embedded" }, { materialId: linked, noteId: "note-1", kind: "linked" }]);
});
