// What a people agrees on round the spring fire: once a year one of three ways, for good. Ways of one kin, and certain pairs, strengthen each other (data/ways.js).
import { AGES } from '../data/index.js';
import { KINS, PAIRS, WAYS } from '../data/ways.js';
import { YEAR, everySecond, kept, news, remember, source, touch } from './core.js';
import { acts, happen, inTrial } from './story.js';
import { ask } from './ask.js';
import { roll, weighted } from './rng.js';

const lit = s => !!AGES[s.age - 1].council;     // the ages in which the spring fire is lit
export const held = s => s.ways ||= {}, most = id => WAYS[id].most || 3;
const kinCount = (s, kin) => Object.keys(held(s)).reduce((n, id) => n + (WAYS[id]?.kin === kin ? held(s)[id] : 0), 0);
// The kin this people has taken the most ways of.
export const topKin = s => Object.keys(KINS).map(k => [k, kinCount(s, k)]).filter(k => k[1]).sort((a, b) => b[1] - a[1])[0]?.[0];
export const partners = id => PAIRS.filter(p => p[0] === id || p[1] === id).map(([a, b, name, does]) => ({ with: a === id ? b : a, name, does }));
// In later ages the shares fade: other things have become more important.
const FADE = [1, 1, .6, .45, .35, .3, .25, .25]; export const fading = (s, by) => Math.abs(by) < 1 ? by * FADE[s.age - 1] : by;
// All that one taking of a way brings.
export const gives = id => { const W = WAYS[id], L = KINS[W.kin].learns; return L ? [...W.does, [`talk@${W.kin}`, L.by]] : W.does; };
const effects = kept(s => {
    const out = [], soft = by => fading(s, by); for (const id in held(s)) if (WAYS[id]) for (const [key, by] of gives(id)) out.push({ key, by: soft(by) * s.ways[id], why: WAYS[id].name });
    for (const k in KINS) { const n = kinCount(s, k); for (const at in KINS[k].at) if (n >= at) for (const [key, by] of KINS[k].at[at]) out.push({ key, by: soft(by), why: `${KINS[k].name}, ${at} ways` }); }
    for (const [a, b, name, does] of PAIRS) if (held(s)[a] && held(s)[b]) for (const [key, by] of does) out.push({ key, by: soft(by), why: name }); return out;
}); source(effects);
// What taking this way now would bring: its own effects, and what it completes.
export function brings(s, id) { const W = WAYS[id], n = kinCount(s, W.kin) + 1; return { n, set: KINS[W.kin].at[n] || null, next: Object.keys(KINS[W.kin].at).map(Number).find(a => a > n) || null, pairs: held(s)[id] ? [] : partners(id).map(p => ({ ...p, now: !!held(s)[p.with] })) }; }
acts.way = {
    do(s, e) { const n = held(s)[e.id] = Math.min(most(e.id), (held(s)[e.id] || 0) + 1), W = WAYS[e.id], lean = KINS[W.kin].lean; s.lean[lean] = (s.lean[lean] || 0) + 1; if (n === 1) remember(s, `By the fire they said: we are ${W.name.toLowerCase()}. ${W.says}`, KINS[W.kin].icon); news(s, { type: 'way' }); touch(s); },
    means: (s, e) => gives(e.id).map(([key, by]) => ({ key, by }))
};
// Three that make sense for this people now: one near to what they are already, and two that lead elsewhere.
export function drawn(s) {
    const q = ask(s), pool = Object.keys(WAYS).filter(id => (held(s)[id] || 0) < most(id) && (!WAYS[id].when || WAYS[id].when(s, q))), out = [], weight = id => (partners(id).some(p => held(s)[p.with]) && !held(s)[id] ? 2.2 : 1) * (held(s)[id] ? .7 : 1), take = list => { if (list.length) { const id = weighted(s, list, weight); out.push(id); pool.splice(pool.indexOf(id), 1); } };
    const top = topKin(s); if (top) take(pool.filter(id => WAYS[id].kin === top)); while (out.length < 3 && pool.length) { const fresh = pool.filter(id => !out.some(o => WAYS[o].kin === WAYS[id].kin)); take(fresh.length ? fresh : pool); } return out.map(id => [roll(s), id]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
}
export const nextFire = s => lit(s) ? Math.ceil((s.t + 1) / YEAR) * YEAR : null;
everySecond(45, s => { if (s.t % YEAR || !lit(s) || s.over || inTrial(s)) return; const ways = drawn(s); if (ways.length === 3) happen(s, 'springfire', { ways, first: !s.story.seen.springfire }); });
