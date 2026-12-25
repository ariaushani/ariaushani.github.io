// Where you look from: high over the land, or out of somebody's head, and the swoop between the two.
//
// const cam = createCamera(size);
//   cam.world(size, x, z)            a new land: look at (x, z) at once. `cam.floor` is remembered from the last update.
//   cam.resize(w, h)                 the canvas, in CSS pixels. Everything given in pixels is counted from its top left corner.
//   cam.update(dt, floorAt, k)       every frame. floorAt(x, z) is the height of the land; k is 0-1 between the last step and this one.
//   cam.see(state, me)               after every step: what happened shakes the view.
//   cam.look(x, z, now)              go there; `now` jumps.        cam.push(right, down)   pan, each -1 to 1, until told otherwise.
//   cam.zoom(by, px, py)             by > 0 is closer, one notch of a wheel is 1. What is under the pointer stays there.
//   cam.turn(by)                     an eighth of a circle for 1.      cam.spin(angle)   straight away, for dragging; cam.settle() ends it.
//   cam.grab(px, py)  cam.drag(px, py, closer, angle)  cam.release()   hold the land and move it, pinch it and twist it.
//   cam.dive(unit, still, age, open)  into its head; open(x, z) says whether that ground is free, so nobody starts out facing a wall.   cam.rise(still)   back up.   `cam.flying` while it lasts, `cam.unit` is who.
//   cam.head(yaw, pitch)             turn the head by these angles; `cam.heading` is where it looks.    cam.aim(on)   look down the sights.
//   cam.ray(px, py) → {o, d}   cam.spot(px, py) → {x, y, z} | null   cam.screen(x, y, z) → {x, y, seen, tile}, tile: how many pixels one tile takes there.
//   cam.shake(n)                     0 to 1.          cam.orbit        a slow turn by itself, in radians a second.
//   cam.still                        less movement was asked for: no shaking, no bobbing, no flights.
// To draw with: mode, x, z, yaw, pitch, dist, eye, view, proj, both, back, aspect, as the plan says; `hidden` is the unit not to draw because we are in it,
// and `fade` (0-1) is how dark the picture should be, for whoever asked for less movement.
// `yaw` is, from above, the side the camera stands on; from a head, the way it faces. `cam.ear` has the way you face in both.
import { UNITS } from './data.js';
import { clamp, invert, lerp, lerpAngle, lookAt, multiply, perspective, smooth, wrap } from './util.js';
import { unitModel } from './units3d.js';
import { grip } from './pose.js';

const RAD = Math.PI / 180;
export const NEAR = 9, FAR = 46;               // tiles from the eye to the middle of the view
const LOW = 38 * RAD, HIGH = 58 * RAD;         // how steeply it looks down, close by and far off
const LENS = 28 * RAD, WIDE = 72 * RAD, SIGHTS = 45 * RAD;
const STEP = Math.PI / 4;                      // one press turns the view by this much
const DOWN = .9, UP = .85, HOP = .55, BLINK = .34;      // seconds: into a head, out of it, from head to head, and the fade instead of all three
const PIXEL = 2;                               // CSS pixels in one fine pixel, until the renderer says (cam.pixel)
const VIEW = 5;                                // tiles of open ground wanted ahead of somebody we step into
const TOP = 12;                                // nothing on the land is higher than this

export const pitchAt = dist => lerp(LOW, HIGH, clamp(Math.log(dist / NEAR) / Math.log(FAR / NEAR), 0, 1) ** .8);
// A narrow window would show too thin a strip of land, so its lens is wider. From a head, very wide windows need a narrower one.
export const skyLens = aspect => 2 * Math.atan(Math.tan(LENS / 2) * clamp((1.25 / aspect) ** .6, 1, 1.55));
export const eyeLens = (aspect, fov = WIDE) => { const t = Math.tan(fov / 2); return 2 * Math.atan(clamp(t, .69 * t / aspect, 1.87 * t / aspect)); };
// How high a unit's eyes are above what it stands on, from the model you see.
export const eyeHeight = (line, age) => { const m = unitModel(line, age); return m ? grip(m).offset[1] : .75; };

// Follow a value the way a weight on a good spring does: no jolt at the start and none at the end. `s` is {v, d}: where it is and how fast it goes.
export function follow(s, to, time, dt) {
    const w = 2 / time, x = w * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x), off = s.v - to, pull = (s.d + w * off) * dt;
    s.d = (s.d - w * pull) * e; s.v = to + (off + pull) * e;
    return s.v;
}
const facing = (yaw, pitch) => [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
const bend = (a, b, c, d, t) => { const u = 1 - t; return [0, 1, 2].map(i => u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i]); };

export function createCamera(size) {
    // The sky view: where it is, where it is going, and what the pointer holds.
    const dist = { v: Math.log(26), d: 0 }, yaw = { v: 0, d: 0 }, at = { x: size / 2, z: size / 2, y: 0 };
    let distTo = dist.v, yawTo = 0, going = null, held = null, vx = 0, vz = 0, loose = false, pushX = 0, pushZ = 0, w = 1, h = 1, fresh = true;
    // The head: who, how high, and where it looks.
    const head = { yaw: 0, pitch: 0, x: 0, y: 0, z: 0, foot: 0, steps: 0, sway: 0, roll: 0, turned: 0, lens: { v: WIDE, d: 0 } };
    let unit = null, tall = .75, aiming = false, swoop = null, trauma = 0, kick = 0, clock = 0, still = false;

    const cam = {
        mode: 'sky', size, x: at.x, z: at.z, yaw: 0, pitch: HIGH, dist: 26, eye: [0, 0, 0], view: null, proj: null, both: null, back: null, aspect: 1, k: 1,
        hidden: 0, fade: 0, orbit: 0, floor: () => 0,
        get still() { return still; }, set still(on) { still = !!on; },
        get flying() { return !!swoop; },
        get unit() { return unit; },
        get heading() { return head.yaw; },
        // Which way you face, and from how far off you listen.
        get ear() { return { x: cam.x, z: cam.z, yaw: cam.mode === 'eyes' ? cam.yaw : wrap(cam.yaw + Math.PI), far: cam.mode === 'eyes' ? 0 : cam.dist }; },

        world(to, x = to / 2, z = to / 2) { cam.size = to; at.x = x; at.z = z; dist.v = distTo = Math.log(26); dist.d = 0; yaw.v = yawTo = yaw.d = 0; swoop = unit = held = null; cam.mode = 'sky'; cam.hidden = cam.fade = 0; cam.look(x, z, true); },
        resize(width, height) { w = Math.max(1, width); h = Math.max(1, height); cam.aspect = w / h; },
        look(x, z, now) {
            const [x0, z0, x1, z1] = bounds();
            held = null; vx = vz = 0; loose = false;
            going = { x: { v: at.x, d: 0 }, z: { v: at.z, d: 0 }, tx: clamp(x, x0, x1), tz: clamp(z, z0, z1) };
            if (now || still) { at.x = going.tx; at.z = going.tz; going = null; fresh = true; }
        },
        push(right, down) { pushX = right; pushZ = down; if (right || down) { going = null; loose = false; } },
        zoom(by, px, py) {
            distTo = clamp(distTo - by * .17, Math.log(NEAR), Math.log(FAR)); going = null;
            if (held?.drag) return;
            held = px === undefined ? null : hold(px, py);
        },
        turn(by) { yawTo = Math.round(yawTo / STEP + by) * STEP; },
        spin(by) { yaw.v += by; yawTo = yaw.v; yaw.d = 0; },
        // Let go near an eighth of a circle and it slips into place.
        settle() { const near = Math.round(yaw.v / STEP) * STEP; yawTo = Math.abs(near - yaw.v) < .11 ? near : yaw.v; },
        grab(px, py) { going = null; vx = vz = 0; loose = false; held = hold(px, py); if (held) { held.drag = true; held.track = []; } },
        drag(px, py, closer = 1, angle = 0) {
            if (!held?.drag) return;
            held.px = px; held.py = py;
            if (closer !== 1) { dist.v = distTo = clamp(dist.v - Math.log(closer), Math.log(NEAR), Math.log(FAR)); dist.d = 0; }
            if (angle) cam.spin(angle);
        },
        // A flick carries on for a moment.
        release() {
            if (!held?.drag) return;
            const t = held.track, a = t[0], b = t[t.length - 1];
            if (!still && a && b && clock - b.t < .05 && b.t - a.t > .02) { const most = Math.exp(dist.v) * 2.2, s = 1 / (b.t - a.t), l = Math.hypot(b.x - a.x, b.z - a.z) * s, c = l > most ? most / l : 1; if (l > 1.5) { vx = (b.x - a.x) * s * c; vz = (b.z - a.z) * s * c; loose = true; } }
            held = null; cam.settle();
        },

        dive(who, calm = still, age = 0, open = () => true) {
            const was = unit ? unit.id : 0, there = pose;
            still = calm; unit = who; tall = eyeHeight(who.line, age); aiming = false; head.lens.v = WIDE; head.lens.d = 0; head.steps = head.sway = head.roll = 0; held = going = null; vx = vz = 0;
            // Somebody busy looks at what they do. Anybody else looks where you were looking, so you know at once where you are.
            const mine = cam.mode === 'eyes' ? head.yaw : wrap(yaw.v + Math.PI);
            // Unless that is straight into a wall: then to the nearest side with some open ground ahead, or the most there is.
            const ahead = a => { let d = .8; while (d < VIEW && open(who.x + Math.sin(a) * d, who.z + Math.cos(a) * d)) d += .4; return d; };
            const free = () => { let best = mine, most = 0; for (const by of [0, .4, -.4, .8, -.8, 1.2, -1.2, 1.6, -1.6, 2, -2, 2.4, -2.4, 2.8, -2.8, Math.PI]) { const d = ahead(mine + by); if (d > most) { most = d; best = wrap(mine + by); } if (d >= VIEW) break; } return best; };
            head.yaw = who.anim === 'idle' ? UNITS[who.line].fly ? mine : free() : who.face; head.pitch = -.05; head.foot = NaN; stand(0);
            swoop = { down: true, t: 0, from: there, lasts: calm ? BLINK : was ? HOP : DOWN, x: cam.x, z: cam.z, id: was };
        },
        rise(calm = still) {
            if (!unit) return;
            still = calm;
            at.x = head.x; at.z = head.z; const [x0, z0, x1, z1] = bounds(); at.x = clamp(at.x, x0, x1); at.z = clamp(at.z, z0, z1); fresh = true;
            swoop = { down: false, t: 0, from: pose, lasts: calm ? BLINK : UP, x: cam.x, z: cam.z, id: unit.id };
            unit = null; aiming = false;
        },
        head(dyaw, dpitch) { head.yaw = wrap(head.yaw + dyaw); head.pitch = clamp(head.pitch + dpitch, -1.35, 1.35); head.turned += dyaw; },
        aim(on) { aiming = on && !!unit; },
        shake(n) { trauma = Math.min(1, trauma + n); },
        see(state, me) {
            const { sight } = state.players[me], near = e => { const d = Math.hypot(e.x - cam.x, e.z - cam.z); return cam.mode === 'eyes' ? Math.max(0, 1 - d / 11) : Math.max(0, 1 - d / (cam.dist * .7)) * .6; };
            for (const e of state.events) {
                const mine = unit && e.id === unit.id;
                if (e.type === 'land' && e.splash) cam.shake(near(e) * .55);
                else if (e.type === 'razed' && sight[Math.floor(e.z) * state.size + Math.floor(e.x)] === 2) cam.shake(near(e) * (.3 + e.size * .13));
                else if (e.type === 'hurt' && mine) cam.shake(.3);
                else if (e.type === 'shot' && mine) { const heavy = UNITS[e.line]?.class === 'siege'; cam.shake(heavy ? .5 : .13); kick += heavy ? .05 : .014; }
                else if (e.type === 'blow' && mine) cam.shake(.18);
                else if (e.type === 'aged' && unit && e.p === me) tall = eyeHeight(unit.line, e.age);
            }
        },

        update(dt, floorAt, k = 1) {
            dt = clamp(dt, 0, .1); clock += dt; cam.floor = floorAt; cam.k = k;
            hover(dt);
            if (unit) stand(dt);
            trauma = Math.max(0, trauma - dt * 1.7); kick *= Math.exp(-dt * 11);
            let p = unit ? lookOut() : above();
            if (swoop) p = fly(p, dt);
            else { cam.mode = unit ? 'eyes' : 'sky'; cam.hidden = unit ? unit.id : 0; cam.fade = 0; cam.x = unit ? head.x : at.sx; cam.z = unit ? head.z : at.sz; }
            pose = p;
            show(p);
        },

        // From the eye through a point of the canvas, the middle if none is given.
        ray(px = w / 2, py = h / 2) {
            const v = cam.view, a = (px / w * 2 - 1) / cam.proj[0], b = (1 - py / h * 2) / cam.proj[5], d = [0, 1, 2].map(i => v[i * 4] * a + v[i * 4 + 1] * b - v[i * 4 + 2]), l = Math.hypot(...d);
            return { o: cam.eye, d: d.map(c => c / l) };
        },
        // Where the land is under a point of the canvas, also beyond its edge; null for the sky.
        spot(px, py) { return strike(cam.ray(px, py), cam.floor); },
        screen(x, y, z) {
            const m = cam.both, l = m[3] * x + m[7] * y + m[11] * z + m[15];
            if (l < 1e-4) return { x: -1e4, y: -1e4, seen: false, tile: 0 };
            const px = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / l * .5 + .5) * w, py = (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / l * .5) * h;
            return { x: px, y: py, seen: px >= 0 && py >= 0 && px <= w && py <= h, tile: cam.proj[5] * h / 2 / l };
        }
    };
    let pose = null;

    /* ---------- from above ---------- */

    // From the point looked at to the eye, one tile long.
    const back = (y, p) => [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)];
    // The way from the eye through a point of the canvas, for a view that isn't shown yet.
    const through = (px, py, y = yaw.v, p = pitchAt(Math.exp(dist.v))) => {
        const t = Math.tan(skyLens(cam.aspect) / 2), a = (px / w * 2 - 1) * t * cam.aspect, b = (1 - py / h * 2) * t, s = Math.sin(y), c = Math.cos(y), u = Math.sin(p), v = Math.cos(p);
        return [c * a - s * u * b - s * v, v * b - u, -s * a - c * u * b - c * v];
    };
    // Where the middle of the view may go: some room beyond the edge of the world, so its corners can be worked in, but never a screen full of nothing. More at
    // the foot of the screen, where the orders lie over the land.
    const bounds = () => {
        const d = Math.exp(dist.v), b = back(yaw.v, pitchAt(d)), out = [Infinity, Infinity, -Infinity, -Infinity];
        for (const [px, py] of [[.2, .16], [.8, .16], [.22, .76], [.78, .76]]) {
            const r = through(px * w, py * h), t = b[1] * d / -r[1], x = b[0] * d + r[0] * t, z = b[2] * d + r[2] * t;
            out[0] = Math.min(out[0], x); out[1] = Math.min(out[1], z); out[2] = Math.max(out[2], x); out[3] = Math.max(out[3], z);
        }
        const x0 = -out[0], x1 = cam.size - out[2], z0 = -out[1], z1 = cam.size - out[3], mid = cam.size / 2;
        return [x0 > x1 ? mid : x0, z0 > z1 ? mid : z0, x0 > x1 ? mid : x1, z0 > z1 ? mid : z1];
    };
    const hold = (px, py) => { const s = cam.view && cam.mode === 'sky' && cam.spot(px, py); return s ? { ...s, px, py, drag: false } : null; };

    function hover(dt) {
        if (still) { dist.v = distTo; yaw.v = yawTo; }
        if (Math.abs(follow(dist, distTo, .16, dt) - distTo) < .0006 && Math.abs(dist.d) < .01) { dist.v = distTo; dist.d = 0; if (held && !held.drag) held = null; }
        if (cam.orbit) { yaw.v += cam.orbit * dt; yawTo = yaw.v; }
        if (Math.abs(follow(yaw, yawTo, .24, dt) - yawTo) < .0006 && Math.abs(yaw.d) < .01) { yaw.v = yawTo; yaw.d = 0; if (Math.abs(yaw.v) > 7) yaw.v = yawTo = wrap(yaw.v); }
        const d = Math.exp(dist.v), p = pitchAt(d), s = Math.sin(yaw.v), c = Math.cos(yaw.v), b = back(yaw.v, p);

        // Pan: keys and edges ask for a speed, and it is taken up and let go of softly. The further off, the faster.
        const l = Math.max(1, Math.hypot(pushX, pushZ)), speed = d * .95, wx = (pushX * c + pushZ * s) / l * speed, wz = (-pushX * s + pushZ * c) / l * speed, ease = 1 - Math.exp(-dt * (loose ? 3.6 : pushX || pushZ ? 11 : 14));
        vx += (wx - vx) * ease; vz += (wz - vz) * ease;
        if (!pushX && !pushZ && Math.hypot(vx, vz) < d * .004) { vx = vz = 0; loose = false; }
        if (going) {
            at.x = follow(going.x, going.tx, .26, dt); at.z = follow(going.z, going.tz, .26, dt);
            if (Math.hypot(at.x - going.tx, at.z - going.tz) < .01) { at.x = going.tx; at.z = going.tz; going = null; }
        } else { at.x += vx * dt; at.z += vz * dt; if (held && !held.drag) { held.x += vx * dt; held.z += vz * dt; } }

        // The view rides over hills on the average of the land in its middle.
        const wide = d * .09, floor = (cam.floor(at.x, at.z) * 2 + cam.floor(at.x + wide, at.z) + cam.floor(at.x - wide, at.z) + cam.floor(at.x, at.z + wide) + cam.floor(at.x, at.z - wide)) / 6, level = Math.max(0, floor);
        at.y = fresh ? level : lerp(at.y, level, 1 - Math.exp(-dt * 5)); if (Math.abs(at.y - level) < .004) at.y = level;
        fresh = false;

        // What the pointer holds stays under the pointer.
        if (held) {
            const r = through(held.px, held.py), t = (held.y - at.y - b[1] * d) / r[1];
            if (t > 0) { at.x = held.x - b[0] * d - r[0] * t; at.z = held.z - b[2] * d - r[2] * t; }
            if (held.drag) { held.track.push({ t: clock, x: at.x, z: at.z }); while (clock - held.track[0].t > .09) held.track.shift(); }
        }
        // Past the edge the land pulls back: a little give while it is dragged, and none after.
        const [x0, z0, x1, z1] = bounds(), cx = clamp(at.x, x0, x1), cz = clamp(at.z, z0, z1), give = held?.drag ? .25 : Math.exp(-dt * 13);
        if (at.x !== cx) { at.x = Math.abs(at.x - cx) < .004 ? cx : cx + (at.x - cx) * give; if (!held?.drag) vx = 0; }
        if (at.z !== cz) { at.z = Math.abs(at.z - cz) < .004 ? cz : cz + (at.z - cz) * give; if (!held?.drag) vz = 0; }

        // Moving slowly, the view goes by whole fine pixels, so the land doesn't shimmer. Any faster and it moves as smoothly as it can.
        const dot = 2 * d * Math.tan(skyLens(cam.aspect) / 2) / h * (cam.pixel || PIXEL), fast = Math.hypot(at.x - (at.wx ?? at.x), at.z - (at.wz ?? at.z)) > dot * .45, calm = !fast && yaw.v === at.wy && dist.v === distTo;
        at.wx = at.x; at.wz = at.z; at.wy = yaw.v; at.sx = at.x; at.sz = at.z;
        if (calm) { const a = Math.round((at.x * c - at.z * s) / dot) * dot, e = dot / Math.sin(p), f = Math.round((at.x * s + at.z * c) / e) * e; at.sx = a * c + f * s; at.sz = f * c - a * s; }
        cam.dist = d;
        if (cam.mode === 'sky') { cam.yaw = wrap(yaw.v); cam.pitch = p; }
    }
    const above = () => {
        const d = Math.exp(dist.v), p = pitchAt(d), b = back(yaw.v, p), eye = [at.sx + b[0] * d, at.y + b[1] * d, at.sz + b[2] * d];
        eye[1] = Math.max(eye[1], cam.floor(eye[0], eye[2]) + 1.5);
        return { eye, yaw: wrap(yaw.v + Math.PI), pitch: -p, fov: skyLens(cam.aspect), near: d * .14, far: d * 3 + 60, roll: 0, jolt: d * .006 };
    };

    /* ---------- out of somebody's head ---------- */

    // Where the head is now, with the step it is taking.
    function stand(dt) {
        const u = unit, def = UNITS[u.line], air = def.fly || 0, k = cam.k, x = lerp(u.px, u.x, k), z = lerp(u.pz, u.z, k), land = air ? Math.max(cam.floor(x, z), 0) + air : cam.floor(x, z), moved = dt ? Math.hypot(x - head.x, z - head.z) : 0;
        head.x = x; head.z = z;
        head.foot = Number.isNaN(head.foot) ? land : lerp(head.foot, land, 1 - Math.exp(-dt * (air ? 2.5 : 13)));
        // Feet bob, hooves pitch, wheels tremble and wings bank.
        const [stride, up, side] = air ? [9, .05, .05] : def.class === 'siege' ? [1.6, .012, .01] : def.class === 'fast' ? [2.2, tall > 1.2 ? .055 : .012, .006] : [1.5, .026, .014];
        if (moved < 1) head.steps = (head.steps + (air ? dt * .9 : moved) / stride * Math.PI * 2) % (Math.PI * 200);
        const pace = air ? 1 : dt ? clamp(moved / dt / 2, 0, 1) : 0;
        head.sway += (pace - head.sway) * (1 - Math.exp(-dt * 9));
        const spin = dt ? clamp(head.turned / dt, -4, 4) : 0; head.turned = 0;
        head.roll += ((air ? -spin * .11 : -spin * .004) - head.roll) * (1 - Math.exp(-dt * (air ? 4 : 10)));
        const live = still ? 0 : head.sway;
        head.bob = Math.abs(Math.sin(head.steps)) * up * live; head.lean = Math.sin(head.steps) * side * live;
        head.y = head.foot + tall;
        follow(head.lens, aiming ? SIGHTS : WIDE, still ? .02 : .13, dt);
    }
    const lookOut = () => {
        const right = [-Math.cos(head.yaw), Math.sin(head.yaw)], pitch = clamp(head.pitch + (still ? 0 : kick), -1.4, 1.4), eye = [head.x + right[0] * head.lean, Math.max(head.y + head.bob, cam.floor(head.x, head.z) + .3), head.z + right[1] * head.lean];
        return { eye, yaw: head.yaw, pitch, fov: eyeLens(cam.aspect, head.lens.v), near: .03, far: 220, roll: still ? 0 : head.roll + head.lean * .35, jolt: .012 };
    };

    /* ---------- the swoop ---------- */

    function fly(to, dt) {
        const s = swoop, from = s.from || to, t = s.t = Math.min(1, s.t + dt / s.lasts), done = t >= 1;
        if (done) swoop = null;
        if (still) {
            // No flight: it goes dark for a moment, and there you are.
            const over = t >= .5, who = over ? unit ? unit.id : 0 : s.id;
            cam.fade = done ? 0 : 1 - Math.abs(t * 2 - 1); cam.mode = who ? 'eyes' : 'sky'; cam.hidden = who;
            if (over) { cam.x = unit ? head.x : at.sx; cam.z = unit ? head.z : at.sz; }
            return over ? to : from;
        }
        // Down: gather, fall, and level out behind the shoulder. Up: straight out and away, slowing towards the top.
        const go = s.down ? 1 - (1 - t ** 1.7) ** 2.5 : smooth(1 - (1 - t) ** 1.9), a = from.eye, b = to.eye, ahead = facing(s.down ? to.yaw : from.yaw, 0), gap = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), off = Math.min(2.4, gap * .3);
        const by = s.down ? [b[0] - ahead[0] * off, b[1] + off * .28, b[2] - ahead[2] * off] : [a[0] - ahead[0] * off, a[1] + off * .9, a[2] - ahead[2] * off];
        const mid = s.down ? [lerp(a[0], by[0], .4), lerp(a[1], by[1], .72), lerp(a[2], by[2], .4)] : [lerp(by[0], b[0], .45), lerp(by[1], b[1], .8), lerp(by[2], b[2], .45)];
        const eye = s.down ? bend(a, mid, by, b, go) : bend(a, by, mid, b, go);
        eye[1] = Math.max(eye[1], cam.floor(eye[0], eye[2]) + .4);
        // Keep the unit in sight on the way, and look where it looks by the time we are inside.
        const f = facing(to.yaw, to.pitch), goal = s.down ? [b[0] + f[0] * 5 * go - eye[0], b[1] + f[1] * 5 * go - eye[1], b[2] + f[2] * 5 * go - eye[2]] : f, turnBy = smooth(t * (s.down ? 1.7 : 1.35));
        const yawNow = lerpAngle(from.yaw, Math.atan2(goal[0], goal[2]), turnBy), pitchNow = lerp(from.pitch, Math.atan2(goal[1], Math.hypot(goal[0], goal[2])), turnBy), near = Math.hypot(eye[0] - (s.down ? b[0] : a[0]), eye[1] - (s.down ? b[1] : a[1]), eye[2] - (s.down ? b[2] : a[2]));
        // Who we leave or enter is drawn until we are at their shoulder.
        const left = Math.hypot(eye[0] - a[0], eye[1] - a[1], eye[2] - a[2]) < .8, inside = s.down && near < .8;
        cam.mode = (s.down ? s.id || go > .42 : go < .3) ? 'eyes' : 'sky'; cam.hidden = inside ? unit.id : left ? s.id : 0; cam.fade = 0;
        const [x, z] = unit ? [head.x, head.z] : [at.sx, at.sz]; cam.x = lerp(s.x, x, go); cam.z = lerp(s.z, z, go);
        if (done) { cam.mode = unit ? 'eyes' : 'sky'; cam.hidden = unit ? unit.id : 0; }
        return { eye, yaw: yawNow, pitch: pitchNow, fov: lerp(from.fov, to.fov, smooth(go)) + Math.sin(Math.PI * go) * (gap > 4 ? .2 : .06), near: clamp(near * .14, .03, 6), far: Math.max(from.far, to.far), roll: lerp(from.roll, to.roll, go) + Math.sin(Math.PI * go) * clamp(wrap(to.yaw - from.yaw), -1, 1) * -.09, jolt: 0 };
    }

    function show(p) {
        const j = still ? 0 : trauma * trauma, n = i => Math.sin(clock * (31 + i * 7.3) + i * 2.1) * .6 + Math.sin(clock * (57 + i * 5.1) + i) * .4;
        const y = p.yaw + n(0) * j * p.jolt * 2.4, pitch = p.pitch + n(1) * j * p.jolt * 2.4, roll = p.roll + n(2) * j * p.jolt * 2, f = facing(y, pitch), e = p.eye;
        // Up leans with the roll: `side` is what lies to the right.
        const side = [-Math.cos(y), 0, Math.sin(y)], up = roll ? [side[0] * Math.sin(roll), Math.cos(roll), side[2] * Math.sin(roll)] : [0, 1, 0];
        cam.eye = e; cam.view = lookAt(e, [e[0] + f[0], e[1] + f[1], e[2] + f[2]], up); cam.proj = perspective(p.fov, cam.aspect, p.near, p.far); cam.both = multiply(cam.proj, cam.view); cam.back = invert(cam.both) || cam.back;
        if (cam.mode === 'eyes') { cam.yaw = p.yaw; cam.pitch = p.pitch; }
    }

    cam.resize(1280, 720); cam.update(0, cam.floor);
    return cam;
}

// Walk along a ray until it goes into the land, then close in on where. The land is cut into steps, so nothing short of walking will do.
export function strike({ o, d }, floor, far = 400) {
    if (d[1] > -.005 && o[1] > TOP) return null;
    const flat = Math.hypot(d[0], d[2]) || 1e-6, step = Math.min(.12 / flat, .25);
    let t = o[1] > TOP ? (TOP - o[1]) / d[1] : 0;
    const under = s => o[1] + d[1] * s <= floor(o[0] + d[0] * s, o[2] + d[2] * s);
    for (let a = t; t < far; a = t, t += step) {
        if (under(t)) {
            let b = t;
            for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (under(m)) b = m; else a = m; }
            return { x: o[0] + d[0] * b, y: o[1] + d[1] * b, z: o[2] + d[2] * b, t: b };
        }
        if (d[1] > 0 && o[1] + d[1] * t > TOP) return null;
    }
    return null;
}
