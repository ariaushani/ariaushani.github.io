// Finds the way. Everybody going to the same place shares one field: the cost of walking there from any tile, worked out only as far as somebody asks.
// The answer depends on nothing but where things stand now, never on what was asked before, so a loaded game goes on exactly as the saved one would have.
import { BUILDINGS, UNITS } from './data.js';
import { clamp, hypot } from './util.js';

const SHALLOW = 4, DEEP = 5;                   // ground kinds: from DEEP up, nobody walks
export const FAR = 65535;                      // not reached
const RING = 512;                              // more than the dearest single step (255, slanting)
const BIG = .4;                                // bodies wider than this look for room
const CLOSE = 160;                             // cost within which a goal gets a field of its own; from further off, the field of its neighbourhood does
const SQUEEZE = 45;                            // what a gap one tile wide costs a big body on top
const BLOCK = 8;                               // tiles across a neighbourhood
const KEEP = 56;                               // fields held at once
const LOOK = 14;                               // tiles looked ahead along the way
const THIN = .2;                               // room a body needs at the least, when there isn't enough for all of it
const SPREAD = 2;                              // tiles to either side of the way that a crowd uses
const NEAR = .2, TOUCH = .12;                  // close enough to a spot, and to the side of a thing (beyond the body's own width)

// The cheapest ways to a set of tiles from all the others, spreading outwards ring by ring and stopping where nobody needs more.
// `cost` is a Uint8Array, 0 where nobody can go. A slanting step needs both tiles beside it open. `back` is the next tile on the way, -1 at the goal.
export class Field {
    constructor(size) {
        const n = size * size;
        this.size = size;
        this.dist = new Uint16Array(n); this.back = new Int16Array(n);
        this.next = new Int16Array(n); this.prev = new Int16Array(n); this.heads = new Int16Array(RING);     // lists of the tiles waiting at each cost
    }
    start(cost, goals) {
        this.cost = cost; this.at = 0; this.waiting = 0;
        this.dist.fill(FAR); this.heads.fill(-1);
        for (const t of goals) this.ease(t, 0, -1);
        return this;
    }
    ease(t, d, back) {
        const { dist, next, prev, heads } = this, old = dist[t];
        if (old <= d) return;
        if (old === FAR) this.waiting++;
        else {
            const a = prev[t], b = next[t];
            if (a >= 0) next[a] = b; else heads[old & RING - 1] = b;
            if (b >= 0) prev[b] = a;
        }
        const slot = d & RING - 1, first = heads[slot];
        dist[t] = d; this.back[t] = back; next[t] = first; prev[t] = -1; heads[slot] = t;
        if (first >= 0) prev[first] = t;
    }
    // Settle every tile at the present cost and move on to the next.
    ring() {
        const { size, cost, next, prev, heads } = this, last = size - 1, low = size * last, slot = this.at & RING - 1, d = this.at;
        for (let s = heads[slot]; s >= 0; s = heads[slot]) {
            const after = next[s], x = s % size;
            heads[slot] = after; this.waiting--;
            if (after >= 0) prev[after] = -1;
            const w = x > 0 && cost[s - 1], e = x < last && cost[s + 1], n = s >= size && cost[s - size], u = s < low && cost[s + size];
            if (w) this.ease(s - 1, d + w, s);
            if (e) this.ease(s + 1, d + e, s);
            if (n) {
                this.ease(s - size, d + n, s);
                if (w && cost[s - size - 1]) this.ease(s - size - 1, d + (cost[s - size - 1] * 181 >> 7), s);
                if (e && cost[s - size + 1]) this.ease(s - size + 1, d + (cost[s - size + 1] * 181 >> 7), s);
            }
            if (u) {
                this.ease(s + size, d + u, s);
                if (w && cost[s + size - 1]) this.ease(s + size - 1, d + (cost[s + size - 1] * 181 >> 7), s);
                if (e && cost[s + size + 1]) this.ease(s + size + 1, d + (cost[s + size + 1] * 181 >> 7), s);
            }
        }
        this.at++;
    }
    // Spread until tile `t` is settled. False if it can't be reached, or not for `most`.
    reach(t, most = FAR - 1) {
        while (this.dist[t] >= this.at) { if (!this.waiting || this.at > most) return false; this.ring(); }
        return this.dist[t] <= most;
    }
    all() { while (this.waiting) this.ring(); return this; }
}

export class Paths {
    constructor(state) {
        const n = state.size * state.size;
        this.state = state; this.size = state.size;
        this.slim = new Uint8Array(n); this.wide = new Uint8Array(n);      // what a step onto each tile costs a small body and a big one; 0 is blocked
        this.part = new Int16Array(n);                                     // tiles that can be walked between share a number
        this.anchors = new Int16Array(n); this.wideAnchors = new Int16Array(n); this.aims = new Map();
        this.fields = new Map(); this.spare = []; this.clock = 0;
        this.walk = new Int16Array(LOOK);
        this.stale = this.first = true;
    }
    // Something was built, felled or razed. The work is put off until somebody asks the way.
    dirty() { this.stale = true; }
    fresh() {
        if (!this.stale) return;
        this.stale = false;
        const { size, slim, wide, state } = this, { taken, buildings, map: { ground } } = state, n = size * size, now = new Uint8Array(n), changed = [];
        for (let t = 0; t < n; t++) now[t] = ground[t] < DEEP && !taken[t] ? 1 : 0;
        for (const b of buildings) if (BUILDINGS[b.type].flat) for (let j = b.z; j < b.z + b.size; j++) for (let i = b.x; i < b.x + b.size; i++) if (ground[j * size + i] < DEEP) now[j * size + i] = 1;
        for (let t = 0; t < n; t++) if (this.first || (slim[t] > 0) !== (now[t] > 0)) changed.push(t);
        if (!changed.length) return;
        const open = (i, j) => i >= 0 && j >= 0 && i < size && j < size && now[j * size + i];
        const price = t => {
            const i = t % size, j = (t - i) / size, water = ground[t] === SHALLOW ? 6 : 0;
            if (!now[t]) { slim[t] = wide[t] = 0; return; }
            const w = open(i - 1, j), e = open(i + 1, j), a = open(i, j - 1), b = open(i, j + 1), nw = open(i - 1, j - 1), ne = open(i + 1, j - 1), sw = open(i - 1, j + 1), se = open(i + 1, j + 1);
            const room = (a && ((w && nw) || (e && ne))) || (b && ((w && sw) || (e && se)));      // part of a square two tiles wide
            slim[t] = 10 + water + (room ? w && e && a && b ? 0 : 1 : 5);
            wide[t] = 10 + water + (room ? w && e && a && b && nw && ne && sw && se ? 0 : 5 : SQUEEZE);
        };
        if (this.first) changed.forEach(price);
        else {
            for (const c of changed) this.round(c, price);
            // A field that never got near the change is still good.
            for (const [key, f] of this.fields) if (changed.some(c => this.round(c, t => f.dist[t] < FAR))) { this.fields.delete(key); this.spare.push(f); }
        }
        this.first = false;
        this.aims.clear(); this.anchors.fill(-1); this.wideAnchors.fill(-1);
        this.divide();
    }
    // Visit a tile and the eight round it, stopping if `visit` says so.
    round(c, visit) {
        const { size } = this, x = c % size, z = (c - x) / size;
        for (let j = Math.max(0, z - 1); j <= Math.min(size - 1, z + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(size - 1, x + 1); i++) if (visit(j * size + i)) return true;
        return false;
    }
    divide() {
        const { size, slim, part } = this, n = size * size, list = new Int16Array(n);
        part.fill(0);
        for (let s = 0, id = 0; s < n; s++) {
            if (!slim[s] || part[s]) continue;
            let end = 1; list[0] = s; part[s] = ++id;
            for (let k = 0; k < end; k++) {
                const t = list[k], x = t % size;
                for (let w = 0; w < 4; w++) {
                    const to = w === 0 ? x > 0 ? t - 1 : -1 : w === 1 ? x < size - 1 ? t + 1 : -1 : w === 2 ? t - size : t + size;
                    if (to >= 0 && to < n && slim[to] && !part[to]) { part[to] = id; list[end++] = to; }
                }
            }
        }
    }
    tile(x, z) { return clamp(Math.floor(z), 0, this.size - 1) * this.size + clamp(Math.floor(x), 0, this.size - 1); }

    open(x, z) { this.fresh(); return x >= 0 && z >= 0 && x < this.size && z < this.size && this.slim[this.tile(x, z)] > 0; }
    // The closest open spot to a point, the point itself if it is open. With `part`, only spots in that part of the map.
    nearest(x, z, part = 0) {
        this.fresh();
        const { size, slim } = this, ci = clamp(Math.floor(x), 0, size - 1), cj = clamp(Math.floor(z), 0, size - 1), good = t => slim[t] && (!part || this.part[t] === part);
        if (x >= 0 && z >= 0 && x < size && z < size && good(cj * size + ci)) return { x, z };
        let best = null, least = Infinity;
        for (let r = 0; r < size && r - 1 < least; r++) for (let j = Math.max(0, cj - r); j <= Math.min(size - 1, cj + r); j++) for (let i = ci - r; i <= ci + r; i += r && Math.abs(j - cj) < r ? 2 * r : 1) {
            if (i < 0 || i >= size || !good(j * size + i)) continue;
            const u = clamp(x, i + .3, i + .7), v = clamp(z, j + .3, j + .7), d = hypot(u - x, v - z);
            if (d < least) { least = d; best = { x: u, z: v }; }
        }
        return best;
    }
    // Can a body `r` wide on each side walk straight from one point to the other?
    clear(x0, z0, x1, z1, r = .28) { this.fresh(); return this.sight(x0, z0, x1, z1, r, 0, this.slim, 255) >= 0; }
    // The same, column by column along the longer way. Gives what the walk costs, or -1 if something is in the way or a tile under the line itself costs more than `most`.
    // The thing `id` is never in the way.
    sight(x0, z0, x1, z1, r, id, cost, most) {
        const { size, state: { taken } } = this, flat = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
        let a0 = flat ? x0 : z0, a1 = flat ? x1 : z1, b0 = flat ? z0 : x0, b1 = flat ? z1 : x1, sum = 0;
        if (a1 < a0) { [a0, a1] = [a1, a0]; [b0, b1] = [b1, b0]; }
        const lean = a1 - a0 > 1e-6 ? (b1 - b0) / (a1 - a0) : 0, long = Math.sqrt(1 + lean * lean), h = r * long, end = Math.floor(a1 + r);
        for (let i = Math.floor(a0 - r); i <= end; i++) {
            const u = clamp(i, a0, a1), v = clamp(i + 1, a0, a1), p = b0 + (u - a0) * lean, q = b0 + (v - a0) * lean, top = Math.floor(Math.max(p, q) + h);
            for (let j = Math.floor(Math.min(p, q) - h); j <= top; j++) {
                if (i < 0 || j < 0 || i >= size || j >= size) return -1;
                const t = flat ? j * size + i : i * size + j;
                if (!cost[t] && !(id && taken[t] === id)) return -1;
            }
            if (v > u) {
                const mid = Math.floor((p + q) / 2), c = cost[flat ? mid * size + i : i * size + mid];
                if (c > most) return -1;
                sum += c * (v - u);
            }
        }
        return sum * long;
    }

    // What going to a tile means from one part of the map: the tiles that count as being there, and the box to touch if a thing stands on it.
    aim(goal, part) {
        const key = part * 16384 + goal, known = this.aims.get(key);
        if (known) return known;
        const { size, slim, state: { taken } } = this, id = slim[goal] ? 0 : taken[goal];
        let aim = null;
        if (slim[goal] && this.part[goal] === part) aim = { tiles: [goal], id: 0, box: null, stuck: false, key: goal };
        else if (id) {
            let i0 = goal % size, j0 = (goal - i0) / size, i1 = i0, j1 = j0;
            while (i0 > 0 && taken[j0 * size + i0 - 1] === id) i0--;
            while (j0 > 0 && taken[(j0 - 1) * size + i0] === id) j0--;
            while (i1 < size - 1 && taken[j1 * size + i1 + 1] === id) i1++;
            while (j1 < size - 1 && taken[(j1 + 1) * size + i1] === id) j1++;
            const tiles = [];
            let mine = -1;
            for (let j = Math.max(0, j0 - 1); j <= Math.min(size - 1, j1 + 1); j++) for (let i = Math.max(0, i0 - 1); i <= Math.min(size - 1, i1 + 1); i++) {
                const t = j * size + i;
                if (slim[t]) { tiles.push(t); if (mine < 0 && this.part[t] === part) mine = t; }
            }
            if (mine >= 0) aim = { tiles, id, box: [i0, j0, i1 + 1, j1 + 1], stuck: false, key: j0 * size + i0, mine };
        }
        // Nobody can get there from here, so the closest place anybody can get to stands in for it.
        if (!aim) { const p = this.nearest(goal % size + .5, Math.floor(goal / size) + .5, part), t = this.tile(p.x, p.z); aim = { tiles: [t], id: 0, box: null, stuck: true, key: t }; }
        this.aims.set(key, aim);
        return aim;
    }
    // One tile that stands for all those near `t` which it can be walked to from without leaving the neighbourhood, so that a crowd with many goals close together
    // still shares its way there. A big body's neighbours are only those it can reach without squeezing.
    anchor(t, big) {
        const anchors = big ? this.wideAnchors : this.anchors, cost = big ? this.wide : this.slim;
        if (anchors[t] >= 0) return anchors[t];
        const { size } = this, x0 = Math.floor(t % size / BLOCK) * BLOCK, z0 = Math.floor(Math.floor(t / size) / BLOCK) * BLOCK, list = [t], seen = new Set(list);
        let best = t, least = Infinity;
        if (cost[t] < SQUEEZE) for (const s of list) {
            const x = s % size, z = (s - x) / size, d = (x - x0 - BLOCK / 2 + .5) ** 2 + (z - z0 - BLOCK / 2 + .5) ** 2;
            if (d < least || (d === least && s < best)) { least = d; best = s; }
            for (const [i, j] of [[x - 1, z], [x + 1, z], [x, z - 1], [x, z + 1]]) {
                const to = j * size + i;
                if (i >= x0 && j >= z0 && i < x0 + BLOCK && j < z0 + BLOCK && i < size && j < size && cost[to] && cost[to] < SQUEEZE && !seen.has(to)) { seen.add(to); list.push(to); }
            }
        }
        for (const s of list) anchors[s] = best;
        return best;
    }
    field(key, big, goals) {
        key = key * 2 + big;
        let f = this.fields.get(key);
        if (!f) {
            if (this.fields.size >= KEEP) {
                let old = null, least = Infinity;
                for (const [k, g] of this.fields) if (g.used < least) { least = g.used; old = k; }
                this.spare.push(this.fields.get(old)); this.fields.delete(old);
            }
            f = (this.spare.pop() || new Field(this.size)).start(big ? this.wide : this.slim, goals);
            this.fields.set(key, f);
        }
        f.used = ++this.clock;
        return f;
    }

    // Which way should this body walk to reach (x, z)? `dx, dz` has length 1, or 0 once `there`. If something stands on the spot, `there` means close enough to touch it.
    // `stuck` means it can't be reached at all: the way given leads to the closest place that can. Fields are shared by place, so `key` changes nothing.
    toward(body, x, z, key, out = {}) {
        const kind = UNITS[body.line], r = body.body ?? kind?.body ?? .3, { size } = this;
        out.stuck = out.there = false;
        if (kind?.fly) return this.go(out, x - body.x, z - body.z, NEAR * 1.5);
        this.fresh();
        x = clamp(x, .01, size - .01); z = clamp(z, .01, size - .01);
        const here = this.tile(body.x, body.z), goal = this.tile(x, z);
        if (!this.slim[here]) {                // shoved into something, or built over: step out first
            const p = this.nearest(body.x, body.z) || body;
            return this.go(out, p.x - body.x, p.z - body.z, 0);
        }
        const aim = this.aim(goal, this.part[here]), { box, id } = aim;
        out.stuck = aim.stuck;
        if (aim.stuck) { const i = aim.key % size, j = (aim.key - i) / size; x = clamp(x, i + .3, i + .7); z = clamp(z, j + .3, j + .7); }
        if (box) { x = clamp(body.x, box[0], box[2]); z = clamp(body.z, box[1], box[3]); }
        const dx = x - body.x, dz = z - body.z, far = hypot(dx, dz), stop = box ? r + TOUCH : NEAR;
        if (far <= stop) return this.go(out, dx, dz, stop);
        const big = r > BIG ? 1 : 0, cost = big ? this.wide : this.slim, short = box ? 1 - Math.min(r, .45) / far : 1;
        if (this.sight(body.x, body.z, body.x + dx * short, body.z + dz * short, r, id, cost, big ? 15 : 11) >= 0) return this.go(out, dx, dz, stop);

        // Close by, the goal's own field; further off, its neighbourhood's. Whoever is within `most` of the goal only gets closer from there on, and `most` always takes in
        // the place the neighbourhood's field leads to, so nobody turns back and forth between the two.
        const mark = box ? aim.mine : aim.key, post = this.anchor(mark, big), ax = Math.abs(here % size - mark % size), az = Math.abs(Math.floor(here / size) - Math.floor(mark / size));
        let f = null, last = false;
        if (Math.max(ax, az) * 10 < CLOSE + 60) { f = this.field(aim.key, big, aim.tiles); f.reach(post); last = f.reach(here, Math.max(CLOSE, f.dist[post])); }
        if (!last) { f = this.field(16384 + post, big, [post]); f.reach(here); }

        // Look along the way for the furthest point that can be walked to straight, as long as that is no dearer than the way itself: a line through water or a tight gap would
        // only lead back out again.
        const { walk } = this;
        let n = 0;
        for (let t = f.back[here]; t >= 0 && n < LOOK; t = f.back[t]) walk[n++] = t;
        if (!n) return this.go(out, dx, dz, stop);
        const end = f.back[walk[n - 1]] < 0 && last && !box, have = f.dist[here] + (big ? 24 : 15);
        for (let pass = 0; pass < 2; pass++) for (let k = n - 1; k > 0; k--) {
            const t = walk[k], exact = end && k === n - 1, u = exact ? x : this.mid(t, big, 1, t % size), v = exact ? z : this.mid(t, big, size, Math.floor(t / size)), wide = pass ? Math.min(r, THIN) : r;
            const c = this.sight(body.x, body.z, u, v, wide, id, cost, 255);
            if (c < 0 || c > have - f.dist[t]) continue;
            if (!exact && !pass && body.id) {
                // Everyone keeps a little to their own side of the way, so a crowd walks as a band and not in single file.
                const turn = body.id * 2.4, off = SPREAD * Math.sqrt(body.id * .618 % 1) * Math.min(1, hypot(u - body.x, v - body.z) / 6), p = u + Math.sin(turn) * off, q = v + Math.cos(turn) * off, to = this.tile(p, q), d = this.sight(body.x, body.z, p, q, r, id, cost, 255);
                if (d >= 0 && f.dist[to] < f.at && d <= have - f.dist[to]) return this.go(out, p - body.x, q - body.z, 0);
            }
            return this.go(out, u - body.x, v - body.z, 0);
        }
        const t = walk[0], exact = end && n === 1;
        return this.go(out, (exact ? x : this.mid(t, big, 1, t % size)) - body.x, (exact ? z : this.mid(t, big, size, Math.floor(t / size))) - body.z, 0);
    }
    // Where to cross a tile: its middle, or for a big body a little away from a wall on one side.
    mid(t, big, step, i) {
        if (!big) return i + .5;
        const a = i > 0 && this.slim[t - step] > 0, b = i < this.size - 1 && this.slim[t + step] > 0;
        return i + .5 + (a === b ? 0 : a ? -.2 : .2);
    }
    go(out, dx, dz, stop) {
        const d = hypot(dx, dz);
        out.there = stop > 0 && d <= stop;
        out.dx = out.there || !d ? 0 : dx / d; out.dz = out.there || !d ? 0 : dz / d;
        return out;
    }
}
