import assert from "node:assert/strict";
import test from "node:test";
import { academicClipboardTextToHtml, backlinkTitles, evaluateAcademicExpression, htmlToLatex, htmlToMarkdown, normalizeSelectedFormulaText, notesEnterAction, outlineFromHtml, slashCommandQuery, stripLegacyTitle } from "./notes-editor-utils.ts";

test("separa o título legado do conteúdo sem perder o corpo", () => {
  assert.equal(stripLegacyTitle('<h1 data-placeholder="Título">Limites</h1><p>Corpo</p>', "Limites"), "<p>Corpo</p>");
  assert.equal(stripLegacyTitle('<h1 data-placeholder="Título"></h1><p></p>', "Nota sem título"), "<p></p>");
});

test("gera sumário e backlinks acadêmicos", () => {
  assert.deepEqual(outlineFromHtml("<h2>Derivadas</h2><p>Veja [[Cálculo I]] e [[Álgebra]].</p>"), [{ id: "heading-0", level: 2, text: "Derivadas" }]);
  assert.deepEqual(backlinkTitles("Veja [[Cálculo I]], [[Álgebra]] e [[Cálculo I]]."), ["Cálculo I", "Álgebra"]);
});

test("exporta conteúdo básico para Markdown e LaTeX", () => {
  assert.match(htmlToMarkdown("<h2>Teste</h2><p><strong>Texto</strong></p>"), /## Teste/);
  assert.match(htmlToLatex("<h2>Teste</h2><p><strong>Texto</strong></p>"), /\\subsection\{Teste\}/);
});

test("preserva fórmulas, imagens, tabelas e código nas exportações", () => {
  const html = '<p>Energia: <span data-academic-inline-formula="" formula="E=mc^2"></span></p><div data-academic-formula="" formula="x^2 + 1"></div><img src="/imagem.png" alt="Gráfico"><table><tbody><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></tbody></table><pre><code>const x = 1;</code></pre>';
  const markdown = htmlToMarkdown(html);
  assert.match(markdown, /\$\$\s+x\^2 \+ 1\s+\$\$/);
  assert.match(markdown, /\$E=mc\^2\$/);
  assert.match(markdown, /!\[Gráfico\]\(\/imagem\.png\)/);
  assert.match(markdown, /\| A \| B \|/);
  assert.match(markdown, /```\s+const x = 1;/);
  const latex = htmlToLatex(html);
  assert.match(latex, /\\\[x\^2 \+ 1\\\]/);
  assert.match(latex, /\\\(E=mc\^2\\\)/);
  assert.match(latex, /\\includegraphics/);
  assert.match(latex, /\\begin\{tabular\}/);
  assert.match(latex, /\\begin\{verbatim\}/);
});

test("calcula células numéricas sem executar JavaScript", () => {
  assert.equal(evaluateAcademicExpression("(2 + 3) * 4^2"), 80);
  assert.equal(evaluateAcademicExpression("alert(1)"), null);
});

test("mantém um Enter no bloco atual e usa o segundo para criar outro bloco", () => {
  assert.equal(notesEnterAction({ selectionEmpty: true, parent: "paragraph" }), "line-break");
  assert.equal(notesEnterAction({ selectionEmpty: true, parent: "paragraph", previous: "hardBreak" }), "new-block");
});

test("preserva o Enter nativo em conteúdo estruturado", () => {
  assert.equal(notesEnterAction({ selectionEmpty: true, parent: "paragraph", inList: true }), "native");
  assert.equal(notesEnterAction({ selectionEmpty: true, parent: "heading", inHeading: true }), "native");
  assert.equal(notesEnterAction({ selectionEmpty: false, parent: "paragraph" }), "native");
});

test("converte fórmulas LaTeX coladas em nós acadêmicos", () => {
  const html = academicClipboardTextToHtml("A energia é $E=mc^2$.\n\n$$\\frac{a}{b}$$");
  assert.match(html || "", /data-academic-inline-formula/);
  assert.match(html || "", /formula="E=mc\^2"/);
  assert.match(html || "", /data-academic-formula/);
  assert.match(html || "", /formula="\\frac\{a\}\{b\}"/);
});

test("não interfere em texto colado sem fórmulas", () => {
  assert.equal(academicClipboardTextToHtml("Texto comum com R$ 20,00."), null);
});

test("reconhece fórmulas cujos delimitadores de exibição perderam as barras", () => {
  const html = academicClipboardTextToHtml("Para números fracionários:\n\n[\nB^{-1} = \\frac{1}{B}\n]\n\nFim.");
  assert.match(html || "", /data-academic-formula/);
  assert.match(html || "", /formula="B\^\{-1\} = \\frac\{1\}\{B\}"/);
  assert.doesNotMatch(html || "", /<p>\[<\/p>/);
});

test("limpa delimitadores ao converter uma seleção em fórmula", () => {
  assert.equal(normalizeSelectedFormulaText(" $$\\frac{a}{b}$$ "), "\\frac{a}{b}");
  assert.equal(normalizeSelectedFormulaText("[\nB^{-1} = \\frac{1}{B}\n]"), "B^{-1} = \\frac{1}{B}");
  assert.equal(normalizeSelectedFormulaText("E=mc^2"), "E=mc^2");
});

test("mantém a barra no texto e limita a consulta da paleta contextual", () => {
  assert.equal(slashCommandQuery("/tab"), "tab");
  assert.equal(slashCommandQuery("/"), "");
  assert.equal(slashCommandQuery("/ texto comum"), null);
  assert.equal(slashCommandQuery("/app/notas"), null);
  assert.equal(slashCommandQuery("texto"), null);
});
