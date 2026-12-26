// Cities on the ground: takes the plan of one (places-plan.js), stands its buildings and trees on the land in chunks of a few streets, and paints the ground between
// them: streets, yards, lawns, car parks, and the roofs as well, so that from far off, when the houses are left out, the picture still shows them.
import * as THREE from './lib/three.js';
import { R, cellAt, cellPoint, cross, dot, north, unit } from './globe.js';
import { STYLES, dice, planCity, radiusOf, styleOf } from './places-plan.js';
import { STANDS } from './places-shapes.js';
import { T, groundPaint } from './places-paint.js';
import { onPlanet } from './shared.js';
import { joined, ribbon } from './places-kit.js';

const { sin, cos, min, max, floor, hypot, abs, PI, round, sqrt } = Math, CHUNK = 1.7;
const rgb = (c, k = 1) => [min(255, (c >> 16) * k), min(255, (c >> 8 & 255) * k), min(255, (c & 255) * k)], css = (c, k = 1, a = 1) => { const [r, g, b] = rgb(c, k); return `rgba(${r | 0},${g | 0},${b | 0},${a})`; };

// Which trees grow at a place: warmth of the year in degrees, how dry it is (0 to 1), and a random number. `town` leaves out what nobody plants in a street.
export function treeFor(warm, dry, lat, r, r2, town = false) {
    if (warm > 21) { if (dry > .62) return r < (town ? .55 : .12) ? T.palm : r < .5 ? T.acacia : T.shrub; if (dry > .3) return r < .52 ? T.acacia : r < .72 ? T.shrub : r < .86 ? T.jungle : T.palm; return r < (town ? .34 : .13) ? T.palm : T.jungle; }
    if (warm > 16.5 || warm > 12.5 && dry > .3) { if (dry > .55) return r < .4 ? T.shrub : r < .62 ? T.pine : r < .84 ? T.poplar : T.palm; return r < .34 ? T.oak : r < .56 ? T.pine : r < .72 ? T.poplar : r < .9 ? T.birch : T.jungle; }
    if (warm > 4) return r < .42 ? T.oak : r < .66 ? T.birch : r < .8 ? T.spruce : r < .92 ? T.pine : T.poplar;
    if (town) return r < .5 ? T.birch : r < .75 ? T.poplar : r < .88 ? T.spruce : T.oak; return r < .62 ? T.spruce : r < .8 ? T.pine : r < .97 ? T.birch : T.poplar;
}

// Copies of one shape being gathered.
export function gather(F) { const f = [], c = []; return { f, c, get n() { return c.length / 8; }, done() { return { f: new Float32Array(f), c: new Uint8Array(c), n: c.length / 8 }; } }; }

// The land round a city as a flat grid of heights, so that nothing has to ask the terrain twice.
function* survey(terrain, C, E, N, half, step) {
    const n = Math.ceil(half * 2 / step) + 1, h = new Float32Array(n * n), s = half * 2 / (n - 1), place = (x, y) => unit([C[0] + (E[0] * x + N[0] * y) / R, C[1] + (E[1] * x + N[1] * y) / R, C[2] + (E[2] * x + N[2] * y) / R]);
    for (let j = 0; j < n; j++) { for (let i = 0; i < n; i++) h[j * n + i] = terrain.heightAt(place(i * s - half, j * s - half)); yield; }
    const at = (x, y) => { const a = min(max((x + half) / s, 0), n - 1.001), b = min(max((y + half) / s, 0), n - 1.001), i = floor(a), j = floor(b), u = a - i, v = b - j, k = j * n + i; return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + n] * (1 - u) + h[k + n + 1] * u) * v; };
    return { n, h, s, half, place, at, ground(x, y) { const a = at(x, y), dx = at(x + s, y) - at(x - s, y), dy = at(x, y + s) - at(x, y - s); return { alt: a, dry: a > .007, steep: hypot(dx, dy) / (2 * s) }; } };
}

// The best stretch of shore for a quay: straight, land behind it and open water in front, on the side where the city's harbour is known to be.
function harbour(land, rad, size, [px, py], others) {
    const l = hypot(px, py) || 1, wet = (x, y) => land.at(x, y) <= .004 ? 1 : 0, step = .16; let best = null, most = .72;
    for (const len of [.55 + .2 * size, .4 + .12 * size]) {
        for (let x = -rad * .95; x < rad * .95; x += step) for (let y = -rad * .95; y < rad * .95; y += step) {
            const r = hypot(x, y); if (r > rad * .95 || r < rad * .22 || others.some(o => hypot(x - o.x, y - o.y) / o.r < r / rad + .25) || wet(x, y) || !(wet(x + step, y) || wet(x - step, y) || wet(x, y + step) || wet(x, y - step))) continue;
            for (let k = 0; k < 24; k++) { const nx = sin(k * PI / 12), ny = cos(k * PI / 12); let s = 0; for (let q = -3; q <= 3; q++) { const u = x + ny * q * len / 3, v = y - nx * q * len / 3; s += wet(u + nx * .3, v + ny * .3) + wet(u + nx * .6, v + ny * .6) + 1 - wet(u - nx * .34, v - ny * .34); } s = s / 21 + (x * px + y * py) / (r * l) * .12 - abs(r / rad - .55) * .12; if (s > most) { most = s; best = { x, y, nx, ny, len }; } }
        }
        if (best) break;
    }
    if (best) { let h = 0; for (let q = -3; q <= 3; q++) for (const d of [.05, .2, .38]) h = max(h, land.at(best.x + best.ny * q * best.len / 3 - best.nx * d, best.y - best.nx * q * best.len / 3 - best.ny * d)); best.up = min(.12, max(.04, h + .012)); } return best;
}

// ---- The picture of the ground. `k` dots to a tile.
function* paintCity(plan, made, size, half, dry) {
    const canvas = document.createElement('canvas'), dim = document.createElement('canvas'), q = size / 4; canvas.width = canvas.height = size; dim.width = dim.height = q; const g = canvas.getContext('2d', { alpha: false }), l = dim.getContext('2d', { alpha: false }), rnd = dice(made.seed + 5);
    l.fillStyle = '#000000'; l.fillRect(0, 0, q, q); const k = size / (2 * half); g.setTransform(k, 0, 0, -k, size / 2, size / 2); l.setTransform(k / 4, 0, 0, -k / 4, q / 2, q / 2); g.lineJoin = l.lineJoin = 'round'; g.lineCap = l.lineCap = 'round';
    const path = (c, p) => { c.beginPath(); p.forEach((v, i) => i ? c.lineTo(v[0], v[1]) : c.moveTo(v[0], v[1])); c.closePath(); }, lawn = dry > .55 ? ['#9a8a68', '#a2916c', '#8f805f', '#a89a78'] : dry > .3 ? ['#6f7444', '#7c7a4a', '#666f40', '#85805a'] : ['#4c6232', '#566b38', '#465c30', '#5f7040'], lawnAt = () => lawn[rnd() * lawn.length | 0];
    const bare = made.style === 'arab' ? ['#a8987c', '#b0a084', '#9c8c70'] : made.style === 'africa' ? ['#9a7f5c', '#a4875f', '#8c7554'] : made.style === 'india' ? ['#8f8570', '#988c74', '#857a64'] : ['#7f7d72', '#878478', '#76746a'];
    // The picture is solid; how much of it covers the land is kept in the green of the lamp picture. (Half clear dots would bring dark rims.)
    g.setTransform(1, 0, 0, 1, 0, 0); const own = dry > .5 ? [160, 143, 112] : dry > .3 ? [124, 122, 80] : [98, 112, 60], mix = made.soil ? own.map((v, i) => v * .3 + made.soil[i] * .7 | 0) : own; g.fillStyle = `rgb(${mix})`; g.fillRect(0, 0, size, size); g.setTransform(k, 0, 0, -k, size / 2, size / 2);
    const tar = made.style === 'arab' ? '#6f6a60' : made.style === 'africa' || made.style === 'india' ? '#69645b' : '#525356'; const small = size / 4, sheet = document.createElement('canvas'), h = sheet.getContext('2d'); sheet.width = sheet.height = small; h.setTransform(k / 4, 0, 0, -k / 4, small / 2, small / 2); h.lineJoin = 'round'; h.strokeStyle = h.fillStyle = tar; for (const b of plan.blocks) { if (b.use === 'sand') continue; path(h, b.p); h.lineWidth = .012; h.stroke(); h.fill(); } yield;
    { // the half of a street that has houses on one side only is worn off: what is left is what all of eight copies, each moved a little, have in common
        const all = document.createElement('canvas'), a = all.getContext('2d'), d = .026 * k / 4; all.width = all.height = small; a.drawImage(sheet, 0, 0); h.setTransform(1, 0, 0, 1, 0, 0); h.globalCompositeOperation = 'destination-in'; for (let i = 0; i < 8; i++) h.drawImage(all, cos(i * PI / 4) * d, sin(i * PI / 4) * d); yield;
        g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(sheet, 0, 0, size, size); g.setTransform(k, 0, 0, -k, size / 2, size / 2); sheet.width = all.width = 1;
    } yield;
    l.strokeStyle = '#4a0000'; l.lineWidth = .05; for (const b of plan.blocks) if (b.use !== 'sand') { path(l, b.p); l.stroke(); }
    const trail = (c, w, style) => { c.strokeStyle = style; c.lineWidth = w; for (const p of plan.lanes) { c.beginPath(); p.forEach((v, i) => i ? c.lineTo(v[0], v[1]) : c.moveTo(v[0], v[1])); c.stroke(); } }, yards = plan.things.filter(t => t.lane), patch = (c, r, style) => { c.fillStyle = style; for (const t of yards) { c.beginPath(); c.arc(t.x, t.y, r, 0, 7); c.fill(); } };
    patch(g, .062, lawn[0]); trail(g, .026, bare[0]); trail(g, .016, tar);
    let n = 0;
    for (const b of plan.blocks) {
        if (++n % 12 === 0) yield; if (b.use === 'sand') continue; const dense = b.use === 'core' || b.use === 'mid' || b.use === 'square', hard = dense || b.use === 'works';
        if (!hard && b.use !== 'packed' && b.use !== 'sand') { path(g, b.inner); g.strokeStyle = b.use === 'loose' ? bare[n % 3] : lawnAt(); g.lineWidth = .026; g.stroke(); }
        if (dense || b.use === 'packed' || b.use === 'works') { path(g, b.inner); g.strokeStyle = dense ? '#a8a396' : bare[1]; g.lineWidth = .014; g.stroke(); }
        path(g, b.inner); g.fillStyle = dense ? '#a8a396' : b.use === 'packed' ? '#928c7e' : b.use === 'works' ? '#8e8c86' : dry > .5 ? '#9b8f78' : '#7d7e66'; g.fill(); g.save(); path(g, b.inner); g.clip();
        const c = b.inner.reduce((s, p) => [s[0] + p[0] / b.inner.length, s[1] + p[1] / b.inner.length], [0, 0]), far = max(...b.inner.map(p => hypot(p[0] - c[0], p[1] - c[1]))), spot = () => [c[0] + rnd.in(-far, far), c[1] + rnd.in(-far, far)], smaller = b.inner.map(p => [c[0] + (p[0] - c[0]) * (1 - .012 / far), c[1] + (p[1] - c[1]) * (1 - .012 / far)]);
        path(g, smaller); g.fillStyle = b.use === 'core' ? ['#77756f', '#827f77', '#6d6c68'][n % 3] : b.use === 'mid' ? (dry < .55 && b.seed > .3 ? lawnAt() : ['#a39d8f', '#97927f', '#8d897c'][n % 3]) : b.use === 'packed' ? bare[n % 3] : b.use === 'works' ? ['#7d7c78', '#86837a', '#74746f'][n % 3] : b.use === 'square' ? '#a79f8e' : b.use === 'sand' ? '#c2a878' : b.use === 'loose' ? bare[n % 3] : lawnAt(); g.fill();
        if (b.use === 'homes' || b.use === 'rows' || b.use === 'slabs' || b.use === 'loose') for (let i = 0; i < 10 * far / .3; i++) { const [x, y] = spot(); g.globalAlpha = .5; g.fillStyle = rnd.odds(.2) ? bare[i % 3] : lawnAt(); g.save(); g.translate(x, y); g.rotate(b.seed * 3 + floor(rnd() * 4) * PI / 2); g.fillRect(-.05, -.03, rnd.in(.05, .12), rnd.in(.04, .08)); g.restore(); g.globalAlpha = 1; }
        if (b.use === 'park' || b.use === 'stadium') {
            g.fillStyle = dry > .55 ? '#6f7a48' : '#49682e'; path(g, smaller); g.fill(); for (let i = 0; i < 6; i++) { const [x, y] = spot(); g.fillStyle = i % 2 ? 'rgba(98,124,58,.5)' : 'rgba(48,74,32,.45)'; g.beginPath(); g.ellipse(x, y, rnd.in(.04, .12), rnd.in(.03, .09), rnd() * 3, 0, 7); g.fill(); }
            if (b.seed > .45) { const [x, y] = [c[0] + rnd.in(-.3, .3) * far, c[1] + rnd.in(-.3, .3) * far]; g.fillStyle = '#6e7458'; g.beginPath(); g.ellipse(x, y, far * .33 + .008, far * .17 + .008, b.seed * 9, 0, 7); g.fill(); g.fillStyle = '#29434c'; g.beginPath(); g.ellipse(x, y, far * .33, far * .17, b.seed * 9, 0, 7); g.fill(); } else if (b.seed > .2) { g.save(); g.translate(...c); g.rotate(b.seed * 12); g.fillStyle = '#5a8238'; g.fillRect(-.075, -.048, .15, .096); g.strokeStyle = 'rgba(235,238,225,.8)'; g.lineWidth = .003; g.strokeRect(-.068, -.042, .136, .084); g.beginPath(); g.moveTo(0, -.042); g.lineTo(0, .042); g.stroke(); g.beginPath(); g.arc(0, 0, .014, 0, 7); g.stroke(); g.restore(); }
            g.strokeStyle = '#b3a588'; g.lineWidth = .009; for (let i = 0; i < 3; i++) { const a = b.inner[i * 2 % b.inner.length], z = b.inner[(i * 2 + 2) % b.inner.length], m = spot(); g.beginPath(); g.moveTo(...a); g.quadraticCurveTo(...m, ...z); g.stroke(); l.strokeStyle = 'rgba(120,0,0,.5)'; l.lineWidth = .012; l.beginPath(); l.moveTo(...a); l.quadraticCurveTo(...m, ...z); l.stroke(); }
        }
        if (hard && b.seed > .35) for (let j = 0; j < (b.use === 'works' ? 5 : 2); j++) {              // cars in rows, lorries, boxes
            const [x, y] = spot(); g.save(); g.translate(x, y); g.rotate(b.seed * 6.3 + (j % 2) * PI / 2); g.fillStyle = '#5b5b5e'; const w = rnd.in(.08, .2), h = .062; g.fillRect(-w / 2, -h / 2, w, h); for (let i = -w / 2 + .006; i < w / 2 - .006; i += .0085) for (const s of [-1, 1]) { g.fillStyle = 'rgba(220,220,215,.35)'; g.fillRect(i - .0043, s > 0 ? .008 : -.026, .0008, .018); if (rnd.odds(.72)) { g.fillStyle = ['#d8d8d6', '#26282c', '#8e9296', '#7a2622', '#2c4468', '#bdbab2'][rnd() * 6 | 0]; g.fillRect(i - .003, s > 0 ? .009 : -.025, .006, .015); } } g.restore();
        }
        g.restore(); if (dense || b.use === 'works' || b.use === 'stadium') { path(l, b.inner); l.fillStyle = b.use === 'core' ? '#680000' : b.use === 'stadium' ? '#8a0000' : b.use === 'works' ? '#4c0000' : '#4a0000'; l.fill(); } else if (b.use !== 'park' && b.use !== 'sand') { path(l, b.inner); l.fillStyle = b.use === 'packed' || b.use === 'rows' ? '#2e0000' : '#1c0000'; l.fill(); }
    }
    // Shade at the foot of every building, then its roof.
    for (const t of plan.things) {
        if (++n % 220 === 0) yield; if (t.sea || t.k === 'span') continue; g.save(); g.translate(t.x, t.y); g.rotate(-t.a); const w = t.w, d = t.d, o = min(.03, .006 + t.h * .07); g.fillStyle = 'rgba(14,16,20,.20)'; g.fillRect(-w / 2 - o, -d / 2 - o, w + o * 2, d + o * 2); g.fillStyle = 'rgba(14,16,20,.30)'; g.fillRect(-w / 2 - o * .4, -d / 2 - o * .4, w + o * .8, d + o * .8);
        if (t.k !== 'mast' && t.k !== 'lattice') { g.fillStyle = css(t.roof, .92); if (t.k === 'bowl' || t.k === 'tank' || t.k === 'round' || t.k === 'chimney') { g.beginPath(); g.ellipse(0, 0, w / 2, d / 2, 0, 0, 7); g.fill(); if (t.k === 'bowl') { g.fillStyle = '#4f7a34'; g.beginPath(); g.ellipse(0, 0, w * .27, d * .27, 0, 0, 7); g.fill(); } } else { g.fillRect(-w / 2, -d / 2, w, d); g.fillStyle = 'rgba(255,250,235,.13)'; g.fillRect(-w / 2, 0, w, d / 2); } } g.restore();
    }
    g.fillStyle = 'rgba(24,34,16,.42)'; for (const t of plan.trees) { if (++n % 400 === 0) yield; const s = .029 * t.s; g.beginPath(); g.arc(t.x, t.y, s, 0, 7); g.fill(); }
    // Lamps along the streets.
    l.globalCompositeOperation = 'lighter'; l.lineJoin = 'bevel'; l.lineCap = 'butt'; for (const r of plan.roads) { yield; l.strokeStyle = 'rgba(120,0,0,.55)'; l.lineWidth = r.half * 2.6; l.beginPath(); (r.kept || r.line).forEach((p, i) => i && !p.skip ? l.lineTo(p[0], p[1]) : l.moveTo(p[0], p[1])); l.stroke(); } yield;
    l.fillStyle = 'rgba(200,0,0,.7)'; for (const b of plan.blocks) { if (b.use === 'park' || b.use === 'sand') continue; for (let i = 0; i < b.inner.length; i++) { const a = b.inner[i], c = b.inner[(i + 1) % b.inner.length], len = hypot(c[0] - a[0], c[1] - a[1]); for (let s = .05; s < len; s += .11) { l.beginPath(); l.arc(a[0] + (c[0] - a[0]) * s / len, a[1] + (c[1] - a[1]) * s / len, .011, 0, 7); l.fill(); } } if (++n % 60 === 0) yield; }
    { // the light dies away towards the edge of the town: times how much town there is round about, which is a small picture of it blown up
        const c = document.createElement('canvas'), m = c.getContext('2d'), z = max(24, round(half * 2 / .13)); c.width = c.height = z * 4; m.fillStyle = '#000'; m.fillRect(0, 0, z * 4, z * 4); m.setTransform(z * 2 / half, 0, 0, -z * 2 / half, z * 2, z * 2); m.fillStyle = m.strokeStyle = '#f00'; m.lineWidth = .03; for (const b of plan.blocks) if (b.use !== 'sand') { path(m, b.p); m.fill(); m.stroke(); }
        const s = document.createElement('canvas'), o = s.getContext('2d'); s.width = s.height = z; o.imageSmoothingQuality = 'high'; o.drawImage(c, 0, 0, z, z); o.globalCompositeOperation = 'lighter'; o.fillStyle = '#0ff'; o.fillRect(0, 0, z, z); yield;
        l.save(); l.setTransform(1, 0, 0, 1, 0, 0); l.imageSmoothingQuality = 'high'; l.globalCompositeOperation = 'multiply'; for (let i = 0; i < 3; i++) l.drawImage(s, 0, 0, q, q); l.restore(); c.width = s.width = 1;
    }
    l.fillStyle = 'rgba(150,0,0,.6)'; for (const p of plan.lanes) for (let i = 3; i < p.length; i += 3) { l.beginPath(); l.arc(p[i][0], p[i][1], .012, 0, 7); l.fill(); } yield;
    l.globalCompositeOperation = 'lighten'; l.lineJoin = 'round'; for (const [w, v] of [[.20, 45], [.12, 110], [.06, 185], [.02, 255]]) { l.strokeStyle = l.fillStyle = `rgb(0,${v},0)`; l.lineWidth = w; for (const b of plan.blocks) if (b.use !== 'sand') { path(l, b.p); l.stroke(); l.fill(); } yield; }
    for (const [w, r, v] of [[.075, .07, 90], [.05, .055, 170], [.03, .04, 255]]) { trail(l, w, `rgb(0,${v},0)`); patch(l, r, `rgb(0,${v},0)`); } yield;
    const pic = (c, colour) => { const t = new THREE.CanvasTexture(c); t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.onUpdate = () => { t.onUpdate = null; c.width = c.height = 1; }; return t; };      // the card has it now
    return [pic(canvas, true), pic(dim, false)];
}

export function createCities({ world, terrain, quality, roads, rivers, coldAt, soilAt, climate, hidden, group }) {
    const made = new Map(), by = world.cities.map(() => []); roads.forEach((r, i) => { by[r.a].push([i, false]); by[r.b].push([i, true]); });
    const mids = new Map(), cellMid = c => { let p = mids.get(c); if (!p) mids.set(c, p = cellPoint(world.n, c)); return p; }, earth = world.kind === 'earth', KINDS = Object.keys(STYLES), styles = world.nations.map((n, i) => earth ? styleOf(n) : KINDS[(i * 7 + (n.name || '').length * 3) % KINDS.length]);
    const radius = world.cities.map(c => radiusOf(c)), at = world.cities.map(c => [c.x, c.y, c.z]);
    // Which city's ground a place is on: the one it lies deepest in, if any. Cells near a city know it.
    const near = new Map(); world.cities.forEach((c, i) => { const p = at[i], r = radius[i] * 1.12 + 2, seen = new Set([c.cell]), todo = [c.cell]; while (todo.length) { const k = todo.pop(), l = near.get(k); if (l) l.push(i); else near.set(k, [i]); for (let q = 0; q < 8; q++) { const o = world.nav.next[k * 8 + q]; if (o < 0 || seen.has(o)) continue; seen.add(o); const m = cellMid(o); if (sqrt(2 - 2 * min(1, dot(m, p))) * R < r) todo.push(o); } } });
    const local = (city, p) => { const { C, E, N } = city, d = dot(p, C); return [dot(p, E) / d * R, dot(p, N) / d * R]; };

    const close = i => at.map((_, o) => o).filter(o => dot(at[o], at[i]) > cos((radius[i] + radius[o] + 1) / R));

    function* build(i) {
        const c = world.cities[i], C = at[i], N = north(C), E = cross(N, C), rad = radius[i], nation = world.nations[c.nation], seed = i * 7919 + 13, half = rad * 1.05 + .32, step = [.22, .17, .13, .11][quality];
        const city = { i, C, E, N, R: rad, seed, half, style: styles[c.nation], chunks: [], ready: false, mesh: null, look: 0 }, land = yield* survey(terrain, C, E, N, half, step); city.land = land;
        const cover = terrain.coverAt(C), warm = climate(C), cold = coldAt(C), dry = city.style === 'arab' ? max(.75, cover.bare) : min(cover.bare * 1.4, warm > 14 ? 1 : .4); city.dry = dry; city.warm = warm;
        city.soil = soilAt?.(Array.from({ length: 12 }, (_, k) => land.place(sin(k * PI / 6) * rad * 1.15, cos(k * PI / 6) * rad * 1.15))) || null;
        const ways = by[i].map(([k, back]) => { const l = back ? [...roads[k].line].reverse() : roads[k].line, out = [[0, 0]]; for (let j = 1; j < l.length; j++) { const q = local(city, l[j]); out.push(q); if (hypot(...q) > rad * 1.15) break; } return out; });
        const streams = []; for (const r of rivers) { let run = [], w = []; const end = () => { if (run.length > 1) streams.push({ line: run, half: max(...w) }); run = []; w = []; }; for (let j = 0; j < r.line.length; j++) { const p = r.line[j]; if (dot(p, C) < cos((rad * 1.3 + 3) / R)) { if (run.length) { run.push(local(city, p)); w.push(r.half[j]); end(); } continue; } if (!run.length && j) run.push(local(city, r.line[j - 1])), w.push(r.half[j - 1]); run.push(local(city, p)); w.push(r.half[j]); } end(); }
        const others = close(i).filter(o => o !== i).map(o => { const [x, y] = local(city, at[o]); return { x, y, r: radius[o] }; });
        const port = c.port ? harbour(land, rad, c.size, local(city, c.port), others) : null;
        yield; const plan = yield* planCity({ city: c, nation, style: city.style, famous: earth, seed, radius: rad, ground: land.ground, ways, rivers: streams, others, port }); city.plan = plan;
        // Where it is built up, on a coarse grid, for whoever plants trees and fields round it.
        const M = city.maskN = 72, mask = city.mask = new Uint8Array(M * M), put = (x, y, v) => { const a = floor((x + half) / (2 * half) * M), b = floor((y + half) / (2 * half) * M); if (a >= 0 && b >= 0 && a < M && b < M && mask[b * M + a] < v) mask[b * M + a] = v; };
        for (const b of plan.blocks) { const p = b.p, x0 = min(...p.map(q => q[0])), x1 = max(...p.map(q => q[0])), y0 = min(...p.map(q => q[1])), y1 = max(...p.map(q => q[1])), d = half / M; for (let x = x0 - d; x <= x1 + d; x += d) for (let y = y0 - d; y <= y1 + d; y += d) put(x, y, b.use === 'park' ? 2 : 1); }
        for (const l of plan.lanes) for (const [x, y] of l) put(x, y, 1);
        const built = (x, y) => { const a = floor((x + half) / (2 * half) * M), b = floor((y + half) / (2 * half) * M); return a >= 0 && b >= 0 && a < M && b < M ? mask[b * M + a] : 0; }; city.built = built;
        // Roads through the city are drawn only where there is city, or on the way to another one.
        const strips = []; const wet = (x, y) => land.at(x, y) <= .004; for (const r of plan.roads) { let run = []; r.kept = []; const flush = () => { if (run.length > 1) { let l = 0; for (let q = 1; q < run.length; q++) l += hypot(run[q][0] - run[q - 1][0], run[q][1] - run[q - 1][1]); if (l > .5 || r.out) { strips.push([run, r]); run.forEach((p, q) => r.kept.push(q ? [...p] : Object.assign([...p], { skip: true }))); } } run = []; }; const fine = []; for (let q = 0; q + 1 < r.line.length; q++) { const a = r.line[q], b = r.line[q + 1], m = max(1, round(hypot(b[0] - a[0], b[1] - a[1]) / .2)); for (let s = 0; s < m; s++) fine.push([a[0] + (b[0] - a[0]) * s / m, a[1] + (b[1] - a[1]) * s / m]); } fine.push(r.line[r.line.length - 1]); for (const p of fine) { if ((r.out || built(...p)) && !wet(...p) && hypot(...p) < rad * 1.06) run.push(p); else flush(); } flush(); } yield;
        // Bridges where they cross the water.
        for (const [line, r] of strips) for (const s of streams) for (let q = 0; q + 1 < s.line.length; q++) for (let j = 0; j + 1 < line.length; j++) { const a = s.line[q], b = s.line[q + 1], p = line[j], o = line[j + 1], rx = b[0] - a[0], ry = b[1] - a[1], sx = o[0] - p[0], sy = o[1] - p[1], d = rx * sy - ry * sx; if (abs(d) < 1e-6) continue; const t = ((p[0] - a[0]) * sy - (p[1] - a[1]) * sx) / d, v = ((p[0] - a[0]) * ry - (p[1] - a[1]) * rx) / d; if (t < 0 || t >= 1 || v < 0 || v >= 1) continue; const long = s.half * 2 * hypot(rx, ry) * hypot(sx, sy) / abs(d); if (long < 1.6) plan.things.push({ k: 'span', x: p[0] + sx * v, y: p[1] + sy * v, a: Math.atan2(sx, sy), w: r.half * 2, h: .055, d: long + .1, face: 15, wall: 0xb8b4aa, roof: 0x888888, lit: 0 }); }
        city.roads = strips.length ? joined(strips.map(([line, r]) => ribbon(line.map(p => land.place(...p)), r.half, (r.main ? .5 : .34) + 2, p => { const [x, y] = local(city, p); return land.at(x, y); }, { lift: .016, step: .16, cold: () => cold }))) : null; yield;
        // Into chunks.
        const coldCode = round(min(max(cold, -30), 34)) + 40, rnd = dice(seed + 77), chunks = new Map(), chunk = (x, y) => { const a = floor(x / CHUNK), b = floor(y / CHUNK), key = a * 64 + b; let q = chunks.get(key); if (!q) { chunks.set(key, q = { id: `c${i}/${key}`, p: land.place((a + .5) * CHUNK, (b + .5) * CHUNK), alt: max(0, land.at((a + .5) * CHUNK, (b + .5) * CHUNK)), high: 0, near: new Map(), far: new Map(), trees: gather(), list: [] }); } return q; };
        const into = (map, k) => { let g = map.get(k); if (!g) map.set(k, g = gather()); return g; }; let n = 0;
        for (const t of plan.things) {
            if (++n % 60 === 0) yield; const p = land.place(t.x, t.y); if (hidden(p, t.w)) continue; let alt; if (t.sea) alt = t.up || 0; else if (t.w * t.d > .008) { const s = sin(t.a), k = cos(t.a), w = t.w / 2, d = t.d / 2; alt = 9; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) alt = min(alt, land.at(t.x - k * w * u + s * d * v, t.y + s * w * u + k * d * v)); alt += .004; } else alt = land.at(t.x, t.y) + .004;
            const s = sin(t.a), k = cos(t.a), wx = E[0] * s + N[0] * k, wy = E[1] * s + N[1] * k, wz = E[2] * s + N[2] * k, o = wx * p[0] + wy * p[1] + wz * p[2], way = unit([wx - p[0] * o, wy - p[1] * o, wz - p[2] * o]), q = chunk(t.x, t.y), jig = rnd.in(.93, 1.06), a = rgb(t.wall, jig), b = rgb(t.roof, rnd.in(.9, 1.08)), code = coldCode + min(.998, rnd() * .998), glow = round(min(1, t.lit) * 255);
            q.high = max(q.high, t.h + alt); const g = into(q.near, t.k), form = [t.w, t.h, t.d, code]; g.f.push(...p, alt, ...way, 1, ...form); g.c.push(...a, t.face, ...b, glow);
            const far = STANDS[t.k]; if (far) { const h = into(q.far, far[0]); h.f.push(...p, alt, ...way, 1, t.w * (far[0] === 'drum' ? .94 : 1), t.h * far[1], t.d, code); h.c.push(...a, t.face, ...b, glow); } else if (t.k !== 'span') { const h = into(q.far, '=' + t.k); h.f.push(...p, alt, ...way, 1, ...form); h.c.push(...a, t.face, ...b, glow); }
        }
        const lat = abs(C[1]); for (const t of plan.trees) { if (++n % 120 === 0) yield; const p = land.place(t.x, t.y); if (hidden(p, .03)) continue; const q = chunk(t.x, t.y), sort = treeFor(warm, dry, lat, t.r, rnd(), true), size = [.074, .074, .064, .066, .074, .078, .062, .074, .036, .064][sort] * t.s, w = unit(cross(p, [p[1], p[2], -p[0]])); q.list.push([[...p, land.at(t.x, t.y), ...w, size], [sort, rnd() * 255, rnd() * 255, dry > .5 ? 120 : 0]]); }
        for (const q of chunks.values()) { const m = q.list.length; q.list.forEach(([f, b], j) => { q.trees.f.push(...f); q.trees.c.push(...b, floor(j / m * 255), min(255, max(0, (cold + 25) / 60 * 255)), rnd() * 255, 0); }); delete q.list; for (const m of [q.near, q.far]) for (const [k, g] of m) m.set(k, g.done()); q.trees = q.trees.done(); city.chunks.push(q); }
        yield; city.mesh = lay(city); city.ready = true; return city;
    }
    // The ground picture lies on a net that follows the land.
    function lay(city) {
        const { land, half, R: rad } = city, n = land.n, s = land.s, place = [], alt = [], normal = [], uv = [], local2 = [], index = [], id = new Int32Array(n * n).fill(-1), reach = rad * 1.05 + .3; let count = 0;
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i * s - half, y = j * s - half; if (hypot(x, y) > reach + s) continue; id[j * n + i] = count++; const p = land.place(x, y), h = land.h[j * n + i], dx = (land.h[j * n + min(n - 1, i + 1)] - land.h[j * n + max(0, i - 1)]) / (2 * s), dy = (land.h[min(n - 1, j + 1) * n + i] - land.h[max(0, j - 1) * n + i]) / (2 * s), { E, N } = city; place.push(...p); alt.push(h + (h > .004 ? .008 : -.03)); normal.push(...unit([0, 1, 2].map(k => p[k] - E[k] * dx - N[k] * dy))); uv.push((x + half) / (2 * half), (y + half) / (2 * half)); local2.push(x, y); }
        for (let j = 0; j + 1 < n; j++) for (let i = 0; i + 1 < n; i++) { const a = id[j * n + i], b = id[j * n + i + 1], c = id[(j + 1) * n + i + 1], d = id[(j + 1) * n + i]; if (a < 0 || b < 0 || c < 0 || d < 0) continue; if (max(land.h[j * n + i], land.h[j * n + i + 1], land.h[(j + 1) * n + i], land.h[(j + 1) * n + i + 1]) < .004) continue; index.push(a, b, c, a, c, d); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(place), 3)); g.setAttribute('alt', new THREE.BufferAttribute(new Float32Array(alt), 1)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(normal), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setAttribute('local', new THREE.BufferAttribute(new Float32Array(local2), 2)); g.setIndex(index);
        const mesh = onPlanet(new THREE.Mesh(g, new THREE.MeshBasicMaterial()), { cast: false }); mesh.visible = false; mesh.renderOrder = 1; mesh.name = 'city ' + city.i; group.add(mesh); return mesh;
    }
    function* picture(city, size) {
        const [map, light] = yield* paintCity(city.plan, city, size, city.half, city.dry); const old = city.mesh.material; if (city.look) { old.map?.dispose(); old.userData.light?.dispose(); old.map = map; old.userData.light = light; old.userData.setLight(light); } else { old.dispose(); const m = city.mesh.material = groundPaint(map, light, coldAt(city.C)); m.userData.light = light; city.mesh.customDepthMaterial = undefined; } city.look = size;
    }
    return {
        made, radius, at, styles, near, build, picture, local,
        // What a city has at a place: 0 nothing, 1 streets and houses, 2 a park; null when it is not laid out yet.
        ask(p, cell = cellAt(world.n, p[0], p[1], p[2])) { const l = near.get(cell); if (!l) return 0; for (const i of l) { if (dot(p, at[i]) < cos(radius[i] * 1.15 / R)) continue; const c = made.get(i); if (!c?.ready) return null; const v = c.built(...local(c, p)); if (v) return v; } return 0; },
        around: cell => near.get(cell) || [],
        forget(i) { const c = made.get(i); if (!c) return; made.delete(i); if (c.mesh) { group.remove(c.mesh); c.mesh.geometry.dispose(); c.mesh.material.map?.dispose(); c.mesh.material.userData.light?.dispose(); c.mesh.material.dispose(); } }
    };
}
