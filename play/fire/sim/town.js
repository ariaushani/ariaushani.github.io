// One town: places with people in them, what they make and use, the stores, homes, building and growing. The capital, and later the towns on other worlds, all follow these rules.
import { AGES, BUILDS, GOODS, goodsOf, inAge, nowGoods, PEOPLE } from '../data/index.js';
import { SEASON, clamp, command, everySecond, kept, list, news, remember, season, seasonName, span, sum, touch, winter } from './core.js';
import { KIND, MID, N, land } from './land.js';
import { BESIDE } from '../data/beside.js';
import { TALKS } from '../data/ways.js';
import { CALLINGS, VOWS, binds } from '../data/callings.js';
import { theirs } from './farbank.js';

export const town = (s, c) => s.towns[c?.town || 0], home = s => s.towns[0];
export const place = (T, id) => T.places.find(p => p.id === id);
export const build = p => BUILDS[p.kind];
export const working = p => p.built >= 1;
// Is this place one of those? A building counts when it is that building or has grown out of it; a name that is no building means a whole family. (Trading stones are of the market family, but no market.)
export const isOne = (p, what) => p.kind === what || (BUILDS[what] ? leadsTo(what, p.kind) : build(p).line === what);
export const count = (s, what, T = home(s)) => T.places.reduce((n, p) => n + (working(p) && isOne(p, what) ? 1 : 0), 0);
export const busy = T => T.places.reduce((n, p) => n + p.work, 0), free = T => Math.max(0, T.people - busy(T) - (T.away || 0) - (T.guard?.n || 0));
export const headcount = s => Math.round(home(s).people * PEOPLE[s.age - 1]);

/* ---------- where things may stand ---------- */

const cells = (kind, x, z) => { const [w, d] = BUILDS[kind].size, out = []; for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) out.push([x + i, z + j]); return out; };
const covers = (p, x, z) => { const [w, d] = build(p).size; return !build(p).ring && x >= p.x && z >= p.z && x < p.x + w && z < p.z + d; };
// Why a building cannot stand here: a short sentence, or null when it can. `clear` when it is known that nothing stands there.
export function siteProblem(s, T, kind, x, z, clear = false) {
    if (BUILDS[kind].ring) return null; const B = BUILDS[kind], L = land(T); let water = 0, bank = false; const mine = cells(kind, x, z);
    if (!B.on) { const no = theirs(s, T, x, z, ...B.size); if (no) return no; }
    for (const [i, j] of mine) { if (i < 1 || j < 1 || i >= N - 1 || j >= N - 1) return 'That is too far out.'; const k = L.kind[j * N + i], wet = k === KIND.water || k === KIND.deep; if (wet) water++; const there = !clear && T.places.find(p => !(B.on && p.kind === B.on) && covers(p, i, j)); if (there) return there.hidden ? 'The ground is strange here. Better leave it free: one day somebody will know what it is good for.' : 'Something is standing there.'; if (!wet && L.steep(i, j) > 1.25) return 'It is too steep there.'; }
    if (B.on) { const at = T.places.find(p => p.kind === B.on && !p.hidden && mine.some(([i, j]) => covers(p, i, j))); return at ? null : `This has to stand on ${BUILDS[B.on].the || BUILDS[B.on].name.toLowerCase()}.`; }
    if (B.shore) { for (const [i, j] of mine) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = L.kind[(j + b) * N + i + a]; if (k === KIND.water || k === KIND.deep) bank = true; } return bank && water <= mine.length / 2 ? null : 'This has to stand at the edge of the water.'; }
    return water ? 'It cannot stand in the water.' : null;
}
// The free spots for a building that needs a certain ground under it: a coal seam, a vein of copper.
export const spotsFor = (s, T, kind) => T.places.filter(p => p.kind === BUILDS[kind].on && !p.hidden && !siteProblem(s, T, kind, p.x, p.z));
// A good spot for it near the fire, or near the thing it helps, for "Show me" and for a player who does not want to choose. With a path around it if there is room for one. any: the first that is free will do.
export function siteFor(s, T, kind, any) {
    if (BUILDS[kind].ring) return { x: MID, z: MID };
    const B = BUILDS[kind]; if (B.on) { const p = spotsFor(s, T, kind)[0]; return p ? { x: p.x, z: p.z } : null; }
    const { pull, high } = any ? { pull: () => 0, high: 0 } : pulls(T, kind), [w, d] = B.size; let best = null, least = 1e9;
    for (const path of [1, 0]) { const tight = crowded(T, B.size, path); for (let z = 2; z < N - 4; z++) for (let x = 2; x < N - 4; x++) { if (tight[z * N + x]) continue; const far = Math.hypot(x - MID, z - MID); if (far < 1 || far - high >= least) continue; const cost = far - pull(x + w / 2, z + d / 2); if (cost >= least || siteProblem(s, T, kind, x, z, true)) continue; best = { x, z }; least = cost; } if (best) break; }
    return best;
}
// The corners where a building of this size would touch another, or with `path` 1 not leave a path's width to it.
const crowded = (T, [w, d], path) => { const out = new Uint8Array(N * N); for (const p of T.places) { const [a, b] = build(p).size; if (!path && build(p).ring) continue; for (let z = Math.max(0, p.z - d + 1 - path); z <= Math.min(N - 1, p.z + b - 1 + path); z++) out.fill(1, z * N + Math.max(0, p.x - w + 1 - path), z * N + Math.min(N - 1, p.x + a - 1 + path) + 1); } if (path) for (const k of T.keeps || []) for (let z = Math.max(0, k.z - d + 1); z <= k.z + 1 && k.x >= 0; z++) out.fill(1, z * N + Math.max(0, k.x - w + 1), z * N + k.x + 2); /* what stands there as a memory is left alone as long as there is other room */ return out; };
// Whether there is room for it at all. Buildings of one size share the answer. What stands on something of its own (a camp in the woods) is not asked. It is looked for again only when something was put up or taken down.
const LIKE = new Map(), like = kind => { const B = BUILDS[kind], k = `${B.size}|${!!B.shore}`; if (!LIKE.has(k)) LIKE.set(k, kind); return LIKE.get(k); }, grounds = new WeakMap();
export function roomFor(s, T, kind) { const B = BUILDS[kind]; if (B.ring || B.on) return true; const one = like(kind), now = `${T.nextId}|${T.places.length}|${s.age < 3 && s.rival?.at || ''}`; let m = grounds.get(T); if (m?.now !== now) grounds.set(T, m = { now, by: new Map() }); if (!m.by.has(one)) m.by.set(one, !!siteFor(s, T, one, true)); return m.by.get(one); }
// What could make room when no ground is left: the fewest buildings that the town can spare. Empty homes come first, then places where nobody works, then one of many. → [{ p, why }], the first to go first
const clearing = kept((s, T, kind) => {
    const [w, d] = BUILDS[kind].size, extra = homes(s, T) - T.people - 4, many = {}, who = new Array(N * N), spare = new Map(); for (const p of T.places) many[p.kind] = (many[p.kind] || 0) + 1;
    for (const p of T.places) { const B = build(p), [a, b] = B.size, n = many[p.kind]; if (B.ring) continue; for (let z = 0; z < b; z++) for (let x = 0; x < a; x++) who[(p.z + z) * N + p.x + x] = p; const [by, why] = B.wild || B.unique || B.wonder || B.line === 'hearth' || !working(p) || p.next ? [] : B.homes ? B.homes <= extra ? [1, 'nobody would miss it'] : [] : B.slots && !p.work && n > 1 ? [2, 'nobody works there'] : n > 3 ? [5, `you have ${n} of them`] : []; if (by) spare.set(p, { p, by, why }); }
    let best = null, least = 1e9; for (let z = 2; z < N - 4; z++) for (let x = 2; x < N - 4; x++) { const all = new Set(); let v = Math.hypot(x - MID, z - MID) * .01; for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const p = who[(z + j) * N + x + i]; if (p && !all.has(p)) { all.add(p); v += spare.get(p)?.by ?? 1e9; } } if (v < least && all.size && !siteProblem(s, T, kind, x, z, true)) { best = all; least = v; } }
    return best ? [...best].map(p => spare.get(p)).sort((a, b) => a.by - b.by) : [];
});
const noRoom = (s, T, kind) => { const q = clearing(s, T, like(kind))[0]; return q ? { text: `No free ground is left for it. You could take down: ${build(q.p).name.toLowerCase()} (${q.why}).`, clear: q.p.id, show: { place: q.p.id } } : { text: BUILDS[kind].shore ? 'There is no free place at the water for it.' : 'No free ground is left for it. Tap something in the town that you can spare, and take it down.' }; };

/* ---------- what things cost ---------- */

// What a building costs in goods of today. Every age has its own level of prices (`price` of its data file).
const level = B => B.body && B.body !== 'earth' ? 1 : AGES[B.age - 1]?.price || 1;
const priced = (s, B) => { const k = level(B), c = nowGoods(B.cost, s.age); return k === 1 ? c : Object.fromEntries(Object.entries(c).map(([g, n]) => [g, n * k])); };
// What a building has room for, a number for everything or one for each good: it grows with the prices of its age.
export const storesOf = (s, B) => { const k = level(B); return !B.stores ? null : typeof B.stores === 'number' ? Math.round(B.stores * k) : Object.fromEntries(Object.entries(nowGoods(B.stores, s.age)).map(([g, n]) => [g, Math.round(n * k)])); };
export const costOf = (s, kind, T = home(s)) => { const B = BUILDS[kind], n = B.wild ? 0 : T.places.filter(p => build(p).line === B.line && !build(p).wild).length, more = B.unique ? 1 : (B.more || (B.line === 'home' ? 1.05 : 1.12)) ** Math.max(0, n - (B.line === 'home' ? 2 : 1)), k = Math.max(.4, 1 + sum(s, 'cost', `cost@${B.line}`)) * more; return Object.fromEntries(Object.entries(priced(s, B)).map(([g, n]) => [g, Math.max(1, Math.round(n * k))])); };
export const upgradeCost = (s, p, to, T = home(s)) => { const next = priced(s, BUILDS[to]), old = priced(s, build(p)), k = Math.max(.4, 1 + sum(s, 'cost', `cost@${build(p).line}`)); return Object.fromEntries(Object.entries(next).map(([g, n]) => [g, Math.max(1, Math.round((n - (old[g] || 0) * .5) * k))])); };
// People without a place of work help the builders: each makes building 5% faster, up to twelve of them.
export const helping = T => 1 + .05 * Math.min(12, free(T));
export const crews = s => 2 + sum(s, 'crews');
export const buildTime = (s, kind) => BUILDS[kind].time * Math.max(.3, 1 + sum(s, 'buildtime')) * s.pace;
// Everything the people know how to build now. A thing is open when it needs no idea, or the idea is known; old versions go when a newer one is open.
export const open = (s, kind) => { const B = BUILDS[kind]; return !B.wild && B.age <= s.age && (B.free || !!s.open[kind]) && !shut(s, kind); };
// Why this people will never build it: what only others build, what its calling leaves alone, what it has vowed. Else nothing.
export function shut(s, kind) { const B = BUILDS[kind], C = CALLINGS[s.calling]; if (B.own && B.own !== s.calling) return `Only the ${CALLINGS[B.own].name.toLowerCase()} build this.`; if (B.land && B.land !== s.world?.home) return 'This belongs to another land.'; if (!binds(s)) return ''; if (C?.shut.includes(kind)) return `The ${C.name.toLowerCase()} do not build this.`; for (const v in s.vows) { const a = VOWS[v]?.answers[s.vows[v]]; if (a?.shut?.includes(kind)) return `You vowed not to: ${a.label.toLowerCase()}.`; } return ''; }
// Is `to` a later form of `kind`? (campfire → assembly court → royal hall …)
const AFTER = new Map(), LEADS = new Map(); for (const id in BUILDS) for (const f of BUILDS[id].from || []) { if (!AFTER.has(f)) AFTER.set(f, []); AFTER.get(f).push(id); }
const cameFrom = to => { let m = LEADS.get(to); if (!m) { LEADS.set(to, m = new Set()); for (const f of BUILDS[to]?.from || []) { m.add(f); for (const g of cameFrom(f)) m.add(g); } } return m; };
export const leadsTo = (kind, to) => cameFrom(to).has(kind);
// Where a building may stand: on Earth, unless it says otherwise.
export const fits = (B, T) => [B.body || 'earth'].flat().includes(T.body);
export const newest = kept((s, kind) => { let k = kind; for (;;) { const next = AFTER.get(k)?.find(n => open(s, n)); if (!next) return k; k = next; } });
export const missing = (s, T, cost) => Object.entries(cost).filter(([g, n]) => (T.goods[g] || 0) < n - 1e-6).map(([g, n]) => lack(s, T, g, n));
// What to say when there is not enough of something: how much more, how long that takes at the present rate, and where it comes from.
export function lack(s, T, g, n) {
    const have = T.goods[g] || 0, room = cap(s, T, g), net = rates(s, T)[g]?.net || 0; if (n > room + .5) return { text: `Your stores hold only ${Math.floor(room)} ${GOODS[g].name.toLowerCase()}, and this needs ${Math.ceil(n)}.`, show: { line: 'store' }, good: g, full: true };
    const wait = net > .05 ? (n - have) / net * SEASON : null; return { text: `${Math.ceil(n - have)} more ${GOODS[g].name.toLowerCase()}${wait ? `, in about ${span(wait)}` : ''}.`, show: { good: g }, wait, good: g };
}

/* ---------- what a place makes ---------- */

// What stands beside a place and matters to it, for a place that is there or one that is only being looked at: [{ n, by, feel, name }], see data/beside.js.
const RULES = new Map(), rulesOf = kind => { if (!RULES.has(kind)) RULES.set(kind, [BUILDS[kind].near, ...(BESIDE[BUILDS[kind].line] || [])].filter(r => r && !(r.water && !fits(BUILDS[kind], { body: 'earth' }))).map(r => ({ max: 1, by: 0, feel: 0, ...r, what: [r.what || []].flat() }))); return RULES.get(kind); };
const middle = p => { const [w, d] = build(p).size; return [p.x + w / 2, p.z + d / 2]; }, apart = (p, q) => { const [a, b] = middle(p), [c, d] = middle(q); return Math.hypot(a - c, b - d); }, likes = (r, q) => r.what.includes(q.kind) || r.what.includes(build(q).line), stands = q => working(q) && !q.hidden;
// The water does not move, so it is looked for once: how far every corner is from it, up to a few steps.
const WET = new WeakMap(), blue = (L, i, j) => L.kind[j * N + i] === KIND.water || L.kind[j * N + i] === KIND.deep, wet = (T, x, z, range) => { const L = land(T); let far = WET.get(L); if (!far) { WET.set(L, far = new Float32Array(N * N).fill(99)); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { if (!blue(L, i, j)) continue; if (i && j && i < N - 1 && j < N - 1 && blue(L, i - 1, j) && blue(L, i + 1, j) && blue(L, i, j - 1) && blue(L, i, j + 1)) { for (const k of [0, 1, N, N + 1]) far[j * N + i + k] = Math.min(far[j * N + i + k], Math.SQRT1_2); continue; } for (let b = Math.max(0, j - 6); b <= Math.min(N - 1, j + 6); b++) for (let a = Math.max(0, i - 6); a <= Math.min(N - 1, i + 6); a++) far[b * N + a] = Math.min(far[b * N + a], Math.hypot(a - i - .5, b - j - .5)); } } return far[clamp(Math.round(z), 0, N - 1) * N + clamp(Math.round(x), 0, N - 1)] <= range; };
const beside = (T, p, r) => { const [x, z] = middle(p); if (r.water) return +wet(T, x, z, r.range); let n = 0; for (const q of T.places) if (q !== p && stands(q) && likes(r, q)) { const [w, d] = build(q).size; if (Math.hypot(q.x + w / 2 - x, q.z + d / 2 - z) <= r.range && ++n >= r.max) break; } return n; };
// what: 'by' or 'feel' for those rules alone, else all of them.
export const neighbours = (T, p, what) => rulesOf(p.kind).filter(r => !what || r[what]).map(r => { const n = beside(T, p, r); return { n, by: n * r.by, feel: n * r.feel, name: r.name, water: !!r.water }; }).filter(x => x.n);
// What would change for those who are here already if this stood there: [{ place, by, feel }].
export const nextTo = (T, p) => T.places.filter(q => q !== p && stands(q)).flatMap(q => rulesOf(q.kind).filter(r => likes(r, p) && apart(p, q) <= r.range && beside(T, q, r) < r.max).map(r => ({ place: q, by: r.by, feel: r.feel })));
// The rules of a kind, for telling: what it likes, and who likes it.
const LIKED = new Map(); export const besideOf = kind => { if (!LIKED.has(kind)) LIKED.set(kind, { own: rulesOf(kind), others: Object.entries(BESIDE).flatMap(([line, all]) => all.filter(r => r.what && likes(r, { kind })).map(r => ({ line, by: r.by || 0, feel: r.feel || 0 }))) }); return LIKED.get(kind); };
// What a neighbour is worth, in one number: for the building itself, and a little less for the one that was here before.
export const weigh = (r, theirs) => (r.by * 130 + r.feel * 7) * (theirs ? .7 : 1);
// How far a building may move from the fire for the sake of its neighbours: worth(x, z) of its middle, in steps.
function pulls(T, kind) {
    const own = rulesOf(kind).map(r => ({ r, v: weigh(r), at: r.water ? [] : T.places.filter(q => stands(q) && likes(r, q)).map(middle) })), other = T.places.filter(stands).flatMap(q => rulesOf(q.kind).filter(r => likes(r, { kind }) && beside(T, q, r) < r.max).map(r => ({ v: weigh(r, true), range: r.range, at: middle(q) })));
    const high = own.reduce((n, { r, v, at }) => n + Math.max(0, v) * (r.water ? 1 : Math.min(r.max, at.length)), 0) + other.reduce((n, o) => n + Math.max(0, o.v), 0);     // the most it can ever be
    const R = BUILDS[kind].radius, round = R ? T.places.filter(q => stands(q) && !build(q).wild && !build(q).ring).map(middle) : []; /* what reaches far stands best in the thick of the town */
    return { high: high + round.length, pull: (x, z) => { let n = 0; for (const [a, b] of round) if (Math.hypot(a - x, b - z) <= R) n++; for (const { r, v, at } of own) if (r.water) n += wet(T, x, z, r.range) ? v : 0; else { let k = 0; for (const [a, b] of at) if (Math.hypot(a - x, b - z) <= r.range && ++k >= r.max) break; n += k * v; } for (const o of other) if (Math.hypot(o.at[0] - x, o.at[1] - z) <= o.range) n += o.v; return n; } };
}
export const slots = (s, p) => { const B = build(p); return B.slots ? Math.max(0, B.slots + Math.round(sum(s, `slots@${p.kind}`, `slots@${B.line}`))) : 0; };
export const usable = (s, p) => working(p) && !p.hidden && !p.closed && (!build(p).needs || !!s.tech.done[build(p).needs]);
// How well staffed and fed a building is, 0 to 1. One without workers always is.
export const staffed = (s, p) => build(p).slots ? p.work / Math.max(1, slots(s, p)) * (p.fed ?? 1) : 1;
const spiritK = T => .75 + T.spirits / 200;
// What the land itself adds to a place in a season (sim/homelands.js): fn(s, T, p, season) → [{ by, why }] or, for what belongs to the season, [{ times, why }].
export const landed = []; const fromLand = (s, T, p, q) => landed.flatMap(f => f(s, T, p, q) || []), landTimes = (s, T, p, q) => fromLand(s, T, p, q).reduce((n, e) => n * (e.times || 1), 1);
// Everything that decides what `p` gives with `n` people in it, a season: { makes: {good}, uses: {good}, ideas, why: [{ by, why }] }.
export function output(s, T, p, n = p.work) {
    const B = build(p), out = { makes: {}, uses: {}, ideas: 0, why: [] }; if (!usable(s, p)) return out; const now = season(s);
    const keys = [`make@${p.kind}`, `make@${B.line}`]; let k = 1; for (const { by, name } of neighbours(T, p, 'by')) { k += by; out.why.push({ by, why: `${by > 0 ? 'Close' : 'Too close'} to ${name}` }); }
    for (const key of keys) for (const e of list(s, key)) { k += e.by; out.why.push(e); }
    for (const h of T.places) { const H = build(h).helps; if (H && usable(s, h) && H.what.some(w => w === p.kind || w === B.line)) { const by = helpNow(s, h); if (by > .001) { k += by; out.why.push({ by, why: build(h).name }); } } }
    let time = 1; if (B.seasons && T.body === 'earth') { time = B.seasons[now]; if (now === 3) time = Math.min(1, time + Math.max(0, sum(s, 'winterfood')) * (B.makes?.food ? 1 : 0)); if (Math.abs(time - 1) > .01) out.why.push({ by: time - 1, why: seasonName(s, now), season: true }); }
    for (const e of fromLand(s, T, p, now)) { if (e.times) time *= e.times; else k += e.by; out.why.push({ by: e.times ? e.times - 1 : e.by, why: e.why }); }
    const spirit = spiritK(T); if (n && Math.abs(spirit - 1) > .02) out.why.push({ by: spirit - 1, why: T.spirits > 50 ? 'Good spirits' : 'Low spirits' });
    const lit = B.power < 0 ? .3 + .7 * powerShare(s, T) : 1; if (lit < .99) out.why.push({ by: lit - 1, why: 'Not enough power' }); const fed = p.fed ?? 1, base = Math.max(.1, k) * time * spirit * fed * lit, made = {}, given = {};
    for (const g in B.makes) made[g] = B.makes[g] * n * base; for (const g in B.gives) given[g] = B.gives[g] * Math.max(.1, k) * time * lit; for (const add of [nowGoods(made, s.age), nowGoods(given, s.age)]) for (const g in add) out.makes[g] = (out.makes[g] || 0) + add[g] * Math.max(.1, 1 + sum(s, `make.${g}`));
    const used = nowGoods(B.uses, s.age); for (const g in used) out.uses[g] = used[g] * n * Math.max(.4, 1 + sum(s, `use@${p.kind}`));
    if (B.ideas) out.ideas = B.ideas * n * base; if (B.ideasGiven) out.ideas += B.ideasGiven; if (n && TALKS[B.line]) out.ideas += n * sum(s, `talk@${TALKS[B.line]}`); return out;
}
// Power is not stored: what the stations give now against what everything asks for. A building asks with power: -2, a station gives with power: 12 when it is fully staffed and fed.
export const power = kept((s, T) => { let give = 0, ask = 0; for (const p of T.places) { const n = build(p).power; if (!n || !usable(s, p)) continue; if (n > 0) give += n * staffed(s, p); else if (!build(p).slots || p.work) ask -= n; } return { give: give * (1 + sum(s, 'power')), ask: ask * Math.max(.3, 1 + sum(s, 'use.power')) }; });
const powerShare = (s, T) => { const { give, ask } = power(s, T); return ask <= give ? 1 : ask ? give / ask : 1; };
export const helpNow = (s, p) => { const H = build(p).helps; return H ? H.by * staffed(s, p) : 0; };
export const eaten = (s, T) => T.people * Math.max(.3, 1 + sum(s, 'eat')), winterWood = (s, T) => T.body === 'earth' && inAge('wood', s.age) ? T.people * .34 * Math.max(.1, 1 + sum(s, 'cold')) * ({ cold: 1.4, desert: .4, hot: .3, wet: .6, dry: .8 }[T.site.climate] || 1) : 0, burnt = (s, T) => winter(s) ? winterWood(s, T) : 0;
// All that comes and goes, a season: { food: { make, use, net, parts: [{ why, by }] }, … }. What the world outside sends (routes, provinces) comes from s.flows, which other parts of the rules fill.
// From the third age on people want more than bread: what one person uses in a season, age by age. They take what the stores can spare, and more of what there is plenty of.
const DAILY = [{}, {}, { cloth: .16, luxury: .06 }, { cloth: .24, luxury: .08, books: .12 }, { wares: .5, luxury: .1, coal: .7 }, { wares: .9, oil: .5 }, { wares: 1.2, electronics: .4 }, { wares: 1.5, electronics: .6 }];
export const wants = kept((s, T) => T.body !== 'earth' ? [] : Object.entries(DAILY[s.age - 1]).map(([good, n]) => { const need = T.people * n, have = T.goods[good] || 0, share = clamp(have / (need * 1.5), 0, 1); return { good, need, share, uses: need * share * (1 + 2 * clamp((have / Math.max(1, cap(s, T, good)) - .8) / .2, 0, 1)) }; }));
export const rates = kept((s, T) => {
    const r = {}, row = g => r[g] ||= { make: 0, use: 0, net: 0, parts: [] }, part = (g, by, why, show) => { const o = row(g), old = o.parts.find(p => p.why === why); if (old) old.by += by; else o.parts.push({ why, by, show }); if (by > 0) o.make += by; else o.use -= by; };
    for (const g of goodsOf(s.age)) row(g); for (const p of T.places) { const o = output(s, T, p); for (const g in o.makes) if (o.makes[g]) part(g, o.makes[g], build(p).name, { kind: p.kind }); for (const g in o.uses) if (o.uses[g]) part(g, -o.uses[g] * (p.fed ?? 1), build(p).name, { kind: p.kind }); }
    part('food', -eaten(s, T), 'Eaten by your people'); for (const w of wants(s, T)) if (w.uses) part(w.good, -w.uses, 'Used by your people'); const b = burnt(s, T); if (b) part('wood', -b, 'Fires against the cold'); for (const f of T.id ? T.flows || [] : s.flows) for (const g in f.goods) if (inAge(g, s.age) && f.goods[g]) part(g, f.goods[g], f.why, f.show);
    const pay = T.places.reduce((n, p) => n + (working(p) ? build(p).upkeep || 0 : 0), 0) * Math.max(.2, 1 + sum(s, 'upkeep')); if (pay && inAge('coin', s.age)) part('coin', -pay, 'Upkeep of buildings');
    for (const g in r) r[g].net = r[g].make - r[g].use; return r;
});
// Food over a whole year at the present jobs: winter is long, and a good summer hides it.
export const yearFood = kept((s, T) => { let sum4 = 0; for (const p of T.places) { const B = build(p), o = output(s, T, p); if (!o.makes.food) continue; const own = [0, 1, 2, 3].map(i => (B.seasons && T.body === 'earth' ? B.seasons[i] : 1) * landTimes(s, T, p, i)), q = own.reduce((a, b) => a + b, 0) / Math.max(.05, own[season(s)]); sum4 += o.makes.food * q; } for (const f of T.id ? T.flows || [] : s.flows) sum4 += (f.goods.food || 0) * 4; return sum4 - eaten(s, T) * 4; });
export const cap = kept((s, T, g) => { let n = 0; for (const p of T.places) if (working(p)) { const st = storesOf(s, build(p)); if (typeof st === 'number') n += st; else if (st) n += st[g] || 0; } return Math.round(n * (1 + sum(s, 'store', `store.${g}`))); });
export const homes = kept((s, T) => T.places.reduce((n, p) => n + (working(p) && build(p).homes ? build(p).homes + Math.round(sum(s, 'homes', `homes@${p.kind}`)) : 0), 0));
// How many people the middle of the town can hold together: a campfire fewer than a palace. (`gathers` of the hearth.)
export const most = kept((s, T) => Math.round(T.places.reduce((n, p) => Math.max(n, working(p) ? build(p).gathers || 0 : 0), 0) + sum(s, 'gathers')));
export const total = kept((s, T, key) => T.places.reduce((n, p) => n + (usable(s, p) && build(p)[key] ? build(p)[key] * (build(p).slots ? p.work / slots(s, p) : 1) : 0), sum(s, key)));
// Ideas a season, with where they come from.
export const ideas = kept(s => { const parts = []; let raw = 0; for (const T of s.towns) for (const p of T.places) { const i = output(s, T, p).ideas; if (i) { const o = parts.find(q => q.why === build(p).name); o ? o.by += i : parts.push({ why: build(p).name, by: i, show: { kind: p.kind } }); raw += i; } } for (const T of s.towns) { const i = Math.min(free(T), T.people * .4) * (s.age > 2 ? .25 : .2); if (i > 0) { parts.push({ why: 'People with time to think', by: i, show: { busy: true } }); raw += i; } } let sent = 0; for (const f of s.flows) if (f.ideas) { parts.push({ why: f.why, by: f.ideas, show: f.show, sent: true }); sent += f.ideas; } const k = 1 + sum(s, 'ideas'); return { net: raw * k + sent, parts, boosts: list(s, 'ideas') }; });

/* ---------- spirits ---------- */

// How people feel, 0 to 100, and every reason for it.
const USED = [.2, .5, .4, .5, .55, .6, .64, .67];
export const feelings = kept((s, T) => {
    const why = [{ by: 50, why: 'Life goes on' }], add = (by, text) => by && why.push({ by, why: text }); for (const e of list(s, 'spirits')) add(e.by, e.why); for (const p of T.places) if (usable(s, p) && build(p).spirits) add(build(p).spirits * (build(p).slots ? p.work / slots(s, p) : 1) * (build(p).unique ? 1 : 1), build(p).name);
    for (const p of T.places) if (stands(p)) for (const { feel, name } of neighbours(T, p, 'feel')) add(feel, `Homes ${feel > 0 ? 'close' : 'too close'} to ${name}`);
    const seen = {}; for (let i = why.length - 1; i > 0; i--) { const w = why[i]; if (seen[w.why]) { seen[w.why].by += w.by * .5; seen[w.why].n++; why.splice(i, 1); } else seen[w.why] = Object.assign(w, { n: 1 }); }
    // What was a joy once is nothing special to the grandchildren; and what everybody has, everybody wants.
    const used = USED[s.age - 1], good = why.reduce((n, w, i) => n + (i && w.by > 0 ? w.by : 0), 0); if (used) add(-good * used, 'People get used to good things'); for (const { good: g, share } of wants(s, T)) add(Math.round(14 * share - 10), share > .7 ? `${GOODS[g].name} for everyone` : `Not enough ${GOODS[g].name.toLowerCase()}`);
    const room = homes(s, T); if (T.people > room) add(-Math.min(30, 6 + (T.people - room) * 3), 'Not enough homes'); if (T.goods.food <= 0) add(-25, 'Hunger'); else if (T.goods.food > eaten(s, T) * 6) add(6, 'Full stores of food'); if (T.cold) add(-14, 'No wood for the fires'); if (T.halt) add(-10, T.halt.feel);
    return why.sort((a, b) => Math.abs(b.by) - Math.abs(a.by));
});
export const spirits = (s, T) => clamp(Math.round(feelings(s, T).reduce((n, w) => n + w.by, 0)), 0, 100);

/* ---------- who works where ---------- */

// How much one more unit of each good is worth just now; the steward and the advice both use it.
export function worth(s, T) {
    const r = rates(s, T), year4 = yearFood(s, T), out = {}, want = s.wants || {};
    for (const g of goodsOf(s.age)) { const have = T.goods[g] || 0, room = Math.max(1, cap(s, T, g)); let w = clamp(1.25 - have / room * 1.2, .04, 1.25); if (want[g] && have < want[g]) w += 1.3; else if (have > room * .985) w = 0; /* a full store needs nobody */ if (g === 'food') { const last = have + year4; w = have < eaten(s, T) * 1.2 && r.food.net < 0 ? 9 : last < 0 ? 4.5 : last < T.people * 1.5 ? 2 : .35; if (have > room * .97 && r.food.net > 0) w = .02; } if (g === 'wood' && !winter(s) && have < T.people * .6) w += .6; out[g] = w; }
    return out;
}
// In the first two ages the steward lets a well filled store run down a little, and sends people to other work.
const plenty = (s, T) => s.age > 2 || T.id || s.wants?.food > T.goods.food ? 1 : clamp(1.75 - (T.goods.food || 0) / Math.max(1, cap(s, T, 'food')) * 1.25, .35, 1);
// Hand out the people: first where the player has asked for a number, then, if the steward is on, wherever one more helps most.
export function assign(s, T, always = true) {
    const able = T.places.filter(p => usable(s, p) && slots(s, p)), feeds = p => build(p).makes?.food ? 0 : 1, was = T.places.map(p => p.work); if (T.steward) { worth(s, T); power(s, T); } let left = Math.max(0, T.people - (T.away || 0) - (T.guard?.n || 0)); for (const p of T.places) p.work = 0;
    for (const p of able.filter(p => p.want !== null && p.want !== undefined).sort((a, b) => feeds(a) - feeds(b))) { p.work = Math.min(p.want, slots(s, p), left); left -= p.work; }
    // What people eat is worth bringing home also when the store is full: otherwise food swings up and down.
    if (T.steward) { let guard = 0, table = able.reduce((n, p) => n + (p.work ? output(s, T, p, p.work).makes.food || 0 : 0), 0); const mouths = eaten(s, T) * plenty(s, T), w0 = worth(s, T), base = { ...w0 }, got = {}, each = new Map(able.map(p => [p, output(s, T, p, 1)]));
        while (left > 0 && guard++ < 400) { let best = null, top = .03; for (const p of able) { if (p.want !== null && p.want !== undefined || p.work >= slots(s, p)) continue; const o = each.get(p), B = build(p); let v = o.ideas * .95 + (B.helps ? .8 : 0) + (B.serves || 0); for (const g in o.makes) v += o.makes[g] * (g === 'food' && table < mouths ? Math.max(base.food, 1.1) : base[g]) / (1 + (got[g] || 0) * (g === 'food' ? .12 : .16)) * (g === 'coin' ? .8 : 1); for (const g in o.uses) v -= o.uses[g] * (T.goods[g] > 6 ? .25 : 3) * Math.max(.3, base[g] || .5); if (v > top) { top = v; best = p; } } if (!best) break; best.work++; left--; const o = each.get(best); for (const g in o.makes) got[g] = (got[g] || 0) + o.makes[g]; table += o.makes.food || 0; } }
    if (always || s.t % 30 === T.id % 10 || T.places.some((p, i) => p.work !== was[i])) touch(s);
}

command('work', { can: (s, c) => { const T = town(s, c), p = place(T, c.place); if (!p || !slots(s, p)) return [{ text: 'Nobody works here.' }]; if (!usable(s, p)) return [build(p).needs && !s.tech.done[build(p).needs] ? { text: 'Your people do not know how yet.', show: { tech: build(p).needs } } : { text: 'It is not finished yet.' }]; if (c.n > slots(s, p)) return [{ text: `There is room for ${slots(s, p)} here.` }]; const spare = free(T) + T.places.reduce((n, q) => n + (q !== p && T.steward && (q.want === null || q.want === undefined) ? q.work : 0), 0); return c.n > p.work + spare ? [{ text: T.steward ? 'Everyone else is where you put them.' : 'Everyone is busy.', show: { busy: true } }] : []; }, act: (s, c) => { const T = town(s, c), p = place(T, c.place); p.want = c.n === null ? null : Math.max(0, c.n); assign(s, T); } });
command('steward', { act: (s, c) => { const T = town(s, c); T.steward = c.on; if (!c.on) for (const p of T.places) if (slots(s, p)) p.want = p.work; if (c.on && c.all) for (const p of T.places) p.want = null; assign(s, T); } });

/* ---------- building ---------- */

export const sites = T => T.places.filter(p => p.built < 1 || p.next);
export const limit = (s, kind) => { const B = BUILDS[kind]; return B.unique ? 1 : B.limit ? B.limit + Math.round(sum(s, `limit@${B.line}`)) : 99; };
// How many places of its line are taken, as the limit counts them.
const taken = (s, T, kind) => { const B = BUILDS[kind]; return T.places.filter(p => build(p).line === B.line && (p.kind === kind || !B.unique) && !build(p).wild).length; };
export const atLimit = (s, T, kind) => taken(s, T, kind) >= limit(s, kind);
// The older building here that grows into this kind, where a second one beside it makes no sense or has no room. It is turned into the new one; nothing else is put up.
// A building here that can become this one.
export const older = (T, kind) => T.places.find(p => leadsTo(p.kind, kind) && !p.next);
export function elder(s, T, kind) { const B = BUILDS[kind]; if (B.unique && T.places.some(p => p.kind === kind || p.next?.kind === kind) || !(B.unique || B.ring || B.line === 'hearth' || taken(s, T, kind) >= limit(s, kind))) return null; const old = T.places.filter(p => leadsTo((p.next || p).kind, kind)); return old.find(p => working(p) && !p.next) || old[0] || null; }
// What this place can become: now, and later with an idea that is still missing. A step that has been overtaken is left out.
export function becomes(s, T, p) { const all = Object.keys(BUILDS).filter(k => BUILDS[k].age <= s.age && fits(BUILDS[k], T) && leadsTo(p.kind, k)), now = all.filter(k => open(s, k)); return { now: now.filter(k => !now.some(n => leadsTo(k, n))), later: all.filter(k => !now.includes(k) && !shut(s, k) && !now.some(n => leadsTo(k, n)) && BUILDS[k].from.some(f => f === p.kind || now.includes(f))) }; }
const need = (s, T, kind) => { const B = BUILDS[kind]; if (!B || B.wild) return [{ text: 'That cannot be built.' }]; if (B.age > s.age) return [{ text: 'That belongs to a later age.' }]; if (!fits(B, T)) return [{ text: T.body === 'earth' ? 'That is for other worlds.' : 'That is for Earth.' }]; if (shut(s, kind)) return [{ text: shut(s, kind) }]; if (!open(s, kind)) return [{ text: 'Your people do not know how yet.', show: { opens: kind } }]; if (B.grown && !T.places.some(p => B.from.includes(p.kind) && p.built >= 1)) return [{ text: `First: ${BUILDS[B.from[0]].name}.`, show: { build: B.from[0] } }]; return []; };
command('build', {
    can: (s, c) => { const T = town(s, c), B = BUILDS[c.kind], no = need(s, T, c.kind); if (no.length) return no; const n = taken(s, T, c.kind), most = limit(s, c.kind), out = [];
        if (B.unique && T.places.some(p => p.kind === c.kind || p.next?.kind === c.kind)) return [{ text: T.places.some(p => p.kind === c.kind && p.built >= 1) ? 'You have one, and one is enough.' : 'The builders are at it already.', show: { kind: c.kind } }]; const old = elder(s, T, c.kind); if (old) return [{ text: `Turn the ${build(old).name.toLowerCase()} into this. You need no second one.`, show: { upgrade: c.kind } }]; if (n >= most) out.push({ text: `You can have ${most} of these for now.`, show: B.more_ ? { tech: B.more_ } : undefined }); else if (B.on && !spotsFor(s, T, c.kind).length) return [{ text: `There is no free place for another: it has to stand on ${BUILDS[B.on].the || BUILDS[B.on].name.toLowerCase()}.` }]; out.push(...missing(s, T, costOf(s, c.kind, T))); if (c.x !== undefined) { const p = siteProblem(s, T, c.kind, c.x, c.z); if (p) out.push({ text: p, spot: true }); } else if (!out.length && !roomFor(s, T, c.kind)) out.push(noRoom(s, T, c.kind)); return out; },
    act: (s, c) => { const T = town(s, c), B = BUILDS[c.kind], cost = costOf(s, c.kind, T), at = c.x === undefined ? siteFor(s, T, c.kind) : c; if (!at) return null; for (const g in cost) T.goods[g] -= cost[g]; let spare = 0; if (B.on) { const p = T.places.find(p => p.kind === B.on && !p.hidden && cells(c.kind, at.x, at.z).some(([i, j]) => covers(p, i, j))); if (p) { spare = p; T.places.splice(T.places.indexOf(p), 1); } } const p = { id: T.nextId++, kind: c.kind, x: at.x, z: at.z, turn: c.turn || 0, work: 0, want: null, built: 0, fed: 1, paid: cost, ...(spare ? { was: spare.kind } : {}) }; T.places.push(p); news(s, { type: 'start', place: p.id, town: T.id }); return p.id; }
});
command('upgrade', {
    can: (s, c) => { const T = town(s, c), p = place(T, c.place), no = need(s, T, c.to); if (!p) return [{ text: 'It is gone.' }]; if (no.length) return no; if (!working(p) || p.next) return [{ text: 'Builders are at work there already.' }]; if (!leadsTo(p.kind, c.to)) return [{ text: 'That cannot be turned into this.' }]; if (BUILDS[c.to].unique && T.places.some(q => q.kind === c.to || q.next?.kind === c.to)) return [{ text: 'You have one, and one is enough.', show: { kind: c.to } }]; return missing(s, T, upgradeCost(s, p, c.to, T)); },
    act: (s, c) => { const T = town(s, c), p = place(T, c.place), cost = upgradeCost(s, p, c.to, T); for (const g in cost) T.goods[g] -= cost[g]; p.next = { kind: c.to, done: 0, paid: cost }; news(s, { type: 'start', place: p.id, town: T.id }); }
});
command('remove', { can: (s, c) => { const p = place(town(s, c), c.place); return !p || build(p).wild || build(p).line === 'hearth' ? [{ text: 'This stays.' }] : []; }, act: (s, c) => { const T = town(s, c), p = place(T, c.place), give = (paid, k) => { const now = nowGoods(paid || {}, s.age); for (const g in now) T.goods[g] = (T.goods[g] || 0) + Math.floor(now[g] * k); }; give(p.paid, p.built < 1 && !p.broken ? 1 : .5); give(p.next?.paid, 1); /* also above the room of the store: that runs down by itself */ T.places.splice(T.places.indexOf(p), 1); if (p.was) T.places.push({ id: T.nextId++, kind: p.was, x: p.x, z: p.z, turn: 0, work: 0, want: null, built: 1, fed: 1 }); assign(s, T); news(s, { type: 'gone', town: T.id }); } });
command('close', { act: (s, c) => { const T = town(s, c), p = place(T, c.place); p.closed = c.on; assign(s, T); } });

/* ---------- every second ---------- */

export const leastPeople = (s, T) => T?.id ? 4 : [6, 14, 20, 24, 28, 32, 36, 40][s.age - 1];
// Seconds until one more person comes, or why nobody does: { wait } or { why, show }.
export const growth = kept((s, T) => {
    if (T.halt) return { rate: 0, why: T.halt.why, show: T.halt.show }; // no air or no power for more
    const room = homes(s, T) - T.people; if (T.goods.food <= 0) return { rate: 0, why: 'There is no food.', show: { good: 'food' } }; if (T.people >= most(s, T)) return { rate: 0, full: true, why: `${build(T.places.find(p => build(p).line === 'hearth')).name}: it can bring ${most(s, T)} people together, and no more.${s.age === 1 && !T.id ? ' In the next age a real town can grow.' : ''}`, show: s.age === 1 && !T.id ? { tab: 'turn' } : { line: 'hearth' } }; if (room <= 0) return { rate: 0, why: 'There is no home for anyone new.', show: { line: 'home' } }; if (T.cold) return { rate: 0, why: 'It is too cold without wood.', show: { good: 'wood' } }; if (rates(s, T).food.net < 0 && T.goods.food < eaten(s, T) * 1.5) return { rate: 0, why: 'Food is running low.', show: { good: 'food' } };
    const smoke = s.age > 1 ? 1 : T.people < 8 ? 3.4 : T.people < 12 ? 2 : T.people < 20 ? 1.4 : 1; // a new fire draws those who wander about: nobody should sit and wait in the first minutes
    const k = .5 * smoke * Math.sqrt(T.people / 8) * (.6 + T.spirits / 125) * (1 + sum(s, 'grow')) * (T.body === 'earth' ? 1 : .35) / s.pace ** .5; return { rate: k / SEASON, wait: SEASON / k };
});
// How it is told who came and who is lost: names are put in by sim/folk.js.
export const tellers = { come: (s, T, n, why) => why, go: (s, T, n, why) => why };
function arrive(s, T, n = 1, why) { T.people += n; T.grown = 0; T.born = (T.born || 0) + n; why = tellers.come(s, T, n, why); news(s, { type: 'person', n, why, town: T.id }); assign(s, T); }
export function leave(s, T, n, why) { n = Math.min(n, T.people - leastPeople(s, T)); if (n <= 0) return 0; T.people -= n; if (s.hold && s.age < 2) s.tally.lwlost = (s.tally.lwlost || 0) + n; why = tellers.go(s, T, n, why); news(s, { type: 'lost', n, why, town: T.id }); assign(s, T); return n; }
export const join = arrive;
export function finish(s, T, p) { if (p.next) { p.paid = p.next.paid; p.kind = p.next.kind; delete p.next; } p.built = 1; news(s, { type: p.broken ? 'mended' : 'built', place: p.id, kind: p.kind, town: T.id }); delete p.broken; if (!s.first[p.kind]) { s.first[p.kind] = s.t; if (build(p).unique) remember(s, `${s.name} finished the ${/^The /.test(build(p).name) ? build(p).name.slice(4) : build(p).name[0].toLowerCase() + build(p).name.slice(1)}.`, 'build'); } }

everySecond(20, s => { for (const T of s.towns) {
    const r = rates(s, T), edge = T.edge ||= {}; let stir = false;
    for (const g of goodsOf(s.age)) { const room = cap(s, T, g), was = T.goods[g] || 0; let v = was + r[g].net / SEASON; if (T.id === 0 && r[g].make) s.tally[`made.${g}`] = (s.tally[`made.${g}`] || 0) + r[g].make / SEASON; if (v < 0) v = 0; if (v > room) v = Math.max(room, was - 1); T.goods[g] = v; const state = v <= 0 ? 0 : v >= room ? 2 : 1; if (edge[g] !== state) { if (state === 2 && edge[g] !== undefined) news(s, { type: 'full', good: g, town: T.id }); if (state === 0 && g === 'food' && edge[g] !== undefined) news(s, { type: 'hunger', town: T.id }); edge[g] = state; stir = true; } }
    // A workshop with nothing to work on slows down; it looks again every five seconds.
    if (s.t % 5 === 0) for (const p of T.places) { const uses = build(p).uses && nowGoods(build(p).uses, s.age); if (!uses || !p.work) { p.fed = 1; continue; } let fed = 1; for (const g in uses) if ((T.goods[g] || 0) < uses[g] * p.work / SEASON * 5) fed = Math.min(fed, clamp(r[g].make / Math.max(.01, r[g].use / Math.max(.05, p.fed)), 0, 1)); fed = Math.round(fed * 20) / 20; if (Math.abs(fed - p.fed) > .04) { p.fed = fed; stir = true; } }
    const cold = burnt(s, T) > 0 && T.goods.wood <= 0; if (cold !== !!T.cold) { T.cold = cold; stir = true; if (cold) news(s, { type: 'cold', town: T.id }); }
    // Builders: so many crews, the oldest sites first.
    let hands = crews(s), done = false; for (const p of T.places) { if (!hands) break; const job = p.next || (p.built < 1 ? p : null); if (!job) continue; hands--; const t = buildTime(s, p.next ? p.next.kind : p.kind) / helping(T); if (p.next) p.next.done = Math.min(1, p.next.done + 1 / t); else p.built = Math.min(1, p.built + 1 / t); if ((p.next ? p.next.done : p.built) >= 1 - 1e-9) { finish(s, T, p); done = true; } }
    if (done) { stir = true; assign(s, T); }
    // More people, or fewer.
    const g = growth(s, T); T.grown = (T.grown || 0) + g.rate; if (T.grown >= 1) arrive(s, T); if (T.people < leastPeople(s, T) && s.t % 25 === 0) arrive(s, T, 1, T.id ? 'A new settler has landed.' : 'A family saw your fire and has come to stay.');
    if (T.goods.food <= 0) { T.hungry = (T.hungry || 0) + 1; if (T.hungry % 30 === 0) leave(s, T, 1, 'Someone has left to look for food.'); } else T.hungry = 0;
    if (s.t % 3 === 0) { const to = spirits(s, T); if (to !== T.spirits) { T.spirits += Math.sign(to - T.spirits); stir = true; } } if (stir) touch(s); if (s.t % 10 === T.id % 10 && T.steward) assign(s, T, false);
} });

export function newTown(s, { body = 'earth', name, site, seed, people }) {
    const T = { id: s.towns.length, body, name, site, seed, people, spirits: 60, steward: true, goods: {}, places: [], nextId: 1, grown: 0 }; s.towns.push(T); const L = land(T), later = { copper: 2, clay: 2, iron: 3, coal: 5, oilseep: 6 };
    for (const p of L.spots) if (BUILDS[p.kind]) T.places.push({ id: T.nextId++, kind: p.kind, x: p.x, z: p.z, turn: 0, work: 0, want: null, built: 1, fed: 1, ...(later[p.kind] > s.age ? { hidden: later[p.kind] } : {}) }); for (const g in GOODS) T.goods[g] = 0; return T;
}
