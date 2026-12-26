// The railway of a town, from the fifth age on: a straight track from the station out over the edge of the map, and a train that comes in, waits, and goes back out.
//
//   const r = createRails(solid, { ground, fx }); scene.add(r.group)
//   r.plan(s, T, stations, others, L)   after every change; stations and others as the town view knows them: { x, z, w, d, p }, L the land
//   r.near(x, z) → true where the track lies (no tree and no cottage there)        r.step(dt, view, now)        r.clear()  r.dispose()
import * as THREE from '../lib/three.js';
import { KIND, N } from '../sim/land.js';
import { Lot, has, model } from './stock.js';
import { OUT } from './ground.js';

const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]], FAR = OUT - 4, STOP = 11, AWAY = 26, TOP = 4.6;
// What runs in each age: [model, what to give it, how long it is, turned round], from the engine back.
const TRAINS = {
    5: [[['locomotive', {}, 2.1, 0], ['railcar', { seats: 1, v: 1 }, 1.12, 0], ['railcar', { seats: 1, v: 1 }, 1.12, 0], ['railcar', { load: 'coal' }, 1.12, 0]], [['locomotive', {}, 2.1, 0], ['railcar', { load: 'coal' }, 1.12, 0], ['railcar', { load: 'wares', v: 1 }, 1.12, 0], ['railcar', { load: 'wares', v: 2 }, 1.12, 0]]],
    6: [[['train', { cars: 1, v: 0 }, 1.64, 0], ['train', { cars: 1, v: 0 }, 1.64, 1]], [['train', { cars: 1, v: 2 }, 1.64, 0], ['train', { cars: 1, v: 2 }, 1.64, 1]]],
    7: [[['maglevtrain', { cars: 1 }, 2.9, 0], ['maglevtrain', { cars: 1 }, 2.9, 1]]]
};

export function createRails(solid, { ground, fx }) {
    const group = new THREE.Group(), lots = new Map(); let line = null, train = [], long = 0, at = 0, go = 0, wait = 0, trip = 0, sets = [], puff = 0;
    const lot = (name, args, room = 6) => { const key = name + JSON.stringify(args); let l = lots.get(key); if (!l) { l = new Lot(model(name, args), solid, room); lots.set(key, l); group.add(l.mesh); } return l; };
    // The straight way out that meets no house. Water costs something, so it is crossed only where it must be.
    function seek(q, others, L) {
        let best = null, least = 60; for (const [dx, dz] of DIRS) for (const side of [0, -1, 1, -2, 2]) {
            const half = (dx ? q.w : q.d) / 2, wide = (dx ? q.d : q.w) / 2 - .6; if (Math.abs(side) > wide) continue; const x = q.x + dx * half + dz * side, z = q.z + dz * half + dx * side; let cost = Math.abs(side) * 1.5, n = 0;
            for (; cost < least; n++) { const u = x + dx * (n + .5), v = z + dz * (n + .5); if (u < 0 || v < 0 || u >= N || v >= N) break; if (others.some(o => Math.abs(u - o.x) < o.w / 2 + .55 && Math.abs(v - o.z) < o.d / 2 + .55)) { cost = 1e9; break; } const k = L.kind[Math.floor(v) * N + Math.floor(u)]; cost += k === KIND.water || k === KIND.deep ? 1.4 : .25 + Math.min(3, L.steep(Math.floor(u), Math.floor(v))) * 1.2; }
            if (cost < least) { least = cost; best = { x, z, dx, dz, len: n + FAR, a: Math.atan2(dx, dz) }; }
        } return best;
    }
    function plan(s, T, stations, others, L) {
        for (const l of lots.values()) l.clear(); sets = TRAINS[Math.min(7, s.age)] || []; const was = line; line = null; if (T.body !== 'earth' || s.age < 5 || !stations.length || !has('railtrack')) return;
        for (const q of stations) { line = seek(q, others.filter(o => o !== q), L); if (line) break; } if (!line) return; if (!was || was.x !== line.x || was.z !== line.z || was.a !== line.a) { at = line.len + 9; go = 0; wait = 5; }
        for (let i = 0; i < line.len; i++) { const x = line.x + line.dx * (i + .5), z = line.z + line.dz * (i + .5), y = ground.y(x, z), over = ground.wet(x, z) || y < .02; lot(over ? 'trestle' : 'railtrack', {}, 48).add(x, over ? .1 : y + .03, z, line.a, 1, 1, i * .37 % 1, 0, 1, 1, 1, 0); }
    }
    const height = d => { const x = line.x + line.dx * d, z = line.z + line.dz * d; return Math.max(.1, ground.y(x, z) + .03); };
    const make = () => { train = sets[trip++ % sets.length] || []; long = train.reduce((n, c) => n + c[2], 0); };
    function step(dt, view, now) {
        for (const [k, l] of lots) if (!k.startsWith('railtrack') && !k.startsWith('trestle')) l.clear(); if (!line || !sets.length) return; if (!train.length) make();
        // `at` is where its nose stands, counted from the station; it runs towards 0, waits, and runs back out again.
        if (wait > 0) { wait -= dt; if (wait <= 0) go = at > 3 ? -.01 : .01; } else { const left = go < 0 ? at - .4 : 1e9, top = go < 0 ? Math.min(TOP, .25 + Math.sqrt(Math.max(0, left) * 1.9)) : TOP; go += Math.max(-dt * 1.6, Math.min(dt * .8, (go < 0 ? -top : top) - go)); if (go < 0 && at < .5) { go = 0; at = .4; wait = STOP; } else if (go > 0 && at > line.len + 1) { go = 0; at = line.len + 1; wait = AWAY * (now.night > .6 ? 2 : 1); make(); } at += go * dt; }
        let d = at; for (const [name, args, size, back] of train) { const m = d + size / 2; if (m < line.len) { const x = line.x + line.dx * m, z = line.z + line.dz * m, l = lot(name, args); l.add(x, height(m), z, line.a + (back ? 0 : Math.PI), 1, 1, .3, 0, 1, 1, 1, now.evening > .5 || now.night > .3 ? 1 : 0); if (name === 'locomotive' && (puff -= dt * (.4 + Math.abs(go))) < 0) { puff = .55; fx.puff?.(x - line.dx * .9, height(m) + .95, z - line.dz * .9); } } d += size; }
        for (const l of lots.values()) l.cull(view);
    }
    const near = (x, z) => { if (!line) return false; const u = x - line.x, v = z - line.z, d = u * line.dx + v * line.dz; return d > -1 && d < line.len && Math.abs(u * line.dz - v * line.dx) < .95; };
    return { group, plan, step, near, get line() { return line; }, clear() { line = null; train = []; }, dispose() { for (const l of lots.values()) l.dispose(); } };
}
