"use client";

import DOMPurify from "dompurify";

export const MAX_IMPORT_BYTES = 10 * 1024 * 1024;

export { isSafeHttpUrl } from "@/lib/url-safety";

export function sanitizeAcademicHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      "p", "br", "strong", "b", "em", "i", "u", "s", "sub", "sup", "mark",
      "h1", "h2", "h3", "h4", "blockquote", "pre", "code", "hr",
      "ul", "ol", "li", "a", "img", "table", "thead", "tbody", "tr", "th", "td",
      "div", "span",
    ],
    ALLOWED_ATTR: [
      "href", "src", "alt", "title", "colspan", "rowspan",
      "data-academic-formula", "data-academic-inline-formula", "formula",
      "style",
    ],
    ALLOWED_URI_REGEXP: /^(?:https?:|mailto:|tel:|data:image\/(?:png|jpe?g|gif|webp);base64,|\/)/i,
    FORBID_TAGS: ["script", "style", "iframe", "form", "input", "button", "svg", "math", "object", "embed", "link", "meta"],
    FORBID_ATTR: ["srcset", "formaction", "xlink:href", "ping"],
  });
}
