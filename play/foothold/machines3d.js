// The big units: riders, cars, guns, tanks, walkers and aircraft. Each is a few grids of cubes joined like a toy, and `move` says how the joints stand.
import { Grid, C } from './voxel.js';
import { UNITS, at as pick } from './data.js';
import { clamp, smooth } from './util.js';

const PER = 24, TAU = Math.PI * 2, HALF = 40, { sin, cos, abs, max, min, floor, sqrt, PI } = Math;

// ——— Drawing ———

// Paper to draw one part on. 0, 0, 0 is wherever `origin` was put, so cubes may lie on every side of it; `shape` trims the paper to what was drawn.
class Sheet extends Grid {
    constructor() { super(2 * HALF, 2 * HALF, 2 * HALF); this.wipe(); }
    wipe() { this.data.fill(0); this.lo = [1e9, 1e9, 1e9]; this.hi = [-1e9, -1e9, -1e9]; return this.origin(HALF, HALF, HALF); }
    origin(x, y, z) { this.ox = x; this.oy = y; this.oz = z; return this; }
    has(x, y, z) { return super.has(x + this.ox, y + this.oy, z + this.oz); }
    get(x, y, z) { return this.has(x, y, z) ? this.data[x + this.ox + this.w * (z + this.oz + this.d * (y + this.oy))] : 0; }
    set(x, y, z, c) {
        x = floor(x); y = floor(y); z = floor(z);
        if (!this.has(x, y, z)) return this;
        [x + this.ox, y + this.oy, z + this.oz].forEach((v, i) => { this.lo[i] = min(this.lo[i], v); this.hi[i] = max(this.hi[i], v); });
        this.data[x + this.ox + this.w * (z + this.oz + this.d * (y + this.oy))] = typeof c === 'string' ? C[c] : c;
        return this;
    }
    // Copy the left half (+x) over to the right, for whatever is the same on both sides.
    mirror() {
        const [, y0, z0] = this.lo, [x1, y1, z1] = this.hi, { ox, oy, oz } = this;
        for (let y = y0 - oy; y <= y1 - oy; y++) for (let z = z0 - oz; z <= z1 - oz; z++) for (let x = 0; x <= x1 - ox; x++) { const c = this.get(x, y, z); if (c) this.set(-1 - x, y, z, c); }
        return this;
    }
    // A bar along z with its long edges cut: `half` is half its width, `top` and `low` how many steps the upper and lower edges lose.
    bar(z0, z1, y0, y1, half, paint, top = 1, low = top) {
        return this.fill(-half, y0, z0, half - 1, y1, z1, paint, (x, y) => { const side = half - 1 - (x < 0 ? -1 - x : x); return side + y1 - y >= top && side + y - y0 >= low; });
    }
}
const sheet = new Sheet();
// What `paint` draws, cut to size. With `joint` it draws in the model's own space, where that joint sits; without, round the joint itself.
const shape = (paint, joint = [0, 0, 0]) => {
    paint(sheet.wipe().origin(HALF - joint[0], HALF - joint[1], HALF - joint[2]));
    const { lo, hi } = sheet, grid = new Grid(hi[0] - lo[0] + 1, hi[1] - lo[1] + 1, hi[2] - lo[2] + 1);
    sheet.origin(0, 0, 0);
    return { grid: grid.fill(0, 0, 0, grid.w - 1, grid.h - 1, grid.d - 1, (x, y, z) => sheet.get(x + lo[0], y + lo[1], z + lo[2])), pivot: lo.map(v => HALF - v) };
};
// The same thing for the other side.
const flip = ({ grid, pivot }) => ({ grid: new Grid(grid.w, grid.h, grid.d).fill(0, 0, 0, grid.w - 1, grid.h - 1, grid.d - 1, (x, y, z) => grid.get(grid.w - 1 - x, y, z)), pivot: [grid.w - pivot[0], pivot[1], pivot[2]] });
const part = (name, on, at, drawn) => ({ name, on, at, ...(typeof drawn === 'function' ? shape(drawn) : drawn) });      // drawn round its joint
const whole = (name, on, at, paint) => ({ name, on, at, ...shape(paint, at) });                                         // drawn in the model's space

// ——— Moving ———

// Where every part of the model at hand stands: three directions and a place, twelve numbers a part, in cubes. One model moves at a time, so they share it.
const F = new Float64Array(12 * 32);
let parts, parents, out;
// Stand part k on its parent, turned about its joint (x nods it down, y turns it to its left, z lifts its left side) and moved by dx, dy, dz cubes. Parents go first.
const set = (k, x = 0, y = 0, z = 0, dx = 0, dy = 0, dz = 0, big = 1) => {
    const { at, pivot } = parts[k], up = parents[k], f = k * 12, o = k * 16, sx = sin(x), cx = cos(x), sy = sin(y), cy = cos(y), sz = sin(z), cz = cos(z);
    F[f] = cy * cz + sy * sx * sz; F[f + 1] = cx * sz; F[f + 2] = cy * sx * sz - sy * cz;
    F[f + 3] = sy * sx * cz - cy * sz; F[f + 4] = cx * cz; F[f + 5] = sy * sz + cy * sx * cz;
    F[f + 6] = sy * cx; F[f + 7] = -sx; F[f + 8] = cy * cx;
    F[f + 9] = at[0] + dx; F[f + 10] = at[1] + dy; F[f + 11] = at[2] + dz;
    if (up >= 0) {
        const u = up * 12, base = parts[up].at;
        F[f + 9] -= base[0]; F[f + 10] -= base[1]; F[f + 11] -= base[2];
        for (let c = f; c < f + 12; c += 3) {
            const i = F[c], j = F[c + 1], l = F[c + 2], still = c === f + 9 ? 1 : 0;
            for (let r = 0; r < 3; r++) F[c + r] = F[u + r] * i + F[u + 3 + r] * j + F[u + 6 + r] * l + still * F[u + 9 + r];
        }
    }
    for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) out[o + c * 4 + r] = F[f + c * 3 + r] * big / PER;
        out[o + 12 + r] = (F[f + 9 + r] - big * (F[f + r] * pivot[0] + F[f + 3 + r] * pivot[1] + F[f + 6 + r] * pivot[2])) / PER;
    }
    out[o + 3] = out[o + 7] = out[o + 11] = 0; out[o + 15] = 1;
};
const EASE = .16, before = new Float32Array(16 * 32), then = {};
const run = (s, list, up, n, act, to) => { parts = list; parents = up; out = to; act(s, n); };
// `stride` is how many tiles one turn of the walk cycle covers: feet, wheels and tracks are drawn to grip the ground at exactly that pace.
const model = (list, more, act) => {
    const up = list.map(p => list.findIndex(q => q.name === p.on)), n = Object.fromEntries(list.map((p, i) => [p.name, i]));
    return {
        per: PER, parts: list, ...more,
        move(s, to = new Float32Array(16 * list.length)) {
            run(s, list, up, n, act, to);
            // Ease out of whatever it was doing before.
            if (s.was && s.was !== s.anim && s.t < EASE && !s.dead) {
                Object.assign(then, s); then.anim = s.was; then.t = s.t + 1;
                run(then, list, up, n, act, before);
                const k = smooth(s.t / EASE);
                for (let i = 0; i < list.length * 16; i++) to[i] = before[i] + (to[i] - before[i]) * k;
            }
            return to;
        }
    };
};
const going = s => s.anim === 'walk' || !!s.moving, clock = s => (s.now ?? s.t ?? 0) + (s.seed || 0) * 41;
// Seconds since the blow that is being struck landed, or the shot left: that is a tenth of a second after the attack begins.
const since = s => s.anim === 'attack' ? (s.t || 0) - .1 : 99;
const reload = (line, age) => pick(UNITS[line].cool, age);
// How far a hand-to-hand blow is along: 1 struck home, 0 at rest, -1 drawn right back in good time for the next.
const swing = (s, wait) => {
    const k = since(s), back = max(.45, wait - .7);
    return k > 90 ? 0 : k < 0 ? 1.25 * (1 + k * 10) ** 2 - .25 : k < .06 ? 1 : k < .45 ? 1 - smooth((k - .06) / .39) : k < back ? 0 : k < wait - .25 ? -smooth((k - back) / (wait - .25 - back)) : k < wait - .1 ? -1 + .75 * ((k - wait + .25) / .15) ** 2 : -.25 * (1 - smooth((k - wait + .1) / .3));
};
// Which way a turret looks: where it is told, and slowly about while there is nothing to do.
const aiming = (s, about) => (s.turn || 0) + (s.anim === 'idle' && !s.dead && !s.eyes ? about : 0);
// How far a gun is thrown back, 1 at the most: at once when it fires, then home again within `home` seconds.
const recoil = (k, home) => k <= 0 || k >= home ? 0 : k < .04 ? k / .04 : (1 - (k - .04) / (home - .04)) ** 2;
// The fallen lie still for a moment and then the ground takes them.
const sunk = (s, high) => high * smooth(((s.dead || 0) - .64) / .36), fallen = (s, pace = 1.9) => smooth((s.dead || 0) * pace);

// Bend a leg of two bones, `a` and `b` long, so that its foot comes to z, y as seen from the hip. `way` 1 bends the joint backwards, -1 forwards.
// The answers are angles from straight down, positive to the back.
let hip = 0, knee = 0;
const bend = (z, y, a, b, way) => {
    const d = clamp(sqrt(z * z + y * y), abs(a - b) + .01, a + b - .01), lean = Math.atan2(-z, -y);
    hip = lean + way * Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
    knee = Math.atan2(sin(lean) * d - sin(hip) * a, cos(lean) * d - cos(hip) * a);
};
// Put the foot of the leg k (and k + 1, below the knee) at z, y on the ground, whatever its parent does. `nod` is how far that parent is nodding.
const step = (k, bone, z, y, nod) => {
    const u = parents[k] * 12, at = parts[k].at, base = parts[parents[k]].at, i = at[0] - base[0], j = at[1] - base[1], l = at[2] - base[2];
    bend(z - F[u + 11] - F[u + 2] * i - F[u + 5] * j - F[u + 8] * l, y - F[u + 10] - F[u + 1] * i - F[u + 4] * j - F[u + 7] * l, bone.a, bone.b, bone.way);
    const first = hip - bone.hip - nod;
    set(k, first); set(k + 1, knee - bone.knee - nod - first);
};
// The bones of a leg as drawn, from where its joints are: [y, z] of hip, knee and sole.
const bones = ([hy, hz], [ky, kz], [fy, fz], way) => ({ a: Math.hypot(hy - ky, hz - kz), b: Math.hypot(ky - fy, kz - fz), hip: Math.atan2(hz - kz, hy - ky), knee: Math.atan2(kz - fz, ky - fy), foot: fz, way });

// ——— Horses ———

const GROUNDED = .3, FEET = [['foreL', .42], ['foreR', .55], ['thighL', 0], ['thighR', .13]];     // the share of a stride each hoof is down, and when it lands
// `lift` makes the legs longer, `dress` paints the harness on the body. coat: main colour, legs below the knee, mane, socks, blaze, nose.
const horse = ({ lift = 0, coat, bridle }, dress) => {
    const [main, low, mane, sock, blaze, nose] = coat, y = lift, body = [0, 14 + y, 0];
    const fore = shape(g => { g.box(-1, 1, -1, 0, 2, 1, main).box(-1, -1, -2, 0, 0, 2, main).box(-1, -3, -2, 0, -2, 1, main).box(-1, -6 - y, -1, 0, -4, 1, main); });
    const shin = shape(g => { g.box(-1, -1, -1, 0, 0, 1, low).box(-1, -3, -1, 0, -2, 0, low).box(-1, -4, -1, 0, -4, 0, sock).box(-1, -6, -1, 0, -5, 1, 'dark'); });
    const thigh = shape(g => { g.box(-1, 1, -2, 0, 1, 2, main).box(-1, -1, -3, 0, 0, 3, main).box(-1, -3, -4, 0, -2, 2, main).box(-1, -5, -4, 0, -4, 0, main).box(-1, -8 - y, -4, 0, -6, -2, main); });
    const hock = shape(g => { g.box(-1, -1, -1, 0, 0, 1, low).box(-1, -4, -1, 0, -2, 0, low).box(-1, -5, -1, 0, -5, 0, sock).box(-1, -7, -1, 0, -6, 1, 'dark'); });
    const list = [
        whole('body', '', body, g => {
            for (const [z0, z1, y0, y1, half] of [[8, 8, 12, 15, 2], [6, 7, 10, 17, 3], [-5, 5, 9, 17, 4], [-9, -6, 11, 17, 4], [-11, -10, 12, 16, 3]]) g.bar(z0, z1, y0 + y, y1 + y, half, main);
            dress(g, y);
        }),
        part('neck', 'body', [0, 16 + y, 6], g => {
            [[-3, 3], [-3, 3], [-3, 4], [-3, 4], [-2, 5], [-2, 5], [-1, 5], [-1, 5], [0, 6], [0, 6], [1, 7], [1, 7], [2, 8], [2, 8], [3, 7]].forEach(([a, b], i) => {
                const h = i - 4, half = h < 3 ? 3 : 2;
                g.bar(a, b, h, h, half, main, 0);
                if (h >= 0) g.box(-1, h, a - 1, 0, h, a + (h > 8 ? 1 : 0), mane);
            });
            g.bar(5, 9, 4, 5, 2, main, 0).bar(7, 10, 6, 8, 2, main, 0).bar(9, 12, 4, 6, 2, main, 0).bar(8, 9, 9, 9, 2, main, 1).bar(11, 11, 7, 7, 2, main, 1).bar(11, 13, 3, 5, 2, nose, 1);
            g.box(-1, 11, 3, 0, 11, 6, mane).box(-1, 10, 7, 0, 10, 8, mane);
            g.box(1, 11, 5, 1, 12, 5, main).box(-2, 11, 5, -2, 12, 5, main);
            for (const [h, z] of [[9, 9], [8, 10], [7, 11], [6, 12]]) g.box(-1, h, z, 0, h, z, blaze);
            for (const x of [1, -2]) g.set(x, 8, 8, 'night').box(x, 4, 10, x, 6, 10, bridle).box(x, 6, 7, x, 6, 9, bridle).set(x, 5, 13, 'night');
        }),
        part('tail', 'body', [0, 16 + y, -11], g => { g.box(-1, -2, -1, 0, 0, 0, mane).box(-1, -9, -2, 0, -3, 0, mane).box(-1, -12, -2, 0, -10, -1, mane); }),
        ...[['L', 4], ['R', -4]].flatMap(([side, x]) => [part('fore' + side, 'body', [x, 12 + y, 5], fore), part('shin' + side, 'fore' + side, [x, 6, 5], shin), part('thigh' + side, 'body', [x, 15 + y, -7], thigh), part('hock' + side, 'thigh' + side, [x, 7, -10], hock)])
    ];
    return { list, seat: 19 + y, fore: bones([12 + y, 5], [6, 5], [0, 5], -1), hind: bones([15 + y, -7], [7, -10], [0, -9.5], 1) };
};
// Everything of the horse for one moment. `hit` is the swing of its rider's blow. Answers how much the rider is thrown up and down.
const gallop = (s, n, { fore, hind }, stride, hit) => {
    const go = going(s), p = s.phase || 0, now = clock(s), dead = s.dead || 0, fall = fallen(s), rear = max(0, -hit), jab = max(0, hit);
    const nod = (go ? -.09 * cos(TAU * (p - .17)) : 0) - .2 * rear + .05 * jab, breath = sin(now * 1.7), high = parts[n.body].at[1];
    set(n.body, nod, 0, fall * (PI / 2 - .06) - (s.bank || 0) * .5, 0, (go ? cos(TAU * (p - .92)) - .9 : 0) + 1.5 * rear - (high - 4.5) * fall - sunk(s, 13), 2.5 * jab - 1.5 * rear);
    const look = go || hit ? 0 : max(0, sin(now * .37) * 3 - 2);                                 // every now and then it drops its head
    set(n.neck, (go ? .16 - nod * 1.6 : .03 * breath + .4 * look) + .3 * jab - .15 * rear, go ? 0 : .22 * sin(now * .53) * (1 - look), 0);
    set(n.tail, go ? .95 + .16 * sin(TAU * (p * 2 + .2)) : .12 + .5 * rear, 0, (go ? .1 : .22) * sin(now * 2.3) + .3 * fall);
    for (let i = 0; i < 4; i++) {
        const k = n[FEET[i][0]], b = i < 2 ? fore : hind, q = (p + FEET[i][1]) % 1, reach = stride * PER * GROUNDED, air = (q - GROUNDED) / (1 - GROUNDED);
        if (dead) { set(k, (i & 1 ? .5 : -.35) * fall); set(k + 1, (i < 2 ? .5 : -.3) * fall); continue; }
        const z = !go ? 0 : air < 0 ? reach * (.5 - q / GROUNDED) : reach * (smooth(air) - .5), y = !go || air < 0 ? 0 : (i < 2 ? 5.5 : 4) * sin(PI * air);
        if (i < 2) step(k, b, b.foot + z + 4 * rear + 2 * jab, y + (i ? 9 : 6) * rear, nod); else step(k, b, b.foot + z, y, nod);
    }
    return go ? .7 * cos(TAU * (p - .8)) : .15 * breath;
};

// ——— Riders ———

// People are drawn to the measure of units3d.js: eight cubes across the shoulders, a head of six. `y` is the chin.
const face = (g, y, skin) => g.box(-3, y, -2, 2, y + 5, 3, skin).box(-1, y + 1, 4, 0, y + 1, 4, skin).set(-2, y + 2, 3, 'night').set(1, y + 2, 3, 'night');

const horseman = () => {
    const h = horse({ lift: 1, coat: ['horse1', 'hair2', 'hair1', 'bone', 'bone', 'horse2'], bridle: 'leather' }, (g, y) => {
        g.bar(-3, 1, 12 + y, 18 + y, 5, 'team', 1, 0).bar(-3, 1, 12 + y, 12 + y, 5, 'bone', 0);
        g.bar(-10, -4, 16 + y, 18 + y, 5, 'team', 1, 0).bar(-10, -10, 16 + y, 18 + y, 5, 'bone', 1, 0);
        g.bar(6, 7, 13 + y, 14 + y, 4, 'leather', 0);
    }), y = h.seat;
    const list = [...h.list,
        part('rider', 'body', [0, y, -1], g => {
            g.box(3, 0, -2, 6, 0, 2, 'cloth').box(5, -5, -1, 6, -1, 2, 'cloth').box(5, -9, -1, 6, -6, 1, 'bone').box(5, -11, -1, 6, -10, 2, 'leather');
            g.box(0, 0, -2, 3, 1, 2, 'leather').box(0, 2, -2, 3, 8, 2, 'iron').box(0, 4, 2, 3, 4, 2, 'steel').box(0, 6, 2, 3, 6, 2, 'steel').box(4, 6, -2, 5, 8, 1, 'steel').box(4, 3, -1, 5, 5, 1, 'cloth').mirror();
            face(g, 9, 'skin1');
            for (const x of [3, -4]) g.box(x, 9, -3, x, 14, 1, 'steel').box(x, 12, 2, x, 14, 3, 'steel');
            g.box(-4, 13, -3, 3, 13, 3, 'brass').box(-4, 14, -3, 3, 14, 3, 'steel').box(-3, 9, -3, 2, 12, -3, 'steel').box(-3, 15, -2, 2, 15, 2, 'steel').box(-1, 12, 4, 0, 13, 4, 'brass');
            g.box(-1, 15, -4, 0, 18, 2, 'team').box(-1, 10, -5, 0, 17, -4, 'team').box(-1, 18, 1, 0, 18, 2, 'empty');
        }),
        part('cloak', 'rider', [0, y + 8, -3], g => { g.box(-4, -4, 0, 3, 0, 0, 'team').box(-5, -11, 0, 4, -5, 0, 'team').box(-5, -12, 0, 4, -12, 0, 'teamDark'); }),
        part('arm', 'rider', [-5, y + 7, 0], g => { g.box(-2, -4, -1, 0, 1, 1, 'cloth').box(-2, -1, -1, 0, 1, 1, 'steel').box(-2, -5, 0, 0, -4, 3, 'leather').box(-2, -5, 4, 0, -4, 5, 'skin1'); }),
        part('spear', 'arm', [-6, y + 3, 4], g => { g.box(-1, -1, -13, -1, -1, 13, 'plank').box(-1, -2, 14, -1, 0, 15, 'steel').box(-1, -1, 16, -1, -1, 18, 'steel').box(-1, -4, 9, -1, -2, 12, 'team'); }),
        part('shield', 'rider', [6, y + 4, 1], g => { g.rod('x', 0, 0, 0, 0, 5.6, 'brass').rod('x', 0, 0, 0, 0, 4.6, 'team').box(0, -4, -1, 0, 3, 0, 'bone').box(0, -1, -4, 0, 0, 3, 'bone').box(1, -1, -1, 1, 0, 0, 'brass'); })
    ];
    const stride = 1.75, wait = reload('fast', 1);
    return model(list, { muzzle: [-.27, (y + 3) / PER, .9], height: (y + 18) / PER, stride, grip: { parts: ['neck', 'arm', 'spear', 'shield'], offset: [0, (y + 12) / PER, .1] } }, (s, n) => {
        const go = going(s), fight = s.anim === 'attack', hit = swing(s, wait), now = clock(s), fall = fallen(s), up = gallop(s, n, h, stride, hit);
        set(n.rider, (go ? .14 : .02 * sin(now * 1.7)) + .2 * hit + .3 * fall, clamp(s.turn || 0, -.8, .8) + .2 * hit, 0, -4 * fall, up + 3 * fall, 0);
        set(n.cloak, (go ? .75 + .14 * sin(now * 11) : .1 + .05 * sin(now * 1.9)) + .3 * max(0, hit), 0, .06 * sin(now * 7));
        set(n.arm, (fight ? -.25 : go ? -.1 : -.15) - .25 * hit - .3 * fall, 0, 0, 0, 0, 2.5 * hit);
        set(n.spear, fight ? .3 - .1 * hit : go || s.eyes ? -.35 + .05 * sin(TAU * (s.phase || 0)) : -1.25, 0, 0, 0, 0, fight ? 1 + 5 * hit : 0);
        set(n.shield, 0, fight ? .05 : -.25, .4);
    });
};

const dragoon = () => {
    const h = horse({ lift: 2, coat: ['ash', 'ash', 'ink', 'ink', 'ash', 'slate'], bridle: 'coal' }, (g, y) => {
        g.bar(-3, 1, 12 + y, 18 + y, 5, 'team', 1, 0).bar(-3, 1, 12 + y, 12 + y, 5, 'brass', 0);
        g.bar(-10, -4, 15 + y, 18 + y, 5, 'team', 1, 0).bar(-10, -4, 15 + y, 15 + y, 5, 'brass', 0).bar(-10, -10, 15 + y, 18 + y, 5, 'brass', 1, 0);
        g.bar(-8, -6, 19 + y, 20 + y, 4, 'cloth', 0).bar(-8, -6, 19 + y, 20 + y, 1, 'leather', 0);
        for (const x of [4, -6]) g.box(x, 15 + y, 2, x + 1, 18 + y, 3, 'leather').box(x, 18 + y, 2, x + 1, 18 + y, 3, 'brass');
    }), y = h.seat;
    const list = [...h.list,
        part('rider', 'body', [0, y, -1], g => {
            g.box(3, 0, -2, 6, 0, 2, 'bone').box(5, -3, -1, 6, -1, 2, 'bone').box(5, -9, -1, 6, -4, 1, 'coal').box(5, -11, -1, 6, -10, 2, 'coal');
            g.box(0, 0, -4, 4, 1, -2, 'team').box(0, 0, -1, 3, 0, 2, 'team').box(0, 1, -2, 3, 1, 2, 'ink').box(0, 2, -2, 3, 8, 2, 'team').box(4, 3, -1, 5, 8, 1, 'team').box(4, 8, -1, 6, 8, 1, 'brass').mirror();
            for (let i = 0; i < 4; i++) g.box(2 - i * 2, 7 - i, 2, 3 - i * 2, 8 - i, 2, 'ink');
            face(g, 9, 'skin2');
            g.box(-3, 9, 3, 2, 9, 3, 'ink');
            for (const x of [3, -4]) g.box(x, 9, -3, x, 14, 1, 'brass').box(x, 12, 2, x, 14, 3, 'brass');
            g.box(-4, 13, -3, 3, 14, 3, 'brass').box(-3, 9, -3, 2, 12, -3, 'brass').box(-3, 15, -2, 2, 15, 2, 'brass').box(-3, 13, 4, 2, 13, 5, 'brass').box(-1, 16, -3, 0, 17, 2, 'brass');
            g.box(3, 3, 0, 5, 3, 5, 'team').box(3, 3, 6, 4, 3, 7, 'ink').box(2, 1, -4, 3, 6, -3, 'wood1').box(2, 7, -4, 2, 14, -4, 'iron');
        }),
        part('plume', 'rider', [0, y + 18, -3], g => { g.box(-1, 0, -2, 0, 1, 4, 'team').box(-1, -7, -3, 0, 0, -1, 'team').box(-1, -9, -3, 0, -8, -2, 'teamDark'); }),
        part('arm', 'rider', [-5, y + 7, 0], g => { g.box(-2, -4, -1, 0, 1, 1, 'team').box(-2, -5, 0, 0, -4, 2, 'team').box(-2, -5, 3, 0, -4, 3, 'brass').box(-2, -5, 4, 0, -4, 5, 'ink'); }),
        part('sabre', 'arm', [-6, y + 3, 5], g => { g.box(-1, -2, -1, 0, -2, 2, 'brass').box(-1, 1, -1, 0, 1, 1, 'brass').box(-1, 2, 0, -1, 7, 1, 'steel').box(-1, 8, -1, -1, 12, 0, 'steel').box(-1, 13, -2, -1, 15, -1, 'ink'); })
    ];
    const stride = 1.9, wait = reload('fast', 2);
    return model(list, { muzzle: [-.27, (y + 6) / PER, .7], height: (y + 20) / PER, stride, grip: { parts: ['neck', 'arm', 'sabre'], offset: [0, (y + 12) / PER, .1] } }, (s, n) => {
        const go = going(s), fight = s.anim === 'attack', hit = swing(s, wait), now = clock(s), fall = fallen(s), up = gallop(s, n, h, stride, hit);
        set(n.rider, (go ? .2 : .02 * sin(now * 1.7)) + .16 * hit + .3 * fall, clamp(s.turn || 0, -.8, .8) + .3 * hit, 0, -4 * fall, up + 3 * fall, 0);
        set(n.plume, (go ? .7 + .16 * sin(now * 12) : .08 + .05 * sin(now * 1.9)) + .5 * max(0, hit), 0, .08 * sin(now * 6));
        // It rides with the sabre at the shoulder, points it ahead to charge, and cuts from high behind to low in front.
        set(n.arm, fight ? -1 + hit : go || s.eyes ? -.9 : -.1 + .03 * sin(now * 1.7), .35 * hit, fight ? -.3 * (1 - hit) : 0);
        set(n.sabre, fight ? .75 + 1.1 * hit : go || s.eyes ? 1.5 + .06 * sin(TAU * (s.phase || 0)) : -.25);
    });
};

// ——— Wheels and engines ———

// Studs along a line, one every `gap` cubes: rivets, bolts, buttons.
const studs = (g, paint, gap, [x0, y0, z0], [x1, y1, z1]) => { const n = max(abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)) / gap; for (let i = 0; i <= n; i++) g.set(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, z0 + (z1 - z0) * i / n, paint); };
// The shiver of a running engine, stronger on the move.
const rattle = (now, go) => (go ? .3 : .12) * sin(now * 41) * sin(now * 7.3);

const car = () => {
    const wheel = shape(g => {
        g.rod('x', -2, 1, 0, 0, 5, 'rubber');
        for (const x of [-2, 1]) g.box(x, -3, -3, x, 2, 2, 'gun').box(x, -3, -1, x, 2, 0, 'plank').box(x, -1, -3, x, 0, 2, 'plank').box(x, -1, -1, x, 0, 0, 'brass');
    });
    const list = [
        whole('body', '', [0, 6, 0], g => {
            g.bar(-17, 15, 5, 6, 5, 'gun', 0);
            // Bonnet, with the cooler behind shutters, and a team stripe down the middle.
            g.bar(6, 15, 7, 13, 4, 'plaster', 1, 0).bar(6, 15, 13, 13, 2, 'team', 0);
            for (let h = 7; h < 12; h++) g.box(0, h, 16, 3, h, 16, h & 1 ? 'dark' : 'iron');
            g.box(0, 12, 16, 3, 12, 16, 'iron').box(0, 14, 15, 0, 15, 15, 'brass');
            for (const z of [7, 9, 11, 13]) g.box(3, 9, z, 3, 11, z, 'iron');
            // Cabin with a sloping front and a slit to look through.
            g.bar(-8, 5, 7, 12, 6, 'plaster', 0).bar(-8, 4, 13, 14, 6, 'plaster', 1, 0).bar(-8, 3, 15, 15, 5, 'plaster', 0);
            g.box(1, 13, 5, 3, 13, 5, 'lamp').box(0, 14, 5, 4, 14, 5, 'iron').box(6, 8, -4, 6, 12, 1, 'bone').box(6, 11, 0, 6, 11, 0, 'brass').box(6, 12, -3, 6, 12, -1, 'coal');
            studs(g, 'plaster', 3, [6, 13, -8], [6, 13, 4]);
            // Mudguards, running boards, lamps.
            g.box(6, 11, 6, 9, 11, 14, 'iron').box(6, 10, 15, 9, 10, 16, 'iron').box(6, 9, 5, 9, 10, 5, 'iron').box(6, 11, -15, 9, 11, -6, 'iron').box(6, 9, -17, 9, 10, -16, 'iron');
            g.box(6, 5, -4, 9, 6, 4, 'plank').box(6, 12, 12, 8, 14, 13, 'brass').box(6, 12, 14, 8, 14, 14, 'lamp');
            // The bed behind: a rail, and room for luggage.
            g.bar(-17, -9, 7, 8, 6, 'iron', 0).box(5, 9, -17, 5, 10, -9, 'plaster').box(0, 9, -17, 5, 10, -17, 'plaster').box(3, 7, -17, 4, 8, -17, 'ember');
            g.mirror();
            g.box(-4, 9, -15, 0, 13, -10, 'wood1').box(-4, 11, -15, 0, 11, -10, 'wood2').box(2, 9, -13, 4, 13, -10, 'leaf2').box(2, 14, -12, 3, 14, -11, 'dark').box(1, 9, -16, 4, 11, -14, 'cloth').box(2, 9, -16, 2, 11, -14, 'leather');
            g.box(-8, 7, -4, -7, 8, 3, 'copper').box(8, 12, -14, 8, 23, -14, 'brass').box(7, 7, 0, 9, 9, 3, 'wood1').box(7, 9, 0, 9, 9, 3, 'wood2');
        }),
        ...[['wheelFL', 8, 10], ['wheelFR', -8, 10], ['wheelBL', 8, -11], ['wheelBR', -8, -11]].map(([name, x, z]) => part(name, '', [x, 5, z], wheel)),
        part('turret', 'body', [0, 16, -2], g => {
            g.rod('y', 0, 4, 0, 0, 6.2, 'plaster').rod('y', 1, 2, 0, 0, 6.2, 'team').rod('y', 5, 5, 0, 0, 5.4, 'team').box(-3, 5, -4, 2, 5, 1, 'iron').box(-2, 5, -3, 1, 5, 0, 'coal');
            g.box(-3, 1, 5, 2, 4, 6, 'iron').box(3, 3, 5, 4, 3, 5, 'coal').box(-5, 3, 5, -4, 3, 5, 'coal');
            g.box(-3, 6, -6, 2, 9, -5, 'iron').box(-2, 7, -7, 1, 8, -7, 'steel');
            // Someone keeps a lookout from the hatch.
            g.box(-3, 5, -3, 2, 7, 0, 'cloth').box(-2, 8, -3, 1, 10, 0, 'skin1').box(-2, 10, -3, 1, 12, 0, 'leather').box(-2, 8, -3, 1, 9, -3, 'leather').box(-2, 11, 1, 1, 11, 1, 'glass').set(-2, 9, 0, 'leather').set(1, 9, 0, 'leather').box(-2, 7, 0, 1, 7, 0, 'team');
        }),
        part('gun', 'turret', [0, 19, 4], g => { g.box(-1, -1, 0, 0, 0, 13, 'dark').box(-2, -2, 3, 1, 1, 9, 'gun').box(-1, -1, 12, 0, 0, 13, 'coal'); }),
        part('flag', 'body', [8, 23, -14], g => { g.box(0, -3, -6, 0, 0, -1, 'team').box(0, -3, -8, 0, -2, -7, 'team'); })
    ];
    const stride = TAU * 5 / PER;
    return model(list, { muzzle: [0, 19 / PER, 17 / PER], height: 29 / PER, stride, grip: { parts: ['body', 'gun'], offset: [0, 25 / PER, 0] } }, (s, n) => {
        const go = going(s), now = clock(s), p = s.phase || 0, k = since(s), kick = k < .3 ? recoil(k % .1, .1) : 0, dead = fallen(s, 2.2), bounce = go ? .45 * sin(now * 9.1) + .25 * sin(now * 14.7) : 0;
        set(n.body, (go ? .012 * sin(now * 7.7) : 0) + .1 * dead, 0, (go ? .014 * sin(now * 5.9) : 0) + (s.bank || 0) * .35 + .12 * dead, 0, bounce + rattle(now, go) - 2.5 * dead - sunk(s, 24));
        for (let i = 0; i < 4; i++) { const side = i & 1 ? -1 : 1; set(n.wheelFL + i, p * TAU, i < 2 ? clamp(s.bank || 0, -.5, .5) : 0, side * .35 * dead * (i === 1 ? 2.6 : 1), side * 2 * dead, (go ? .3 * sin(now * 11 + i * 2) : 0) - sunk(s, 24)); }
        set(n.turret, 0, aiming(s, .5 * sin(now * .4)), .2 * dead);
        set(n.gun, .3 * dead, 0, 0, 0, 0, -1.6 * kick);
        set(n.flag, 0, .22 * sin(now * (go ? 13 : 3)), 0);
    });
};

const FINS = [['finL', 1], ['finR', -1]], JETS = [['jetL', 3], ['jetR', -3]];
const lancer = () => {
    const list = [
        whole('body', '', [0, 9, 0], g => {
            // One long shell that swells at the tail, a painted nose, a dark keel afloat on light.
            for (const [z0, z1, y1, half, paint] of [[-15, -8, 13, 5, 'ink'], [-7, 2, 11, 4, 'ink'], [3, 9, 12, 4, 'ink'], [10, 15, 11, 3, 'team'], [16, 19, 10, 2, 'team'], [20, 22, 9, 1, 'ash']]) g.bar(z0, z1, 8, y1, half, paint, half > 2 ? 1 : 0, 0);
            g.bar(-14, -9, 13, 13, 4, 'team', 0).bar(-13, 14, 6, 7, 3, 'dark', 0).bar(-11, 12, 5, 5, 2, 'teamGlow', 0).box(4, 9, -6, 4, 9, 8, 'teamGlow').box(-5, 9, -6, -5, 9, 8, 'teamGlow');
            // Windscreen, dials, bars to steer with; nozzles behind.
            g.bar(7, 8, 13, 13, 3, 'glass', 0).bar(6, 6, 13, 15, 3, 'glass', 0).box(-1, 12, 4, 0, 13, 5, 'screen').box(2, 12, 3, 5, 12, 4, 'dark').box(-6, 12, 3, -3, 12, 4, 'dark');
            for (const [, x] of JETS) g.box(x - 2, 9, -17, x + 1, 12, -16, 'dark');
        }),
        ...FINS.map(([name, side]) => part(name, 'body', [side * 5, 11, -9], g => { for (let i = 0; i < 9; i++) { const x = side > 0 ? i : -1 - i; g.box(x, -1, -5 - (i >> 1), x, 0, 5 - i, i > 7 ? 'teamGlow' : i > 4 ? 'team' : 'ink'); } })),
        ...JETS.map(([name, x]) => part(name, 'body', [x, 10, -17], g => { g.box(-1, 0, -4, 0, 1, -1, 'teamGlow').box(-1, 0, -7, 0, 0, -5, 'teamGlow'); })),
        part('rider', 'body', [0, 12, -2], g => {
            g.box(0, 0, -2, 2, 1, 1, 'dark').box(3, -1, -2, 4, 1, 3, 'slate').box(3, -4, -1, 4, -2, 1, 'slate').box(3, -5, -3, 4, -4, 1, 'ink').box(3, 0, 3, 4, 1, 4, 'ink');
            g.box(0, 2, -2, 2, 3, 1, 'dark').box(0, 4, -2, 2, 8, 2, 'ink').box(0, 6, 3, 0, 7, 3, 'teamGlow').box(0, 3, -4, 2, 7, -3, 'slate').box(1, 4, -5, 1, 6, -5, 'teamGlow');
            g.box(0, 9, -1, 1, 9, 1, 'dark').box(0, 10, -3, 2, 14, 2, 'ink').box(0, 11, 2, 2, 12, 3, 'teamGlow').box(2, 11, 1, 2, 12, 1, 'teamGlow').box(0, 15, -3, 0, 15, 1, 'team');
            g.mirror();
            g.box(3, 6, -2, 5, 8, 1, 'team').box(3, 3, -1, 4, 5, 1, 'slate').box(3, 3, 2, 4, 4, 6, 'ink');
        }),
        part('arm', 'rider', [-4, 19, -2], g => { g.box(-2, -1, -2, 0, 1, 1, 'team').box(-1, -4, -1, 0, -2, 1, 'slate').box(-1, -5, 0, 0, -4, 4, 'ink'); }),
        part('lance', 'arm', [-5, 15, 2], g => { g.box(-1, 0, -9, -1, 0, 13, 'steel').bar(2, 6, -1, 1, 2, 'ink', 1).box(-2, 0, -11, 0, 0, -9, 'dark').box(-1, -1, 13, -1, 1, 15, 'ink').box(-1, 0, 16, -1, 0, 24, 'teamGlow').box(-1, -1, 16, -1, 1, 19, 'teamGlow'); })
    ];
    return model(list, { muzzle: [-.23, 16 / PER, 1], height: 28 / PER, stride: 2, grip: { parts: ['body', 'arm', 'lance'], offset: [0, 25 / PER, 0] } }, (s, n) => {
        const go = going(s), fight = s.anim === 'attack', now = clock(s), kick = recoil(since(s), .45), fall = fallen(s), lean = clamp(s.bank || 0, -.7, .7), float = (.9 * sin(now * 2.1) + .35 * sin(now * 3.7)) * (1 - fall);
        set(n.body, (go ? .09 : 0) + .03 * sin(now * 1.6) - .07 * kick + .16 * fall, 0, -lean * .9 + .035 * sin(now * 1.3) + .5 * fall, 0, float - 3.5 * fall - sunk(s, 14), -1.2 * kick);
        for (const [k, side] of FINS) set(n[k], side * lean * .5, 0, side * ((go ? .22 : .5) + .06 * sin(now * 1.8) - .5 * fall));
        for (const [k, x] of JETS) set(n[k], 0, 0, 0, 0, 0, 0, (go ? 1.25 : .55) * (1 + .12 * sin(now * 37 + x)) * (1 - fall));
        const aim = clamp(s.turn || 0, -1.1, 1.1);
        set(n.rider, (go ? .42 : .2) - .12 * kick + .5 * fall, aim, lean * .3 + .5 * fall);
        // The lance is held up when nothing is near, and levelled whatever the rider's back does when there is.
        set(n.arm, fight ? -.2 : go ? -.3 : -.12, 0, 0, 0, 0, -2 * kick);
        set(n.lance, fight ? 0 : go ? -.28 : -.75 + .03 * sin(now * 1.6), 0, 0, 0, 0, -1.5 * kick);
    });
};

// ——— Siege ———

// The legs of someone who walks: a hip, three cubes wide, with the foot 7 below. Two men abreast share one part, so their steps match.
const leg = (g, x, cloth, shoe) => g.box(x, -7, -1, x + 2, 0, 1, cloth).box(x, -7, -1, x + 2, -6, 2, shoe);
// How far forward a leg swings at q (0-1) of its step, on the ground for the first half; answers in radians, `lift` is how high its foot is held.
let lift = 0;
const pace = (q, sweep, long) => { q %= 1; lift = q < .5 ? 0 : sin((q - .5) * TAU); return -Math.asin(clamp(sweep * (q < .5 ? .5 - q * 2 : smooth(q * 2 - 1) - .5) / long, -1, 1)); };

const ram = () => {
    const wheel = side => shape(g => { const x = side > 0 ? 0 : -2; g.rod('x', -2, 0, 0, 0, 4, 'wood3').box(x, -3, -1, x, 2, 0, 'plank').box(x, -1, -3, x, 0, 2, 'plank').box(x, -1, -1, x, 0, 0, 'iron'); }), left = wheel(1), right = wheel(-1);
    const rope = shape(g => { for (const x of [-4, 3]) g.box(x, -10, -1, x, 0, 0, 'thatch1'); });
    const legsA = shape(g => { leg(g, 4, 'cloth', 'leather'); leg(g, -10, 'cloth', 'leather'); }), legsB = shape(g => { leg(g, 7, 'cloth', 'leather'); leg(g, -7, 'cloth', 'leather'); });
    const roof = y => 12 - floor((y - 15) * .92);                                                // half the roof's width at a height
    const list = [
        whole('body', '', [0, 8, 0], g => {
            // Frame: sills, posts and braces.
            g.box(8, 5, -16, 9, 7, 15, 'wood1').box(0, 5, -16, 7, 6, -16, 'wood1');
            for (const z of [-15, -1, 13]) g.box(8, 8, z, 9, 14, z + 1, 'wood2');
            // The roof is closed below and steps up in rows of boards, with dyed cloth thrown across.
            for (let y = 15; y < 28; y++) {
                const x = roof(y);
                g.box(0, y, -16, x - 1, y, 14, (y >> 1) & 1 ? 'plank' : 'wood1').box(0, y, -5, x - 1, y, 3, y < 17 ? 'bone' : 'team').box(0, y, 13, x - 1, y, 14, 'iron').box(0, y, 14, x - 3, y, 14, 'wood2');
            }
            g.box(0, 28, -18, 0, 28, 17, 'wood3').box(0, 28, 16, 0, 31, 18, 'wood3').box(0, 28, -19, 0, 30, -18, 'wood3').box(0, 28, -5, 0, 28, 3, 'team');
            g.box(0, 17, 15, 3, 21, 15, 'team').box(0, 18, 15, 1, 20, 15, 'bone').box(0, 15, 15, 7, 15, 15, 'wood3');
            // The four who push it, in the dark under the eaves.
            for (const z of [6, -8]) g.box(4, 8, z - 2, 6, 12, z + 1, 'cloth');
            g.mirror();
            // Where it has been: patches of hide, shields on the sills, arrows.
            for (let y = 17; y < 23; y++) g.box(-roof(y), y, 7, -roof(y), y, 12, 'fur');
            for (let y = 18; y < 23; y++) g.box(roof(y) - 1, y, -13, roof(y) - 1, y, -8, 'fur');
            for (const [x, y, z] of [[roof(20) - 1, 21, 9], [roof(24) - 1, 25, 6], [-roof(21), 22, -11]]) g.box(x, y, z, x, y + 1, z, 'wood3').box(x, y + 2, z, x, y + 4, z, 'ink');
            g.rod('x', 10, 10, 10, -8, 3.2, 'team').box(10, 9, -9, 10, 10, -8, 'brass');
        }),
        ...[['wheelFL', 12, 10], ['wheelFR', -11, 10], ['wheelBL', 12, -10], ['wheelBR', -11, -10]].map(([name, x, z]) => part(name, '', [x, 4, z], x > 0 ? left : right)),
        part('ropeF', 'body', [0, 23, 8], rope), part('ropeB', 'body', [0, 23, -9], rope),
        part('log', 'body', [0, 10, 0], g => {
            g.bar(-16, 15, -3, 2, 3, 'bark1').bar(-17, -17, -3, 2, 3, 'plank').bar(-9, -8, -3, 2, 3, 'thatch1').bar(8, 9, -3, 2, 3, 'thatch1').bar(13, 15, -3, 2, 3, 'iron');
            // The bronze head that gives it its name: brow, muzzle and curling horns.
            g.bar(16, 21, -3, 3, 3, 'brass').bar(22, 24, -3, 0, 2, 'brass', 0).bar(25, 25, -2, -1, 1, 'copper', 0).bar(22, 23, 1, 1, 1, 'brass', 0);
            g.box(3, 2, 17, 4, 4, 21, 'bone').box(3, -2, 16, 4, 3, 17, 'bone').box(3, -2, 18, 4, -1, 21, 'bone').box(4, 0, 21, 4, 0, 21, 'bone').set(2, 1, 22, 'ember').mirror();
        }),
        part('frontA', 'body', [0, 7, 6], legsA), part('frontB', 'body', [0, 7, 6], legsB), part('backA', 'body', [0, 7, -8], legsA), part('backB', 'body', [0, 7, -8], legsB)
    ];
    const stride = TAU * 4 * .75 / PER, wait = reload('siege', 1), sweep = stride * PER / 2, HANG = 13;
    return model(list, { muzzle: [0, 11 / PER, 1.2], height: 31 / PER, stride, grip: { parts: ['log'], offset: [0, .95, -.1] } }, (s, n) => {
        const go = going(s), now = clock(s), p = s.phase || 0, hit = swing(s, wait), dead = fallen(s, 2), k = since(s), jolt = k > 0 && k < .5 ? sin(k * 38) * (1 - k * 2) : 0;
        const creak = go ? sin(TAU * p * 2) : 0;
        set(n.body, .012 * creak - .03 * jolt + .05 * dead, 0, (go ? .02 * sin(TAU * p) : 0) + .2 * dead, 0, .3 * creak - 5 * dead - sunk(s, 28), -.8 * max(0, hit) + 1.2 * jolt);
        for (let i = 0; i < 4; i++) { const side = i & 1 ? -1 : 1; set(n.wheelFL + i, p * TAU * .75, 0, side * dead * (i === 2 ? 1.35 : .3), side * dead * (i === 2 ? 6 : 1), -dead * (i === 2 ? 2 : 0) - sunk(s, 28)); }
        // The log hangs from two ropes and stays level as it swings.
        const a = hit * .52 + (go ? .07 * sin(TAU * p + 1) : .015 * sin(now * 1.4)) - .25 * dead;
        set(n.ropeF, -a); set(n.ropeB, -a); set(n.log, 0, 0, 0, 0, HANG * (1 - cos(a)) - 2 * dead, HANG * sin(a) - 1.5 * jolt);
        for (let i = 0; i < 4; i++) {
            // Legs brace as the log flies.
            const angle = go ? pace(p + (i & 1 ? .5 : 0) + (i > 1 ? .12 : 0), sweep, 7) : (i & 1 ? -.22 : .22) * (s.anim === 'attack' ? 1.4 : .6), up = go ? lift : 0;
            set(n.frontA + i, angle, 0, 0, 0, 1.6 * up);
        }
    });
};

const cannon = () => {
    const wheel = shape(g => {
        g.rod('x', -1, 0, 0, 0, 8, 'iron').box(-1, -5, -3, 0, 4, 2, 'empty').box(-1, -3, -5, 0, 2, 4, 'empty').box(-1, -5, -1, 0, 4, 0, 'plank').box(-1, -1, -5, 0, 0, 4, 'plank');
        g.box(-3, -1, -1, 2, 0, 0, 'brass');
    });
    // Coat, cuffs, a pigtail, and a hat turned up on three sides.
    const gunner = shape(g => {
        g.box(0, -2, -2, 3, 6, 2, 'team').box(0, 1, -2, 3, 1, 2, 'leather').box(4, 3, -1, 6, 6, 1, 'team').box(4, 3, 2, 6, 5, 4, 'team').box(4, 3, 5, 6, 5, 5, 'ink').box(4, 3, 6, 6, 5, 6, 'skin2').box(0, 4, 2, 1, 6, 2, 'ink').mirror();
        face(g, 7, 'skin2').box(-1, 6, -3, 0, 10, -3, 'hair2');
        g.box(-4, 12, -4, 3, 12, 3, 'dark').box(-4, 13, -4, -4, 13, 2, 'bone').box(3, 13, -4, 3, 13, 2, 'bone').box(-3, 13, -4, 2, 13, -4, 'bone').box(-2, 12, 4, 1, 12, 5, 'dark').box(-2, 13, -2, 1, 14, 2, 'dark').box(4, 13, -1, 4, 16, 0, 'team');
    });
    const right = shape(g => leg(g, -4, 'bone', 'coal')), left = shape(g => leg(g, 1, 'bone', 'coal'));
    const list = [
        whole('body', '', [0, 8, 0], g => {
            // Two painted cheeks run down to the trail; the axle, a box of shot and a bucket hang between them.
            for (const [z0, z1, y0, y1] of [[-21, -16, 1, 5], [-15, -11, 2, 7], [-10, -6, 4, 9], [-5, 6, 6, 11]]) g.box(3, y0, z0, 4, y1, z1, 'team');
            g.box(3, 2, -13, 4, 7, -12, 'dark').box(3, 6, -4, 4, 11, -3, 'dark');
            g.box(0, 1, -21, 2, 4, -18, 'dark').box(0, 7, -1, 7, 8, 0, 'iron').box(0, 6, 3, 2, 8, 6, 'wood1');
            g.mirror();
            g.box(-3, 5, -13, 2, 7, -10, 'wood1').box(-2, 8, -13, -1, 9, -12, 'coal').box(1, 8, -11, 2, 9, -10, 'coal');
        }),
        part('barrel', 'body', [0, 12, 0], g => {
            g.bar(-8, -2, -4, 3, 4, 'brass').bar(-1, 6, -3, 2, 3, 'brass', 0).bar(7, 15, -2, 1, 2, 'brass', 0).bar(16, 18, -3, 2, 3, 'brass', 0).bar(18, 18, -1, 0, 1, 'coal', 0);
            g.bar(-3, -2, -4, 3, 4, 'copper').bar(-10, -9, -1, 0, 1, 'copper', 0).box(-5, -1, 0, 4, 0, 1, 'copper');
            g.box(1, 3, 1, 1, 4, 4, 'copper').box(-2, 3, 1, -2, 4, 4, 'copper').box(-1, 4, -7, 0, 4, -6, 'ember');
        }),
        part('wheelL', '', [8, 8, 0], wheel), part('wheelR', '', [-8, 8, 0], wheel),
        part('rammer', '', [7, 11, -4], g => { g.box(0, 0, -7, 0, 0, 10, 'plank').box(-1, -1, -11, 1, 1, -8, 'bone'); }),
        ...[['L', 9], ['R', -9]].flatMap(([side, x]) => [part('man' + side, '', [x, 7, -14], gunner), part('left' + side, '', [x, 7, -14], left), part('right' + side, '', [x, 7, -14], right)])
    ];
    const stride = TAU * 8 / 4 / PER, sweep = stride * PER / 2;
    // One gunner: where he stands from his usual place, which way he faces, how he leans, and his step (0-1, or -1 to stand).
    const man = (k, x, z, turn, lean, q, sway, down) => {
        set(k, lean, turn, sway, x, -down, z);
        const a = q < 0 ? .12 : pace(q, sweep, 7), up = q < 0 ? 0 : lift; set(k + 1, a, turn, 0, x, 1.5 * up - down * .6, z);
        const b = q < 0 ? -.12 : pace(q + .5, sweep, 7), over = q < 0 ? 0 : lift; set(k + 2, b, turn, 0, x, 1.5 * over - down * .6, z);
    };
    return model(list, { muzzle: [0, 13 / PER, 19 / PER], height: 22 / PER, stride, grip: { parts: ['body', 'barrel', 'wheelL', 'wheelR'], offset: [0, 1.15, -.55] } }, (s, n) => {
        const go = going(s), now = clock(s), p = s.phase || 0, k = since(s), dead = fallen(s, 2), deep = sunk(s, 20);
        // The shot throws the whole gun back; the crew ducks, one of them swabs it out while the other runs it forward again.
        const back = k <= 0 || k > 1.2 ? 0 : k < .1 ? 6 * smooth(k / .1) : 6 * (1 - smooth((k - .4) / .8)), jump = recoil(k, .3), duck = k > -.1 && k < .5 ? smooth((k + .1) / .12) * (1 - smooth((k - .25) / .25)) : 0;
        const roll = p * TAU / 4 - back / 8, rock = go ? .25 * sin(TAU * p * 2) : 0;
        set(n.body, -.05 * jump + .1 * dead + .012 * rock, 0, .02 * rock - .3 * dead, 0, rock * .6 - 3 * dead - deep, -back);
        set(n.barrel, -.06 - .1 * jump + .3 * dead, 0, 0, 0, 0, -1.5 * jump);
        set(n.wheelL, roll, 0, 1.45 * dead, 6 * dead, -7 * dead - deep, -back); set(n.wheelR, roll, 0, -.25 * dead, -dead, -dead - deep, -back);
        const there = k < .35 || k > 2.3 ? 0 : k < .95 ? smooth((k - .35) / .6) : k < 1.7 ? 1 : 1 - smooth((k - 1.7) / .6), walk = there > 0 && there < 1, push = k > .95 && k < 1.7 ? .5 - .5 * cos((k - .95) / .75 * TAU * 2) : 0;
        const lx = 7 * sin(PI * there) - 2 * there, lz = 38 * there, look = k < .95 ? -PI / 2 * smooth((k - .85) / .1) : k < 1.7 ? -PI / 2 : -PI / 2 - PI / 2 * smooth((k - 1.7) / .15) + PI * smooth((k - 2.15) / .15);
        const heave = smooth((k - .35) / .25) * (1 - smooth((k - 1.05) / .25)), calm = .02 * sin(now * 1.7), work = go ? .32 : .06 + calm, flop = dead * 1.4;
        man(n.manL, dead * 5 + lx, lz - 3 * duck, there ? look : 0, (walk ? .1 : work) - .25 * duck + flop, go ? p : walk ? (k * 2.4) % 1 : -1, push * .25, 2 * duck + 5 * dead + deep);
        man(n.manR, -dead * 3, -3 * duck + 2 * heave, 0, work + .28 * heave - .25 * duck - flop, go ? p + .3 : heave > .5 ? (k * 2) % 1 : -1, 0, 2 * duck + 5 * dead + deep);
        const held = smooth(there * 8);
        set(n.rammer, .05 * dead, 0, 0, held * (2 + lx - 7), held * 1.5 - 4 * dead - deep, held * (lz - 10) - 9 * push - back * (1 - held));
    });
};

const LINK = 4;                                                                                  // from one track shoe to the next, in cubes
const tank = () => {
    // Both tracks at once: the drums at the ends carry shoes round the bend, the lowest run slides between them.
    const drum = shape(g => {
        for (const x of [7, -12]) {
            const side = x > 0 ? x + 4 : x;
            g.box(x, -4, -3, x + 4, 3, 2, 'dark').box(x, -3, -4, x + 4, 2, 3, 'dark').box(side, -2, -1, side, 1, 0, 'ash').box(side, -1, -2, side, 0, 1, 'ash');
            for (const a of [4, -5]) g.box(x, a, -1, x + 4, a, 0, 'iron').box(x, -1, a, x + 4, 0, a, 'iron');
            for (const y of [2, -3]) for (const z of [2, -3]) g.box(x, y, z, x + 4, y, z, 'iron');
        }
    });
    const list = [
        whole('body', '', [0, 9, 0], g => {
            // Between the tracks, and the tracks' own dark middle with five wheels showing.
            g.box(0, 3, -14, 6, 9, 13, 'moss').box(7, 1, -11, 11, 9, 10, 'dark');
            for (const z of [-10, -5, 0, 5]) g.box(11, 1, z, 11, 4, z + 3, 'iron').box(11, 2, z + 1, 11, 3, z + 2, 'ash');
            // Deck and slopes.
            g.box(0, 10, -15, 6, 12, 9, 'sand').box(0, 10, 10, 6, 11, 11, 'sand').box(0, 9, 10, 6, 10, 13, 'sand').box(0, 7, 14, 6, 9, 15, 'sand').box(0, 5, 14, 6, 6, 14, 'sand').box(0, 9, -16, 6, 11, -16, 'sand');
            g.box(7, 10, -17, 12, 10, 15, 'sand').box(7, 10, 11, 12, 10, 15, 'team').box(7, 9, 16, 12, 9, 17, 'team').box(12, 8, -14, 12, 9, 12, 'sand').box(7, 9, -18, 12, 9, -18, 'sand');
            // Engine covers, pipes, lamps.
            for (const z of [-14, -12, -10]) g.box(1, 12, z, 5, 12, z, 'coal');
            g.box(3, 5, -17, 5, 7, -15, 'copper').box(4, 6, -17, 4, 6, -17, 'coal').box(8, 11, 12, 10, 13, 13, 'moss').box(8, 11, 13, 10, 13, 13, 'lamp').box(8, 10, -17, 10, 10, -17, 'ember');
            g.mirror();
            // Painted bands, and what the crew has tied on.
            g.box(-12, 10, -8, -7, 10, -2, 'moss').box(7, 10, 1, 12, 10, 7, 'moss').box(-6, 12, 5, -1, 12, 9, 'moss');
            g.box(8, 11, -13, 11, 14, -8, 'wood1').box(8, 14, -13, 11, 14, -8, 'plank').box(-11, 11, -14, -8, 13, -4, 'cloth').box(-11, 11, -12, -8, 13, -12, 'leather').box(-11, 11, -6, -8, 13, -6, 'leather');
            g.box(9, 11, -4, 9, 11, 7, 'plank').box(8, 11, 8, 10, 11, 10, 'iron').box(-4, 10, 13, 1, 10, 13, 'coal');
        }),
        part('front', '', [0, 5, 12], drum), part('back', '', [0, 5, -13], drum),
        part('shoes', '', [0, 0, 0], g => { for (let z = -13; z < 12; z += LINK) for (const x of [7, -12]) g.box(x, 0, z, x + 4, 0, z + 1, 'iron'); }),
        part('turret', 'body', [0, 13, 0], g => {
            const slab = (half, y0, y1, z0, z1, cut, paint) => { for (let i = 0; i <= cut; i++) g.box(cut - i - half, y0, z0 + i, half - 1 - cut + i, y1, z1 - i, paint); };
            slab(9, 0, 3, -8, 9, 2, 'sand'); slab(8, 4, 5, -7, 8, 2, 'team');
            g.box(9, 1, -2, 9, 3, 3, 'bone').box(-10, 1, -2, -10, 3, 3, 'bone').box(-4, 0, 9, 3, 4, 10, 'moss');
            g.box(-5, 1, -12, 4, 3, -9, 'moss').box(-5, 4, -12, 4, 5, -10, 'cloth').box(-3, 4, -12, -3, 5, -10, 'leather').box(2, 4, -12, 2, 5, -10, 'leather');
            // Hatch open, somebody up; a second hatch shut; a whip aerial.
            g.box(-5, 6, -4, 0, 6, 1, 'moss').box(-5, 6, -5, 0, 10, -5, 'moss').box(2, 6, -2, 5, 6, 1, 'moss').box(6, 5, -5, 6, 17, -5, 'dark').box(6, 14, -10, 6, 16, -6, 'team');
            g.box(-5, 6, -3, 0, 7, 0, 'cloth');
        }),
        part('chief', 'turret', [-2, 20, -1], g => { g.box(-3, 1, -2, 2, 6, 3, 'skin1').box(-1, 2, 4, 0, 2, 4, 'skin1').set(-2, 3, 3, 'night').set(1, 3, 3, 'night').box(-4, 5, -3, 3, 5, 3, 'coal').box(-4, 6, -3, 4, 7, 3, 'moss').box(-3, 5, 4, 2, 5, 4, 'coal').box(-3, 2, -3, 2, 4, -3, 'hair2').box(3, 2, -1, 3, 4, 1, 'coal').box(-4, 2, -1, -4, 4, 1, 'coal').set(1, 6, 4, 'brass'); }),
        part('gun', 'turret', [0, 15, 10], g => { g.box(-2, -2, 0, 1, 1, 5, 'sand').box(-1, -1, 6, 0, 0, 13, 'ash').box(-2, -2, 14, 1, 1, 17, 'iron').box(-1, -1, 17, 0, 0, 17, 'coal').box(-2, -1, 15, -2, 0, 15, 'coal').box(1, -1, 15, 1, 0, 15, 'coal'); })
    ];
    const shoes = 6, stride = shoes * LINK / PER;
    return model(list, { muzzle: [0, 15 / PER, 28 / PER], height: 28 / PER, stride, grip: { parts: ['gun', 'body'], offset: [0, 23 / PER, .1] } }, (s, n) => {
        const go = going(s), now = clock(s), run = (s.phase || 0) * shoes, k = since(s), kick = recoil(k, .9), rock = k > 0 && k < 1.1 ? sin(k * 13) * (1 - k / 1.1) ** 2 : 0, dead = fallen(s, 2.4), deep = sunk(s, 28), aim = s.turn || 0;
        // The hull rocks back from the shot, away from where the gun points, and nods as it drives.
        set(n.body, (go ? .014 * sin(now * 5.3) : 0) - .055 * rock * cos(aim) + .06 * dead, 0, (go ? .01 * sin(now * 3.9) : 0) + .055 * rock * sin(aim) - .1 * dead, 0, (go ? .35 * sin(now * 7.1) : 0) + rattle(now, go) - 1.5 * dead - deep, 0);
        const spin = run * TAU / 8;
        set(n.front, spin, 0, 0, 0, -deep); set(n.back, spin, 0, 0, 0, -deep); set(n.shoes, 0, 0, 0, 0, -deep, -(run % 1) * LINK);
        // When it is lost the turret jumps, and lands askew.
        set(n.turret, .12 * dead, aiming(s, .35 * sin(now * .31)) + .5 * dead, -.3 * dead, 3 * dead, (s.dead ? 9 * sin(PI * min(1, s.dead * 2.4)) : 0) - .5 * dead, -2 * dead);
        set(n.gun, .16 * dead - .02 * sin(now * .5), 0, 0, 0, 0, -5 * kick);
        set(n.chief, 0, .5 * sin(now * .43 + 1), 0, 0, -8 * max(dead, s.anim === 'attack' ? .5 : 0));
    });
};

// Four legs that reach sideways: a thigh out to the knee, a shin down to the ankle, a foot that stays flat. x, z: from the middle of the hull to the hip.
const HIP = { x: 7, y: 17, z: 7, thigh: 9, shin: 15, sole: 2 }, STANCE = { x: 14, z: 12 }, PLANTED = .56;
const LEGS = [['FL', 1, 1, 0], ['FR', -1, 1, .5], ['BL', 1, -1, .5], ['BR', -1, -1, 0]];             // name, side, end, when it lands
const walker = () => {
    const thigh = shape(g => { g.box(-2, -1, -2, 0, 2, 1, 'dark').box(1, -1, -3, 7, 3, 2, 'ink').box(3, 3, -3, 6, 3, 2, 'team').box(8, -3, -3, 11, 1, 2, 'iron').box(9, -2, -3, 10, 0, 2, 'ash'); });
    const shin = shape(g => { g.box(-1, -15, -1, 0, 0, 0, 'iron').box(-2, -11, -3, 2, -2, 2, 'ink').box(2, -10, -2, 2, -4, 1, 'dark').box(2, -9, -1, 2, -5, 0, 'teamGlow'); });
    const foot = shape(g => { g.box(-2, 0, -2, 1, 1, 1, 'ash').box(-4, -2, -2, 3, -1, 1, 'iron').box(-2, -2, -4, 1, -1, 3, 'iron'); });
    const gun = shape(g => {
        g.bar(-6, 3, -3, 2, 3, 'ink').bar(-5, 2, 2, 2, 2, 'team', 0).bar(-8, -7, -2, 1, 2, 'dark', 0).bar(4, 14, -1, 0, 1, 'dark', 0);
        for (const z of [5, 10]) g.bar(z, z + 1, -2, 1, 2, 'ash', 0);
        g.bar(8, 8, -1, 0, 1, 'teamGlow', 0).bar(13, 13, -1, 0, 1, 'teamGlow', 0).bar(15, 17, -2, 1, 2, 'iron', 0).bar(17, 17, -1, 0, 1, 'teamGlow', 0);
    });
    const list = [
        whole('body', '', [0, 17, 0], g => {
            g.box(-9, 15, -6, 8, 18, 5, 'dark').bar(-7, 6, 19, 19, 5, 'teamGlow', 0).bar(-6, 5, 12, 14, 4, 'iron', 0).bar(-4, 3, 10, 11, 3, 'teamGlow', 0);
            g.box(6, 14, 4, 9, 19, 9, 'ash').box(6, 14, -10, 9, 19, -5, 'ash').mirror();
        }),
        ...LEGS.flatMap(([name, side, end]) => [
            part('thigh' + name, 'body', [side * HIP.x, HIP.y, end * HIP.z], side > 0 ? thigh : flip(thigh)),
            part('shin' + name, 'thigh' + name, [side * (HIP.x + HIP.thigh), HIP.y, end * HIP.z], side > 0 ? shin : flip(shin)),
            part('foot' + name, 'shin' + name, [side * (HIP.x + HIP.thigh), HIP.sole, end * HIP.z], foot)
        ]),
        part('turret', 'body', [0, 20, 0], g => {
            g.bar(-9, 4, 0, 7, 7, 'ink', 2, 1).bar(5, 7, 0, 6, 6, 'ink', 1).bar(8, 9, 1, 4, 5, 'dark', 1).bar(-7, 2, 8, 8, 4, 'team', 0).bar(-12, -10, 1, 6, 5, 'dark', 1);
            // A single wide eye above the core that drives it.
            g.box(0, 5, 8, 3, 5, 8, 'screen').box(0, 1, 10, 2, 4, 10, 'ash').box(0, 2, 10, 1, 3, 10, 'teamGlow').box(0, 1, 10, 0, 4, 10, 'teamGlow');
            for (const y of [2, 4]) g.box(1, y, -12, 3, y, -12, 'ember');
            g.box(7, 1, -4, 8, 4, 1, 'dark').mirror();
            g.box(3, 8, -9, 3, 15, -9, 'ash').set(3, 16, -9, 'ember').box(-5, 8, -6, -3, 10, -3, 'ash').box(-5, 9, -2, -3, 9, -2, 'screen');
        }),
        part('gunL', 'turret', [11, 23, 0], gun), part('gunR', 'turret', [-11, 23, 0], gun)
    ];
    const stride = 1.36, sweep = stride * PER * PLANTED;
    return model(list, { muzzle: [0, 23 / PER, .95], height: 31 / PER, stride, grip: { parts: ['gunL', 'gunR'], offset: [0, 29 / PER, -.4] } }, (s, n) => {
        const go = going(s), now = clock(s), p = s.phase || 0, k = since(s), kick = recoil(k, .8), late = recoil(k - .07, .8), shove = k > 0 && k < 1.2 ? sin(k * 9) * (1 - k / 1.2) ** 2 : 0, dead = fallen(s, 2), deep = sunk(s, 26), aim = s.turn || 0;
        // It sinks a little as each pair of feet takes the weight, and rolls towards them.
        const heave = go ? cos(TAU * p * 2 - .6) : .5 * sin(now * 1.1), roll = go ? .035 * sin(TAU * p) : .008 * sin(now * .8), nod = (go ? .02 * sin(TAU * p * 2) : 0) - .05 * shove * cos(aim) + .16 * dead;
        const low = -1 + .9 * heave - 1.5 * max(0, shove) - 9.5 * dead - deep, tip = roll + .05 * shove * sin(aim) + .14 * dead;
        set(n.body, nod, 0, tip, 0, low, -1.5 * shove * cos(aim));
        for (let i = 0; i < 4; i++) {
            const [, side, end, when] = LEGS[i], q = (p + when + (end < 0 ? .06 : 0)) % 1, air = (q - PLANTED) / (1 - PLANTED);
            const fz = end * STANCE.z + (!go ? 0 : air < 0 ? sweep * (.5 - q / PLANTED) : sweep * (smooth(air) - .5)), fy = HIP.sole + (go && air > 0 ? 6 * sin(PI * air) ** .8 : 0) - deep, fx = side * (STANCE.x + 4 * dead + (go && air > 0 ? sin(PI * air) : 0));
            // From the hip, as the hull carries it, to the ankle: how far out, how far down.
            const f = n.body * 12, hx = side * HIP.x, hz = end * HIP.z, dx = fx - F[f + 9] - F[f] * hx - F[f + 6] * hz, dy = fy - F[f + 10] - F[f + 1] * hx - F[f + 7] * hz, dz = fz - F[f + 11] - F[f + 2] * hx - F[f + 8] * hz;
            const across = sqrt(dx * dx + dz * dz), a = HIP.thigh, b = HIP.shin, d = min(sqrt(across * across + dy * dy), a + b - .01), rise = Math.atan2(dy, across) + Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)), under = Math.atan2(across - a * cos(rise), -dy + a * sin(rise)), t = n.thighFL + i * 3;
            set(t, 0, -side * Math.atan2(dz, side * dx), side * rise); set(t + 1, 0, 0, side * (under - rise)); set(t + 2, 0, 0, -side * under);
        }
        set(n.turret, 0, aiming(s, .4 * sin(now * .37)) + (go ? .04 * sin(TAU * p) : 0));
        const droop = .3 * dead - .02 * sin(now * .9);
        set(n.gunL, droop, 0, 0, 0, 0, -5 * kick); set(n.gunR, droop * 1.4, 0, 0, 0, 0, -5 * late);
    });
};

// ——— Air ———
// The renderer leans aircraft into their turns and brings them down when they are lost; here is only what they do on top of that.

const biplane = () => {
    const list = [
        whole('body', '', [0, 9, 0], g => {
            // A steel nose round the engine, a varnished wooden body that narrows to the tail.
            g.bar(9, 13, 5, 12, 4, 'steel').bar(8, 8, 5, 12, 4, 'team').bar(14, 14, 7, 10, 2, 'dark', 0);
            g.bar(-5, 7, 5, 12, 4, 'wood1').bar(-12, -6, 6, 12, 3, 'wood1').bar(-19, -13, 8, 12, 2, 'wood1', 0).bar(-24, -20, 9, 12, 1, 'wood1', 0).bar(-13, -12, 6, 12, 3, 'team');
            g.box(0, 12, 0, 1, 12, 7, 'plank').box(4, 7, 2, 4, 8, 11, 'copper').box(4, 7, 1, 4, 8, 1, 'ember');
            // Lower wing, tailplane, wheels.
            g.box(3, 5, -1, 17, 5, 6, 'bone').box(18, 5, 0, 18, 5, 5, 'team').box(3, 5, 7, 16, 5, 7, 'plank').box(1, 12, -23, 7, 12, -18, 'bone').box(1, 12, -24, 6, 12, -23, 'team').box(8, 12, -22, 8, 12, -19, 'team');
            g.box(5, 2, 6, 5, 4, 7, 'wood2').box(0, 2, 6, 5, 2, 7, 'dark').box(6, 0, 5, 7, 4, 8, 'rubber').box(6, 1, 4, 7, 3, 9, 'rubber').box(8, 1, 6, 8, 3, 7, 'team');
            // A padded cockpit behind a little screen, and the gun in front of it.
            g.box(0, 13, -9, 3, 13, -1, 'leather').box(0, 13, -8, 2, 13, -2, 'empty').box(0, 13, 0, 2, 14, 0, 'glass').mirror();
            g.box(-1, 13, 2, 0, 14, 8, 'coal').box(1, 13, 3, 2, 13, 5, 'brass').box(-1, 6, -23, 0, 8, -22, 'iron');
        }),
        part('wing', 'body', [0, 17, 4], g => {
            // Seen from above this is most of the machine: cream cloth over ribs, a roundel on each side, a notch so that the pilot sees up.
            g.box(0, 0, -4, 18, 0, 5, 'bone').box(19, 0, -3, 20, 0, 4, 'team').box(0, 0, 5, 17, 0, 5, 'plank').box(0, 0, -4, 2, 0, -3, 'empty');
            for (const x of [3, 7]) g.box(x, 0, -4, x, 0, 4, 'plaster');
            g.rod('y', 0, 0, 13, .5, 4.6, 'team').rod('y', 0, 0, 13, .5, 3.1, 'ink').rod('y', 0, 0, 13, .5, 1.5, 'team');
            for (const z of [-3, 3]) g.box(12, -11, z, 12, -1, z, 'plank').box(3, -4, z, 3, -1, z, 'plank');
            g.line(4, -10, 0, 11, -1, 0, 'steel').mirror();
        }),
        part('rudder', 'body', [0, 12, -20], g => { g.box(-1, 1, 0, 0, 4, 1, 'bone').box(-1, 1, -3, 0, 6, -1, 'team').box(-1, 1, -5, 0, 6, -4, 'ink').box(-1, 1, -6, 0, 5, -6, 'team'); }),
        part('prop', 'body', [0, 9, 15], g => { g.box(-1, -9, 0, 0, 8, 0, 'plank').box(-1, 7, 0, 0, 8, 0, 'wheat1').box(-1, -9, 0, 0, -8, 0, 'wheat1').box(-2, -2, 0, 1, 1, 1, 'brass').box(-1, -1, 2, 0, 0, 2, 'brass'); }),
        part('pilot', 'body', [0, 13, -5], g => {
            g.box(-3, -2, -2, 2, 1, 2, 'leather');
            face(g, 2, 'skin1').box(-4, 5, -3, 3, 7, 3, 'leather').box(-3, 8, -2, 2, 8, 2, 'leather').box(-4, 2, -3, 3, 4, 0, 'leather').box(-4, 5, -4, 3, 6, -4, 'coal').box(-3, 5, 4, 2, 6, 4, 'brass').box(-2, 5, 4, -2, 6, 4, 'glass').box(1, 5, 4, 1, 6, 4, 'glass').box(-3, 1, -3, 2, 1, 3, 'team');
        }),
        part('scarf', 'pilot', [2, 15, -8], g => { g.box(-1, -1, -5, 0, 0, 0, 'team'); }),
        part('end', 'scarf', [2, 15, -13], g => { g.box(-1, -1, -5, 0, 0, 0, 'team').box(-1, -1, -5, 0, 0, -5, 'ink'); }),
        part('bombs', 'body', [0, 5, 2], g => { g.box(8, -3, -3, 9, -2, 3, 'coal').box(8, -3, 4, 9, -2, 4, 'brass').box(8, -3, -5, 9, -1, -4, 'team').box(8, -1, 0, 9, -1, 1, 'iron').mirror(); }),
        part('fire', 'body', [0, 12, 8], g => { g.box(-3, 0, -3, 2, 2, 3, 'ember').box(-2, 3, -4, 1, 5, 0, 'fire').box(-1, 6, -5, 0, 7, -3, 'ember'); })
    ];
    const cool = reload('air', 3);
    return model(list, { muzzle: [0, .1, .1], height: 22 / PER, stride: 1, grip: { parts: ['body', 'prop'], offset: [0, 19.5 / PER, -2 / PER] } }, (s, n) => {
        const go = going(s), now = clock(s), k = since(s), lost = s.dead || 0, dead = fallen(s, 2.4), sway = go ? 0 : sin(now * .9), dive = s.anim === 'attack' ? 1 - smooth(k / .5) + smooth((k - cool + .65) / .5) : 0;
        // It dips to drop its bombs and climbs away lighter. With nowhere to go it hangs in the wind, slipping from side to side.
        const nod = (go ? .04 : -.06) + .02 * sin(now * 1.3) + .3 * dive - (s.anim === 'attack' ? .12 : 0);
        set(n.body, nod, .05 * sway, -.16 * sway + .02 * sin(now * 2.3), 2.5 * sin(now * .9 - .5) * (go ? .3 : 1), .8 * sin(now * 1.7) + .12 * sin(now * 47) - 2 * dive, 0);
        set(n.wing, -.35 * dead, .25 * dead, .5 * dead, 3 * dead, 5 * dead, -4 * dead);
        set(n.rudder, 0, -.7 * (s.bank || 0) + .12 * sway, 0);
        set(n.prop, 0, 0, lost > .5 ? .6 : now * 27);
        set(n.pilot, 0, .25 * sin(now * .7) + .4 * (s.bank || 0), 0);
        const wind = go ? 1 : .6; set(n.scarf, .22 - .14 * wind * sin(now * 13), .2 + .16 * sin(now * 9), 0); set(n.end, -.25 * wind * sin(now * 13 - 1.2), .3 * sin(now * 9 - 1), 0);
        // The next pair of bombs is slung a moment after the last has gone.
        set(n.bombs, 0, 0, 0, 0, 0, 0, k < 0 ? 1 : smooth((k - .8) / .3));
        set(n.fire, -.4, 0, .1 * sin(now * 19), 0, 0, 0, lost ? .9 + .25 * sin(now * 31) : 0);
    });
};

// One sharp little craft, nose to +z. `half` is half the width of its hull, `span` how far a wing reaches, `nose` and `tail` its ends.
const craft = (half, span, nose, tail) => shape(g => {
    for (let x = half; x <= span; x++) {
        const out = x - half, front = nose - 6 - out, back = tail + 3 - (out >> 1);
        g.box(x, -1, back, x, 0, front, out > 1 && out < 5 ? 'team' : 'ink').set(x, 0, front, out > 1 ? 'teamGlow' : 'ink');
    }
    g.box(span, 1, tail - 2, span, 3, tail + 1, 'ink').box(span, 4, tail - 2, span, 4, tail - 1, 'teamGlow');
    g.mirror().bar(tail + 1, nose - 5, -2, 1, half, 'ink', 1).bar(nose - 4, nose - 2, -2, 0, half - 1, 'ink', half > 2 ? 1 : 0).bar(nose - 1, nose, -1, 0, 1, 'ash', 0);
    // A dark spine with an eye at the front of it, nozzles, rockets under the wings.
    g.bar(tail + 3, nose - 6, 2, 2, half - 1, 'dark', 0).bar(nose - 5, nose - 4, 1, 1, half - 1, 'screen', 0).bar(tail - 1, tail, -1, 1, half - 1, 'dark', 0);
    for (const x of [half + 2, -half - 3]) g.box(x, -3, tail + 3, x + 1, -2, nose - 8, 'iron').box(x, -3, nose - 7, x + 1, -2, nose - 7, 'ember');
});
const TRIO = [['lead', 0, 6, 6, 0], ['left', 12, 3, -9, 2.1], ['right', -12, 4, -9, 4.2]];                // name, place, and where each is in its own little bob
const drones = () => {
    const big = craft(3, 10, 11, -8), small = craft(2, 8, 9, -6), jet = shape(g => { g.bar(-3, -1, -1, 0, 1, 'teamGlow', 0).box(-1, 0, -7, 0, 0, -4, 'teamGlow'); });
    const list = TRIO.flatMap(([name, x, y, z], i) => [part(name, '', [x, y, z], i ? small : big), part(name + 'Jet', name, [x, y, z - (i ? 7 : 9)], jet)]);
    return model(list, { muzzle: [0, .2, .6], height: 12 / PER, stride: 1, grip: { parts: ['lead'], offset: [0, 12 / PER, -3 / PER] } }, (s, n) => {
        const go = going(s), now = clock(s), k = since(s), lost = s.dead || 0, bank = s.bank || 0;
        for (let i = 0; i < 3; i++) {
            const [, x, , , when] = TRIO[i], me = n.lead + i * 2, side = Math.sign(x), a = now * 1.9 + when, kick = recoil(k - i * .09, .5), idle = go ? .35 : 1, off = lost ? smooth(lost * 2) : 0;
            // Each holds its place a little loosely, leans harder than the whole, and kicks up as its rockets leave, one after another.
            set(me, (go ? .16 : .02) + .05 * sin(a * .7) - .22 * kick + .6 * off, side * (.12 * idle * sin(a * .5) + 2.4 * off), -.6 * bank - side * .1 * idle * cos(a) + (side || .4) * 1.5 * off,
                (1.4 * sin(a * .8) * idle + side * 9 * off), 1.3 * sin(a) + side * bank * 3 - 1.5 * off * (i + 1), 1.6 * cos(a * .8) * idle - 3 * kick - 6 * off * i);
            set(me + 1, 0, 0, 0, 0, 0, 0, lost ? 0 : (go ? 1.25 : .7) * (1 + .15 * sin(now * 37 + when)) * (i ? .8 : 1));
        }
    });
};

const MAKE = { fast: [null, horseman, dragoon, car, lancer], siege: [null, ram, cannon, tank, walker], air: [null, null, null, biplane, drones] }, made = {};
// The model of a line in an age, or null where that line does not exist yet. Each is built once.
export const machineModel = (line, age) => made[line + age] ??= MAKE[line]?.[age]?.() ?? null;
