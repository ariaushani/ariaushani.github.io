// Saved games: three slots in IndexedDB, a line about each, and a file to take to another device. A save that comes from outside is checked before it is used: only what the rules know gets in.
import { BUILDS, CHAPTERS, EVENTS, GOODS, LAWS, TECHS, TRADITIONS } from '../data/index.js';
import { VERSION, load, newGame, save, step } from '../sim/game.js';
import { year } from '../sim/core.js';
import { advice, compass } from '../sim/advice.js';

export const SLOTS = [1, 2, 3];
const base = () => new Promise((yes, no) => { const r = indexedDB.open('first-fire', 1); r.onupgradeneeded = () => r.result.createObjectStore('games'); r.onsuccess = () => yes(r.result); r.onerror = r.onblocked = () => no(r.error); });
const ask = async (how, use) => { const db = await base(); try { return await new Promise((yes, no) => { const t = db.transaction('games', how), r = use(t.objectStore('games')); t.oncomplete = () => yes(r?.result); t.onerror = t.onabort = () => no(t.error); }); } finally { db.close(); } };
// What the title says about a game: { name, colour, age, year, people, at }.
export const note = s => ({ name: s.name, colour: s.colour, age: s.age, year: year(s), people: s.towns.reduce((n, T) => n + T.people, 0), at: Date.now() });
// A page that is being closed has no time for the real store, so the last moment goes into the quick one. Whichever is newer counts.
const QUICK = 'first-fire-leaving', left = slot => { try { const w = JSON.parse(localStorage.getItem(QUICK)); return w?.slot === slot && w.text && w.note ? w : null; } catch { return null; } };
export function putQuick(slot, s) { try { localStorage.setItem(QUICK, JSON.stringify({ slot, v: VERSION, note: note(s), text: save(s) })); } catch { forget(slot); } }
const forget = slot => { try { if (left(slot)) localStorage.removeItem(QUICK); } catch { /* a private window */ } };
const find = async slot => { const w = await ask('readonly', g => g.get(slot)), l = left(slot); return l && !(w?.note?.at >= l.note.at) ? l : w; };
// Beside each game lies a spare one from the last time all was well: when it was opened, or when a chapter began. It is only used when the game itself is damaged.
let spared = ''; const spare = (slot, s) => { const now = `${slot}|${s.seed}|${s.age}|${s.story.chapter}`; if (now === spared) return; spared = now; return ask('readwrite', g => g.put({ v: VERSION, text: save(s) }, `spare${slot}`)).catch(() => { spared = ''; }); };
export async function put(slot, s) { try { await ask('readwrite', g => g.put({ v: VERSION, note: note(s), text: save(s) }, slot)); remember(slot); await spare(slot, s); return true; } catch (e) { console.warn('Not saved.', e); return false; } }
export async function slots() { const out = []; for (const n of SLOTS) { try { const w = await find(n); out.push(w?.text ? { slot: n, ...w.note } : null); } catch { return null; } } return out; }
// → { s, spare: true when the spare one had to be used } or { why }
export async function get(slot) { const w = await find(slot); if (!w?.text) return { why: 'There is no game in this place.' }; const r = check(w.text); if (r.s) return r; const real = await ask('readonly', g => g.get(slot)), k = real?.text && real.text !== w.text ? check(real.text) : r; if (k.s) return { s: k.s, spare: true }; const old = await ask('readonly', g => g.get(`spare${slot}`)), o = old?.text ? check(old.text) : r; return o.s ? { s: o.s, spare: true } : r; }
export async function drop(slot) { forget(slot); spared = ''; try { await ask('readwrite', g => { g.delete(`spare${slot}`); return g.delete(slot); }); return true; } catch { return false; } }
// Asks the browser not to clear the games by itself. Most decide without a word; it is asked once in each visit.
let holding = null; export const hold = () => holding ||= Promise.resolve(navigator.storage?.persist?.()).catch(() => false), kept = () => Promise.resolve(navigator.storage?.persisted?.()).catch(() => false);
const remember = slot => { try { localStorage.setItem('first-fire-slot', slot); } catch { /* a private window */ } };
export const lastSlot = () => { try { return +localStorage.getItem('first-fire-slot') || 0; } catch { return 0; } };

export const fileName = (s, end) => `first-fire-${s.name.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'game'}${end}`;
export function download(blob, name) { const a = document.createElement('a'), url = URL.createObjectURL(blob); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000); }
export const toFile = s => download(new Blob([save(s)], { type: 'application/json' }), fileName(s, `-year-${year(s)}.json`));
export async function fromFile(file) { if (!file || file.size > 24e6) return { why: 'This file is too big to be a saved game.' }; try { return check(await file.text()); } catch { return { why: 'This file cannot be read.' }; } }

/* ---------- checking ---------- */

const plain = v => !!v && typeof v === 'object' && !Array.isArray(v), fin = v => typeof v === 'number' && Number.isFinite(v), int = (v, a, b, or = a) => fin(v) ? Math.min(b, Math.max(a, Math.round(v))) : or, str = (v, n, or = '') => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, '').slice(0, n) : or;
// A copy without anything strange in it: no odd keys, no endless texts, not too deep and not too much.
function clean(v, room, deep = 0) {
    if (--room.left < 0 || deep > 14) throw new Error('too much'); if (typeof v === 'string') return str(v, 4000); if (typeof v === 'number') return Number.isFinite(v) ? v : 0; if (typeof v === 'boolean' || v === null) return v; if (Array.isArray(v)) return v.map(x => clean(x, room, deep + 1)); const out = {}; for (const k of Object.keys(v)) if (!['__proto__', 'constructor', 'prototype'].includes(k) && k.length < 80) out[k] = clean(v[k], room, deep + 1); return out;
}
const keep = (o, ok) => Object.fromEntries(Object.entries(plain(o) ? o : {}).filter(([k, v]) => ok(k, v)));
const NO = 'This is not a saved game of First Fire.', HALF = 'This file is damaged, and cannot be opened.';
// → { s } or { why }
export function check(text) {
    let s; try { s = JSON.parse(text); } catch { return { why: NO }; } if (!plain(s) || !fin(s.v) || !Array.isArray(s.towns) || !s.towns.length || !plain(s.tech) || !plain(s.story)) return { why: NO }; if (s.v > VERSION) return { why: 'This game was saved by a newer version. Reload the page, and try again.' };
    try {
        s = clean(s, { left: 9e5 }); const like = newGame({ seed: int(s.seed, 0, 2 ** 31) }); for (const k in like) if (s[k] === undefined || like[k] !== null && (Array.isArray(like[k]) !== Array.isArray(s[k]) || typeof like[k] !== typeof s[k])) s[k] = like[k];
        s.age = int(s.age, 1, 8); s.t = int(s.t, 0, 1e9); s.rng = int(s.rng, -(2 ** 31), 2 ** 31, 1); s.name = str(s.name, 24).trim() || 'Emberfall'; s.colour = /^#[0-9a-f]{6}$/i.test(s.colour) ? s.colour : like.colour; s.pace = fin(s.pace) ? Math.min(2, Math.max(.2, s.pace)) : 1; if (s.hold && !(plain(s.hold) && fin(s.hold.until) && fin(s.hold.season))) s.hold = null;
        s.towns = s.towns.slice(0, 24).filter(plain); s.towns.forEach((T, i) => {
            T.id = i; T.name = str(T.name, 32) || s.name; T.body = str(T.body, 24, 'earth'); if (!plain(T.site)) T.site = like.towns[0].site; T.seed = int(T.seed, 0, 2 ** 31, s.seed); T.people = int(T.people, 1, 5000, 6); T.spirits = int(T.spirits, 0, 100, 50); T.goods = Object.fromEntries(Object.keys(GOODS).map(g => [g, fin(T.goods?.[g]) ? Math.min(1e9, Math.max(0, T.goods[g])) : 0])); T.edge = keep(T.edge, (k, v) => fin(v)); T.grown = fin(T.grown) ? T.grown : 0;
            T.places = (Array.isArray(T.places) ? T.places : []).filter(p => plain(p) && BUILDS[p.kind] && fin(p.x) && fin(p.z) && p.x >= 0 && p.z >= 0 && p.x < 72 && p.z < 72).slice(0, 2000); const seen = new Set(); for (const p of T.places) { p.id = int(p.id, 1, 1e9); while (seen.has(p.id)) p.id++; seen.add(p.id); p.work = int(p.work, 0, 500); p.want = fin(p.want) ? int(p.want, 0, 500) : null; p.built = fin(p.built) ? Math.min(1, Math.max(0, p.built)) : 1; p.fed = fin(p.fed) ? Math.min(1, Math.max(0, p.fed)) : 1; p.paid = keep(p.paid, (g, n) => GOODS[g] && fin(n)); if (p.next && !(plain(p.next) && BUILDS[p.next.kind] && fin(p.next.done))) delete p.next; if (p.was && !BUILDS[p.was]) delete p.was; } T.nextId = Math.max(int(T.nextId, 1, 1e9), ...[...seen].map(n => n + 1));
        }); if (!s.towns[0]?.places.some(p => BUILDS[p.kind].line === 'hearth')) return { why: HALF };
        const X = s.tech, known = id => !!TECHS[id]; X.done = keep(X.done, known); X.got = keep(X.got, (k, v) => known(k) && fin(v)); X.insight = keep(X.insight, known); X.queue = (Array.isArray(X.queue) ? X.queue : []).filter(known); X.now = known(X.now) ? X.now : null; X.spare = fin(X.spare) ? X.spare : 0; if (X.short && !GOODS[X.short]) X.short = null;
        const S = s.story; for (const k in like.story) if (S[k] === undefined) S[k] = like.story[k]; S.chapter = int(S.chapter, 0, CHAPTERS[s.age].length); S.goals = keep(S.goals, (k, v) => fin(v)); S.seen = keep(S.seen, (k, v) => fin(v)); S.later = (Array.isArray(S.later) ? S.later : []).filter(l => plain(l) && EVENTS[l.id] && fin(l.at)); S.line = (Array.isArray(S.line) ? S.line : []).filter(l => plain(l) && EVENTS[l.id]); if (!plain(S.event) || !EVENTS[S.event.id]) S.event = null; if (!plain(S.aside) || !EVENTS[S.aside.id]?.small || !fin(S.aside.t)) S.aside = null; S.next = fin(S.next) ? S.next : s.t + 60; S.closed = fin(S.closed) ? int(S.closed, 1, 8) : null;
        s.laws = keep(s.laws, (k, v) => LAWS[v]); s.traditions = s.traditions.filter(id => TRADITIONS.some(t => t.id === id)); const moves = e => plain(e) && typeof e.key === 'string' && fin(e.by) && typeof e.why === 'string'; s.effects = s.effects.filter(e => moves(e) && fin(e.until)); s.lasting = s.lasting.filter(moves); s.lean = keep(s.lean, (k, v) => fin(v)); s.tally = keep(s.tally, (k, v) => fin(v));
        s.flows = s.flows.filter(f => plain(f) && plain(f.goods) && Object.keys(f.goods).every(g => GOODS[g] && fin(f.goods[g]))); s.book = s.book.filter(b => plain(b) && typeof b.text === 'string').slice(-400);
        // Try it out on a copy: a second or two of the game, and the questions the page will ask.
        const text2 = JSON.stringify(s), trial = load(text2); for (let i = 0; i < 6; i++) step(trial); compass(trial); advice(trial); return { s: load(text2) };
    } catch (e) { console.warn('A saved game was refused.', e); return { why: HALF }; }
}
