import type { Match } from "../engine/types";

const DB_NAME = "tt-scorer";
const DB_VERSION = 1;
const STORE = "matches";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB open failed"));
  });
}

function putMatch(db: IDBDatabase, match: Match): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(match);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Save failed"));
    tx.onabort = () => reject(tx.error ?? new Error("Save aborted"));
  });
}

function removeMatch(db: IDBDatabase, id: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Delete failed"));
  });
}

export async function listMatches(): Promise<Match[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => {
      const matches = (req.result as Match[]).sort((a, b) => b.createdAt - a.createdAt);
      resolve(matches);
    };
    req.onerror = () => reject(req.error ?? new Error("Load failed"));
  });
}

export async function getMatch(id: string): Promise<Match | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).get(id);
    req.onsuccess = () => resolve(req.result as Match | undefined);
    req.onerror = () => reject(req.error ?? new Error("Load failed"));
  });
}

export async function saveMatch(match: Match): Promise<void> {
  const db = await openDb();
  return putMatch(db, match);
}

export async function deleteMatch(id: string): Promise<void> {
  const db = await openDb();
  return removeMatch(db, id);
}

export async function deleteAllMatches(): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Delete all failed"));
  });
}
