// Makes the land: its heights, its ground, where everybody starts and all there is to gather. The same random state always gives the same map.
// The land itself is never mirrored. What is fair is what lies on it: every find for one player has its twin, turned about the middle, for each of the others.
import { NODES } from './data.js';
import { FAR, Field } from './path.js';
import { clamp, fractal, hash, hypot, lerp, random, smooth } from './util.js';

const TAU = Math.PI * 2;
const GRASS = 0, DIRT = 1, SAND = 2, ROCK = 3, SHALLOW = 4, DEEP = 5, CLIFF = 6;     // ground kinds; the last two can't be walked on
const PLAIN = 8.5;                             // tiles round each start that are level
const HEART = 4;                               // and round the middle of the map, where the roads meet
const EDGE = 17;                               // no start is nearer than this to the edge of the map
const WADE = -.42;                             // water deeper than this can't be waded
const STEEP = .62, BROKEN = .44;               // rise across one tile that makes a cliff, and that joins a cliff already beside it
const RAMP = .3;                               // rise for each tile walked, on a ramp

// high: share of the land standing on each step. rise: height of a step. gentle: share of its edges that are slopes and not cliffs. roll: how much the rest of it rolls.
// shore: how steeply banks rise. lakes: how likely one is between two neighbours. cut: how loath roads are to cut through a cliff. ore: fields for each player far from home.
const LAND = {
    vale: { high: [.25, .08], rise: 1.3, roll: .62, gentle: .6, shore: .27, lakes: 1, cut: 60, trees: 1.06, ore: 2 },
    river: { high: [.21, .05], rise: 1.25, roll: .46, gentle: .6, shore: .25, lakes: .4, cut: 60, trees: 1, ore: 2 },
    crags: { high: [.52, .3, .11], rise: 1.32, roll: .5, gentle: .36, shore: .42, lakes: .5, cut: 36, trees: .92, ore: 3 }
};
const TREES = { 2: 390, 3: 350, 4: 295 };       // for each player, before the kind of land has its say

// ---------- Reading the land ----------
export const heightAt = (map, size, x, z) => {
    x = clamp(x, 0, size); z = clamp(z, 0, size);
    const i = Math.min(x | 0, size - 1), j = Math.min(z | 0, size - 1), u = x - i, v = z - j, k = j * (size + 1) + i, h = map.height;
    const a = h[k], b = h[k + 1], c = h[k + size + 1], d = h[k + size + 2];
    return a + (b - a) * u + (c - a + (a - b - c + d) * u) * v;
};
export const floorAt = (map, size, x, z) => Math.round(heightAt(map, size, x, z) * 8) / 8;

const FOOT = g => g >= DEEP ? 0 : g === SHALLOW ? 14 : 10;                            // what a step costs on foot
const WAYS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];

// ---------- The shape of the land ----------
class Shape {
    constructor(roll, size, land, players) {
        this.size = size; this.w = size + 1; this.c = size / 2; this.set = LAND[land]; this.roll = roll; this.seed = Math.floor(roll() * 90000);
        this.height = new Float32Array(this.w * this.w); this.ground = new Uint8Array(size * size); this.steep = new Float32Array(size * size);
        this.shore = new Float32Array(this.w * this.w).fill(99);      // tiles to the water's edge, less than 0 in the water
        this.ford = new Float32Array(this.w * this.w);                 // 1 where the bed is raised so it can be waded
        this.lane = new Float32Array(size * size).fill(99);            // tiles to the nearest of the main ways between starts
        this.trail = new Float32Array(size * size).fill(99);           // the same, for ways worn enough to see
        this.whim = Uint8Array.from(this.ground, (_, t) => hash(t % size >> 2, t / size >> 2, this.seed) * 5);
        this.lines = new Map(); this.ways = new Field(size); this.toll = new Uint8Array(size * size);
        this.place(players);
        if (land === 'river') this.river();
        this.lakes();
        this.raise();
        this.tidy();
        this.join();
        this.lanes();
        this.tidy();
        this.join();
        // Roads laid later may have broken into earlier ones: go over them all again, the ones to the middle last.
        for (let go = 0; go < 2; go++) for (const line of [...this.lines.values()].reverse()) this.cut(line, 1.7);
        this.tidy();
        this.join();
        this.measure();
    }
    noise(x, z, wide, k, layers = 2) { return fractal(x / wide, z / wide, this.seed + k, layers); }
    corners(x, z, reach, visit) {
        for (let j = Math.max(0, Math.ceil(z - reach)); j <= Math.min(this.size, z + reach); j++) for (let i = Math.max(0, Math.ceil(x - reach)); i <= Math.min(this.size, x + reach); i++) {
            const d = hypot(i - x, j - z);
            if (d <= reach) visit(j * this.w + i, d, i, j);
        }
    }
    // Everybody the same way out from the middle, evenly turned, so no one starts nearer to the middle or to a neighbour.
    place(n) {
        const { roll, c, size } = this, room = c - EDGE;
        this.spin = n === 3 ? roll() * TAU : Math.PI / 4 + (roll() - .5) * (n === 2 ? 1.1 : .8) + (n === 2 && roll() < .5 ? Math.PI / 2 : 0);
        this.turns = Array.from({ length: n }, (_, p) => this.spin + p * TAU / n);
        const r = Math.min(...this.turns.map(a => Math.min(room / Math.abs(Math.sin(a)), room / Math.abs(Math.cos(a)), size * .42)));
        this.starts = this.turns.map(a => ({ x: Math.round(c + Math.sin(a) * r), z: Math.round(c + Math.cos(a) * r) }));
    }
    toStart(x, z) { let d = 1e9; for (const s of this.starts) d = Math.min(d, hypot(x - s.x, z - s.z)); return d; }
    level(x, z) { return this.toStart(x, z) < PLAIN || hypot(x - this.c, z - this.c) < HEART; }
    wet(k, s) { if (s < this.shore[k]) this.shore[k] = s; }
    // One arm of water between each two neighbours, winding out from a pool with an island in it. Every arm has two fords, and the island one towards each start.
    river() {
        const { roll, c, size, turns } = this, n = turns.length, ring = size * .06 + 6, isle = size * .04 + 2.4, fords = [.4 + roll() * .08, .76 + roll() * .06];
        this.corners(c, c, ring + 9, (k, d, i, j) => {
            const bank = (this.noise(i, j, 6, 40) - .5) * 3.4;
            this.wet(k, Math.max(d - ring - bank, isle + bank * .8 - d));
            for (const a of turns) {
                const along = (i - c) * Math.sin(a) + (j - c) * Math.cos(a), off = Math.abs((i - c) * Math.cos(a) - (j - c) * Math.sin(a) + bank * .5);
                if (along > 0) this.ford[k] = Math.max(this.ford[k], smooth((3.6 - off) / 1.6));
            }
        });
        turns.forEach((a, p) => {
            const out = a + Math.PI / n, sx = Math.sin(out), sz = Math.cos(out), reach = Math.min((c + 7) / Math.abs(sx), (c + 7) / Math.abs(sz)), rim = Math.min(c / Math.abs(sx), c / Math.abs(sz));
            const wave = 7 + roll() * 2.5, phase = roll() * TAU, swing = 3.4 + roll() * 2.4, lean = (roll() - .5) * 5, wide = 3 + roll() * .8;
            for (let r = ring - 1; r < reach; r += .5) {
                const loose = smooth((r - ring + 1) / 13), off = loose * (swing * Math.sin(r / wave + phase) + lean * r / reach * 2 + (this.noise(r, p * 50, 10, 41) - .5) * 5);
                const x = c + sx * r + sz * off, z = c + sz * r - sx * off, cross = Math.max(...fords.map(f => smooth(1.9 - Math.abs(r - f * rim) / 2.4))), w = wide + (this.noise(r, p * 50 + 9, 7, 42) - .5) * 1.8 + cross * .9;
                this.corners(x, z, 9.5, (k, d) => { if (d - w < this.shore[k]) { this.shore[k] = d - w; this.ford[k] = cross; } });
            }
        });
    }
    // Lakes lie between neighbours, ponds anywhere away from the starts.
    lakes() {
        const { roll, c, size, set, turns } = this, n = turns.length, pools = [];
        const pool = (x, z, r) => {
            if (this.toStart(x, z) < r + 15.5 || Math.min(x, z, size - x, size - z) < 2 || pools.some(p => hypot(p[0] - x, p[1] - z) < p[2] + r + 9)) return false;
            pools.push([x, z, r]);
            const a = roll() * TAU, lobes = [[x, z, r], [x + Math.sin(a) * r * .95, z + Math.cos(a) * r * .95, r * .68], [x - Math.sin(a + .7) * r * .9, z - Math.cos(a + .7) * r * .9, r * .55]];
            this.corners(x, z, r * 2 + 11, (k, d, i, j) => {
                let s = 99;
                for (const [u, v, q] of lobes) { const e = hypot(i - u, j - v) - q, b = Math.max(0, 3 - Math.abs(s - e)) / 3; s = Math.min(s, e) - b * b * .75; }
                this.wet(k, s + (this.noise(i, j, 7, 50, 3) - .5) * 5.5);
            });
            return true;
        };
        if (this.shore.every(s => s === 99)) turns.forEach(a => {
            if (roll() > set.lakes) return;
            const out = a + Math.PI / n + (roll() - .5) * .5, r = size * (.27 + roll() * .1);
            pool(c + Math.sin(out) * r, c + Math.cos(out) * r, 4.6 + roll() * 2.6);
        });
        for (let k = 0, left = Math.round(n * set.lakes); k < 30 && left; k++) {
            const x = roll() * size, z = roll() * size, r = 1.8 + roll() * 1.3, near = Math.floor(z) * this.w + Math.floor(x);
            if (this.shore[near] > r + 7 && hypot(x - c, z - c) > size * .14 && pool(x, z, r)) left--;
        }
    }
    // Rolling country, with steps of high ground whose edges are cliffs in some places and slopes in others.
    raise() {
        const { size, w, set, height } = this, lift = new Float32Array(w * w), all = [];
        for (let j = 0, k = 0; j < w; j++) for (let i = 0; i < w; i++, k++) {
            const u = i + (this.noise(i, j, 17, 1) - .5) * 15, v = j + (this.noise(i, j, 17, 2) - .5) * 15, rim = Math.min(i, j, size - i, size - j);
            lift[k] = this.noise(u, v, 27, 3, 2) + (set.high.length > 2 ? .13 * smooth(1 - rim / 9) : 0);
            if ((i + j * 3) % 5 === 0) all.push(lift[k]);
        }
        all.sort((a, b) => a - b);
        const edges = set.high.map(share => all[Math.floor(all.length * (1 - share))]), soft = [];
        for (let k = 0; k < 400; k++) soft.push(this.noise(k % 20 * size / 20, Math.floor(k / 20) * size / 20, 13, 4));
        soft.sort((a, b) => a - b);
        const mild = soft[Math.floor(400 * (1 - set.gentle))];
        for (let j = 0, k = 0; j < w; j++) for (let i = 0; i < w; i++, k++) {
            const at = (a, b) => lift[clamp(j + b, 0, size) * w + clamp(i + a, 0, size)], fall = Math.max(.008, hypot(at(1, 0) - at(-1, 0), at(0, 1) - at(0, -1)) / 2);
            const wide = lerp(.9, 8, smooth((this.noise(i, j, 13, 4) - mild) / .1 + .5));
            let up = 0;
            for (const e of edges) up += smooth((lift[k] - e) / fall / wide + .5);
            height[k] = 1.05 + (this.noise(i, j, 36, 5, 3) - .5) * 2.6 * set.roll + (this.noise(i, j, 8, 6) - .5) * .26 + up * set.rise * smooth((this.toStart(i, j) - 14 + (this.noise(i, j, 8, 7) - .5) * 11) / 9);
        }
        for (const s of this.starts) {
            const level = clamp(height[s.z * w + s.x], .9, 1.5);
            this.corners(s.x, s.z, PLAIN + 6, (k, d) => { height[k] = lerp(level, height[k], smooth((d - PLAIN) / 6)); });
        }
        const level = Math.max(.7, height[this.c * w + this.c]);
        this.corners(this.c, this.c, HEART + 4, (k, d) => { height[k] = lerp(level, height[k], smooth((d - HEART) / 4)); });
        for (let k = 0; k < height.length; k++) {
            const s = this.shore[k];
            if (s > 20) continue;
            const bank = .05 + s * (s > 0 ? set.shore : .38), near = Math.max(0, 1 - Math.abs(height[k] - bank) / .6);
            height[k] = Math.max(-1.5, Math.min(height[k], bank) - near * near * .15);
            if (this.ford[k]) height[k] = Math.max(height[k], lerp(height[k], -.2, this.ford[k]));
        }
    }
    // What each tile is, from its four corners. Cliffs spread a little along their own line, so an edge is whole and not a row of holes.
    lay(x0 = 0, z0 = 0, x1 = this.size, z1 = this.size) {
        const { size, w, height: h, ground, steep } = this, more = [];
        for (let j = z0; j < z1; j++) for (let i = x0; i < x1; i++) {
            const t = j * size + i, k = j * w + i, a = h[k], b = h[k + 1], c = h[k + w], d = h[k + w + 1], mid = (a + b + c + d) / 4;
            steep[t] = Math.max(a, b, c, d) - Math.min(a, b, c, d);
            ground[t] = mid < WADE ? DEEP : steep[t] > STEEP ? CLIFF : mid < 0 ? SHALLOW : GRASS;
        }
        for (let j = z0; j < z1; j++) for (let i = x0; i < x1; i++) { const t = j * size + i; if (ground[t] < SHALLOW && steep[t] > BROKEN && this.count(t, CLIFF) > 1) more.push(t); }
        for (const t of more) ground[t] = CLIFF;
    }
    // A cliff of a tile or two is only a bump: smooth it away.
    tidy() {
        const { size, w, height: h, ground, steep } = this;
        this.lay();
        for (let go = 0, rough = true; rough && go < 4; go++) {
            rough = false;
            for (const patch of this.patches(g => g === CLIFF, 8)) if (patch.length < 4) for (const t of patch) {
                const k = (t - t % size) / size * w + t % size, four = [k, k + 1, k + w, k + w + 1], mid = four.reduce((s, q) => s + h[q], 0) / 4;
                for (const q of four) h[q] = lerp(mid, h[q], .35 / Math.max(.35, steep[t]));
                rough = true;
            }
            if (rough) this.lay();
        }
    }
    count(t, kind) {
        const x = t % this.size, z = (t - x) / this.size;
        let n = 0;
        for (const [a, b] of WAYS) if (x + a >= 0 && z + b >= 0 && x + a < this.size && z + b < this.size && this.ground[(z + b) * this.size + x + a] === kind) n++;
        return n;
    }
    // Joined tiles of the same sort, as lists. Walking needs a shared side (4), a cliff holds together at the corners too (8).
    patches(is, ways) {
        const { size, ground } = this, seen = new Uint8Array(ground.length), out = [];
        for (let s = 0; s < ground.length; s++) {
            if (seen[s] || !is(ground[s])) continue;
            const list = [s]; seen[s] = 1;
            for (const t of list) for (let w = 0, x = t % size, z = (t - x) / size; w < ways; w++) {
                const i = x + WAYS[w][0], j = z + WAYS[w][1], to = j * size + i;
                if (i >= 0 && j >= 0 && i < size && j < size && !seen[to] && is(ground[to])) { seen[to] = 1; list.push(to); }
            }
            out.push(list);
        }
        return out;
    }
    // The ways from one tile to the others when choosing where a road should run: it winds round what it can and cuts through what it must. A `straight` one minds nothing but water.
    roads(from, straight) {
        const { ground, steep, whim, toll, set } = this;
        for (let t = 0; t < toll.length; t++) { const g = ground[t], water = g === SHALLOW ? 12 : g === DEEP ? 190 : 0; toll[t] = Math.min(255, straight ? 8 + water : 4 + water + steep[t] * 14 + whim[t] + (g === CLIFF ? set.cut : 0)); }
        return this.ways.start(toll, [from]);
    }
    // Nothing that can be walked on is cut off: small pockets become bare rock, larger ones get a ramp or a ford.
    join() {
        const { size, starts, ground } = this, home = starts[0].z * size + starts[0].x;
        for (let go = 0; go < 14; go++) {
            const lost = this.patches(g => g < DEEP, 4).filter(p => !p.includes(home));
            if (!lost.length) return;
            for (const p of lost) if (p.length < 26) for (const t of p) ground[t] = CLIFF;
            const big = lost.filter(p => p.length > 25).sort((a, b) => b.length - a.length)[0];
            if (!big) return;
            const { dist, back } = this.roads(home).all(), inner = big.filter(t => this.count(t, CLIFF) + this.count(t, DEEP) === 0);
            const to = (inner.length ? inner : big).reduce((a, b) => dist[b] < dist[a] ? b : a);
            this.cut(this.route(back, to), 1.3);
        }
    }
    route(back, to) {
        const line = [];
        for (let t = to; t >= 0; t = back[t]) line.push([t % this.size + .5, Math.floor(t / this.size) + .5]);
        return this.even(line);
    }
    // Take the corners off a line.
    even(line) {
        for (let go = 0; go < 3; go++) for (let i = 1; i < line.length - 1; i++) line[i] = [0, 1].map(e => (line[i - 1][e] + 2 * line[i][e] + line[i + 1][e]) / 4);
        return line;
    }
    // Lay a walkable bed along a line: no steeper than a ramp, no deeper than a ford, level from side to side.
    cut(line, half) {
        const { size, w, height } = this, bed = line.map(([x, z]) => Math.max(-.2, heightAt(this, size, x, z))), still = line.map(([x, z]) => this.level(x, z)), near = new Map();
        for (let go = 0, moved = true; go < 200 && moved; go++) {
            moved = false;
            for (let i = 1; i < bed.length; i++) {
                const most = RAMP * hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]), over = Math.abs(bed[i] - bed[i - 1]) - most;
                if (over < .004 || (still[i] && still[i - 1])) continue;
                const s = Math.sign(bed[i] - bed[i - 1]) * over, a = still[i] ? 0 : still[i - 1] ? 1 : .5;
                bed[i] -= s * a; bed[i - 1] += s * (1 - a); moved = true;
            }
        }
        let x0 = size, z0 = size, x1 = 0, z1 = 0;
        line.forEach(([x, z], i) => {
            const [u, v] = line[Math.min(i + 1, line.length - 1)], dx = u - x, dz = v - z, long = dx * dx + dz * dz;
            this.corners(x, z, half + 2.4, (k, _, a, b) => {
                const t = long ? clamp(((a - x) * dx + (b - z) * dz) / long, 0, 1) : 0, d = hypot(a - x - dx * t, b - z - dz * t), n = near.get(k);
                if (d < half + 1.9 && (!n || d < n[0])) near.set(k, [d, long ? lerp(bed[i], bed[i + 1], t) : bed[i]]);
            });
        });
        for (const [k, [d, level]] of near) {
            const x = k % w, z = (k - x) / w;
            if (this.level(x, z)) continue;
            height[k] = lerp(height[k], level, 1 - smooth((d - half) / 1.9));
            x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
        }
        this.lay(Math.max(0, x0 - 2), Math.max(0, z0 - 2), Math.min(size, x1 + 2), Math.min(size, z1 + 2));
    }
    // The main ways: from each start to the middle, and round the outside from one start to the next. They are three tiles wide at least, whatever stands in between.
    lanes() {
        const { size, c, turns, starts, roll } = this, n = turns.length, tile = (x, z) => clamp(Math.floor(z), 1, size - 2) * size + clamp(Math.floor(x), 1, size - 2);
        const mark = (line, to, wide) => { for (const [x, z] of line) for (let j = Math.floor(z - wide); j <= z + wide; j++) for (let i = Math.floor(x - wide); i <= x + wide; i++) if (i >= 0 && j >= 0 && i < size && j < size) to[j * size + i] = Math.min(to[j * size + i], hypot(i + .5 - x, j + .5 - z)); };
        const gates = starts.map((s, p) => tile(s.x - Math.sin(turns[p]) * 13, s.z - Math.cos(turns[p]) * 13));
        const lay = (name, line, worn) => { this.cut(line, 1.7); this.lines.set(name, line); mark(line, this.lane, 3); if (worn) mark(line, this.trail, 3); };
        // From a start to the middle, by way of the open ground in front of it.
        const inwards = (p, straight) => {
            const { x, z } = starts[p], road = this.roads(gates[p], straight), line = [];
            road.reach(tile(c, c));
            for (let k = 0; k < 13; k++) line.push([x - Math.sin(turns[p]) * k, z - Math.cos(turns[p]) * k]);
            lay('middle' + p, this.even([...this.route(road.back, tile(c, c)), ...line.reverse()]), true);
        };
        starts.forEach((_, p) => inwards(p, false));
        // Whoever is left with a much longer walk to the middle gets a straighter road, cut through whatever made it long.
        for (let go = 0; go < n * 2; go++) {
            this.ways.start(Uint8Array.from(this.ground, FOOT), [tile(c, c)]);
            const far = starts.map(s => { const t = s.z * size + s.x; this.ways.reach(t); return this.ways.dist[t]; }), most = Math.max(...far);
            if (most < Math.min(...far) * 1.1) break;
            inwards(far.indexOf(most), true);
        }
        const wide = size * (.3 + roll() * .06);
        turns.forEach((a, p) => {
            const mid = tile(c + Math.sin(a + Math.PI / n) * wide, c + Math.cos(a + Math.PI / n) * wide), { back, dist } = this.roads(gates[p]).all();
            // The halfway point is moved to dry, open ground close to where it was wanted.
            let best = mid, least = 1e9;
            for (let t = 0; t < dist.length; t++) if (this.ground[t] < SHALLOW && this.steep[t] < .3) { const d = hypot(t % size - mid % size, (t - t % size - mid + mid % size) / size) * 12 + dist[t] / 20; if (d < least) { least = d; best = t; } }
            const out = this.route(back, best);
            const on = gates[(p + 1) % n], road = this.roads(best);
            road.reach(on);
            lay('round' + p, this.even([...this.route(road.back, on), ...out.slice(1)]), false);
        });
    }
    // How far each start has to walk to everywhere, and from that how even the walk to the middle and to the next start is, 1 being perfectly even.
    measure() {
        const { size, c, starts, ground } = this, n = starts.length, tile = s => s.z * size + s.x, cost = Uint8Array.from(ground, FOOT), spread = list => Math.max(...list) / Math.max(1, Math.min(...list));
        this.walks = starts.map(s => new Field(size).start(cost, [tile(s)]).all().dist);
        // The biggest bodies need two tiles. A way of that width from every start to every other is kept clear of whatever grows; land without one is no good.
        const room = Uint8Array.from(ground, (_, t) => t % size < size - 1 && t + size < ground.length && [t, t + 1, t + size, t + size + 1].every(q => ground[q] < DEEP) ? this.lane[t] < 1.5 ? 10 : 16 : 0);
        this.ways.start(room, [tile(starts[0])]);
        if (!starts.every(s => this.ways.reach(tile(s)))) { this.tilt = Infinity; return; }
        for (const s of starts) for (let t = tile(s), to = this.ways.back[t]; to >= 0; t = to, to = this.ways.back[t]) for (const q of [t, to, t - t % size + to % size]) for (const a of [q, q + 1, q + size, q + size + 1]) this.lane[a] = 0;
        this.tilt = Math.max(spread(this.walks.map(d => d[tile({ x: c, z: c })])), n > 2 ? spread(this.walks.map((d, p) => d[tile(starts[(p + 1) % n])] + d[tile(starts[(p + n - 1) % n])])) : 1);
    }
}

// ---------- Ground ----------
function paint(shape) {
    const { size, ground, steep, starts } = shape;
    for (let j = 0, t = 0; j < size; j++) for (let i = 0; i < size; i++, t++) {
        if (ground[t] !== GRASS) continue;
        const rough = shape.noise(i, j, 5, 20), broad = shape.noise(i, j, 15, 21, 3), h = heightAt(shape, size, i + .5, j + .5), shore = shape.shore[j * shape.w + i], crag = shape.count(t, CLIFF);
        let home = 99;
        for (const s of starts) home = Math.min(home, hypot(i + .5 - s.x, j + .5 - s.z));
        if (h < .5 + rough * .3 && shore < (shape.noise(i, j, 11, 22) - .38) * 11 + rough * 2) ground[t] = SAND;
        else if ((crag && rough + crag * .06 > .5) || (crag && steep[t] > .36) || h > 4.3 - broad * 1.2 + rough * .8) ground[t] = ROCK;
        else if (shape.trail[t] < .55 + rough * 1.1 && broad + rough > .72) ground[t] = DIRT;
        else if (home < 3.4 + rough * 3.2 || (home > 13 && broad + rough * .16 > .77)) ground[t] = DIRT;
    }
    // Specks of one tile, and corners sticking out, take after what is round them.
    for (let j = 1; j < size - 1; j++) for (let i = 1; i < size - 1; i++) {
        const t = j * size + i, g = ground[t], sides = [ground[t - 1], ground[t + 1], ground[t - size], ground[t + size]];
        if (g > ROCK || sides.filter(s => s === g).length > 1) continue;
        const most = sides.filter(s => s <= ROCK).sort((a, b) => sides.filter(s => s === b).length - sides.filter(s => s === a).length)[0];
        if (most !== undefined && sides.filter(s => s === most).length > 1) ground[t] = most;
    }
}

// ---------- What stands on it ----------
const RING = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
class Furnish {
    constructor(roll, shape) {
        Object.assign(this, { roll, shape, size: shape.size, c: shape.c, ground: shape.ground, steep: shape.steep, starts: shape.starts, turns: shape.turns, set: shape.set });
        this.nodes = []; this.sites = [];
        this.used = Uint8Array.from(this.ground, (_, t) => shape.lane[t] < 1.75 || shape.toStart(t % this.size + .5, Math.floor(t / this.size) + .5) < 6 ? 2 : 0);   // 1 holds something, 2 is kept clear
        this.spiral = [];
        for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) if (hypot(i, j) <= 7.2) this.spiral.push([i, j]);
        this.spiral.sort((a, b) => hypot(...a) - hypot(...b));
        this.home();
        this.wide();
        this.woods();
    }
    shut(i, j) { return i < 0 || j < 0 || i >= this.size || j >= this.size || this.ground[j * this.size + i] >= DEEP || this.used[j * this.size + i] === 1; }
    good(i, j) {
        const t = j * this.size + i;
        return i > 0 && j > 0 && i < this.size - 1 && j < this.size - 1 && !this.used[t] && this.ground[t] < SHALLOW && this.steep[t] <= .34;
    }
    // Can this tile be filled without cutting anything off? Its open sides must still reach each other round it, and everything beside it must keep an open tile to be reached from.
    loose(i, j) {
        const open = RING.map(([a, b]) => !this.shut(i + a, j + b));
        let sides = 0, joined = 0;
        for (let k = 0; k < 8; k += 2) { if (!open[k]) continue; sides++; if (open[k + 1] && open[(k + 2) % 8]) joined++; }
        if (!sides || (joined < 4 && sides - joined > 1)) return false;
        return RING.every(([a, b], k) => open[k] || !this.holds(i + a, j + b) || RING.some(([e, f]) => (a + e || b + f) && !this.shut(i + a + e, j + b + f)));
    }
    holds(i, j) { return i >= 0 && j >= 0 && i < this.size && j < this.size && this.used[j * this.size + i] === 1; }
    put(kind, i, j, look) {
        if (!this.good(i, j) || !this.loose(i, j)) return false;
        this.used[j * this.size + i] = 1;
        this.nodes.push({ kind, x: i, z: j, left: NODES[kind].left, full: NODES[kind].left, look });
        return true;
    }
    // A patch of `count` things round a point. `wild` is how far its outline strays from a circle; woods also get small glades.
    grow(kind, [x, z], count, wild) {
        const { size, shape } = this, reach = Math.ceil(Math.sqrt(count) * 1.2 + 5), list = [], wood = kind === 'tree', family = this.roll() < .5 ? 0 : 4;
        for (let j = Math.floor(z - reach); j <= z + reach; j++) for (let i = Math.floor(x - reach); i <= x + reach; i++) {
            if (!this.good(i, j)) continue;
            const g = this.ground[j * size + i];
            list.push([hypot(i + .5 - x, j + .5 - z) + (shape.noise(i, j, 4.5, 30) - .5) * wild + hash(i, j, shape.seed + 31) * (wood ? 1.1 : 1.9) + (wood ? (shape.noise(i, j, 2.6, 32, 1) < .22 ? 3 : 0) + (g === SAND ? 5 : g === ROCK ? 1.5 : 0) : 0), i, j]);
        }
        list.sort((a, b) => a[0] - b[0] || a[2] - b[2] || a[1] - b[1]);
        let left = count;
        for (const [, i, j] of list) {
            if (!left) break;
            const look = Math.floor(this.roll() * (wood ? 4 : 8)), odd = wood && this.roll() < .14;
            if (this.put(kind, i, j, wood ? (family + look + (odd ? 4 : 0)) % 8 : look)) left--;
        }
        if (kind === 'ore' || kind === 'crystal' || kind === 'ruin') this.bare(x, z, kind);
        this.sites.push({ x, z, r: Math.sqrt(count / (wood ? 1.75 : 1.6)) });
    }
    // Ore and crystal break through bare rock; ruins stand on trodden earth.
    bare(x, z, kind) {
        for (let j = Math.floor(z - 4); j <= z + 4; j++) for (let i = Math.floor(x - 4); i <= x + 4; i++) {
            if (i < 0 || j < 0 || i >= this.size || j >= this.size || this.ground[j * this.size + i] > DIRT) continue;
            if (hypot(i + .5 - x, j + .5 - z) < (kind === 'ruin' ? .6 : 1.2) + this.shape.noise(i, j, 2.2, 33) * 2.6) this.ground[j * this.size + i] = kind === 'ruin' ? DIRT : ROCK;
        }
    }
    // The nearest point to (x, z) with good ground all round it.
    near(x, z, r) {
        const reach = Math.ceil(r), all = Math.PI * r * r;
        for (const [a, b] of this.spiral) {
            const i = Math.floor(x) + a, j = Math.floor(z) + b;
            let n = 0;
            if (!this.good(i, j)) continue;
            for (let v = -reach; v <= reach; v++) for (let u = -reach; u <= reach; u++) if (hypot(u, v) <= r && this.good(i + u, j + v)) n++;
            if (n > all * (r > 2.5 ? .6 : .72)) return [i + .5, j + .5];
        }
        return null;
    }
    // The same spot for everyone: `r` tiles from the middle, `a` round from the line to each start. Null if anybody's twin would be bad, or more than `slack` tiles further to walk.
    twins(r, a, need, gap, home, slack) {
        const out = [];
        for (const turn of this.turns) {
            const x = this.c + Math.sin(turn + a) * r, z = this.c + Math.cos(turn + a) * r, m = need + 1.5;
            if (x < m || z < m || x > this.size - m || z > this.size - m || this.shape.toStart(x, z) < home + need || this.crowded(x, z, need, gap, out)) return null;
            const spot = this.near(x, z, need);
            if (!spot || this.shape.toStart(...spot) < home + need || this.crowded(...spot, need, gap, out)) return null;
            out.push(spot);
        }
        const walks = out.map((s, p) => this.shape.walks[p][Math.floor(s[1]) * this.size + Math.floor(s[0])] / 10);
        return Math.max(...walks) - Math.min(...walks) > slack ? null : out;
    }
    crowded(x, z, r, gap, more) { return this.sites.some(s => hypot(s.x - x, s.z - z) < s.r + r + gap) || more.some(s => hypot(s[0] - x, s[1] - z) < r * 2 + gap); }
    // Try places between `from` and `to` (shares of the map's width from the middle) until everyone has one. What can't be spaced well is packed closer.
    each(kind, count, from, to, { gap = 4, home = 15, wild = 1.6 } = {}) {
        const need = Math.max(1.6, Math.sqrt(count / 1.75)), n = this.turns.length;
        for (let go = 0; go < 110; go++) {
            const spots = this.twins(this.size * Math.sqrt(lerp(from * from, to * to, this.roll())), (this.roll() - .5) * TAU / n, need, gap * (1 - go / 140), home, 3 + go * .1);
            if (!spots) continue;
            for (const s of spots) this.grow(kind, s, count, wild);
            return;
        }
        // Broken land may have no such place left. Then everyone gets one the same walk away instead, nearer to them than to anybody else.
        for (let go = 0, walk = 0; go < 6; go++) {
            const spots = [];
            for (let p = 0; p < n; p++) for (let k = 0; k < 90 && spots.length === p; k++) {
                const x = this.roll() * this.size, z = this.roll() * this.size, t = Math.floor(z) * this.size + Math.floor(x), all = this.shape.walks.map(d => d[t] / 10);
                if (all[p] > Math.min(...all) || (p && Math.abs(all[p] - walk) > 4 + go) || this.shape.toStart(x, z) < home + need || this.crowded(x, z, need, 1.5, spots)) continue;
                const spot = this.near(x, z, need);
                if (!spot || this.crowded(...spot, need, 1.5, spots)) continue;
                if (!p) walk = all[p];
                spots.push(spot);
            }
            if (spots.length < n) continue;
            for (const s of spots) this.grow(kind, s, count, wild);
            return;
        }
    }
    // Round every start, the same finds the same way round and the same distance away. The side towards the middle stays open.
    home() {
        const { roll, starts, turns } = this, order = [['berry', 6 + Math.floor(roll() * 2), .22, 7.2], ['tree', 29, .42, 10.3], ['ore', 6, .24, 9.6], ['tree', 27, .42, 10.3], ['berry', 6, .22, 7.4]];
        for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(roll() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
        const spare = order.map(() => .3 + roll()), all = spare.reduce((a, b) => a + b), room = TAU - 1.2 - order.reduce((a, o) => a + o[2] * 2, 0);
        const spots = [];
        let a = .6 - spare[0] / all * room * .5;
        order.forEach(([kind, count, half, r], i) => { a += spare[i] / all * room + half; spots.push([kind, count, r + roll() * .5, a]); a += half; });
        for (const [kind, count, r, turn] of spots) starts.forEach((s, p) => { const b = turns[p] + Math.PI + turn; this.grow(kind, [s.x + Math.sin(b) * r, s.z + Math.cos(b) * r], count, kind === 'tree' ? 3 : 1.2); });
        // A second field of ore, a short walk further out on the side towards the middle.
        const side = roll() < .5 ? -1 : 1;
        for (let go = 0; go < 60; go++) {
            const b = side * (go % 2 ? -1 : 1) * (.5 + roll() * .9), r = 15.5 + roll() * 3.5 + go / 20, [s] = starts, x = s.x + Math.sin(turns[0] + Math.PI + b) * r - this.c, z = s.z + Math.cos(turns[0] + Math.PI + b) * r - this.c;
            const spots = this.twins(hypot(x, z), Math.atan2(x, z) - turns[0], 1.9, 2.2, 12, 8);
            if (spots) { for (const q of spots) this.grow('ore', q, 5, 1.2); break; }
        }
    }
    // The rest of the riches, thickest where the players meet.
    wide() {
        const { set, c, turns } = this, n = turns.length, heart = this.near(c, c, 2.2) || this.near(c, c, 1.6) || this.near(c, c, 1.1);
        if (heart) this.grow('crystal', heart, 6, 1.4);
        this.each('crystal', 5, .1, .2, { gap: 3, home: 18 });
        this.each('crystal', 4, .2, .4, { gap: 5, home: 18 });
        for (let k = 0; k < set.ore; k++) this.each('ore', 6, k ? .22 : .12, k ? .56 : .3, { gap: 4, home: 19 });
        this.each('berry', 7, .15, .55, { gap: 3, home: 17 });
        for (let k = 0, most = n === 2 ? 4 : n === 3 ? 3 : 2; k < most; k++) this.each('ruin', 1, k ? .12 : .25, k ? .46 : .6, { gap: 3.5, home: 15 });
    }
    woods() {
        const { roll, set, size, c, turns, starts, shape } = this, n = turns.length, most = Math.round(TREES[n] * set.trees * n), trees = () => this.nodes.reduce((a, o) => a + (o.kind === 'tree'), 0);
        const alone = Math.round(most * .08 / n);
        for (let go = 0; go < 24 && trees() < most - (alone + (n === 3 ? 60 : 12)) * n; go++) this.each('tree', Math.min(Math.floor(roll() < .3 ? 38 + roll() * 24 : 15 + roll() * 17), Math.max(14, Math.round((most - trees()) / n) - alone)), .08, .68, { gap: 2.6 - go * .06, home: 13.5, wild: 4.2 });
        // With three players some corners of the square have no twin, and broken land may have too few good pairs. Those places are planted in turn, one wood on each player's side.
        for (let round = 0; round < 5 && trees() < most - alone * n; round++) turns.forEach((_, p) => {
            for (let go = 0; go < 70; go++) {
                const x = 4 + roll() * (size - 8), z = 4 + roll() * (size - 8), side = starts.map(s => hypot(s.x - x, s.z - z)), least = Math.min(...side), spot = side[p] === least && least > 18 && this.near(x, z, 3);
                if (!spot || this.crowded(...spot, 3, 2 - go / 35, [])) continue;
                this.grow('tree', spot, 20, 4.2);
                break;
            }
        });
        // Trees by themselves, so open country isn't bare.
        for (let k = 0, left = alone; k < 900 && left; k++) {
            const r = size * .7 * Math.sqrt(roll()), a = (roll() - .5) * TAU / n, spots = turns.map(t => [Math.floor(c + Math.sin(t + a) * r), Math.floor(c + Math.cos(t + a) * r)]);
            if (!spots.every(([i, j]) => this.good(i, j) && this.loose(i, j) && this.ground[j * size + i] <= DIRT && shape.toStart(i, j) > 12)) continue;
            for (const [i, j] of spots) this.put('tree', i, j, Math.floor(roll() * 8));
            left--;
        }
    }
}

export function makeMap(holder, size, land, players) {
    const roll = () => random(holder);
    let shape;
    // A lie of the land that gives somebody a much longer walk is thrown away.
    for (let go = 0; go < 3; go++) { const next = new Shape(roll, size, land, players); if (!shape || next.tilt < shape.tilt) shape = next; if (shape.tilt < 1.18) break; }
    paint(shape);
    const { nodes } = new Furnish(roll, shape), { height, ground, starts } = shape;
    for (let k = 0; k < height.length; k++) height[k] = Math.round(height[k] * 256) / 256;       // short numbers, and the same on every machine
    return { map: { height, ground, starts }, nodes };
}

// How even a map is. For each start: `mid`, the walk to the middle; `to`, the walk to each other start (-1 if there is none); and for each kind of find the walk to
// the nearest one and how many lie within 16 and 32 tiles. `lost` counts finds nobody can walk up to. All walks are in tiles, round trees and everything else that blocks.
export function fair(map, size, nodes) {
    const cost = Uint8Array.from(map.ground, FOOT);
    for (const o of nodes) cost[o.z * size + o.x] = 0;
    const walks = map.starts.map(s => new Field(size).start(cost, [s.z * size + s.x]).all().dist), reach = (dist, o) => {
        let d = Infinity;
        for (const [a, b] of WAYS) { const i = o.x + a, j = o.z + b; if (i >= 0 && j >= 0 && i < size && j < size && dist[j * size + i] < FAR) d = Math.min(d, dist[j * size + i] / 10); }
        return d;
    };
    const starts = walks.map(dist => {
        const kinds = {};
        for (const o of nodes) { const k = kinds[o.kind] ||= { first: Infinity, near: 0, wide: 0 }, d = reach(dist, o); k.first = Math.min(k.first, d); if (d <= 16) k.near++; if (d <= 32) k.wide++; }
        const m = Math.floor(size / 2);
        return { mid: reach(dist, { x: m, z: m }), to: map.starts.map(s => { const d = dist[s.z * size + s.x]; return d === FAR ? -1 : d / 10; }), kinds };
    });
    return { starts, lost: nodes.filter(o => !Number.isFinite(reach(walks[0], o))).length };
}
