// Two things a version may ask for: warm light at a place, and lines on the ground between places.
//
//   const g = createSigns(K, { px, solid, scene })      g.glow(name, spot, 0..1, colour)      g.path(key, a, b, 'open' | 'shut' | 'sick' | 'helped' | 'none', ways)      g.step(dt, view, now)
import { Lot, model } from '../../fire/view/stock.js';
import * as THREE from '../../fire/lib/three.js';
import { hash } from '../../fire/sim/rng.js';

const MARK = { open: ['so_step', [1.0, .90, .62]], shut: ['so_bar', [.80, .86, .95]], sick: ['so_blot', [.95, .16, .10]], helped: ['so_arrow', [.62, 1.0, .20]] };
export function createSigns(K, { px, solid, scene }) {
    const group = new THREE.Group(), glows = new Map(), paths = new Map(), route = new Int32Array(420), lots = {}, embers = new Lot(model('so_embers'), solid, 8); group.add(embers.mesh); scene.add(group); let stale = false;
    // What a wall hides shines through it, in dots.
    for (const k in MARK) { const [name, c] = MARK[k], see = px.solid({ ghost: true }); see.userData.shade = null; see.depthFunc = THREE.GreaterDepth; see.depthWrite = false; see.uniforms.uGhostColor.value.set(...c); const l = lots[k] = new Lot(model(name), solid, 64), twin = new THREE.Mesh(l.mesh.geometry, see); twin.frustumCulled = twin.matrixAutoUpdate = false; group.add(l.mesh, twin); l.twin = twin; }
    function glow(name, p, k, colour) { let g = glows.get(name); if (!g) glows.set(name, g = { k: 0 }); g.x = p.x + (p.gx ?? 0); g.z = p.z; g.h = p.h || 1; g.to = Math.max(0, Math.min(1, k)); g.c = colour ? typeof colour === 'string' ? [1, 3, 5].map(i => (parseInt(colour.slice(i, i + 2), 16) / 255) ** 2 * 1.9) : colour : [1.95, 1.05, .42]; }
    function path(key, a, b, state, ways) { const old = paths.get(key); if (state === 'none' || !MARK[state]) { if (old) { paths.delete(key); stale = true; } return; } if (old?.state === state) return; if (old) { old.state = state; stale = true; return; } const off = (hash(key.length * 7, key.charCodeAt(0) * 31 + key.charCodeAt(key.length - 1)) - .5) * .5; paths.set(key, trace({ state, a, b, ways, off })); stale = true; }
    function trace(p) { const { a, b, ways } = p, n = ways.route(ways.node(a.x, a.z), ways.node(b.x, b.z), route); p.pts = []; for (let i = 0; i < n; i++) p.pts.push([ways.x[route[i]], ways.z[route[i]]]); return p; }
    // A new era has new ways, and some places have moved: what is there follows. find(name) → the place as it is now
    function relay(find) { for (const [key, p] of paths) { const [a, b] = key.split('|'); p.a = find(a) || p.a; p.b = find(b) || p.b; trace(p); stale = true; } for (const [name, g] of glows) { const p = typeof name === 'string' && find(name); if (p) { g.x = p.x + (p.gx ?? 0); g.z = p.z; g.h = p.h || 1; } } }
    function lay(view) {
        for (const k in lots) lots[k].clear(); for (const p of paths.values()) { const l = lots[p.state], c = MARK[p.state][1], gap = { open: .52, shut: .62, sick: .42, helped: .60 }[p.state]; let left = .3; for (let i = 1; i < p.pts.length; i++) { const [ax, az] = p.pts[i - 1], [bx, bz] = p.pts[i], dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz); if (d < .01) continue; while (left <= d) { const x = ax + dx * left / d - dz / d * p.off, z = az + dz * left / d + dx / d * p.off; l.add(x, Math.max(0, K.ground.y(x, z)) + .03, z, Math.atan2(dx, dz), big, 1, hash(i, 3), 0, c[0], c[1], c[2], 0); left += gap * big; } left -= d; } } for (const k in lots) { lots[k].cull(view); lots[k].twin.geometry = lots[k].mesh.geometry; lots[k].twin.visible = lots[k].mesh.visible; }
    }
    let sawX = 1e9, sawZ = 0, sawK = 0; let big = 1; function step(dt, view, now, zoom = 13) { const b = Math.round(Math.max(1.05, Math.min(1.9, 17 / zoom)) * 5) / 5; if (b !== big) { big = b; stale = stale || paths.size > 0; }
        if (paths.size || stale) { const moved = Math.abs(view.x - sawX) + Math.abs(view.z - sawZ) + Math.abs(view.w - sawK); if (stale || moved > 1.2) { stale = false; sawX = view.x; sawZ = view.z; sawK = view.w; lay(view); } }
        if (!glows.size && !embers.shown) return; embers.clear(); for (const [name, g] of glows) { g.k += (g.to - g.k) * Math.min(1, dt * 2.6); if (g.to === 0 && g.k < .01) { glows.delete(name); continue; } const y = Math.max(0, K.ground.y(g.x, g.z)), f = now.still ? 1 : 1 + .05 * Math.sin(now.time * 6 + g.x) + .04 * Math.sin(now.time * 9.7 + g.z), k = g.k * f * (1.25 - now.night * .35); K.shine(g.x, y + g.h * .5 + .7, g.z, 3.6 + g.k * 4.2, g.c[0] * k, g.c[1] * k, g.c[2] * k); embers.add(g.x, y, g.z, g.x, .5 + g.k * 1.05, 1, .5, 0, 1, 1, 1, 1); if (Math.random() < dt * g.k * 3 && !now.still) K.fx.spark(g.x, y + .4, g.z, 1); } embers.all();
    }
    return { glow, path, relay, step, clear() { glows.clear(); paths.clear(); stale = true; }, dispose() { for (const k in lots) lots[k].dispose(); embers.dispose(); } };
}
