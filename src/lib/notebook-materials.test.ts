import assert from "node:assert/strict";
import test from "node:test";
import { canonicalNotebookMaterialMime, isSupportedNotebookMaterial, notebookMaterialKind, safeMaterialName, safeOneDriveItemName } from "./notebook-materials.ts";

test("classifica os principais arquivos acadêmicos", () => {
  assert.equal(notebookMaterialKind("aula.pdf"), "pdf");
  assert.equal(notebookMaterialKind("seminário.pptx"), "slides");
  assert.equal(notebookMaterialKind("gravação.m4a", "audio/mp4"), "audio");
  assert.equal(notebookMaterialKind("roteiro.docx"), "document");
});

test("higieniza nomes para o OneDrive institucional", () => {
  assert.equal(safeOneDriveItemName("Lista #2 100%.pdf"), "Lista _2 100_.pdf");
  assert.equal(safeOneDriveItemName("~rascunho."), "_rascunho");
});

test("aceita materiais acadêmicos e higieniza nomes", () => {
  assert.equal(isSupportedNotebookMaterial("imagem.png"), true);
  assert.equal(isSupportedNotebookMaterial("programa.exe"), false);
  assert.equal(isSupportedNotebookMaterial("pagina.html", "text/html"), false);
  assert.equal(isSupportedNotebookMaterial("imagem.svg", "image/svg+xml"), false);
  assert.equal(safeMaterialName('Aula: 01/08?.pdf'), "Aula_ 01_08_.pdf");
});

test("confere o conteúdo real antes de aceitar o MIME", () => {
  assert.equal(canonicalNotebookMaterialMime("imagem.png", "image/png", Uint8Array.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])), "image/png");
  assert.equal(canonicalNotebookMaterialMime("imagem.png", "image/png", new TextEncoder().encode("<script>alert(1)</script>")), null);
  assert.equal(canonicalNotebookMaterialMime("texto.txt", "text/plain", new TextEncoder().encode("Conteúdo acadêmico")), "text/plain; charset=utf-8");
  assert.equal(canonicalNotebookMaterialMime("programa.ps", "application/postscript", new TextEncoder().encode("%!PS-Adobe-2.0\n")), "application/postscript");
});
