export type OutlineItem = { id: string; level: number; text: string };

export function escapeAcademicHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function stripLegacyTitle(html: string, title: string) {
  const match = html.match(/^\s*<h1[^>]*>([\s\S]*?)<\/h1>/i);
  if (!match) return html;
  const heading = plainAcademicText(match[1]);
  if (!heading || heading === title || title === "Nota sem título") return html.slice(match[0].length).trim() || "<p></p>";
  return html;
}

export function plainAcademicText(html: string) {
  return html.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/\s+/g, " ").trim();
}

export function outlineFromHtml(html: string): OutlineItem[] {
  return [...html.matchAll(/<h([1-3])(?:\s[^>]*)?>([\s\S]*?)<\/h\1>/gi)].map((match, index) => ({ id: `heading-${index}`, level: Number(match[1]), text: plainAcademicText(match[2]) })).filter((item) => item.text);
}

export function backlinkTitles(html: string) {
  return [...html.matchAll(/\[\[([^\]]+)\]\]/g)].map((match) => match[1].trim()).filter((value, index, all) => value && all.indexOf(value) === index);
}

function attributeValue(attributes: string, name: string) {
  const match = attributes.match(new RegExp(`(?:^|\\s)${name}=(?:"([^"]*)"|'([^']*)')`, "i"));
  return (match?.[1] ?? match?.[2] ?? "").replaceAll("&quot;", '"').replaceAll("&amp;", "&").replaceAll("&lt;", "<").replaceAll("&gt;", ">");
}

function markdownTable(table: string) {
  const rows = [...table.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((row) => [...row[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((cell) => plainAcademicText(cell[1]).replaceAll("|", "\\|")));
  if (!rows.length || !rows[0].length) return "";
  const columns = Math.max(...rows.map((row) => row.length));
  const normalized = rows.map((row) => [...row, ...Array(Math.max(0, columns - row.length)).fill("")]);
  return `${normalized.map((row) => `| ${row.join(" | ")} |`).join("\n").replace("\n", `\n| ${Array(columns).fill("---").join(" | ")} |\n`)}\n\n`;
}

function latexTable(table: string) {
  const rows = [...table.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((row) => [...row[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((cell) => plainAcademicText(cell[1]).replaceAll("&", "\\&").replaceAll("%", "\\%")));
  if (!rows.length || !rows[0].length) return "";
  const columns = Math.max(...rows.map((row) => row.length));
  return `\\begin{tabular}{${"l".repeat(columns)}}\n${rows.map((row) => row.join(" & ") + " \\\\").join("\n")}\n\\end{tabular}\n`;
}

export function htmlToMarkdown(html: string) {
  return html
    .replace(/<div([^>]*data-academic-formula[^>]*)>[\s\S]*?<\/div>/gi, (_match, attributes: string) => `\n$$\n${attributeValue(attributes, "formula")}\n$$\n\n`)
    .replace(/<span([^>]*data-academic-inline-formula[^>]*)>[\s\S]*?<\/span>/gi, (_match, attributes: string) => `$${attributeValue(attributes, "formula")}$`)
    .replace(/<table[^>]*>[\s\S]*?<\/table>/gi, (table) => markdownTable(table))
    .replace(/<img([^>]*)>/gi, (_match, attributes: string) => `![${attributeValue(attributes, "alt") || "Imagem"}](${attributeValue(attributes, "src")})\n\n`)
    .replace(/<pre[^>]*><code[^>]*>([\s\S]*?)<\/code><\/pre>/gi, "```\n$1\n```\n\n")
    .replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_match, body: string) => plainAcademicText(body).split("\n").map((line) => `> ${line}`).join("\n") + "\n\n")
    .replace(/<hr[^>]*>/gi, "\n---\n\n")
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, "# $1\n\n")
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, "## $1\n\n")
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, "### $1\n\n")
    .replace(/<(strong|b)>([\s\S]*?)<\/\1>/gi, "**$2**")
    .replace(/<(em|i)>([\s\S]*?)<\/\1>/gi, "*$2*")
    .replace(/<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, "[$2]($1)")
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, "- $1\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function htmlToLatex(html: string) {
  return html
    .replace(/<div([^>]*data-academic-formula[^>]*)>[\s\S]*?<\/div>/gi, (_match, attributes: string) => `\n\\[${attributeValue(attributes, "formula")}\\]\n`)
    .replace(/<span([^>]*data-academic-inline-formula[^>]*)>[\s\S]*?<\/span>/gi, (_match, attributes: string) => `\\(${attributeValue(attributes, "formula")}\\)`)
    .replace(/<table[^>]*>[\s\S]*?<\/table>/gi, (table) => latexTable(table))
    .replace(/<img([^>]*)>/gi, (_match, attributes: string) => `\n\\begin{figure}[h]\n\\centering\n\\includegraphics[width=.85\\linewidth]{${attributeValue(attributes, "src")}}\n\\caption{${attributeValue(attributes, "alt") || "Imagem"}}\n\\end{figure}\n`)
    .replace(/<pre[^>]*><code[^>]*>([\s\S]*?)<\/code><\/pre>/gi, "\\begin{verbatim}\n$1\n\\end{verbatim}\n")
    .replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_match, body: string) => `\\begin{quote}\n${plainAcademicText(body)}\n\\end{quote}\n`)
    .replace(/<hr[^>]*>/gi, "\n\\hrule\n")
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, "\\section{$1}\n")
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, "\\subsection{$1}\n")
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, "\\subsubsection{$1}\n")
    .replace(/<(strong|b)>([\s\S]*?)<\/\1>/gi, "\\textbf{$2}")
    .replace(/<(em|i)>([\s\S]*?)<\/\1>/gi, "\\textit{$2}")
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, "\\item $1\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replaceAll("&amp;", "\\&")
    .replaceAll("%", "\\%")
    .trim();
}

export function evaluateAcademicExpression(input: string) {
  const tokens = input.replace(/\s+/g, "").match(/\d+(?:\.\d+)?|[()+\-*/^]/g);
  if (!tokens || tokens.join("") !== input.replace(/\s+/g, "")) return null;
  const values: number[] = [];
  const operators: string[] = [];
  const precedence: Record<string, number> = { "+": 1, "-": 1, "*": 2, "/": 2, "^": 3 };
  const apply = () => { const operator = operators.pop(); const right = values.pop(); const left = values.pop(); if (!operator || right === undefined || left === undefined) return false; const result = operator === "+" ? left + right : operator === "-" ? left - right : operator === "*" ? left * right : operator === "/" ? left / right : left ** right; values.push(result); return true; };
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (/^\d/.test(token)) values.push(Number(token));
    else if (token === "(") operators.push(token);
    else if (token === ")") { while (operators.at(-1) !== "(") if (!apply()) return null; operators.pop(); }
    else {
      if (token === "-" && (index === 0 || "(+-*/^".includes(tokens[index - 1]))) values.push(0);
      while (operators.length && operators.at(-1) !== "(" && (precedence[operators.at(-1)!] > precedence[token] || (precedence[operators.at(-1)!] === precedence[token] && token !== "^"))) if (!apply()) return null;
      operators.push(token);
    }
  }
  while (operators.length) if (!apply()) return null;
  return values.length === 1 && Number.isFinite(values[0]) ? values[0] : null;
}

export type NotesEnterContext = {
  selectionEmpty: boolean;
  parent: string;
  previous?: string;
  inList?: boolean;
  inHeading?: boolean;
  inCodeBlock?: boolean;
};

export function notesEnterAction(context: NotesEnterContext): "native" | "line-break" | "new-block" {
  if (!context.selectionEmpty || context.parent !== "paragraph" || context.inList || context.inHeading || context.inCodeBlock) return "native";
  return context.previous === "hardBreak" ? "new-block" : "line-break";
}

function inlineAcademicMath(value: string) {
  const formulas: string[] = [];
  const token = (formula: string) => {
    const index = formulas.push(formula.trim()) - 1;
    return `ACADEMICINLINEFORMULA${index}TOKEN`;
  };
  const withTokens = value
    .replace(/\\\((.+?)\\\)/g, (_match, formula: string) => token(formula))
    .replace(/\$([^$\n]+?)\$/g, (_match, formula: string) => token(formula));
  let html = escapeAcademicHtml(withTokens).replaceAll("\n", "<br>");
  formulas.forEach((formula, index) => {
    html = html.replace(`ACADEMICINLINEFORMULA${index}TOKEN`, `<span data-academic-inline-formula="" formula="${escapeAcademicHtml(formula)}"></span>`);
  });
  return { html, count: formulas.length };
}

export function academicClipboardTextToHtml(value: string) {
  const blocks: string[] = [];
  const token = (formula: string) => {
    const index = blocks.push(formula.trim()) - 1;
    return `\n\nACADEMICBLOCKFORMULA${index}TOKEN\n\n`;
  };
  const withBlockTokens = value
    .replace(/\$\$([\s\S]+?)\$\$/g, (_match, formula: string) => token(formula))
    .replace(/\\\[([\s\S]+?)\\\]/g, (_match, formula: string) => token(formula))
    .replace(/^[ \t]*\[[ \t]*\r?\n([\s\S]+?)\r?\n[ \t]*\][ \t]*$/gm, (match, formula: string) => {
      const looksMathematical = /\\[a-zA-Z]+|[=_^{}]|\\cdot|\\frac|\\sum/.test(formula);
      return looksMathematical ? token(formula) : match;
    });
  let formulaCount = blocks.length;
  const html = withBlockTokens.split(/\n{2,}/).map((part) => {
    const trimmed = part.trim();
    const blockMatch = trimmed.match(/^ACADEMICBLOCKFORMULA(\d+)TOKEN$/);
    if (blockMatch) return `<div data-academic-formula="" formula="${escapeAcademicHtml(blocks[Number(blockMatch[1])] || "")}"></div>`;
    if (!trimmed) return "";
    const inline = inlineAcademicMath(part);
    formulaCount += inline.count;
    return `<p>${inline.html}</p>`;
  }).join("");
  return formulaCount ? html : null;
}

export function normalizeSelectedFormulaText(value: string) {
  let formula = value.trim();
  const wrappers: Array<[RegExp, number]> = [
    [/^\$\$([\s\S]+?)\$\$$/, 1],
    [/^\\\[([\s\S]+?)\\\]$/, 1],
    [/^\\\(([^]+?)\\\)$/, 1],
    [/^\$([^$]+?)\$$/, 1],
  ];
  for (const [pattern, group] of wrappers) {
    const match = formula.match(pattern);
    if (match) { formula = match[group].trim(); break; }
  }
  const bareBrackets = formula.match(/^\[\s*([\s\S]+?)\s*\]$/);
  if (bareBrackets && /\\[a-zA-Z]+|[=_^{}]/.test(bareBrackets[1])) formula = bareBrackets[1].trim();
  return formula;
}

export function slashCommandQuery(value: string) {
  if (!value.startsWith("/")) return null;
  const query = value.slice(1);
  if (query.startsWith(" ") || query.includes("/") || /[\r\n]/.test(query)) return null;
  return query;
}
