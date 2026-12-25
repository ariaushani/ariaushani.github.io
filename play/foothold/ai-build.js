// Where a rival puts its buildings, and who puts them up.
import { BUILDINGS, SHALLOW, TICK } from './data.js';
import { hypot } from './util.js';
import { canPlace, midOf as mid } from './sim.js';
import { far, front, guns, nearTo } from './ai-sight.js';

const TRIES = 24;                              // of the best places, how many are put to the rules before giving up

// The ways its workers walk between what they gather and where they bring it. Nothing should stand on those.
function lanes(W) {
    const out = [], got = new Set(), drops = W.mine.filter(b => BUILDINGS[b.type].takes);
    for (const u of W.workers) {
        const k = u.task;
        if (k?.kind !== 'gather' || BUILDINGS[k.what]) continue;
        const d = drops.slice().sort((a, b) => nearTo(a, k.x, k.z) - nearTo(b, k.x, k.z))[0];
        if (!d) continue;
        const key = `${d.id} ${k.x >> 2} ${k.z >> 2}`;
        if (got.has(key)) continue;
        got.add(key);
        out.push({ ax: k.x, az: k.z, bx: d.x + d.size / 2, bz: d.z + d.size / 2 });
    }
    return out;
}
const toLane = (s, x, z) => { const dx = s.bx - s.ax, dz = s.bz - s.az, k = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1))); return hypot(s.ax + dx * k - x, s.az + dz * k - z); };

// The best place for a building within `reach` of (cx, cz). `worth(x, z)` says how bad a middle point is; room to walk round it and open lanes are looked after here.
export function findSpot(W, type, cx, cz, reach, worth) {
    const { state, p, me, brain } = W, { size, owner, taken, map: { ground } } = state, { size: n, flat } = BUILDINGS[type], { sight } = me, list = [], ways = lanes(W), hearths = W.by.hearth, frontier = type === 'hearth';
    const flats = new Set(W.by.farm.map(b => b.id)), dug = state.nodes.filter(o => o.kind !== 'tree' && o.kind !== 'ruin' && sight[o.z * size + o.x] && Math.abs(o.x - cx) < reach + 6 && Math.abs(o.z - cz) < reach + 6);
    const x0 = Math.max(1, Math.floor(cx - reach - n / 2)), x1 = Math.min(size - 1 - n, Math.ceil(cx + reach - n / 2)), z0 = Math.max(1, Math.floor(cz - reach - n / 2)), z1 = Math.min(size - 1 - n, Math.ceil(cz + reach - n / 2));
    for (let z = z0; z <= z1; z++) next: for (let x = x0; x <= x1; x++) {
        const mx = x + n / 2, mz = z + n / 2;
        if (hypot(mx - cx, mz - cz) > reach) continue;
        for (let j = z; j < z + n; j++) for (let i = x; i < x + n; i++) { const c = j * size + i; if (taken[c] || ground[c] >= SHALLOW || !sight[c] || (owner[c] !== p && !(frontier && owner[c] < 0))) continue next; }
        let tight = 0;
        for (let j = z - 1; j <= z + n; j++) for (let i = x - 1; i <= x + n; i++) if (j < z || j === z + n || i < x || i === x + n) { const c = j * size + i; if (taken[c] ? !flats.has(taken[c]) : ground[c] > SHALLOW) tight++; }
        if (!flat && tight > n * 2 + 1) continue;
        let bad = worth(mx, mz) + tight * (flat ? .25 : 1.1);
        for (const w of ways) if (toLane(w, mx, mz) < n / 2 + (flat ? .2 : .8)) bad += flat ? 1.5 : 5;
        for (const o of dug) if (nearTo({ x, z, size: n }, o.x + .5, o.z + .5) < 1.7) bad += 1.6;
        if (!flat) for (const h of hearths) if (Math.max(h.x - x - n, x - h.x - h.size, h.z - z - n, z - h.z - h.size) < 2) bad += 6;
        if (brain.alarm && far(brain.alarm, mx, mz) < 9) bad += 20;
        list.push({ x, z, bad });
    }
    list.sort((a, b) => a.bad - b.bad || a.z - b.z || a.x - b.x);
    for (let k = 0, tries = 0; k < list.length && tries < TRIES; k++) {
        const s = list[k];
        // Refused places come in clumps, so after a while look further down the list.
        if (tries > 8 && k % 5) continue;
        tries++;
        if (canPlace(state, p, type, s.x, s.z).ok) return s;
    }
    return null;
}

// Who goes to build at (x, z): whoever is near, has little in hand, and isn't building something else.
function hire(W, x, z, n) {
    const { brain, t } = W, cost = u => far(u, x, z) + (u.carry?.n || 0) * .5 - (u.task ? 0 : 6);
    return W.workers.filter(u => u.task?.kind !== 'build' && u.id !== brain.scout?.id && !(brain.fled[u.id] > t) && !u.drive).map(u => [cost(u), u]).sort((a, b) => a[0] - b[0] || a[1].id - b[1].id).slice(0, n).map(e => e[1]);
}
// Send `n` of them to put it up at a spot that findSpot gave.
export function raiseAt(W, type, s, n) {
    const crew = hire(W, s.x + BUILDINGS[type].size / 2, s.z + BUILDINGS[type].size / 2, n);
    return crew.length > 0 && W.order({ do: 'place', type, x: s.x, z: s.z, ids: crew.map(u => u.id) }).ok;
}
export function place(W, type, cx, cz, reach, worth, n) {
    const s = findSpot(W, type, cx, cz, reach, worth);
    return !!s && raiseAt(W, type, s, n);
}

// ---- Each kind has its own idea of a good place.
export function build(W, type) {
    const { brain, home } = W, f = front(W), hearths = W.up('hearth').sort((a, b) => a.id - b.id), town = hearths[0] ? mid(hearths[0]) : home, toward = (x, z) => (x - town.x) * f.x + (z - town.z) * f.z, off = (x, z) => far(town, x, z);
    const others = (kind, x, z) => W.by[kind].reduce((s, b) => Math.min(s, far(mid(b), x, z)), 99);
    switch (type) {
        // Houses and farms behind the Hearth, close together; whatever trains soldiers in front of it.
        case 'house': return hearths.some(h => place(W, type, h.x + 2, h.z + 2, 13, (x, z) => Math.abs(far(mid(h), x, z) - 8) * .7 + toward(x, z) * .22 + Math.min(4, others('house', x, z)) * .4, 1));
        case 'farm': return hearths.some(h => place(W, type, h.x + 2, h.z + 2, 12, (x, z) => Math.max(0, far(mid(h), x, z) - 5) + toward(x, z) * .15 + Math.min(6, others('farm', x, z)) * .25, 3));
        case 'library': case 'market': return place(W, type, town.x, town.z, 13, (x, z) => Math.abs(off(x, z) - 8.5) * .7 + toward(x, z) * .2, 3);
        case 'barracks': case 'yard': case 'foundry': case 'airfield':
            return hearths.some((h, k) => k < 2 && place(W, type, h.x + 2 + f.x * 7, h.z + 2 + f.z * 7, 12, (x, z) => Math.abs(off(x, z) - 10) * .6 - toward(x, z) * .3, W.me.age > 1 ? 4 : 3));
        case 'beacon': return place(W, type, town.x - f.x * 5, town.z - f.z * 5, 14, (x, z) => off(x, z) * .8 + toward(x, z) * .4, 9);
        case 'tower': {
            // First where we were hit, then out in front, never two side by side.
            const spots = [...brain.hurts].reverse().slice(0, 2).map(h => ({ x: h.x, z: h.z })).concat(hearths.map(h => ({ x: h.x + 2 + f.x * 11, z: h.z + 2 + f.z * 11 })), W.up('depot').map(mid));
            return spots.some(s => W.by.tower.every(b => far(mid(b), s.x, s.z) > 7) && place(W, type, s.x, s.z, 7, (x, z) => far(s, x, z) - toward(x, z) * .1 + Math.max(0, 7 - others('tower', x, z)) * 3 + guns(W, x, z).n * 9, 3));
        }
    }
    return false;
}

// ---- Keeping what there is: finish what stands half built, mend what is broken.
export function upkeep(W) {
    const { brain, t, workers, mine } = W, at = new Map(), quiet = b => !brain.alarm || nearTo(b, brain.alarm.x, brain.alarm.z) > 9;
    for (const u of workers) for (const k of [u.task, ...u.queue]) if (k?.kind === 'build') at.set(k.id, (at.get(k.id) || 0) + 1);
    for (const b of mine) {
        const n = at.get(b.id) || 0, hurt = b.done >= 1 && b.hp < b.max * .85 && t - b.hurtAt > 4 * TICK;
        if (b.done >= 1 && !hurt) continue;
        if (!quiet(b) && !(b.type === 'beacon' && b.done < 1)) continue;
        const want = b.type === 'beacon' && b.done < 1 ? 9 : b.type === 'hearth' ? b.done < 1 ? 5 : 2 : BUILDINGS[b.type].time > 20 && b.done < 1 ? 2 : 1;
        if (n >= want || (hurt && n)) continue;
        const crew = hire(W, b.x + b.size / 2, b.z + b.size / 2, want - n).filter(u => far(u, b.x, b.z) < (b.type === 'beacon' || !n ? 60 : 18));
        if (crew.length) W.order({ do: 'use', ids: crew.map(u => u.id), id: b.id });
    }
}
