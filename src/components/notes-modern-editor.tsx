"use client";

import { Extension, Node, mergeAttributes, type Editor } from "@tiptap/core";
import Color from "@tiptap/extension-color";
import FontFamily from "@tiptap/extension-font-family";
import Highlight from "@tiptap/extension-highlight";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import Paragraph from "@tiptap/extension-paragraph";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import { TableCell, TableHeader, TableKit } from "@tiptap/extension-table";
import TextAlign from "@tiptap/extension-text-align";
import { FontSize, TextStyle } from "@tiptap/extension-text-style";
import { EditorContent, NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer, useEditor, type NodeViewProps } from "@tiptap/react";
import { DOMSerializer, Fragment, type Node as ProseMirrorNode } from "@tiptap/pm/model";
import { NodeSelection, Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import StarterKit from "@tiptap/starter-kit";
import {
  AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, BookOpen, Braces, ChevronDown, ChevronRight,
  Check, ClipboardPaste, Code2, Columns3, Command, Copy, Download, Eraser, FileText, FlaskConical, FunctionSquare, GripVertical, Heading1, Heading2,
  ImagePlus, Italic, Link2, List, ListOrdered, Mic, Minus, Network, PanelRight, Palette, Pilcrow, Quote, Redo2, Search, Sigma,
  MoveDown, MoveUp, RemoveFormatting, Rows3, Strikethrough, Subscript as SubscriptIcon, Superscript as SuperscriptIcon,
  Table2, Trash2, Underline, Undo2, Unlink2, Upload, X,
} from "lucide-react";
import katex from "katex";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { NotesCourseResources } from "@/components/notes-course-resources";
import { NotesLectureRecorder } from "@/components/notes-lecture-recorder";
import type { AcademicActivity, AcademicCourse } from "@/lib/academic-types";
import { appendNotebookMaterialMetadata } from "@/lib/notebook-materials";
import { academicClipboardTextToHtml, backlinkTitles, escapeAcademicHtml, evaluateAcademicExpression, htmlToLatex, htmlToMarkdown, normalizeSelectedFormulaText, notesEnterAction, outlineFromHtml, slashCommandQuery, stripLegacyTitle } from "@/lib/notes-editor-utils";
import { MAX_IMPORT_BYTES, sanitizeAcademicHtml } from "@/lib/sanitize-html";
import { cn } from "@/lib/utils";

type RelatedNote = { id: string; title: string; html: string; notebook: string };
type EditorNotebook = { id: string; name: string; code: string; period: string };
export type NotesEditorHandle = { setContent: (html: string) => void; focus: () => void };
type ComposerKind = "formula" | "graph" | "citation" | "diagram" | "calculation" | "exercise" | null;
type CommandKind = Exclude<ComposerKind, null> | "table" | "image" | "divider" | "code" | "quote";
type EditorCommand = { kind: CommandKind; label: string; description: string; icon: React.ElementType };

const EDITOR_COMMANDS: EditorCommand[] = [{ kind: "formula", label: "Fórmula matemática", description: "Equação em LaTeX com teclado matemático", icon: Sigma }, { kind: "graph", label: "Gráfico de funções", description: "Plote uma ou mais funções", icon: FunctionSquare }, { kind: "table", label: "Tabela", description: "Tabela editável com linhas e colunas", icon: Table2 }, { kind: "image", label: "Imagem", description: "Enviar e salvar na sua conta", icon: ImagePlus }, { kind: "citation", label: "Citação ABNT", description: "Trecho e referência bibliográfica", icon: Quote }, { kind: "exercise", label: "Exercício", description: "Bloco de atividade acadêmica", icon: BookOpen }, { kind: "diagram", label: "Diagrama científico", description: "Representação de processo ou conceito", icon: FlaskConical }, { kind: "calculation", label: "Célula de cálculo", description: "Expressão calculável", icon: Braces }, { kind: "quote", label: "Bloco de citação", description: "Destaque uma fala ou referência", icon: Quote }, { kind: "code", label: "Bloco de código", description: "Código em fonte monoespaçada", icon: Code2 }, { kind: "divider", label: "Divisor", description: "Separe visualmente as seções", icon: Minus }];

const THEME_COLORS = [
  ["#000000", "#FFFFFF", "#44546A", "#E7E6E6", "#4472C4", "#ED7D31", "#A5A5A5", "#FFC000", "#5B9BD5", "#70AD47"],
  ["#7F7F7F", "#F2F2F2", "#D6DCE4", "#D9E2F3", "#FCE4D6", "#E2F0D9", "#FFF2CC", "#DDEBF7", "#E4DFEC", "#F4CCCC"],
  ["#3F3F3F", "#D9D9D9", "#8497B0", "#B4C6E7", "#F8CBAD", "#C6E0B4", "#FFE699", "#BDD7EE", "#C9C2DB", "#EA9999"],
  ["#1F1F1F", "#BFBFBF", "#323E4F", "#8EAADB", "#F4B183", "#A9D18E", "#FFD966", "#9CC2E5", "#AEA2C5", "#E06666"],
  ["#0C0C0C", "#A6A6A6", "#222B35", "#2F5597", "#C65911", "#548235", "#BF9000", "#2E75B6", "#8064A2", "#C00000"],
];
const STANDARD_COLORS = ["#C00000", "#FF0000", "#FFC000", "#FFFF00", "#92D050", "#00B050", "#00B0F0", "#0070C0", "#002060", "#7030A0"];
const PASTEL_HIGHLIGHTS = [
  { label: "Amarelo", color: "#FDE68A" },
  { label: "Verde", color: "#BBF7D0" },
  { label: "Azul", color: "#BFDBFE" },
  { label: "Rosa", color: "#FBCFE8" },
  { label: "Lilás", color: "#DDD6FE" },
  { label: "Pêssego", color: "#FED7AA" },
  { label: "Menta", color: "#99F6E4" },
  { label: "Cinza", color: "#E2E8F0" },
];

type MathKey = { label: string; insert: string; name: string; wide?: boolean };
const MATH_KEY_GROUPS: { id: string; label: string; keys: MathKey[] }[] = [
  { id: "basic", label: "Básico", keys: [
    { label: "7", insert: "7", name: "sete" }, { label: "8", insert: "8", name: "oito" }, { label: "9", insert: "9", name: "nove" }, { label: "\\div", insert: "\\div ", name: "divisão" },
    { label: "4", insert: "4", name: "quatro" }, { label: "5", insert: "5", name: "cinco" }, { label: "6", insert: "6", name: "seis" }, { label: "\\times", insert: "\\times ", name: "multiplicação" },
    { label: "1", insert: "1", name: "um" }, { label: "2", insert: "2", name: "dois" }, { label: "3", insert: "3", name: "três" }, { label: "-", insert: "-", name: "menos" },
    { label: "0", insert: "0", name: "zero" }, { label: ".", insert: ".", name: "decimal" }, { label: "=", insert: "=", name: "igual" }, { label: "+", insert: "+", name: "mais" },
    { label: "(", insert: "(|)", name: "parênteses" }, { label: "|x|", insert: "\\left\\lvert | \\right\\rvert", name: "valor absoluto" }, { label: "\\pi", insert: "\\pi ", name: "pi" }, { label: "\\infty", insert: "\\infty", name: "infinito" },
  ] },
  { id: "algebra", label: "Álgebra", keys: [
    { label: "\\frac{a}{b}", insert: "\\frac{|}{}", name: "fração" }, { label: "x^2", insert: "^{2}", name: "quadrado" }, { label: "x^n", insert: "^{|}", name: "potência" }, { label: "x_n", insert: "_{|}", name: "subscrito" },
    { label: "\\sqrt{x}", insert: "\\sqrt{|}", name: "raiz quadrada" }, { label: "\\sqrt[n]{x}", insert: "\\sqrt[|]{}", name: "raiz de índice n" }, { label: "\\log_a x", insert: "\\log_{|}()", name: "logaritmo" }, { label: "\\ln x", insert: "\\ln(|)", name: "logaritmo natural" },
    { label: "x!", insert: "!", name: "fatorial" }, { label: "\\%", insert: "\\%", name: "porcentagem" }, { label: "\\binom{n}{k}", insert: "\\binom{|}{}", name: "binomial" }, { label: "\\overline{x}", insert: "\\overline{|}", name: "barra superior" },
    { label: "\\pm", insert: "\\pm ", name: "mais ou menos" }, { label: "\\mp", insert: "\\mp ", name: "menos ou mais" }, { label: "\\cdot", insert: "\\cdot ", name: "produto" }, { label: "\\frac{d}{dx}", insert: "\\frac{d}{d|}", name: "operador derivada" },
  ] },
  { id: "trig", label: "Trigonometria", keys: [
    { label: "\\sin", insert: "\\sin(|)", name: "seno" }, { label: "\\cos", insert: "\\cos(|)", name: "cosseno" }, { label: "\\tan", insert: "\\tan(|)", name: "tangente" }, { label: "\\cot", insert: "\\cot(|)", name: "cotangente" },
    { label: "\\sec", insert: "\\sec(|)", name: "secante" }, { label: "\\csc", insert: "\\csc(|)", name: "cossecante" }, { label: "\\arcsin", insert: "\\arcsin(|)", name: "arco seno" }, { label: "\\arccos", insert: "\\arccos(|)", name: "arco cosseno" },
    { label: "\\arctan", insert: "\\arctan(|)", name: "arco tangente" }, { label: "\\sinh", insert: "\\sinh(|)", name: "seno hiperbólico" }, { label: "\\cosh", insert: "\\cosh(|)", name: "cosseno hiperbólico" }, { label: "\\tanh", insert: "\\tanh(|)", name: "tangente hiperbólica" },
    { label: "\\theta", insert: "\\theta", name: "teta" }, { label: "\\degree", insert: "^{\\circ}", name: "graus" }, { label: "2\\pi", insert: "2\\pi", name: "dois pi" }, { label: "e^{ix}", insert: "e^{i|}", name: "forma de Euler" },
  ] },
  { id: "calculus", label: "Cálculo", keys: [
    { label: "\\int", insert: "\\int | \\, dx", name: "integral" }, { label: "\\int_a^b", insert: "\\int_{|}^{} \\, dx", name: "integral definida" }, { label: "\\iint", insert: "\\iint | \\, dA", name: "integral dupla" }, { label: "\\oint", insert: "\\oint | \\, ds", name: "integral de linha" },
    { label: "\\sum", insert: "\\sum_{|}^{}", name: "somatório" }, { label: "\\prod", insert: "\\prod_{|}^{}", name: "produtório" }, { label: "\\lim", insert: "\\lim_{| \\to }", name: "limite" }, { label: "\\partial", insert: "\\partial ", name: "derivada parcial" },
    { label: "\\frac{dy}{dx}", insert: "\\frac{d|}{dx}", name: "derivada" }, { label: "\\nabla", insert: "\\nabla ", name: "nabla" }, { label: "\\Delta", insert: "\\Delta ", name: "delta" }, { label: "dx", insert: "\\, dx", name: "diferencial" },
    { label: "\\infty", insert: "\\infty", name: "infinito" }, { label: "\\to", insert: "\\to ", name: "tende a" }, { label: "\\approx", insert: "\\approx ", name: "aproximadamente" }, { label: "\\therefore", insert: "\\therefore ", name: "portanto" },
  ] },
  { id: "symbols", label: "Símbolos", keys: [
    { label: "\\alpha", insert: "\\alpha ", name: "alfa" }, { label: "\\beta", insert: "\\beta ", name: "beta" }, { label: "\\gamma", insert: "\\gamma ", name: "gama" }, { label: "\\delta", insert: "\\delta ", name: "delta minúsculo" },
    { label: "\\lambda", insert: "\\lambda ", name: "lambda" }, { label: "\\mu", insert: "\\mu ", name: "mi" }, { label: "\\rho", insert: "\\rho ", name: "rô" }, { label: "\\sigma", insert: "\\sigma ", name: "sigma" },
    { label: "\\phi", insert: "\\phi ", name: "fi" }, { label: "\\omega", insert: "\\omega ", name: "ômega" }, { label: "\\leq", insert: "\\leq ", name: "menor ou igual" }, { label: "\\geq", insert: "\\geq ", name: "maior ou igual" },
    { label: "\\neq", insert: "\\neq ", name: "diferente" }, { label: "\\in", insert: "\\in ", name: "pertence" }, { label: "\\notin", insert: "\\notin ", name: "não pertence" }, { label: "\\subset", insert: "\\subset ", name: "subconjunto" },
    { label: "\\cup", insert: "\\cup ", name: "união" }, { label: "\\cap", insert: "\\cap ", name: "interseção" }, { label: "\\mathbb{R}", insert: "\\mathbb{R}", name: "números reais" }, { label: "\\emptyset", insert: "\\emptyset", name: "conjunto vazio" },
  ] },
];

function DraggableParagraphView({ editor, getPos, node, selected }: NodeViewProps) {
  const [pasteOpen, setPasteOpen] = useState(false);
  const position = () => { const value = getPos(); return typeof value === "number" ? value : null; };
  const selectBlock = () => { const pos = position(); if (pos !== null) editor.chain().focus().setNodeSelection(pos).run(); };
  const deleteBlock = () => { const pos = position(); if (pos !== null) editor.chain().focus().deleteRange({ from: pos, to: pos + node.nodeSize }).run(); };
  const duplicateBlock = () => { const pos = position(); if (pos !== null) editor.chain().focus().insertContentAt(pos + node.nodeSize, node.toJSON()).run(); };
  const setBlockType = (type: "paragraph" | "heading", level?: 1 | 2) => { const pos = position(); if (pos === null) return; const chain = editor.chain().focus().setNodeSelection(pos); if (type === "paragraph") chain.setParagraph().run(); else chain.setHeading({ level: level ?? 1 }).run(); };
  const pasteAfterBlock = async (mode: "rich" | "plain") => {
    const pos = position();
    setPasteOpen(false);
    if (pos === null) return;
    try {
      let html = ""; let text = "";
      if (mode === "rich" && navigator.clipboard.read) {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          if (!html && item.types.includes("text/html")) html = await (await item.getType("text/html")).text();
          if (!text && item.types.includes("text/plain")) text = await (await item.getType("text/plain")).text();
        }
      } else text = await navigator.clipboard.readText();
      if (!text && html) text = new DOMParser().parseFromString(html, "text/html").body.textContent || "";
      const content = mode === "rich" ? normalizeAcademicClipboard(html, text) || plainClipboardTextToHtml(text) : plainClipboardTextToHtml(text);
      if (!content) { toast.info("A área de transferência está vazia."); return; }
      editor.chain().focus().insertContentAt(pos + node.nodeSize, content).run();
    } catch {
      toast.info(mode === "rich" ? "O navegador bloqueou o acesso. Use Ctrl+V para manter a formatação." : "O navegador bloqueou o acesso. Use Ctrl+Shift+V para colar sem formatação.");
    }
  };
  return <NodeViewWrapper className={cn("notion-paragraph", selected && "is-selected")}>
    <div contentEditable={false} className="notion-block-controls"><button type="button" draggable="true" data-drag-handle aria-label="Mover bloco; botão direito seleciona" title="Arraste para mover · botão direito para selecionar" onContextMenu={(event) => { event.preventDefault(); selectBlock(); }} className="notion-drag-handle"><GripVertical/></button></div>
    {selected && <div contentEditable={false} className="notion-block-menu" role="toolbar" aria-label="Ações do parágrafo"><span>Bloco selecionado</span><button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => setBlockType("paragraph")} title="Transformar em parágrafo"><Pilcrow/></button><button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => setBlockType("heading", 1)} title="Transformar em título"><Heading1/></button><button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => setBlockType("heading", 2)} title="Transformar em subtítulo"><Heading2/></button><button type="button" onMouseDown={(event) => event.preventDefault()} onClick={duplicateBlock} title="Duplicar bloco"><Copy/></button><div className="notion-block-paste"><button type="button" aria-haspopup="menu" aria-expanded={pasteOpen} onMouseDown={(event) => event.preventDefault()} onClick={() => setPasteOpen((value) => !value)} title="Colar depois do bloco"><ClipboardPaste/></button>{pasteOpen && <div role="menu" aria-label="Opções de colagem do bloco"><button type="button" role="menuitem" onMouseDown={(event) => event.preventDefault()} onClick={() => void pasteAfterBlock("rich")}><ClipboardPaste/><span><strong>Manter formatação</strong><small>Títulos, listas, tabelas e fórmulas</small></span></button><button type="button" role="menuitem" onMouseDown={(event) => event.preventDefault()} onClick={() => void pasteAfterBlock("plain")}><RemoveFormatting/><span><strong>Sem formatação</strong><small>Somente texto</small></span></button></div>}</div><button type="button" onMouseDown={(event) => event.preventDefault()} onClick={deleteBlock} title="Excluir bloco" className="is-danger"><Trash2/></button><kbd>Backspace</kbd></div>}
    <NodeViewContent className="notion-paragraph-content" style={{ textAlign: (["left", "center", "right", "justify"].includes(String(node.attrs.textAlign)) ? node.attrs.textAlign : "left") as React.CSSProperties["textAlign"] }}/>
  </NodeViewWrapper>;
}

const DraggableParagraph = Paragraph.extend({
  draggable: true,
  addNodeView: () => ReactNodeViewRenderer(DraggableParagraphView),
  addKeyboardShortcuts() {
    const deleteSelectedParagraph = () => {
      const selection = this.editor.state.selection;
      if (!(selection instanceof NodeSelection) || selection.node.type.name !== this.name) return false;
      return this.editor.commands.deleteSelection();
    };
    const insertCampusLineBreak = () => {
      const { selection } = this.editor.state;
      const { $from } = selection;
      const action = notesEnterAction({
        selectionEmpty: selection.empty,
        parent: $from.parent.type.name,
        previous: $from.nodeBefore?.type.name,
        inList: this.editor.isActive("bulletList") || this.editor.isActive("orderedList"),
        inHeading: this.editor.isActive("heading"),
        inCodeBlock: this.editor.isActive("codeBlock"),
      });
      if (action === "native") return false;
      if (action === "new-block" && $from.nodeBefore) {
        return this.editor.chain().deleteRange({ from: $from.pos - $from.nodeBefore.nodeSize, to: $from.pos }).splitBlock().run();
      }
      return this.editor.commands.setHardBreak();
    };
    return { Backspace: deleteSelectedParagraph, Delete: deleteSelectedParagraph, Enter: insertCampusLineBreak };
  },
});

const tableVerticalAlignAttribute = {
  default: "top",
  parseHTML: (element: HTMLElement) => element.getAttribute("data-vertical-align") || element.style.verticalAlign || "top",
  renderHTML: (attributes: { verticalAlign?: string }) => ({
    "data-vertical-align": attributes.verticalAlign || "top",
    style: `vertical-align: ${attributes.verticalAlign || "top"}`,
  }),
};

const AlignedTableCell = TableCell.extend({
  addAttributes() { return { ...this.parent?.(), verticalAlign: tableVerticalAlignAttribute }; },
});

const AlignedTableHeader = TableHeader.extend({
  addAttributes() { return { ...this.parent?.(), verticalAlign: tableVerticalAlignAttribute }; },
});

function TextColorPicker({ editor }: { editor: NonNullable<ReturnType<typeof useEditor>> }) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const pickerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const [recent, setRecent] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try { return JSON.parse(localStorage.getItem("notes-campus-recent-colors") || "[]") as string[]; } catch { return []; }
  });
  const activeColor = String(editor.getAttributes("textStyle").color || "#20231f");
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      const target = event.target as globalThis.Node;
      if (!pickerRef.current?.contains(target) && !triggerRef.current?.contains(target)) setOpen(false);
    };
    const keyboard = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("pointerdown", dismiss);
    window.addEventListener("keydown", keyboard);
    return () => { window.removeEventListener("pointerdown", dismiss); window.removeEventListener("keydown", keyboard); };
  }, [open]);
  const toggle = () => {
    if (!open && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setPosition({ top: rect.bottom + 8, left: Math.min(rect.left, window.innerWidth - 306) });
    }
    setOpen((value) => !value);
  };
  const apply = (color: string) => {
    editor.chain().focus().setColor(color).run();
    const next = [color, ...recent.filter((item) => item !== color)].slice(0, 10);
    setRecent(next);
    localStorage.setItem("notes-campus-recent-colors", JSON.stringify(next));
    setOpen(false);
  };
  return <>
    <button ref={triggerRef} type="button" aria-label="Cor da fonte" aria-haspopup="dialog" aria-expanded={open} title="Cor da fonte" onMouseDown={(event) => { event.preventDefault(); toggle(); }} className={cn("modern-tool modern-color-trigger", open && "is-active")}><span>A</span><i style={{ background: activeColor }}/><ChevronDown/></button>
    {open && typeof document !== "undefined" && createPortal(<div ref={pickerRef} role="dialog" aria-label="Seletor de cor da fonte" className="word-color-picker" style={{ top: position.top, left: position.left }}>
      <div className="word-color-title"><Palette/><strong>Cor da fonte</strong><button type="button" onClick={() => setOpen(false)} aria-label="Fechar seletor"><X/></button></div>
      <button type="button" className="word-color-automatic" onMouseDown={(event) => { event.preventDefault(); editor.chain().focus().unsetColor().run(); setOpen(false); }}><span className="word-color-auto-swatch">A</span><span>Automática</span>{!editor.getAttributes("textStyle").color && <Check/>}</button>
      <p>Cores do tema</p>
      <div className="word-theme-grid">{THEME_COLORS.flatMap((row, rowIndex) => row.map((color) => <button key={`${rowIndex}-${color}`} type="button" aria-label={`Aplicar cor ${color}`} title={color} onMouseDown={(event) => { event.preventDefault(); apply(color); }} className={activeColor.toUpperCase() === color ? "is-selected" : ""} style={{ background: color }}>{activeColor.toUpperCase() === color && <Check/>}</button>))}</div>
      <p>Cores padrão</p>
      <div className="word-standard-grid">{STANDARD_COLORS.map((color) => <button key={color} type="button" aria-label={`Aplicar cor ${color}`} title={color} onMouseDown={(event) => { event.preventDefault(); apply(color); }} style={{ background: color }}/>)}</div>
      {recent.length > 0 && <><p>Usadas recentemente</p><div className="word-standard-grid">{recent.map((color) => <button key={color} type="button" aria-label={`Aplicar cor recente ${color}`} title={color} onMouseDown={(event) => { event.preventDefault(); apply(color); }} style={{ background: color }}/>)}</div></>}
      <label className="word-more-colors"><span><Palette/>Mais cores</span><input type="color" value={activeColor} onChange={(event) => apply(event.target.value)}/></label>
      <button type="button" className="word-clear-color" onMouseDown={(event) => { event.preventDefault(); editor.chain().focus().unsetColor().run(); setOpen(false); }}><Eraser/>Remover cor</button>
    </div>, document.body)}
  </>;
}

function HighlightColorPicker({ editor }: { editor: NonNullable<ReturnType<typeof useEditor>> }) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const pickerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const activeColor = String(editor.getAttributes("highlight").color || "");
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      const target = event.target as globalThis.Node;
      if (!pickerRef.current?.contains(target) && !triggerRef.current?.contains(target)) setOpen(false);
    };
    const keyboard = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("pointerdown", dismiss);
    window.addEventListener("keydown", keyboard);
    return () => { window.removeEventListener("pointerdown", dismiss); window.removeEventListener("keydown", keyboard); };
  }, [open]);
  const toggle = () => {
    if (!open && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setPosition({ top: rect.bottom + 8, left: Math.max(12, Math.min(rect.left, window.innerWidth - 252)) });
    }
    setOpen((value) => !value);
  };
  const apply = (color: string) => {
    editor.chain().focus().setHighlight({ color }).run();
    setOpen(false);
  };
  return <>
    <button ref={triggerRef} type="button" aria-label="Cor do marca-texto" aria-haspopup="dialog" aria-expanded={open} title="Cor do marca-texto" onMouseDown={(event) => { event.preventDefault(); toggle(); }} className={cn("modern-tool highlight-color-trigger", editor.isActive("highlight") && "is-active", open && "is-open")}><span style={{ background: activeColor || PASTEL_HIGHLIGHTS[0].color }}>A</span><ChevronDown/></button>
    {open && typeof document !== "undefined" && createPortal(<div ref={pickerRef} role="dialog" aria-label="Paleta do marca-texto" className="highlight-color-picker" style={{ top: position.top, left: position.left }}>
      <div className="highlight-color-title"><strong>Marca-texto</strong><button type="button" onClick={() => setOpen(false)} aria-label="Fechar paleta"><X/></button></div>
      <div className="highlight-color-grid">{PASTEL_HIGHLIGHTS.map(({ label, color }) => <button key={color} type="button" aria-label={`Marca-texto ${label}`} title={label} onMouseDown={(event) => { event.preventDefault(); apply(color); }} className={activeColor.toUpperCase() === color ? "is-selected" : undefined} style={{ background: color }}>{activeColor.toUpperCase() === color && <Check/>}</button>)}</div>
      <button type="button" className="highlight-clear" onMouseDown={(event) => { event.preventDefault(); editor.chain().focus().unsetHighlight().run(); setOpen(false); }}><Eraser/>Remover marca-texto</button>
    </div>, document.body)}
  </>;
}

function summaryToHtml(summary: string) {
  return summary.split(/\r?\n/).filter((line) => line.trim()).map((line) => line.startsWith("## ") ? `<h2>${escapeAcademicHtml(line.slice(3))}</h2>` : line.startsWith("# ") ? `<h1>${escapeAcademicHtml(line.slice(2))}</h1>` : line.startsWith("- ") ? `<ul><li>${escapeAcademicHtml(line.slice(2))}</li></ul>` : `<p>${escapeAcademicHtml(line)}</p>`).join("");
}

function polynomial(expression: string, x: number) {
  const normalized = expression.replace(/^\s*(?:f\(x\)|y)\s*=\s*/i, "").replaceAll("−", "-").replaceAll("²", "^2").replaceAll("³", "^3").replace(/\s+/g, "");
  if (!normalized || /[^0-9xX+\-.*^]/.test(normalized)) return null;
  let total = 0;
  for (const term of normalized.replace(/-/g, "+-").split("+").filter(Boolean)) {
    const match = term.match(/^([+-]?(?:\d+(?:\.\d+)?)?)\*?[xX](?:\^(\d+))?$/);
    if (match) { const coefficient = match[1] === "" || match[1] === "+" ? 1 : match[1] === "-" ? -1 : Number(match[1]); total += coefficient * x ** Number(match[2] || 1); }
    else { const value = Number(term); if (!Number.isFinite(value)) return null; total += value; }
  }
  return total;
}

function MathFormulaEditor({ value, onChange, onCancel, onConfirm, confirmLabel = "Inserir fórmula" }: { value: string; onChange: (value: string) => void; onCancel: () => void; onConfirm: () => void; confirmLabel?: string }) {
  const [group, setGroup] = useState("basic");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const keys = MATH_KEY_GROUPS.find((item) => item.id === group)?.keys ?? MATH_KEY_GROUPS[0].keys;
  const rendered = useMemo(() => {
    try { return katex.renderToString(value || "\\square", { throwOnError: false, displayMode: true, maxExpand: 100, maxSize: 50 }); }
    catch { return escapeAcademicHtml(value); }
  }, [value]);
  const insertKey = (template: string) => {
    const input = inputRef.current;
    const start = input?.selectionStart ?? value.length;
    const end = input?.selectionEnd ?? start;
    const marker = template.indexOf("|");
    const text = marker >= 0 ? `${template.slice(0, marker)}${template.slice(marker + 1)}` : template;
    const next = `${value.slice(0, start)}${text}${value.slice(end)}`;
    const cursor = start + (marker >= 0 ? marker : text.length);
    onChange(next);
    window.requestAnimationFrame(() => { input?.focus(); input?.setSelectionRange(cursor, cursor); });
  };
  const erase = () => {
    const input = inputRef.current;
    const start = input?.selectionStart ?? value.length;
    const end = input?.selectionEnd ?? start;
    if (start !== end) { onChange(`${value.slice(0, start)}${value.slice(end)}`); window.requestAnimationFrame(() => input?.setSelectionRange(start, start)); return; }
    if (start === 0) return;
    onChange(`${value.slice(0, start - 1)}${value.slice(end)}`);
    window.requestAnimationFrame(() => { input?.focus(); input?.setSelectionRange(start - 1, start - 1); });
  };
  const moveCursor = (offset: number) => {
    const input = inputRef.current;
    if (!input) return;
    const position = Math.max(0, Math.min(value.length, input.selectionStart + offset));
    input.focus(); input.setSelectionRange(position, position);
  };
  return <div className="math-editor-backdrop" role="dialog" aria-modal="true" aria-label="Teclado matemático">
    <section className="math-editor-shell">
      <header className="math-editor-header"><div><Sigma/><div><h2>Fórmula matemática</h2><p>Monte a expressão pelas teclas ou escreva em LaTeX.</p></div></div><button type="button" onClick={onCancel} aria-label="Fechar teclado matemático"><X/></button></header>
      <div className="math-live-preview" aria-label="Pré-visualização da fórmula" dangerouslySetInnerHTML={{ __html: rendered }}/>
      <label className="math-source-label"><span>Expressão</span><textarea ref={inputRef} autoFocus value={value} onChange={(event) => onChange(event.target.value)} onKeyDown={(event) => { if ((event.ctrlKey || event.metaKey) && event.key === "Enter") onConfirm(); }} spellCheck={false} placeholder="Ex.: \\frac{a}{b} + \\int_0^1 x^2 dx"/></label>
      <nav className="math-keyboard-tabs" aria-label="Categorias do teclado matemático">{MATH_KEY_GROUPS.map((item) => <button type="button" key={item.id} onClick={() => setGroup(item.id)} className={group === item.id ? "is-active" : ""} aria-pressed={group === item.id}>{item.label}</button>)}</nav>
      <div className="math-keyboard-body"><div className="math-key-grid">{keys.map((key, index) => <button type="button" key={`${key.name}-${index}`} onMouseDown={(event) => event.preventDefault()} onClick={() => insertKey(key.insert)} aria-label={`Inserir ${key.name}`} title={key.name} dangerouslySetInnerHTML={{ __html: katex.renderToString(key.label, { throwOnError: false, maxExpand: 100, maxSize: 50 }) }}/>)}</div><aside className="math-keyboard-actions"><button type="button" onClick={() => moveCursor(-1)} aria-label="Mover cursor para a esquerda" className="is-arrow">←</button><button type="button" onClick={() => moveCursor(1)} aria-label="Mover cursor para a direita" className="is-arrow">→</button><button type="button" onClick={erase} aria-label="Apagar caractere" className="is-erase"><span>⌫</span><small>Apagar</small></button><button type="button" onClick={() => insertKey("\\\\")} aria-label="Quebrar linha" className="is-line-break"><span>↵</span><small>Nova linha</small></button><button type="button" onClick={() => { onChange(""); window.requestAnimationFrame(() => { inputRef.current?.focus(); inputRef.current?.setSelectionRange(0, 0); }); }} aria-label="Apagar toda a fórmula" className="is-clear"><Trash2/><small>Limpar fórmula</small></button></aside></div>
      <footer className="math-editor-footer"><span><kbd>Ctrl</kbd> + <kbd>Enter</kbd> para confirmar</span><div><button type="button" onClick={onCancel} className="math-cancel">Cancelar</button><button type="button" onClick={onConfirm} disabled={!value.trim()} className="math-confirm">{confirmLabel}</button></div></footer>
    </section>
  </div>;
}

function FormulaView({ node, updateAttributes, selected }: NodeViewProps) {
  const [editing, setEditing] = useState(false);
  const formula = String(node.attrs.formula || "x^2");
  const [draft, setDraft] = useState(formula);
  const rendered = useMemo(() => { try { return katex.renderToString(formula, { throwOnError: false, displayMode: true, maxExpand: 100, maxSize: 50 }); } catch { return escapeAcademicHtml(formula); } }, [formula]);
  const openEditor = () => { setDraft(formula); setEditing(true); };
  return <NodeViewWrapper className={cn("academic-node academic-formula", selected && "is-selected")} data-drag-handle draggable="true"><button className="academic-drag" data-drag-handle aria-label="Arrastar fórmula">⋮⋮</button><button type="button" onDoubleClick={openEditor} onClick={openEditor} className="w-full" aria-label="Editar fórmula" dangerouslySetInnerHTML={{ __html: rendered }}/><span className="academic-node-hint">Clique para editar · arraste para mover</span>{editing && <MathFormulaEditor value={draft} onChange={setDraft} onCancel={() => setEditing(false)} onConfirm={() => { updateAttributes({ formula: draft }); setEditing(false); }} confirmLabel="Atualizar fórmula"/>}</NodeViewWrapper>;
}

function InlineFormulaView({ node, updateAttributes, selected }: NodeViewProps) {
  const formula = String(node.attrs.formula || "x");
  const rendered = useMemo(() => {
    try { return katex.renderToString(formula, { throwOnError: false, displayMode: false, maxExpand: 100, maxSize: 50 }); }
    catch { return escapeAcademicHtml(formula); }
  }, [formula]);
  const edit = () => {
    const value = window.prompt("Editar fórmula LaTeX", formula);
    if (value?.trim()) updateAttributes({ formula: value.trim() });
  };
  return <NodeViewWrapper as="span" className={cn("academic-inline-formula", selected && "is-selected")}><button type="button" contentEditable={false} onDoubleClick={edit} aria-label={`Fórmula ${formula}. Clique duas vezes para editar.`} dangerouslySetInnerHTML={{ __html: rendered }}/></NodeViewWrapper>;
}

function normalizeAcademicClipboard(html: string, text: string) {
  if (html) {
    const documentFragment = new DOMParser().parseFromString(html, "text/html");
    documentFragment.body.querySelectorAll("script,style,meta,link,iframe,object,embed").forEach((element) => element.remove());
    documentFragment.body.querySelectorAll("*").forEach((element) => {
      [...element.attributes].forEach((attribute) => {
        if (/^on/i.test(attribute.name)) element.removeAttribute(attribute.name);
        if ((attribute.name === "href" || attribute.name === "src") && /^\s*javascript:/i.test(attribute.value)) element.removeAttribute(attribute.name);
      });
    });
    let converted = 0;
    const source = (element: Element) => element.querySelector('annotation[encoding="application/x-tex"]')?.textContent?.trim()
      || element.getAttribute("data-latex")?.trim()
      || element.getAttribute("aria-label")?.trim()
      || "";
    documentFragment.querySelectorAll(".katex-display, mjx-container[display='true']").forEach((element) => {
      const formula = source(element);
      if (!formula) return;
      const replacement = documentFragment.createElement("div");
      replacement.setAttribute("data-academic-formula", "");
      replacement.setAttribute("formula", formula);
      element.replaceWith(replacement);
      converted += 1;
    });
    documentFragment.querySelectorAll(".katex, mjx-container:not([display='true'])").forEach((element) => {
      const formula = source(element);
      if (!formula) return;
      const replacement = documentFragment.createElement("span");
      replacement.setAttribute("data-academic-inline-formula", "");
      replacement.setAttribute("formula", formula);
      element.replaceWith(replacement);
      converted += 1;
    });
    documentFragment.querySelectorAll('script[type^="math/tex"]').forEach((element) => {
      const formula = element.textContent?.trim();
      if (!formula) return;
      const display = /mode\s*=\s*display/i.test(element.getAttribute("type") || "");
      const replacement = documentFragment.createElement(display ? "div" : "span");
      replacement.setAttribute(display ? "data-academic-formula" : "data-academic-inline-formula", "");
      replacement.setAttribute("formula", formula);
      element.replaceWith(replacement);
      converted += 1;
    });
    const looksMathematical = (value: string) => /\\[a-zA-Z]+|[=_^{}]|\\cdot|\\frac|\\sum/.test(value);
    const textWithBreaks = (element: Element) => {
      const clone = element.cloneNode(true) as Element;
      clone.querySelectorAll("br").forEach((breakElement) => breakElement.replaceWith(documentFragment.createTextNode("\n")));
      return clone.textContent || "";
    };
    const displayFormula = (value: string) => {
      const trimmed = value.trim();
      const dollars = trimmed.match(/^\$\$([\s\S]+?)\$\$$/);
      if (dollars) return dollars[1].trim();
      const brackets = trimmed.match(/^\\\[([\s\S]+?)\\\]$/);
      if (brackets) return brackets[1].trim();
      const bareBrackets = trimmed.match(/^\[\s*([\s\S]+?)\s*\]$/);
      return bareBrackets && looksMathematical(bareBrackets[1]) ? bareBrackets[1].trim() : "";
    };
    const paragraphs = [...documentFragment.body.querySelectorAll("p")];
    paragraphs.forEach((opening) => {
      if (!/^\\?\[$/.test(textWithBreaks(opening).trim())) return;
      const formulaElement = opening.nextElementSibling;
      const closing = formulaElement?.nextElementSibling;
      if (!formulaElement || !closing || formulaElement.tagName !== "P" || closing.tagName !== "P" || !/^\\?\]$/.test(textWithBreaks(closing).trim())) return;
      const formula = textWithBreaks(formulaElement).trim();
      if (!looksMathematical(formula)) return;
      const replacement = documentFragment.createElement("div");
      replacement.setAttribute("data-academic-formula", "");
      replacement.setAttribute("formula", formula);
      opening.replaceWith(replacement);
      formulaElement.remove();
      closing.remove();
      converted += 1;
    });
    documentFragment.body.querySelectorAll("p").forEach((element) => {
      const formula = displayFormula(textWithBreaks(element));
      if (!formula) return;
      const replacement = documentFragment.createElement("div");
      replacement.setAttribute("data-academic-formula", "");
      replacement.setAttribute("formula", formula);
      element.replaceWith(replacement);
      converted += 1;
    });
    const walker = documentFragment.createTreeWalker(documentFragment.body, globalThis.NodeFilter.SHOW_TEXT);
    const textNodes: Text[] = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode as Text);
    textNodes.forEach((textNode) => {
      if (textNode.parentElement?.closest("[data-academic-formula],[data-academic-inline-formula],script,style")) return;
      const value = textNode.data;
      const matcher = /\\\((.+?)\\\)|\$([^$\n]+?)\$/g;
      if (!matcher.test(value)) return;
      matcher.lastIndex = 0;
      const replacement = documentFragment.createDocumentFragment();
      let cursor = 0;
      for (const match of value.matchAll(matcher)) {
        replacement.append(value.slice(cursor, match.index));
        const formula = (match[1] || match[2] || "").trim();
        const formulaElement = documentFragment.createElement("span");
        formulaElement.setAttribute("data-academic-inline-formula", "");
        formulaElement.setAttribute("formula", formula);
        replacement.append(formulaElement);
        cursor = (match.index || 0) + match[0].length;
        converted += 1;
      }
      replacement.append(value.slice(cursor));
      textNode.replaceWith(replacement);
    });
    if (converted || documentFragment.body.childNodes.length) return sanitizeAcademicHtml(documentFragment.body.innerHTML);
    const htmlText = documentFragment.body.innerText || documentFragment.body.textContent || "";
    const normalizedHtmlText = academicClipboardTextToHtml(text || htmlText);
    if (normalizedHtmlText) return normalizedHtmlText;
  }
  return academicClipboardTextToHtml(text);
}

function plainClipboardTextToHtml(value: string) {
  return value.split(/\n{2,}/).map((block) => `<p>${escapeAcademicHtml(block).replaceAll("\n", "<br>")}</p>`).join("");
}

function GraphView({ node, updateAttributes, selected }: NodeViewProps) {
  const expressions = String(node.attrs.expressions || "x^2").split(";").map((item) => item.trim()).filter(Boolean);
  const domainMin = Number(node.attrs.domainMin ?? -10); const domainMax = Number(node.attrs.domainMax ?? 10);
  const colors = ["#176b45", "#5665a8", "#c2410c", "#8a5b9e"];
  const series = expressions.map((expression) => Array.from({ length: 101 }, (_, index) => { const x = domainMin + (index / 100) * (domainMax - domainMin); return { x, y: polynomial(expression, x) }; }));
  const finite = series.flat().map((point) => point.y).filter((value): value is number => value !== null && Number.isFinite(value));
  const limit = Math.max(5, Math.min(1000, ...finite.map(Math.abs)));
  const [collapsed, setCollapsed] = useState(Boolean(node.attrs.collapsed));
  const toggle = () => { const next = !collapsed; setCollapsed(next); updateAttributes({ collapsed: next }); };
  return <NodeViewWrapper className={cn("academic-node academic-graph", selected && "is-selected")} data-drag-handle draggable="true"><div className="academic-node-header"><button data-drag-handle className="academic-drag" aria-label="Arrastar gráfico">⋮⋮</button><strong>Gráfico de funções</strong><button onClick={toggle} className="ml-auto">{collapsed ? <ChevronRight className="size-4"/> : <ChevronDown className="size-4"/>}</button></div>{!collapsed && <><svg viewBox="0 0 560 260" role="img" aria-label={`Gráfico de ${expressions.join(", ")}`}><path d="M40 130H520M280 20V240" stroke="currentColor" opacity=".25"/>{series.map((points, seriesIndex) => <polyline key={expressions[seriesIndex]} points={points.map(({ x, y }) => `${40 + ((x - domainMin) / (domainMax - domainMin)) * 480},${130 - Math.max(-limit, Math.min(limit, y || 0)) / limit * 105}`).join(" ")} fill="none" stroke={colors[seriesIndex % colors.length]} strokeWidth="3" strokeLinejoin="round"/>)}</svg><div className="academic-legend">{expressions.map((expression, index) => <span key={expression}><i style={{ background: colors[index % colors.length] }}/>{expression}</span>)}</div><div className="overflow-x-auto"><table className="academic-values"><thead><tr><th>x</th>{expressions.map((expression) => <th key={expression}>{expression}</th>)}</tr></thead><tbody>{Array.from({ length: 5 }, (_, index) => domainMin + (index / 4) * (domainMax - domainMin)).map((x) => <tr key={x}><td>{x.toFixed(1)}</td>{expressions.map((expression) => <td key={expression}>{polynomial(expression, x)?.toFixed(2) ?? "—"}</td>)}</tr>)}</tbody></table></div><button onClick={() => { const value = window.prompt("Funções separadas por ponto e vírgula", expressions.join("; ")); if (value) updateAttributes({ expressions: value }); }} className="academic-edit">Editar funções e parâmetros</button></>}</NodeViewWrapper>;
}

function ScienceView({ node, updateAttributes, selected }: NodeViewProps) {
  const kind = String(node.attrs.kind || "diagram"); const body = String(node.attrs.body || ""); const label = String(node.attrs.label || "Bloco acadêmico");
  const collapsed = Boolean(node.attrs.collapsed); const result = kind === "calculation" ? evaluateAcademicExpression(body) : null;
  return <NodeViewWrapper className={cn("academic-node academic-science", selected && "is-selected")} data-drag-handle draggable="true"><div className="academic-node-header"><button data-drag-handle className="academic-drag" aria-label="Arrastar bloco">⋮⋮</button><FlaskConical className="size-4 text-[#176b45]"/><strong>{label}</strong><button onClick={() => updateAttributes({ collapsed: !collapsed })} className="ml-auto">{collapsed ? <ChevronRight className="size-4"/> : <ChevronDown className="size-4"/>}</button></div>{!collapsed && <div className="academic-science-body">{kind === "diagram" ? <pre className="academic-diagram">{body}</pre> : kind === "calculation" ? <><code>{body}</code><strong className="academic-result">= {result ?? "Expressão inválida"}</strong></> : <p>{body}</p>}<button onClick={() => { const value = window.prompt("Editar conteúdo", body); if (value !== null) updateAttributes({ body: value }); }} className="academic-edit">Editar bloco</button></div>}</NodeViewWrapper>;
}

const AcademicFormula = Node.create({ name: "academicFormula", group: "block", atom: true, draggable: true, addAttributes: () => ({ formula: { default: "x^2" } }), parseHTML: () => [{ tag: "div[data-academic-formula]" }], renderHTML: ({ HTMLAttributes }) => ["div", mergeAttributes(HTMLAttributes, { "data-academic-formula": "" })], addNodeView: () => ReactNodeViewRenderer(FormulaView) });
const AcademicInlineFormula = Node.create({ name: "academicInlineFormula", group: "inline", inline: true, atom: true, addAttributes: () => ({ formula: { default: "x" } }), parseHTML: () => [{ tag: "span[data-academic-inline-formula]" }], renderHTML: ({ HTMLAttributes }) => ["span", mergeAttributes(HTMLAttributes, { "data-academic-inline-formula": "" })], addNodeView: () => ReactNodeViewRenderer(InlineFormulaView) });
const multiBlockSelectionKey = new PluginKey<DecorationSet>("notesMultiBlockSelection");
const MultiBlockSelection = Extension.create({ name: "notesMultiBlockSelection", addProseMirrorPlugins: () => [new Plugin({ key: multiBlockSelectionKey, state: { init: () => DecorationSet.empty, apply: (transaction, decorations) => { const positions = transaction.getMeta(multiBlockSelectionKey) as number[] | undefined; if (positions) return DecorationSet.create(transaction.doc, positions.flatMap((position) => { const node = transaction.doc.nodeAt(position); return node ? [Decoration.node(position, position + node.nodeSize, { class: "is-multi-selected" })] : []; })); return decorations.map(transaction.mapping, transaction.doc); } }, props: { decorations: (state) => multiBlockSelectionKey.getState(state) } })] });
const AcademicGraph = Node.create({ name: "academicGraph", group: "block", atom: true, draggable: true, addAttributes: () => ({ expressions: { default: "x^2" }, domainMin: { default: -10 }, domainMax: { default: 10 }, collapsed: { default: false } }), parseHTML: () => [{ tag: "div[data-academic-graph]" }], renderHTML: ({ HTMLAttributes }) => ["div", mergeAttributes(HTMLAttributes, { "data-academic-graph": "" })], addNodeView: () => ReactNodeViewRenderer(GraphView) });
const AcademicScience = Node.create({ name: "academicScience", group: "block", atom: true, draggable: true, addAttributes: () => ({ kind: { default: "diagram" }, label: { default: "Bloco acadêmico" }, body: { default: "" }, collapsed: { default: false } }), parseHTML: () => [{ tag: "div[data-academic-science]" }], renderHTML: ({ HTMLAttributes }) => ["div", mergeAttributes(HTMLAttributes, { "data-academic-science": "" })], addNodeView: () => ReactNodeViewRenderer(ScienceView) });

function ToolbarButton({ active, label, onClick, children }: { active?: boolean; label: string; onClick: () => void; children: React.ReactNode }) { return <button type="button" aria-label={label} aria-pressed={active} title={label} onMouseDown={(event) => { if (event.button === 0) { event.preventDefault(); onClick(); } }} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onClick(); } }} className={cn("modern-tool", active && "is-active")}>{children}</button>; }

function ToolbarChoice({ label, value, displayValue, options, onChange, compact = false }: { label: string; value: string; displayValue: string; options: { value: string; label: string; preview?: string }[]; onChange: (value: string) => void; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      const target = event.target as globalThis.Node;
      if (!rootRef.current?.contains(target) && !menuRef.current?.contains(target)) setOpen(false);
    };
    const keyboard = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("pointerdown", dismiss);
    window.addEventListener("keydown", keyboard);
    return () => { window.removeEventListener("pointerdown", dismiss); window.removeEventListener("keydown", keyboard); };
  }, [open]);
  const toggle = () => {
    if (!open && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const width = compact ? 120 : 210;
      setPosition({ top: rect.bottom + 8, left: Math.min(rect.left, window.innerWidth - width - 12) });
    }
    setOpen((current) => !current);
  };
  return <div ref={rootRef} className={cn("modern-choice", compact && "is-compact")}>
    <button ref={triggerRef} type="button" aria-label={label} aria-haspopup="listbox" aria-expanded={open} title={label} onMouseDown={(event) => { event.preventDefault(); toggle(); }} className={cn("modern-choice-trigger", open && "is-active")}><span aria-hidden="true">{compact ? "16" : "Aa"}</span><strong>{displayValue}</strong><ChevronDown aria-hidden="true"/></button>
    {open && typeof document !== "undefined" && createPortal(<div ref={menuRef} role="listbox" aria-label={label} className={cn("modern-choice-menu", compact && "is-compact")} style={{ top: position.top, left: position.left }}>{options.map((option) => <button key={`${label}-${option.value || "default"}`} type="button" role="option" aria-selected={value === option.value} onMouseDown={(event) => { event.preventDefault(); onChange(option.value); setOpen(false); }} className={value === option.value ? "is-selected" : undefined}><span style={option.preview ? { fontFamily: option.preview } : undefined}>{option.label}</span>{value === option.value && <Check/>}</button>)}</div>, document.body)}
  </div>;
}

function CommandIcon({ icon: Icon }: { icon: React.ElementType }) { return <Icon className="size-4"/>; }

function CommandMenu({ palette, position, query, index, commands, onQuery, onIndex, onSelect, onClose }: { palette: boolean; position: { top: number; left: number }; query: string; index: number; commands: EditorCommand[]; onQuery: (value: string) => void; onIndex: (value: number | ((current: number) => number)) => void; onSelect: (kind: CommandKind) => void; onClose: () => void }) {
  return <div role="dialog" aria-label="Comandos do editor" className={cn("modern-command-menu", palette ? "is-palette" : "is-slash")} style={!palette ? { top: position.top, left: position.left } : undefined}>
    {palette ? <label className="modern-command-search"><Search/><input autoFocus value={query} onChange={(event) => onQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "ArrowDown") { event.preventDefault(); onIndex((value) => commands.length ? (value + 1) % commands.length : 0); } else if (event.key === "ArrowUp") { event.preventDefault(); onIndex((value) => commands.length ? (value - 1 + commands.length) % commands.length : 0); } else if (event.key === "Enter" && commands[index]) { event.preventDefault(); onSelect(commands[index].kind); } else if (event.key === "Escape") onClose(); }} placeholder="Buscar comando…"/><kbd>Esc</kbd></label> : <div className="modern-command-inline-query"><Command/><span><strong>/{query}</strong><small>Continue digitando ou use ↑ ↓ para escolher</small></span><kbd>Esc</kbd></div>}
    <div className="modern-command-caption"><Command/>{palette ? "Paleta de comandos" : "Inserir bloco"}</div>
    <div className="modern-command-results">{commands.length ? commands.map((item, itemIndex) => <button key={item.label} className={itemIndex === index ? "is-active" : undefined} onMouseEnter={() => onIndex(itemIndex)} onClick={() => onSelect(item.kind)}><CommandIcon icon={item.icon}/><span><strong>{item.label}</strong><small>{item.description}</small></span></button>) : <p>Nenhum comando encontrado.</p>}</div>
  </div>;
}

function PasteContextMenu({ position, onRichPaste, onPlainPaste, onClose }: { position: { x: number; y: number }; onRichPaste: () => void; onPlainPaste: () => void; onClose: () => void }) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);
  return createPortal(<div className="note-paste-menu-layer" onMouseDown={onClose} role="presentation"><div className="note-paste-menu" role="menu" aria-label="Opções de colagem" style={{ left: position.x, top: position.y }} onMouseDown={(event) => event.stopPropagation()}>
    <span>Colar no editor</span>
    <button type="button" role="menuitem" onClick={onRichPaste}><ClipboardPaste/><span><strong>Manter formatação</strong><small>Preserva títulos, listas, negrito, tabelas e fórmulas</small></span></button>
    <button type="button" role="menuitem" onClick={onPlainPaste}><RemoveFormatting/><span><strong>Colar sem formatação</strong><small>Insere somente o texto e as quebras de linha</small></span></button>
  </div></div>, document.body);
}

function OutlineRail({ items, open, onToggle, onSelect }: { items: { id: string; text: string; level: number }[]; open: boolean; onToggle: () => void; onSelect: (index: number) => void }) {
  if (typeof document === "undefined" || !items.length) return null;
  return createPortal(<div className="note-outline-dock">
    <nav className="note-outline-rail" aria-label="Atalhos do sumário">
      {items.slice(0, 14).map((item, index) => <button type="button" key={`${item.id}-${index}`} aria-label={`Ir para ${item.text}`} onClick={() => onSelect(index)}><i style={{ width: `${Math.max(10, 28 - (item.level - 1) * 6)}px` }}/><span>{item.text}</span></button>) }
    </nav>
    {open && <div className="note-outline-popover" role="navigation" aria-label="Sumário da nota"><div><strong>Sumário</strong><span>{items.length} {items.length === 1 ? "seção" : "seções"}</span><button type="button" onClick={onToggle} aria-label="Fechar sumário"><X/></button></div><nav>{items.map((item, index) => <button type="button" key={`${item.id}-${index}`} className={`is-level-${item.level}`} onClick={() => onSelect(index)}><i/><span>{item.text}</span></button>)}</nav></div>}
  </div>, document.body);
}

function TableContextMenu({ editor, onClose }: { editor: NonNullable<ReturnType<typeof useEditor>>; onClose: () => void }) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [minimized, setMinimized] = useState(false);
  const [position, setPosition] = useState(() => typeof window === "undefined" ? { x: 24, y: 160 } : { x: Math.max(16, window.innerWidth - 590), y: Math.max(96, window.innerHeight - 430) });
  const dragRef = useRef<{ pointerId: number; startX: number; startY: number; originX: number; originY: number } | null>(null);
  const move = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const width = panelRef.current?.offsetWidth || 560;
    const height = panelRef.current?.offsetHeight || 80;
    setPosition({ x: Math.max(12, Math.min(window.innerWidth - width - 12, drag.originX + event.clientX - drag.startX)), y: Math.max(76, Math.min(window.innerHeight - height - 12, drag.originY + event.clientY - drag.startY)) });
  };
  const action = (command: () => void) => (event: React.MouseEvent<HTMLButtonElement>) => { event.preventDefault(); command(); };
  const button = (label: string, command: () => void, content: React.ReactNode, options?: { danger?: boolean; disabled?: boolean }) => <button key={label} type="button" aria-label={label} title={label} disabled={options?.disabled} onMouseDown={(event) => event.preventDefault()} onClick={action(command)} className={cn(options?.danger && "is-danger")}>{content}</button>;
  const verticalAlign = String(editor.getAttributes(editor.isActive("tableHeader") ? "tableHeader" : "tableCell").verticalAlign || "top");
  if (typeof document === "undefined") return null;
  return createPortal(<div ref={panelRef} role="toolbar" aria-label="Ações da tabela" className={cn("notion-table-menu", minimized && "is-minimized")} style={{ left: position.x, top: position.y }}>
    <div className="notion-table-menu-title" onPointerDown={(event) => { if ((event.target as Element).closest("button")) return; dragRef.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, originX: position.x, originY: position.y }; event.currentTarget.setPointerCapture(event.pointerId); }} onPointerMove={move} onPointerUp={(event) => { dragRef.current = null; event.currentTarget.releasePointerCapture(event.pointerId); }}><GripVertical/><Table2/><strong>Ferramentas da tabela</strong><span>Arraste para mover</span><button type="button" onClick={() => setMinimized((value) => !value)} aria-label={minimized ? "Restaurar ferramentas da tabela" : "Minimizar ferramentas da tabela"} title={minimized ? "Restaurar" : "Minimizar"}><Minus/></button><button type="button" onClick={onClose} aria-label="Ocultar ferramentas da tabela" title="Ocultar"><X/></button></div>
    {!minimized && <>
    <div className="notion-table-menu-group"><span><Rows3/>Linhas</span>{button("Adicionar linha acima", () => editor.chain().focus().addRowBefore().run(), <><b>+</b><small>Acima</small></>)}{button("Adicionar linha abaixo", () => editor.chain().focus().addRowAfter().run(), <><b>+</b><small>Abaixo</small></>)}{button("Excluir linha", () => editor.chain().focus().deleteRow().run(), <><b>−</b><small>Excluir</small></>, { danger: true })}</div>
    <div className="notion-table-menu-group"><span><Columns3/>Colunas</span>{button("Adicionar coluna à esquerda", () => editor.chain().focus().addColumnBefore().run(), <><b>+</b><small>Esquerda</small></>)}{button("Adicionar coluna à direita", () => editor.chain().focus().addColumnAfter().run(), <><b>+</b><small>Direita</small></>)}{button("Excluir coluna", () => editor.chain().focus().deleteColumn().run(), <><b>−</b><small>Excluir</small></>, { danger: true })}</div>
    <div className="notion-table-menu-group is-alignment"><span><AlignLeft/>Alinhamento</span>{(["left", "center", "right", "justify"] as const).map((align) => button(`Alinhar conteúdo ${align === "left" ? "à esquerda" : align === "center" ? "ao centro" : align === "right" ? "à direita" : "justificado"}`, () => editor.chain().focus().setTextAlign(align).run(), <span className={editor.isActive({ textAlign: align }) ? "is-active" : undefined}>{align === "left" ? <AlignLeft/> : align === "center" ? <AlignCenter/> : align === "right" ? <AlignRight/> : <AlignJustify/>}<small>{align === "left" ? "Esquerda" : align === "center" ? "Centro" : align === "right" ? "Direita" : "Justificar"}</small></span>))}</div>
    <div className="notion-table-menu-group is-vertical"><span><Rows3/>Vertical</span>{(["top", "middle", "bottom"] as const).map((align) => button(`Alinhar conteúdo ${align === "top" ? "no topo" : align === "middle" ? "ao centro vertical" : "na base"}`, () => editor.chain().focus().setCellAttribute("verticalAlign", align).run(), <span className={verticalAlign === align ? "is-active" : undefined}><b aria-hidden="true">{align === "top" ? "↑" : align === "middle" ? "↕" : "↓"}</b><small>{align === "top" ? "Topo" : align === "middle" ? "Centro" : "Base"}</small></span>))}</div>
    <div className="notion-table-menu-group is-cells"><span><Table2/>Células</span>{button("Mesclar células selecionadas", () => editor.chain().focus().mergeCells().run(), <small>Mesclar</small>, { disabled: !editor.can().mergeCells() })}{button("Dividir célula", () => editor.chain().focus().splitCell().run(), <small>Dividir</small>, { disabled: !editor.can().splitCell() })}{button("Alternar cabeçalho da linha", () => editor.chain().focus().toggleHeaderRow().run(), <small>Cabeçalho</small>)}</div>
    <div className="notion-table-menu-footer">{button("Excluir tabela inteira", () => editor.chain().focus().deleteTable().run(), <><Trash2/><span>Excluir tabela</span></>, { danger: true })}</div>
    </>}
  </div>, document.body);
}

export const NotesModernEditor = forwardRef<NotesEditorHandle, { note: { id: string; title: string; html: string; lesson?: string }; notebook: EditorNotebook; readOnly: boolean; course?: AcademicCourse; activities: AcademicActivity[]; relatedNotes: RelatedNote[]; linkedMaterialIds?: string[]; onToggleMaterial?: (id: string) => void; meta: React.ReactNode; onChange: (title: string, html: string) => void }>(function NotesModernEditor({ note, notebook, readOnly, course, activities, relatedNotes, linkedMaterialIds = [], onToggleMaterial = () => undefined, meta, onChange }, ref) {
  const [title, setTitle] = useState(note.title === "Nota sem título" ? "" : note.title);
  const [outline, setOutline] = useState(() => outlineFromHtml(note.html));
  const [slashOpen, setSlashOpen] = useState(false); const [paletteOpen, setPaletteOpen] = useState(false); const [composer, setComposer] = useState<ComposerKind>(null);
  const [commandQuery, setCommandQuery] = useState(""); const [commandIndex, setCommandIndex] = useState(0); const [commandPosition, setCommandPosition] = useState({ top: 0, left: 0 });
  const [composerValue, setComposerValue] = useState(""); const [composerExtra, setComposerExtra] = useState("");
  const [tableToolsOpen, setTableToolsOpen] = useState(false);
  const [pasteMenu, setPasteMenu] = useState<{ x: number; y: number } | null>(null);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [multiBlockPositions, setMultiBlockPositions] = useState<number[]>([]);
  const [marquee, setMarquee] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const [groupDrag, setGroupDrag] = useState<{ x: number; y: number; startX: number; startY: number; targetIndex: number } | null>(null);
  const [sidePanel, setSidePanel] = useState<"outline" | "materials" | "links" | "recordings" | "resources" | null>(null);
  const [localDocument, setLocalDocument] = useState<{ name: string; url: string; type: string } | null>(null);
  const [annotation, setAnnotation] = useState(() => typeof window === "undefined" ? "" : localStorage.getItem(`notes-campus-annotation:${note.id}`) || ""); const [, setToolbarVersion] = useState(0);
  const scrollerRef = useRef<HTMLDivElement>(null); const importRef = useRef<HTMLInputElement>(null); const imageRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<Editor | null>(null);
  const formulaNormalizationRef = useRef(false);
  const slashOpenRef = useRef(false);
  const slashRangeRef = useRef<{ from: number; to: number } | null>(null);
  const slashKeyboardRef = useRef(false);
  const commandIndexRef = useRef(0);
  const filteredCommandsRef = useRef<EditorCommand[]>(EDITOR_COMMANDS);
  const runSlashCommandRef = useRef<((kind: CommandKind) => void) | null>(null);
  const contextPasteRangeRef = useRef<{ from: number; to: number } | null>(null);
  const marqueeStartRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const setSlashVisibility = (open: boolean) => { slashOpenRef.current = open; if (!open) { slashRangeRef.current = null; slashKeyboardRef.current = false; } setSlashOpen(open); };
  const executeEditorCommand = useCallback((kind: CommandKind, fromSlash = false) => {
    const current = editorRef.current;
    if (!current) return;
    const slashRange = slashRangeRef.current;
    if (fromSlash && slashRange) current.chain().focus().deleteRange(slashRange).run();
    slashOpenRef.current = false;
    slashRangeRef.current = null;
    slashKeyboardRef.current = false;
    setSlashOpen(false);
    setPaletteOpen(false);
    if (kind === "table" && current.isActive("table")) { setTableToolsOpen((value) => !value); return; }
    const selection = current.state.selection;
    const chain = current.chain().focus();
    if ("node" in selection) chain.setTextSelection(selection.to);
    chain.run();
    if (kind === "table") { current.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(); setTableToolsOpen(true); }
    else if (kind === "image") imageRef.current?.click();
    else if (kind === "divider") current.chain().focus().setHorizontalRule().run();
    else if (kind === "code") current.chain().focus().toggleCodeBlock().run();
    else if (kind === "quote") current.chain().focus().toggleBlockquote().run();
    else { setComposerValue(kind === "formula" ? "\\frac{a}{b} + \\int_0^1 x^2 dx" : kind === "graph" ? "x^2; 2x + 1" : ""); setComposerExtra(""); setComposer(kind); }
  }, []);
  useEffect(() => {
    runSlashCommandRef.current = (kind) => executeEditorCommand(kind, true);
    return () => { runSlashCommandRef.current = null; };
  }, [executeEditorCommand]);
  const initialContent = stripLegacyTitle(note.html, note.title);
  const editor = useEditor({ immediatelyRender: false, editable: !readOnly, content: initialContent, extensions: [StarterKit.configure({ paragraph: false, link: { openOnClick: false } }), DraggableParagraph, TextStyle, Color, FontFamily, FontSize, Highlight.configure({ multicolor: true }), TextAlign.configure({ types: ["heading", "paragraph"] }), Subscript, Superscript, Image.configure({ inline: false, allowBase64: true }), TableKit.configure({ table: { resizable: true, allowTableNodeSelection: true, HTMLAttributes: { class: "notion-table" } }, tableCell: false, tableHeader: false }), AlignedTableCell, AlignedTableHeader, Placeholder.configure({ placeholder: "Comece a escrever… Digite / para inserir um bloco." }), AcademicFormula, AcademicInlineFormula, AcademicGraph, AcademicScience, MultiBlockSelection], editorProps: { attributes: { class: "note-editor modern-note-editor min-h-[760px] outline-none" }, handlePaste: (_view, event) => { const clipboard = event.clipboardData; if (!clipboard) return false; const normalized = normalizeAcademicClipboard(clipboard.getData("text/html"), clipboard.getData("text/plain")); if (!normalized || !editorRef.current) return false; event.preventDefault(); editorRef.current.commands.insertContent(normalized); return true; }, handleKeyDown: (view, event) => { if ((event.key === "Backspace" || event.key === "Delete") && view.state.selection instanceof NodeSelection && view.state.selection.node.type.name === "paragraph") { event.preventDefault(); view.dispatch(view.state.tr.deleteSelection()); return true; } if (slashOpenRef.current && (event.key === "ArrowDown" || event.key === "ArrowUp")) { event.preventDefault(); slashKeyboardRef.current = true; const count = filteredCommandsRef.current.length; const next = count ? event.key === "ArrowDown" ? (commandIndexRef.current + 1) % count : (commandIndexRef.current - 1 + count) % count : 0; commandIndexRef.current = next; setCommandIndex(next); return true; } if (slashOpenRef.current && event.key === "Enter") { if (slashKeyboardRef.current && filteredCommandsRef.current[commandIndexRef.current]) { event.preventDefault(); runSlashCommandRef.current?.(filteredCommandsRef.current[commandIndexRef.current].kind); return true; } setSlashVisibility(false); return false; } if (slashOpenRef.current && event.key === "Escape") { event.preventDefault(); setSlashVisibility(false); return true; } if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") { event.preventDefault(); setCommandQuery(""); commandIndexRef.current = 0; setCommandIndex(0); setPaletteOpen(true); setSlashVisibility(false); return true; } if (event.key === "/" && !event.ctrlKey && !event.metaKey && view.state.selection.empty) { const coordinates = view.coordsAtPos(view.state.selection.from); slashRangeRef.current = { from: view.state.selection.from, to: view.state.selection.from + 1 }; slashKeyboardRef.current = false; setCommandPosition({ top: Math.min(coordinates.bottom + 8, window.innerHeight - 430), left: Math.min(coordinates.left, window.innerWidth - 330) }); setCommandQuery(""); commandIndexRef.current = 0; setCommandIndex(0); setPaletteOpen(false); setSlashVisibility(true); return false; } return false; } }, onUpdate: ({ editor: current }) => { const html = current.getHTML(); if (!formulaNormalizationRef.current) { const normalized = normalizeAcademicClipboard(html, current.getText({ blockSeparator: "\n\n" })); if (normalized && normalized !== html) { formulaNormalizationRef.current = true; const selection = current.state.selection.from; queueMicrotask(() => { if (!current.isDestroyed) { current.commands.setContent(normalized); current.commands.setTextSelection(Math.min(selection, current.state.doc.content.size)); } formulaNormalizationRef.current = false; }); return; } } if (slashOpenRef.current && slashRangeRef.current) { const range = slashRangeRef.current; const selection = current.state.selection; const raw = selection.empty && selection.from >= range.from ? current.state.doc.textBetween(range.from, selection.from, "\n", "\n") : ""; const query = slashCommandQuery(raw); const matches = query === null ? [] : EDITOR_COMMANDS.filter((item) => `${item.label} ${item.description}`.toLocaleLowerCase("pt-BR").includes(query.trim().toLocaleLowerCase("pt-BR"))); if (query === null || !matches.length) setSlashVisibility(false); else { slashRangeRef.current = { from: range.from, to: selection.from }; filteredCommandsRef.current = matches; setCommandQuery(query); commandIndexRef.current = 0; setCommandIndex(0); } } setOutline(outlineFromHtml(html)); setToolbarVersion((value) => value + 1); onChange(title.trim() || "Nota sem título", html); }, onSelectionUpdate: () => setToolbarVersion((value) => value + 1) }, [note.id, readOnly]);

  useEffect(() => { editorRef.current = editor; return () => { editorRef.current = null; }; }, [editor]);
  useEffect(() => {
    if (!editor || formulaNormalizationRef.current) return;
    const html = editor.getHTML();
    const normalized = normalizeAcademicClipboard(html, editor.getText({ blockSeparator: "\n\n" }));
    if (!normalized || normalized === html) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled || editor.isDestroyed) return;
      formulaNormalizationRef.current = true;
      try { editor.commands.setContent(normalized); }
      finally { formulaNormalizationRef.current = false; }
    });
    return () => { cancelled = true; };
  }, [editor, note.id]);
  useEffect(() => { if (!editor) return; const refreshToolbar = () => setToolbarVersion((value) => value + 1); editor.on("transaction", refreshToolbar); return () => { editor.off("transaction", refreshToolbar); }; }, [editor]);
  useEffect(() => { if (!scrollerRef.current) return; const key = `notes-campus-scroll:${note.id}`; scrollerRef.current.scrollTop = Number(sessionStorage.getItem(key) || 0); const element = scrollerRef.current; const save = () => sessionStorage.setItem(key, String(element.scrollTop)); element.addEventListener("scroll", save, { passive: true }); return () => element.removeEventListener("scroll", save); }, [note.id]);
  useEffect(() => () => { document.body.classList.remove("is-note-marquee-selecting"); }, [note.id]);
  useEffect(() => { const clearOnEscape = (event: KeyboardEvent) => { if (event.key !== "Escape") return; setMultiBlockPositions([]); const current = editorRef.current; if (current && !current.isDestroyed) current.view.dispatch(current.state.tr.setMeta(multiBlockSelectionKey, [])); }; window.addEventListener("keydown", clearOnEscape); return () => window.removeEventListener("keydown", clearOnEscape); }, []);
  useEffect(() => { const shortcut = (event: KeyboardEvent) => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") { event.preventDefault(); setCommandQuery(""); commandIndexRef.current = 0; setCommandIndex(0); setSlashVisibility(false); setPaletteOpen(true); } if (event.key === "Escape") { setPaletteOpen(false); setSlashVisibility(false); setComposer(null); } }; window.addEventListener("keydown", shortcut); return () => window.removeEventListener("keydown", shortcut); }, []);
  useImperativeHandle(ref, () => ({ setContent: (html) => editor?.commands.setContent(stripLegacyTitle(html, title || note.title)), focus: () => editor?.commands.focus() }), [editor, note.title, title]);
  if (!editor) return <div className="grid flex-1 place-items-center text-sm text-black/40">Preparando editor…</div>;

  const prepareInsertion = () => { const selection = editor.state.selection; const chain = editor.chain().focus(); if ("node" in selection) chain.setTextSelection(selection.to); chain.run(); };
  const applyComposer = () => { editor.chain().focus(); if (composer === "formula") editor.commands.insertContent({ type: "academicFormula", attrs: { formula: composerValue } }); if (composer === "graph") editor.commands.insertContent({ type: "academicGraph", attrs: { expressions: composerValue, domainMin: Number(composerExtra.split(",")[0] || -10), domainMax: Number(composerExtra.split(",")[1] || 10) } }); if (composer === "citation") editor.commands.insertContent(`<blockquote><p>“${escapeAcademicHtml(composerValue)}”</p><p>${escapeAcademicHtml(composerExtra || "AUTOR, ano, p. 00")}</p></blockquote><p></p>`); if (composer === "diagram") editor.commands.insertContent({ type: "academicScience", attrs: { kind: "diagram", label: "Diagrama científico", body: composerValue } }); if (composer === "calculation") editor.commands.insertContent({ type: "academicScience", attrs: { kind: "calculation", label: "Célula de cálculo", body: composerValue } }); if (composer === "exercise") editor.commands.insertContent({ type: "academicScience", attrs: { kind: "exercise", label: "Exercício", body: composerValue } }); setComposer(null); };
  const download = (name: string, content: BlobPart, type: string) => { const url = URL.createObjectURL(new Blob([content], { type })); const anchor = document.createElement("a"); anchor.href = url; anchor.download = name; anchor.click(); URL.revokeObjectURL(url); };
  const exportDocx = async () => { const { Document, Packer, Paragraph, HeadingLevel } = await import("docx"); const paragraphs = [new Paragraph({ text: title || "Nota sem título", heading: HeadingLevel.TITLE }), ...editor.getText().split("\n").map((text) => new Paragraph(text))]; download(`${title || "nota"}.docx`, await Packer.toBlob(new Document({ sections: [{ children: paragraphs }] })), "application/vnd.openxmlformats-officedocument.wordprocessingml.document"); };
  const importFile = async (file?: File) => { if (!file) return; if (file.size > MAX_IMPORT_BYTES) { toast.error("Arquivo muito grande para importar (máximo de 10 MB)."); return; } if (file.name.toLowerCase().endsWith(".docx")) { const mammoth = await import("mammoth/mammoth.browser"); const result = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() }); editor.commands.setContent(sanitizeAcademicHtml(result.value)); } else { const text = await file.text(); editor.commands.setContent(file.name.endsWith(".html") ? sanitizeAcademicHtml(text) : `<p>${escapeAcademicHtml(text).replaceAll("\n", "</p><p>")}</p>`); } toast.success("Documento importado."); };
  const addImage = async (file?: File) => {
    if (!file) return;
    const loading = toast.loading("Enviando imagem para a sua conta…");
    try {
      const form = new FormData();
      appendNotebookMaterialMetadata(form, notebook);
      form.append("files", file);
      const response = await fetch("/api/notebook-materials", { method: "POST", body: form });
      if (!response.ok) throw new Error("Não foi possível armazenar a imagem.");
      const payload = await response.json() as { files?: { id: string }[] };
      const stored = payload.files?.[0];
      if (!stored?.id) throw new Error("O servidor não retornou a imagem armazenada.");
      const fallbackAlt = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim() || "Imagem da nota";
      editor.chain().focus().setImage({ src: `/api/notebook-materials/${stored.id}/content`, alt: fallbackAlt, title: fallbackAlt }).run();
      toast.success("Imagem salva na conta e inserida na nota.", { id: loading });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível enviar a imagem.", { id: loading });
    } finally {
      if (imageRef.current) imageRef.current.value = "";
    }
  };
  const outbound = backlinkTitles(editor.getText()); const inbound = relatedNotes.filter((item) => backlinkTitles(item.html).some((value) => value.toLocaleLowerCase("pt-BR") === (title || note.title).toLocaleLowerCase("pt-BR")));
  const commands = EDITOR_COMMANDS;
  const filteredCommands = commands.filter((item) => `${item.label} ${item.description}`.toLocaleLowerCase("pt-BR").includes(commandQuery.trim().toLocaleLowerCase("pt-BR")));
  const runCommand = (kind: CommandKind) => executeEditorCommand(kind);
  const runSlashCommand = (kind: CommandKind) => executeEditorCommand(kind, true);
  const updateLink = () => {
    const previous = String(editor.getAttributes("link").href || "");
    const entered = window.prompt("Cole ou digite o endereço do link:", previous || "https://");
    if (entered === null) return;
    if (!entered.trim()) { editor.chain().focus().extendMarkRange("link").unsetLink().run(); return; }
    const href = /^https?:\/\//i.test(entered.trim()) ? entered.trim() : `https://${entered.trim()}`;
    try { const parsed = new URL(href); if (!/^https?:$/.test(parsed.protocol)) throw new Error(); }
    catch { toast.error("Use um endereço http ou https válido."); return; }
    editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
  };
  const convertSelectionToFormula = () => {
    const { selection, doc } = editor.state;
    if (selection.empty) { toast.info("Selecione o texto que deseja transformar em fórmula."); return; }
    const selectedText = doc.textBetween(selection.from, selection.to, "\n", "\n");
    const formula = normalizeSelectedFormulaText(selectedText);
    if (!formula) { toast.info("A seleção não contém texto para converter."); return; }
    const inline = selection.$from.parent === selection.$to.parent && !selectedText.includes("\n");
    const content = inline ? { type: "academicInlineFormula", attrs: { formula } } : { type: "academicFormula", attrs: { formula } };
    const converted = editor.chain().focus().deleteRange({ from: selection.from, to: selection.to }).insertContent(content).run();
    if (!converted) toast.error("Não foi possível converter esta seleção. Tente selecionar somente a expressão matemática.");
  };
  const handleEditorContextMenu = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest(".notion-block-controls,.notion-block-menu,.notion-drag-handle,.note-multi-actions")) return;
    if (!target.closest(".modern-note-editor")) return;
    event.preventDefault();
    const currentSelection = editor.state.selection;
    const clicked = editor.view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos ?? currentSelection.from;
    contextPasteRangeRef.current = currentSelection.empty ? { from: clicked, to: clicked } : { from: currentSelection.from, to: currentSelection.to };
    setPasteMenu({ x: Math.max(12, Math.min(event.clientX, window.innerWidth - 350)), y: Math.max(72, Math.min(event.clientY, window.innerHeight - 170)) });
  };
  const pasteFromClipboard = async (mode: "rich" | "plain") => {
    const range = contextPasteRangeRef.current || { from: editor.state.selection.from, to: editor.state.selection.to };
    setPasteMenu(null);
    try {
      let html = "";
      let text = "";
      if (mode === "rich" && navigator.clipboard.read) {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          if (!html && item.types.includes("text/html")) html = await (await item.getType("text/html")).text();
          if (!text && item.types.includes("text/plain")) text = await (await item.getType("text/plain")).text();
        }
        if (!html && !text) text = await navigator.clipboard.readText();
      } else text = await navigator.clipboard.readText();
      if (!text && html) text = new DOMParser().parseFromString(html, "text/html").body.textContent || "";
      const content = mode === "rich" ? normalizeAcademicClipboard(html, text) || plainClipboardTextToHtml(text) : plainClipboardTextToHtml(text);
      if (!content) { toast.info("A área de transferência está vazia."); return; }
      editor.chain().focus().setTextSelection(range).insertContent(content).run();
    } catch {
      editor.chain().focus().setTextSelection(range).run();
      toast.info(mode === "rich" ? "O navegador bloqueou o acesso direto. Use Ctrl+V para manter a formatação." : "O navegador bloqueou o acesso direto. Use Ctrl+Shift+V para colar sem formatação.");
    }
  };
  const editorBlockEntries = () => {
    const elements = [...editor.view.dom.children] as HTMLElement[];
    const entries: { element: HTMLElement; position: number; index: number }[] = [];
    editor.state.doc.forEach((_node, position, index) => { if (elements[index]) entries.push({ element: elements[index], position, index }); });
    return entries;
  };
  const paintMultiBlockSelection = (positions: number[]) => { editor.view.dispatch(editor.state.tr.setMeta(multiBlockSelectionKey, positions)); };
  const clearMultiBlockSelection = () => { paintMultiBlockSelection([]); setMultiBlockPositions([]); };
  const handleMarqueeStart = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest(".note-multi-actions,.note-outline-dock,.note-paste-menu,.notion-table-menu,.notion-block-menu,.notion-block-controls")) return;
    if (target !== editor.view.dom && !target.classList.contains("modern-document")) { if (multiBlockPositions.length) clearMultiBlockSelection(); return; }
    event.preventDefault();
    clearMultiBlockSelection();
    const selection = TextSelection.near(editor.state.doc.resolve(editor.state.selection.from));
    editor.view.dispatch(editor.state.tr.setSelection(selection));
    marqueeStartRef.current = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
    event.currentTarget.setPointerCapture(event.pointerId);
    document.body.classList.add("is-note-marquee-selecting");
    setMarquee({ left: event.clientX, top: event.clientY, width: 0, height: 0 });
  };
  const handleMarqueeMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = marqueeStartRef.current;
    if (!start || start.pointerId !== event.pointerId) return;
    event.preventDefault();
    const left = Math.min(start.x, event.clientX); const top = Math.min(start.y, event.clientY);
    const right = Math.max(start.x, event.clientX); const bottom = Math.max(start.y, event.clientY);
    const positions = editorBlockEntries().filter(({ element }) => { const rect = element.getBoundingClientRect(); return rect.right >= left && rect.left <= right && rect.bottom >= top && rect.top <= bottom; }).map(({ position }) => position);
    paintMultiBlockSelection(positions);
    setMultiBlockPositions(positions);
    setMarquee({ left, top, width: right - left, height: bottom - top });
  };
  const handleMarqueeEnd = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = marqueeStartRef.current;
    if (!start || start.pointerId !== event.pointerId) return;
    marqueeStartRef.current = null;
    document.body.classList.remove("is-note-marquee-selecting");
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    setMarquee(null);
    if (multiBlockPositions.length === 1) {
      const position = multiBlockPositions[0];
      clearMultiBlockSelection();
      if (editor.state.doc.nodeAt(position)) editor.view.dispatch(editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, position)));
    }
  };
  const deleteSelectedBlocks = () => {
    const transaction = editor.state.tr;
    [...multiBlockPositions].sort((a, b) => b - a).forEach((position) => { const node = transaction.doc.nodeAt(position); if (node) transaction.delete(position, position + node.nodeSize); });
    editor.view.dispatch(transaction);
    clearMultiBlockSelection();
  };
  const moveSelectedBlocks = (direction: "up" | "down") => {
    const nodes: ProseMirrorNode[] = [];
    const selectedIndexes = new Set<number>();
    editor.state.doc.forEach((node, position, index) => { nodes.push(node); if (multiBlockPositions.includes(position)) selectedIndexes.add(index); });
    if (direction === "up") for (let index = 1; index < nodes.length; index += 1) { if (selectedIndexes.has(index) && !selectedIndexes.has(index - 1)) { [nodes[index - 1], nodes[index]] = [nodes[index], nodes[index - 1]]; selectedIndexes.delete(index); selectedIndexes.add(index - 1); } }
    else for (let index = nodes.length - 2; index >= 0; index -= 1) { if (selectedIndexes.has(index) && !selectedIndexes.has(index + 1)) { [nodes[index], nodes[index + 1]] = [nodes[index + 1], nodes[index]]; selectedIndexes.delete(index); selectedIndexes.add(index + 1); } }
    editor.view.dispatch(editor.state.tr.replaceWith(0, editor.state.doc.content.size, Fragment.fromArray(nodes)));
    clearMultiBlockSelection();
  };
  const copySelectedBlocks = async () => {
    const selected = new Set(multiBlockPositions);
    const serializer = DOMSerializer.fromSchema(editor.schema);
    const container = document.createElement("div");
    const text: string[] = [];
    editor.state.doc.forEach((node, position) => {
      if (!selected.has(position)) return;
      container.appendChild(serializer.serializeNode(node));
      text.push(node.textContent);
    });
    try {
      if (navigator.clipboard.write && typeof ClipboardItem !== "undefined") {
        await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([container.innerHTML], { type: "text/html" }), "text/plain": new Blob([text.join("\n\n")], { type: "text/plain" }) })]);
      } else await navigator.clipboard.writeText(text.join("\n\n"));
      toast.success(`${multiBlockPositions.length} blocos copiados.`);
    } catch { toast.info("O navegador bloqueou a cópia. Tente novamente com Ctrl+C."); }
  };
  const groupDropIndexAt = (clientY: number) => {
    const entries = editorBlockEntries();
    const index = entries.findIndex(({ element }) => { const rect = element.getBoundingClientRect(); return clientY < rect.top + rect.height / 2; });
    return index < 0 ? entries.length : index;
  };
  const startGroupDrag = (event: React.PointerEvent<HTMLButtonElement>) => {
    event.preventDefault(); event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    setGroupDrag({ x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, targetIndex: groupDropIndexAt(event.clientY) });
  };
  const moveGroupDrag = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!groupDrag || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    event.preventDefault();
    setGroupDrag({ ...groupDrag, x: event.clientX, y: event.clientY, targetIndex: groupDropIndexAt(event.clientY) });
  };
  const finishGroupDrag = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!groupDrag) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (Math.hypot(event.clientX - groupDrag.startX, event.clientY - groupDrag.startY) < 6) { setGroupDrag(null); return; }
    const nodes: ProseMirrorNode[] = [];
    const selectedIndexes = new Set<number>();
    editor.state.doc.forEach((node, position, index) => { nodes.push(node); if (multiBlockPositions.includes(position)) selectedIndexes.add(index); });
    const moving = nodes.filter((_node, index) => selectedIndexes.has(index));
    const remaining = nodes.filter((_node, index) => !selectedIndexes.has(index));
    const insertionIndex = nodes.slice(0, groupDrag.targetIndex).filter((_node, index) => !selectedIndexes.has(index)).length;
    const reordered = [...remaining.slice(0, insertionIndex), ...moving, ...remaining.slice(insertionIndex)];
    editor.view.dispatch(editor.state.tr.replaceWith(0, editor.state.doc.content.size, Fragment.fromArray(reordered)));
    setGroupDrag(null);
    clearMultiBlockSelection();
  };
  const handleMultiBlockKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (multiBlockPositions.length < 2) return;
    if (event.key === "Backspace" || event.key === "Delete") { event.preventDefault(); deleteSelectedBlocks(); }
    else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "c") { event.preventDefault(); void copySelectedBlocks(); }
  };
  const plainDocumentText = editor.getText().trim();
  const wordCount = plainDocumentText ? plainDocumentText.split(/\s+/).length : 0;

  return <div className="flex min-h-0 flex-1 flex-col" onContextMenu={handleEditorContextMenu} onKeyDown={handleMultiBlockKeyDown} onPointerDown={handleMarqueeStart} onPointerMove={handleMarqueeMove} onPointerUp={handleMarqueeEnd} onPointerCancel={handleMarqueeEnd}>
    {!readOnly && <div className="modern-toolbar print:hidden"><div className="modern-toolbar-scroll">
      <div className="modern-tool-group"><ToolbarButton label="Desfazer" onClick={() => editor.chain().focus().undo().run()}><Undo2 className="size-4"/></ToolbarButton><ToolbarButton label="Refazer" onClick={() => editor.chain().focus().redo().run()}><Redo2 className="size-4"/></ToolbarButton></div>
      <div className="modern-tool-group"><ToolbarChoice label="Fonte" value={String(editor.getAttributes("textStyle").fontFamily || "")} displayValue={String(editor.getAttributes("textStyle").fontFamily || "Inter")} options={[{ value: "", label: "Inter · padrão", preview: "Inter" }, { value: "Arial", label: "Arial", preview: "Arial" }, { value: "Times New Roman", label: "Times New Roman", preview: "Times New Roman" }, { value: "Georgia", label: "Georgia", preview: "Georgia" }, { value: "Calibri", label: "Calibri", preview: "Calibri" }, { value: "Garamond", label: "Garamond", preview: "Garamond" }, { value: "Segoe Print", label: "Segoe Print", preview: "Segoe Print" }, { value: "Courier New", label: "Courier New", preview: "Courier New" }]} onChange={(value) => value ? editor.chain().focus().setFontFamily(value).run() : editor.chain().focus().unsetFontFamily().run()}/><ToolbarChoice compact label="Tamanho" value={String(editor.getAttributes("textStyle").fontSize || "")} displayValue={String(editor.getAttributes("textStyle").fontSize || "16px").replace("px", "")} options={[{ value: "", label: "16 · padrão" }, { value: "12px", label: "12" }, { value: "14px", label: "14" }, { value: "16px", label: "16" }, { value: "20px", label: "20" }, { value: "28px", label: "28" }]} onChange={(value) => value ? editor.chain().focus().setFontSize(value).run() : editor.chain().focus().unsetFontSize().run()}/><ToolbarButton active={editor.isActive("heading", { level: 1 })} label="Título" onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}><Heading1 className="size-4"/></ToolbarButton><ToolbarButton active={editor.isActive("heading", { level: 2 })} label="Subtítulo" onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}><Heading2 className="size-4"/></ToolbarButton><ToolbarButton active={editor.isActive("paragraph")} label="Parágrafo" onClick={() => editor.chain().focus().setParagraph().run()}><Pilcrow className="size-4"/></ToolbarButton></div>
      <div className="modern-tool-group"><ToolbarButton active={editor.isActive("bold")} label="Negrito" onClick={() => editor.chain().focus().toggleBold().run()}><Bold className="size-4"/></ToolbarButton><ToolbarButton active={editor.isActive("italic")} label="Itálico" onClick={() => editor.chain().focus().toggleItalic().run()}><Italic className="size-4"/></ToolbarButton><ToolbarButton active={editor.isActive("underline")} label="Sublinhado" onClick={() => editor.chain().focus().toggleUnderline().run()}><Underline className="size-4"/></ToolbarButton><ToolbarButton active={editor.isActive("strike")} label="Tachado" onClick={() => editor.chain().focus().toggleStrike().run()}><Strikethrough className="size-4"/></ToolbarButton><ToolbarButton active={editor.isActive("subscript")} label="Subscrito" onClick={() => editor.chain().focus().toggleSubscript().run()}><SubscriptIcon className="size-4"/></ToolbarButton><ToolbarButton active={editor.isActive("superscript")} label="Sobrescrito" onClick={() => editor.chain().focus().toggleSuperscript().run()}><SuperscriptIcon className="size-4"/></ToolbarButton><TextColorPicker editor={editor}/><HighlightColorPicker editor={editor}/><ToolbarButton label="Transformar seleção em fórmula" onClick={convertSelectionToFormula}><span className="math-selection-tool" aria-hidden="true">ƒx</span></ToolbarButton></div>
      <div className="modern-tool-group"><ToolbarButton active={editor.isActive("link")} label="Adicionar ou editar link" onClick={updateLink}><Link2 className="size-4"/></ToolbarButton><ToolbarButton label="Remover link" onClick={() => editor.chain().focus().extendMarkRange("link").unsetLink().run()}><Unlink2 className="size-4"/></ToolbarButton></div>
      <div className="modern-tool-group"><ToolbarButton active={editor.isActive("bulletList")} label="Lista" onClick={() => editor.chain().focus().toggleBulletList().run()}><List className="size-4"/></ToolbarButton><ToolbarButton active={editor.isActive("orderedList")} label="Lista numerada" onClick={() => editor.chain().focus().toggleOrderedList().run()}><ListOrdered className="size-4"/></ToolbarButton>{(["left","center","right","justify"] as const).map((align) => <ToolbarButton key={align} active={editor.isActive({ textAlign: align })} label={`Alinhar ${align}`} onClick={() => editor.chain().focus().setTextAlign(align).run()}>{align === "left" ? <AlignLeft className="size-4"/> : align === "center" ? <AlignCenter className="size-4"/> : align === "right" ? <AlignRight className="size-4"/> : <AlignJustify className="size-4"/>}</ToolbarButton>)}</div>
      <div className="modern-tool-group">{commands.slice(0, 5).map((item) => <ToolbarButton key={item.label} active={item.kind === "table" && tableToolsOpen && editor.isActive("table")} label={item.kind === "table" && editor.isActive("table") ? "Mostrar ou ocultar ferramentas da tabela" : item.label} onClick={() => runCommand(item.kind)}><CommandIcon icon={item.icon}/></ToolbarButton>)}<ToolbarButton label="Paleta de comandos (Ctrl+K)" onClick={() => { setCommandQuery(""); commandIndexRef.current = 0; setCommandIndex(0); setSlashVisibility(false); setPaletteOpen(true); }}><Command className="size-4"/></ToolbarButton></div>
      <div className="modern-tool-group"><ToolbarButton active={outlineOpen} label="Sumário" onClick={() => setOutlineOpen((value) => !value)}><List className="size-4"/></ToolbarButton><ToolbarButton active={sidePanel === "resources"} label="Central de materiais" onClick={() => setSidePanel(sidePanel === "resources" ? null : "resources")}><BookOpen className="size-4"/></ToolbarButton><ToolbarButton active={sidePanel === "recordings"} label="Gravador de aula" onClick={() => setSidePanel(sidePanel === "recordings" ? null : "recordings")}><Mic className="size-4"/></ToolbarButton><ToolbarButton active={sidePanel === "links"} label="Backlinks e mapa" onClick={() => setSidePanel(sidePanel === "links" ? null : "links")}><Network className="size-4"/></ToolbarButton><ToolbarButton label="Importar" onClick={() => importRef.current?.click()}><Upload className="size-4"/></ToolbarButton><div className="relative group/export"><ToolbarButton label="Exportar" onClick={() => undefined}><Download className="size-4"/></ToolbarButton><div className="modern-export-menu"><button onClick={() => download(`${title || "nota"}.md`, `# ${title || "Nota sem título"}\n\n${htmlToMarkdown(editor.getHTML())}`, "text/markdown")}>Markdown</button><button onClick={() => void exportDocx()}>DOCX</button><button onClick={() => download(`${title || "nota"}.tex`, `\\section{${title || "Nota sem título"}}\n${htmlToLatex(editor.getHTML())}`, "application/x-tex")}>LaTeX</button><button onClick={() => window.print()}>PDF</button></div></div></div>
    </div></div>}
    <input ref={importRef} type="file" accept=".md,.txt,.html,.tex,.docx" hidden onChange={(event) => void importFile(event.target.files?.[0])}/><input ref={imageRef} type="file" accept="image/*" hidden onChange={(event) => void addImage(event.target.files?.[0])}/>
    <div className="flex min-h-0 flex-1"><div ref={scrollerRef} className="modern-document-scroller min-h-0 flex-1 overflow-y-auto bg-[#f5f5f2] px-10 py-8 dark:bg-[#111411] print:bg-white print:p-0"><article className="modern-document mx-auto min-h-[1120px] w-full max-w-[900px] rounded-sm bg-white px-[84px] py-[72px] shadow-[0_3px_24px_rgba(30,36,30,.08)] dark:bg-[#1b1f1b] print:min-h-0 print:max-w-none print:p-0 print:shadow-none">
      {meta}
      <textarea value={title} disabled={readOnly} rows={1} maxLength={180} onChange={(event) => { const value = event.target.value.replace(/[\r\n]+/g, " "); setTitle(value); onChange(value.trim() || "Nota sem título", editor.getHTML()); }} placeholder="Título da nota" aria-label="Título da nota" className="note-title-input"/>
      <EditorContent editor={editor}/>
      {!readOnly && tableToolsOpen && editor.isActive("table") && <TableContextMenu editor={editor} onClose={() => setTableToolsOpen(false)}/>}
      <footer className="modern-document-status print:hidden"><span>{wordCount} {wordCount === 1 ? "palavra" : "palavras"}</span><span>{plainDocumentText.length} caracteres</span><span className="ml-auto">Arraste a alça para mover · botão direito para selecionar</span></footer>
    </article>{!readOnly && !tableToolsOpen && editor.isActive("table") && typeof document !== "undefined" && createPortal(<button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => setTableToolsOpen(true)} className="table-tools-reopen"><Table2/><span>Ferramentas da tabela</span></button>, document.body)}</div>
      {sidePanel === "resources" && <aside className="modern-editor-side w-[390px] print:hidden"><div className="flex h-14 items-center border-b border-black/8 px-4 dark:border-white/10"><BookOpen className="mr-2 size-4 text-[#176b45]"/><strong className="text-sm">Central de materiais</strong><button onClick={() => setSidePanel(null)} className="ml-auto"><X className="size-4"/></button></div><NotesCourseResources course={course} linkedIds={linkedMaterialIds} onToggleMaterial={onToggleMaterial}/></aside>}
      {sidePanel === "recordings" && <aside className="modern-editor-side w-[390px] print:hidden"><div className="flex h-14 items-center border-b border-black/8 px-4 dark:border-white/10"><Mic className="mr-2 size-4 text-[#176b45]"/><strong className="text-sm">Gravações da aula</strong><button onClick={() => setSidePanel(null)} className="ml-auto"><X className="size-4"/></button></div><NotesLectureRecorder noteId={note.id} course={course} lesson={note.lesson} onInsertSummary={(summary) => { prepareInsertion(); editor.commands.insertContent(summaryToHtml(summary)); setSidePanel(null); toast.success("Resumo inserido na nota."); }}/></aside>}
      {sidePanel && sidePanel !== "resources" && sidePanel !== "recordings" && <aside className="modern-editor-side print:hidden"><div className="flex h-14 items-center border-b border-black/8 px-4 dark:border-white/10"><PanelRight className="mr-2 size-4 text-[#176b45]"/><strong className="text-sm">{sidePanel === "outline" ? "Sumário" : sidePanel === "materials" ? "Materiais da aula" : "Mapa de conhecimento"}</strong><button onClick={() => setSidePanel(null)} className="ml-auto"><X className="size-4"/></button></div>{sidePanel === "outline" ? <nav className="grid gap-1 p-4">{outline.length ? outline.map((item, index) => <button key={item.id} onClick={() => document.querySelectorAll(".modern-note-editor h1,.modern-note-editor h2,.modern-note-editor h3")[index]?.scrollIntoView({ behavior: "smooth", block: "center" })} className={cn("rounded-lg px-3 py-2 text-left text-xs hover:bg-black/5", item.level === 2 && "ml-3", item.level === 3 && "ml-6")}>{item.text}</button>) : <p className="p-3 text-xs text-black/40">Adicione títulos ao texto para criar o sumário.</p>}</nav> : sidePanel === "materials" ? <div className="grid gap-4 p-4"><div><p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-black/40">SIGAA</p>{course?.materials?.length ? course.materials.map((material) => <button key={material.id} className="mb-2 w-full rounded-xl border border-black/8 p-3 text-left text-xs dark:border-white/10"><strong className="block">{material.title}</strong><span className="text-black/40">{material.kind}</span></button>) : <p className="rounded-xl bg-black/[.035] p-3 text-xs text-black/45">Nenhum material detalhado foi importado.</p>}{activities.slice(0, 4).map((activity) => <div key={activity.title} className="mt-2 rounded-xl border border-black/8 p-3 text-xs dark:border-white/10"><strong>{activity.title}</strong><span className="mt-1 block text-black/40">{activity.dueDate}</span></div>)}</div><label className="rounded-xl border border-dashed border-black/15 p-3 text-center text-xs"><input type="file" accept="application/pdf,.ppt,.pptx" hidden onChange={(event) => { const file = event.target.files?.[0]; if (file) setLocalDocument({ name: file.name, url: URL.createObjectURL(file), type: file.type }); }}/><FileText className="mx-auto mb-2 size-5"/>Abrir PDF ou slide para anotar</label>{localDocument && <div><strong className="mb-2 block truncate text-xs">{localDocument.name}</strong>{localDocument.type === "application/pdf" ? <embed src={localDocument.url} className="h-72 w-full rounded-xl"/> : <p className="rounded-xl bg-black/[.035] p-3 text-xs">O arquivo está anexado. A prévia direta de slides depende do navegador.</p>}</div>}<textarea value={annotation} onChange={(event) => { setAnnotation(event.target.value); localStorage.setItem(`notes-campus-annotation:${note.id}`, event.target.value); }} placeholder="Anotações sobre o PDF, slide ou material…" className="min-h-32 rounded-xl border border-black/10 bg-transparent p-3 text-xs outline-none dark:border-white/10"/></div> : <div className="p-4"><p className="mb-3 text-[10px] font-bold uppercase tracking-wide text-black/40">Esta nota</p><div className="rounded-xl bg-[#e7f1e9] p-3 text-center text-sm font-semibold text-[#176b45] dark:bg-[#244333]">{title || note.title}</div>{outbound.map((item) => <div key={item} className="my-2 flex items-center gap-2 text-xs"><span className="h-px flex-1 bg-black/10"/><ChevronRight className="size-3"/><span className="rounded-lg border p-2">{item}</span></div>)}<p className="mb-2 mt-5 text-[10px] font-bold uppercase tracking-wide text-black/40">Notas que apontam para esta</p>{inbound.length ? inbound.map((item) => <div key={item.id} className="mb-2 rounded-xl border border-black/8 p-3 text-xs dark:border-white/10"><strong>{item.title}</strong><span className="block text-black/40">{item.notebook}</span></div>) : <p className="text-xs text-black/40">Nenhum backlink ainda. Use [[Nome da nota]] para conectar conteúdos.</p>}</div>}</aside>}
    </div>
    <OutlineRail items={outline} open={outlineOpen} onToggle={() => setOutlineOpen((value) => !value)} onSelect={(index) => { document.querySelectorAll(".modern-note-editor h1,.modern-note-editor h2,.modern-note-editor h3")[index]?.scrollIntoView({ behavior: "smooth", block: "center" }); setOutlineOpen(false); }}/>
    {marquee && typeof document !== "undefined" && createPortal(<div className="note-marquee-selection" style={marquee}/>, document.body)}
    {multiBlockPositions.length > 1 && typeof document !== "undefined" && createPortal(<div className="note-multi-actions" role="toolbar" aria-label="Ações dos blocos selecionados"><button type="button" className="note-multi-drag-handle" aria-label="Arrastar blocos selecionados" title="Arraste para mover os blocos" onPointerDown={startGroupDrag} onPointerMove={moveGroupDrag} onPointerUp={finishGroupDrag} onPointerCancel={() => setGroupDrag(null)}><GripVertical/></button><strong>{multiBlockPositions.length} blocos selecionados</strong><button type="button" onClick={() => void copySelectedBlocks()}><Copy/><span>Copiar</span></button><button type="button" onClick={() => moveSelectedBlocks("up")}><MoveUp/><span>Mover acima</span></button><button type="button" onClick={() => moveSelectedBlocks("down")}><MoveDown/><span>Mover abaixo</span></button><button type="button" className="is-danger" onClick={deleteSelectedBlocks}><Trash2/><span>Excluir</span></button><button type="button" onClick={clearMultiBlockSelection} aria-label="Cancelar seleção"><X/></button></div>, document.body)}
    {groupDrag && typeof document !== "undefined" && createPortal(<div className="note-multi-drag-ghost" style={{ left: groupDrag.x + 14, top: groupDrag.y + 14 }}><GripVertical/><span>{multiBlockPositions.length} blocos</span></div>, document.body)}
    {pasteMenu && <PasteContextMenu position={pasteMenu} onRichPaste={() => void pasteFromClipboard("rich")} onPlainPaste={() => void pasteFromClipboard("plain")} onClose={() => setPasteMenu(null)}/>}
    {(slashOpen || paletteOpen) && <CommandMenu palette={paletteOpen} position={commandPosition} query={commandQuery} index={commandIndex} commands={filteredCommands} onQuery={(value) => { setCommandQuery(value); commandIndexRef.current = 0; setCommandIndex(0); }} onIndex={(value) => setCommandIndex((current) => { const next = typeof value === "function" ? value(current) : value; commandIndexRef.current = next; return next; })} onSelect={paletteOpen ? runCommand : runSlashCommand} onClose={() => { setSlashVisibility(false); setPaletteOpen(false); }}/>}
    {composer === "formula" && <MathFormulaEditor value={composerValue} onChange={setComposerValue} onCancel={() => setComposer(null)} onConfirm={applyComposer}/>}
    {composer && composer !== "formula" && <div role="dialog" aria-modal="true" aria-label="Compor bloco acadêmico" className="academic-composer-backdrop"><div className="academic-composer"><div className="flex items-center justify-between"><h2 className="text-lg font-semibold">{composer === "graph" ? "Gráfico de funções" : composer === "citation" ? "Citação ABNT" : composer === "calculation" ? "Célula executável" : composer === "diagram" ? "Diagrama científico" : "Exercício"}</h2><button onClick={() => setComposer(null)} aria-label="Fechar"><X className="size-4"/></button></div><textarea autoFocus value={composerValue} onChange={(event) => setComposerValue(event.target.value)} placeholder={composer === "graph" ? "x^2; 2x + 1" : composer === "calculation" ? "(2 + 3) * 4^2" : composer === "diagram" ? "Fotossíntese → Glicose + O₂" : "Conteúdo do bloco"}/>{(composer === "graph" || composer === "citation") && <input value={composerExtra} onChange={(event) => setComposerExtra(event.target.value)} placeholder={composer === "graph" ? "Domínio: -10, 10" : "AUTOR, ano, p. 00"}/>}<div className="academic-composer-actions"><button onClick={() => setComposer(null)}>Cancelar</button><button onClick={applyComposer}>Inserir bloco</button></div></div></div>}
  </div>;
});
