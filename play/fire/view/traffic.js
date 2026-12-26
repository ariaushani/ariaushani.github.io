// What drives in the streets and crosses the sky from the fifth age on. It uses the ways the people walk on, keeps to the right, and there is only what the people have learned to make.
//
//   const t = createTraffic(solid, { ground, ways }); scene.add(t.group)
//   t.plan(s, T, spots)   after every change of the town; spots as in folk.js        t.step(dt, view, now)   once a picture
import * as THREE from '../lib/three.js';
import { Lot, has, model } from './stock.js';

const MANY = 14, LONG = 420, PI = Math.PI, rnd = Math.random, some = list => list[Math.floor(rnd() * list.length)];
// [model, what to give it, how fast, how long, from which idea or building on]
const STREET = {
    5: [['motorcar', { v: 0 }, 1.7, .5, 'smallengine'], ['lorry', { v: 0 }, 1.4, .7, 'smallengine'], ['motorcar', { v: 1 }, 1.8, .5, 'smallengine'], ['tram', { v: 0 }, 1.2, .8, 'dynamo'], ['motorcar', { v: 2 }, 1.6, .5, 'smallengine'], ['lorry', { v: 1 }, 1.3, .7, 'smallengine']],
    7: [['robocab', { v: 0 }, 2.4, .5], ['robotruck', { v: 0 }, 1.8, .75], ['robocab', { v: 1 }, 2.3, .5], ['bus', { v: 0 }, 1.8, .8], ['robocab', { v: 2 }, 2.5, .5], ['robotruck', { v: 1 }, 1.7, .75], ['drone', { v: 0, y: 1.7 }, 2.8, .4], ['robocab', { v: 0 }, 2.4, .5]],
    8: [['robocab', { v: 1 }, 2.5, .5], ['drone', { v: 1, y: 1.8 }, 3, .4], ['robotruck', { v: 2 }, 1.9, .75], ['robocab', { v: 2 }, 2.5, .5], ['drone', { v: 2, y: 2.3 }, 3.2, .4], ['robocab', { v: 0 }, 2.4, .5]],
    // On the other worlds: slowly, and all of it on the paths between the domes.
    far: [['buggy', { crew: 1 }, 1.3, .7], ['haulbot', { v: 0 }, .8, .5], ['cabinrover', {}, 1.0, .95], ['haulbot', { v: 1 }, .8, .5], ['rover', {}, .6, .7], ['haulbot', { v: 2 }, .8, .5]],
    6: [['car', { v: 0 }, 2.3, .5], ['bus', { v: 0 }, 1.6, .8], ['taxi', {}, 2.4, .5], ['car', { v: 1 }, 2.2, .5], ['truck', { v: 0 }, 1.7, 1], ['car', { v: 2 }, 2.5, .5], ['police', {}, 2.4, .5], ['bus', { v: 1 }, 1.6, .8]]
};
const SKY = [['airliner', {}, 5, 7.5, 'airport'], ['helicopter', { fly: 1 }, 3, 3.2, 'airbase'], ['biplane', { fly: 1 }, 3.4, 2.4, 'flight']];

export function createTraffic(solid, { ground, ways }) {
    const group = new THREE.Group(), lots = new Map(), out = new Int32Array(LONG), cars = []; let n = 0, doors = [], fleet = [], wings = [], day = 1;
    const lot = (name, args) => { const key = name + JSON.stringify(args); let l = lots.get(key); if (!l) { l = new Lot(model(name, args), solid, 6); lots.set(key, l); group.add(l.mesh); } return l; };
    const plane = { on: false, x: 0, z: 0, dx: 0, dz: 1, left: 0, wait: 12, what: null };
    // To another door, or out of the town and back in again.
    function drive(c, from) {
        for (let tries = 0; tries < 4; tries++) { const to = rnd() < .3 && ways.exits.length ? some(ways.exits) : some(doors); if (to === from) continue; const m = ways.route(from, to, out); if (m < 14) continue; c.trail.set(out.subarray(0, m)); c.m = m; c.at = 0; c.to = to; c.wait = 0; return true; } c.wait = 2 + rnd() * 5; return false;
    }
    const enter = c => { c.on = drive(c, c.to); if (c.on) { const q = c.trail[0]; c.x = ways.x[q]; c.z = ways.z[q]; c.turn = heading(c); } };
    const heading = c => { const a = c.trail[Math.floor(c.at)], b = c.trail[Math.min(c.m - 1, Math.floor(c.at) + 3)]; return a === b ? c.turn : Math.atan2(ways.x[b] - ways.x[a], ways.z[b] - ways.z[a]); };
    function plan(s, T, spots) {
        const known = what => !what || s.tech.done[what] || T.places.some(p => p.kind === what && p.built >= 1), home = T.body === 'earth', on = home && s.age > 4; fleet = on || !home ? (home ? STREET[s.age] || STREET[6] : STREET.far).filter(f => has(f[0]) && known(f[4])) : []; wings = on ? SKY.filter(f => has(f[0]) && known(f[4])) : [];
        doors = spots.filter(p => !p.wild && !p.site).map(p => p.node); const want = fleet.length && doors.length > 3 ? home ? Math.min(MANY, 2 + Math.floor(T.people / 14)) : Math.min(5, 1 + Math.floor(T.people / 12)) : 0;
        for (let i = 0; i < want; i++) { const f = fleet[i % fleet.length], c = cars[i] ||= { trail: new Int32Array(LONG), m: 0, at: 0, x: 0, z: 0, turn: 0, to: 0, wait: 0, on: false, go: 0, seed: i * .137 % 1 }, fresh = i >= n; c.lot = lot(f[0], f[1]); c.fast = f[2]; c.long = f[3]; if (fresh) { c.to = some(doors); enter(c); if (c.on) c.at = rnd() * c.m * .8; } else if (c.on) { const from = ways.node(c.x, c.z); if (!drive(c, from)) { c.on = false; c.to = from; } } else c.to = some(doors); } n = want;
    }
    function step(dt, view, now) {
        for (const l of lots.values()) l.clear(); day = now.night > .75 ? .5 : 1;
        for (let i = 0; i < n; i++) {
            const c = cars[i]; if (!c.on) { if ((c.wait -= dt) < 0) { if (i > n * day) c.wait = 4; else enter(c); } continue; }
            // Slower behind another one, and round corners.
            let goal = c.fast; const sx = Math.sin(c.turn), sz = Math.cos(c.turn); for (let k = 0; k < n; k++) { const o = cars[k]; if (k === i || !o.on) continue; const x = o.x - c.x, z = o.z - c.z, ahead = x * sx + z * sz; if (ahead > 0 && ahead < c.long + o.long + .5 && Math.abs(x * sz - z * sx) < .3 && Math.cos(o.turn - c.turn) > .3) goal = Math.min(goal, ahead < c.long + o.long ? 0 : o.go * .8); }
            const to = heading(c); let bend = (to - c.turn) % (2 * PI); if (bend > PI) bend -= 2 * PI; if (bend < -PI) bend += 2 * PI; goal *= 1 - Math.min(.5, Math.abs(bend) * .5); c.go += (goal - c.go) * Math.min(1, dt * 3); if (goal === 0 && (c.stuck = (c.stuck || 0) + dt) > 4) { c.go = c.fast * .5; if (c.stuck > 6) c.stuck = 0; } c.turn += bend * Math.min(1, dt * 4.5);
            const a = Math.floor(c.at), b = Math.min(c.m - 1, a + 1), p = c.trail[a], q = c.trail[b], long = Math.hypot(ways.x[q] - ways.x[p], ways.z[q] - ways.z[p]) || .5; c.at += c.go * dt / long; if (c.at >= c.m - 1.5) { c.on = false; c.wait = 1.5 + rnd() * 6; continue; }
            const f = c.at - Math.floor(c.at), u = c.trail[Math.floor(c.at)], w = c.trail[Math.min(c.m - 1, Math.floor(c.at) + 1)]; c.x = ways.x[u] + (ways.x[w] - ways.x[u]) * f - Math.cos(c.turn) * .2; c.z = ways.z[u] + (ways.z[w] - ways.z[u]) * f + Math.sin(c.turn) * .2;
            const l = c.lot, o = l.slot(), d = l.data; d[o] = c.x; d[o + 2] = c.z; ground.lay(d, o); d[o + 1] = Math.max(d[o + 1], -.04); d[o + 3] = c.turn; d[o + 4] = d[o + 5] = 1; d[o + 6] = c.seed; d[o + 7] = c.go > .1 ? (c.at * .8) % 1 + .001 : 0; d[o + 8] = d[o + 9] = d[o + 10] = 1; d[o + 11] = now.evening > .5 || now.night > .3 ? 1 : 0;
        }
        if (plane.on) { const v = plane.what[2] * dt; plane.x += plane.dx * v; plane.z += plane.dz * v; if ((plane.left -= v) < 0) { plane.on = false; plane.wait = 25 + rnd() * 50; } else lot(plane.what[0], plane.what[1]).add(plane.x, plane.what[0] === 'airliner' ? plane.what[3] : 0, plane.z, Math.atan2(plane.dx, plane.dz), 1, 1, .3, now.time * 1.3 % 1 + .001, 1, 1, 1, 1); }
        else if (wings.length && !now.still && now.rain < .5 && (plane.wait -= dt) < 0) { const a = rnd() * 2 * PI, far = view.w + view.up + 9, side = rnd() * 10 - 5; plane.what = some(wings); plane.dx = Math.sin(a); plane.dz = Math.cos(a); plane.x = view.x - plane.dx * far + plane.dz * side; plane.z = view.z - plane.dz * far - plane.dx * side; plane.left = far * 2; plane.on = true; }
        for (const l of lots.values()) l.cull(view);
    }
    return { group, plan, step, get count() { return n; }, clear() { n = 0; plane.on = false; }, dispose() { for (const l of lots.values()) l.dispose(); } };
}
