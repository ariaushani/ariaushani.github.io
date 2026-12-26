// What happens, as it is seen: gunfire, rockets and their trails, explosions, fire and smoke in the wind, dust, spray, wakes, contrails, and the worst of all.
//
//   const fx = createFx({ world, state, shared, terrain, models, paint, army, quality });
//   fx.see(state) after each step (before army.see), fx.update(view) before each picture (after army.update)
//   await loadFx() early, so that there is smoke from the first shot on
//
// Nothing here is part of the rules, so chance may be what it likes. Everything that flies or drifts is held in fx-draw.js; this file only starts it.
import * as THREE from './lib/three.js';
import { CITY, GROUND, MISSILES, TICK, UNITS } from './data.js';
import { R, cellAt } from './globe.js';
import { onPlanet } from './shared.js';
import { copies, done } from './paint.js';
import { CHIMNEY, DUST, FIRE, FLARE, SMOULDER, SOURCE, STEAM, VAPOUR as TRAIL, WAKE as SAIL, WASH } from './army.js';
import { FOAM, GLOW, POOL, SCAR, SCORCH, SHADE, SMOKE, STAR, STREAK, VAPOUR, WAKE, WAVE, clock, createBands, createClouds, createSparks, createStains } from './fx-draw.js';
export { loadFx } from './fx-draw.js';

const { abs, cos, floor, hypot, max, min, sin, sqrt, PI, random } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, roll = (a, b) => a + (b - a) * random(), some = n => floor(n + random());

// ---- Kinds of cloud. Sizes are from the middle to the rim, in tiles; `film` the frames it runs through; `rise` and `wind` where it ends up drifting.
const puff = o => ({ book: 0, film: [1, 34], loop: 0, life: [2, 3], size: [.1, .3], drag: 1.4, fall: 0, rise: .1, wind: .12, color: [.5, .5, .5], last: null, see: .8, heat: 0, cool: 1.5, under: 0, fade: [.06, .35], turns: .12, pull: .5, ...o, ...(o.last ? {} : { last: o.color || [.5, .5, .5] }) });
const K = {
    ball: puff({ book: 1, film: [2, 33], life: [1.5, 2.3], size: [.62, 1.1], drag: 2.4, rise: .16, wind: .08, color: [.050, .044, .040], last: [.105, .098, .092], see: 1, heat: 2.7, cool: .8, fade: [.01, .5], turns: .1, pull: .7 }),
    pop: puff({ book: 1, film: [1, 32], life: [.55, .95], size: [.5, 1], drag: 3, rise: .14, wind: .08, color: [.10, .09, .08], last: [.20, .19, .175], heat: 2.5, cool: .9, fade: [.01, .4], turns: .3 }),
    black: puff({ life: [3.4, 6], size: [.32, 1.15], drag: 1.1, rise: .34, wind: .17, color: [.020, .018, .017], last: [.058, .055, .052], see: .95, under: .5, cool: 2.4, fade: [.07, .3] }),
    grey: puff({ life: [2.6, 4.6], size: [.3, 1], drag: 1.1, rise: .24, wind: .17, color: [.13, .122, .115], last: [.23, .22, .21], see: .62, fade: [.08, .3] }),
    flame: puff({ book: 2, loop: 21, life: [.5, .95], size: [.9, 1.05], drag: 2, rise: .05, wind: .03, color: [.05, .045, .04], see: .75, heat: 1.2, cool: 0, fade: [.2, .6], turns: 0, pull: .8 }),
    dust: puff({ film: [3, 34], life: [1.1, 2.6], size: [.4, 1.35], drag: 2.6, rise: .035, wind: .08, see: .42, fade: [.1, .2] }),
    skirt: puff({ film: [3, 34], life: [1.4, 3.2], size: [.5, 1.7], drag: 2.8, rise: .04, wind: .08, see: .46, fade: [.03, .2] }),
    clod: puff({ film: [0, 4], life: [.5, .95], size: [.6, .75], drag: .3, fall: 2.6, rise: 0, wind: 0, see: 1, fade: [.01, .75], turns: 3 }),
    spray: puff({ film: [0, 14], life: [.7, 1.3], size: [.45, 1], drag: .6, fall: 2.1, rise: 0, wind: .03, color: [.78, .83, .86], see: .8, fade: [.02, .35] }),
    mist: puff({ life: [1.2, 2.6], size: [.5, 1.2], drag: 1.8, rise: .03, wind: .1, color: [.8, .84, .87], see: .34, fade: [.1, .2] }),
    stack: puff({ life: [4.5, 8], size: [.12, 1], drag: .9, rise: .20, wind: .20, color: [.46, .45, .44], last: [.62, .615, .61], see: .52, fade: [.05, .15] }),
    steam: puff({ life: [3.5, 6], size: [.4, 1.25], drag: .8, rise: .24, wind: .16, color: [.88, .89, .90], see: .66, fade: [.08, .15] }),
    muzzle: puff({ film: [2, 30], life: [.5, 1.2], size: [.5, 1.7], drag: 4, rise: .05, wind: .1, color: [.40, .385, .36], see: .32, fade: [.02, .12] }),
    launch: puff({ life: [2.4, 5], size: [.45, 1.4], drag: 2, rise: .07, wind: .1, color: [.56, .545, .52], see: .58, under: .5, cool: 7, fade: [.03, .25] })
};
// The nuclear cloud. Everything in it starts in the middle and slows down on the way to its place, so it opens as one body.
const N = { slow: .15, high: 5.7, wide: 1.95, tube: .78 };
Object.assign(K, {
    core: puff({ book: 1, film: [3, 26], life: [9, 13], size: [1.1, 1.9], drag: N.slow, rise: 0, wind: 0, color: [.16, .12, .10], last: [.30, .27, .25], see: 1, heat: 2.4, cool: .9, fade: [.01, .55], turns: .03, pull: .4 }),
    cap: puff({ film: [2, 34], life: [42, 60], size: [.40, 1.12], drag: N.slow, rise: 0, wind: .035, color: [.20, .155, .13], last: [.25, .225, .205], see: 1, under: 1.6, cool: 5, fade: [.004, .5], turns: .04, pull: .3 }),
    stem: puff({ film: [2, 34], life: [36, 52], size: [.30, .78], drag: N.slow, rise: 0, wind: .02, color: [.19, .16, .135], last: [.21, .19, .17], see: 1, under: 1.2, cool: 6, fade: [.004, .5], turns: .04, pull: .3 }),
    surge: puff({ film: [2, 34], life: [26, 44], size: [.55, 2.1], drag: .42, rise: .004, wind: .03, see: .8, fade: [.01, .4], turns: .05, pull: .3 }),
    veil: puff({ film: [6, 34], life: [3, 4.2], size: [.4, .9], drag: .9, rise: 0, wind: 0, color: [.92, .93, .95], see: .30, fade: [.2, .3], turns: .02, pull: .2 }),
    pall: puff({ film: [10, 35], life: [26, 40], size: [1, 2], drag: .5, rise: .012, wind: .04, color: [.30, .28, .265], see: .20, fade: [.2, .4], turns: .02, pull: .3 })
});
// How high a long flight goes, in tiles: marks.js draws the way ahead of a missile with it.
export const archOf = (how, far) => how === 'nuke' ? clamp(.36 * far, 4, 24) : how === 'ballistic' ? clamp(.32 * far, 2.5, 13) : how === 'cruise' ? .4 : 0;
const SOILS = Object.keys(GROUND), DIRT = { plain: [.40, .33, .245], city: [.40, .385, .36], forest: [.29, .235, .175], hills: [.38, .325, .26], peaks: [.42, .405, .385], desert: [.62, .50, .345], ice: [.80, .83, .87] }, SOIL = SOILS.map(s => DIRT[s] || DIRT.plain);
const LOOSE = { plain: .8, city: .6, forest: .5, hills: .8, peaks: .5, desert: 1.5, ice: .6 }, DRY = SOILS.map(s => LOOSE[s] ?? .8);

export function createFx({ world, state: first, shared, terrain, models, paint, army, quality = 2 }) {
    const group = new THREE.Group(); group.name = 'fx';
    const clouds = createClouds({ most: [450, 1200, 2600, 4600][quality], rich: quality > 0 }), sparks = createSparks({ most: [700, 1600, 3000, 4500][quality] }), bands = createBands({ most: [500, 1100, 2200, 3600][quality], heads: [48, 96, 200, 300][quality] }), stains = createStains({ most: [80, 160, 320, 460][quality] });
    group.add(stains.mesh, bands.mesh, clouds.mesh, sparks.mesh);
    let look = null, now = 0, state = first, stepAt = -1;
    const spot = [0, 0, 0], rim = new Float32Array(8), wind = { x: 0, y: 0, z: 0 }, a1 = { x: 0, y: 0, z: 0, alt: 0, wx: 0, wy: 0, wz: 0 }, b1 = { ...a1 }, c1 = { ...a1 }, shots = new Map();
    const ground = (x, y, z) => { spot[0] = x; spot[1] = y; spot[2] = z; return terrain.heightAt(spot) || 0; }, soil = (x, y, z) => world.nav.ground[cellAt(world.n, x, y, z)] || 0;

    // The ways east (e) and north (n) at a place, and the wind there: from the west in the north and the south, from the east round the middle of the ball.
    let ex = 0, ey = 0, ez = 1, nx = 0, ny = 1, nz = 0;
    function axes(x, y, z) {
        nx = -x * y; ny = 1 - y * y; nz = -z * y; const l = hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; ex = ny * z - nz * y; ey = nz * x - nx * z; ez = nx * y - ny * x;
        const w = clamp((abs(y) - .42) * 6, -1, 1), s = sin(now * .07 + x * 9) * .35, a = w * (.85 + s * .3), b = (y > 0 ? -1 : 1) * (1 - abs(w)) * .4 + s * .5; wind.x = ex * a + nx * b; wind.y = ey * a + ny * b; wind.z = ez * a + nz * b;
    }
    // Is anybody looking? Things too far from the middle of the screen, or round the other side, are left out.
    const close = (x, y, z, more = 0) => { if (!look) return false; const { f } = look.bend, c = clamp(x * f[0] + y * f[1] + z * f[2], -1, 1); return Math.acos(c) * R < look.dist * 1.25 + 7 + more; };
    const near = (x, y, z) => { const { f } = look.bend, dx = (x - f[0]) * R - look.eye.x, dy = (y - f[1]) * R - look.eye.y, dz = (z - f[2]) * R - look.eye.z; return hypot(dx, dy, dz); };
    const pix = (x, y, z) => look.camera.projectionMatrix.elements[5] * look.height / 2 / max(near(x, y, z), .2);            // dots a tile, there
    function stain(kind, wait, x, y, z, alt, size, last, life, r, g, b, see, rise = .01, flick = 0) {
        const far = max(size, last) / R; for (let i = 0; i < 8; i++) { const c = cos(i * PI / 4) * far, s = sin(i * PI / 4) * far; rim[i] = kind === FOAM ? .003 : max(ground(x + ex * c + nx * s, y + ey * c + ny * s, z + ez * c + nz * s), .002); }
        stains.put(kind, now + wait, x, y, z, kind === FOAM ? .003 : max(alt, .002), rim, size, last, life, r, g, b, see, rise, flick);
    }
    // One puff thrown `out` tiles a second along the ground at angle a, and `up`.
    function throwOut(k, wait, x, y, z, alt, a, off, out, up, floor1, big, see = 1) {
        const c = cos(a), s = sin(a), dx = ex * c + nx * s, dy = ey * c + ny * s, dz = ez * c + nz * s, d = off / R;
        return clouds.put(k, now + wait, x + dx * d, y + dy * d, z + dz * d, alt, dx * out + x * up, dy * out + y * up, dz * out + z * up, floor1, wind, big, see);
    }
    function spark(wait, x, y, z, alt, speed, rise, life, size, r, g, b, floor1, fall = 2.4, drag = 1.3, streak = .045) {
        const a = roll(0, 6.283), h = roll(.15, 1), o = speed * sqrt(1 - h * h * .8) * roll(.5, 1), u = speed * h * roll(.5, 1) + rise, c = cos(a) * o, s = sin(a) * o;
        sparks.put(STREAK, now + wait, x, y, z, alt, ex * c + nx * s + x * u, ey * c + ny * s + y * u, ez * c + nz * s + z * u, r, g, b, life, size, streak, fall, drag, floor1, .8, .5);
    }

    // ---- Explosions. `size` is about how far the fire reaches, in tiles.
    function boom(wait, x, y, z, alt, size, { air = false, wet = false, dark = 1, scorch = true, fuel = 0, soft = false } = {}) {
        const px = size * pix(x, y, z); if (px < 1.2) { sparks.put(GLOW, now + wait, x, y, z, alt + size * .3, 0, 0, 0, 3.4, 2.1, 1, .3, size * 1.5, 0, 0, 1, -9, 1.4); return; }
        axes(x, y, z); const land = air ? alt - 9 : max(ground(x, y, z), 0), much = clamp(clouds.room * 1.6, .25, 1) * clamp(px / 26, .4, 1.25), q = sqrt(size), warm = soft ? .6 : 1; if (!air) alt = max(alt, land + size * .12);
        if (wet && !air) { splash(wait, x, y, z, size, much); if (fuel) balls(2, .8); return; }
        sparks.put(STAR, now + wait, x, y, z, alt + size * .2, 0, 0, 0, 6 * warm, 4.6 * warm, 2.9 * warm, .07 + q * .05, size * 1.5, 0, 0, 1, -9, 1.5); sparks.put(GLOW, now + wait, x, y, z, alt + size * .2, 0, 0, 0, .95 * warm, .46 * warm, .16 * warm, .22 + q * .26, size * 2.8, 0, 0, 1, -9, 1.6);
        balls(some((1.6 + 2.2 * q + fuel * 3) * much), 1);
        for (let i = some((7 + 20 * q) * much); i > 0; i--) spark(wait + random() * .05, x, y, z, alt + size * .1, roll(1.2, 3.4) * (.35 + q), .3, roll(.35, .95), roll(.004, .008) * (.6 + q), 6, 2.7, .8, land);
        for (let i = some((2 + 4 * q) * dark * much); i > 0; i--) throwOut(fuel || dark > 1 ? K.black : K.grey, wait + roll(.05, .35), x, y, z, alt + size * roll(.1, .6), roll(0, 6.28), size * roll(0, .4), roll(0, .25) * size, roll(.2, .8) * q, land, size * roll(.55, .9));
        if (air) return;
        const d = SOIL[soil(x, y, z)]; stain(POOL, wait, x, y, z, land, size * 3.4, size * 4.6, .4 + q * .5, 2.6 * warm, 1.45 * warm, .6 * warm, 1, .01, .15);
        stain(WAVE, wait, x, y, z, land, size * .5, size * 2.7, .5 + q * .5, d[0] * 1.25, d[1] * 1.25, d[2] * 1.25, .55);
        for (let i = some((4 + 10 * q) * much); i > 0; i--) clouds.dye(throwOut(K.skirt, wait, x, y, z, land + size * .1, roll(0, 6.28), size * .25, roll(.4, 2.2) * size, roll(.05, .5) * size, land, size * roll(.4, .7)), d[0] * 1.35, d[1] * 1.35, d[2] * 1.35);
        for (let i = some((3 + 6 * q) * much * (px > 14 ? 1 : 0)); i > 0; i--) clouds.dye(throwOut(K.clod, wait, x, y, z, land + size * .1, roll(0, 6.28), size * .15, roll(.3, 1.5) * (.3 + size), roll(.7, 1.9) * (.4 + q * .7), land - .03, roll(.05, .11) * (.5 + q * .5)), d[0], d[1], d[2]);
        if (scorch && ground(x, y, z) > 0) stain(SCORCH, wait + .06, x, y, z, land, size * 1.2, size * 1.35, 45, .035, .030, .026, min(.85, .45 + size * .5), .3);
        function balls(n, big) { for (let i = 0; i < n; i++) throwOut(size > .16 ? K.ball : K.pop, wait + i * .035 * (1 + fuel), x, y, z, alt + size * (.15 + i * .16), roll(0, 6.28), size * (i ? .32 : 0), size * roll(.1, .7), size * roll(.6, 1.5), land, size * big * (i ? roll(.55, .85) : 1)); }
    }
    function splash(wait, x, y, z, size, much) {
        const q = sqrt(size); stain(FOAM, wait, x, y, z, 0, size * .4, size * 2.4, 1.6 + q, .84, .89, .92, .85);
        for (let i = some((6 + 14 * q) * much); i > 0; i--) throwOut(K.spray, wait + random() * .08, x, y, z, .02, roll(0, 6.28), size * .12, roll(.05, .55) * size, roll(.9, 2.1) * (.35 + q), -.05, size * roll(.18, .42));
        for (let i = some((3 + 6 * q) * much); i > 0; i--) throwOut(K.mist, wait + roll(.1, .4), x, y, z, size * roll(.1, .7), roll(0, 6.28), size * .3, roll(.1, .6) * size, roll(0, .3) * size, -.05, size * roll(.35, .7));
    }
    // A flash at a gun, some smoke before it, and dust under it.
    function flash(wait, o, size, smoke) {
        const h = o.alt; sparks.put(STAR, now + wait, o.x + o.wx * size * .5 / R, o.y + o.wy * size * .5 / R, o.z + o.wz * size * .5 / R, h, 0, 0, 0, 8, 5.4, 2.4, .055 + size * .12, size, 0, 0, 1, -9, 1);
        if (!smoke) return; axes(o.x, o.y, o.z); sparks.put(GLOW, now + wait, o.x, o.y, o.z, h, 0, 0, 0, 1.3, .8, .35, .16, size * 3, 0, 0, 1, -9, 1);
        for (let i = some(2.4 * smoke); i > 0; i--) { const v = roll(.6, 2.2) * size * 5; clouds.put(K.muzzle, now + wait + .02, o.x, o.y, o.z, h, o.wx * v, o.wy * v, o.wz * v, h - 1, wind, size * roll(.5, .9)); }
    }
    function tracer(wait, a, b, speed, size, r, g, bl) {
        const dx = (b.x - a.x) * R, dy = (b.y - a.y) * R, dz = (b.z - a.z) * R, d = hypot(dx, dy, dz), t = max(d / speed, .05), up = (b.alt - a.alt) / t; sparks.put(STREAK, now + wait, a.x, a.y, a.z, a.alt, dx / t + a.x * up, dy / t + a.y * up, dz / t + a.z * up, r, g, bl, t, size, .05, 0, .001, -9, .15); return t;
    }
    // Small shot striking home: sparks off steel, dust off the ground.
    function strike(wait, x, y, z, alt, size, steel) {
        axes(x, y, z); const land = ground(x, y, z), px = pix(x, y, z); for (let i = some(steel ? 4 : 1.4); i > 0; i--) spark(wait, x, y, z, alt, roll(.5, 1.5), .1, roll(.12, .35), .005, 5, 3.2, 1.3, land - 1); if (steel) sparks.put(GLOW, now + wait, x, y, z, alt, 0, 0, 0, 3, 2, 1, .09, size * .9, 0, 0, 1);
        if (px > 14 && land > 0 && random() < clouds.room) { const d = SOIL[soil(x, y, z)]; clouds.dye(throwOut(K.dust, wait, x, y, z, land + .01, roll(0, 6.28), .02, .1, roll(.1, .4), land, size), d[0] * 1.35, d[1] * 1.35, d[2] * 1.35); }
        else if (land <= 0 && px > 14) throwOut(K.spray, wait, x, y, z, .01, 0, 0, 0, roll(.4, .8), -.05, size * .6);
    }

    // ---- What flies: shells, rockets, bombs, missiles. Each follows its shot in the state; a salvo is several of them, one after the other.
    const flyers = Array.from({ length: [40, 80, 160, 220][quality] }, () => ({ on: false })), STYLE = {
        shell: { arc: .16, flame: 0, wide: 0 }, rocket: { arc: .10, flame: .055, wide: .013, grow: .05, life: 2.6, body: 'm_sam', size: .7 }, sam: { arc: .03, flame: .06, wide: .013, grow: .055, life: 3.6, body: 'm_sam', size: 1 }, bomb: { arc: 0, flame: 0, wide: 0, body: 'm_cruise', size: .42 }, torpedo: { arc: 0, flame: 0, wide: 0 },
        cruise: { arc: 0, flame: .05, wide: .010, grow: .018, life: 1.6, body: 'm_cruise', size: 1 }, ballistic: { arc: .32, flame: .20, wide: .04, grow: .13, life: 9, body: 'm_ballistic', size: 1 }, nuke: { arc: .36, flame: .26, wide: .05, grow: .16, life: 13, body: 'm_ballistic', size: 1.15 }
    };
    const SALVO = { rockets: 8, artillery: 4, destroyer: 2, bomber: 5, strike: 2, heli: 3, battery: 2, corvette: 1 }; let keys = 1;
    function send(e, i, n, a, scatter) {
        let f = null; for (const o of flyers) if (!o.on) { f = o; break; } if (!f) return; const how = e.how, s = STYLE[how]; if (!s) return;
        f.on = true; f.shot = e.shot; f.how = how; f.line = e.line; f.style = s; f.i = i; f.wait = n > 1 ? i / n * .42 : 0; f.gone = false; f.base = 0; f.stop = false; f.to = e.target || 0; f.key = 1e6 + keys++ % 1e6; f.lit = 0; f.by = e.by;
        f.sx = a.x; f.sy = a.y; f.sz = a.z; f.sa = a.alt; f.ox = roll(-1, 1) * scatter / R; f.oy = roll(-1, 1) * scatter / R; f.oz = roll(-1, 1) * scatter / R; aimAt(f, e.tx, e.ty, e.tz, 0); f.arc = s.arc > .3 ? archOf(how, f.far) : s.arc * f.far; f.x = a.x; f.y = a.y; f.z = a.z; f.alt = a.alt; f.wx = a.wx; f.wy = a.wy; f.wz = a.wz; f.up = 0; f.began = false;
    }
    function aimAt(f, x, y, z, alt) {
        const o = f.to && f.how !== 'shell' ? army.body(f.to, f.i, b1) : null; if (o) { x = o.x; y = o.y; z = o.z; alt = o.alt; } else { x += f.ox; y += f.oy; z += f.oz; const l = hypot(x, y, z) || 1; x /= l; y /= l; z /= l; alt = f.how === 'sam' ? alt : max(ground(x, y, z), 0); }
        f.tx = x; f.ty = y; f.tz = z; f.ta = alt; f.turn = Math.acos(clamp(f.sx * x + f.sy * y + f.sz * z, -1, 1)); f.far = f.turn * R;
    }
    const bodies = new Map();
    function bodyOf(name) { let b = bodies.get(name); if (b !== undefined) return b; const m = models?.get(name); if (!m) { bodies.set(name, null); return null; } const g = copies(m.levels[min(1, m.levels.length - 1)], 64), mesh = onPlanet(new THREE.Mesh(g, paint), { cast: false }); mesh.visible = false; group.add(mesh); b = { g, mesh, n: 0, high: (m.low[1] + m.high[1]) / 2, long: m.size[2] }; bodies.set(name, b); return b; }
    function fly(dt, k) {
        for (const b of bodies.values()) if (b) b.n = 0;
        for (const f of flyers) {
            if (!f.on) continue; const s = shots.get(f.shot), st = f.style; let q;
            if (s && !f.gone) { f.need = s.need; f.base = clamp((s.t - 1 + k) / s.need, f.base, 1); } else { f.gone = true; f.base += dt * TICK / max(f.need || 1, 3); }
            q = f.wait ? clamp(f.base * 1.42 - f.wait, 0, 1) : min(f.base, 1); if (f.gone && f.base >= 1.42 || f.gone && !f.wait) q = 1; if (q <= 0) continue;
            if (!f.began) { f.began = true; begin(f); }
            // Along the great circle, and up and down again.
            const w = f.turn, sw = sin(w), a = w > 1e-5 ? sin((1 - q) * w) / sw : 1 - q, b = w > 1e-5 ? sin(q * w) / sw : q; let x = f.sx * a + f.tx * b, y = f.sy * a + f.ty * b, z = f.sz * a + f.tz * b; const l = hypot(x, y, z); x /= l; y /= l; z /= l;
            let alt; if (f.how === 'cruise') alt = f.sa + (f.ta - f.sa) * q + min(1, q * 7, (1 - q) * 9) * (.42 + max(ground(x, y, z), 0) - (f.sa + (f.ta - f.sa) * q)); else if (f.how === 'bomb') alt = f.sa + (f.ta - f.sa) * q * q; else if (f.how === 'torpedo') alt = .004; else alt = f.sa + (f.ta - f.sa) * q + f.arc * 4 * q * (1 - q);
            const dx = (x - f.x) * R, dy = (y - f.y) * R, dz = (z - f.z) * R, du = alt - f.alt, d = hypot(dx, dy, dz, du); if (d > 1e-4) { const n = 1 / d; f.wx = (dx + x * du) * n; f.wy = (dy + y * du) * n; f.wz = (dz + z * du) * n; f.speed = dt > 0 ? d / dt : 0; } f.x = x; f.y = y; f.z = z; f.alt = alt;
            if (q >= 1) { f.on = false; hit(f); continue; }
            if (!close(x, y, z, alt * 2 + 8)) continue; const boost = f.how === 'ballistic' || f.how === 'nuke' ? clamp(1 - (q - .22) * 14, 0, 1) : 1, down = st.arc > .3 && q > .82;
            axes(x, y, z); const back = .5 * (st.body ? (bodyOf(st.body)?.long || .2) * st.size : .1) / R;
            if (st.wide && boost > 0) bands.pull(f.key, SMOKE, now, x - f.wx * back, y - f.wy * back, z - f.wz * back, alt, f.wx, f.wy, f.wz, st.arc > .3 ? .28 : .2, st.wide * (.4 + .6 * boost), st.grow * (.4 + .6 * boost), st.life, wind.x * .1, wind.y * .1, wind.z * .1);
            else if (down) bands.pull(f.key + .5, VAPOUR, now, x, y, z, alt, f.wx, f.wy, f.wz, .3, .012, .03, 2.4);
            else if (f.how === 'torpedo') bands.pull(f.key, WAKE, now, x, y, z, .004, f.wx, f.wy, f.wz, .15, .012, .03, 3);
            if (st.flame && boost > .02) { const s2 = st.flame * (.7 + .3 * boost) * roll(.85, 1.15); sparks.put(GLOW, now, x - f.wx * back, y - f.wy * back, z - f.wz * back, alt, f.wx * f.speed, f.wy * f.speed, f.wz * f.speed, 7 * boost, 4.2 * boost, 1.7 * boost, max(dt * 1.25, .02), s2 * 1.6, 0, 0, .001, -9, .1); }
            else if (down) sparks.put(GLOW, now, x, y, z, alt, f.wx * f.speed, f.wy * f.speed, f.wz * f.speed, 5, 2.4, .9, max(dt * 1.25, .02), .12, 0, 0, .001, -9, .1);
            else if (f.how === 'shell') { if (now >= f.lit) { f.lit = now + .05; sparks.put(STREAK, now, x, y, z, alt, f.wx * f.speed, f.wy * f.speed, f.wz * f.speed, 3.2, 1.7, .7, .07, .008, .05, 0, .001, -9, .1); } }
            const b3 = st.body ? bodyOf(st.body) : null; if (b3 && b3.n < 64 && st.size * b3.long * pix(x, y, z) > 2) {
                const at = b3.g.attributes, i = b3.n++, i3 = i * 3, i4 = i * 4; let r = at.iPlace.array; r[i3] = x; r[i3 + 1] = y; r[i3 + 2] = z; r = at.iWay.array; r[i3] = f.wx; r[i3 + 1] = f.wy; r[i3 + 2] = f.wz; const h = f.wx * x + f.wy * y + f.wz * z; let vx = x - f.wx * h, vy = y - f.wy * h, vz = z - f.wz * h; if (vx * vx + vy * vy + vz * vz < 1e-4) { vx = nx; vy = ny; vz = nz; } r = at.iUp.array; r[i3] = vx; r[i3 + 1] = vy; r[i3 + 2] = vz;
                at.iAlt.array[i] = alt - b3.high * st.size; at.iSize.array[i] = st.size; r = at.iTint.array; r[i4] = r[i4 + 1] = r[i4 + 2] = .4; r[i4 + 3] = 4; r = at.iPose.array; r[i4] = r[i4 + 1] = r[i4 + 2] = r[i4 + 3] = 0; r = at.iState.array; r[i4] = 0; r[i4 + 1] = 1; r[i4 + 2] = .5; r[i4 + 3] = 1;
            }
        }
        for (const b of bodies.values()) if (b) { done(b.g, b.n); b.mesh.visible = b.n > 0; }
    }
    // It leaves its tube.
    function begin(f) {
        const a = c1; if (f.how === 'sam' || f.how === 'rocket' || f.how === 'bomb') { const o = army.muzzle(f.by, f.i, a); if (o) { f.sx = o.x; f.sy = o.y; f.sz = o.z; f.sa = o.alt; f.x = o.x; f.y = o.y; f.z = o.z; f.alt = o.alt; f.turn = Math.acos(clamp(f.sx * f.tx + f.sy * f.ty + f.sz * f.tz, -1, 1)); } }
        a.x = f.sx; a.y = f.sy; a.z = f.sz; a.alt = f.sa; if (!close(a.x, a.y, a.z, 4)) return; const land = ground(a.x, a.y, a.z), low = f.sa - max(land, 0) < .5; axes(a.x, a.y, a.z);
        if (f.how === 'shell') { flash(0, a, .15, 1.3); if (low) kick(a, .2); return; } if (f.how === 'bomb' || f.how === 'torpedo') return;
        const big = f.how === 'ballistic' || f.how === 'nuke' ? 3 : f.how === 'cruise' ? 1.6 : 1; sparks.put(GLOW, now, a.x, a.y, a.z, a.alt, 0, 0, 0, 6, 3.8, 1.7, .28 * big, .22 * big, 0, 0, 1, -9, 1.5); if (!low) return;
        // The blast of the motor against the ground.
        for (let i = some((big > 2 ? 26 : 5) * clamp(clouds.room * 1.5, .2, 1)); i > 0; i--) throwOut(K.launch, random() * (big > 2 ? 1.6 : .12), a.x, a.y, a.z, max(land, 0) + .03, roll(0, 6.28), .04 * big, roll(.3, 1.3) * big * .5, roll(.02, .16) * big, max(land, 0), .16 * big * roll(.6, 1.2));
        if (big > 1) stain(POOL, 0, a.x, a.y, a.z, max(land, 0), .5 * big, .6 * big, .8 * big, 2.2, 1.3, .6, 1, .05, .3);
    }
    function kick(a, size) { const land = ground(a.x, a.y, a.z); if (land <= 0) return; const d = SOIL[soil(a.x, a.y, a.z)]; for (let i = some(3 * clouds.room); i > 0; i--) clouds.dye(throwOut(K.dust, .02, a.x, a.y, a.z, land + .02, roll(0, 6.28), size * .4, roll(.3, 1) * size * 2, .06, land, size * roll(.5, .9)), d[0] * 1.35, d[1] * 1.35, d[2] * 1.35); }
    // It arrives, or is stopped on the way.
    const BLAST = { shell: .17, rocket: .14, bomb: .30, sam: .13, cruise: .5, ballistic: .95 };
    function hit(f) {
        const { x, y, z, how, line } = f, land = ground(x, y, z), air = how === 'sam' || f.stop, wet = land <= 0 && f.alt < .12; if (!close(x, y, z, 3) || how === 'nuke' && !f.stop) return;
        if (how === 'torpedo') { boom(0, x, y, z, .02, .34, { wet: true, fuel: f.to ? 1 : 0 }); return; }
        const size = (BLAST[how] || .15) * (line === 'rockets' ? 1.25 : line === 'bomber' ? 1.3 : line === 'destroyer' ? 1.2 : 1), body = f.to && army.thing(f.to); boom(0, x, y, z, f.alt, f.stop ? size * .7 : size, { air: air || !!body && body.up, wet: wet && !(body && f.alt > .03), fuel: how === 'ballistic' ? 1 : 0, dark: how === 'cruise' || how === 'ballistic' ? 1.5 : 1 });
    }

    // ---- The nuclear blast. No fireworks: a light too bright to look at, a silence, and a cloud that takes its time and stays.
    const wounds = [];
    function nuke(e) {
        const { x, y, z } = e; wounds.push({ x, y, z, t: 0, floor: max(ground(x, y, z), 0) }); if (wounds.length > 6) wounds.shift(); if (!close(x, y, z, 30)) return; axes(x, y, z); const land = max(ground(x, y, z), 0), k = N.slow, cut = quality > 1 ? 1 : .5, d = SOIL[soil(x, y, z)], sea = ground(x, y, z) <= 0;
        sparks.put(GLOW, now, x, y, z, land + 1, 0, 0, 0, 80, 74, 64, 2.2, 22, 0, 0, 1, -9, 6.5); sparks.put(GLOW, now + .7, x, y, z, land + .9, x * .5, y * .5, z * .5, 3.4, 1.9, .9, 6, 5.5, 0, 0, .2, -9, 1.6); stain(POOL, .2, x, y, z, land, 14, 16, 6, 4, 2.6, 1.4, 1);
        if (!sea) stain(SCAR, .4, x, y, z, land, 2.6, 2.9, 420, .092, .070, .050, .88, 1.5); stain(WAVE, .1, x, y, z, land, .4, 9, 6, sea ? .8 : d[0] * 1.5, sea ? .84 : d[1] * 1.5, sea ? .87 : d[2] * 1.5, .8); stain(SHADE, 3, x, y, z, land, 1.5, 3.6, 48, 0, 0, 0, .55, 8);
        // Where a puff ends up is where its first push carries it: push = way / 1 × slow.
        const to = (kind, wait, a, r, h, big) => clouds.put(kind, now + wait, x, y, z, land + .12, (ex * cos(a) + nx * sin(a)) * r * k + x * h * k, (ey * cos(a) + ny * sin(a)) * r * k + y * h * k, (ez * cos(a) + nz * sin(a)) * r * k + z * h * k, land, wind, big);
        // The whole cloud throws a shadow on itself: the side away from the sun and the underside are darker.
        const key = shared.uKey.value, ka = key.x * ex + key.y * ey + key.z * ez, kb = key.x * nx + key.y * ny + key.z * nz, kc = key.x * x + key.y * y + key.z * z, shade = (o, a, out, up) => { const m = clamp(.62 + .46 * ((cos(a) * ka + sin(a) * kb) * out + kc * up) + roll(-.06, .06), .28, 1.15); clouds.dye(o, m, m * .99, m * .97); };
        for (let i = 0; i < 9; i++) to(K.core, .02 + i * .05, i * 2.4, roll(0, .9), N.high * roll(.80, 1.02), roll(.8, 1.05));
        for (let i = floor(120 * cut); i > 0; i--) { const a = i * 2.39996, t = roll(0, 6.283), r = N.wide + cos(t) * N.tube * roll(.7, 1); shade(to(K.cap, .12 + random() * .25, a, r, N.high + sin(t) * N.tube * .74 * roll(.6, 1), roll(.7, 1.1)), a, .5 + .5 * cos(t), sin(t)); }
        for (let i = floor(40 * cut); i > 0; i--) { const r = sqrt(random()) * N.wide, a = i * 2.39996; shade(to(K.cap, .1 + random() * .2, a, r, N.high + .75 + .55 * (1 - r * r / (N.wide * N.wide)), roll(.85, 1.15)), a, r / N.wide * .5, .85); }
        for (let i = floor(70 * cut); i > 0; i--) { const h = random(), a = i * 2.39996, r = roll(0, .30) + .42 * (1 - h) ** 3 + .14 * h * h; shade(to(K.stem, .15 + random() * .4, a, r, N.high * (h * .92 + .02), .72 + .6 * (1 - h) ** 2 + .25 * h), a, 1, .1 - .5 * h); }
        for (let i = floor(80 * cut); i > 0; i--) { const a = i * 2.39996, r = roll(.5, 1) ** .6 * 3.4, o = throwOut(K.surge, .2 + random() * .3, x, y, z, land + .1, a, .3, r * .42, roll(.02, .16), land, roll(.5, .9)); if (sea) clouds.dye(o, 1.4, 1.5, 1.56); else clouds.dye(o, d[0] * 1.3, d[1] * 1.3, d[2] * 1.3); shade(o, a, .7, .4); }
        for (let i = floor(34 * cut); i > 0; i--) { const a = i / 34 / cut * 6.283; clouds.put(K.veil, now + 1.2 + random() * .3, x, y, z, land + 2.3, (ex * cos(a) + nx * sin(a)) * 3.6, (ey * cos(a) + ny * sin(a)) * 3.6, (ez * cos(a) + nz * sin(a)) * 3.6, land, wind, 1); }
        fx.flash = 1;
    }
    function mourn(dt) {
        fx.flash = max(0, fx.flash - dt * (fx.flash > .5 ? .9 : .4));
        for (let i = wounds.length - 1; i >= 0; i--) {
            const w = wounds[i]; w.t += dt; if (w.t > 110) { wounds.splice(i, 1); continue; } if (w.t < 2 || !close(w.x, w.y, w.z, 4)) continue; axes(w.x, w.y, w.z); const less = (1 - w.t / 115) * min(1, w.t / 16);
            for (let n = 0; n < 8; n++) { const a = n * 2.399 + w.x * 9, r = .55 + sqrt(n / 8) * 2, x = w.x + (ex * cos(a) + nx * sin(a)) * r / R, y = w.y + (ey * cos(a) + ny * sin(a)) * r / R, z = w.z + (ez * cos(a) + nz * sin(a)) * r / R; burn(x, y, z, w.floor + .03, 1.25 * less, dt * .7 * less, 0, 0, 0); axes(w.x, w.y, w.z); }
            if (random() < dt * .8 * less) throwOut(K.pall, 0, w.x, w.y, w.z, w.floor + roll(.3, 1), roll(0, 6.28), roll(0, 2.2), .1, .02, w.floor, roll(.8, 1.2));
        }
    }

    // ---- Things that go on: fires, chimneys, engines, dust, wakes. army.js lists them for each picture.
    function burn(x, y, z, alt, s, dt, vx, vy, vz) {
        const room = clamp(clouds.room * 1.5, 0, 1), px = s * pix(x, y, z); axes(x, y, z); if (px < 2) return; const few = clamp(px / 20, .35, 1) * room;
        for (let i = some(dt * 5.2 * few); i > 0; i--) { const big = .17 * (.5 + .5 * s) * roll(.7, 1.15), a = roll(0, 6.28), g = .10 * s / R; clouds.put(K.flame, now, x + (ex * cos(a) + nx * sin(a)) * g, y + (ey * cos(a) + ny * sin(a)) * g, z + (ez * cos(a) + nz * sin(a)) * g, alt + big * .55, vx, vy, vz, alt - big, wind, big); }
        for (let i = some(dt * 3.1 * few); i > 0; i--) clouds.put(K.black, now, x, y, z, alt + .1 * s, vx * .4 + wind.x * .1 + x * roll(.2, .45), vy * .4 + wind.y * .1 + y * roll(.2, .45), vz * .4 + wind.z * .1 + z * roll(.2, .45), alt - .1, wind, .34 * (.35 + .65 * s) * roll(.7, 1.1), min(1, .6 + s * .4));
        if (px > 14 && random() < dt * 2.4 * room) sparks.put(STREAK, now, x, y, z, alt, wind.x * .2 + x * roll(.3, .8), wind.y * .2 + y * roll(.3, .8), wind.z * .2 + z * roll(.3, .8), 4, 1.7, .4, roll(.5, 1.3), .005, .03, -.1, .8, -9, 1, .6);
    }
    const lit = new Map();
    function sources(dt) {
        const { data, count } = army.sources, room = clamp(clouds.room * 1.6, 0, 1);
        for (let n = 0, o = 0; n < count; n++, o += SOURCE) {
            const kind = data[o], x = data[o + 1], y = data[o + 2], z = data[o + 3], alt = data[o + 4], vx = data[o + 5], vy = data[o + 6], vz = data[o + 7], s = data[o + 8], key = data[o + 9];
            if (kind === TRAIL) { axes(x, y, z); bands.pull(key, VAPOUR, now, x, y, z, alt, vx, vy, vz, .32, .008, .022 * s, 2.2 + 2 * s, wind.x * .1, wind.y * .1, wind.z * .1); }
            else if (kind === SAIL) {
                const wide = data[o + 10], v = clamp(s, 0, 2.6); bands.pull(key, WAKE, now, x, y, z, .004, vx, vy, vz, .16 + wide * .3, wide * .5, .055 * v + .03, 2.8 + wide * 3); axes(x, y, z);
                if (room > .3 && random() < dt * 5 * v * clamp(pix(x, y, z) / 60, 0, 1)) { const d = wide * 3.1 / R, side = random() < .5 ? -1 : 1, sx = vy * z - vz * y, sy = vz * x - vx * z, sz = vx * y - vy * x; clouds.put(K.mist, now, x + vx * d, y + vy * d, z + vz * d, .02, sx * side * .3 + x * .15, sy * side * .3 + y * .15, sz * side * .3 + z * .15, -.02, wind, wide * roll(.35, .6), .8); }
            }
            else if (kind === FIRE) {
                burn(x, y, z, alt, s, dt, vx, vy, vz); const at = floor(x * 9e4) * 7 + floor(z * 9e4), t = lit.get(at) || 0; if (now > t && s > .25 && vx === 0) { lit.set(at, now + .75); if (lit.size > 300) lit.clear(); const land = data[o + 10]; stain(POOL, 0, x, y, z, land, .75 * s, .8 * s, 1.7, .95, .42, .13, .85, .5, .35); if (random() < .35) stain(SHADE, 0, x + wind.x * .5 / R, y + wind.y * .5 / R, z + wind.z * .5 / R, land, .7 * s, 1.1 * s, 5, 0, 0, 0, .28, 2); }
            }
            else if (kind === SMOULDER) { axes(x, y, z); for (let i = some(dt * 2.6 * room); i > 0; i--) clouds.put(s > .5 ? K.black : K.grey, now, x, y, z, alt, vx + x * roll(.1, .3), vy + y * roll(.1, .3), vz + z * roll(.1, .3), alt - .2, wind, .24 * (.4 + .6 * s) * roll(.7, 1.1), min(1, .35 + s * .6)); }
            else if (kind === DUST) { const g = soil(x, y, z), d = SOIL[g]; axes(x, y, z); for (let i = some(dt * 7 * min(s, 2.2) * DRY[g] * room); i > 0; i--) clouds.dye(clouds.put(K.dust, now, x, y, z, alt + .015, vx + (random() - .5) * .16, vy + (random() - .5) * .16, vz + (random() - .5) * .16, alt, wind, .15 * roll(.6, 1.1) * (s > 3 ? 1.6 : 1), .55 + DRY[g] * .3), d[0] * 1.35, d[1] * 1.35, d[2] * 1.35); }
            else if (kind === CHIMNEY) { axes(x, y, z); for (let i = some(dt * 2.7 * (.5 + s * .5) * room); i > 0; i--) clouds.put(K.stack, now, x, y, z, alt, x * roll(.2, .34), y * roll(.2, .34), z * roll(.2, .34), alt - 1, wind, .30 * (.4 + .6 * s) * roll(.8, 1.1), .6 + .4 * min(s, 1)); }
            else if (kind === STEAM) { axes(x, y, z); for (let i = some(dt * 3.2 * room); i > 0; i--) clouds.put(K.steam, now, x, y, z, alt, x * roll(.2, .4), y * roll(.2, .4), z * roll(.2, .4), alt - 1, wind, .30 * s * roll(.75, 1.1)); }
            else if (kind === FLARE) { axes(x, y, z); for (let i = some(dt * 7 * max(room, .3)); i > 0; i--) { const big = .075 * s * roll(.8, 1.2); clouds.put(K.flame, now, x, y, z, alt + big * .7, wind.x * .1, wind.y * .1, wind.z * .1, alt - 1, wind, big); } const dark = shared.uNight.value; if (dark > .2 && random() < dt * 8) sparks.put(GLOW, now, x, y, z, alt + .05, 0, 0, 0, .42 * dark, .19 * dark, .06 * dark, .6, .17 * s, 0, 0, 1, -9, .6, .2); }
            else if (kind === WASH) { const g = soil(x, y, z), d = SOIL[g]; axes(x, y, z); if (random() < dt * 9 * room) clouds.dye(throwOut(K.dust, 0, x, y, z, alt + .02, roll(0, 6.28), .1, roll(.4, .9), .03, alt, .16, .8), d[0] * 1.35, d[1] * 1.35, d[2] * 1.35); }
        }
    }
    // Towns that are fought over: smoke here and there between the houses, now and then a flash.
    function towns(dt) {
        const list = state?.cities; if (!list) return; for (let i = 0; i < list.length; i++) {
            const c = list[i], held = c.hp ?? CITY.hold, under = (c.by !== null && c.by !== undefined && c.by >= 0 && held < CITY.hold - 1) || (state.t - (c.hurtAt ?? -9999) < 8 * TICK && held < CITY.hold); if (!under || !close(c.x, c.y, c.z)) continue;
            axes(c.x, c.y, c.z); const bad = .35 + .65 * (1 - held / CITY.hold), n = 2 + floor(bad * 4); for (let j = 0; j < n; j++) { if (random() > dt * 60) continue; const a = c.i * 1.7 + j * 2.4, r = .16 + .5 * ((c.i * .37 + j * .29) % 1), x = c.x + (ex * cos(a) + nx * sin(a)) * r / R, y = c.y + (ey * cos(a) + ny * sin(a)) * r / R, z = c.z + (ez * cos(a) + nz * sin(a)) * r / R, h = max(ground(x, y, z), 0); burn(x, y, z, h + .05, .42 + .4 * bad, dt, 0, 0, 0); axes(c.x, c.y, c.z); }
            if (random() < dt * 2.2) { const a = roll(0, 6.28), r = roll(.1, .8) / R, x = c.x + (ex * cos(a) + nx * sin(a)) * r, y = c.y + (ey * cos(a) + ny * sin(a)) * r, z = c.z + (ez * cos(a) + nz * sin(a)) * r; boom(0, x, y, z, max(ground(x, y, z), 0), roll(.05, .10), { scorch: false }); }
        }
    }

    // ---- What was just reported
    const GUN = { infantry: { n: 3, gap: .07, size: .004, flash: .03, by: 9 }, special: { n: 4, gap: .05, size: .004, flash: .028, by: 5 }, mech: { n: 4, gap: .085, size: .006, flash: .06, by: 4 }, tank: { n: 1, gap: 0, size: .009, flash: .15, by: 4, big: .10 }, bunker: { n: 4, gap: .08, size: .006, flash: .06, by: 3 }, corvette: { n: 2, gap: .16, size: .009, flash: .12, by: 2, big: .08 }, carrier: { n: 6, gap: .05, size: .006, flash: .06, by: 2 }, heli: { n: 5, gap: .05, size: .006, flash: .05, by: 3 } };
    function shot(e) {
        const how = e.how; if (!close(e.x, e.y, e.z, how === 'gun' ? 0 : 6) && !close(e.tx, e.ty, e.tz, 0)) return;
        if (how !== 'gun') { const n = how === 'sam' && e.line !== 'battery' ? 1 : how === 'torpedo' ? 1 : SALVO[e.line] || 1, m = quality > 0 ? n : Math.ceil(n / 2), scatter = how === 'shell' ? .42 : e.line === 'rockets' ? .7 : e.line === 'bomber' ? .55 : 0; for (let i = 0; i < m; i++) if (army.muzzle(e.by, i, a1)) send(e, i, m, a1, scatter); return; }
        const g = GUN[e.line] || GUN.mech, shooters = max(1, min(army.strong(e.by) || 1, g.by)), px = pix(e.x, e.y, e.z), fine = px > 26;
        for (let i = 0; i < shooters; i++) {
            const a = army.muzzle(e.by, i, a1); if (!a) return; const wait = random() * (g.big ? .28 : .4);
            for (let j = 0; j < (fine ? g.n : 1); j++) {
                if (!fine && !g.big && i % 3) continue; const t = army.body(e.target, floor(random() * 9), b1); if (!t) { b1.x = e.tx; b1.y = e.ty; b1.z = e.tz; b1.alt = max(ground(e.tx, e.ty, e.tz), 0) + .05; } const off = .05 / R; b1.x += roll(-off, off); b1.y += roll(-off, off); b1.z += roll(-off, off);
                const at = wait + j * g.gap + (g.big ? 0 : random() * .03); flash(at, a, g.flash, g.big ? 1.4 : fine && random() < .15 ? .5 : 0); const fl = tracer(at, a, b1, g.big ? 22 : 15, g.size, 5.2, 2.9, 1.1);
                if (g.big) boom(at + fl, b1.x, b1.y, b1.z, b1.alt, g.big * roll(.75, 1.15), { scorch: random() < .4, wet: ground(b1.x, b1.y, b1.z) <= 0 && b1.alt < .03 }); else if (fine && random() < .6) strike(at + fl, b1.x, b1.y, b1.z, b1.alt, .06, UNITS[army.thing(e.target)?.line]?.class !== 'soft');
            }
            if (g.big && fine) kick(a, .13);
        }
    }
    const SEE = {
        shot, nuke, launch(e) { if (army.muzzle(e.by, 0, a1)) send({ ...e, how: MISSILES[e.how] ? e.how : e.line }, 0, 1, a1, 0); },
        stopped(e) { for (const f of flyers) if (f.on && f.shot === e.shot) { f.stop = true; f.on = false; if (f.began) hit(f); } },
        die(e) {
            if (e.what !== 'building' || e.why === 'sold' || !close(e.x, e.y, e.z, 2)) return; const h = max(ground(e.x, e.y, e.z), 0), fuel = { refinery: 3, well: 2, gasfield: 2, depot: 1.5, silo: 2, gasplant: 1.5, nuclear: 1 }[e.type] || .4, size = .45 + fuel * .12; axes(e.x, e.y, e.z);
            for (let i = 0; i < 4; i++) { const a = roll(0, 6.28), r = i ? roll(.15, .45) / R : 0; axes(e.x, e.y, e.z); boom(i * roll(.12, .3), e.x + (ex * cos(a) + nx * sin(a)) * r, e.y + (ey * cos(a) + ny * sin(a)) * r, e.z + (ez * cos(a) + nz * sin(a)) * r, h + .05, size * (i ? roll(.45, .7) : 1), { fuel: i ? fuel * .3 : fuel, dark: 1.6, scorch: !i }); }
            const d = SOIL[soil(e.x, e.y, e.z)]; axes(e.x, e.y, e.z); for (let i = some(22 * clamp(clouds.room * 1.5, .2, 1)); i > 0; i--) clouds.dye(throwOut(K.skirt, roll(.1, 1.2), e.x, e.y, e.z, h + roll(.02, .2), roll(0, 6.28), roll(.05, .45), roll(.1, .6), roll(0, .12), h, roll(.22, .42)), (d[0] + .3) * .8, (d[1] + .3) * .8, (d[2] + .29) * .8);
        }
    };
    // What the army has lost since the last picture.
    function losses() {
        for (const b of army.bursts) {
            if (!close(b.x, b.y, b.z, 2)) continue; const big = clamp(b.size / .34, .5, 3);
            if (b.kind === 3) { const d = SOIL[soil(b.x, b.y, b.z)]; axes(b.x, b.y, b.z); clouds.dye(throwOut(K.dust, 0, b.x, b.y, b.z, b.alt + .02, 0, 0, 0, .08, b.alt, .08), d[0] * 1.35, d[1] * 1.35, d[2] * 1.35); }
            else if (b.kind === 0) { boom(0, b.x, b.y, b.z, b.alt + .05, .22 * big, { fuel: .8, dark: 1.6 }); if (random() < .4) boom(roll(.5, 1.3), b.x, b.y, b.z, b.alt + .08, .12 * big, { fuel: .5, scorch: false }); }
            else if (b.kind === 1) boom(0, b.x, b.y, b.z, b.alt, .17 * sqrt(big), { air: true, fuel: .6 });
            else if (b.kind === 2) { boom(0, b.x, b.y, b.z, .12, .30 * sqrt(big), { fuel: 1.4, dark: 1.8, scorch: false, air: true }); boom(roll(.5, 1), b.x + b.dx * .02, b.y, b.z, .10, .22 * sqrt(big), { air: true, fuel: 1 }); axes(b.x, b.y, b.z); splash(.1, b.x, b.y, b.z, .3 * sqrt(big), .7); }
            else boom(0, b.x, b.y, b.z, b.alt + .03, .24 * sqrt(big), { wet: b.wet, fuel: 1, dark: 1.6 });
        }
        army.bursts.length = 0;
    }

    const fx = {
        group, flash: 0, clouds, sparks, bands, stains, get time() { return now; },
        // After each step of the rules, before army.see: those who fell still stand where they were.
        see(next) {
            if (next !== state && next.units !== undefined && state && next.seed !== state.seed) fx.clear(); state = next; shots.clear(); for (const s of next.shots) shots.set(s.id, s);
            for (const f of flyers) if (f.on) { const s = shots.get(f.shot); if (s) aimAt(f, s.tx, s.ty, s.tz, f.how === 'sam' ? s.target ? s.ta : f.ta || 1 : 0); }
            if (!look || next.t === stepAt) return; stepAt = next.t; for (const e of next.events) { const f = SEE[e.kind]; if (f) f(e); }
        },
        update(view) {
            look = view; if (view.state) state = view.state; const dt = clamp(view.dt || 0, 0, .1); now += dt; clock.value = now;
            losses(); fly(dt, view.k ?? 1); if (dt > 0) { sources(dt); towns(dt); mourn(dt); } bands.settle();
            sparks.look(view); bands.look(view); clouds.update(now, view); sparks.update(now); bands.update(now); stains.update(now);
        },
        // For trying things out, and for whoever wants a bang of their own.
        boom(place, size = .3, how = {}) { boom(0, place[0], place[1], place[2], how.alt ?? max(ground(...place), 0), size, how); }, nuke(place) { nuke({ x: place[0], y: place[1], z: place[2] }); },
        clear() { clouds.clear(); sparks.clear(); bands.clear(); stains.clear(); for (const f of flyers) f.on = false; wounds.length = 0; shots.clear(); lit.clear(); fx.flash = 0; },
        dispose() { for (const o of [clouds, sparks, bands, stains]) o.dispose(); for (const b of bodies.values()) b?.g.dispose(); }
    };
    return fx;
}
