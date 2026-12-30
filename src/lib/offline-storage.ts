import type { AcademicSnapshot } from "@/lib/academic-types";

const DATABASE_NAME = "campus-rural-offline";
const DATABASE_VERSION = 1;
const STORE_NAME = "state";
const ACCESS_KEY = "device-access";
const ACADEMIC_KEY = "academic-snapshot";
export const OFFLINE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const EXTRA_DATABASES = ["notes-campus-offline", "campus-rural-recording-drafts"];
const NOTES_LOCAL_STORAGE_PREFIXES = ["notes-", "campus-rural-notes", "notebook-"];

export type OfflineAcademicState = {
  snapshot: AcademicSnapshot | null;
  hasSnapshot: boolean;
  sourceStatus: string;
  syncedAt: string | null;
  cachedAt: string;
  userId?: string | null;
};

type OfflineAccess = { verifiedAt: string; userId?: string | null };

let databasePromise: Promise<IDBDatabase> | null = null;

function openDatabase() {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("IndexedDB indisponível."));
  if (!databasePromise) {
    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE_NAME)) request.result.createObjectStore(STORE_NAME);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  return databasePromise;
}

async function readValue<T>(key: string): Promise<T | null> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = database.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(key);
    request.onsuccess = () => resolve((request.result as T | undefined) ?? null);
    request.onerror = () => reject(request.error);
  });
}

async function writeValue<T>(key: string, value: T) {
  const database = await openDatabase();
  return new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).put(value, key);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}

function isFresh(iso: string | undefined, now = Date.now()): boolean {
  if (!iso) return false;
  const time = Date.parse(iso);
  return Number.isFinite(time) && now - time <= OFFLINE_TTL_MS;
}

function userMatches(stored: string | null | undefined, expected?: string | null): boolean {
  if (!expected) return true;
  return stored === expected;
}

export async function markOfflineAccess(userId?: string | null) {
  await writeValue<OfflineAccess>(ACCESS_KEY, { verifiedAt: new Date().toISOString(), userId: userId ?? null });
}

export async function hasOfflineAccess(userId?: string | null) {
  const access = await readValue<OfflineAccess>(ACCESS_KEY).catch(() => null);
  if (!access) return false;
  return isFresh(access.verifiedAt) && userMatches(access.userId, userId);
}

export async function saveOfflineAcademicState(state: Omit<OfflineAcademicState, "cachedAt">) {
  await writeValue<OfflineAcademicState>(ACADEMIC_KEY, { ...state, cachedAt: new Date().toISOString() });
}

export async function readOfflineAcademicState(userId?: string | null) {
  const state = await readValue<OfflineAcademicState>(ACADEMIC_KEY).catch(() => null);
  if (!state) return null;
  if (!isFresh(state.cachedAt) || !userMatches(state.userId, userId)) return null;
  return state;
}

function deleteDatabase(name: string) {
  return new Promise<void>((resolve) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () => resolve();
    request.onblocked = () => resolve();
  });
}

export async function clearOfflineData() {
  if (databasePromise) {
    const database = await databasePromise.catch(() => null);
    database?.close();
    databasePromise = null;
  }
  if (typeof indexedDB !== "undefined") {
    await Promise.all([DATABASE_NAME, ...EXTRA_DATABASES].map(deleteDatabase));
  }
  if (typeof localStorage !== "undefined") {
    const keys: string[] = [];
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key && NOTES_LOCAL_STORAGE_PREFIXES.some((prefix) => key.startsWith(prefix))) keys.push(key);
    }
    keys.forEach((key) => localStorage.removeItem(key));
  }
  if (typeof caches !== "undefined") {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith("campus-rural-")).map((key) => caches.delete(key)));
  }
  if (typeof navigator !== "undefined") {
    navigator.serviceWorker?.controller?.postMessage({ type: "CLEAR_OFFLINE_DATA" });
  }
}
