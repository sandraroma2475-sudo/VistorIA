"use client";

// IndexedDB-backed photo cache — stores dataUrls that are stripped from
// localStorage to avoid quota errors. Much larger capacity (~hundreds of MB).

const DB_NAME = "vistoria-photos";
const STORE = "photos";

function openDb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}

export async function storePhotos(
  photos: Array<{ id: string; dataUrl?: string }>
): Promise<void> {
  const toSave = photos.filter((p) => p.dataUrl);
  if (!toSave.length) return;
  const db = await openDb();
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE, "readwrite");
    const store = tx.objectStore(STORE);
    toSave.forEach((p) => store.put(p.dataUrl!, p.id));
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}

export async function loadPhoto(id: string): Promise<string | null> {
  const db = await openDb();
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).get(id);
    req.onsuccess = () => res((req.result as string) ?? null);
    req.onerror = () => rej(req.error);
  });
}
