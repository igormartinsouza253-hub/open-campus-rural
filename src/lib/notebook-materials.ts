export const NOTEBOOK_MATERIAL_MAX_BYTES = 50 * 1024 * 1024;
export const NOTEBOOK_MATERIAL_BATCH_MAX_BYTES = 120 * 1024 * 1024;
export const NOTEBOOK_MATERIAL_NOTEBOOK_MAX_BYTES = 500 * 1024 * 1024;
export const NOTEBOOK_MATERIAL_USER_MAX_BYTES = 2 * 1024 * 1024 * 1024;
export const NOTEBOOK_MATERIAL_PREVIEW_MAX_BYTES = 10 * 1024 * 1024;

const supportedExtensions = new Set([
  "pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx", "txt", "md", "csv",
  "png", "jpg", "jpeg", "gif", "webp", "mp3", "m4a", "wav", "ogg", "webm", "mp4", "ps",
]);

export type NotebookMaterialKind = "pdf" | "document" | "slides" | "spreadsheet" | "image" | "audio" | "video" | "text" | "other";
export type NotebookMaterialDestination = { id: string; name: string; code?: string; period: string; folderId?: string | null };

export function appendNotebookMaterialMetadata(form: FormData, destination: NotebookMaterialDestination) {
  form.set("notebookId", destination.id);
  form.set("notebookName", destination.name);
  form.set("courseCode", destination.code || "PESSOAL");
  form.set("period", destination.period);
  if (destination.folderId) form.set("folderId", destination.folderId);
}

export function safeMaterialName(name: string) {
  return name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").replace(/\s+/g, " ").trim().slice(0, 240) || "Arquivo sem nome";
}

export function safeOneDriveItemName(name: string) {
  const safe = safeMaterialName(name)
    .replace(/[#%]/g, "_")
    .replace(/^~+/, "_")
    .replace(/[. ]+$/g, "")
    .trim();
  return safe || "Arquivo sem nome";
}

export function materialExtension(name: string) {
  return name.toLowerCase().split(".").pop()?.replace(/[^a-z0-9]/g, "") || "";
}

export function isSupportedNotebookMaterial(name: string, mimeType = "") {
  const extension = materialExtension(name);
  if (!supportedExtensions.has(extension)) return false;
  if (["html", "htm", "xhtml", "svg", "xml", "js", "mjs"].includes(extension)) return false;
  return !/^(?:text\/html|application\/(?:xhtml\+xml|xml|javascript)|image\/svg\+xml)$/i.test(mimeType);
}

export function canonicalNotebookMaterialMime(name: string, claimedMime: string, bytes: Uint8Array) {
  const extension = materialExtension(name);
  const starts = (...values: number[]) => values.every((value, index) => bytes[index] === value);
  const ascii = (start: number, length: number) => String.fromCharCode(...bytes.slice(start, start + length));
  const zip = starts(0x50, 0x4b, 0x03, 0x04) || starts(0x50, 0x4b, 0x05, 0x06) || starts(0x50, 0x4b, 0x07, 0x08);
  const compoundOffice = starts(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1);
  if (extension === "pdf" && ascii(0, 5) === "%PDF-") return "application/pdf";
  if (extension === "ps" && ascii(0, 4) === "%!PS") return "application/postscript";
  if (extension === "png" && starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (["jpg", "jpeg"].includes(extension) && starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (extension === "gif" && ["GIF87a", "GIF89a"].includes(ascii(0, 6))) return "image/gif";
  if (extension === "webp" && ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") return "image/webp";
  if (extension === "wav" && ascii(0, 4) === "RIFF" && ascii(8, 4) === "WAVE") return "audio/wav";
  if (extension === "ogg" && ascii(0, 4) === "OggS") return claimedMime.startsWith("video/") ? "video/ogg" : "audio/ogg";
  if (extension === "mp3" && (ascii(0, 3) === "ID3" || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0))) return "audio/mpeg";
  if (["m4a", "mp4"].includes(extension) && ascii(4, 4) === "ftyp") return extension === "m4a" ? "audio/mp4" : "video/mp4";
  if (extension === "webm" && starts(0x1a, 0x45, 0xdf, 0xa3)) return claimedMime.startsWith("audio/") ? "audio/webm" : "video/webm";
  if (["docx", "pptx", "xlsx"].includes(extension) && zip) return ({ docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })[extension];
  if (["doc", "ppt", "xls"].includes(extension) && compoundOffice) return ({ doc: "application/msword", ppt: "application/vnd.ms-powerpoint", xls: "application/vnd.ms-excel" })[extension];
  if (["txt", "md", "csv"].includes(extension) && !bytes.slice(0, 4096).some((value) => value === 0)) return extension === "csv" ? "text/csv; charset=utf-8" : "text/plain; charset=utf-8";
  return null;
}

export function isInlineNotebookMaterial(mimeType: string) {
  return /^(?:application\/pdf|image\/(?:png|jpeg|gif|webp)|audio\/|video\/|text\/(?:plain|csv))/i.test(mimeType);
}

export function notebookMaterialKind(name: string, mimeType = ""): NotebookMaterialKind {
  const extension = materialExtension(name);
  if (mimeType === "application/pdf" || extension === "pdf") return "pdf";
  if (mimeType.startsWith("image/") || ["png", "jpg", "jpeg", "gif", "webp", "svg"].includes(extension)) return "image";
  if (mimeType.startsWith("audio/") || ["mp3", "m4a", "wav", "ogg"].includes(extension)) return "audio";
  if (mimeType.startsWith("video/") || ["mp4", "webm"].includes(extension)) return "video";
  if (["doc", "docx"].includes(extension)) return "document";
  if (["ppt", "pptx"].includes(extension)) return "slides";
  if (["xls", "xlsx", "csv"].includes(extension)) return "spreadsheet";
  if (mimeType.startsWith("text/") || ["txt", "md"].includes(extension)) return "text";
  return "other";
}
