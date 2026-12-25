// ROM, saves and states all live in IndexedDB. Nothing leaves the browser.
let conn;
const open = () => (conn ??= new Promise((ok, no) => {
  const r = indexedDB.open('exit97', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
}));
async function run(mode, fn) {
  const tx = (await open()).transaction('kv', mode);
  const req = fn(tx.objectStore('kv'));
  return new Promise((ok, no) => {
    tx.oncomplete = () => ok(req.result);
    tx.onerror = tx.onabort = () => no(tx.error);
  });
}
export const get = (k) => run('readonly', (s) => s.get(k));
export const set = (k, v) => run('readwrite', (s) => s.put(v, k));
export const keys = () => run('readonly', (s) => s.getAllKeys());
export const del = (k) => run('readwrite', (s) => s.delete(k));
