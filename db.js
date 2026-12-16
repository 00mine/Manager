/* Archivio locale su IndexedDB: tutti i dati restano nella memoria del telefono. */
const DB_NAME = "promanager", DB_VER = 1;
const STORES = ["companies", "tasks", "deadlines", "documents", "personal", "news", "reviews", "meta"];
let _db = null;

function openDB() {
  if (_db) return Promise.resolve(_db);
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = () => {
      const d = req.result;
      for (const s of STORES) {
        if (d.objectStoreNames.contains(s)) continue;
        if (s === "reviews" || s === "meta") d.createObjectStore(s, { keyPath: "key" });
        else {
          const st = d.createObjectStore(s, { keyPath: "id", autoIncrement: true });
          if (s === "news") st.createIndex("uid", "uid", { unique: true });
        }
      }
    };
    req.onsuccess = () => { _db = req.result; resolve(_db); };
    req.onerror = () => reject(req.error);
  });
}
function tx(store, mode, fn) {
  return openDB().then(d => new Promise((resolve, reject) => {
    const t = d.transaction(store, mode);
    let out;
    Promise.resolve(fn(t.objectStore(store))).then(v => { out = v; });
    t.oncomplete = () => resolve(out);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error("transazione annullata"));
  }));
}
const req2p = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const DB = {
  all: s => tx(s, "readonly", st => req2p(st.getAll())),
  get: (s, k) => tx(s, "readonly", st => req2p(st.get(k))),
  put: (s, v) => tx(s, "readwrite", st => req2p(st.put(v))),
  del: (s, k) => tx(s, "readwrite", st => req2p(st.delete(k))),
  clear: s => tx(s, "readwrite", st => req2p(st.clear())),
  // inserisce solo se l'uid non esiste (dedupe); restituisce true se nuovo
  addNews: item => openDB().then(d => new Promise((resolve, reject) => {
    const t = d.transaction("news", "readwrite"); const st = t.objectStore("news");
    const r = st.add(item);
    r.onsuccess = () => resolve(true);
    r.onerror = e => { e.preventDefault(); resolve(false); };
    t.onerror = () => reject(t.error);
  })),
  getMeta: async k => { const r = await DB.get("meta", k); return r ? r.value : undefined; },
  setMeta: (k, v) => DB.put("meta", { key: k, value: v }),
};
