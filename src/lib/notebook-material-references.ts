const MATERIAL_URL = /\/api\/notebook-materials\/([0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\/content/gi;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type UnknownRecord = Record<string, unknown>;
export type NotebookMaterialReference = { materialId: string; noteId: string; kind: "embedded" | "linked" };

function record(value: unknown): UnknownRecord | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as UnknownRecord : null;
}

function array(value: unknown) {
  return Array.isArray(value) ? value : [];
}

export function inspectNotebookMaterialReferences(workspace: unknown) {
  const root = record(workspace);
  const references: NotebookMaterialReference[] = [];
  const notebookIds = new Set<string>();
  for (const notebookValue of array(root?.notebooks)) {
    const notebook = record(notebookValue);
    if (!notebook) continue;
    if (typeof notebook.id === "string") notebookIds.add(notebook.id);
    for (const moduleValue of array(notebook.modules)) {
      const notebookModule = record(moduleValue);
      for (const noteValue of array(notebookModule?.notes)) {
        const note = record(noteValue);
        if (!note || typeof note.id !== "string") continue;
        const html = typeof note.html === "string" ? note.html : "";
        for (const match of html.matchAll(MATERIAL_URL)) references.push({ materialId: match[1].toLowerCase(), noteId: note.id, kind: "embedded" });
        const links = record(note.academicLinks);
        for (const materialId of array(links?.materialIds)) if (typeof materialId === "string" && UUID.test(materialId)) references.push({ materialId: materialId.toLowerCase(), noteId: note.id, kind: "linked" });
      }
    }
  }
  for (const trashValue of array(root?.trash)) {
    const trash = record(trashValue);
    const trashedNotebook = record(trash?.notebook);
    const id = typeof trashedNotebook?.id === "string" ? trashedNotebook.id : typeof trash?.notebookId === "string" ? trash.notebookId : null;
    if (id) notebookIds.add(id);
  }
  const unique = [...new Map(references.map((item) => [`${item.materialId}:${item.noteId}:${item.kind}`, item])).values()];
  return { references: unique, notebookIds: [...notebookIds] };
}
