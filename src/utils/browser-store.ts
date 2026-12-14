/**
 * browser-store.ts: an on-device key/value store (IndexedDB) for data too big for a cookie,
 * such as form drafts and cached lists. It never leaves the browser and is never sent to the server.
 *
 * All calls are async and fail softly (private mode, storage full): reads give null, writes are skipped.
 */

const DB = "medicules-store";
const STORE = "kv";
let dbp: Promise<IDBDatabase> | null = null;

function db(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("IndexedDB unavailable"));
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        dbp = null;
        reject(req.error);
      };
    });
  }
  return dbp;
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return db().then(
    (d) =>
      new Promise<T>((resolve, reject) => {
        const req = fn(d.transaction(STORE, mode).objectStore(STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      }),
  );
}

export async function storeGet<T = unknown>(key: string): Promise<T | null> {
  try {
    const v = await run<T | undefined>("readonly", (s) => s.get(key));
    return v === undefined ? null : v;
  } catch {
    return null;
  }
}

export async function storeSet(key: string, value: unknown): Promise<void> {
  try {
    await run("readwrite", (s) => s.put(value, key));
  } catch {
    /* storage unavailable: skip */
  }
}

export async function storeRemove(key: string): Promise<void> {
  try {
    await run("readwrite", (s) => s.delete(key));
  } catch {
    /* ignore */
  }
}

/** Remove every key that starts with prefix (e.g. on sign-out). */
export async function storeRemovePrefix(prefix: string): Promise<void> {
  try {
    const keys = await run<IDBValidKey[]>("readonly", (s) => s.getAllKeys());
    await Promise.all(keys.filter((k) => String(k).startsWith(prefix)).map((k) => storeRemove(String(k))));
  } catch {
    /* ignore */
  }
}
