// The ways of a people: the one it took in the first night, and in older games one for every spring. They last for good; ways of one kin, and certain pairs, strengthen each other (data/ways.js).
import { KINS, PAIRS, WAYS } from '../data/ways.js';
import { kept, news, remember, source, touch } from './core.js';
import { acts } from './story.js';

export const held = s => s.ways ||= {};
const kinCount = (s, kin) => Object.keys(held(s)).reduce((n, id) => n + (WAYS[id]?.kin === kin ? held(s)[id] : 0), 0);
// The kin this people has taken the most ways of.
export const topKin = s => Object.keys(KINS).map(k => [k, kinCount(s, k)]).filter(k => k[1]).sort((a, b) => b[1] - a[1])[0]?.[0];
// In later ages the shares fade: other things have become more important.
const FADE = [1, 1, .6, .45, .35, .3, .25, .25]; export const fading = (s, by) => Math.abs(by) < 1 ? by * FADE[s.age - 1] : by;
// All that one taking of a way brings.
export const gives = id => { const W = WAYS[id], L = KINS[W.kin].learns; return L ? [...W.does, [`talk@${W.kin}`, L.by]] : W.does; };
const effects = kept(s => {
    const out = [], soft = by => fading(s, by); for (const id in held(s)) if (WAYS[id]) for (const [key, by] of gives(id)) out.push({ key, by: soft(by) * s.ways[id], why: WAYS[id].name });
    for (const k in KINS) { const n = kinCount(s, k); for (const at in KINS[k].at) if (n >= at) for (const [key, by] of KINS[k].at[at]) out.push({ key, by: soft(by), why: `${KINS[k].name}, ${at} ways` }); }
    for (const [a, b, name, does] of PAIRS) if (held(s)[a] && held(s)[b]) for (const [key, by] of does) out.push({ key, by: soft(by), why: name }); return out;
}); source(effects);
acts.way = {
    do(s, e) { const n = held(s)[e.id] = Math.min(WAYS[e.id].most || 3, (held(s)[e.id] || 0) + 1), W = WAYS[e.id], lean = KINS[W.kin].lean; s.lean[lean] = (s.lean[lean] || 0) + 1; if (n === 1) remember(s, `By the fire they said: we are ${W.name.toLowerCase()}. ${W.says}`, KINS[W.kin].icon); news(s, { type: 'way' }); touch(s); },
    means: (s, e) => gives(e.id).map(([key, by]) => ({ key, by }))
};
