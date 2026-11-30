import type { FormasiSnapshot } from "../types";

const IDB_DB_NAME = "cpns_rpl_tracker_db";
const IDB_STORE_NAME = "snapshots";
const IDB_KEY = "latest_v1";
const LOCAL_STORAGE_KEY = "cpns_rpl_snapshot_v1";

export type StorageBackend = "indexeddb" | "localstorage";

function isValidSnapshot(value: unknown): value is FormasiSnapshot {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<FormasiSnapshot>;
  return (
    candidate.version === 1 &&
    typeof candidate.syncedAt === "string" &&
    Array.isArray(candidate.items) &&
    typeof candidate.persyaratanDict === "object" &&
    candidate.persyaratanDict !== null
  );
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB tidak tersedia"));
      return;
    }
    const request = indexedDB.open(IDB_DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
        db.createObjectStore(IDB_STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Gagal membuka IndexedDB"));
  });
}

async function readIndexedDb(): Promise<FormasiSnapshot | null> {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE_NAME, "readonly");
      const req = tx.objectStore(IDB_STORE_NAME).get(IDB_KEY);
      req.onsuccess = () => resolve(isValidSnapshot(req.result) ? req.result : null);
      req.onerror = () => reject(req.error ?? new Error("Gagal membaca IndexedDB"));
    });
  } finally {
    db.close();
  }
}

async function writeIndexedDb(snapshot: FormasiSnapshot): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE_NAME, "readwrite");
      tx.objectStore(IDB_STORE_NAME).put(snapshot, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Gagal menulis ke IndexedDB"));
    });
  } finally {
    db.close();
  }
}

async function deleteIndexedDb(): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE_NAME, "readwrite");
      tx.objectStore(IDB_STORE_NAME).delete(IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Gagal menghapus IndexedDB"));
    });
  } finally {
    db.close();
  }
}

function readLocalStorage(): FormasiSnapshot | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return isValidSnapshot(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function writeLocalStorage(snapshot: FormasiSnapshot): void {
  window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(snapshot));
}

/** Loads cached snapshot from IndexedDB first, falling back to localStorage. */
export async function loadCachedSnapshot(): Promise<{
  snapshot: FormasiSnapshot;
  backend: StorageBackend;
} | null> {
  try {
    const idbData = await readIndexedDb();
    if (idbData) {
      return { snapshot: idbData, backend: "indexeddb" };
    }
  } catch {
    // Fallback to localStorage below
  }

  const lsData = readLocalStorage();
  if (lsData) {
    return { snapshot: lsData, backend: "localstorage" };
  }

  return null;
}

/** Saves snapshot to IndexedDB (or localStorage fallback) and returns which backend succeeded. */
export async function saveCachedSnapshot(
  snapshot: FormasiSnapshot,
): Promise<StorageBackend> {
  try {
    await writeIndexedDb(snapshot);
    return "indexeddb";
  } catch {
    writeLocalStorage(snapshot);
    return "localstorage";
  }
}

/** Clears cached snapshot from both IndexedDB and localStorage. */
export async function clearCachedSnapshot(): Promise<void> {
  try {
    await deleteIndexedDb();
  } catch {
    // Ignore IndexedDB cleanup errors
  }
  try {
    window.localStorage.removeItem(LOCAL_STORAGE_KEY);
  } catch {
    // Ignore localStorage cleanup errors
  }
}
