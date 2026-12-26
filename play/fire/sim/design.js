// Ready-made rockets, and "Fix it for me": the cheapest rocket out of the parts at hand that does the job, checked by flying it in the simulator.
//   bestDesign(M, open, { extra, want, like })   M: a mission · open: ids of parts that may be used → a design that works, or null
//   costOfDesign(design) → goods for the whole rocket, full of fuel · verdict(design, M, extra) → what the workshop says about it
import { PARTS, TANKS, ENGINES, BOOSTERS } from '../data/parts.js';
import { craftOf, massOf, lift, reach, tryOut, G0 } from './flight.js';

const WORTH = { alloys: 1, fuel: .55, electronics: 1.9, wares: .8, uranium: 5, helium: 6, coin: .5 }, worth = c => Object.entries(c).reduce((a, [g, n]) => a + n * (WORTH[g] ?? 1), 0);
const add = (into, c, n = 1) => { for (const g in c) into[g] = (into[g] || 0) + c[g] * n; return into; };
export function costOfDesign(D, share = 1) {
    const c = {}, one = (id, n = 1) => { const P = PARTS[id]; if (!P) return; add(c, P.cost, n); if (P.fill) add(c, { fuel: P.fill }, n); }; one(D.payload); for (const st of D.stages) { st.tanks.forEach(t => one(t)); one(st.engine, st.n || 1); if (st.boosters) one(st.boosters, st.boostersN || 2); } for (const x of D.extras || []) if (x !== 'p_port') one(x); else { one(x); add(c, { fuel: 40 }); } for (const g in c) c[g] = Math.max(1, Math.round(c[g] * share)); return c;
}
export const heightOf = D => { const P = PARTS[D.payload]; return P.h + D.stages.reduce((a, st) => a + st.tanks.reduce((b, t) => b + PARTS[t].h, 0) + PARTS[st.engine].h * .8, 0) + (P.bare ? 0 : 3); };
// What the way takes in m/s, roughly: the exact answer comes from the simulator.
const NEED = { hop: 2700, up: 9600, raise: 2500, circle: 1500, reach: 3150, catch: 840, brake: 95, entry: 0, dock: 20, land: 0 };
export function needFor(M, extra = 0) { let n = 0; for (const L of M.legs) n += L.do === 'away' ? Math.sqrt((L.fast * (1 + extra)) ** 2 + 1.217e8) - 7800 : L.do === 'raise' && L.h > 1e8 ? 3150 : NEED[L.do] || 0; return n; }
// How much of that the payload can do with its own engine, after what it needs for landing.
function own(M) { const P = PARTS[M.payload], o = P.own; if (!o || o.thrust / P.mass < .5 && !M.arrive) return 0; if (M.legs.some(l => l.do === 'catch')) return Math.max(0, o.isp * G0 * Math.log(P.mass / (P.mass - o.fuel)) - 2150); if (M.id === 'relay' || M.id === 'sunshade') return o.isp * G0 * Math.log(P.mass / (P.mass - o.fuel)) - 80; return 0; }

const TRY = [1, 2, 3, 4, 5, 6, 7, 9];
function search(M, open, need, { stages: most = 3, port } = {}) {
    const P = PARTS[M.payload], X = extrasFor(open, port), base = M.kit?.mass || P.mass, xm = (X.includes('p_brain') ? .2 : 0) + (X.includes('p_port') ? .5 : 0), T = TANKS.filter(t => open.has(t)), E = ENGINES.filter(e => open.has(e)), B = [null, ...BOOSTERS.filter(b => open.has(b))], nose = P.bare ? 0 : .15 + base * .06; let front = [{ m: base + xm, dv: 0, cost: 0, st: [], d: 1e9, wide: P.d }], best = null;
    const lifts = PARTS[M.payload].crew ? 1.28 : 1.22;
    for (let level = 0; level < most; level++) {
        const out = []; for (const f of front) for (const t of T) { const A = PARTS[t]; if (f.st.length && A.d < f.top - .01) continue; for (let k = 1; k <= 4; k++) { const fuel = A.fuel * k, tank = A.dry * k + .03 * fuel ** .5; for (const e of E) { const N = PARTS[e]; if (N.f1 < 20) continue; for (const n of TRY) { if (N.d * Math.sqrt(n) > A.d * 1.5 + .3) break; const dry = tank + N.mass * n, m0 = f.m + fuel + dry, dv = N.isp * G0 * Math.log(m0 / (m0 - fuel)), tw = N.f1 * n / (m0 * G0), cost = f.cost + worth(A.cost) * k + A.fill * .55 * k + worth(N.cost) * n, h = (f.h || 0) + A.h * k + N.h; if (h > 14 * A.d + 18) continue;
            const st = { tanks: Array(k).fill(t), engine: e, n };
            // as an upper stage
            if (tw > (f.dv + dv > 6500 ? .85 : f.dv > 0 || M.legs.length > 1 ? .5 : .75) && dv > 900) out.push({ m: m0, dv: f.dv + dv, cost, st: [st, ...f.st], top: A.d, h });
            // as the first
            if (N.f0 > 100) for (const b of B) for (const bn of b ? [2, 4] : [0]) { const O = b && PARTS[b]; if (b === 'p_candle2' && A.d < 5) continue; const extra = .4, m = m0 + extra + nose + (O ? (O.fuel + O.dry) * bn : 0), up = (N.f0 * n + (O ? O.f0 * bn : 0)) / (m * G0); if (up < lifts || N.f0 * n / (m * G0) < (O ? .35 : 1)) continue; let d1; if (O) { const q = O.f1 * bn / (O.isp * G0), kk = N.f1 * n / (N.isp * G0), time = Math.min(O.fuel * bn / q, fuel / kk), burnt = (q + kk) * time; d1 = (O.f1 * bn + N.f1 * n) / (q + kk) * Math.log(m / (m - burnt)); const m2 = m - burnt - O.dry * bn, rest = fuel - kk * time; if (rest > 0) d1 += N.isp * G0 * Math.log(m2 / (m2 - rest)); } else d1 = N.isp * G0 * Math.log(m / (m - fuel)); if (O && O.fuel * bn / (O.f1 * bn / (O.isp * G0)) < 20) continue; const all = f.dv + d1, c = cost + (O ? worth(O.cost) * bn : 0); if (all >= need && (!best || c < best.cost)) best = { cost: c, dv: all, st: [b ? { ...st, boosters: b, boostersN: bn } : st, ...f.st] }; }
        } } } } front = prune(out); if (!front.length) break;
    } return best && { stages: best.st, dv: best.dv };
}
// Only those worth building on: nobody else is lighter, stronger and cheaper.
function prune(list) { const box = new Map(); for (const c of list) { const k = `${Math.round(c.dv / 350)}|${Math.round(Math.log(c.m) * 5)}|${c.top}`, b = box.get(k); if (!b || c.cost < b.cost) box.set(k, c); } const all = [...box.values()].sort((a, b) => a.cost - b.cost), keep = []; for (const c of all) { if (!keep.some(k => k.cost <= c.cost && k.m <= c.m && k.dv >= c.dv && k.top <= c.top)) keep.push(c); if (keep.length > 150) break; } return keep; }
export const extrasFor = (open, port) => ['p_fins', 'p_brain', ...(port && open.has('p_port') ? ['p_port'] : []), ...(open.has('p_flyback') ? ['p_flyback'] : [])].filter(x => open.has(x));
const known = new Map();
export function bestDesign(M, open, { extra = 0, port = false, spare = 260 } = {}) {
    const O = open instanceof Set ? open : new Set(open), key = [M.id, Math.round(extra * 20), port, spare, ...[...O].sort()].join(); if (known.has(key)) return known.get(key); let out = null;
    if (!M.payload || !O.has(M.payload)) return null; if (M.orbit) { out = { name: M.name, payload: M.payload, stages: [], extras: O.has('p_sail') ? ['p_sail'] : [] }; known.set(key, out); return out; }
    if (M.legs[0].do === 'hop') { const e = O.has('p_spark') ? 'p_spark' : ENGINES.find(x => O.has(x)); out = { name: M.name, payload: M.payload, stages: [{ tanks: ['p_tank1'], engine: e, n: 1 }], extras: O.has('p_fins') ? ['p_fins'] : [] }; known.set(key, out); return out; }
    let need = needFor(M, extra) - own(M) + spare; for (let i = 0; i < 10; i++) { const f = search(M, O, need, { port }); if (!f) break; const D = { name: M.name, payload: M.payload, stages: f.stages, extras: extrasFor(O, port) }, r = tryOut(D, M, extra); if (r.ok && r.spare >= spare * .85) { out = D; break; } need += r.ok ? spare * .6 : r.why === 'fuel' || r.why === 'miss' ? Math.min(1500, 220 + Math.max(0, -r.spare || 0)) : 350; if (r.ok) out = D; }
    if (known.size > 300) known.clear(); known.set(key, out); return out;
}

// What the workshop says about a rocket, in plain words. tone: good | bad | wait
export function verdict(D, M, extra = 0) {
    const C = craftOf(D, M.kit), first = D.stages[0], up = first || M.orbit ? M.orbit ? 9 : lift(C, G0, C.nose) : 0, dv = reach(C, 0, C.nose), all = dv.reduce((a, b) => a + b, 0), need = needFor(M, extra), out = { lift: up, dv, all, need, mass: massOf(C, 0, C.nose), height: heightOf(D) }; if (!first && !M.orbit) return { ...out, ok: false, tone: 'bad', short: 'It has no engine yet', text: 'Add a tank and an engine below.' };
    if (up < 1) { const E = PARTS[first.engine]; return { ...out, ok: false, tone: 'bad', short: 'Too heavy to lift off', text: E.f0 < 1 ? `The ${E.name.toLowerCase()} pushes only in empty space. The first stage needs an engine that works in air.` : `It weighs ${Math.round(out.mass)} tonnes and its engines lift ${Math.round(out.mass * up)}. Add engines or candles below, or take fuel out.`, part: 0 }; }
    const r = tryOut(D, M, extra); out.trial = r; if (r.ok) return { ...out, ok: true, tone: r.spare < 120 ? 'wait' : 'good', short: r.spare < 120 ? 'It gets there, only just' : 'It gets there', text: r.spare < 120 ? 'In the simulator the last drops were just enough. A little more fuel would make it safer.' : `In the simulator it arrived with ${Math.round(r.spare / 10) * 10} m a second to spare.` };
    const weak = D.stages.findIndex((st, i) => i && !(PARTS[st.engine].f1 * (st.n || 1) / (massOf(C, i) * G0) > .3)); return { ...out, ok: false, tone: 'bad', short: { fuel: 'Not enough fuel', fall: 'It falls back', break: 'The air breaks it', crash: 'It crashes', miss: 'It flies past', heat: 'It burns up' }[r.why] || 'It does not get there', text: r.text + (up < 1.12 ? ' It rises so slowly that most of the fuel goes into standing still. More push at the start helps.' : weak > 0 ? ` Stage ${weak + 1} is too weak for what it carries.` : ''), part: weak > 0 ? weak : undefined };
}
