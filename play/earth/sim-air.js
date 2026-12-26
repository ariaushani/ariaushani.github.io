// Aircraft: they live at an air base or on a carrier, go out, use up their fuel and weapons, and come home by themselves.
import { FLY, MEND, TICK, UNITS } from './data.js';
import { R, chord, far, gap2 } from './globe.js';
import { flies, isUnit, stats } from './sim-rules.js';
import { buildingsOf, changed, face, find, hostile, live, put, roomAt, seen, unitsOf } from './sim-world.js';
import { bite, fire, kill, pick, reaches } from './sim-fight.js';

const { min, max, sqrt } = Math;
const works = b => b && b.hp > 0 && (b.line ? !!UNITS[b.line].holds : b.type === 'airbase' && b.done >= 1);
export const homeOf = (state, u) => { const h = u.home ? live(state).byId.get(u.home) : null; return h && h.p === u.p && works(h) ? h : null; };
// The nearest place of its own with room for one more.
export function findHome(state, u, most = Infinity, not = 0) {
    let best = null, least = most; const look = o => { if (o.id === not || !works(o) || o.id !== u.home && roomAt(state, o) <= 0) return; const d = far(u, o); if (d < least) { least = d; best = o; } };
    for (const b of buildingsOf(state, u.p)) if (b.type === 'airbase') look(b); for (const v of unitsOf(state, u.p)) if (UNITS[v.line].holds) look(v); return best;
}
// A base is gone. What stood on it goes with it, unless it only changed hands: then they get away. Those in the air look for another place.
export function homeless(state, base, owner = base.p) {
    for (const u of state.units) {
        if (u.home !== base.id || u.hp <= 0 || u.p !== owner) continue; u.home = 0; changed(state);
        if (u.up) continue; if (base.hp <= 0) { kill(state, u, 0, -1, 'home'); continue; } off(state, u);
    }
}
function off(state, u) { u.up = true; u.gas = UNITS[u.line].reach * FLY.gas; u.rest = 0; u.back = false; }
const done = u => { u.task = u.queue.shift() || null; };

export function fly(state, u) {
    if (u.cool > 0) u.cool--; let home = homeOf(state, u);
    // Ready and waiting: nothing to do until somebody wants something of them.
    if (home && !u.up && !u.task && u.rest <= 0 && (!home.line || home.still) && (state.t + u.id) % 5) return;
    u.px = u.x; u.py = u.y; u.pz = u.z; const s = stats(state, u.p, u.line), n = state.nations[u.p];
    if (!home && (state.t + u.id) % 5 === 0) { home = findHome(state, u, u.up ? max(2, u.gas) : Infinity); u.home = home ? home.id : 0; if (home) changed(state); }
    if (!u.up) return parked(state, u, s, n, home);

    // Home for good reasons: empty racks, just enough fuel left, or hurt.
    const gone = home ? far(u, home) : 0; if (!u.back && (u.rounds <= 0 || home && u.gas < gone * 1.12 + 3 || u.hp < u.max * .35 || !u.task && !u.target)) u.back = true;
    if (u.gas <= 0) return kill(state, u, 0, -1, 'fuel');
    if (u.back) { if (!home) { circle(state, u, s, u); return; } u.target = 0; if (gone <= s.step * 1.6) return touch(state, u, home); steer(state, u, home, s, gone < 6); return; }

    const t = u.task; let foe = null;
    if (t?.kind === 'attack') { foe = find(state, t.id); if (!foe || !hostile(state, u.p, foe.p) || !seen(state, u.p, foe) || !bite(s, foe)) { done(u); u.target = 0; return; } }
    else if (t?.kind === 'strike') return bombard(state, u, s, t);
    else {
        // On patrol: whatever comes near enough is met, but nobody is led further off than they can come back from.
        foe = u.target ? find(state, u.target) : null; if (foe && (!hostile(state, u.p, foe.p) || !seen(state, u.p, foe) || !bite(s, foe) || t && gap2(t, foe) > chord(s.sight * 1.3))) foe = null;
        if (!foe && (state.t + u.id) % 4 === 0) foe = pick(state, u, s, s.sight); if (!t && !foe) { u.back = true; return; }
    }
    u.target = foe ? foe.id : 0; if (foe) return chase(state, u, s, foe);
    if (t.kind === 'base') { u.back = true; return; }
    const d = far(u, t); if (d > FLY.ring * 2.2) steer(state, u, t, s, false); else circle(state, u, s, t);
}
// Close in, shoot, fly past, come round again.
function chase(state, u, s, foe) {
    if (reaches(s, u, foe)) { if (u.cool <= 0 && u.rounds > 0) fire(state, u, s, foe); const d = far(u, foe); if (UNITS[u.line].speed < 6 ? d < s.range * .6 : d < 1) { circle(state, u, s, foe); return; } }
    steer(state, u, foe, s, false);
}
function bombard(state, u, s, t) {
    const d = far(u, t); if (d <= s.range && u.cool <= 0 && u.rounds > 0) { const foe = pick(state, u, s, s.range + .5, { from: t, leash: 1.6 }); fire(state, u, s, foe, foe || t); if (u.rounds <= 0) { done(u); u.back = true; } }
    if (d < 1) circle(state, u, s, t); else steer(state, u, t, s, false);
}
// Forward always, turning towards the goal as sharply as they can.
function steer(state, u, to, s, tight) {
    const d = u.x * to.x + u.y * to.y + u.z * to.z; let wx = to.x - u.x * d, wy = to.y - u.y * d, wz = to.z - u.z * d; const l = sqrt(wx * wx + wy * wy + wz * wz);
    if (l > 1e-7) { wx /= l; wy /= l; wz /= l; const turn = tight ? 1 : FLY.turn, c = u.hx * wx + u.hy * wy + u.hz * wz; if (c < Math.cos(turn)) { const cx = u.y * u.hz - u.z * u.hy, cy = u.z * u.hx - u.x * u.hz, cz = u.x * u.hy - u.y * u.hx, side = cx * wx + cy * wy + cz * wz >= 0 ? 1 : -1, a = Math.cos(turn), b = Math.sin(turn) * side; wx = u.hx * a + cx * b; wy = u.hy * a + cy * b; wz = u.hz * a + cz * b; } u.hx = wx; u.hy = wy; u.hz = wz; }
    forward(state, u, min(s.step, tight ? max(.2, l * R) : s.step), 1);
}
function circle(state, u, s, mid) {
    // Aim at a point a little further round the ring.
    let ex = u.x - mid.x, ey = u.y - mid.y, ez = u.z - mid.z; const l = sqrt(ex * ex + ey * ey + ez * ez); if (l < 1e-6) { forward(state, u, s.step, FLY.circle); return; } ex /= l; ey /= l; ez /= l;
    const tx = u.y * ez - u.z * ey, ty = u.z * ex - u.x * ez, tz = u.x * ey - u.y * ex, r = FLY.ring / R, a = .9, c = Math.cos(a) * r, q = Math.sin(a) * r; const gx = mid.x + ex * c + tx * q, gy = mid.y + ey * c + ty * q, gz = mid.z + ez * c + tz * q, g = sqrt(gx * gx + gy * gy + gz * gz);
    const d = (u.x * gx + u.y * gy + u.z * gz) / g; let wx = gx / g - u.x * d, wy = gy / g - u.y * d, wz = gz / g - u.z * d; const w = sqrt(wx * wx + wy * wy + wz * wz); if (w > 1e-9) { u.hx = wx / w; u.hy = wy / w; u.hz = wz / w; } forward(state, u, min(s.step, .5), FLY.circle);
}
function forward(state, u, len, burn) {
    const t = len / R; let x = u.x + u.hx * t, y = u.y + u.hy * t, z = u.z + u.hz * t; const l = sqrt(x * x + y * y + z * z); x /= l; y /= l; z /= l;
    const d = u.hx * x + u.hy * y + u.hz * z; let hx = u.hx - x * d, hy = u.hy - y * d, hz = u.hz - z * d; const h = sqrt(hx * hx + hy * hy + hz * hz) || 1; u.x = x; u.y = y; u.z = z; u.hx = hx / h; u.hy = hy / h; u.hz = hz / h;
    const full = UNITS[u.line].speed / TICK; u.gas -= full * burn; spend(state, u, full * burn);
}
export function spend(state, u, tiles) { const n = state.nations[u.p], f = min(n.stock.fuel, UNITS[u.line].burn * tiles); n.stock.fuel -= f; n.burning += f; }

function touch(state, u, home) {
    put(u, home.x, home.y, home.z); u.up = false; u.back = false; u.rest = FLY.rest * TICK; u.rounds = 0; u.gas = 0; u.target = 0; const t = u.task;
    // Standing orders go on after the rest; a single trip is over.
    if (t && (t.kind === 'move' || t.kind === 'base' || t.auto)) done(u);
}
function parked(state, u, s, n, home) {
    if (home) { if (home.line) put(u, home.x, home.y, home.z); } else { off(state, u); return; }
    if (u.hp < u.max && state.t - u.hurtAt > MEND.wait * TICK / 2) u.hp = min(u.max, u.hp + u.max * MEND.air / TICK * (u.rest > 0 || u.task ? 1 : 5) * (home.line ? .6 : max(.3, home.works)));
    if (u.rest > 0) { if (--u.rest <= 0) u.rounds = s.rounds; return; } if (u.rounds < s.rounds) u.rounds = s.rounds;
    if (n.stock.fuel < 2 || u.hp < u.max * .55) return; const t = u.task;
    if (t) {
        if (t.kind === 'base') { done(u); return; }
        if (t.kind === 'attack') { const foe = find(state, t.id); if (!foe || !hostile(state, u.p, foe.p) || !bite(s, foe) && !(isUnit(foe) && flies(foe))) { done(u); return; } if (!seen(state, u.p, foe) || !bite(s, foe) || far(u, foe) > s.reach) return; }
        if (home.id !== u.home || t.kind !== 'attack' && far(u, t) > s.reach + 2) { done(u); return; } face(u, t.kind === 'attack' ? find(state, t.id) : t); off(state, u); return;
    }
    // Nobody waits for an order while the enemy is over their heads.
    if (u.stance !== 'free' || (state.t + u.id) % 5 || !live(state).foes[u.p].length || u.line === 'bomber') return;
    const foe = pick(state, u, s, u.line === 'fighter' ? FLY.scramble : FLY.guard); if (!foe) return;
    u.task = { kind: 'attack', id: foe.id, auto: true, x: foe.x, y: foe.y, z: foe.z }; face(u, foe); off(state, u);
}
