export const browserLocks = () => globalThis.navigator?.locks;
export const boundedKeys = (first,last) => IDBKeyRange.bound(first,last);

export function openDatabase(name, version, setup, blockedMessage) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, version);
    let blocked = false;
    request.onupgradeneeded = () => {
      const db = request.result;
      setup(db);
    };
    request.onsuccess = () => {
      const db = request.result;
      if (blocked) return db.close();
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => {
      blocked = true;
      reject(new Error(blockedMessage));
    };
  });
}

export function read(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function transaction(db, stores, access, work, abortMessage) {
  const tx = db.transaction(stores, access);
  const done = new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error || new Error(abortMessage));
  });
  const tables = {};
  for (const key of stores) tables[key] = tx.objectStore(key);
  let result;
  try {
    // Only await requests belonging to this transaction inside work().
    result = await work(tables);
  } catch (error) {
    try { tx.abort(); } catch {}
    await done.catch(() => {});
    throw error;
  }
  await done;
  return result;
}
