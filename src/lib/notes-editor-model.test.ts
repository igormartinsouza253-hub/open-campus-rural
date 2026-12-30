import assert from "node:assert/strict";
import test from "node:test";
import { Schema } from "@tiptap/pm/model";
import { EditorState, NodeSelection, TextSelection } from "@tiptap/pm/state";

const schema = new Schema({
  nodes: {
    doc: { content: "block+" },
    paragraph: { content: "text*", group: "block" },
    text: { group: "inline" },
    academicFormula: { group: "block", atom: true, attrs: { formula: { default: "x^2" } } },
    academicGraph: { group: "block", atom: true, attrs: { expressions: { default: "x^2" } } },
  },
});

test("mantém a ordem da digitação e avança o cursor após cada caractere", () => {
  let state = EditorState.create({ schema, doc: schema.node("doc", null, [schema.node("paragraph")]) });
  for (const character of "Campus Rural") state = state.apply(state.tr.insertText(character));

  assert.equal(state.doc.textContent, "Campus Rural");
  assert.equal(state.selection.from, "Campus Rural".length + 1);
});

test("insere um segundo bloco depois do bloco selecionado sem substituí-lo", () => {
  const paragraph = schema.node("paragraph", null, schema.text("Conteúdo"));
  const formula = schema.node("academicFormula", { formula: "x^2" });
  let state = EditorState.create({ schema, doc: schema.node("doc", null, [paragraph, formula]) });
  state = state.apply(state.tr.setSelection(NodeSelection.create(state.doc, paragraph.nodeSize)));

  const insertionPoint = state.selection.to;
  const transaction = state.tr
    .setSelection(TextSelection.near(state.doc.resolve(insertionPoint), 1))
    .insert(insertionPoint, schema.node("academicGraph", { expressions: "x^2; 2*x+1" }));
  state = state.apply(transaction);

  assert.deepEqual(Array.from({ length: state.doc.childCount }, (_, index) => state.doc.child(index).type.name), ["paragraph", "academicFormula", "academicGraph"]);
});
