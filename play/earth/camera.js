// The eye over the planet. It always looks at a spot on the ground, from a distance: straight down from space, at a slant near the ground.
//
// const cam = createCamera({ shared, bend });  cam.ground = place => height drawn there, in tiles (set once there is land)
//   cam.f  the spot looked at   cam.dist  tiles from it   cam.head  where up on the screen points, radians from north   cam.near  0 in space … 1 at the ground
//   cam.look(place, dist, now)  cam.zoom(steps, x, y)  cam.grab(x, y) / cam.drag(x, y) / cam.release()  cam.turn(dHead, dPitch)  cam.push(x, y) a steady pan
//   cam.ride(() => ({ place, way, up }) | null)   beside something that moves, until ride(null)
import * as THREE from './lib/three.js';
import { R, TAU, between, clamp, heading, latOf, lerp, lonOf, place, smooth, walk } from './globe.js';

export const NEAREST = .9, FURTHEST = 720;
const EDGE = 84;                                                    // degrees north or south the middle of the screen may go
const wrap = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI, turnTo = lon => ((lon + 180) % 360 + 360) % 360 - 180;
// How much of the planet's curve is left at a distance, and how steeply the eye looks down.
export const curveAt = d => lerp(.1, 1, smooth(Math.log(d / 9) / Math.log(200 / 9)));
export const pitchAt = d => lerp(.80, 1.553, smooth(Math.log(d / 26) / Math.log(230 / 26)));

export function createCamera({ shared, bend }) {
    const eye = new THREE.PerspectiveCamera(36, 1, .05, 2000), ray = new THREE.Raycaster(), spot = new THREE.Vector2(), v = new THREE.Vector3(), up = new THREE.Vector3(), fwd = new THREE.Vector3();
    let w = 1, h = 1, lat = 25, lon = 10, distTo = FURTHEST, headTo = 0, tilt = 0, tiltTo = 0, floor = 0, riding = null, rideHead = 0, fly = null, spin = [0, 0], held = null, push = [0, 0];
    const cam = {
        eye, f: place(lat, lon), dist: FURTHEST, head: 0, pitch: 1.55, near: 0, moved: true, ground: () => 0, riding: false,
        get lat() { return lat; }, get lon() { return lon; },
        resize(width, height) { w = Math.max(1, width); h = Math.max(1, height); eye.aspect = w / h; eye.fov = w < h ? 46 : 36; eye.updateProjectionMatrix(); cam.moved = true; },
        look(p, dist = distTo, now = false) {
            const to = { lat: clamp(latOf(p), -EDGE, EDGE), lon: lonOf(p), dist: clamp(dist, NEAREST, FURTHEST) }; cam.ride(null); spin = [0, 0];
            if (now) { lat = to.lat; lon = to.lon; cam.dist = distTo = to.dist; fly = null; return; }
            // Far trips go up and over, near ones slide.
            const a = place(lat, lon), b = place(to.lat, to.lon), way = Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1)) * R;
            fly = { a, b, from: cam.dist, to: to.dist, top: Math.max(cam.dist, to.dist, Math.min(420, way * 1.1)), t: 0, lasts: clamp(.45 + way / 190 + Math.abs(Math.log(cam.dist / to.dist)) * .18, .5, 2.6) }; distTo = to.dist;
        },
        // One step is one notch of the wheel. What lies under the pointer stays under it.
        zoom(steps, x = w / 2, y = h / 2) { fly = null; const was = riding ? null : cam.under(x, y); distTo = clamp(distTo * Math.exp(steps * .16), riding ? .7 : NEAREST, riding ? 12 : FURTHEST); if (was) held = { p: was, x, y, soft: true }; },
        zoomTo(dist, x = w / 2, y = h / 2) { cam.zoom(Math.log(clamp(dist, NEAREST, FURTHEST) / distTo) / .16, x, y); },
        grab(x, y) { fly = null; spin = [0, 0]; const p = cam.under(x, y); held = p && { p, x, y }; return !!p; },
        drag(x, y) { if (held) { held.x = x; held.y = y; } },
        release() { held = null; },
        turn(dHead, dPitch = 0) { if (riding) rideHead += dHead; else headTo = wrap(headTo + dHead); tiltTo = clamp(tiltTo + dPitch, -.75, .75); cam.moved = true; },
        northUp() { headTo = 0; tiltTo = 0; },
        push(x, y) { push[0] = x; push[1] = y; if (x || y) fly = null; },
        ride(get) { if (get && !riding) { cam.back = { p: place(lat, lon), dist: distTo }; distTo = 2.6; rideHead = 0; tiltTo = 0; fly = null; held = null; } else if (!get && riding && cam.back) { distTo = Math.max(9, Math.min(cam.back.dist, 40)); tiltTo = 0; } riding = get; cam.riding = !!get; },
        ray(x, y) { spot.set(x / w * 2 - 1, 1 - y / h * 2); ray.setFromCamera(spot, eye); return ray.ray; },
        // The place at sea level (or at the height of the land in the middle) under a point of the screen, or null for the sky.
        under(x, y, alt = floor) {
            const { origin: o, direction: d } = cam.ray(x, y), q = R / bend.k, c = [-bend.f[0] * q, -bend.f[1] * q, -bend.f[2] * q], r = q + alt;
            const a = o.x - c[0], b = o.y - c[1], e = o.z - c[2], half = a * d.x + b * d.y + e * d.z, s = half * half - (a * a + b * b + e * e - r * r);
            if (s < 0) return null; const t = -half - Math.sqrt(s); if (t < 0) return null;
            return bend.back(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t).p;
        },
        // Where a place is on the screen, in pixels. `seen` is false behind the planet or outside the frame.
        screen(p, alt = 0) {
            const n = bend.point(p, alt, v), toEye = (eye.position.x - v.x) * n[0] + (eye.position.y - v.y) * n[1] + (eye.position.z - v.z) * n[2], away = v.distanceTo(eye.position);
            v.project(eye); return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h, away, seen: v.z < 1 && toEye > 0 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 };
        },
        update(dt) {
            const before = `${lat.toFixed(5)} ${lon.toFixed(5)} ${cam.dist.toFixed(4)} ${cam.head.toFixed(4)} ${tilt.toFixed(4)}`, ease = 1 - Math.exp(-dt * 11), target = riding && riding();
            if (riding && !target) cam.ride(null);
            if (fly) {
                fly.t = Math.min(1, fly.t + dt / fly.lasts); const s = smooth(fly.t), p = between(fly.a, fly.b, s), base = Math.exp(lerp(Math.log(fly.from), Math.log(fly.to), s)), hump = Math.log(fly.top / Math.max(fly.from, fly.to));
                lat = clamp(latOf(p), -EDGE, EDGE); lon = lonOf(p); cam.dist = base * Math.exp(hump * Math.sin(Math.PI * s)); if (fly.t === 1) { fly = null; cam.dist = distTo; }
            } else cam.dist = Math.exp(lerp(Math.log(cam.dist), Math.log(distTo), ease));
            if (target) { const p = target.place, m = 1 - Math.exp(-dt * 7); lat = lerp(lat, latOf(p), m); lon = turnTo(lon + turnTo(lonOf(p) - lon) * m); headTo = wrap(target.head + rideHead); }
            cam.head = wrap(cam.head + wrap(headTo - cam.head) * (target ? 1 - Math.exp(-dt * 4) : ease)); tilt = lerp(tilt, tiltTo, ease);
            if (push[0] || push[1]) { const p = walk(place(lat, lon), heading(place(lat, lon), cam.head + Math.atan2(push[0], push[1])), Math.hypot(...push) * cam.dist * .85 * dt); lat = clamp(latOf(p), -EDGE, EDGE); lon = lonOf(p); }
            set();
            if (held && !target) {
                const a = lat, b = lon;
                for (let i = 0; i < 4; i++) {
                    const p = cam.under(held.x, held.y); if (!p) break;
                    const dy = latOf(held.p) - latOf(p), dx = turnTo(lonOf(held.p) - lonOf(p)); if (Math.abs(dx) + Math.abs(dy) < 1e-5) break;
                    lat = clamp(lat + clamp(dy, -20, 20), -EDGE, EDGE); lon = turnTo(lon + clamp(dx, -30, 30)); set();
                }
                if (held.soft) { if (Math.abs(Math.log(cam.dist / distTo)) < .002) held = null; } else if (dt > 0) { const m = .35; spin = [lerp(spin[0], clamp((lat - a) / dt, -240, 240), m), lerp(spin[1], clamp(turnTo(lon - b) / dt, -400, 400), m)]; }
            } else if (Math.abs(spin[0]) + Math.abs(spin[1]) > .01 && !target) { lat = clamp(lat + spin[0] * dt, -EDGE, EDGE); lon = turnTo(lon + spin[1] * dt); const m = Math.exp(-dt * 3.6); spin[0] *= m; spin[1] *= m; set(); }
            cam.moved = before !== `${lat.toFixed(5)} ${lon.toFixed(5)} ${cam.dist.toFixed(4)} ${cam.head.toFixed(4)} ${tilt.toFixed(4)}`;
        },
        // For whoever wants to leave no trail: a stop to every glide.
        still() { spin = [0, 0]; fly = null; held = null; cam.dist = distTo; cam.head = headTo; tilt = tiltTo; }
    };
    function set() {
        cam.f = place(lat, lon); bend.set(cam.f, curveAt(cam.dist)); cam.near = 1 - smooth(Math.log(cam.dist / 12) / Math.log(300 / 12)); floor = cam.ground(cam.f) || 0;
        const steep = pitchAt(cam.dist), flat = riding ? .2 : .3; cam.pitch = clamp(riding ? .26 - tilt : steep - tilt * (1 - smooth(Math.log(cam.dist / 120) / Math.log(400 / 120))), flat, 1.553);
        const f = cam.f, along = heading(f, cam.head), s = Math.sin(cam.pitch), c = Math.cos(cam.pitch), d = cam.dist;
        up.set(...f); fwd.set(...along); eye.position.copy(up).multiplyScalar(floor + (riding ? .12 : 0) + s * d).addScaledVector(fwd, -c * d);
        // Never under a hill.
        const under = bend.back(eye.position.x, eye.position.y, eye.position.z), least = cam.ground(under.p) + Math.min(.25, d * .12); if (under.alt < least) eye.position.addScaledVector(up, least - under.alt);
        eye.up.copy(up).multiplyScalar(c).addScaledVector(fwd, s); v.copy(up).multiplyScalar(floor + (riding ? .12 : 0)); eye.lookAt(v);
        eye.near = clamp(d * .03, .03, 60); eye.far = Math.max(400, d * 1.4 + 2 * R * Math.min(1, 1 / bend.k * .45)); eye.updateProjectionMatrix(); eye.updateMatrixWorld();
        if (shared) { shared.uFocus.value.set(...f); shared.uCurve.value = bend.k; shared.uEye?.value.copy(eye.position); if (shared.uNear) shared.uNear.value = cam.near; }
    }
    return cam;
}
