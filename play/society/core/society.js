// The shared rules: what a society is, how it wears out, what strikes it, when it falls and how it begins again. Plain data in, plain data out; no page, no picture.
import { CRISES, DOMAINS, ENDINGS, ERAS, FALL, MEMORIES, MOODS } from './words.js';
export { CRISES, DOMAINS, ERAS, MOODS };

export const YEARS = 210, ERA = [0, 70, 140], IDS = Object.keys(DOMAINS), FEELS = Object.keys(MOODS);
export const clamp = (v, a = 0, b = 100) => Math.min(b, Math.max(a, v));
export function roll(s) { let t = s.rng = s.rng + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
export const pick = (s, list) => list[Math.floor(roll(s) * list.length)];

// When each crisis is first seen, and how many years later it is there. The same for every version.
export const WHEN = [['lowriver', 22, 9], ['strangers', 47, 8], ['fever', 74, 8], ['thief', 98, 8], ['raiders', 121, 8], ['strike', 144, 8], ['fire', 165, 7], ['highriver', 188, 9]];
// What a crisis takes when nothing is done, which domains stand against it, and which mood makes it worse.
export const BLOWS = {
    lowriver: { hurts: { economy: 26, people: 10 }, by: { economy: 1 }, mood: 'nature' }, strangers: { hurts: { military: 13, people: 13, economy: 8 }, by: { people: .5, military: .5 }, mood: 'freedom' },
    fever: { hurts: { people: 28, economy: 8 }, by: { people: 1 }, mood: 'trust' }, thief: { hurts: { economy: 18, belief: 16 }, by: { belief: .5, economy: .5 }, mood: 'trust' },
    raiders: { hurts: { military: 15, economy: 18, people: 6 }, by: { military: 1 }, mood: 'freedom' }, strike: { hurts: { economy: 18, military: 10, belief: 8 }, by: { people: .5, belief: .5 }, mood: 'fairness' },
    fire: { hurts: { people: 20, belief: 12, economy: 8 }, by: { military: .5, people: .5 }, mood: 'nature' }, highriver: { hurts: { economy: 22, people: 18, military: 10, belief: 6 }, by: { economy: .25, military: .25, people: .25, belief: .25 }, mood: 'trust' }
};
// What kind of deed moves which mood, and by how much.
export const TAGS = {
    share: { fairness: 6, trust: 2 }, favour: { fairness: -8, trust: -2 }, honest: { trust: 6 }, hide: { trust: -8 }, kept: { trust: 5 }, broken: { trust: -10 }, open: { freedom: 6 }, shut: { freedom: -6 },
    force: { freedom: -8, trust: -3 }, gentle: { trust: 3, freedom: 2 }, fell: { nature: -8 }, spare: { nature: 6 }, build: { nature: -3 }
};

export function fresh(V, seed = 1) {
    const s = { v: V.id, name: 'Merunna', seed, rng: seed * 7919 + 17 | 0, t: 0, y: 0, era: 0, d: { economy: 55, military: 55, people: 55, belief: 55 }, m: { trust: 55, fairness: 55, freedom: 55, nature: 60 }, pop: 40, crisis: null, came: {}, warn: [], marks: [], looks: {}, falls: 0, low: {}, ruin: null, memory: null, over: null, book: [], news: [], other: null, x: {} };
    note(s, 'Forty people pull their boats up the bank, and stay.', 'fire'); V.start?.(s); return s;
}
export const year = s => Math.floor(s.y) + 1;
export function note(s, text, icon = 'star', more = {}) { s.book.push({ y: year(s), text }); if (s.book.length > 200) s.book.splice(1, 1); s.news.push({ type: 'note', text, icon, ...more }); if (s.news.length > 60) s.news.splice(0, 30); }
// `why`: a few words that can stand in the sentence "What brought it down: …" ("the fever", "no guards in year 40").
export function change(s, by, why) { for (const k in by) if (k in s.d) { s.d[k] = clamp(s.d[k] + by[k]); if (by[k] < 0 && why) { const T = (s.toll ||= {})[k] ||= {}; T[why] = (T[why] || 0) - by[k]; } } else if (k in s.m) s.m[k] = clamp(s.m[k] + by[k]); s.news.push({ type: 'change', by, why }); return s; }
export function tag(s, name, n = 1) { const T = TAGS[name]; if (!T) throw new Error(`No such tag: ${name}`); for (const k in T) s.m[k] = clamp(s.m[k] + T[k] * n * (Math.sign(T[k] * n) > 0 ? (100 - s.m[k]) / 50 : s.m[k] / 50)); }
export function mark(s, id, look, text) { if (s.marks.some(m => m.id === id)) return; s.marks.push({ id, look, text, y: year(s) }); s.news.push({ type: 'mark', id, text }); }
export function ease(s, by) { if (s.crisis) s.crisis.eased = clamp(s.crisis.eased + by, -1, 1); }

/* ---------- warnings ---------- */

export function warnings(s) {
    const out = []; for (const k of IDS) { const v = s.d[k]; if (v < 32) out.push({ id: k, level: v < 9 ? 3 : v < 20 ? 2 : 1, v }); } for (const k of FEELS) { const v = s.m[k]; if (v < 24) out.push({ id: k, level: v < 12 ? 2 : 1, v: v + 12 }); }
    return out.sort((a, b) => b.level - a.level || a.v - b.v).map(({ id, level }) => ({ id, level }));
}
export const warnText = w => { const low = (DOMAINS[w.id] || MOODS[w.id]).low; return low[Math.min(w.level, low.length) - 1]; };

/* ---------- one second ---------- */

const WEAR = [.13, .17, .21];       // a year, for each domain: a larger society needs more to stay as it is
export function step(V, s) {
    if (s.over || s.ruin) return; s.t++; const dy = V.pace ?? .206, before = s.y; s.y = Math.min(YEARS, s.y + dy); s.era = s.y >= ERA[2] ? 2 : s.y >= ERA[1] ? 1 : 0;
    if (ERA.includes(Math.floor(s.y)) && Math.floor(before) < Math.floor(s.y) && s.era) { s.news.push({ type: 'era', era: s.era }); note(s, s.era === 1 ? 'There are streets now, and somebody has given them names.' : 'One can walk all day, and still be in the city.', 'star'); }
    // Everything wears out by itself, faster where people have stopped helping, or where another part of society has broken.
    const m = s.m, w = WEAR[s.era] * dy * (V.wear ?? 1) * (m.trust < 25 ? 1.6 : m.trust > 75 ? .85 : 1);
    for (const k of IDS) s.d[k] = clamp(s.d[k] - w * (IDS.some(o => o !== k && s.d[o] < 12) ? 1.5 : 1));
    if (m.fairness < 25) s.d.people = clamp(s.d.people - .16 * dy); if (m.freedom < 25) s.d.belief = clamp(s.d.belief - .16 * dy); if (m.nature < 25) s.d.economy = clamp(s.d.economy - .18 * dy);
    for (const k of FEELS) m[k] += (50 - m[k]) * .004 * dy;
    const want = [60, 600, 3600][s.era] * (.35 + s.d.people / 100 + s.d.economy / 200); s.pop += (want - s.pop) * .05 * dy; crisis(V, s, dy); s.warn = warnings(s); fade(s, dy); falling(V, s, dy);
    V.tick?.(s); if (s.y >= YEARS && !s.over && !s.ruin && !V.asks?.(s)) finish(V, s, 'stands');
}

/* ---------- crises ---------- */

function crisis(V, s) {
    const c = s.crisis; if (!c) { const next = WHEN.find(([id, y]) => s.y >= y && !s.came[id]); if (!next) return; const [id, , lead] = next; s.came[id] = year(s); s.crisis = { id, from: s.y, at: s.y + lead, phase: 'told', until: s.y + lead + 7, eased: 0 }; s.news.push({ type: 'crisis', id, phase: 'told' }); note(s, CRISES[id].told, CRISES[id].icon); return; }
    if (c.phase === 'told' && s.y >= c.at) { c.phase = 'here'; s.news.push({ type: 'crisis', id: c.id, phase: 'here' }); note(s, CRISES[c.id].here, CRISES[c.id].icon); V.struck?.(s, c); }
    if (c.phase === 'here' && s.y >= c.until && !(V.holds?.(s))) { blow(V, s, c); s.crisis = null; }
}
// How well the society can stand against a crisis by itself, 0 to 1.
export function ready(s, id = s.crisis?.id) { const B = BLOWS[id]; if (!B) return 0; let v = 0; for (const k in B.by) v += s.d[k] / 100 * B.by[k]; return clamp((v - .3) * 1.1 + (s.m[B.mood] - 50) / 220, 0, .75); }
function blow(V, s, c) {
    const B = BLOWS[c.id], left = clamp(1 - ready(s, c.id) * .55 - c.eased * .75, .08, 1.5) * [.8, 1, 1.15][s.era], by = {}; for (const k in B.hurts) by[k] = -Math.round(B.hurts[k] * left); change(s, by, CRISES[c.id].name[0].toLowerCase() + CRISES[c.id].name.slice(1)); const well = left < .62; s.last = { id: c.id, well, left }; if (well) s.met = (s.met || 0) + 1;
    s.news.push({ type: 'crisis', id: c.id, phase: 'after', well }); note(s, V.after?.(s, c, well) || CRISES[c.id][well ? 'eased' : 'hard'], well ? 'check' : 'sad'); // V.after: the version's own words for how it was met
}

/* ---------- the fall, the ruins, the end ---------- */

const LAST = 6;                     // years at the bottom before it breaks
function falling(V, s, dy) {
    const down = IDS.filter(k => s.d[k] <= .5), weak = IDS.filter(k => s.d[k] < 9); for (const k of IDS) s.low[k] = down.includes(k) ? (s.low[k] || 0) + dy : 0; s.low.two = weak.length > 1 ? (s.low.two || 0) + dy : 0;
    const why = IDS.find(k => s.low[k] >= LAST) || (s.low.two >= LAST ? 'two' : null); if (why) fall(V, s, why);
}
// Old harm is forgotten little by little, so that a fall names what one still remembers.
const fade = (s, dy) => { if (s.t % 10) return; for (const k in s.toll || {}) for (const w in s.toll[k]) s.toll[k][w] *= 1 - .15 * dy; };
// What did most of the harm there, the worst first: at most three.
const because = (s, why) => { const all = {}; for (const k of why in s.d ? [why] : IDS) for (const w in s.toll?.[k] || {}) all[w] = (all[w] || 0) + s.toll[k][w]; return Object.keys(all).sort((a, b) => all[b] - all[a]).slice(0, 3); };
export function fall(V, s, why) {
    const led = because(s, why); s.led = led; s.toll = {}; s.falls++; s.low = {}; s.crisis = null; s.why = why; s.news.push({ type: 'fall', why }); note(s, FALL[why] || why, 'sad'); if (s.falls > 1) return finish(V, s, 'fallen');
    const best = IDS.slice().sort((a, b) => s.d[b] - s.d[a]), felt = FEELS.slice(0, 3).sort((a, b) => s.m[b] - s.m[a])[0], own = V.memories?.(s) || [], from = k => ({ id: k, ...MEMORIES[k] });
    s.ruin = { y: s.y, why, because: led, picks: [...own, from(best[0]), from(felt), from(best[1])].slice(0, 3) };
}
export function remember(V, s, id) {
    const m = s.ruin?.picks.find(p => p.id === id); if (!m) return false; s.ruin = null; s.memory = { id: m.id, label: m.label }; s.pop = 14; for (const k of IDS) s.d[k] = 42 + (k === id ? 24 : 0); for (const k of FEELS) s.m[k] = 50 + (k === id ? 30 : 0);
    note(s, m.text, 'fire'); mark(s, 'ruin', 'ruin', `Here they began again, in year ${year(s)}.`); s.news.push({ type: 'again' }); V.again?.(s, id); return true;
}
export function finish(V, s, how) {
    if (s.over) return; const [id, , title, text] = ENDINGS.find(([, is]) => is(s.d, s.m, s.falls, how)), known = [s.memory && how === 'stands' ? `They still know it: ${s.memory.label.toLowerCase()}.` : null, ...IDS.filter(k => s.d[k] >= 70).map(k => DOMAINS[k].high), ...FEELS.filter(k => s.m[k] >= 68).map(k => MOODS[k].high), ...FEELS.filter(k => s.m[k] < 30).map(k => MOODS[k].low[0])].filter(Boolean).slice(0, 3);
    s.over = { how, id, title, text, known, because: how === 'fallen' ? s.led || [] : [], years: year(s) - 1, ...V.ending?.(s, how) }; s.crisis = null; s.news.push({ type: 'over', how });
}
export const ruinPicks = s => s.ruin?.picks || [];
