// Archivio locale su IndexedDB: eventi + PDF originali dei biglietti.
const DB_NAME = 'lucca-planner';
let dbp;

function open() {
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        db.createObjectStore('events', { keyPath: 'id' });
        db.createObjectStore('pdfs');
        db.createObjectStore('settings');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbp;
}

async function tx(store, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const r = fn(t.objectStore(store));
    t.oncomplete = () => resolve(r && 'result' in r ? r.result : undefined);
    t.onerror = () => reject(t.error);
  });
}

export const db = {
  allEvents: () => tx('events', 'readonly', (s) => s.getAll()),
  getEvent: (id) => tx('events', 'readonly', (s) => s.get(id)),
  putEvent: (ev) => tx('events', 'readwrite', (s) => s.put(ev)),
  deleteEvent: (id) => tx('events', 'readwrite', (s) => s.delete(id)),
  getPdf: (id) => tx('pdfs', 'readonly', (s) => s.get(id)),
  putPdf: (id, blob) => tx('pdfs', 'readwrite', (s) => s.put(blob, id)),
  deletePdf: (id) => tx('pdfs', 'readwrite', (s) => s.delete(id)),
  getSetting: (k) => tx('settings', 'readonly', (s) => s.get(k)),
  setSetting: (k, v) => tx('settings', 'readwrite', (s) => s.put(v, k)),
};

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
