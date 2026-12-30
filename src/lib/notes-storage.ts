const NOTES_DATABASE = "notes-campus-offline";
const NOTES_DATABASE_VERSION = 1;
const WORKSPACE_STORE = "workspace";
const VERSIONS_STORE = "versions";
const WORKSPACE_KEY = "current";

export type StoredNoteVersion = {
  id: string;
  noteId: string;
  title: string;
  html: string;
  savedAt: string;
};

let notesDatabasePromise: Promise<IDBDatabase> | null = null;

function openNotesDatabase() {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("IndexedDB indisponível."));
  if (!notesDatabasePromise) {
    notesDatabasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(NOTES_DATABASE, NOTES_DATABASE_VERSION);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(WORKSPACE_STORE)) database.createObjectStore(WORKSPACE_STORE);
        if (!database.objectStoreNames.contains(VERSIONS_STORE)) {
          const versions = database.createObjectStore(VERSIONS_STORE, { keyPath: "id" });
          versions.createIndex("noteId", "noteId");
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  return notesDatabasePromise;
}

export async function readNotesWorkspace<T>() {
  const database = await openNotesDatabase();
  return new Promise<T | null>((resolve, reject) => {
    const request = database.transaction(WORKSPACE_STORE, "readonly").objectStore(WORKSPACE_STORE).get(WORKSPACE_KEY);
    request.onsuccess = () => resolve((request.result as T | undefined) ?? null);
    request.onerror = () => reject(request.error);
  });
}

export async function saveNotesWorkspace<T>(workspace: T) {
  const database = await openNotesDatabase();
  return new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(WORKSPACE_STORE, "readwrite");
    transaction.objectStore(WORKSPACE_STORE).put(workspace, WORKSPACE_KEY);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}

export async function saveNoteVersion(version: StoredNoteVersion) {
  const database = await openNotesDatabase();
  return new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(VERSIONS_STORE, "readwrite");
    transaction.objectStore(VERSIONS_STORE).put(version);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}

export async function readNoteVersions(noteId: string) {
  const database = await openNotesDatabase();
  return new Promise<StoredNoteVersion[]>((resolve, reject) => {
    const index = database.transaction(VERSIONS_STORE, "readonly").objectStore(VERSIONS_STORE).index("noteId");
    const request = index.getAll(noteId);
    request.onsuccess = () => resolve((request.result as StoredNoteVersion[]).sort((a, b) => b.savedAt.localeCompare(a.savedAt)).slice(0, 30));
    request.onerror = () => reject(request.error);
  });
}

export async function deleteNoteVersions(noteIds: string[]) {
  if (!noteIds.length) return;
  const database = await openNotesDatabase();
  return new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(VERSIONS_STORE, "readwrite");
    const index = transaction.objectStore(VERSIONS_STORE).index("noteId");

    for (const noteId of noteIds) {
      const request = index.openKeyCursor(IDBKeyRange.only(noteId));
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        transaction.objectStore(VERSIONS_STORE).delete(cursor.primaryKey);
        cursor.continue();
      };
    }

    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}
