// One flight, from the pad to the end, in two dimensions and with the real sums: thrust and weight, thin and thick air, stages that fall away, orbits as Kepler drew them.
// Nothing here knows the page or the picture. The same rules fly for a player's thumb, for the autopilot, and in the engineers' computer, where a whole flight takes a few thousandths of a second.
//
//   const F = newFlight(design, mission, { seed, part, craft, extra, faults, near })     the state of a flight: plain data, see SHAPE below
//   tick(F, seconds)         that many seconds of the player's time pass (F.rate says how many seconds of the flight that is)
//   fly(F)                   the autopilot flies it to the end at once → F
//   tryOut(design, mission)  what the simulator says: { ok, why, left (m/s to spare), text, time }
//   want(F)                  what the autopilot would do now: { nose, throttle, stage, chute }: also the green mark that a player follows
//   F.auto = true | false · steer(F, nose) · power(F, 0–1) · drop(F) next stage · chute(F) · skip(F) on to the next mark
//   line(F, n)               the path ahead: [[x, y], …] in metres from the middle of the body
//   hint(F)                  one sentence for the player
//
// SHAPE. x, y (m, from the middle of the body, the pad is at the top, flying goes clockwise), vx, vy. h height, up and along: speeds. nose: 0 away from the ground, π/2 along. phase: pad count up orbit coast dock entry down landed lost home.
import { BODIES } from '../data/bodies.js';
import { PARTS } from '../data/parts.js';

export const G0 = 9.80665; const { PI, abs, acos, atan2, cos, cosh, exp, hypot, log, max, min, sign, sin, sinh, sqrt } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, TAU = PI * 2;
const turnBy = (a, b) => { let d = (b - a) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };
export const DEEP = 1.4e8;      // metres: how far out the picture of an orbit is still drawn for the way to other planets

/* ---------- the rocket ---------- */

// Every stage as numbers, from the lowest to the payload: { fuel, full, dry, f0, f1, isp, n, side }
export function craftOf(design, kit = null) {
    const P = PARTS[design.payload], X = new Set(design.extras || []), out = design.stages.map((st, i) => {
        const E = PARTS[st.engine], n = st.n || 1, T = st.tanks.map(t => PARTS[t]), fuel = T.reduce((a, t) => a + t.fuel, 0), B = i === 0 && st.boosters && PARTS[st.boosters], bn = B ? st.boostersN || 2 : 0;
        return { fuel, full: fuel, dry: T.reduce((a, t) => a + t.dry, 0) + E.mass * n + (i === 0 && X.has('p_fins') ? PARTS.p_fins.mass : 0) + (i === 0 && X.has('p_flyback') ? PARTS.p_flyback.mass * T.length : 0) + .03 * fuel ** .5, f0: E.f0 * n, f1: E.f1 * n, isp: E.isp, n, keep: i === 0 && X.has('p_flyback') ? .07 * fuel : 0, d: max(...T.map(t => t.d)), side: B ? { n: bn, fuel: B.fuel * bn, full: B.fuel * bn, dry: B.dry * bn, f0: B.f0 * bn, f1: B.f1 * bn, isp: B.isp, d: B.d } : null };
    });
    const own = kit?.own || P.own, mass = kit?.mass || P.mass, top = { payload: true, fuel: own?.fuel || 0, full: own?.fuel || 0, dry: mass - (own?.fuel || 0) + (X.has('p_brain') ? .2 : 0) + (X.has('p_port') ? .5 : 0) + (X.has('p_sail') ? 3 : 0), f0: own ? own.thrust * .7 : 0, f1: own?.thrust || 0, isp: own?.isp || 0, n: own ? 1 : 0, keep: 0, d: P.d, side: null };
    out.push(top); out.nose = P.bare ? 0 : .15 + mass * .06; return out;
}
export const massOf = (C, from = 0, nose = 0) => { let m = nose; for (let i = from; i < C.length; i++) m += C[i].fuel + C[i].dry + (C[i].side ? C[i].side.fuel + C[i].side.dry : 0); return m; };
const flow = S => S.f1 / (S.isp * G0);          // tonnes a second at full thrust
// How far each stage can push, m/s: what is left in it, with everything above it on its back.
export function reach(C, from = 0, nose = 0) {
    const out = []; for (let i = 0; i < C.length; i++) { if (i < from) { out.push(0); continue; } const S = C[i]; let dv = 0, m = massOf(C, i, i <= 1 ? nose : 0); if (S.side && S.side.fuel > 0) { const q = flow(S.side), k = flow(S), t = min(S.side.fuel / q, (S.fuel - S.keep) / k), burnt = (q + k) * t; dv += (S.side.f1 + S.f1) / (q + k) * log(m / (m - burnt)); m -= burnt + S.side.dry; const rest = S.fuel - S.keep - k * t; if (rest > 0) dv += S.isp * G0 * log(m / (m - rest)); } else if (S.fuel > S.keep && S.isp) dv = S.isp * G0 * log(m / (m - S.fuel + S.keep)); out.push(dv); } return out;
}
export const lift = (C, g = G0, nose = 0) => { const S = C[0]; return (S.f0 + (S.side ? S.side.f0 : 0)) / (massOf(C, 0, nose) * g); };

/* ---------- orbits ---------- */

// The path of something that only falls: { a, e, p, peri, apo (from the middle), w: the angle of the lowest point, from the top, clockwise; turn: 1 clockwise }
export function orbitOf(F) {
    const r = hypot(F.x, F.y), v2 = F.vx ** 2 + F.vy ** 2, mu = F.mu, h = F.y * F.vx - F.x * F.vy, E = v2 / 2 - mu / r, rv = F.x * F.vx + F.y * F.vy, ex = ((v2 - mu / r) * F.x - rv * F.vx) / mu, ey = ((v2 - mu / r) * F.y - rv * F.vy) / mu, e = hypot(ex, ey), p = h * h / mu, a = abs(E) < 1e-6 ? Infinity : -mu / (2 * E);
    return { a, e, p, h, peri: p / (1 + e), apo: e < 1 ? p / (1 - e) : Infinity, w: atan2(ex, ey), turn: h >= 0 ? 1 : -1, E };
}
// Where it is after dt seconds of falling (universal variables; works for closed and open paths).
export function coast(F, dt) {
    if (!dt) return; const mu = F.mu, k = sqrt(mu), r0 = hypot(F.x, F.y), vr = (F.x * F.vx + F.y * F.vy) / r0, al = 2 / r0 - (F.vx ** 2 + F.vy ** 2) / mu; let X = al > 1e-12 ? k * dt * al : sign(dt) * sqrt(max(0, 2 * mu * abs(dt) / r0)) ** .5 || 1;
    if (al < -1e-12) { const a = 1 / al; X = sign(dt) * sqrt(-a) * log(max(1.0001, (-2 * mu * al * dt) / (r0 * vr + sign(dt) * sqrt(-mu * a) * (1 - r0 * al)))); }
    const C = z => z > 1e-6 ? (1 - cos(sqrt(z))) / z : z < -1e-6 ? (cosh(sqrt(-z)) - 1) / -z : .5, S = z => z > 1e-6 ? (sqrt(z) - sin(sqrt(z))) / sqrt(z) ** 3 : z < -1e-6 ? (sinh(sqrt(-z)) - sqrt(-z)) / sqrt(-z) ** 3 : 1 / 6;
    for (let i = 0; i < 40; i++) { const z = al * X * X, c = C(z), s = S(z), f = r0 * vr / k * X * X * c + (1 - al * r0) * X ** 3 * s + r0 * X - k * dt, d = r0 * vr / k * X * (1 - z * s) + (1 - al * r0) * X * X * c + r0, step = f / d; X -= step; if (abs(step) < 1e-6 * max(1, abs(X))) break; }
    const z = al * X * X, c = C(z), s = S(z), f = 1 - X * X / r0 * c, g = dt - X ** 3 / k * s, x = f * F.x + g * F.vx, y = f * F.y + g * F.vy, r = hypot(x, y), fd = k / (r * r0) * (z * s - 1) * X, gd = 1 - X * X / r * c, vx = fd * F.x + gd * F.vx, vy = fd * F.y + gd * F.vy; F.x = x; F.y = y; F.vx = vx; F.vy = vy;
}
const angle = F => atan2(F.x, F.y);                                      // from the top, clockwise
// Seconds until the path comes to that angle (closed paths; for open ones until the lowest point).
export function timeTo(F, to) {
    const o = orbitOf(F), nu = A => turnBy(o.w, A) * o.turn, mean = v => { if (o.e < 1) { const E = 2 * atan2(sqrt(1 - o.e) * sin(v / 2), sqrt(1 + o.e) * cos(v / 2)); return E - o.e * sin(E); } const H = 2 * Math.atanh(clamp(sqrt((o.e - 1) / (o.e + 1)) * Math.tan(v / 2), -.999999, .999999)); return o.e * sinh(H) - H; }, n = sqrt(F.mu / abs(o.a) ** 3); let d = mean(nu(to)) - mean(nu(angle(F))); if (o.e < 1) d = (d % TAU + TAU) % TAU; return max(0, d / n);
}
export function line(F, n = 96) {
    const o = orbitOf(F), out = [], now = turnBy(o.w, angle(F)) * o.turn, most = o.e < 1 ? TAU : 0; if (!isFinite(o.p) || o.p < 1) return [[F.x, F.y]]; const end = o.e < 1 ? now + most : acos(-1 / max(1.000001, o.e)) * .985;
    for (let i = 0; i <= n; i++) { const v = now + (end - now) * i / n, r = o.p / (1 + o.e * cos(v)); if (r <= 0 || r > DEEP * 6) break; const A = o.w + v * o.turn; if (r < F.R * .999 && i) { out.push([F.R * sin(A), F.R * cos(A)]); break; } out.push([r * sin(A), r * cos(A)]); } return out;
}

/* ---------- a new flight ---------- */

let serial = 0;
const enter = (F, body) => { const B = BODIES[body]; F.body = body; F.R = B.R; F.mu = B.mu; };
export function newFlight(design, M, { seed = 1, part = 0, craft, extra = 0, faults = [], near = false } = {}) {
    const C = craft ? JSON.parse(JSON.stringify(craft)) : craftOf(design, M.kit), P = PARTS[design.payload], B = M.from && part === 0 ? M.from : part ? M.to : 'earth', legs = (part ? M.arrive : M.legs).map(l => ({ ...l })), F = {
        id: ++serial, seed, name: design.name, mission: M.id, design, crew: !!P.crew, part, body: '', phase: 'pad', leg: 0, legs, t: 0, count: 4, x: 0, y: 0, vx: 0, vy: 0, h: 0, up: 0, along: 0, way: 0, nose: 0, aim: 0, throttle: 0, fuel: 1, air: 1, heat: 0, stress: 0, load: 0, stage: 0, boosters: !!C[0].side, fairing: !P.bare && !part, legsOut: 0, legs_: 0, chute: 0, panels: 0, peri: 0, apo: 0, rate: 1, fast: 1, warp: 1, auto: true, hand: false, craft: C, cap: C.nose ?? 0, extra, faults: faults.map(f => ({ ...f })), near, brain: (design.extras || []).includes('p_brain'), fins: (design.extras || []).includes('p_fins'), port: (design.extras || []).includes('p_port'), shield: M.kit?.shield || P.shield || 0, spent: 0, news: [], tells: [], over: null, look: 'ship', goal: null, mark: null, dock: null, burnt: 0
    };
    delete C.nose; enter(F, B); F.y = F.R; F.fairing = F.fairing && F.cap > 0; if (M.orbit && !part) { F.y += M.orbit; F.vx = sqrt(F.mu / F.y); F.count = 0; F.fairing = false; F.stage = F.craft.length - 1; } begin(F); see(F); F.left = sumLeft(F); return F;
}
const tell = (F, does, more = {}) => { F.news.push({ type: 'flight', does, body: F.body, ...more }); };
const say = (F, text) => { F.tells.push({ t: F.t, text }); if (F.tells.length > 30) F.tells.shift(); };
// Numbers that everybody reads, worked out from the place and the speed.
function see(F) {
    const r = hypot(F.x, F.y) || 1, ux = F.x / r, uy = F.y / r; F.h = r - F.R; F.up = F.vx * ux + F.vy * uy; F.along = F.vx * uy - F.vy * ux; const A = BODIES[F.body].air; F.air = A ? F.h > A.top ? 0 : exp(-max(0, F.h) / A.H) : 0; F.rho = A ? A.rho * F.air : 0; const S = F.craft[min(F.stage, F.craft.length - 1)]; F.fuel = S.full ? clamp((S.fuel - S.keep) / (S.full - S.keep), 0, 1) : 0; if (F.phase !== 'dock') { const o = orbitOf(F); F.peri = o.peri - F.R; F.apo = o.apo - F.R; }
    F.stress = F.load / (F.fins ? 7200 : 4600);
}
const sumLeft = F => reach(F.craft, F.stage, F.fairing ? F.cap : 0).reduce((a, b) => a + b, 0);
const engine = F => F.craft[F.stage], push = (F, p = 0) => { const S = engine(F); if (!S || F.lag > 0) return 0; let f = S.fuel > S.keep || S.keep && S.fuel > 0 && F.over ? (S.f1 - (S.f1 - S.f0) * p) : 0; return f; };

/* ---------- the parts of a flight, one after the other ---------- */

const leg = F => F.legs[F.leg], KM = 1e3;
function begin(F) {
    const L = leg(F); if (!L) return; F.goal = null; F.mark = null; F.burn = 0; F.skip = false; F.grip = 0; L.t0 = F.t; const B = BODIES[F.body];
    if (L.do === 'hop' || L.do === 'up') { F.phase = F.count > 0 ? 'pad' : 'up'; F.goal = L.do === 'up' ? { r: F.R + L.h, name: 'Orbit' } : { r: F.R + 1e5, name: 'Space' }; F.aim = 0; return; }
    if (['raise', 'away', 'reach', 'circle', 'brake', 'catch'].includes(L.do)) {
        if (F.part === 0 && F.port && !F.filled && F.stage < F.craft.length - 1 && L.do !== 'brake') { const S = engine(F); if (S && !S.payload) { F.filled = true; S.fuel = S.full; F.t += 5400; say(F, 'Docked at the station and filled up.'); tell(F, 'dock'); see(F); } }
        F.phase = L.do === 'catch' ? 'coast' : 'orbit'; F.throttle = 0; F.panels = F.panels || .01; const o = orbitOf(F), here = angle(F); L.need = needOf(F, L);
        if (L.do === 'circle') L.at = o.w + PI; else if (L.do === 'catch') L.at = o.w; else L.at = here + (L.do === 'brake' ? 1.9 : 1.5);
        F.goal = L.do === 'raise' ? { r: F.R + L.h, name: L.name || 'High orbit' } : L.do === 'reach' ? { r: BODIES.moon.dist * KM, a: L.at + PI, name: 'The Moon' } : L.do === 'circle' ? { r: o.apo, name: 'A round path' } : L.do === 'away' ? { out: true, name: `To ${BODIES[L.to]?.name || 'the stars'}` } : L.do === 'catch' ? { r: F.R + (B.low || 1e5) * 1.6, name: `Round ${B.name}` } : { r: F.R + 5e4, name: 'Home' }; F.mark = { a: (L.at % TAU + TAU) % TAU, on: false }; F.wait = lead(F, L).wait; L.w0 = max(60, F.wait); return;
    }
    if (L.do === 'land') { // from a low, round path down to 15 km (less where the pull is weak), falling half way round
        const low = B.low || 1e5, h0 = L.h || min(15e3, low / 5), r = F.R + h0, rl = F.R + low, dv = sqrt(F.mu / rl) * (1 - sqrt(2 * r / (r + rl))); if (F.stage < F.craft.length - 1) { F.spare = sumLeft(F); F.stage = F.craft.length - 1; F.boosters = false; if (!F.ghost) tell(F, 'stage', { stage: F.stage }); } spend(F, dv); const v = sqrt(F.mu * (2 / r - 2 / (r + rl))); F.x = 0; F.y = r; F.vx = v; F.vy = 0; F.phase = 'down'; F.nose = -PI / 2; F.aim = F.nose; F.throttle = 0; F.t += L.after ? 3600 : 0; F.way = 0; F.legs_ = .01; F.fairing = false; see(F); L.g = F.mu / F.R ** 2; site(F); return;
    }
    if (L.do === 'entry') { const top = B.air.top; F.spare ??= sumLeft(F); F.stage = F.craft.length - 1; F.fairing = false; F.boosters = false; if (F.part) { const r = F.R + top, v = sqrt((L.fast || 2650) ** 2 + 2 * F.mu / r), g = L.dive || .2; F.x = 0; F.y = r; F.vx = v * cos(g); F.vy = -v * sin(g); } F.phase = 'entry'; F.nose = -PI / 2; F.aim = F.nose; F.throttle = 0; F.way = 0; F.chuteOk = false; F.goal = null; see(F); return; }
    if (L.do === 'dock') { F.phase = 'dock'; F.throttle = 0; F.fairing = false; F.stage = F.craft.length - 1; F.t += 7200; F.dock = { x: 150, y: F.seed % 2 ? 16 : -14, vx: -.4, vy: 0, bumps: 0 }; F.nose = F.aim = PI / 2; F.panels = 1; }
}
// How much speed a burn needs, m/s, as if it were given in one push.
function needOf(F, L) {
    const r = hypot(F.x, F.y), v = hypot(F.vx, F.vy), o = orbitOf(F); if (L.do === 'raise' || L.do === 'reach') { const to = L.do === 'reach' ? BODIES.moon.dist * KM * .985 : F.R + L.h; return sqrt(2 * F.mu * to / (r * (r + to))) - v; } if (L.do === 'away') { const fast = L.fast * (1 + (F.extra || 0)); return sqrt(fast ** 2 + 2 * F.mu / r) - v; }
    if (L.do === 'circle') return sqrt(F.mu / o.apo) - sqrt(max(0, F.mu * (2 / o.apo - 1 / o.a))); if (L.do === 'catch') return sqrt(F.mu * (2 / o.peri - 1 / o.a)) - sqrt(F.mu / o.peri); return 90;
}
const spend = (F, dv) => { let S = engine(F); for (; S && dv > 0;) { const m = massOf(F.craft, F.stage), can = S.isp && S.fuel > S.keep ? S.isp * G0 * log(m / (m - S.fuel + S.keep)) : 0, use = min(dv, can); if (use > 0) S.fuel -= m * (1 - exp(-use / (S.isp * G0))); dv -= use; if (dv > .01) { if (F.stage >= F.craft.length - 1) break; F.stage++; S = engine(F); } } return dv <= .01; };
// Where the autopilot would come down: shown as the place to land.
function site(F) { if (F.ghost) return; const G = { ...JSON.parse(JSON.stringify({ ...F, news: [], tells: [], faults: [] })), ghost: true, auto: true, hand: false }; let n = 0; while (!G.over && G.phase === 'down' && n++ < 9000) move(G, .5); F.site = { way: G.way }; }
function next(F) {
    F.leg++; F.throttle = 0; F.burn = 0; F.skip = false; F.mark = null; if (F.leg >= F.legs.length) { F.over = { ok: true }; F.phase = ['landed', 'home'].includes(F.phase) ? F.phase : F.phase === 'dock' ? 'orbit' : F.phase; return; } begin(F);
}
const lose = (F, why, text) => { if (F.over || F.lost) return; F.lost = true; F.why = why; F.phase = 'lost'; F.throttle = 0; F.end = { t: F.t, h: F.h, v: hypot(F.vx, F.vy), along: F.along, text }; F.over = { ok: false, why, text }; if (['engine', 'booster', 'break', 'crash', 'heat'].includes(why)) tell(F, 'boom', { why }); };

/* ---------- time ---------- */

// How many seconds of the flight pass in one second of the player's.
function pace(F) {
    const L = leg(F); if (F.over) return 1; if (F.phase === 'pad' || F.phase === 'count') return 1; if (F.phase === 'dock') return 3; if (L.do === 'hop') return F.t < 8 ? 2 : F.throttle > 0 ? 4 : 7; if (F.phase === 'up') return F.t < 9 ? 2 : F.t < 45 ? 2 + (F.t - 9) / 36 * 7 : 9;
    if (F.phase === 'entry') return F.chute > 0 ? F.body === 'mars' ? 14 : F.h > 2500 ? 45 : clamp(F.h / 45, 6, 45) : F.body === 'mars' ? F.h > 6e4 ? 9 : 7 : F.h > 7e4 ? 30 : F.up < -190 && F.h < 4.4e4 ? 14 : 18; if (F.phase === 'down') { const k = sqrt(G0 / L.g) ** .5 || 1; return F.auto ? clamp(F.h / 420, 1.6, 8) * clamp(k, 1, 1.8) : clamp(F.h / 520, 1, 7) * clamp(k, 1, 1.5); }
    if (F.throttle > 0) return max(1, (F.long || 60) / 6.5); if (F.mark?.on && !L.done) return L.do === 'catch' ? 2 : 6; const w = L.w0 || 60; return F.skip || F.auto && (L.sat || 0) > 3.2 ? max(20, w / 2.4) : max(12, w / 26);
}
export function tick(F, seconds) {
    if (F.over) { F.t += seconds; if (F.phase === 'lost' && F.h > 0) fall(F, seconds); return; } if (F.phase === 'pad') return; if (F.phase === 'count') { const was = F.count; F.count -= seconds; if (was > 1.6 && F.count <= 1.6) { tell(F, 'ignite'); F.throttle = .3; } if (F.count <= 0) { F.count = 0; F.phase = 'up'; F.throttle = 1; tell(F, 'liftoff'); } return; }
    { const L = leg(F); L.sat = (L.sat || 0) + seconds; } F.rate = pace(F); F.warp = F.rate * F.fast; let dt = seconds * F.warp; const most = F.phase === 'dock' ? .1 : F.phase === 'down' ? clamp(F.h / 1500, .05, .4) : .25;
    if (falls(F)) { slide(F, dt); return; } for (let n = 0; dt > 1e-6 && n < 400 && !F.over; n++) { const d = min(dt, falls(F) ? dt : F.phase === 'entry' && F.chute ? .1 : most); if (falls(F)) { slide(F, d); break; } move(F, d); dt -= d; } F.left = sumLeft(F);
}
const falls = F => (F.phase === 'orbit' || F.phase === 'coast') && !(F.throttle > 0) && !F.over;
// Falling along the path, up to the next mark.
function slide(F, dt) {
    const L = leg(F); if (!L) return; if (L.do === 'reach' && L.done) { const stop = BODIES.moon.dist * KM - 6.0e7; let left = dt; while (left > 0) { const d = min(left, 4000); coast(F, d); F.t += d; left -= d; if (hypot(F.x, F.y) >= stop || (F.x * F.vx + F.y * F.vy) < 0) { arriveMoon(F); return; } } F.wait = 2.6e5 - (F.t - L.tb); see(F); return; }
    if (L.done) { coast(F, dt); F.t += dt; see(F); return; }
    const start = lead(F, L), w = start.wait; F.wait = w; if (w <= dt) { coast(F, w); F.t += w; see(F); hold(F); F.mark.on = true; F.skip = false; F.wait = 0; if (F.auto) { F.throttle = 1; startBurn(F); } else if (dt > w && w < 1) { const more = dt - w; coast(F, more); F.t += more; L.late = (L.late || 0) + more; if (L.late > max(240, start.half * 1.2)) { L.at += TAU; L.late = 0; F.mark.on = false; } } } else { coast(F, dt); F.t += dt; } see(F); hold(F);
}
// A long burn begins before the mark and ends as far behind it.
function lead(F, L) { const half = burnTime(F, L.need) / 2; if (F.mark.on) return { wait: 0, half }; const to = timeTo(F, L.at); const o = orbitOf(F), lap = o.e < 1 ? TAU * sqrt(o.a ** 3 / F.mu) : 0; let w = to - half * (L.do === 'away' ? .9 : 1); if (w < 0) w = lap && to > 1 && L.do !== 'circle' && !(F.t - L.t0 > 5) ? w + lap : 0; return { wait: w, half }; }
function burnTime(F, dv) { let t = 0, i = F.stage; for (; i < F.craft.length && dv > 0; i++) { const S = F.craft[i]; if (!S.isp || S.fuel <= S.keep) continue; const m = massOf(F.craft, i), ve = S.isp * G0, can = ve * log(m / (m - S.fuel + S.keep)), use = min(dv, can); t += max(m * (1 - exp(-use / ve)) / flow(S), use / 48); dv -= use; } return t / boost(F); }
// An ion engine pushes for days. The picture shows that as minutes; the sums of fuel and speed stay the same.
const boost = F => { const S = engine(F); if (!S?.f1 || F.phase === 'up' || F.phase === 'down') return 1; return max(1, 2.2 / (S.f1 / massOf(F.craft, F.stage))); };
function startBurn(F) { const L = leg(F); F.long = burnTime(F, L.need) || 30; L.v0 = F.burnt; tell(F, 'ignite'); F.lag = 0; }
function hold(F) { const L = leg(F); if (F.phase !== 'orbit' && F.phase !== 'coast') return; const back = L.do === 'brake' || L.do === 'catch' ? PI : 0; F.nose = F.aim = turnBy(0, atan2(F.along, F.up) + back); }
function arriveMoon(F) { // out of the pull of Earth and into that of the Moon, on a path that passes 100 km above the ground
    const L = leg(F), miss = L.miss || 0; spend(F, 12 + miss); const M = BODIES.moon, fast = 860, rp = M.R + M.low, e = 1 + rp * fast ** 2 / M.mu, p = rp * (1 + e), r = 5.6e7, nu = -acos(clamp((p / r - 1) / e, -1, 1)), h = sqrt(M.mu * p), w = 0, A = w + nu; enter(F, 'moon'); const vr = M.mu / h * e * sin(nu), vt = h / r; F.x = r * sin(A); F.y = r * cos(A); F.vx = vr * sin(A) + vt * cos(A); F.vy = vr * cos(A) - vt * sin(A); say(F, 'The Moon is pulling now.'); see(F); next(F);
}

/* ---------- one small step ---------- */

function move(F, dt) {
    const L = leg(F); if (F.phase === 'dock') return near(F, dt); F.t += dt; if (F.lag > 0) F.lag = max(0, F.lag - dt); see(F); faults(F);
    let mine = F.aim; if (F.auto) { const w = want(F); F.aim = mine = w.nose; F.throttle = w.throttle; if (w.stage) drop(F); if (w.chute) chute(F); } else if (F.phase === 'up' || F.phase === 'down') { // near enough is good enough: a hand that holds the nose or the power close to the green mark holds it on the mark
        const w = want(F); if (abs(turnBy(F.aim, w.nose)) < (F.phase === 'up' ? .14 : .2)) mine = w.nose; if (F.phase === 'down' && F.grip !== undefined) F.throttle = abs(F.grip - w.throttle) < .17 && F.grip > .04 ? w.throttle : F.grip; } else if (F.phase === 'entry') F.aim = mine = want(F).nose; if (F.over) return;
    // A stage that is empty falls away; a hand that forgets it is helped after a moment.
    const S = engine(F), dry = S && S.fuel <= S.keep + 1e-9; if (S?.side && S.side.fuel <= 0 && (F.auto || (F.idle = (F.idle || 0) + dt) > 14)) drop(F); else if (dry && F.stage < F.craft.length - 1 && F.phase !== 'entry' && (F.auto || (F.idle = (F.idle || 0) + dt) > 14)) { if (needsMore(F)) drop(F); } if (!dry && !(S?.side && S.side.fuel <= 0)) F.idle = 0;
    // The nose follows the hand, not at once, and in thick air the guidance ring keeps it near the direction of flight.
    const speed = hypot(F.vx, F.vy), q = .5 * F.rho * speed * speed, dirV = atan2(F.along, F.up); let aim = mine; if (F.brain && F.phase === 'up' && q > 1500 && speed > 60) { const most = (F.fins ? 7200 : 4600) * .8 / q; aim = dirV + clamp(turnBy(dirV, aim), -most, most); } const quick = (F.phase === 'up' ? .12 : F.phase === 'entry' ? .2 : .3) * dt; F.nose = turnBy(0, F.nose + clamp(turnBy(F.nose, aim), -quick, quick)); if (F.drift) F.nose += F.drift * dt;
    if (F.phase === 'orbit' || F.phase === 'coast') hold(F);
    // The push, never more than five times one's own weight.
    const T = F.craft[F.stage], p = BODIES[F.body].air ? min(1, F.air * BODIES[F.body].air.rho / 1.225) : 0; const side = T.side && T.side.fuel > 0 ? T.side : null, most = F.phase === 'down' ? finely(F) : T.f1 && !side ? min(1, 48 * massOf(F.craft, F.stage) / T.f1) : 1, gas = F.throttle * most; let f = push(F, p) * gas, use = T.isp ? flow(T) * gas * dt * (f > 0 ? 1 : 0) : 0;
    if (use > T.fuel - T.keep) { f *= max(0, T.fuel - T.keep) / use; use = max(0, T.fuel - T.keep); } T.fuel -= use; if (T.isp && f > 0) F.burnt += T.isp * G0 * log(massOf(F.craft, F.stage) / max(.01, massOf(F.craft, F.stage) - use));
    if (side) { f += side.f1 - (side.f1 - side.f0) * p; side.fuel = max(0, side.fuel - flow(side) * dt); } f *= boost(F);
    const m = massOf(F.craft, F.stage, F.fairing ? F.cap : 0), wide = max(T.d, F.craft.at(-1).d * 1.1), area = PI / 4 * wide * wide * (T.side ? 1.7 : 1), cd = F.phase === 'entry' ? 0 : speed > 270 && speed < 520 ? .5 : .32;
    const cda = F.phase === 'entry' ? 1.45 * F.shield * (F.chute > 0 ? 1 : 1) + F.chute * canopy(F) : cd * area, pull = (x, y, vx, vy) => { const r = hypot(x, y), g = -F.mu / r ** 3, v = hypot(vx, vy), d = v > .01 ? -.5 * F.rho * v * cda / (m * 1000) : 0; let ax = g * x + d * vx, ay = g * y + d * vy; const ux = x / r, uy = y / r, n = F.nose; if (f) { const a = f / m; ax += a * (ux * cos(n) + uy * sin(n)); ay += a * (uy * cos(n) - ux * sin(n)); } if (F.phase === 'entry' && !F.chute && v > 100) { const li = .5 * F.rho * v * v * cda * .26 / (m * 1000) * (F.tilt ?? 0), up = (vx * uy - vy * ux) >= 0 ? 1 : -1; ax += li * -vy / v * -up * -1; ay += li * vx / v * up; } return [ax, ay]; };
    const [a1, b1] = pull(F.x, F.y, F.vx, F.vy), hx = F.x + F.vx * dt / 2, hy = F.y + F.vy * dt / 2, ux = F.vx + a1 * dt / 2, uy = F.vy + b1 * dt / 2, [a2, b2] = pull(hx, hy, ux, uy); F.x += ux * dt; F.y += uy * dt; F.vx += a2 * dt; F.vy += b2 * dt; F.pull = hypot(a2 + F.mu / F.R ** 2 * F.x / F.R, b2 + F.mu / F.R ** 2 * F.y / F.R) / G0; F.way += F.along * F.R / (F.R + max(0, F.h)) * dt;
    F.load = F.phase === 'up' && !F.chute ? q * abs(turnBy(dirV, F.nose)) * (speed > 40 ? 1 : 0) : 0; see(F); if (F.stress > 1) { F.bend = (F.bend || 0) + (F.auto || !F.warp ? dt / 1.6 : dt / F.warp / 2.5); if (F.bend > 1) return lose(F, 'break', `At ${km(F.h)} the air was still thick. The rocket pointed too far away from where it was flying, and the wind broke it.`); } else F.bend = max(0, (F.bend || 0) - (F.auto || !F.warp ? dt / 1.6 : dt / F.warp)); // whoever flies by hand has two and a half of their own seconds to put it right
    if (F.legs_ > 0) F.legs_ = min(1, F.legs_ + dt / 6); if (F.panels > 0 && F.phase !== 'up') F.panels = min(1, F.panels + dt / 40); if (F.fairing && F.h > 1.05e5) { F.fairing = false; tell(F, 'fairing'); }
    check(F, L, dt);
}
// Where hardly anything pulls, the engine is turned down for the last part, so that a hand can hold it.
const finely = F => { const S = engine(F); return F.fine && S?.f1 ? min(1, 5 * leg(F).g * massOf(F.craft, F.stage) / S.f1) : 1; };
const canopy = F => F.body === 'mars' ? min(330, 22 * F.shield) : F.h > 2500 ? 60 : 1500 * (massOf(F.craft, F.stage) / 5);
const needsMore = F => { const L = leg(F); return F.phase !== 'landed' && !(F.phase === 'orbit' && F.throttle <= 0) && !!L; };
export const km = m => m < 950 ? `${Math.round(m / 10) * 10} m` : m < 9950 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 1000).toLocaleString('en-GB')} km`;
export const kms = v => v < 995 ? `${Math.round(v)} m a second` : `${(v / 1000).toFixed(1)} km a second`;

// Has this part of the flight come to its end?
function check(F, L, dt) {
    if (F.over) return; const ground = F.h <= 0;
    if (L.do === 'hop') { if (F.h >= 1e5) { say(F, 'Above 100 km. That is space.'); tell(F, 'orbit'); F.phase = 'home'; return next(F); } if (ground && F.t > 3) return lose(F, 'fall', `It reached ${km(F.top || 0)}. Space begins at 100 km.`); F.top = max(F.top || 0, F.h); if (!anyFuel(F) && F.up < -30) return lose(F, 'fall', `It reached ${km(F.top)} and fell back. Space begins at 100 km.`); return; }
    if (F.phase === 'up') { F.top = max(F.top || 0, F.h); const v = sqrt(F.mu / (F.R + F.h)), closed = F.peri > 1.25e5 && F.h > 1.2e5, good = closed && F.apo > min(L.h, 4e5) * .97;
        if (closed && (good || !F.auto && F.throttle < .02)) { F.throttle = 0; F.phase = 'orbit'; tell(F, 'cutoff'); tell(F, 'orbit'); say(F, `In orbit: ${km(max(F.h, 0))} up, ${kms(hypot(F.vx, F.vy))}.`); return next(F); }
        if (ground && F.t > 6 && F.up < 0) return lose(F, 'crash', lift(F.craft) < 1 ? 'It was too heavy to leave the ground.' : `It came down again after ${km(F.top)}.`); if (F.t > 25 && F.h < 30) return lose(F, 'fall', 'The engines pushed, and nothing moved. The rocket is heavier than its engines can lift.');
        if (!anyFuel(F)) { const speed = max(0, F.along); if (F.up < 0 || F.h > 3e5 || F.idle > 20) return lose(F, 'fuel', speed < 2500 ? `The fuel is gone at ${km(F.h)}, and most of it was used to go up. Orbit is not about height: it takes ${kms(v)} sideways, and this rocket had ${kms(speed)}.` : speed > v - 40 ? `The fuel is gone. It is quick enough, but it pointed too far up or down, and the path still dips into the air.` : `The fuel is gone at ${kms(speed)}. Staying up takes ${kms(v)}: ${kms(v - speed)} were missing.`); F.idle = (F.idle || 0) + dt; } if (F.up < -40 && F.h < 9e4 && F.along < v * .9 && F.t > 60) return lose(F, 'fall', `It sank back into the air at ${kms(max(0, F.along))}. Staying up takes ${kms(v)}. Keep the nose higher for longer.`); return; }
    if (F.phase === 'orbit' || F.phase === 'coast') {
        const o = orbitOf(F); if (F.throttle > 0) { const cut = () => { F.throttle = 0; tell(F, 'cutoff'); L.done = true; L.tb = F.t; };
            if (L.do === 'raise') { if (F.apo >= L.h) { cut(); say(F, `The top of the path is at ${km(F.apo)}.`); return next(F); } } else if (L.do === 'reach') { const r = BODIES.moon.dist * KM * .985; L.near = o.apo / r; if (o.apo >= r || o.e >= 1) { cut(); L.w0 = 2.6e5; L.sat = 0; L.miss = (L.late || 0) * .35; say(F, 'The path reaches the Moon. Three days to go.'); tell(F, 'deploy'); F.panels = max(F.panels, .01); F.phase = 'coast'; return; } }
            else if (L.do === 'away') { const fast = L.fast * (1 + (F.extra || 0)); L.near = clamp((hypot(F.vx, F.vy) - sqrt(F.mu / hypot(F.x, F.y))) / L.need, 0, 1); if (o.E >= fast * fast / 2) { cut(); say(F, `Out of the pull of ${F.body === 'earth' ? 'Earth' : BODIES[F.body].name}, at ${kms(hypot(F.vx, F.vy))}.`); F.phase = 'coast'; return next(F); } }
            else if (L.do === 'circle') { if (o.e < .012 || F.peri > L.h * .985 || F.peri >= F.apo * .985) { cut(); say(F, `A round path, ${km(F.h)} up.`); tell(F, 'deploy'); return next(F); } } else if (L.do === 'catch') { if (o.apo < F.R + BODIES[F.body].low * 1.7 && o.e < .16) { cut(); say(F, `Going round ${BODIES[F.body].name.replace('The ', 'the ')}.`); tell(F, 'orbit'); return next(F); } } else if (L.do === 'brake') { if (F.peri < 4.5e4) { cut(); tell(F, 'stage'); coast(F, timeDown(F, BODIES[F.body].air.top)); F.t += 1500; see(F); return next(F); } }
            if (!anyFuel(F)) return lose(F, L.do === 'catch' ? 'miss' : 'fuel', L.do === 'catch' ? `Not enough fuel to brake. It flew past ${BODIES[F.body].name.replace('The ', 'the ')} and on into the dark.` : `The tanks ran dry with ${kms(max(0, L.need - (F.burnt - L.v0)))} still to go.`); if (L.do === 'catch' && turnBy(o.w, angle(F)) > (F.auto ? .9 : 1.5)) return lose(F, 'miss', `The engine was too weak to stop in time. It flew past ${BODIES[F.body].name.replace('The ', 'the ')}.`);
        } return;
    }
    if (F.phase === 'entry') { const v = hypot(F.vx, F.vy), slow = F.body === 'mars' ? 430 : 240; F.heat = clamp(sqrt(max(0, F.rho)) * v ** 3 / (F.body === 'mars' ? 1.15e10 : 6.6e9) / (F.body === 'mars' ? 1 : 1), 0, 1.6); if (F.heat > 1.25) return lose(F, 'heat', 'It came in too steeply. The heat shield burned through.'); if (F.along < 1 && F.up > 0 && F.h > 1e5) return lose(F, 'miss', 'It bounced off the air like a flat stone off a pond.');
        if (F.opening) { F.chute = min(1, F.chute + dt / 4); if (F.chute >= 1) F.opening = false; } const big = F.body === 'mars' && massOf(F.craft, F.stage) > 15; F.heavy = big; F.chuteOk = !big && !F.chute && v < slow && F.h < 1.3e4; if (!big && !F.chute && F.h < (F.body === 'mars' ? 7000 : 1800) && v < slow * 1.7) chute(F, true);
        const own = F.craft.at(-1); if (F.body === 'mars' && own.f1 && F.h < fireAt(F) && (big || F.chute >= 1 && v < 130 || F.h < 1500)) { F.phase = 'down'; F.chute = 0; F.legs_ = .01; F.heat = 0; F.grip = 0; L.g = F.mu / F.R ** 2; F.nose = F.aim = turnBy(0, atan2(F.along, F.up) + PI); say(F, 'The shield is gone, the engine is lit.'); tell(F, 'stage'); tell(F, 'ignite'); see(F); site(F); return; }
        if (ground) { if (v > 14) return lose(F, 'crash', `It hit the ground at ${kms(v)}. The parachute opened too late.`); F.phase = 'home'; F.h = 0; F.vx = F.vy = 0; tell(F, 'touch'); say(F, 'Down, and safe.'); return next(F); } return; }
    if (F.phase === 'down') { const v = hypot(F.up, F.along), own = F.body !== 'earth'; if (ground) { const hard = -F.up, slide = abs(F.along), lean = abs(turnBy(0, F.nose)); F.touch = { hard, slide, lean, off: F.site ? abs(F.way - F.site.way) : 0 }; if (hard < 8 && slide < 4 && lean < .5) { F.phase = 'landed'; F.throttle = 0; F.vx = F.vy = 0; F.h = 0; F.nose = 0; F.legs_ = 1; tell(F, 'touch'); say(F, hard > 5 ? `Down at ${hard.toFixed(1)} m a second. The legs are bent, but it stands.` : `Down at ${hard.toFixed(1)} m a second.`); return next(F); } return lose(F, 'crash', slide >= 4 && hard < 8 ? `It touched the ground while still sliding at ${slide.toFixed(0)} m a second, and fell over.` : lean >= .5 && hard < 8 ? 'It touched the ground leaning over, and fell on its side.' : `It hit the ground at ${v.toFixed(0)} m a second. More than 8 breaks the legs.`); }
        if (!anyFuel(F) && F.h > 60 && v > 25) return lose(F, 'fuel', `The tank ran dry ${km(F.h)} above the ground.`); if (F.h > (BODIES[F.body].low || 1e5) * 1.5) return lose(F, 'miss', 'It climbed away again, and there was not enough fuel for a second try.'); void own; }
}
const anyFuel = F => { for (let i = F.stage; i < F.craft.length; i++) if (F.craft[i].isp && F.craft[i].fuel > F.craft[i].keep + 1e-6 && (i > F.stage || F.craft[i].f1)) return true; return !!engine(F)?.side?.fuel; };
const timeDown = (F, top) => { const r = F.R + top, o = orbitOf(F); if (o.peri > r) return 0; const nu = acos(clamp((o.p / r - 1) / o.e, -1, 1)); return timeTo(F, o.w - nu * o.turn); };
const fireAt = F => { const S = F.craft.at(-1), v = hypot(F.vx, F.vy), a = S.f1 / massOf(F.craft, F.stage) - 3.71; return clamp(v * v / (2 * max(.5, a * .72)) + v * 1.7, 300, 12000); };
const fall = (F, dt) => { const g = F.mu / F.R ** 2; F.up -= g * dt; F.h = max(0, F.h + F.up * dt); };

/* ---------- what can go wrong by itself ---------- */

// faults: [{ kind: 'engine' | 'booster' | 'leak' | 'drift', at: how far into the stage's fuel (0–1), stage }]. Which ones happen is decided before the flight, by sim/space.js.
function faults(F) {
    for (const f of F.faults) { if (f.seen || F.stage < f.stage || F.phase === 'pad') continue; const S = F.craft[f.stage]; if (F.stage === f.stage && (f.kind === 'booster' ? S.side?.full && 1 - S.side.fuel / S.side.full < f.at : S.full && 1 - S.fuel / S.full < f.at)) continue; f.seen = true; if (F.stage > f.stage) continue;
        if (f.kind === 'booster') { if (S.side) { tell(F, 'fault', { kind: 'booster' }); lose(F, 'booster', 'A crack in one of the candles let the fire out sideways.'); } } else if (f.kind === 'engine') { tell(F, 'fault', { kind: 'engine' }); if (S.n > 1) { const k = (S.n - 1) / S.n; S.f0 *= k; S.f1 *= k; S.n--; S.out = (S.out || 0) + 1; say(F, `One engine has stopped. ${S.n} ${S.n === 1 ? 'is' : 'are'} still pushing.`); } else if (F.stage < F.craft.length - 1 && F.h > 6e4 && F.craft[F.stage + 1].f1) { S.fuel = S.keep; say(F, 'The engine has stopped. The next stage has to do it alone.'); } else lose(F, 'engine', `The only engine of the ${['first', 'second', 'third', 'fourth'][F.stage] || 'last'} stage stopped at ${km(F.h)}.`); }
        else if (f.kind === 'leak') { S.fuel = max(S.keep, S.fuel - S.full * .1); tell(F, 'fault', { kind: 'leak' }); say(F, 'A valve is stuck. A tenth of the fuel of this stage is gone.'); } else if (f.kind === 'drift') { tell(F, 'fault', { kind: 'drift' }); say(F, 'The nose is drifting. Steer against it.'); F.drift = F.brain ? .002 : .006; f.until = F.t + 60; } } if (F.drift && F.faults.some(f => f.until && F.t > f.until)) F.drift = 0;
}

/* ---------- the autopilot, which is also the green mark ---------- */

export function want(F) {
    const L = leg(F), S = engine(F); if (F.phase === 'pad' || F.phase === 'count') return { nose: 0, throttle: F.throttle }; if (!L) return { nose: F.nose, throttle: 0 }; if (F.phase === 'up') return L.do === 'hop' ? { nose: F.t > 12 ? .05 : 0, throttle: 1 } : climb(F, L); if (F.phase === 'orbit' || F.phase === 'coast') return { nose: F.nose, throttle: F.mark?.on && !L.done ? 1 : 0 }; if (F.phase === 'down') return settle(F, L);
    if (F.phase === 'entry') { const v = hypot(F.vx, F.vy); F.tilt = F.auto || F.tilt === undefined ? clamp(((F.pull || 0) > 3.2 ? 1 : F.up > -20 && v > 2500 ? -.9 : .55), -1, 1) : F.tilt; return { nose: turnBy(0, atan2(F.along, F.up) + PI), throttle: 0, chute: F.chuteOk }; } void S; return { nose: F.nose, throttle: 0 };
}
// Up to an orbit: straight up, then lean with the flight, and above the thick air a sum over the whole rest of the burn: how much of the push must go upwards, now and later, so that the rocket arrives at the right height, neither rising nor falling, at the moment when it is quick enough?
function climb(F, L) {
    const speed = hypot(F.vx, F.vy); if (speed < 55 || F.h < 350) return { nose: 0, throttle: 1 }; const q = .5 * F.rho * speed * speed, dirV = atan2(F.along, F.up);
    if (F.h < 3e4 || F.h < 5e4 && q > 1200) { const lean = PI / 2 * clamp(F.h / 1.05e5, 0, 1) ** .55, most = clamp(1900 / max(q, 1), .015, .16), back = dirV > lean + .12 ? clamp(2600 / max(q, 1), .06, 1) : most; /* a hand has leaned too early: turn up again, as far as the air allows */ return { nose: max(0, dirV + clamp(lean - dirV, -back, most)), throttle: 1 }; }
    const P = F.plan; if (!P || F.t - P.t > 2 && P.T > 12) plan(F, min(L.h, 1.75e5)); const N = F.plan, up = clamp(N.A + N.B * (F.t - N.t), -.5, .96); return { nose: acos(up), throttle: 1 };
}
function plan(F, goal) {
    const r = F.R + F.h, burns = []; for (let i = F.stage; i < F.craft.length; i++) { const S = F.craft[i], fuel = S.fuel - S.keep; if (!S.isp || !S.f1 || fuel <= .001) continue; const k = flow(S); burns.push({ m: massOf(F.craft, i), k, f: S.f1, time: fuel / k }); } if (!burns.length) { F.plan = { t: F.t, T: 1, A: 0, B: 0 }; return; }
    let { A = .4, B = -.001 } = F.plan || {}; if (F.plan) A += B * (F.t - F.plan.t); let T = 0; for (let round = 0; round < 4; round++) {
        let t = 0, i = 0, on = 0, v = F.along, b0 = 0, b1 = 0, G = 0, c0 = 0, c1 = 0, Q = 0; const goalV = sqrt(F.mu / (F.R + goal)), d = clamp((T || 300) / 70, .25, 8);
        while (v < goalV && t < 1500) { let S = burns[i]; if (on >= S.time && i < burns.length - 1) { i++; on = 0; S = burns[i]; } const a = min(48, S.f / (S.m - S.k * min(on, S.time * .995))), fr = clamp(A + B * t, -.5, .96), g = F.mu / (r * r) - v * v / r; c0 += b0 * d; c1 += b1 * d; Q += G * d; b0 += a * d; b1 += a * t * d; G += g * d; v += a * sqrt(1 - fr * fr) * d; t += d; on += d; }
        T = max(t, 1); const e1 = G - F.up, e2 = goal - F.h - F.up * T + Q, det = b0 * c1 - b1 * c0; if (T < 14 || abs(det) < 1e-6) { A = e1 / max(b0, .1); B = 0; break; } const A2 = (e1 * c1 - b1 * e2) / det, B2 = (b0 * e2 - c0 * e1) / det; A = round ? (A + A2) / 2 : A2; B = round ? (B + B2) / 2 : B2; if (A > 1.4) { A = 1.4; }
    } F.plan = { t: F.t, T, A, B };
}
// Down to the ground on the engine: first the sideways speed, always falling no faster than the engine can still stop.
function settle(F, L) {
    const S = engine(F), m = massOf(F.craft, F.stage), v = abs(F.along), air = F.body === 'mars', soft = F.auto ? 1 : .55; F.fine = !air && v < (F.fine ? 40 : 25); const a = S.f1 / m * finely(F), r = F.R + F.h, g = F.mu / r ** 2 - F.along ** 2 / r, spare = max(.25, a * .8 - F.mu / F.R ** 2) * soft, h = max(0, F.h - 3), most = max(.5, L.g * .55); let sink, brake = 0;
    if (v > 25) { const floor = air ? 300 : min(1800, L.g * 1100), stop = v / (a * .9); sink = h > floor ? -min((h - floor) / max(10, stop * .8), sqrt(2 * spare * max(0, h - floor * .5)) * .75) : 0; }
    else { const quick = sqrt(2 * spare * .72 * h), even = v > 1 ? h / (v / most + 1.5) : 1e9; sink = -clamp(min(quick, even), 1.4, 90); if (quick < 90 && F.up < sink * .85) brake = spare * .72; }
    const up = clamp((sink - F.up) * (h < 200 && F.auto ? 1 : .4) + g + brake, v > 25 ? -.3 * a : -a, a * .98); if (up < 0 && v <= 25) return { nose: 0, throttle: 0 };
    const side = v > 25 ? sqrt(max(0, a * a - up * up)) : clamp(v * .45, 0, min(most, .5 * max(up, .35 * L.g))), x = -sign(F.along) * side, n = atan2(x, max(.02, up)); return { nose: h < 25 ? clamp(n, -.14, .14) : n, throttle: clamp(hypot(up, x) / a, 0, 1) };
}

/* ---------- side by side in orbit ---------- */

function near(F, dt) {
    const D = F.dock; F.t += dt; let ax = 0, ay = 0; if (F.auto || D.bumps >= 2) { const vx = -clamp(sqrt(max(0, D.x)) * .32, .25, 2.6), vy = clamp(-D.y * .12, -.7, .7); ax = clamp((vx - D.vx) * 1.2, -.14, .14); ay = clamp((vy - D.vy) * 1.2, -.14, .14); } else { ax = -(F.jetX || 0) * .11; ay = (F.jetY || 0) * .11; }
    D.vx += ax * dt; D.vy += ay * dt; D.x += D.vx * dt; D.y += D.vy * dt; D.jx = ax; D.jy = ay; if (D.x < 14 && abs(D.y) > 5) { D.x = 14; D.vx = max(D.vx, .1); } if (D.x > 260) D.vx = min(D.vx, -.1); D.y = clamp(D.y, -50, 50);
    if (D.x <= 0) { const quick = -D.vx, off = abs(D.y), slip = abs(D.vy); if (off < .8 && quick < .8 && slip < .35) { D.x = D.y = D.vx = D.vy = 0; F.docked = true; tell(F, 'dock'); say(F, 'Docked.'); F.phase = 'orbit'; return next(F); } D.bumps++; D.last = off >= .8 ? `${off.toFixed(1)} m beside the ring.` : quick >= .8 ? `Too quick: ${quick.toFixed(1)} m a second.` : 'Still drifting sideways.'; D.x = 3; D.vx = .5; D.vy *= -.3; tell(F, 'fault', { kind: 'bump' }); say(F, `${D.last} Back a little, and again.`); }
}

/* ---------- what the player does ---------- */

export const steer = (F, nose) => { F.aim = nose; }, power = (F, v) => { const was = F.throttle; F.throttle = F.grip = clamp(v, 0, 1); if (!was && v > 0) { if (F.phase === 'orbit' || F.phase === 'coast') startBurn(F); else tell(F, 'ignite'); } else if (was && !v) tell(F, 'cutoff'); };
// Who flies: the autopilot, or the hand from where things stand now.
export const hands = (F, on) => { F.auto = !on; if (on) { F.aim = F.nose; F.grip = F.throttle; F.jetX = F.jetY = 0; } };
export const canBurn = F => !!F.mark?.on && !leg(F)?.done;
export const skip = F => { F.skip = true; };
export const launch = F => { if (F.phase === 'pad') { F.phase = 'count'; if (F.part) { F.count = 0; F.phase = 'orbit'; } } };
export function drop(F) {
    const S = engine(F); if (!S) return false; if (S.side) { if (S.side.fuel > 0 && !F.auto) return false; S.side = null; F.boosters = false; F.idle = 0; tell(F, 'boosters'); say(F, 'The candles fall away.'); see(F); return true; } if (F.stage >= F.craft.length - 1) return false; if (F.stage === 0 && S.keep) tell(F, 'flyback'); F.stage++; F.idle = 0; F.lag = F.phase === 'up' ? 1.2 : .1; if (F.phase === 'up' && F.h > 1.05e5) F.fairing = false; tell(F, 'stage', { stage: F.stage }); say(F, F.stage === F.craft.length - 1 ? 'Now on its own engine.' : `Stage ${F.stage + 1} is burning.`); if (engine(F).f1) tell(F, 'ignite'); see(F); return true;
}
export const chute = (F, force) => { if (F.chute > 0 || F.opening || !(F.chuteOk || force)) return false; F.opening = true; F.chute = .02; tell(F, 'chute'); say(F, 'The parachute is open.'); return true; };
export const canDrop = F => { const S = engine(F); return !!S && (S.side ? S.side.fuel <= 0 : F.stage < F.craft.length - 1 && S.fuel <= S.keep + 1e-6 && F.phase !== 'entry'); };

/* ---------- to the end at once ---------- */

export function fly(F, most = 60000) { F.auto = true; if (F.phase === 'pad') launch(F); if (F.phase === 'count') { F.count = 0; F.phase = 'up'; F.throttle = 1; } let n = 0; while (!F.over && n++ < most) { if (falls(F)) { slide(F, leg(F)?.done ? 4000 : 1e9); continue; } move(F, F.phase === 'up' ? .5 : F.phase === 'dock' ? .2 : F.phase === 'down' ? clamp(F.h / 1500, .05, .4) : F.phase === 'entry' ? .25 : clamp((F.long || 60) / 240, .1, 2)); } if (!F.over) lose(F, 'fall', 'The flight computer gave up.'); F.left = sumLeft(F); return F; }
const tried = new Map();
// The whole mission in the simulator, without faults: both halves of a journey. `left`: speed that is still in the tanks at the end, m/s; `spare`: what was left when the rocket had done its part.
export function tryOut(design, M, extra = 0) {
    const key = JSON.stringify([design.stages, design.extras, design.payload, M.id, Math.round(extra * 50)]); if (tried.has(key)) return tried.get(key); const F = fly(newFlight(design, M, { extra })); if (F.over.ok && M.travel && F.craft.length > 1) { const C = craftOf(design, M.kit); F.spare = F.left - reach(C, C.length - 1).at(-1); if (F.stage === F.craft.length - 1 && F.spare < -1) F.over = { ok: false, why: 'fuel', text: 'The rocket was empty too early. The ship had to use the fuel that it needs at the other end.' }; } let out = { ok: F.over.ok, why: F.over.why, text: F.over.text, time: F.t, left: F.left, spare: F.spare ?? F.left, at: F.leg, legs: F.legs.length };
    if (F.over.ok && M.arrive) { const G = fly(newFlight(design, M, { part: 1, craft: arrived(F, M) })); out = { ...out, ok: G.over.ok, why: G.over.why, text: G.over.text, left: G.left, at: F.legs.length + G.leg }; } if (tried.size > 600) tried.clear(); tried.set(key, out); return out;
}
// What is left of the rocket when it gets there: the payload, having braked on the way if the mission says so.
export function arrived(F, M) { const C = JSON.parse(JSON.stringify([F.craft.at(-1)])); if (M.brake) { const S = C[0], m = S.dry + S.fuel; S.fuel = max(0, S.fuel - m * (1 - exp(-M.brake / (S.isp * G0)))); } return C; }

/* ---------- a word for the player ---------- */

export function hint(F) {
    const L = leg(F); if (F.over || !L) return ''; const w = want(F), off = turnBy(F.nose, w.nose); if (F.phase === 'pad') return 'Everything is ready.'; if (F.phase === 'count') return 'Three, two, one …'; if (F.phase !== 'dock' && canDrop(F)) return engine(F).side ? 'The candles are empty. Drop them.' : 'This stage is empty. Drop it.';
    if (F.phase === 'up') { if (L.do === 'hop') return F.throttle > 0 ? 'Straight up. Space begins at 100 km.' : F.fuel > 0 ? 'More power.' : 'It still climbs. Watch the height.'; if (F.throttle < .3 && F.fuel > 0) return F.peri > -2e6 && F.up > 0 && F.h > 9e4 ? 'Gliding up. Light the engine again near the top.' : 'More power, or it falls back.'; if (F.stress > .5) return F.stress > 1 ? 'Back to the grey dot, or the wind breaks it!' : 'Too far from the direction of flight. The air pushes against the side.'; if (abs(off) > .12) return off > 0 ? 'Lean over: follow the green mark.' : 'Nose up: follow the green mark.'; return F.h < 2000 ? 'Straight up first.' : F.h < 6e4 ? 'Now lean, a little more all the time.' : hypot(F.vx, F.vy) < sqrt(F.mu / (F.R + L.h)) ? `Now sideways. Orbit takes ${kms(sqrt(F.mu / (F.R + L.h)))}.` : 'Fast enough. A little more, until the path no longer touches the Earth.'; }
    if (F.phase === 'orbit' || F.phase === 'coast') { if (L.done) return 'Falling towards the Moon. Nothing to do for three days.'; const what = { raise: 'Burn until the line touches the ring.', reach: 'Burn until the line touches the path of the Moon.', away: 'Burn until the bar is full, and Earth lets go.', circle: 'Burn until the path is round.', catch: 'Burn against the flight, until the line closes.', brake: 'A short push against the flight, and the air does the rest.' }[L.do]; return F.throttle > 0 ? what : F.mark?.on ? `Now. ${what}` : { raise: 'Go to the mark. Pushing there lifts the other side of the path.', reach: 'Go to the mark. From there the path meets the Moon in three days.', away: 'Go to the mark. From there the road out is shortest.', circle: 'Go to the top of the path. Pushing there makes it round.', catch: 'Go to the lowest point. Braking works best there.', brake: 'Go to the mark. From there you come down near home.' }[L.do]; }
    if (F.phase === 'entry') return F.heavy && F.heat <= .3 ? `Too heavy for a parachute. The engine lights at about ${km(fireAt(F))}: be ready to turn the nose up.` : F.chute ? 'Hanging on the parachute.' : F.chuteOk ? 'Slow enough. Open the parachute.' : F.heat > .3 ? 'The air is braking you. The shield takes the heat.' : 'Falling in. The shield goes first.'; if (F.phase === 'dock') { const D = F.dock; return D.x < 30 && -D.vx > .8 ? 'Slower now: less than 0.8 m a second.' : abs(D.y) > 1.2 ? 'First get level with the ring.' : 'Straight on, gently.'; }
    if (F.phase === 'down') return F.up > 1 && F.throttle > .05 ? 'Less power: you are going up.' : F.throttle < w.throttle - .25 && w.throttle > .5 ? 'More power: you fall too fast.' : abs(off) > .2 ? 'Follow the green mark with the nose.' : abs(F.along) > 30 ? 'Brake against the flight first.' : F.h > 60 ? 'Straight down. Not faster than the mark.' : 'Gently: less than 5 m a second.'; return '';
}
