// Sparks, smoke, fire and dust: loose little cubes, moved every frame without making anything new.
// see() reads what happened after each step of the simulation, step() moves what is in the air, and the renderer draws `points` and shines `lights`.
import { BUILDINGS, RALLY, SIDES, TICK, UNITS } from './data.js';
import { clamp, hash, hypot, lerp } from './util.js';
import { COLORS, PALETTE, TEAM } from './voxel.js';
import { floorAt } from './map.js';
import { buildingModel } from './builds3d.js';
import { unitModel } from './units3d.js';

const MOST = 6000, LIGHTS = 24;
const WATER = -.045;                           // where the water lies, a little under height 0
const FULL = [2200, 4000, MOST];               // cubes in the air at once, by quality
const WIND = .22;                              // smoke drifts towards +x, the way the flags stream

// ---------- Colours ----------
// Everything here is in linear light, as the shaders reckon.
const linear = v => (v / 255) ** 2.2;
const paint = name => Array.isArray(name) ? name : COLORS[name].slice(0, 3).map(linear);
const SIDE = SIDES.map(s => s.color.map(linear)), dim = (c, k) => c.map(v => v * k);

// ---------- Kinds of cube ----------
// A kind says how a cube looks and moves: colour and glow at the start and the end, how long it lasts, how big it is (tiles), how hard it falls,
// how much the air holds it, what it does at the ground, how its size runs over its life, and how many times over it has reached its last colour by then.
const PASS = 0, BOUNCE = 1, STOP = 2, LYING = 3, HUG = 4;      // HUG runs along the land, up hill and down
const CHIP = 0, PUFF = 1, SPARK = 2, MOTE = 3;               // keeps its size to the last moment, swells and thins, dwindles, comes and goes
const kind = (from, to, { glow = 0, fade = glow * .6, lasts = [.5, .9], size = [.05, .08], fall = 9, air = .3, wind = 0, ground = BOUNCE, run = CHIP, cool = 1 } = {}) =>
    ({ a: [...paint(from), glow], b: [...paint(to), fade], lasts, size, fall, air, wind, ground, run, cool });
const chips = (c, more) => kind(c, dim(paint(c), .6), { lasts: [.7, 1.5], ...more });
const puffs = (c, d, more) => kind(c, d, { lasts: [.6, 1.1], size: [.07, .13], fall: -.35, air: 2.2, wind: WIND, ground: PASS, run: PUFF, ...more });
const motes = (c, more) => kind(c, c, { glow: .9, fade: .7, lasts: [.7, 1.4], size: [.035, .06], fall: -.4, air: .8, ground: PASS, run: MOTE, ...more });
const sparks = (c, d, more) => kind(c, d, { glow: 1, fade: .7, lasts: [.16, .38], size: [.03, .055], fall: 7, air: 1, ground: BOUNCE, run: SPARK, ...more });

const HOT = [1, .16, .02], EARTH = [.19, .125, .075];       // turf is brown underneath
// What the land gives off under a foot, by kind of ground: grass, dirt, sand, rock, shallow, deep, cliff.
const LAND = [[.075, .115, .08], [.125, .09, .065], [.33, .27, .16], [.17, .19, .22], [.30, .46, .55], [.24, .40, .50], [.17, .19, .22]];
const K = {
    dust: LAND.map((c, i) => i === 4 || i === 5 ? kind(c, dim(c, .8), { lasts: [.25, .5], size: [.03, .055], fall: 6, ground: STOP }) : puffs(dim(c, 1.5), c, { lasts: [.4, .8], size: [.05, .09] })),
    billow: LAND.map(c => puffs(dim(c, 1.6), dim(c, 1.1), { lasts: [.9, 2], size: [.08, .17], fall: -.18, air: 1.9 })),
    clod: LAND.map((c, i) => kind(i ? dim(c, 1.1) : EARTH, i ? dim(c, .7) : dim(EARTH, .7), { lasts: [1, 2.6], size: [.05, .10], ground: i === 4 || i === 5 ? STOP : BOUNCE })),
    smoke: puffs([.16, .17, .19], [.25, .27, .30], { lasts: [2, 3.6], size: [.10, .18], fall: -.8, air: 1.1, wind: WIND * 3 }),
    soot: puffs([.04, .042, .047], [.13, .137, .15], { lasts: [2, 4.2], size: [.09, .19], fall: -1.2, air: 1.1, wind: WIND * 3.4 }),
    // Fire that has turned to smoke before it has gone far.
    fireball: puffs([1, .30, .03], [.085, .085, .09], { glow: 1, fade: 0, cool: 5.5, lasts: [.8, 2.3], size: [.07, .155], fall: -.65, air: 2.9, wind: WIND * 2 }),
    rubble: puffs([.34, .31, .28], [.17, .165, .16], { lasts: [1, 2.6], size: [.09, .18], fall: -.2, air: 1.8 }),
    powder: puffs([.62, .64, .66], [.22, .24, .27], { lasts: [.7, 1.6], size: [.09, .17], fall: -.25, air: 3 }),
    exhaust: puffs([.12, .125, .14], [.05, .055, .065], { lasts: [.5, 1], size: [.05, .09], fall: -.6 }),
    flame: kind([1, .42, .07], [1, .10, .01], { glow: 1, fade: .7, lasts: [.35, .8], size: [.07, .15], fall: -1.6, air: 1.4, ground: PASS, run: SPARK }),
    core: kind([1, .72, .30], [1, .5, .12], { glow: 1, fade: 1, lasts: [.07, .14], size: [.10, .18], fall: 0, air: 4, ground: PASS, run: SPARK }),
    blast: kind([1, .52, .12], HOT, { glow: 1, fade: .7, lasts: [.16, .44], size: [.06, .15], fall: -1, air: 5, ground: PASS, run: SPARK }),
    ember: kind('ember', HOT, { glow: 1, fade: .5, lasts: [.8, 1.9], size: [.03, .05], fall: -.5, air: .9, wind: WIND, ground: PASS, run: SPARK }),
    spark: sparks([1, .85, .5], HOT),
    white: sparks([1, .97, .9], [1, .7, .35]),
    wood: chips('plank', { size: [.045, .085] }), leaf: chips('leaf2', { size: [.05, .09], fall: 2.4, air: 2.6, lasts: [1, 2], wind: WIND }), needle: chips('pine2', { size: [.05, .09], fall: 2.4, air: 2.6, lasts: [1, 2], wind: WIND }),
    red: chips('berry', { size: [.05, .07] }), stone: chips('stone2', { size: [.04, .08] }), metal: chips('ore2', { size: [.04, .07] }), brass: chips('brass', { size: [.028, .034], lasts: [.6, 1], fall: 11 }), gun: chips('gun', { size: [.05, .10], lasts: [1.2, 2.2] }), wheat: chips('wheat1', { size: [.035, .055], fall: 5 }), soil: chips('soil1', { size: [.04, .07], lasts: [.4, .8] }),
    glint: motes('crystal1', { fall: 1.5, lasts: [.35, .8] }), shard: chips('crystal2', { glow: .6, fade: .3, size: [.04, .07] }),
    blue: motes('screen'), gold: motes('lamp'),
    debris: kind([0, 0, 0], [0, 0, 0], { lasts: [2, 3.6], size: [.07, .15], fall: 9, air: .15 }),
    // One of each for every side.
    chip: SIDE.map(c => kind(dim(c, .5), dim(c, .3), { lasts: [.5, 1.1], size: [.035, .06] })),
    mote: SIDE.map(c => motes(c)),
    lift: SIDE.map(c => motes(c, { lasts: [.9, 1.8], size: [.045, .08], fall: 0, air: .35 })),
    heal: motes([.35, 1, .45], { lasts: [.7, 1.1], size: [.03, .045] }),
    bolt: SIDE.map(c => kind(c.map(v => v * .5 + .5), c, { glow: 1, fade: .9, lasts: [.14, .30], size: [.05, .07], fall: 0, air: 2, ground: PASS, run: SPARK })),
    lance: SIDE.map(c => kind(c.map(v => v * .4 + .6), c, { glow: 1, fade: .9, lasts: [.25, .60], size: [.08, .11], fall: 0, air: 2, ground: PASS, run: SPARK })),
    burst: SIDE.map(c => sparks(c.map(v => v * .5 + .5), c, { lasts: [.2, .5], size: [.04, .08], fall: 3 })),
    wave: SIDE.map(c => kind(c, c, { glow: 1, fade: .8, lasts: [.6, .7], size: [.08, .10], fall: 0, air: 0, ground: HUG, run: SPARK })),
    rocket: SIDE.map(c => sparks(c.map(v => v * .8 + .2), c, { lasts: [.9, 1.8], size: [.06, .10], fall: .9, air: 1.7, ground: PASS })),
    glitter: sparks('lamp', [1, .5, .15], { lasts: [.9, 2], size: [.05, .09], fall: .9, air: 1.7, ground: PASS }),
    beam: SIDE.map(c => kind(c.map(v => v * .55 + .45), c, { glow: 1, fade: .9, lasts: [1.7, 1.9], size: [.24, .28], fall: 0, air: 0, ground: PASS, run: MOTE })),
    strand: SIDE.map(c => kind(c, c, { glow: 1, fade: .8, lasts: [1.8, 2.2], size: [.07, .11], fall: 0, air: 0, ground: PASS, run: SPARK }))
};
const ORANGE = [1, .50, .16], YELLOW = [1, .72, .34], CYAN = [.35, .85, 1];

// How each line shoots, by age: what it looks like when a shot leaves and when it arrives. The thing in flight is the renderer's.
// Stones, spears and arrows ('') leave without a flash.
const FOOT = ['', '', 'musket', 'gun', 'bolt'];
const STYLE = { bow: ['', '', 'fuse', 'gun', 'lance'], fast: ['', '', '', 'gun', 'bolt'], siege: ['', '', 'cannon', 'cannon', 'lance'], air: ['', '', '', 'bomb', 'rocket'], tower: ['', '', 'cannon', 'gun', 'lance'] };
const styleOf = (line, age) => (STYLE[line] || FOOT)[age];
const TRAIL = { cannon: 2, fuse: 1, rocket: 4 };          // cubes a shot leaves behind it in one step
// Machines burn and blow up; everyone else is let go more gently.
const machine = (line, age) => line === 'air' || line === 'siege' && age > 1 || line === 'fast' && age > 2;
const STRIDE = { worker: 7, foot: 7, commander: 7, bow: 7, fast: 4, siege: 4 };    // steps between puffs under a unit on the move

const roll = (a, b) => a + (b - a) * Math.random();
const TAU = Math.PI * 2;

export function createFx() {
    // Each cube is a row of numbers: place, speed, age, life, size, fall, air, wind, ground, run, colour and glow at both ends, cool.
    const W = 23, all = new Float32Array(MOST * W), points = new Float32Array(MOST * 8), lights = [];
    const [X, Y, Z, VX, VY, VZ, AGE, LIFE, SIZE, FALL, AIR, DRIFT, GROUND, RUN, FROM, TO, COOL] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 18, 22];
    let alive = 0, world = null, me = 0, sight = null, size = 0, reveal = false, still = false, most = MOST, focus = null, clock = 0, later = 0;       // `later` puts off everything thrown up while it is set
    const flashes = Array.from({ length: LIGHTS }, () => ({ x: 0, y: 0, z: 0, r: 0, g: 0, b: 0, reach: 0, age: 0, lasts: 0, R: 0, G: 0, B: 0 })), steady = Array.from({ length: LIGHTS }, () => ({ x: 0, y: 0, z: 0, r: 0, g: 0, b: 0, reach: 0, R: 0, G: 0, B: 0, shake: 0 }));
    let flashing = 0, burning = 0;
    const wounds = new Map(), places = new WeakMap(), marks = [], struckNow = [];

    // ---------- Putting cubes in the air ----------
    const ground = (x, z) => Math.max(WATER, floorAt(world.map, size, x, z));
    const landOf = (x, z) => world.map.ground[clamp(Math.floor(z), 0, size - 1) * size + clamp(Math.floor(x), 0, size - 1)];
    const seen = (x, z) => reveal || !sight || sight[clamp(Math.floor(z), 0, size - 1) * size + clamp(Math.floor(x), 0, size - 1)] === 2;
    // What nobody would miss is left out first when the air is getting full, and far from where we look.
    const spare = (x, z) => alive < most * .55 && (!focus || Math.abs(x - focus.x) + Math.abs(z - focus.z) < focus.far);
    // Turn "about 2.4 of them" into a whole number, fewer when the air is full.
    const some = n => Math.floor(n * clamp(1.25 - alive / most, .15, 1) + Math.random());
    function put(k, x, y, z, vx = 0, vy = 0, vz = 0, wait = 0, big = 1) {
        if (alive >= most) return -1;
        const o = alive++ * W, { a, b } = k;
        all[o] = x; all[o + 1] = y; all[o + 2] = z; all[o + 3] = vx; all[o + 4] = vy; all[o + 5] = vz;
        all[o + AGE] = -wait - later; all[o + LIFE] = roll(k.lasts[0], k.lasts[1]); all[o + SIZE] = roll(k.size[0], k.size[1]) * big;
        all[o + FALL] = k.fall; all[o + AIR] = k.air; all[o + DRIFT] = k.wind; all[o + GROUND] = k.ground; all[o + RUN] = k.run;
        // No two are quite the same shade.
        const shade = roll(.84, 1.16);
        for (let i = 0; i < 3; i++) { all[o + FROM + i] = a[i] * shade; all[o + TO + i] = b[i] * shade; }
        all[o + FROM + 3] = a[3]; all[o + TO + 3] = b[3]; all[o + COOL] = k.cool;
        return o;
    }
    // From one point every way at once; `up` lifts them all, `r` spreads where they start.
    function scatter(k, n, x, y, z, speed, up = 0, r = 0, wait = 0, big = 1) {
        for (let i = some(n); i > 0; i--) {
            const t = Math.random() * TAU, h = roll(-.4, 1), c = Math.sqrt(1 - h * h) * roll(.35, 1) * speed, s = Math.sin(t), q = Math.cos(t);
            put(k, x + s * r * Math.random(), y + roll(-.5, .5) * r, z + q * r * Math.random(), s * c, h * speed * .6 + up * roll(.5, 1), q * c, wait && Math.random() * wait, big);
        }
    }
    // The way something is thrown: mostly along (dx, dz), some to the sides.
    function spray(k, n, x, y, z, dx, dz, speed, wide = .6, up = 1, wait = 0, big = 1) {
        for (let i = some(n); i > 0; i--) { const s = speed * roll(.3, 1); put(k, x, y, z, dx * s + roll(-wide, wide), up * roll(.2, 1), dz * s + roll(-wide, wide), wait && Math.random() * wait, big); }
    }
    // Along the ground, outwards from a circle.
    function ring(k, n, x, z, r, speed, up = 0, wait = 0, big = 1) {
        for (let i = 0, m = some(n); i < m; i++) { const t = (i + Math.random()) / m * TAU, s = Math.sin(t), c = Math.cos(t), px = x + s * r, pz = z + c * r; put(k, px, ground(px, pz) + .06, pz, s * speed * roll(.6, 1), up * roll(.3, 1), c * speed * roll(.6, 1), wait && Math.random() * wait, big); }
    }
    // One clean circle of light that runs outwards over the land until it is `far` from the middle.
    function wave(p, x, z, from, far, big = 1, wait = 0) {
        const n = some(clamp(far * 13, 20, 130));
        for (let i = 0; i < n; i++) { const s = Math.sin(i / n * TAU), c = Math.cos(i / n * TAU), v = (far - from) / .66; put(K.wave[p], x + s * from, ground(x + s * from, z + c * from) + .1, z + c * from, s * v, 0, c * v, wait, big); }
    }
    // A light that flares and dies down.
    function flash(x, y, z, [r, g, b], strength, reach, lasts) {
        if (still) { strength *= .4; lasts *= 1.6; }
        let l = flashes[flashing];
        if (l) flashing++; else { l = flashes[0]; for (const o of flashes) if (o.age / o.lasts > l.age / l.lasts) l = o; }      // no room: the one furthest gone makes way
        l.x = x; l.y = y; l.z = z; l.R = r * strength; l.G = g * strength; l.B = b * strength; l.reach = reach; l.age = -later; l.lasts = lasts;
    }
    // A light that burns for as long as see() goes on asking for it.
    function shine(x, y, z, [r, g, b], strength, reach, shake = 0) {
        if (burning >= LIGHTS) return;
        const l = steady[burning++];
        l.x = x; l.y = y; l.z = z; l.R = r * strength; l.G = g * strength; l.B = b * strength; l.reach = reach; l.shake = still ? 0 : shake;
    }

    // ---------- Buildings ----------
    // Where a building stands on the land: the highest ground under it, as the renderer sets it down.
    function base(b) {
        let y = -9;
        for (let j = 0; j <= 4; j++) for (let i = 0; i <= 4; i++) y = Math.max(y, floorAt(world.map, size, b.x + .06 + (b.size - .12) * i / 4, b.z + .06 + (b.size - .12) * j / 4));
        return y;
    }
    // Spots on a model's roofs where fire can take hold: the tops of its taller columns, spread out, in tiles from its middle.
    function roofs(m) {
        let list = places.get(m);
        if (list) return list;
        const { grid: g, pivot, at } = m.parts[0], found = [];
        for (let n = 0; n < 500 && found.length < 9; n++) {
            const x = 2 + Math.floor(hash(n, 1, 90) * (g.w - 4)), z = 2 + Math.floor(hash(n, 2, 90) * (g.d - 4));
            let y = g.h - 1; while (y > 0 && !g.get(x, y, z)) y--;
            const p = [(x + .5 - pivot[0] + at[0]) / m.per, (y + 1 - pivot[1] + at[1]) / m.per, (z + .5 - pivot[2] + at[2]) / m.per];
            if (y > g.h * (.4 - n * .0006) && found.every(q => hypot(p[0] - q[0], p[2] - q[2]) > g.w / m.per * .2)) found.push(p);
        }
        places.set(m, list = found);
        return list;
    }
    const modelOf = b => buildingModel(b.type, b.age ?? world.players[b.p].age, b.id);
    // Light gathers round something and rises: it has been finished, or has grown.
    function shimmer(x, z, w, p, n, wait = 0, high = 1) {
        const h = w / 2;
        for (let i = some(n); i > 0; i--) {
            const u = roll(-h, h), side = i & 3, px = x + (side === 0 ? u : side === 1 ? h : side === 2 ? u : -h), pz = z + (side === 0 ? h : side === 1 ? u : side === 2 ? -h : u);
            put(K.lift[p], px, ground(px, pz) + roll(0, .3), pz, 0, roll(.7, 2.1) * high, 0, wait + Math.random() * .7);
        }
    }

    // A building comes down: its own cubes, in its own colours, fall and bounce and lie there a while.
    function collapse(e) {
        const m = buildingModel(e.kind, e.age ?? 0, e.id), { grid: g, pivot, at } = m.parts[0], y = base({ x: e.x - e.size / 2, z: e.z - e.size / 2, size: e.size }), side = SIDE[e.p], land = landOf(e.x, e.z), n = some(90 + e.size * 60);
        for (let i = 0, tries = 0; i < n && tries < n * 14; tries++) {
            const a = Math.floor(Math.random() * g.w), b = Math.floor(Math.random() * g.h), c = Math.floor(Math.random() * g.d), v = g.get(a, b, c);
            if (!v || (g.get(a + 1, b, c) && g.get(a - 1, b, c) && g.get(a, b + 1, c) && g.get(a, b, c + 1) && g.get(a, b, c - 1))) continue;
            i++;
            const lx = (a + .5 - pivot[0] + at[0]) / m.per, ly = (b + .5 - pivot[1] + at[1]) / m.per, lz = (c + .5 - pivot[2] + at[2]) / m.per, d = hypot(lx, lz) || 1, wait = i < n * .3 ? Math.random() * .12 : roll(.1, 1.25), out = i % 7 ? roll(.1, 1.3) : roll(1.5, 3.4);
            // The walls are sinking, so what breaks off later breaks off lower down.
            const o = put(K.debris, e.x + lx, y + Math.max(.1, ly * (1 - (wait / 1.6) ** 2)), e.z + lz, lx / d * out + roll(-.4, .4), roll(.4, 3.4), lz / d * out + roll(-.4, .4), wait, i % 3 ? 1 : 1.5);
            if (o < 0) break;
            const t = TEAM[v], glow = PALETTE[v * 4 + 3] / 255;
            for (let q = 0; q < 3; q++) { const s = t ? side[q] * [0, .44, .13, 1][t] : linear(PALETTE[v * 4 + q]); all[o + FROM + q] = s; all[o + TO + q] = s * .55; }
            all[o + FROM + 3] = glow; all[o + TO + 3] = 0;
        }
        const w = e.size / 2;
        // Dust rolls out along the ground, once when it breaks and again when the last of it comes down.
        ring(K.rubble, 26 * e.size, e.x, e.z, w * .8, 2.4, .5, .3);
        ring(K.rubble, 26 * e.size, e.x, e.z, w * .6, 1.9, .8, 1.5, 1.2);
        scatter(K.rubble, 14 * e.size, e.x, y + .4, e.z, .9, 1.3, w, 1.6, 1.3);
        scatter(K.soot, 6 * e.size, e.x, y + .6, e.z, .8, 1.2, w * .8, 1.2, 1.4);
        scatter(K.ember, 8 * e.size, e.x, y + .7, e.z, 1.6, 2, w * .8, 1);
        flash(e.x, y + 1.2, e.z, ORANGE, 2.6, 3 + e.size * 1.3, .9);
    }

    // ---------- Fighting ----------
    function explode(x, y, z, r, p, blue) {
        const land = landOf(x, z), wet = land === 4 || land === 5, high = y > ground(x, z) + 1.4, big = .75 + r * .35;
        if (blue) {
            scatter(K.lance[p], 20 * r, x, y + .15, z, 6, 1.4, .1, 0, big);
            wave(p, x, z, .15, r * 1.35, .8);
            scatter(K.powder, 10 * r, x, y + .2, z, 3.4, 1.8, .2, .12, .8);
            flash(x, y + .5, z, SIDE[p], 3.4, 3.4 + r * 1.5, .35);
        } else {
            scatter(K.core, 7, x, y + .2, z, 2, .6, .12, 0, big);
            scatter(K.blast, 26 * r, x, y + .15, z, 6.5, 1.8, .12, 0, big);
            scatter(K.fireball, 24 * r, x, y + .2, z, 3.7, 2.6, .12, 0, big);
            scatter(K.spark, 11 * r, x, y + .2, z, 5.5, 2.5);
            flash(x, y + .55, z, ORANGE, 4.2, 3.6 + r * 1.6, .32);
        }
        if (high) return;
        if (wet) { for (let i = some(26 * r); i > 0; i--) put(K.clod[4], x + roll(-.2, .2), 0, z + roll(-.2, .2), roll(-1, 1), roll(1.5, 5), roll(-1, 1), 0, .9); return ring(K.dust[4], 18, x, z, .3, 1.8, 1.4); }
        scatter(K.clod[land], 20 * r, x, y + .1, z, 2.7, 4.6, .15);
        ring(K.billow[land], 22 * r, x, z, .25, 3.6, .3, .05, .8);
    }
    // A straight line of light, lit from one end to the other as fast as the shot flies.
    function streak(k, x0, y0, z0, x1, y1, z1, gap) {
        const d = Math.hypot(x1 - x0, y1 - y0, z1 - z0), n = Math.min(110, Math.ceil(d / gap * (alive > most * .7 ? .5 : 1)));
        for (let i = 0; i < n; i++) { const t = (i + Math.random() * .5) / n; put(k, lerp(x0, x1, t), lerp(y0, y1, t), lerp(z0, z1, t), roll(-.12, .12), roll(-.06, .12), roll(-.12, .12), d * t / 64); }
    }
    // Where the end of the barrel is: the model knows, once it is turned the way its owner faces. Set down in `barrel`.
    const barrel = { x: 0, y: 0, z: 0 };
    function muzzle(state, e, face) {
        const b = UNITS[e.line] ? null : state.buildings.find(o => o.id === e.id), m = b ? modelOf(b) : UNITS[e.line] && unitModel(e.line, e.age), [mx, my, mz] = m && m.muzzle || [0, .6, .3];
        const s = b ? 0 : Math.sin(face), c = b ? 1 : Math.cos(face);          // a building stays put
        barrel.x = e.x + mx * c + mz * s; barrel.z = e.z - mx * s + mz * c; barrel.y = (b ? base(b) : ground(e.x, e.z) + (UNITS[e.line]?.fly || 0)) + my;
    }
    function fired(state, e) {
        const how = styleOf(e.line, e.age);
        if (!how || how === 'bomb') return;
        // Which way? Where its shot is going, or, when that has already arrived, where it landed.
        const s = state.shots.find(o => o.by === e.id && o.t <= 1), l = s ? null : state.events.find(o => o.type === 'land' && o.line === e.line && o.p === e.p && hypot(o.x - e.x, o.z - e.z) < 4);
        const tx = s ? s.tx : l ? l.x : e.x, tz = s ? s.tz : l ? l.z : e.z + 1;
        muzzle(state, e, Math.atan2(tx - e.x, tz - e.z));
        const { x, y, z } = barrel, d = hypot(tx - x, tz - z) || 1, dx = (tx - x) / d, dz = (tz - z) / d;
        if (how === 'musket') {
            flash(x + dx * .2, y, z + dz * .2, YELLOW, 1.9, 2.4, .12);
            spray(K.blast, 3, x, y, z, dx, dz, 2.4, .25, .2, 0, .45); spray(K.spark, 3, x, y, z, dx, dz, 5, .6, .8); spray(K.powder, 5, x, y, z, dx, dz, 2.2, .3, .3, .1, .7);
        } else if (how === 'cannon') {
            const tank = e.age > 2;
            flash(x + dx * .2, y, z + dz * .2, ORANGE, 3.4, 4.2, .18);
            spray(K.blast, 9, x, y, z, dx, dz, 4.6, .5, .4, 0, .8); spray(K.spark, 8, x, y, z, dx, dz, 7, 1, 1.4);
            spray(tank ? K.smoke : K.powder, tank ? 10 : 18, x, y, z, dx, dz, 3.8, .95, 1.1, .16, 1.1);
            // Smoke to both sides, and the ground jumps.
            for (const q of [1, -1]) spray(tank ? K.smoke : K.powder, 5, x, y, z, dz * q, -dx * q, 2.2, .45, .7, .1, .8);
            ring(K.dust[landOf(x, z)], 14, e.x, e.z, .45, 1.5, .5, .05);
        } else if (how === 'gun') {
            flash(x + dx * .1, y, z + dz * .1, YELLOW, 1.5, 2.2, .08);
            spray(K.blast, 2, x, y, z, dx, dz, 3, .2, .15, 0, .38); spray(K.spark, 1.6, x, y, z, dx, dz, 6, .4, .5);
            if (spare(x, z)) put(K.brass, x - dx * .4, y, z - dz * .4, dz * -1.3 + roll(-.2, .2), roll(1.6, 2.4), dx * 1.3 + roll(-.2, .2));
        } else if (how === 'bolt' || how === 'lance') {
            const strong = how === 'lance';
            flash(x + dx * .2, y, z + dz * .2, SIDE[e.p], strong ? 2.6 : 1.5, strong ? 3.4 : 2.3, strong ? .22 : .13);
            spray(K.burst[e.p], strong ? 7 : 3, x, y, z, dx, dz, 3, .7, .6);
            // Siege throws its light slowly enough to be seen flying, so its trail is laid on the way.
            if (e.line !== 'siege') streak(strong ? K.lance[e.p] : K.bolt[e.p], x, y, z, tx, s ? s.ty : l ? l.y : y, tz, strong ? .11 : .2);
        } else if (how === 'rocket') { flash(x, y, z, ORANGE, 1.6, 2.6, .15); spray(K.powder, 4, x, y, z, -dx, -dz, 1.6, .3, .2, .05, .7); }
    }
    function landed(state, e) {
        const how = styleOf(e.line, e.age), { x, z } = e, y = e.y ?? ground(x, z) + .3, land = landOf(x, z), wet = land === 4 || land === 5, hit = e.target;
        if (e.splash) return explode(x, Math.max(y, ground(x, z)), z, e.splash * (e.line === 'bow' ? .8 : e.line === 'air' ? 1.15 : 1), e.p, how === 'lance');
        if (how === 'cannon') return explode(x, y, z, .55, e.p, false);
        if (how === 'bolt' || how === 'lance') { const k = how === 'lance' ? 1 : .5; scatter(K.burst[e.p], 12 * k, x, y, z, 3.4, .8); flash(x, y + .1, z, SIDE[e.p], 2 * k + .4, 2.6, .2); if (hit && k === 1) scatter(K.white, 5, x, y, z, 4, 1); return; }
        if (hit) { scatter(e.age > 1 ? K.spark : K.stone, e.age > 1 ? 4 : 2, x, y, z, e.age > 1 ? 3.6 : 1.5, .8); return; }
        // Into the ground.
        const g = ground(x, z);
        if (wet) for (let i = some(5); i > 0; i--) put(K.clod[4], x, 0, z, roll(-.5, .5), roll(1, 2.4), roll(-.5, .5), 0, .7); else { scatter(K.clod[land], 2.4, x, g + .05, z, .8, 1.8); scatter(K.dust[land], 2, x, g + .05, z, .5, .4); }
    }
    function struck(state, e) {
        const { x, z } = e, y = ground(x, z), big = e.line === 'siege', built = state.buildings.find(b => b.id === e.target);
        if (big) {
            scatter(K.wood, 12, x, y + .6, z, 2.6, 2.4); scatter(K.stone, 9, x, y + .5, z, 2.2, 2); ring(K.billow[landOf(x, z)], 9, x, z, .2, 1.2, .5, .05, .6);
        } else if (built) { scatter(built.age > 0 ? K.stone : K.wood, 2.5, x, y + .55, z, 1.8, 1.4); if (e.age > 0) scatter(K.spark, 1.5, x, y + .55, z, 2.6, 1); }
        else if (e.age > 0) scatter(K.white, 3, x, y + .62, z, 2.6, 1.1); else scatter(K.dust[1], 2, x, y + .5, z, .9, .4);
    }
    // Chips fly off in the unit's own colour, away from whoever struck it.
    function hurt(state, e) {
        const u = state.units.find(o => o.id === e.id);
        if (!u) return;
        const by = state.units.find(o => o.id === e.by) || state.buildings.find(o => o.id === e.by), fly = UNITS[u.line].fly || 0, y = ground(u.x, u.z) + fly + .55;
        const a = by ? Math.atan2(u.x - by.x - (by.size || 0) / 2, u.z - by.z - (by.size || 0) / 2) : Math.random() * TAU;
        spray(K.chip[u.p], 2.4, u.x, y, u.z, Math.sin(a), Math.cos(a), 1.7, .5, 1.8);
        if (machine(u.line, state.players[u.p].age)) spray(K.spark, 2.4, u.x, y, u.z, Math.sin(a), Math.cos(a), 3, 1, 1.6);
    }
    function died(e) {
        const { x, z } = e, fly = UNITS[e.line].fly || 0, y = ground(x, z), land = landOf(x, z);
        if (machine(e.line, e.age)) {
            explode(x, y + fly + .4, z, e.line === 'siege' ? 1.15 : .85, e.p, e.age > 3 && e.line !== 'air');
            scatter(K.gun, 9, x, y + fly + .5, z, 2.4, 3); scatter(K.chip[e.p], 10, x, y + fly + .5, z, 2.4, 3, 0, 0, 1.4);
            for (let i = some(10); i > 0; i--) put(K.soot, x + roll(-.3, .3), y + .3, z + roll(-.3, .3), 0, roll(.5, 1.1), 0, roll(.3, 1.8) + (fly ? 1 : 0));
            // What fell from the sky meets the ground a second later.
            if (fly) { later = 1; scatter(K.clod[land], 12, x, y + .1, z, 2, 3.4, .2, .12); ring(K.billow[land], 14, x, z, .2, 2, .3, .1); later = 0; }
        } else {
            scatter(K.chip[e.p], e.line === 'commander' ? 20 : 9, x, y + .6, z, 1.6, 2, .15);
            if (e.line === 'commander') { shimmer(x, z, .9, e.p, 22); flash(x, y + .8, z, SIDE[e.p], 1.8, 4, .7); }
            // First they fall, then the dust goes up.
            later = .5; ring(K.dust[land], e.line === 'fast' ? 12 : 7, x, z, .2, .9, .25, .1); later = 0;
        }
    }

    // ---------- Work ----------
    function chopped(state, e) {
        // Chips come off on the side of whoever struck: tools land on whole seconds. Two at once each get their own.
        const u = state.units.find(o => o.p === e.p && o.anim === 'gather' && o.job && o.job.id === e.id && (state.t - o.animAt) % TICK === 0 && !struckNow.includes(o.id));
        if (u) struckNow.push(u.id);
        const a = u ? Math.atan2(u.x - e.x, u.z - e.z) : Math.random() * TAU, dx = Math.sin(a), dz = Math.cos(a), g = ground(e.x, e.z);
        const at = (r, h) => [e.x + dx * r, g + h, e.z + dz * r];
        if (e.kind === 'tree') { spray(K.wood, 4.5, ...at(.3, .34), dx, dz, 1.5, .8, 2.4); if (Math.random() < .5 && spare(e.x, e.z)) put(K.needle, e.x + roll(-.4, .4), g + roll(1, 1.6), e.z + roll(-.4, .4), 0, 0, 0); }
        else if (e.kind === 'berry') { spray(K.leaf, 1.4, ...at(.5, .45), dx, dz, .7, .5, 1); spray(K.red, 1, ...at(.5, .45), dx, dz, .9, .4, 1.5); }
        else if (e.kind === 'ore') { spray(K.spark, 5, ...at(.62, .42), dx, dz, 2.6, 1.2, 2.4); spray(K.stone, 2.5, ...at(.62, .36), dx, dz, 1.2, .5, 1.8); if (Math.random() < .5) spray(K.metal, 1, ...at(.62, .42), dx, dz, 1.2, .4, 2); }
        else if (e.kind === 'crystal') { spray(K.glint, 4, ...at(.6, .5), dx, dz, 1.1, .6, 1.6); spray(K.shard, 2, ...at(.6, .4), dx, dz, 1.3, .5, 2); }
    }
    function spent(e) {
        const { x, z } = e, y = ground(x, z);
        if (e.kind === 'tree') {
            // The renderer lets the tree fall this way; its crown meets the ground just under a second later.
            const a = hash(e.id, 13) * 6.28, dx = Math.sin(a), dz = Math.cos(a);
            scatter(K.wood, 8, x, y + .35, z, 1.4, 2);
            for (let i = some(34); i > 0; i--) { const r = roll(.7, 2.5), px = x + dx * r + roll(-.4, .4), pz = z + dz * r + roll(-.4, .4), g = ground(px, pz); put(i % 3 ? K.needle : K.dust[landOf(px, pz)], px, g + roll(.05, .35), pz, roll(-.9, .9), roll(.4, 1.8), roll(-.9, .9), roll(.88, 1.05), 1.15); }
        } else if (e.kind === 'berry') scatter(K.leaf, 14, x, y + .3, z, 1, 1.4, .3);
        else if (e.kind === 'crystal') { scatter(K.shard, 14, x, y + .3, z, 1.8, 2.6, .2); scatter(K.blue, 16, x, y + .3, z, .9, 1.4, .3); flash(x, y + .5, z, CYAN, 1.8, 3, .5); }
        else { scatter(K.stone, 14, x, y + .3, z, 1.8, 2.4, .3); ring(K.dust[3], 12, x, z, .3, 1, .4); }
    }
    const GIVEN = { food: K.wheat, wood: K.wood, metal: K.metal, insight: K.glint };
    const EVENTS = {
        shot: fired, land: landed, blow: struck, hurt, chop: chopped,
        death: (state, e) => died(e), razed: (state, e) => collapse(e), spent: (state, e) => spent(e),
        placed(state, e) { const w = BUILDINGS[e.kind].size; ring(K.dust[landOf(e.x, e.z)], 10 * w, e.x, e.z, w * .55, .9, .3, .1); shimmer(e.x, e.z, w, e.p, 6 * w); },
        built(state, e) { const w = BUILDINGS[e.kind].size, y = ground(e.x, e.z); shimmer(e.x, e.z, w + .2, e.p, 26 * w, 0, 1.3); wave(e.p, e.x, e.z, w * .55, w * .55 + 1.3); ring(K.billow[landOf(e.x, e.z)], 5 * w, e.x, e.z, w * .5, .8, .3, .1, .7); flash(e.x, y + 1, e.z, SIDE[e.p], 1.5, 3 + w, .8); },
        trained(state, e) { shimmer(e.x, e.z, .6, e.p, 9, 0, .8); },
        studied(state, e) { const b = state.buildings.find(o => hypot(o.x + o.size / 2 - e.x, o.z + o.size / 2 - e.z) < .1), y = b ? base(b) + 1.2 : ground(e.x, e.z) + 1; scatter(K.blue, 46, e.x, y, e.z, .7, 1.7, .9, .8); flash(e.x, y + 1, e.z, CYAN, 1.7, 5, 1.1); },
        // A new age runs out from the Hearth over everything of yours.
        aged(state, e) {
            for (const b of state.buildings) if (b.p === e.p && b.done >= 1) { const x = b.x + b.size / 2, z = b.z + b.size / 2; if (seen(x, z)) shimmer(x, z, b.size + .2, e.p, 18 * b.size, hypot(x - e.x, z - e.z) / 14, 1.4); }
            for (const u of state.units) if (u.p === e.p && seen(u.x, u.z)) shimmer(u.x, u.z, .5, e.p, 5, hypot(u.x - e.x, u.z - e.z) / 14);
            if (!seen(e.x, e.z)) return;
            for (let i = 0; i < 3; i++) wave(e.p, e.x, e.z, 2, 11 - i, 1.5 - i * .25, i * .14);
            flash(e.x, ground(e.x, e.z) + 2, e.z, SIDE[e.p], 3, 12, 1.4);
        },
        dropped(state, e) { const k = GIVEN[e.res], y = ground(e.x, e.z) + .6; if (spare(e.x, e.z)) scatter(k, 3, e.x, y, e.z, .6, 1.5); },
        ruin(state, e) { const y = ground(e.x, e.z); scatter(K.gold, 40, e.x, y + .5, e.z, 1.1, 2.2, .5, .5); scatter(K.blue, 26, e.x, y + .5, e.z, .8, 2.6, .4, .8); scatter(K.stone, 10, e.x, y + .4, e.z, 1.4, 2, .4); flash(e.x, y + 1, e.z, YELLOW, 2.4, 5, 1); },
        // The Rally: one ring that runs out as far as it reaches.
        rally(state, e) {
            wave(e.p, e.x, e.z, .4, RALLY.reach, 1.35); wave(e.p, e.x, e.z, .4, RALLY.reach * .8, .8, .12);
            shimmer(e.x, e.z, 1, e.p, 26, 0, 1.6); flash(e.x, ground(e.x, e.z) + 1, e.z, SIDE[e.p], 2.8, RALLY.reach, .9);
        },
        beacon(state, e) { if (e.on) { for (let i = 0; i < 3; i++) wave(e.p, e.x, e.z, 2, 14 - i, 1.8 - i * .3, i * .2); shimmer(e.x, e.z, 4.4, e.p, 120, 0, 2.4); flash(e.x, ground(e.x, e.z) + 5, e.z, SIDE[e.p], 4, 16, 1.8); } },
        // Fireworks over the winner's Hearth.
        over(state, e) {
            for (const b of state.buildings) if (b.p === e.winner && b.type === 'hearth') for (let i = 0; i < 9; i++) {
                const x = b.x + b.size / 2 + roll(-4, 4), z = b.z + b.size / 2 + roll(-4, 4), y = base(b) + roll(6, 10), v = roll(4.5, 6.5);
                later = .3 + i * .6 + Math.random() * .3;
                flash(x, y, z, i % 3 ? SIDE[b.p] : YELLOW, 2.4, 9, .7);
                for (let n = some(110); n > 0; n--) { const t = Math.random() * TAU, h = roll(-1, 1), c = Math.sqrt(1 - h * h); put(i % 3 ? K.rocket[b.p] : K.glitter, x, y, z, Math.sin(t) * c * v, h * v, Math.cos(t) * c * v); }
            }
            later = 0;
        }
    };
    // Shown wherever they happen. (A new age is seen on whatever of theirs is in view.)
    const LOUD = new Set(['beacon', 'over', 'aged']);

    // ---------- What goes on without an event ----------
    function moving(state) {
        const { t } = state;
        for (const u of state.units) {
            const { x, z } = u;
            const hp = wounds.get(u.id);
            wounds.set(u.id, u.hp);
            if (!seen(x, z)) continue;
            const { age } = state.players[u.p], line = u.line, went = hypot(x - (u.px ?? x), z - (u.pz ?? z)), y = ground(x, z), fly = UNITS[line].fly || 0, s = Math.sin(u.face), c = Math.cos(u.face), iron = machine(line, age), beat = t + u.id * 7;
            if (hp !== undefined && u.hp > hp && beat % 9 === 0) put(K.heal, x + roll(-.25, .25), y + fly + roll(.3, .8), z + roll(-.25, .25), 0, .7, 0);
            if (u.rally > t && beat % 5 === 0) put(K.mote[u.p], x + roll(-.3, .3), y + .1, z + roll(-.3, .3), 0, .9, 0);
            if (iron && u.hp < u.max * .5) {
                // A machine that is badly hurt smokes, and burns near the end.
                if (beat % 3 === 0) put(K.soot, x + roll(-.15, .15), y + fly + .6, z + roll(-.15, .15), 0, .8, 0, 0, .8);
                if (u.hp < u.max * .25 && beat % 2 === 0) put(K.flame, x + roll(-.2, .2), y + fly + .55, z + roll(-.2, .2), 0, .6, 0, 0, .7);
            }
            if (!spare(x, z)) continue;
            if (went > .012) {
                const land = landOf(x, z), wet = land === 4;
                if (fly) { if (age > 3 ? beat % 2 === 0 : beat % 3 === 0) put(age > 3 ? K.mote[u.p] : K.exhaust, x - s * .55, y + fly, z - c * .55, -s * .4, 0, -c * .4); }
                else if (line === 'fast' && age > 3) { if (beat % 2 === 0) put(K.mote[u.p], x + roll(-.35, .35) - s * .3, y + .1, z + roll(-.35, .35) - c * .3, -s * .5, .1, -c * .5); }
                else if (beat % STRIDE[line] === 0 || wet && beat % 4 === 0) {
                    const n = line === 'siege' ? 2.2 : line === 'fast' ? 1.8 : 1, wide = line === 'siege' ? .45 : line === 'fast' ? .25 : .1;
                    for (let i = some(n * (wet ? 1.8 : 1)); i > 0; i--) { const q = Math.random() < .5 ? wide : -wide; put(K.dust[land], x + c * q - s * .25 + roll(-.05, .05), y + .04, z - s * q - c * .25 + roll(-.05, .05), -s * roll(0, .5) + roll(-.15, .15), wet ? roll(.7, 1.6) : roll(.05, .3), -c * roll(0, .5) + roll(-.15, .15), 0, line === 'siege' ? 1.4 : line === 'fast' ? 1.15 : .9); }
                }
            }
            // Engines.
            if (iron && age === 3 && !fly && beat % (went > .012 ? 3 : 14) === 0) put(K.exhaust, x - s * .62 + c * .18, y + .4, z - c * .62 - s * .18, -s * .5, .35, -c * .5);
            // Work that has no node: fields and building sites.
            if (u.anim === 'gather' && u.job && u.job.what === 'farm' && beat % 14 === 0) { scatter(K.soil, 1.6, x + s * .3, y + .08, z + c * .3, .6, 1.5); if (Math.random() < .6) scatter(K.wheat, 1, x + s * .3, y + .35, z + c * .3, .5, 1.3); }
            if (u.anim === 'build' && (t - u.animAt) % 10 === 6) { const px = x + s * .4, pz = z + c * .4; if (age > 2) { scatter(K.white, 4, px, y + .45, pz, 2, 1.4); flash(px, y + .5, pz, age > 3 ? CYAN : YELLOW, .8, 1.6, .1); } else scatter(age > 0 && Math.random() < .5 ? K.stone : K.wood, 2.4, px, y + .4, pz, 1.1, 1.6); }
        }
        if (wounds.size > state.units.length * 2 + 60) wounds.clear();          // forget the dead now and then
    }
    function standing(state) {
        const { t } = state;
        for (const b of state.buildings) {
            const x = b.x + b.size / 2, z = b.z + b.size / 2, beat = t + b.id * 5;
            if (b.type === 'beacon' && b.done >= 1 && state.players[b.p].beacon) column(state, b, x, z);
            if (b.done < 1 || !(b.p === me || seen(x, z))) continue;
            const lost = 1 - b.hp / b.max, m = modelOf(b), { smoke } = m;
            if (lost < .3 && !smoke) continue;
            const y = base(b), busy = b.queue.length > 0;
            // Chimneys: a thin line of smoke, thicker while something is being made inside.
            if (smoke && spare(x, z)) for (let i = 0; i < smoke.length; i++) if ((beat + i * 4) % (busy ? 3 : 5) === 0) { const p = smoke[i]; put(busy && b.type === 'foundry' ? K.soot : K.smoke, x + p[0] + roll(-.04, .04), y + p[1], z + p[2] + roll(-.04, .04), roll(0, .12), roll(.5, .75), roll(-.07, .07), 0, busy ? 1 : .8); }
            if (lost < .3) continue;
            // Hurt: smoke first, then fire on one roof after another.
            const spots = roofs(m), fires = lost > .45 ? Math.min(spots.length, Math.ceil((lost - .45) * 1.8 * (2 + b.size * 1.6))) : 0;
            if (!spots.length) continue;
            for (let i = 0; i < fires; i++) {
                const p = spots[(i + b.id) % spots.length], px = x + p[0], py = y + p[1], pz = z + p[2];
                if (alive < most * .85 && (beat + i) % 2 === 0) put(K.flame, px + roll(-.14, .14), py + roll(-.04, .06), pz + roll(-.14, .14), roll(-.1, .2), roll(.35, .9), roll(-.1, .1), 0, roll(.7, 1.25));
                if ((beat + i * 3) % 5 === 0 && alive < most * .85) put(K.soot, px + roll(-.14, .14), py + .4, pz + roll(-.14, .14), 0, roll(.8, 1.3), 0, 0, roll(.9, 1.3));
                if ((beat + i * 5) % 17 === 0) put(K.ember, px, py + .3, pz, roll(-.4, .4), roll(.8, 1.6), roll(-.4, .4));
            }
            if (!fires && beat % 4 === 0) { const p = spots[b.id % spots.length]; put(K.soot, x + p[0], y + p[1], z + p[2], 0, roll(.5, .8), 0, 0, .9); }
            if (fires) { const p = spots[b.id % spots.length]; shine(x + p[0], y + p[1] + .4, z + p[2], ORANGE, 1.1 + fires * .28, 2.2 + b.size * .7, .3); }
        }
    }
    // The Beacon burns where everyone can see it, however far away they are.
    function column(state, b, x, z) {
        const y = base(b) + modelOf(b).height * .86, t = state.t / TICK;
        for (let i = 0; i < 3; i++) put(K.beam[b.p], x, y + i * .27, z, 0, 16, 0);
        for (const q of [0, Math.PI]) { const a = t * 3.4 + q; put(K.strand[b.p], x + Math.sin(a) * .55, y, z + Math.cos(a) * .55, Math.cos(a) * .12, 7.5, -Math.sin(a) * .12); }
        if (state.t % 3 === 0) { const a = Math.random() * TAU, r = roll(1.2, 2.4); put(K.lift[b.p], x + Math.sin(a) * r, ground(x, z) + roll(.1, 2), z + Math.cos(a) * r, -Math.sin(a) * .5, roll(1.4, 2.8), -Math.cos(a) * .5, 0, 1.2); }
        shine(x, y + .4, z, SIDE[b.p], 3.4, 11, .06);
    }
    // Smoke and fire behind what is in the air, laid along the stretch flown since the last step.
    function flying(state) {
        for (const s of state.shots) {
            const how = styleOf(s.line, s.age), n = how === 'lance' ? s.line === 'siege' && 10 : TRAIL[how];
            if (!n || !s.t || !(s.p === me || seen(s.x, s.z))) continue;
            const k = (s.t - 1) / s.need, x0 = lerp(s.sx, s.tx, k), z0 = lerp(s.sz, s.tz, k), y0 = lerp(s.sy, s.ty, k) + (s.bend || 0) * 4 * k * (1 - k);
            for (let i = 0; i < n; i++) {
                const q = (i + Math.random()) / n, x = lerp(x0, s.x, q), y = lerp(y0, s.y, q), z = lerp(z0, s.z, q), wait = (q + .4) / TICK;
                if (how === 'rocket') { put(K.powder, x, y, z, roll(-.1, .1), 0, roll(-.1, .1), wait, .62); if (i & 1) put(K.flame, x, y, z, 0, 0, 0, wait, .5); }
                else if (how === 'lance') put(K.lance[s.p], x, y, z, roll(-.25, .25), roll(-.1, .3), roll(-.25, .25), wait);
                else if (how === 'fuse') { put(K.spark, x, y + .1, z, roll(-.5, .5), roll(.4, 1), roll(-.5, .5), wait); put(K.powder, x, y + .1, z, 0, .1, 0, wait, .32); }
                else put(s.age > 2 ? K.exhaust : K.powder, x, y, z, 0, 0, 0, wait, s.age > 2 ? .8 : .5);
            }
            if (how === 'rocket') shine(s.x, s.y, s.z, ORANGE, 1.1, 2.4, .2); else if (how === 'lance') shine(s.x, s.y, s.z, SIDE[s.p], 1.6, 3);
        }
    }

    function clear() { alive = 0; fx.count = 0; flashing = burning = 0; lights.length = 0; marks.length = 0; wounds.clear(); }
    const fx = {
        points, count: 0, lights, marks, clear,
        // Call after each step of the simulation.
        see(state, who, now = 0) {
            if (state !== world) { clear(); world = state; size = state.size; }
            me = who; clock = now; sight = state.players[who] ? state.players[who].sight : null; burning = 0; struckNow.length = 0;
            for (const e of state.events) { const f = EVENTS[e.type]; if (f && (LOUD.has(e.type) || seen(e.x, e.z))) f(state, e); }
            moving(state); standing(state); flying(state);
        },
        // Call before drawing, if you like: it tells the effects where we look, so what is far off can be left out when there is much to do.
        before(state, k, view) {
            reveal = !!view.reveal; still = !!view.still; most = FULL[view.quality ?? 2];
            if (view.cam) { focus ||= { x: 0, z: 0, far: 60 }; focus.x = view.cam.x; focus.z = view.cam.z; focus.far = view.cam.mode === 'eyes' ? 34 : clamp((view.cam.dist || 30) * 1.7, 34, 90); }
        },
        // The mark an order leaves on the ground. The renderer draws them; old ones are cleared away here.
        mark(x, z, sort, at = clock) { while (marks.length && at - marks[0].at > 1) marks.shift(); marks.push({ x, z, kind: sort, at }); },
        step(dt) {
            dt = Math.min(dt, .1);
            let out = 0;
            for (let i = 0; i < alive; i++) {
                const o = i * W, age = all[o + AGE] += dt, life = all[o + LIFE];
                if (age >= life) { alive--; all.copyWithin(o, alive * W, alive * W + W); i--; continue; }
                if (age < 0) continue;                                            // not begun yet
                const sort = all[o + GROUND], s = all[o + SIZE];
                if (sort !== LYING) {
                    const hold = Math.max(0, 1 - all[o + AIR] * dt);
                    all[o + VX] = all[o + VX] * hold + all[o + DRIFT] * dt; all[o + VZ] *= hold; all[o + VY] = all[o + VY] * (sort === PASS ? hold : 1) - all[o + FALL] * dt;
                    all[o + X] += all[o + VX] * dt; all[o + Y] += all[o + VY] * dt; all[o + Z] += all[o + VZ] * dt;
                    if (sort === HUG) all[o + Y] = ground(all[o + X], all[o + Z]) + .1;
                    else if (sort !== PASS && all[o + VY] < 0) {
                        const x = all[o + X], z = all[o + Z], g = floorAt(world.map, size, x, z), y = Math.max(g, WATER) + s * .5;
                        if (all[o + Y] < y) {
                            if (sort === STOP || g < WATER) { all[o + AGE] = life; continue; }
                            all[o + Y] = y;
                            if (all[o + VY] > -1.3) {
                                // Come to rest, square with the cubes of the land.
                                all[o + X] = (Math.floor(x * 16) + .5) / 16; all[o + Z] = (Math.floor(z * 16) + .5) / 16; all[o + GROUND] = LYING;
                            } else { all[o + VY] *= -.36; all[o + VX] *= .55; all[o + VZ] *= .55; }
                        }
                    }
                }
                const t = age / life, run = all[o + RUN], c = Math.min(1, t * all[o + COOL]), q = out++ * 8;
                points[q] = all[o]; points[q + 1] = all[o + 1]; points[q + 2] = all[o + 2]; points[q + 3] = s * (run === CHIP ? Math.min(1, (1 - t) * 4) : run === PUFF ? Math.min(1, .35 + t * 3.2) * Math.min(1, (1 - t) * 1.9) : run === SPARK ? 1 - t * t : Math.sin(Math.PI * Math.min(1, t * 1.05 + .04)));
                for (let n = 0; n < 4; n++) points[q + 4 + n] = all[o + FROM + n] + (all[o + TO + n] - all[o + FROM + n]) * (n < 3 ? c : c * c);       // the glow outlasts the colour, so fire goes dark rather than brown
            }
            fx.count = out;
            // Lights: flares die down fast at first; fires flicker.
            lights.length = 0;
            for (let i = 0; i < flashing; i++) {
                const l = flashes[i], k = 1 - (l.age += dt) / l.lasts;
                if (k <= 0) { flashing--; flashes[i] = flashes[flashing]; flashes[flashing] = l; i--; continue; }
                if (l.age < 0) continue;
                l.r = l.R * k * k; l.g = l.G * k * k; l.b = l.B * k * k; lights.push(l);
            }
            for (let i = 0; i < burning; i++) { const l = steady[i], k = 1 - l.shake * Math.random(); l.r = l.R * k; l.g = l.G * k; l.b = l.B * k; lights.push(l); }
        }
    };
    return fx;
}
