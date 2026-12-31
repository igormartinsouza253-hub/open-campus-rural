import assert from "node:assert/strict";
import test from "node:test";
import { canDeleteMaterialObject, MATERIAL_OBJECT_RETENTION_SQL } from "./material-object-retention.ts";

test("mantém o objeto quando existe gravação e o workspace de notas é salvo", () => {
  assert.equal(canDeleteMaterialObject({ materialFiles: 0, recordings: 1 }), false);
  assert.match(MATERIAL_OBJECT_RETENTION_SQL, /lecture_recordings/);
  assert.match(MATERIAL_OBJECT_RETENTION_SQL, /notebook_material_files/);
});

test("material e gravação compartilhando o mesmo objeto nunca liberam o objeto", () => {
  assert.equal(canDeleteMaterialObject({ materialFiles: 1, recordings: 1 }), false);
  assert.equal(canDeleteMaterialObject({ materialFiles: 0, recordings: 1 }), false);
});

test("exclusão permanente do material sem quebrar a gravação mantém o objeto", () => {
  assert.equal(canDeleteMaterialObject({ materialFiles: 0, recordings: 1 }), false);
  assert.equal(canDeleteMaterialObject({ materialFiles: 0, recordings: 0 }), true);
});
