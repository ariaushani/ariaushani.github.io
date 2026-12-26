// The war you left, kept in the browser. There is room for one. Saves are too big for localStorage, so they lie in IndexedDB; a line about them lies in localStorage.
const KEY = 'earth-war', VERSION = 1;
const base = () => new Promise((yes, no) => { const r = indexedDB.open('foothold-earth', 1); r.onupgradeneeded = () => r.result.createObjectStore('wars'); r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); });
const ask = async (how, use) => { const db = await base(); try { return await new Promise((yes, no) => { const t = db.transaction('wars', how), r = use(t.objectStore('wars')); t.oncomplete = () => yes(r.result); t.onerror = t.onabort = () => no(t.error); }); } finally { db.close(); } };
// `text` is the saved state, `more` whatever else is needed to go on. True if it is safely kept.
export async function keep(text, more, note) {
    try { await ask('readwrite', s => s.put({ v: VERSION, text, more }, KEY)); localStorage.setItem(KEY, JSON.stringify({ v: VERSION, ...note })); return true; } catch { return false; }
}
// What the title says about it: { nation, day } or null.
export function waiting() { try { const n = JSON.parse(localStorage.getItem(KEY)); return n?.v === VERSION ? n : null; } catch { return null; } }
export async function kept() { try { const w = await ask('readonly', s => s.get(KEY)); return w?.v === VERSION ? w : null; } catch { return null; } }
export function forget() { try { localStorage.removeItem(KEY); } catch { /* nothing was kept */ } ask('readwrite', s => s.delete(KEY)).catch(() => {}); }
