// What is told in this land, and at this time.
//   here(s, x)       any content (a text, a danger, an event with its answers) as it is told where this people lives: without snow where none falls (data/nosnow.js), without a river where there is none, and with its own houses and seasons (data/byland.js)
//   longAgo(s, l, x) what an answer has brought, when many lifetimes have passed since it was given (data/longago.js)
import { NOSNOW } from '../data/nosnow.js';
import { ALONE, LONGAGO, MOMENTS } from '../data/longago.js';
import { HOMEWORDS, NOOLIVES, NORIVER } from '../data/byland.js';
import { HARD, kindOf } from '../data/trial.js';

const LIST = Object.entries(NOSNOW), SIGN = ['dry', 'rain'], DRY = { hot: 0, desert: 0, wet: 1 }, swap = (text, list) => { for (const [a, b] of list) if (text.includes(a)) text = text.replace(a, b); return text; };
export const inWords = (climate, text) => { const w = DRY[climate]; if (w !== undefined) for (const [a, b] of LIST) if (text.includes(a)) text = text.replace(a, Array.isArray(b) ? b[w] : b); return text; };
// How this land says things: { text, sign }, made once for each kind of land, with what it has said already.
const ways = new Map(), wayOf = s => {
    const { climate, river } = s.towns[0]?.site || {}, home = HOMEWORDS[s.world?.home] ? s.world.home : '', key = `${climate}|${river}|${home}`; if (ways.has(key)) return ways.get(key);
    const more = [...(river === false ? Object.entries(NORIVER) : []), ...(climate === 'dry' ? [] : Object.entries(NOOLIVES)), ...Object.entries(HOMEWORDS[home] || {})], way = { made: new WeakMap(), text: t => swap(inWords(climate, t), more), sign: k => k === 'winter' && DRY[climate] !== undefined ? SIGN[DRY[climate]] : k }; ways.set(key, way); return way;
};
const other = (x, way) => typeof x === 'string' ? way.text(x) : typeof x === 'function' ? (...a) => other(x(...a), way) : Array.isArray(x) ? x.map(y => other(y, way)) : x && Object.getPrototypeOf(x) === Object.prototype ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, k === 'icon' && typeof y === 'string' ? way.sign(y) : other(y, way)])) : x;
export function here(s, x) {
    if (s.age > 2 || !x) return x; const way = wayOf(s); if (typeof x !== 'object') return other(x, way);
    let y = way.made.get(x); if (!y) way.made.set(x, y = other(x, way)); return y;
}

/* ---------- two hundred years later ---------- */

// Nobody who gave an answer, made a bet or was promised something is still there. What they began is.
export const grownOld = (s, from) => { if (from > 2) return; s.story.later = s.story.later.filter(l => l.pick !== undefined || !MOMENTS.includes(l.id)); for (const l of s.story.later) if (l.pick !== undefined) l.old = from; for (const e of s.effects) if (e.why?.startsWith('We miss ')) e.why = 'An old sorrow'; };
// The great trial is remembered by the name that it had in this land.
const ITS = new RegExp(Object.values(HARD).map(h => h.it).join('|'));
export function longAgo(s, l, x) {
    if (!l.old) return x; const own = LONGAGO[x.text.replace(ITS, HARD.snow.it)]?.replace(ITS, HARD[kindOf(s)].it), does = own ? x.does.map(e => LONGAGO[e.why] ? { ...e, why: LONGAGO[e.why] } : e) : x.does.filter(e => !e.people);
    return { ...x, does, text: here(s, own) || (ALONE.test(x.text) ? x.text.replace(ALONE, 'Your ancestors ') : `Your ancestors used to say: "${x.text}"`) };
}
