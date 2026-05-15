const DB_NAME = "pdf-editor-cache";
const STORE_NAME = "files";
const DB_VERSION = 1;
const MAX_FILES = 5;
const MAX_SIZE = 20 * 1024 * 1024; // 20MB per file

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "name" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function cacheFile(name, data, size) {
  if (data.byteLength > MAX_SIZE) return;
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    store.put({ name, data: new Uint8Array(data), size, date: new Date().toISOString() });
    await new Promise((r, e) => { tx.oncomplete = r; tx.onerror = e; });

    const all = await getAllCached();
    if (all.length > MAX_FILES) {
      const tx2 = db.transaction(STORE_NAME, "readwrite");
      const store2 = tx2.objectStore(STORE_NAME);
      const sorted = all.sort((a, b) => new Date(b.date) - new Date(a.date));
      for (let i = MAX_FILES; i < sorted.length; i++) {
        store2.delete(sorted[i].name);
      }
    }
  } catch {}
}

export async function getCachedFile(name) {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);
    return new Promise((resolve) => {
      const req = store.get(name);
      req.onsuccess = () => resolve(req.result?.data || null);
      req.onerror = () => resolve(null);
    });
  } catch { return null; }
}

export async function getAllCached() {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);
    return new Promise((resolve) => {
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
  } catch { return []; }
}

export async function clearCache() {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).clear();
  } catch {}
}

export async function removeCached(name) {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(name);
  } catch {}
}
