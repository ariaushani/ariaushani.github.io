// Everything people and nature have put on the ground: forests, hedges, farms and villages here, cities in cities3d.js, main roads and rivers. It is laid out from the
// numbers of the place, so it is always the same, a little at a time as the eye comes near, and thinned out with distance.
//
// createPlaces(parts) → { group, update(view, state), warm(share), clear(place, radius), groundUse(place), see(state), stats(), dispose() }
import * as THREE from './lib/three.js';
import { R, cellAt, cellPoint, cross, dot, facePoint, latOf, mapU, mapV, unit, walk } from './globe.js';
import { BUILDINGS } from './data.js';
import { NEAR, STANDS, shape } from './places-shapes.js';
import { T, buildingPaint, freeFaces, mood, riverPaint, roadPaint, treePaint } from './places-paint.js';
import { shared } from './shared.js';
import { createPool, createQueue, createStrips, joined, ribbon } from './places-kit.js';
import { createLines, loadRoads } from './places-roads.js';
import { STYLES, dice, noise } from './places-plan.js';
import { createCities, gather, treeFor } from './cities3d.js';

const { min, max, floor, abs, sqrt, round, sin, cos, hypot, PI, exp } = Math, ss = (a, b, x) => { const t = min(max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
// By quality: how far trees keep their full number, how far they go at all, clumps of trees a square tile of thick forest, how far whole houses and roof details show (as dots a tile),
// cities worked out at once, milliseconds a frame.
const LEVELS = [
    { reach: 15, far: 36, thick: 30, fine: 190, ground: [256, 512], cities: 60, ms: 2, cast: false }, { reach: 24, far: 55, thick: 40, fine: 130, ground: [512, 1024], cities: 90, ms: 2.5, cast: true },
    { reach: 34, far: 80, thick: 50, fine: 90, ground: [512, 2048], cities: 130, ms: 3.5, cast: true }, { reach: 46, far: 105, thick: 60, fine: 60, ground: [1024, 2048], cities: 170, ms: 4, cast: true }
];

// The pictures of summer and winter, small: where the land is white tells how cold it is there, and its colour is what a city's edges fade into.
function readLook(look) {
    let land = null; const W = 1024, H = 512, read = pic => { if (!pic) return null; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(pic, 0, 0, W, H); const d = g.getImageData(0, 0, W, H).data, out = new Uint8Array(W * H); if (pic === look.day) land = d; for (let i = 0; i < W * H; i++) { const r = d[i * 4], gr = d[i * 4 + 1], b = d[i * 4 + 2], hi = max(r, gr, b), lo = min(r, gr, b); out[i] = 255 * ss(.36, .6, (r + gr + b) / 765) * (1 - ss(.14, .3, (hi - lo) / (hi || 1))); } return out; };
    const summer = read(look.day), winter = read(look.winter), at = (d, p) => { if (!d) return 0; const x = mapU(p) * W - .5, y = min(max(mapV(p) * H - .5, 0), H - 1.001), i = floor(x), j = floor(y), a = x - i, b = y - j, g = (i, j) => d[j * W + (i % W + W) % W]; return ((g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b) / 255; };
    return {
        chill(p) { const s = p[1] < 0, w = at(s ? summer : winter, p), u = at(s ? winter : summer, p), swing = 4 + 14 * ss(.3, .9, abs(p[1])); return u > .6 ? -28 : 4.5 - 11 * w + swing; },
        // The colour of the land round a place, as the terrain draws it from the photograph: 0 to 255, or null.
        soil(places) {
            const c = [0, 0, 0]; let n = 0; for (const p of places) { const i = (min(H - 1, floor(mapV(p) * H)) * W + min(W - 1, floor(mapU(p) * W))) * 4; if (land[i + 2] > land[i] + 12) continue; for (let q = 0; q < 3; q++) c[q] += (land[i + q] / 255) ** 2.2; n++; } if (!n) return null;
            const l = (c[0] * .25 + c[1] * .6 + c[2] * .15) / n, k = 2.5 - 1.38 * ss(0, .3, l); return c.map(v => min(255, 255 * max(0, l + (v / n - l) * 1.1) ** (1 / 2.2) * k ** (1 / 2.2)));
        }
    };
}

export async function createPlaces({ world, look = {}, terrain, quality = 2, bend, cam }) {
    const L = LEVELS[quality], group = new THREE.Group(), N = world.n, next = world.nav.next, flag = world.nav.flag, heightAt = p => terrain.heightAt(p); group.name = 'places';
    const [treeSkin, roadList] = await Promise.all([treePaint(quality), loadRoads(world)]), stone = buildingPaint(), cast = L.cast;
    const photo = look.day ? readLook(look) : null, chillAt = photo ? photo.chill : p => 26 - 46 * p[1] * p[1], perTile = world.rise(1000);
    // Warmth of the year in degrees, from how far north and how high.
    const warmth = (lat, alt) => 28 - 40 * lat ** 2.6 - 5.5 * max(0, alt) / perTile, climate = p => warmth(abs(p[1]), world.rise(world.height(p)));

    // ---- What there is to draw with.
    const quad = new THREE.BufferGeometry(); quad.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); quad.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
    const trees = createPool('trees', quad, treeSkin, { form: false, cast }), pools = new Map(), all = [trees]; group.add(trees.mesh);
    const pool = (name, far) => { const key = (far ? 'far ' : 'near ') + name; let p = pools.get(key); if (!p) { const plain = name[0] === '='; p = createPool(key, shape(plain ? name.slice(1) : name, far && !plain), stone, { cast }); pools.set(key, p); all.push(p); group.add(p.mesh); } return p; };
    const roadStrips = createStrips('roads', roadPaint(), 3), riverStrips = createStrips('rivers', riverPaint(), 2); group.add(roadStrips.mesh, riverStrips.mesh);

    // ---- Lines over the land. A river comes in pieces, the parts that lie in lakes marked; it starts thin at its spring, but not where one piece goes on from another.
    const rivers = []; {
        const key = p => p.map(v => round(v * 4000)).join(), ends = new Set(), starts = new Set((look.rivers || []).map(r => key([r.line[0], r.line[1], r.line[2]]))), all = (look.rivers || []).map(r => { const line = []; for (let i = 0; i < r.line.length; i += 3) line.push([r.line[i], r.line[i + 1], r.line[i + 2]]); if (line.length) ends.add(key(line[line.length - 1])); return { line, wide: .018 + .036 * r.wide, lake: r.lake }; });
        for (const r of all) { if (r.lake || r.line.length < 2) continue; const goes = ends.has(key(r.line[0])); if (!starts.has(key(r.line[r.line.length - 1]))) toSea(r.line); const line = bendy(r.line); let far = goes ? 9 : 0; const half = line.map((p, i) => { if (i) far += hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1], p[2] - line[i - 1][2]) * R; return r.wide * (.4 + .6 * min(1, far / 7)); }); rivers.push({ line, half }); }
    }
    const waterLines = createLines(N, next), roadLines = createLines(N, next); for (const r of rivers) waterLines.add(r.line, r.half, r); for (const r of roadList) roadLines.add(r.line, .04, r);
    // The shore of the map of rivers is not quite ours: a mouth that ends short of the water is led on to it.
    function toSea(line) {
        const p = line[line.length - 1], q = line[line.length - 2], c = cellAt(N, ...p); let sea = false; for (let k = 0; k < 8; k++) { const o = next[c * 8 + k]; if (o >= 0 && !(flag[o] & 1)) sea = true; } if (!sea || heightAt(p) < .002) return;
        const w = unit(p.map((v, i) => v - q[i])), v = cross(p, w); for (let r = .2; r < 2.6; r += .2) for (const a of [0, .4, -.4, .8, -.8, 1.3, -1.3, 1.9, -1.9]) { const o = walk(p, unit([0, 1, 2].map(i => w[i] * cos(a) + v[i] * sin(a))), r); if (heightAt(o) < -.004) { line.push(o); return; } }
    }
    // A river from a small map has straight pieces and sharp corners: rounded, then made to wind a little.
    function bendy(line) {
        if (line.length < 2) return line; let l = [line[0]]; for (let i = 0; i + 1 < line.length; i++) { const a = line[i], b = line[i + 1], d = hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * R, k = max(1, round(d / .45)); for (let j = 1; j <= k; j++) l.push(unit(a.map((v, q) => v + (b[q] - v) * j / k))); }
        const wind = (p, f, s) => noise(p[0] * R * f + 40, p[1] * R * f + p[2] * R * f * .7 + 40, s) - .5; l = l.map((p, i) => { if (!i || i === l.length - 1) return p; const o = [wind(p, .55, 1) * .55 + wind(p, 1.7, 4) * .22, wind(p, .55, 2) * .55 + wind(p, 1.7, 5) * .22, wind(p, .55, 3) * .55 + wind(p, 1.7, 6) * .22]; return unit(p.map((v, q) => v + o[q] / R)); });
        for (let r = 0; r < 1; r++) { const m = [l[0]]; for (let i = 0; i + 1 < l.length; i++) { const p = l[i], q = l[i + 1]; if (i) m.push(unit(p.map((v, k) => v * .75 + q[k] * .25))); if (i + 2 < l.length) m.push(unit(p.map((v, k) => v * .25 + q[k] * .75))); } m.push(l[l.length - 1]); l = m; } return l;
    }

    // ---- Places kept free: under the player's buildings, and wherever else somebody asks.
    const cleared = new Map(); let clears = 0; const stood = new Map();
    const hidden = (p, by = 0) => { if (!clears) return false; const l = cleared.get(cellAt(N, p[0], p[1], p[2])); if (l) for (const q of l) { const r = q.r + by * .5; if ((p[0] - q.p[0]) ** 2 + (p[1] - q.p[1]) ** 2 + (p[2] - q.p[2]) ** 2 < r * r / (R * R)) return true; } return false; };
    const wipe = (part, pl, stride, q, grow) => { if (!part) return false; let hit = false; for (let i = 0; i < part.n; i++) { const o = i * stride, f = part.f, r = (q.r + (grow ? max(f[o + 8], f[o + 10]) * .5 : f[o + 7] * .6)) / R; if (f[o + 7] > 0 && (f[o] - q.p[0]) ** 2 + (f[o + 1] - q.p[1]) ** 2 + (f[o + 2] - q.p[2]) ** 2 < r * r) { f[o + 7] = 0; hit = true; } } return hit; };
    function clear(place, radius = .7) {
        const p = Array.isArray(place) ? place : [place.x, place.y, place.z], q = { p, r: radius }, cells = cellsRound(p, radius);
        clears++; for (const c of cells) { const l = cleared.get(c); if (l) l.push(q); else cleared.set(c, [q]); }
        for (const c of cells) { const k = land.get(c); if (k) chop(k, q); for (const i of cities.around(c)) { const t = cities.made.get(i); if (t?.ready) for (const h of t.chunks) if (dot(h.p, p) > cos((radius + 2.2) / R)) chop(h, q); } }
    }
    function chop(k, q) { if (wipe(k.trees, trees, 8, q)) trees.again(); for (const [m, far] of [[k.near, false], [k.far, true]]) if (m) for (const [name, part] of m) if (wipe(part, null, 12, q, true)) pool(name, far).again(); }

    // The land has changed its height round a place (it is made level under a building): what stands and lies there goes up or down with it.
    const AFLOAT = new Set(['quay', 'crane', 'ship', 'stack', 'cargo', '=quay', '=crane', '=ship']);
    function settle(place, radius = 1.2) {
        const p = Array.isArray(place) ? place : [place.x, place.y, place.z], most = radius * radius / (R * R), by = (part, stride, lift) => { let hit = false; if (part) for (let i = 0, f = part.f; i < part.n; i++) { const o = i * stride; if ((f[o] - p[0]) ** 2 + (f[o + 1] - p[1]) ** 2 + (f[o + 2] - p[2]) ** 2 < most) { f[o + 3] = heightAt([f[o], f[o + 1], f[o + 2]]) + lift; hit = true; } } return hit; };
        const lying = (g, lift) => { let hit = false; if (g) for (let i = 0, v = g.position; i < g.alt.length; i++) if ((v[i * 3] - p[0]) ** 2 + (v[i * 3 + 1] - p[1]) ** 2 + (v[i * 3 + 2] - p[2]) ** 2 < most) { const h = heightAt([v[i * 3], v[i * 3 + 1], v[i * 3 + 2]]); if (h > .02) { g.alt[i] = h + lift; hit = true; } } return hit; };
        const chunk = k => { if (by(k.trees, 8, 0)) trees.again(); for (const [m, far] of [[k.near, false], [k.far, true]]) if (m) for (const [name, part] of m) if (!AFLOAT.has(name) && by(part, 12, .004)) pool(name, far).again(); };
        let moved = false; const seen = new Set(); for (const c of cellsRound(p, radius)) {
            const k = land.get(c); if (k?.ready) { chunk(k); moved = lying(k.strip, .013) || moved; }
            for (const i of cities.around(c)) { const t = cities.made.get(i); if (!t?.ready || seen.has(i)) continue; seen.add(i); for (const h of t.chunks) if (dot(h.p, p) > cos((radius + 2.2) / R)) chunk(h); moved = lying(t.roads, .016) || moved; const g = t.mesh.geometry.attributes; if (lying({ position: g.position.array, alt: g.alt.array }, .008)) g.alt.needsUpdate = true; }
        }
        for (const r of reaches) if (r.strip && dot(r.p, p) > cos((r.r + radius) / R)) moved = lying(r.strip, r.make === 'river' ? .007 : .014) || moved;
        if (moved) { roadStrips.again(); riverStrips.again(); }
    }
    const cellsRound = (p, radius) => { const cells = new Set([cellAt(N, ...p)]), w = unit(cross(p, abs(p[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), v = cross(p, w); for (let k = 0; k < 16; k++) for (const s of [.5, 1]) { const a = k / 8 * PI; cells.add(cellAt(N, ...walk(p, [0, 1, 2].map(i => w[i] * cos(a) + v[i] * sin(a)), (radius + .4) * s))); } return cells; };

    const cities = createCities({ world, terrain, quality, roads: roadList, rivers, coldAt: chillAt, soilAt: photo?.soil, climate, hidden, group });

    // ---- One cell of open country: its woods, hedges, farms and villages.
    const land = new Map(), queue = createQueue(); let used = 0;
    function* fill(c, k) {
        const f = floor(c / (N * N)), r = c - f * N * N, j = floor(r / N), i = r - j * N, seed = c, rnd = dice(seed * 3 + 1), mid = cellPoint(N, c), at = (u, v) => facePoint(f, (i + u) / N * 2 - 1, (j + v) / N * 2 - 1), towns = cities.around(c);
        const style = cities.styles[world.cities[world.nav.region[c] - 1]?.nation] || 'africa', S = STYLES[style], warm = climate(mid), lat = abs(mid[1]), cold = chillAt(mid), cover = terrain.coverAt(mid), chill = min(255, max(0, (cold + 25) / 60 * 255)), tint = min(120, max(0, (cover.bare - .3) * 260));
        const T0 = gather(), list = [], near = new Map(), far = new Map(), into = (m, n) => { let g = m.get(n); if (!g) m.set(n, g = gather()); return g; }, code = round(min(max(cold, -30), 34)) + 40, strips = [];
        const side = p => { const w = unit(cross(p, abs(p[1]) < .9 ? [0, 1, 0] : [1, 0, 0])); return w; }, tree = (p, alt, sort, size, v = 0) => { const w = side(p); T0.f.push(p[0], p[1], p[2], alt, w[0], w[1], w[2], size); T0.c.push(sort, rnd() * 255, rnd() * 255, tint, 0, chill, rnd() * 255, v); };
        const thing = (name, p, alt, way, w, h, d, face, wall, roof, lit) => { const a = rnd.in(.9, 1.06), form = [w, h, d, code + rnd() * .998], put = (m, n, y) => { const g = into(m, n); g.f.push(...p, alt, ...way, 1, w, h * y, d, form[3]); g.c.push((wall >> 16) * a, (wall >> 8 & 255) * a, (wall & 255) * a, face, roof >> 16, roof >> 8 & 255, roof & 255, lit * 255); }; put(near, name, 1); const s = STANDS[name]; if (s) put(far, s[0], s[1]); };
        const taken = p => (towns.length && cities.ask(p, c) !== 0) || roadLines.gap(p, c) < .03 || waterLines.gap(p, c) < .03 || hidden(p);
        const farms = [], area = 3.7, u0 = rnd(), v0 = rnd(); yield;

        // Villages and farmsteads, where the land is farmed.
        const people = (style === 'north' ? .10 : style === 'europe' || style === 'india' || style === 'asia' ? .5 : style === 'tropic' || style === 'south' ? .4 : style === 'east' || style === 'africa' ? .24 : .2) * ss(.12, .5, cover.farm + (warm > 0 ? .1 : -.1) + (cover.forest > .7 ? -.25 : 0)) * ss(-6, 3, warm);
        const facing = (p, a) => { const w = side(p), v = cross(p, w); return [0, 1, 2].map(q => w[q] * cos(a) + v[q] * sin(a)); };
        if (rnd() < people && terrain.slopeAt(mid) < .4) {
            let p0 = at(rnd.in(.2, .8), rnd.in(.2, .8)), way = null; const fl = terrain.fieldAt?.(p0); if (fl?.way) way = fl.way; else way = facing(p0, rnd() * 6.3);
            if (heightAt(p0) > .01 && !taken(p0) && roadLines.gap(p0, c) > .12 && waterLines.gap(p0, c) > .1) {
                const arms = rnd.odds(.6) ? 4 : rnd.odds(.5) ? 3 : 2, cr = cross(p0, way), names = S.homes, size = rnd.in(.28, .62); farms.push({ p: p0, r: size + .1 });
                for (let a = 0; a < arms; a++) { const s = a % 2 ? cr : way, sg = a < 2 ? 1 : -1, l = size * rnd.in(.7, 1.1), d = s.map(v => v * sg), bend1 = rnd.in(-.12, .12), line = []; for (let q = 0; q <= 5; q++) { const t = q / 5 * l, o = sin(q / 5 * 2.4) * bend1, w = (a % 2 ? way : cr); line.push(unit(p0.map((v, z) => v + (d[z] * t + w[z] * o) / R))); }
                    if (!line.every(p => heightAt(p) > .006)) continue; strips.push(ribbon(line, .019, .12, heightAt, { lift: .012, step: .12, cold: () => cold })); yield;
                    for (let q = .07; q < l - .02; q += rnd.in(.068, .1)) for (const e of [-1, 1]) { if (rnd() < .2 + q / l * .35) continue; const t = q / l * 5, z0 = floor(t), w = t - z0, a1 = line[z0], b1 = line[min(5, z0 + 1)], along = unit(b1.map((v, z) => v - a1[z])), base = a1.map((v, z) => v + (b1[z] - v) * w), out = cross(base, along), o = e * rnd.in(.055, .075), p = unit(base.map((v, z) => v + out[z] * o / R)); if (taken(p)) continue; const h = heightAt(p); if (h < .008) continue; const wy = out.map(v => -v * e), k2 = rnd.of(names), dd = dot(wy, p); thing(k2, p, h, unit(wy.map((v, z) => v - p[z] * dd)), rnd.in(.05, .072), rnd.in(.036, .05), rnd.in(.042, .056), k2 === 'cube' || k2 === 'shed' ? 7 : 8, rnd.of(S.homeWall), rnd.of(S.homeRoof), .4); if (rnd.odds(.5 * S.trees + .15)) { const g = unit(p.map((v, z) => v + out[z] * e * rnd.in(.05, .09) / R + along[z] * rnd.in(-.03, .03) / R)); tree(g, heightAt(g), treeFor(warm, cover.bare, lat, rnd(), rnd(), true), rnd.in(.045, .068)); } }
                }
                if (S.church && rnd.odds(.7)) { const p = unit(p0.map((v, z) => v + (way[z] + cr[z]) * .075 / R)); thing('church', p, heightAt(p), way, .11, .13, .075, 3, 0xd8d0bc, S.midRoof?.[0] || 0x6a4a40, .4); } else if (S.sacred === 'mosque' && rnd.odds(.5)) { const p = unit(p0.map((v, z) => v + (way[z] + cr[z]) * .08 / R)); thing('mosque', p, heightAt(p), way, .1, .13, .1, 15, 0xd8ccb0, 0x8a9a88, .4); }
            }
        }
        const steads = cover.farm > .25 && warm > -3 ? (rnd.odds(style === 'north' ? .8 : .45) ? 1 : 0) + (rnd.odds(.35) ? 1 : 0) : 0;
        for (let q = 0; q < steads; q++) {
            const p = at(rnd(), rnd()); if (farms.some(f => dot(f.p, p) > cos(f.r / R)) || taken(p) || heightAt(p) < .01 || terrain.slopeAt(p) > .35) continue; const fl = terrain.fieldAt?.(p); if (fl === null) continue; const way = fl?.way || facing(p, rnd() * 6.3), cr = cross(p, way), go = (a, b) => unit(p.map((v, z) => v + (way[z] * a + cr[z] * b) / R));
            const h = go(0, 0), big = style === 'north' || style === 'east' ? 1.25 : 1, red = style === 'north' ? 0x8a3a2c : style === 'europe' || style === 'east' ? 0x8c7a64 : 0xa89878; thing(S.homes[0], h, heightAt(h), way, .06, .045, .05, 8, rnd.of(S.homeWall), rnd.of(S.homeRoof), .5);
            const b = go(.11, .02); thing('barn', b, heightAt(b), cr, .13 * big, .075 * big, .075, 9, red, style === 'north' ? 0x8c9094 : rnd.of(S.homeRoof), .1); if (rnd.odds(.5)) { const s = go(.06, -.1); thing('shed', s, heightAt(s), way, .11, .04, .06, 9, 0xa8aca8, 0x9aa0a0, .1); } if (style === 'south' || rnd.odds(.06)) for (let z = 0; z < 3; z++) { const g = go(-.1 - z * .055, .05); thing('shed', g, heightAt(g), cr, .16, .028, .05, 0, 0xdfe6e4, 0xe4eaea, .2); }
            for (let z = 0; z < 7; z++) { const g = go(rnd.in(-.13, .2), rnd.odds(.5) ? rnd.in(.08, .14) : rnd.in(-.16, -.1)); if (!taken(g)) tree(g, heightAt(g), treeFor(warm, cover.bare, lat, rnd(), rnd(), true), rnd.in(.05, .075)); } farms.push({ p, r: .2 }); yield;
        }
        // Hedges and rows of trees along the edges of the fields.
        const hedge = { europe: .5, south: .35, east: .22, north: .24, asia: .2, tropic: .3, india: .3, latin: .22, africa: .16, arab: .1 }[style];
        if (terrain.fieldAt && cover.farm > .2 && warm > -4) for (let q = 0; q < 16; q++) {
            const p = at(rnd(), rnd()), e = terrain.fieldAt(p); if (!e || e.edge > .3) continue; const id = floor(e.id * 9973) + round((e.way[0] + 2) * 50); if (dice(id)() > hedge * 1.6) continue; if (q % 4 === 0) yield; const out = cross(e.way, p); let s = null; for (const g of [1, -1]) { const t = unit(p.map((v, z) => v + out[z] * g * e.edge / R)), d = terrain.fieldAt(t); if (d && d.edge < .012) { s = t; break; } } if (!s) continue;
            const kind = style === 'europe' || style === 'south' ? (dice(id + 5)() < .5 ? T.shrub : treeFor(warm, cover.bare, lat, dice(id + 6)(), 0)) : dice(id + 5)() < .6 && warm > 2 ? T.poplar : treeFor(warm, cover.bare, lat, dice(id + 6)(), 0), low = kind === T.shrub, gap = low ? .052 : .05;
            for (const g of [1, -1]) for (let t = g > 0 ? 0 : gap; t < .7; t += gap) { const o = unit(s.map((v, z) => v + e.way[z] * g * t / R)); const d = terrain.fieldAt(o); if (!d || d.edge > .03 || cellAt(N, ...o) !== c) break; const h = heightAt(o); if (h < .014 || rnd.odds(.08) || taken(o)) continue; const up = low && rnd.odds(.14); tree(o, h, up ? treeFor(warm, cover.bare, lat, rnd(), 0) : low ? T.bushes : kind, up ? rnd.in(.055, .075) : low ? rnd.in(.034, .046) : rnd.in(.058, .08)); }
        }
        yield;
        // Woods: clumps of small trees that close up to one roof, with an edge. The spots run through the cell so that any first part of them is spread evenly, which is
        // what thinning needs. Outside the woods trees stand along rivers and in a few copses; only the savanna has them one by one.
        const M = round(L.thick * area), wild = noise(mid[0] * 60, mid[1] * 60 + mid[2] * 40, 3), wet = waterLines.cells.has(c), dryLand = cover.bare > .55;
        for (let q = 0; q < M; q++) {
            if (q % 16 === 15) yield; const p = at((u0 + q * .7548776662 + rnd() * .05) % 1, (v0 + q * .5698402910 + rnd() * .05) % 1), x = p[0] * R, y = p[1] * R, z = p[2] * R, cv = terrain.coverAt(p), clump = noise(x * .9 + y * .5, z * .9 - y * .4, 1) * .55 + noise(x * 2.6 + y, z * 2.6 - y, 2) * .45, fine = noise(x * 6 + y * 3, z * 6 - y * 3, 4), k1 = rnd();
            const wood = terrain.woodsAt?.(p) ?? ss(.30, .62, cv.forest * 1.15 + (clump - .5) * .7 - cv.farm * .35), bank = wet ? waterLines.gap(p, c) : 9; let sort = -1, size = 1;
            if (wood > .40 + (fine - .5) * .24) size = 1; else if (bank < .05 + .15 * fine && bank > .02 && !(dryLand && warm < 17) && clump + fine > .72) size = .62;
            else if (clump > .74 - .22 * cv.forest + .1 * cv.farm + .3 * cv.bare && warm < 22 && fine > .3) size = .72; else if (warm > 18 && cv.bare < .8 && cv.farm < .5) { if (k1 > .30 * (1 - cv.bare) * ss(.35, .75, clump) * (cv.forest > .1 ? 1.4 : 1)) continue; size = 0; } else if (k1 < (dryLand ? .002 : .006)) size = 0; else continue;
            const alt = heightAt(p); if (alt < .012 || taken(p) || size && (roadLines.gap(p, c) < .05 + .05 * size || bank < .06 * size) || farms.some(f => dot(f.p, p) > cos((f.r * .8 + .07 * size) / R))) continue; const t = warmth(lat, alt); if (t < -9 || t < -5.5 && rnd() < .5) continue; if (terrain.slopeAt(p) > .95) continue;
            if (!size) { sort = rnd() < .3 ? T.shrub : treeFor(t, max(cv.bare, warm > 19 ? .4 : 0), lat, rnd(), rnd()); tree(p, alt, sort, [.08, .08, .066, .066, .07, .078, .066, .08, .034, .06][sort] * rnd.in(.75, 1.2)); continue; }
            // What the wood is made of changes from stand to stand, not from tree to tree.
            const w = t + (wild - .5) * 4, mix = k1 * .45 + clump * .55; sort = w > 21 ? (cv.bare > .5 ? T.bushes : cv.bare > .34 ? T.pines : T.jungles) : w > 16.5 || w > 12.5 && cv.bare > .3 ? (cv.bare > .55 ? T.bushes : mix < .45 ? T.pines : T.broads) : w > 4 ? (mix < .36 ? T.spruces : mix < .44 ? T.pines : T.broads) : mix < .68 ? T.spruces : w < -4 && mix > .8 ? T.bushes : T.broads;
            tree(p, alt, sort, (sort === T.spruces ? .122 : sort === T.jungles ? .138 : sort === T.bushes ? .082 : .124) * size * (.84 + .3 * rnd()) * (t < -4.5 ? .7 : 1));
        }
        // Thinning takes them in this order: mixed, so that hedges thin out like woods do.
        const m = T0.n, order = Array.from({ length: m }, (_, q) => q); for (let q = m - 1; q > 0; q--) { const o = floor(rnd() * (q + 1)); [order[q], order[o]] = [order[o], order[q]]; } const F = new Float32Array(m * 8), C = new Uint8Array(m * 8); order.forEach((o, q) => { for (let z = 0; z < 8; z++) { F[q * 8 + z] = T0.f[o * 8 + z]; C[q * 8 + z] = T0.c[o * 8 + z]; } C[q * 8 + 4] = q / m * 255; }); k.trees = m ? { f: F, c: C, n: m } : null;
        for (const g of [near, far]) for (const [a, b] of g) g.set(a, b.done()); k.near = near; k.far = far; k.strip = strips.length ? joined(strips) : null; k.ready = true;
        if (clears) for (const q of cleared.get(c) || []) chop(k, q);
    }

    // ---- Main roads and rivers, in stretches of some tiles.
    const reaches = []; const slice = (line, half, make) => { for (let s = 0; s + 1 < line.length;) { let e = s, l = 0; while (e + 1 < line.length && l < 5) { l += hypot(...line[e].map((v, i) => v - line[e + 1][i])) * R; e++; } const part = line.slice(s, e + 1), a = line[s], b = line[e], m = unit([a[0] + b[0], a[1] + b[1], a[2] + b[2]]); reaches.push({ id: 'r' + reaches.length, p: m, r: l / 2 + .5, line: part, half: Array.isArray(half) ? half.slice(s, e + 1) : half, make, from: s * .31, strip: null }); s = e; } };
    const inTown = (p, i) => dot(p, cities.at[i]) > cos(cities.radius[i] * 1.03 / R);
    for (const r of roadList) { let l = r.line.filter(p => !inTown(p, r.a) && !inTown(p, r.b)); const first = r.line.indexOf(l[0]); if (!l.length) continue; if (first > 0) l = [edge(r.line[first - 1], r.line[first], r.a), ...l]; const last = r.line.indexOf(l[l.length - 1]); if (last >= 0 && last + 1 < r.line.length) l = [...l, edge(r.line[last + 1], r.line[last], r.b)]; if (l.length > 1) slice(l, .036, 'road'); }
    function edge(inside, outside, i) { let a = 0, b = 1; for (let k = 0; k < 12; k++) { const m = (a + b) / 2, p = unit(inside.map((v, q) => v + (outside[q] - v) * m)); if (inTown(p, i)) a = m; else b = m; } return unit(inside.map((v, q) => v + (outside[q] - v) * (a - .02))); }
    for (const r of rivers) slice(r.line, r.half, 'river');
    function* lie(r) {
        yield; if (r.make === 'river') { const dip = p => heightAt(p); r.strip = ribbon(r.line, r.half, 0, dip, { lift: .007, step: .16, from: r.from, sides: 2, cold: chillAt }); return; }
        // A road over water lies level on its bridge.
        const deck = p => max(heightAt(p), .035); r.strip = ribbon(r.line, .036, .42, deck, { lift: .014, step: .15, from: r.from, cold: chillAt });
    }

    // ---- What is in sight. Done again when the eye has moved.
    const frustum = new THREE.Frustum(), mat = new THREE.Matrix4(), ball = new THREE.Sphere(), o = {}; let last = null, tick = 0, seenCells = new Set(), seenReach = new Set(), seenChunks = new Set(), hold = new Map();
    const sight = (p, alt, r) => { bend.point(p, alt, o); ball.center.set(o.x, o.y, o.z); ball.radius = r; const d = hypot(o.x - eye.x, o.y - eye.y, o.z - eye.z); return frustum.intersectsSphere(ball) ? d : -d; };
    let eye = new THREE.Vector3(), dots = 1000;
    function look2(view, soon) {
        const camera = view.camera || view; eye.copy(camera.position); camera.updateMatrixWorld(); mat.multiplyMatrices(camera.projectionMatrix, mat.copy(camera.matrixWorld).invert()); frustum.setFromProjectionMatrix(mat); frustum.planes[4].constant += 400; const f = bend.f, high = view.dist ?? eye.length(), H = view.height || 1080; dots = H / (2 * Math.tan((camera.fov || 36) * PI / 360)); const sharp = min(1.3, max(.6, dots / 1500));
        const reach = L.reach * sharp, farthest = min(L.far * sharp, 110); mood.uReach.value = reach; queueFar = farthest;
        // Country: from the middle of the picture outwards, cell by cell.
        const start = cellAt(N, f[0], f[1], f[2]), todo = [start], been = new Set(todo), now = new Set(), floorAlt = heightAt(f);
        if (high < farthest * 1.1) for (let i = 0; i < todo.length && i < 5000; i++) {
            const c = todo[i], m = mids(c), d = sight(m, floorAlt, 2.1), away = abs(d), close = i < 9; if (!close && (away > farthest + 2 || (d < 0 && away > high * .5 + 3))) continue; for (let q = 0; q < 8; q++) { const n = next[c * 8 + q]; if (n >= 0 && !been.has(n)) { been.add(n); todo.push(n); } }
            if (!(flag[c] & 1) && !(flag[c] & 4)) continue; if (away > farthest) continue; now.add(c); let k = land.get(c); if (!k) land.set(c, k = { c, ready: false, used: tick }); k.used = tick; k.away = away;
            if (k.ready) showCell(k); else if (!cities.around(c).some(i => !cities.made.get(i)?.ready && dot(cities.at[i], m) > cos((cities.radius[i] * 1.15 + 1.6) / R))) queue.want('n' + c, away * (d < 0 ? 1.6 : 1), () => fill(c, k));
        }
        for (const c of seenCells) if (!now.has(c)) { hideCell(land.get(c)); queue.leave('n' + c); } seenCells = now;
        // Roads and rivers.
        const show = new Set(), limit = farthest * 1.5; if (high < limit) for (const r of reaches) { if (dot(r.p, f) < cos(min(2.4, (limit + high) / R))) continue; const d = sight(r.p, floorAlt, r.r), away = abs(d); if (away > limit || d < 0 && away > high * .5 + 6) continue; show.add(r); if (r.strip) (r.make === 'river' ? riverStrips : roadStrips).put(r.id, r.strip); else queue.want(r.id, away * .8, () => lie(r)); }
        for (const r of seenReach) if (!show.has(r)) { (r.make === 'river' ? riverStrips : roadStrips).drop(r.id); queue.leave(r.id); } seenReach = show;
        // Cities.
        const chunks = new Set(), range = L.cities * sharp;
        for (let i = 0; i < world.cities.length; i++) {
            const p = cities.at[i]; if (dot(p, f) < .3) { const t = cities.made.get(i); if (t?.mesh) { t.mesh.visible = false; roadStrips.drop('c' + i); } continue; } const rad = cities.radius[i], d = sight(p, floorAlt, rad * 1.15), away = max(.1, abs(d) - rad), t = cities.made.get(i), on = high < range * 1.4 && away < range && (d > 0 || away < high * .4 + 4 || i === start);
            if (!on) { if (t?.mesh) { t.mesh.visible = false; roadStrips.drop('c' + i); } if (away > range * 1.3 || !t) queue.leave('c' + i); if (t?.ready && away > range * 2.5) { cities.forget(i); } continue; }
            if (!t) { const hold = { ready: false }; queue.want('c' + i, away * .55, function* () { hold.city = yield* cities.build(i); cities.made.set(i, hold.city); hold.city.used = tick; }); continue; }
            t.used = tick; t.mesh.visible = t.look > 0; if (t.roads && away < farthest * 1.5) roadStrips.put('c' + i, t.roads); else roadStrips.drop('c' + i); const big = away < 20 * sharp && d > 0 ? 1 : 0, size = L.ground[big] / (rad < 2.6 && big ? 2 : 1); if (t.look < size && !queue.has('p' + i)) queue.want('p' + i, away * .5 - (t.look ? 0 : 30), () => cities.picture(t, size)); else if (t.look > L.ground[0] && away > 42 * sharp && !queue.has('p' + i)) queue.want('p' + i, 60, () => cities.picture(t, L.ground[0]));
            for (const k of t.chunks) {
                const e = sight(k.p, k.alt, 1.4 + k.high * .5), a = abs(e); if (e < 0 && a > high * .5 + 2) continue; chunks.add(k); const fine = dots / max(a, 1) > L.fine; k.shown ??= {}; const tiny = !fine && dots / max(a, 1) < 13, how = fine ? 2 : tiny ? 0 : 1; if (k.shown.how !== how) { drop(k); k.shown.how = how; }
                if (fine) for (const [name, part] of k.near) pool(name, false).put(k.id, part); else for (const [name, part] of k.far) if (!tiny || name[0] !== '=') pool(name, true).put(k.id, part);
                const kp = min(1, (reach / max(a - 1.3, 1)) ** 2), m = a > farthest ? 0 : min(k.trees.n, Math.ceil(k.trees.n * min(1, kp * 1.05 + .02) / 16) * 16); if (m) trees.put(k.id, k.trees, m); else trees.drop(k.id);
            }
        }
        for (const k of seenChunks) if (!chunks.has(k)) { drop(k); trees.drop(k.id); k.shown.how = null; } seenChunks = chunks;
        // Keep what was seen lately, let go of the rest.
        if (land.size > 2600) for (const [c, k] of land) if (k.used < tick - 40 && !seenCells.has(c)) { land.delete(c); if (land.size < 2000) break; }
        const ready = [...cities.made.values()].filter(t => t.ready); if (ready.length > 26) { ready.sort((a, b) => a.used - b.used); for (const t of ready.slice(0, ready.length - 26)) if (t.used < tick) { for (const k of t.chunks) { drop(k); trees.drop(k.id); seenChunks.delete(k); } roadStrips.drop('c' + t.i); cities.forget(t.i); } }

        function showCell(k) {
            const a = max(k.away - 1.2, 1), id = 'n' + k.c; if (k.trees) { const kp = min(1, (reach / a) ** 2) , m = min(k.trees.n, Math.ceil(k.trees.n * min(1, kp * 1.05 + .02) / 8) * 8); trees.put(id, k.trees, m); }
            const fine = dots / max(k.away, 1) > L.fine; if (k.fine !== fine) { hideThings(k); k.fine = fine; } if (dots / a > 14) { if (fine) for (const [n, p] of k.near) pool(n, false).put(id, p); else for (const [n, p] of k.far) pool(n, true).put(id, p); } else hideThings(k); if (k.strip) roadStrips.put(id, k.strip);
        }
    }
    let queueFar = 60; const midCache = new Map(), mids = c => { let m = midCache.get(c); if (!m) { if (midCache.size > 30000) midCache.clear(); midCache.set(c, m = cellPoint(N, c)); } return m; };
    const hideThings = k => { const id = 'n' + k.c; if (k.near) for (const n of k.near.keys()) pools.get('near ' + n)?.drop(id); if (k.far) for (const n of k.far.keys()) pools.get('far ' + n)?.drop(id); };
    function hideCell(k) { if (!k) return; const id = 'n' + k.c; trees.drop(id); roadStrips.drop(id); hideThings(k); k.fine = null; }
    function drop(k) { for (const n of k.near.keys()) pools.get('near ' + n)?.drop(k.id); for (const n of k.far.keys()) pools.get('far ' + n)?.drop(k.id); }

    // ---- Buildings of the game push aside what stands there. The ground under them is made level a moment later, and rises again when they are gone.
    const later = [], deaf = terrain.listen?.(sites => { for (const q of sites) settle([q.x, q.y, q.z], q.r * 1.5 + .12); });
    function minds(state) {
        if (!state?.buildings) return; const here = new Set(); for (const b of state.buildings) { here.add(b.id); if (stood.has(b.id)) continue; const q = { p: [b.x, b.y, b.z], r: (BUILDINGS[b.type]?.size || .7) * 1.02 }; stood.set(b.id, q); clear(q.p, q.r); if (!deaf) later.push([tick + 12, q]); }
        if (stood.size > here.size) for (const [id, q] of stood) if (!here.has(id)) { stood.delete(id); if (!deaf) later.push([tick + 12, q]); }
        for (let i = 0; i < later.length;) if (later[i][0] <= tick) { const [, q] = later.splice(i, 1)[0]; settle(q.p, q.r * 1.8 + .4); } else i++;
    }

    const T0 = { ms: 0, most: 0 }; let was = [0, 0, 0, 0, 0, 0], game = null;
    const api = {
        group, clear, settle, cities, mood, fillAt: p => { const c = cellAt(N, ...p); return fill(c, { c }); },
        update(view, state) {
            tick++; const f = bend.f, d = view.dist ?? 30, uDay = shared.uDay.value; mood.uSeason.value.set(cos((uDay - 15) * .0172142), sin((uDay - 15) * .0172142));
            if (state !== game) { if (stood.size) api.reset(); game = state; } if (state && tick % 5 === 0) minds(state);
            const e = (view.camera || view).position, now = [f[0], f[1], f[2], d, e.x, e.y, e.z], moved = !last || hypot(f[0] - last[0], f[1] - last[1], f[2] - last[2]) * R > min(1.2, d * .03) || abs(Math.log(d / last[3])) > .03 || hypot(e.x - last[4], e.y - last[5], e.z - last[6]) > d * .04;
            const t = performance.now(); if (d > L.cities * 1.8) { group.visible = false; return; } group.visible = true;
            if (moved && tick % 3 === 0 || fresh && tick % 6 === 0 || tick % 90 === 0) { last = now; fresh = false; look2(view); T0.look = performance.now() - t; } if (queue.run(L.ms)) fresh = true; for (const p of all) p.flush(); roadStrips.flush(); riverStrips.flush(); T0.ms = performance.now() - t; T0.most = max(T0.most, T0.ms);
        },
        // Everything in sight at once, for the time behind a loading screen. `tell` is told how far it is, 0 to 1.
        async warm(tell, view = cam && { camera: cam.eye, dist: cam.dist, height: cam.high || 900 }) {
            if (!view) return; minds(game); const end = performance.now() + 20000; let most = 1; group.visible = true;
            try { for (let r = 0; r < 900 && performance.now() < end; r++) { tick++; look2(view); if (!queue.size) break; most = max(most, queue.size); if (typeof tell === 'function') tell(1 - queue.size / most); queue.run(40); await new Promise(go => setTimeout(go)); } }
            finally { look2(view); for (const p of all) p.flush(true); roadStrips.flush(true); riverStrips.flush(true); }                    // (`tell` may throw when time is up)
        },
        // What lies at a place: 'street' (streets and houses), 'park', 'road', 'river', 'field', 'forest', 'bare' or 'open'; and the city whose ground it is, or -1.
        groundUse(place) {
            const p = Array.isArray(place) ? place : [place.x, place.y, place.z], c = cellAt(N, ...p), city = cities.around(c).find(i => dot(p, cities.at[i]) > cos(cities.radius[i] / R)) ?? -1, in_ = cities.ask(p, c); if (in_) return { kind: in_ === 2 ? 'park' : 'street', city };
            if (roadLines.gap(p, c) < .02) return { kind: 'road', city }; if (waterLines.gap(p, c) < 0) return { kind: 'river', city }; const v = terrain.coverAt(p); return { kind: v.forest > .5 ? 'forest' : v.farm > .4 ? 'field' : v.bare > .6 ? 'bare' : 'open', city };
        },
        see() {}, stats: () => ({ calls: all.filter(p => p.mesh.visible).length + [...cities.made.values()].filter(t => t.mesh?.visible).length + 2, triangles: all.reduce((s, p) => s + (p.mesh.visible ? p.triangles() : 0), 0), trees: trees.count, waiting: queue.size, cells: seenCells.size, cities: cities.made.size, ms: T0.ms, most: T0.most, look: T0.look, pools: all.filter(p => p.count).map(p => `${p.mesh.name} ${p.count}`) }),
        // A new game on the same planet: what the last one had cleared grows back.
        reset() { cleared.clear(); clears = 0; stood.clear(); later.length = 0; for (const c of seenCells) hideCell(land.get(c)); land.clear(); for (const i of [...cities.made.keys()]) { const t = cities.made.get(i); for (const k of t.chunks || []) { drop(k); trees.drop(k.id); } roadStrips.drop('c' + i); cities.forget(i); } seenCells.clear(); seenChunks.clear(); last = null; },
        dispose() {
            deaf?.(); for (const p of all) p.dispose(); roadStrips.dispose(); riverStrips.dispose(); for (const i of [...cities.made.keys()]) cities.forget(i); quad.dispose(); treeSkin.userData.free(); freeFaces();
            for (const m of [treeSkin, stone, roadStrips.mesh.material, riverStrips.mesh.material]) { m.userData.shadow?.dispose(); m.dispose(); } land.clear(); cleared.clear(); group.clear();
        }
    };
    let fresh = true; return api;
}
