// The six who sat at the first fire have names, and get known for something as the game goes on; after the years between two ages the families of the six carry on. Whoever comes or is lost is told by name. No list to look after.
//   s.folk   [{ name, sex, since, what, role, of: whose family, gone, how, past }]: the six (since 0, or `of` one of them), and a few others that an answer has made known
import { KNOWN, NAMES, OTHERS } from '../data/names.js';
import { YEAR, everySecond, lasting, lower, remember } from './core.js';
import { acts, turning } from './story.js';
import { questions } from './ask.js';
import { tellers } from './town.js';
import { hash } from './rng.js';

const sexOf = r => r < .5 ? 'f' : 'm';
// A name that nobody here has yet. Chance that belongs to the game and the moment, so that it takes nothing from the dice of the rules.
function newName(s, sex, salt = 0) { const all = NAMES[sex], used = new Set([...s.folk.flatMap(f => [f.name, f.of]), ...s.named || [], ...(s.world?.scouts || []).map(x => x.name)]), at = Math.floor(hash(s.seed, s.t + salt * 31, sex === 'f' ? 1 : 2) * all.length); let name = all[at]; for (let i = 0; i < all.length; i++) if (!used.has(all[(at + i) % all.length])) { name = all[(at + i) % all.length]; break; } s.named = [...(s.named || []), name].slice(-16); return name; }
export function six(s) { s.folk = []; for (let i = 0; i < 6; i++) { const sex = i % 2 ? 'm' : 'f'; s.folk.push({ name: newName(s, sex, i), sex, since: 0 }); } return s.folk; }
// Those of today: who sat there first, or who comes from them.
export const first = s => (s.folk || []).filter(f => !f.past && (f.of || !f.since));
const line = f => f.of ? `far ${f.sex === 'f' ? 'granddaughter' : 'grandson'} of ${f.of}` : '';
export const about = f => { const all = [f.what, line(f)].filter(Boolean); return all.length ? all : ['who was there from the first night']; };
function heirs(s) { const old = first(s); for (const f of s.folk) f.past = true; old.forEach((f, i) => { const sex = (i + s.seed) % 2 ? 'm' : 'f'; s.folk.push({ name: newName(s, sex, i), sex, since: s.t, of: f.name }); }); }
turning.push((s, from) => { if (from === 1 && s.folk) heirs(s); });

everySecond(53, s => {
    if (s.t % 5 || s.age > 2 || !s.folk) return; const free = first(s).filter(f => !f.what && !f.gone); if (!free.length) return; const have = new Set(first(s).map(f => f.role)), K = KNOWN[s.age].find(k => !have.has(k.role) && k.is(s)); if (!K) return;
    const f = free[Math.floor(hash(s.seed, KNOWN[s.age].indexOf(K), 5) * free.length)]; f.role = K.role; f.what = typeof K.what === 'function' ? K.what(s) : K.what;
});
// { call: 'known', role, what, sex }: somebody whom a story has made known.
acts.known = { do(s, e) { if (!s.folk || s.folk.some(f => f.role === e.role)) return; const sex = e.sex || sexOf(hash(s.seed, s.t, 3)); s.folk.push({ name: newName(s, sex, 9), sex, since: s.t || 1, what: e.what, role: e.role }); } };
// q.name('hunter', 'The hunter'): the name, or the old words where there is none.
questions.name = (s, role, old = '') => s.folk?.find(f => f.role === role && !f.gone)?.name || old;

/* ---------- who comes, and who is lost ---------- */

// In a text, {stranger} is the name of somebody known, and {f}, {m} or {a} somebody new.
tellers.come = (s, T, n, why) => why?.includes('{') && s.folk ? why.replace(/\{(\w+)\}/g, (_, k) => questions.name(s, k) || newName(s, k === 'f' || k === 'm' ? k : sexOf(hash(s.seed, s.t, k.length)), k.charCodeAt(0))) : why?.replace(/\{\w+\}/g, 'Somebody');
const list = (a, more) => { const all = more ? [...a, `${more} other${more > 1 ? 's' : ''}`] : a; return all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')}${all.at(-2).includes(',') ? ',' : ''} and ${all.at(-1)}`; };
tellers.go = (s, T, n, why) => {
    if (T.id || s.age > 2 || !s.folk || !why || /^Settlers/.test(why)) return why; const here = first(s).filter(f => !f.gone), base = why.replace(/[.!?]+$/, ''), who = []; let missed = null;
    for (let i = 0; i < Math.min(n, 2); i++) {
        if (!missed && here.length > 2 && hash(s.seed, s.t, i + 11) < .3) { const f = here[Math.floor(hash(s.seed, s.t, i + 21) * here.length)]; f.gone = s.t; f.how = lower(base); missed = f; who.unshift(`${f.name}, ${f.what || line(f) || 'one of the first six'}`); continue; }
        const [what, sex] = OTHERS[s.age][Math.floor(hash(s.seed, s.t, i + 31) * 6)]; who.push(`${what} called ${newName(s, sex, i + 41)}`);
    }
    const name = missed?.name || s.named.at(-1); s.effects = s.effects.filter(e => !e.why?.startsWith('We miss ')); lasting(s, 'spirits', missed ? -4 : -2, missed ? YEAR : YEAR / 2, `We miss ${name}`); if (missed) remember(s, `We miss ${missed.name}, ${missed.what || line(missed) || 'one of the first six'}.`, 'sad'); return `${base}: ${list(who, n - who.length)}.`;
};

/* ---------- saved games ---------- */

// An older game gets its six quietly, with what they would be known for by now.
export function known(s) {
    const text = (v, n) => typeof v === 'string' ? v.slice(0, n) : undefined, F = Array.isArray(s.folk) ? s.folk.filter(f => typeof f?.name === 'string' && f.name).slice(0, 40).map(f => ({ name: text(f.name, 24), sex: f.sex === 'm' ? 'm' : 'f', since: +f.since || 0, what: text(f.what, 80), role: text(f.role, 24), of: text(f.of, 24), gone: +f.gone || undefined, how: text(f.how, 120), past: f.past === true || undefined })) : []; s.named = (Array.isArray(s.named) ? s.named : []).filter(n => typeof n === 'string').slice(-16);
    if (F.some(f => !f.since || f.of)) s.folk = F; else six(s); if (s.age > 1 && !s.folk.some(f => f.of)) heirs(s);
}
