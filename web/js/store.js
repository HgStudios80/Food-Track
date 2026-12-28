// Archivio chiave/valore su IndexedDB. Ci finiscono solo dati già cifrati e contatori.
let dbp;
const db = () => dbp ||= new Promise((ok, no) => {
  const r = indexedDB.open("food-tracking", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("kv");
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
const run = async (mode, fn) => { const t = (await db()).transaction("kv", mode), q = fn(t.objectStore("kv")); return new Promise((ok, no) => { t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); };
export const get = k => run("readonly", s => s.get(k));
/** Scrive tutte le chiavi insieme, o nessuna. */
export const put = o => run("readwrite", s => { for (const k in o) s.put(o[k], k); });
export const clear = () => run("readwrite", s => { s.clear(); });
