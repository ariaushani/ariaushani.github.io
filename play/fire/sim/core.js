// The heart of the rules: time, commands, and everything that makes a number bigger or smaller. No page, no picture, no clock of its own.
//
// The state is plain data and can be saved as it is. One step is one second of the game.
//   act(s, { do: 'build', … })  → { ok, why }      why: [{ text, show, wait }]: what is missing, where to go for it, how many seconds until it is there by itself
//   can(s, { do: 'build', … })  → the same, without doing it
//   step(s)                     one second passes
//   sum(s, key), list(s, key)   what helps and hinders `key`, as one number (.2 is +20%) or as a list [{ by, why }]
//   news(s, { … })              something to tell the player, the picture and the sound; `take(s)` empties the list
import { homeland } from '../data/homelands.js';
export const SEASON = 60, YEAR = 240, SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
// Between two ages many years go by: how many, on the way into each age. The clock of the rules knows nothing of them.
const GAPS = [0, 0, 200, 400, 300, 60, 40, 12, 25];
export const yearAt = (s, t) => { let y = Math.floor(t / YEAR) + 1; for (const a in s.story?.turned || {}) if (a > 1 && s.story.turned[a] <= t) y += GAPS[a] || 0; return y; };
export const season = s => s.hold ? s.hold.season : Math.floor(s.t / SEASON) % 4, year = s => yearAt(s, s.t), winter = s => season(s) === 3;

// What the season is called where this people lives, and how a sentence speaks of it.
export const seasonName = (s, q = season(s)) => s.age < 3 && homeland(s)?.year?.[q] || SEASONS[q], atSeason = (s, q) => s.age < 3 && homeland(s)?.when?.[q] || `in ${SEASONS[q].toLowerCase()}`;

export const commands = {};         // name: { can(s, c) → why[], act(s, c) }
export const command = (name, def) => { commands[name] = def; };
const systems = [];                 // what happens every second, in order
export const everySecond = (order, fn) => { systems.push([order, fn]); systems.sort((a, b) => a[0] - b[0]); };

export function can(s, c) { const d = commands[c.do]; if (!d) return { ok: false, why: [{ text: 'That is not possible.' }] }; const why = (d.can?.(s, c) || []).filter(Boolean); return { ok: !why.length, why }; }
export function act(s, c) { const r = can(s, c); if (r.ok) { r.got = commands[c.do].act(s, c); touch(s); } return r; }
// One second. With `oops`, a part that throws is told to it and the others still get their second.
export function step(s, oops) { s.t++; if (s.t % SEASON === 0) touch(s); if (s.hold && s.hold.until <= s.t) { s.hold = null; touch(s); } if (s.effects.length && s.effects.some(e => e.until <= s.t)) { s.effects = s.effects.filter(e => e.until > s.t); touch(s); } for (const [, fn] of systems) if (!oops) fn(s); else try { fn(s); } catch (e) { oops(e); } }

export const touch = s => { s.rev = (s.rev || 0) + 1; };
// Work something out once and keep it until the state is touched.
export function kept(fn) { const seen = new WeakMap(); return (s, ...rest) => { let m = seen.get(s); if (!m || m.rev !== s.rev) seen.set(s, m = { rev: s.rev, by: new Map() }); const key = rest.length ? rest.map(r => typeof r === 'object' && r ? r.id : r).join('|') : ''; if (!m.by.has(key)) m.by.set(key, fn(s, ...rest)); return m.by.get(key); }; }

// What moves numbers. Every source gives a list of { key, by, why }; see SPEC.md for the keys.
const sources = []; export const source = fn => sources.push(fn);
source(s => s.effects);
const all = kept(s => { const m = new Map(); for (const f of sources) for (const e of f(s)) { if (!m.has(e.key)) m.set(e.key, []); m.get(e.key).push(e); } return m; }), NONE = [];
export const list = (s, key) => all(s).get(key) || NONE;
export const sum = (s, ...keys) => { let n = 0; for (const k of keys) for (const e of list(s, k)) n += e.by; return n; };
export const lasting = (s, key, by, seconds, why) => { s.effects.push({ key, by, until: s.t + seconds, why }); touch(s); };

export const news = (s, what) => { s.news.push({ t: s.t, ...what }); if (s.news.length > 200) s.news.splice(0, 100); };
export const take = s => s.news.splice(0);
// The people's own history book.
export const remember = (s, text, icon = 'star') => { s.book.push({ t: s.t, age: s.age, text, icon }); if (s.book.length > 400) s.book.splice(1, 1); };

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lower = s => s && !/^[A-Z][A-Z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s || '', upper = s => s ? s[0].toUpperCase() + s.slice(1) : '';
export const listed = (a, last = 'and') => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} ${last} ${a.at(-1)}`, plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
// How long something still takes, in words a person would use. Seconds of the game, at normal speed.
export const span = n => { n = Math.max(1, Math.round(n)); return n < 50 ? `${Math.max(5, Math.round(n / 5) * 5)} s` : n < 100 ? '1 min' : n < 5400 ? `${Math.round(n / 60)} min` : `${Math.round(n / 360) / 10} h`; };
// What comes in from outside the town (routes, provinces, other worlds). Each part of the rules keeps its own list: { goods: { food: 3 }, ideas, why, show }, a season.
// Told again and again; only a list that differs from the last one makes anything be worked out anew.
export const setFlows = (s, src, list) => { const now = list.map(f => ({ src, goods: {}, ...f })), old = s.flows.filter(f => f.src === src); if (JSON.stringify(old) === JSON.stringify(now)) return; s.flows = s.flows.filter(f => f.src !== src).concat(now); touch(s); };
