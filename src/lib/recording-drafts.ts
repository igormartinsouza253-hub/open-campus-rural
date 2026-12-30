"use client";

export type RecordingDraftMetadata = {
  noteId: string; courseCode: string; courseName: string; period: string; lessonLabel: string;
  title: string; fileName: string; mimeType: string;
  notebook?: { id: string; name: string; code: string; period: string; folderId?: string | null };
};
export type RecordingDraft = RecordingDraftMetadata & {
  id: string; sizeBytes: number; durationSeconds: number; chunkCount: number;
  status: "recording" | "ready" | "uploading" | "failed"; createdAt: string; updatedAt: string;
};

const DB_NAME = "campus-rural-recording-drafts";
const DB_VERSION = 1;
const META = "drafts";
const CHUNKS = "chunks";

function openDb() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(META)) db.createObjectStore(META, { keyPath: "id" }).createIndex("noteId", "noteId");
      if (!db.objectStoreNames.contains(CHUNKS)) db.createObjectStore(CHUNKS, { keyPath: ["draftId", "index"] }).createIndex("draftId", "draftId");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Não foi possível abrir o armazenamento local"));
  });
}

function complete(transaction: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve(); transaction.onerror = () => reject(transaction.error); transaction.onabort = () => reject(transaction.error);
  });
}

export async function createRecordingDraft(metadata: RecordingDraftMetadata) {
  const now = new Date().toISOString();
  const draft: RecordingDraft = { ...metadata, id: crypto.randomUUID(), sizeBytes: 0, durationSeconds: 0, chunkCount: 0, status: "recording", createdAt: now, updatedAt: now };
  const db = await openDb(); const transaction = db.transaction(META, "readwrite"); transaction.objectStore(META).put(draft); await complete(transaction); db.close();
  return draft;
}

export async function appendRecordingChunk(id: string, index: number, blob: Blob) {
  const db = await openDb(); const transaction = db.transaction([META, CHUNKS], "readwrite"); const metaStore = transaction.objectStore(META); const draft = await new Promise<RecordingDraft>((resolve, reject) => { const request = metaStore.get(id); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
  if (!draft) { transaction.abort(); db.close(); throw new Error("Rascunho de gravação não encontrado"); }
  transaction.objectStore(CHUNKS).put({ draftId: id, index, blob });
  metaStore.put({ ...draft, sizeBytes: draft.sizeBytes + blob.size, chunkCount: Math.max(draft.chunkCount, index + 1), updatedAt: new Date().toISOString() });
  await complete(transaction); db.close();
}

export async function updateRecordingDraft(id: string, patch: Partial<Pick<RecordingDraft, "status" | "durationSeconds">>) {
  const db = await openDb(); const transaction = db.transaction(META, "readwrite"); const store = transaction.objectStore(META); const draft = await new Promise<RecordingDraft | undefined>((resolve, reject) => { const request = store.get(id); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
  if (draft) store.put({ ...draft, ...patch, updatedAt: new Date().toISOString() });
  await complete(transaction); db.close();
}

export async function getRecordingDraft(id: string) {
  const db = await openDb(); const transaction = db.transaction(META, "readonly"); const request = transaction.objectStore(META).get(id); const draft = await new Promise<RecordingDraft | undefined>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); }); await complete(transaction); db.close(); return draft;
}

export async function latestRecordingDraft(noteId: string) {
  const db = await openDb(); const transaction = db.transaction(META, "readonly"); const request = transaction.objectStore(META).index("noteId").getAll(noteId); const drafts = await new Promise<RecordingDraft[]>((resolve, reject) => { request.onsuccess = () => resolve(request.result || []); request.onerror = () => reject(request.error); }); await complete(transaction); db.close(); return drafts.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
}

export async function recordingDraftBlob(id: string, mimeType: string) {
  const db = await openDb(); const transaction = db.transaction(CHUNKS, "readonly"); const request = transaction.objectStore(CHUNKS).index("draftId").getAll(id); const rows = await new Promise<Array<{ index: number; blob: Blob }>>((resolve, reject) => { request.onsuccess = () => resolve(request.result || []); request.onerror = () => reject(request.error); }); await complete(transaction); db.close(); rows.sort((a, b) => a.index - b.index); return new Blob(rows.map((row) => row.blob), { type: mimeType });
}

export async function deleteRecordingDraft(id: string) {
  const db = await openDb(); const transaction = db.transaction([META, CHUNKS], "readwrite"); transaction.objectStore(META).delete(id); const index = transaction.objectStore(CHUNKS).index("draftId"); const request = index.openKeyCursor(IDBKeyRange.only(id)); request.onsuccess = () => { const cursor = request.result; if (cursor) { transaction.objectStore(CHUNKS).delete(cursor.primaryKey); cursor.continue(); } }; await complete(transaction); db.close();
}
