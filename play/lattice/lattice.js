// Lattice: what one sees and touches. The rules are in rules.js, the other side in mind.js, the levels in levels.js.
import { createGame, board, STEP, FULL } from './rules.js'; import { createMind } from './mind.js'; import { createPaint, INK, LIME } from './paint.js'; import { createSound } from './sound.js'; import { level as spec, HINTS } from './levels.js';
const $ = id => document.getElementById(id), stage = $('stage'), canvas = $('board'), clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = t => t * t * (3 - 2 * t), rnd = (a, b) => a + (b - a) * Math.random(), store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private window */ } } };
let P; try { P = createPaint(canvas); } catch (e) { $('hint').textContent = 'This device cannot draw the game: it needs WebGL 2.'; $('hint').style.top = '45%'; $('hint').className = 'on'; throw e; }
const sound = createSound(), still = matchMedia('(prefers-reduced-motion: reduce)').matches, query = new URLSearchParams(location.search); let g, mind, at = clamp(+(query.get('level') || store.get('lattice') || 1) || 1, 1, 999), state = 'play', since = 0, plan = [], fly = [], sparks = [], arrive = new Map(), clock = 0, seen = {}, shown = null, S = null, pointer = null, orbit = 0, heat = null, flash = [0, 0, 0], rowsWant = 21;

/* ---------- places: you are below (or, on a wide screen, on the left) ---------- */

function fit() {
    const w = stage.clientWidth, h = stage.clientHeight, unit = Math.min(devicePixelRatio || 1, 3), wide = w > h * 1.05, u = Math.max(3, Math.round(Math.max(2.6, Math.min(5, w / 400)) * unit)), top = 72, foot = 58, hw = w * unit, hh = (h - top - foot) * unit, across = wide ? g.R : g.C, down = wide ? g.C : g.R, cu = clamp(Math.floor(Math.min((hw - 8 * unit) / across, hh / down) / u), 7, 15);
    P.size(Math.round(hw), Math.round(h * unit)); const cell = cu * u, X = Math.round((hw - across * cell) / 2 + cell / 2), Y = Math.round(top * unit + (hh - down * cell) / 2 + cell / 2); S = { w, h, unit, wide, u, dot: u - Math.max(1, Math.round(u * .2)), cu, cell, X, Y, patch: cu - 2, speck: Math.max(1, Math.round(unit)) };
    const e = place(g.C >> 1, wide ? 3.6 : g.R / 2 + 2.6); $('hint').style.top = (wide ? h - 54 : e[1] / unit) + 'px'; heat = new Float32Array(g.N);
}
const place = (c, r) => S.wide ? [S.X + (g.R - 1 - r) * S.cell, S.Y + c * S.cell] : [S.X + c * S.cell, S.Y + r * S.cell], where = (x, y) => { const px = (x * S.unit - S.X) / S.cell, py = (y * S.unit - S.Y) / S.cell; return S.wide ? [py, g.R - 1 - px] : [px, py]; }, of = i => place(g.col(i), g.row(i)), COLOR = [null, LIME, INK];

/* ---------- a level ---------- */

const live = f => rowsWant = f;
function begin(n) {
    at = n; const w = stage.clientWidth, h = stage.clientHeight, L = spec(n); rowsWant = w > h * 1.05 ? 21 : clamp(Math.floor((h - 130) / (w / 13.4)) | 1, 19, 23) - (Math.floor((h - 130) / (w / 13.4)) % 2 ? 0 : 1) | 1; const map = L.map ? L.map(13, rowsWant) : board(L.seed, 13, rowsWant, L.board); g = createGame({ map, seed: L.seed, ...L.game }); mind = L.mind ? createMind(g, 2, L.mind) : { step() {} }; for (const f of L.start || []) f(g);
    state = 'play'; since = 0; plan = []; sparks = []; arrive.clear(); fit(); g.news.length = 0; for (let i = 0; i < g.N; i++) if (g.own[i] || g.land[i]) arrive.set(i, { t: -.15 - .5 * Math.random(), from: null }); $('level').textContent = `Level ${n}`; shown = null; hint(); store.set('lattice', n);
}
// One short line at a time, and only while it helps.
function hint(text) { const L = HINTS[at] || [], h = text !== undefined ? text : L.find(([, done]) => !done(g, seen))?.[0] || ''; if (h !== shown) { shown = h; $('hint').className = ''; setTimeout(() => { if (shown === h) { $('hint').textContent = h; if (h) $('hint').className = 'on'; } }, h && $('hint').textContent ? 260 : 0); } }

/* ---------- hands ---------- */

// Tap or paint dots: squares come as soon as there are any. Tap the other's: the fighters go there. Tap your own: it comes back; your core: the fighters come home.
const wanted = i => i >= 0 && i < g.N && !g.own[i] && !g.land[i], reach = i => g.free(1, i) || g.near[i].some(j => plan.includes(j));
function find(e) {
    const [c, r] = where(e.clientX, e.clientY), i = Math.round(r) * g.C + Math.round(c), inside = Math.round(c) >= 0 && Math.round(c) < g.C && Math.round(r) >= 0 && Math.round(r) < g.R, off = Math.max(Math.abs(c - Math.round(c)), Math.abs(r - Math.round(r)));
    if (inside && g.own[i] === 2) return ['foe', i]; if (inside && g.own[i] === 1 && (off < .36 || g.inCore[i])) return ['own', i]; if (inside && plan.includes(i)) return ['plan', i]; if (inside && wanted(i) && reach(i)) return ['dot', i];
    let b = -1, l = 1.45; for (let j = 0; j < g.N; j++) if (wanted(j) && g.free(1, j)) { const d = Math.hypot(g.col(j) - c, g.row(j) - r); if (d < l) { l = d; b = j; } } if (b >= 0) return ['dot', b]; return inside && wanted(i) ? ['far', i] : ['', -1];
}
function want(i) { if (!plan.includes(i) && wanted(i)) { plan.push(i); sound.play('plan', plan.length); } }
// Everything between where the finger was and where it is, by whole steps, never cornerwise.
function paint(e) { const [c, r] = where(e.clientX, e.clientY), a = Math.round(c), b = Math.round(r); let { c: x, r: y } = pointer; while (x !== a || y !== b) { if (Math.abs(a - x) >= Math.abs(b - y)) x += Math.sign(a - x); else y += Math.sign(b - y); if (x >= 0 && x < g.C && y >= 0 && y < g.R) { const i = y * g.C + x; if (wanted(i) && (reach(i) || pointer.any)) want(i); } } pointer.c = x; pointer.r = y; }
stage.addEventListener('pointerdown', e => {
    if (e.target.closest('button, a') || pointer) return; e.preventDefault(); sound.wake(); if (state !== 'play') { if (since > .9) begin(state === 'won' ? at + 1 : at); return; } try { stage.setPointerCapture(e.pointerId); } catch { /* gone */ } const [k, i] = find(e), [c, r] = where(e.clientX, e.clientY); pointer = { id: e.pointerId, k, i, c: k === 'dot' ? g.col(i) : Math.round(c), r: k === 'dot' ? g.row(i) : Math.round(r), x: e.clientX, y: e.clientY, moved: false, any: k === 'dot' || k === 'own' || k === 'plan' }; seen.touch = 1; if (k === 'dot') want(i); else if (k === 'foe') { g.mark(1, i); seen.mark = 1; } else if (k === 'far') pointer.any = true;
});
stage.addEventListener('pointermove', e => { if (!pointer || pointer.id !== e.pointerId || state !== 'play') return; if (!pointer.moved && Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y) < Math.max(9, S.cell / S.unit * .5)) return; if (!pointer.moved) { pointer.moved = true; if (pointer.k === 'far') want(pointer.i); } paint(e); });
const up = e => { if (!pointer || pointer.id !== e.pointerId) return; const { k, i, moved } = pointer; pointer = null; if (moved || state !== 'play' || e.type === 'pointercancel') return; if (k === 'own') { if (g.inCore[i]) g.mark(1, -1); else if (g.take(1, i)) seen.take = 1; } else if (k === 'plan') plan = plan.filter(j => j !== i); else if (k === 'far') { // a dot farther out: the way there is laid by itself
    const from = new Int16Array(g.N).fill(-2), q = []; for (let j = 0; j < g.N; j++) if (g.lit[j] === 1 || plan.includes(j)) { from[j] = -1; q.push(j); } for (let n = 0; n < q.length && from[i] === -2; n++) for (const j of g.near[q[n]]) if (from[j] === -2 && wanted(j)) { from[j] = q[n]; q.push(j); } const l = []; for (let j = i; j >= 0 && from[j] !== -2 && from[j] !== -1; j = from[j]) l.unshift(j); l.forEach(want); } };
for (const t of ['pointerup', 'pointercancel']) stage.addEventListener(t, up); for (const t of ['contextmenu', 'dblclick', 'touchmove']) stage.addEventListener(t, e => e.preventDefault(), { passive: false });

/* ---------- what flies about ---------- */

const chips = (x, y, col, n, v = 1, life = .9) => { if (fly.length > 1600) return; for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, w = rnd(.2, 1) * v * 3 * S.cell; fly.push({ x: x + rnd(-.35, .35) * S.cell, y: y + rnd(-.35, .35) * S.cell, vx: Math.cos(a) * w, vy: Math.sin(a) * w, t: 0, life: life * rnd(.6, 1.2), col, turn: rnd(0, 6), spin: rnd(-5, 5) }); } };
// A spark along the dots, bright in front with a fine tail: [places], how fast (dots a second), and what then.
const spark = (way, col, pace, then, delay = 0, size = 1) => sparks.push({ way, col, pace, then, u: -delay * pace, size });
function road(own) { const l = []; for (const s of g.stars) for (const j of g.near[s]) if (g.lit[j] === own) l.push([s, j]); if (!l.length) return null; const [s, j] = l[Math.floor(Math.random() * l.length)], from = new Map([[j, -1]]), q = [j]; for (let k = 0; k < q.length; k++) { if (g.inCore[q[k]]) { const way = []; for (let i = q[k]; i >= 0; i = from.get(i)) way.unshift(i); return [s, ...way].map(i => [g.col(i), g.row(i)]); } for (const n of g.near[q[k]]) if (g.lit[n] === own && !from.has(n)) { from.set(n, q[k]); q.push(n); } } return null; }
const orbiter = (own, k, n) => { const a = orbit * .55 + k / Math.max(1, n) * 6.283, m = g.core[own]; return place(g.col(m) + Math.cos(a) * 2.3, g.row(m) + Math.sin(a) * 2.3); };
function news() {
    for (const e of g.news) {
        const mine = e.own === 1; if (e.type === 'put') { const n = Math.floor(g.bank[e.own]); arrive.set(e.i, { t: 0, from: orbiter(e.own, n, n + 1) }); if (mine) { sound.play('put', g.row(e.i) + g.col(e.i)); seen.put = (seen.put || 0) + 1; } }
        else if (e.type === 'join') { const o = e.o; o.lit = clock; if (o.own === 1) { sound.play(o.k, o.cells.length); seen[o.k] = 1; } }
        else if (e.type === 'shot') { const [x, y] = [g.col(e.i), g.row(e.i)], to = e.j !== undefined ? [g.col(e.j), g.row(e.j)] : [e.x, e.y], col = COLOR[e.own], hit = COLOR[3 - e.own]; spark([[x, y], to], col, 26, () => { const [a, b] = place(...to); chips(a, b, hit, Math.min(10, Math.round(e.p * .8)), .8, .7); sound.play('hit', e.own); }, 0, 1 + (e.o.cells.length - 3) * .35); sound.play('shot', e.own * 10 + e.o.cells.length); if (mine) seen.shot = 1; }
        else if (e.type === 'zap') { const a = place(e.x, e.y), b = place(e.x1, e.y1); fly.push({ x: a[0], y: a[1], x1: b[0] + rnd(-.3, .3) * S.cell, y1: b[1] + rnd(-.3, .3) * S.cell, t: 0, life: .12, col: COLOR[e.own], zap: 1 }); if (Math.random() < .5) sound.play('zap', e.own); }
        else if (e.type === 'fall') { const [x, y] = of(e.i); chips(x, y, COLOR[e.own], still ? 8 : 34, 1.1, 1.1); arrive.delete(e.i); sound.play('fall', e.own); if (e.own === 2) seen.fall = 1; }
        else if (e.type === 'take') { const [x, y] = of(e.i); chips(x, y, COLOR[e.own], 10, .5, .5); arrive.delete(e.i); sound.play('take'); }
        else if (e.type === 'die') { const [x, y] = place(e.s.x, e.s.y); chips(x, y, COLOR[e.s.own], 7, .8, .7); sound.play('die', e.s.own); }
        else if (e.type === 'new') { const way = road(e.own); if (way) spark(way, COLOR[e.own], 13, () => { flash[e.own] = 1; }, 0, 1); else flash[e.own] = 1; }
        else if (e.type === 'core') { const [x, y] = of(e.i); if (Math.random() < .4) chips(x, y, COLOR[e.own], 3, .9, .8); if (mine) sound.play('alarm'); } else if (e.type === 'launch' && e.s.own === 1) sound.play('launch');
        else if (e.type === 'over') { const lost = 3 - e.won; for (let i = 0; i < g.N; i++) if (g.own[i] === lost) { const [x, y] = of(i); chips(x, y, COLOR[lost], g.inCore[i] ? 60 : 16, g.inCore[i] ? 2.4 : 1.2, 1.8); } state = e.won === 1 ? 'won' : 'lost'; since = 0; plan = []; sound.play(state); hint(e.won === 1 ? `Level ${at + 1}` : 'Tap to try again'); }
    } g.news.length = 0;
}

/* ---------- drawing ---------- */

const MASK = {}; // which small squares make a hollow square, a full one, and in which order they go
function mask(n) { return MASK[n] ||= (() => { const l = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) l.push([i, j, ((i * 73 + j * 151 + (i * j) * 37) % 97) / 97, Math.min(i, j, n - 1 - i, n - 1 - j)]); return l; })(); }
// One square of a station, n small squares wide, its middle at x, y. full 0 … 1: hollow to filled; hp 0 … 1: how many are left; from, t: they fly in from there.
function patch(x, y, n, col, alpha, full, hp, arr, rim = 2) { const u = S.u, o = -(n - 1) / 2 * u, d = S.dot; for (const [i, j, k, edge] of mask(n)) { if (k > hp) continue; const inner = edge >= rim, a = alpha * (inner ? full : 1) * (.9 + .1 * k); if (a < .02) continue; let px = x + o + i * u, py = y + o + j * u, s = d, turn = 0; if (arr) { const t = clamp((arr.t - k * .16) / .3, 0, 1); if (t < 1) { const e = ease(t), b = Math.sin(t * 3.14) * (k - .5) * S.cell * 1.4; if (arr.from) { px = arr.from[0] + (px - arr.from[0]) * e + b; py = arr.from[1] + (py - arr.from[1]) * e - b * .6; s = d * (.7 + .3 * e); turn = (1 - e) * (k - .5) * 5; } else { if (t <= 0) continue; const f = (1 - e) * S.cell * 3; px += Math.cos(k * 40) * f; py += Math.sin(k * 40) * f; s = d * e; turn = (1 - e) * 4; } } } P.dot(px, py, s, col, a, turn); } }
function draw(dt) {
    const u = S.u, d = S.dot, C = g.C, n = S.patch, bright = Math.floor(g.bank[1]) >= 1;
    for (let i = 0; i < g.N; i++) heat[i] *= Math.exp(-dt / .34); if (pointer) heat[clamp(Math.round(pointer.r), 0, g.R - 1) * C + clamp(Math.round(pointer.c), 0, C - 1)] = 1;
    // the dots; where a square can go they are bigger
    const breathe = .55 + .25 * Math.sin(clock * 3.2); for (let i = 0; i < g.N; i++) { if (g.own[i] || g.land[i]) continue; const [x, y] = of(i), f = state === 'play' && g.free(1, i); if (plan.includes(i)) { patch(x, y, n, LIME, .30, 0, 1, null, 1); continue; } if (f) P.dot(x, y, bright ? u * 2.2 : u * 1.4, LIME, bright ? breathe : .35); else P.dot(x, y, S.speck + heat[i] * 1.6 * S.unit, INK, .3 + .7 * heat[i]); }
    // stars and rocks
    for (let i = 0; i < g.N; i++) if (g.land[i]) { const [x, y] = of(i), a = arrive.get(i), k = a ? ease(clamp(a.t / .5, 0, 1)) : 1; if (g.land[i] === 1) { const r = (n - 1) >> 1, p = 1 + .12 * Math.sin(clock * 2.4 + i); for (let j = -r; j <= r; j++) for (let q = -r; q <= r; q++) { const m = Math.abs(j) + Math.abs(q), s = Math.min(Math.abs(j), Math.abs(q)); if (m <= r && s * (r - m + 2) <= r * p * .9 + 1 && (s === 0 || m < r * .72 * p)) P.dot(x + q * u, y + j * u, d * k, INK, k * clamp(1.15 - m / r * .75, .2, 1) * (.8 + .2 * p)); } } else for (const [q, j, h, edge] of mask(n)) if (edge > 0 || h > .5) P.dot(x + (q - (n - 1) / 2) * u, y + (j - (n - 1) / 2) * u, d * k, INK, (.14 + .12 * h) * k); }
    // the stations
    for (let i = 0; i < g.N; i++) { const own = g.own[i]; if (!own || g.inCore[i]) continue; const [x, y] = of(i), o = g.group[i], on = g.lit[i] === own, a = arrive.get(i), age = o ? clamp((clock - (o.lit ?? -9)) / .25, 0, 1) : 0, full = o && on ? age : 0; if (a && a.t > .5) arrive.delete(i); patch(x, y, n, COLOR[own], on ? 1 : .32, full, clamp(g.hp[i] / FULL + (a ? .7 : 0), .12, 1), a); }
    // what belongs together closes up
    for (const o of g.groups) { const on = o.cells.every(c => g.lit[c]), col = COLOR[o.own], age = clamp((clock - (o.lit ?? -9)) / .25, 0, 1); if (!on) continue; const has = new Set(o.cells); for (const i of o.cells) for (const [dc, dr] of [[1, 0], [0, 1]]) { const j = i + dc + dr * C; if (!has.has(j) || (dc && g.col(i) === C - 1)) continue; const [x, y] = of(i), [x1, y1] = of(j), ux = Math.sign(x1 - x), uy = Math.sign(y1 - y); for (let q = 0; q < n; q++) for (let e = 0; e < S.cu - n; e++) { const f = (n - 1) / 2 + 1 + e, s = q - (n - 1) / 2; P.dot(x + (ux ? ux * f : s) * u, y + (uy ? uy * f : s) * u, d, col, .92 * age); } } if (o.k === 'hangar') { const [x, y] = of(o.cells[0]), [x1, y1] = of(o.cells[3]), busy = clamp(1 - o.cd / g.Q.hangar.every, 0, 1), r = 1 + Math.round(busy * 2); for (let j = -r; j <= r; j++) for (let q = -r; q <= r; q++) P.dot((x + x1) / 2 + q * u, (y + y1) / 2 + j * u, u, [.027, .035, .047], 1); } }
    // the cores, with the squares that wait going round them
    for (const own of [1, 2]) { if (g.over && g.over !== own) continue; const [x, y] = of(g.core[own]), big = S.cu * 3 - 2, hp = g.corehp[own] / g.Q.corehp, a = arrive.get(g.core[own]); patch(x, y, big, COLOR[own], 1, .16, .1 + .9 * hp, a, Math.max(3, Math.round(S.cu * .55))); const r = Math.round(S.cu * .42), f = flash[own]; for (let j = -r; j <= r; j++) for (let q = -r; q <= r; q++) P.dot(x + q * u, y + j * u, d + f * u * .2, COLOR[own], .82 + .18 * f); const m = Math.floor(g.bank[own]); for (let k = 0; k < m; k++) { const [px, py] = orbiter(own, k, m); for (const [q, j] of [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]]) P.dot(px + q * u * 1.5, py + j * u * 1.5, u * 1.35, COLOR[own], .95); } }
    // fighters: one small square each
    for (const s of g.ships) { const [x, y] = place(s.x, s.y), a = S.wide ? Math.atan2(-Math.cos(s.a), Math.sin(s.a)) * -1 + 1.5708 : s.a, vx = S.wide ? -s.vy : s.vx, vy = S.wide ? s.vx : s.vy; for (let k = 1; k < 5; k++) P.dot(x - vx * S.cell * .035 * k, y - vy * S.cell * .035 * k, u * (2.2 - k * .4), COLOR[s.own], .5 - k * .1, a); P.dot(x, y, u * 3.1, COLOR[s.own], 1, a); }
    // where they are sent
    if (g.goal[1] >= 0 && g.own[g.goal[1]] === 2 && state === 'play') { const [x, y] = of(g.goal[1]), r = S.cell * (.62 + .05 * Math.sin(clock * 6)); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (let k = 0; k < 3; k++) { P.dot(x + a * (r - k * u), y + b * r, d, LIME, 1); if (k) P.dot(x + a * r, y + b * (r - k * u), d, LIME, 1); } }
    for (const s of sparks) { const end = s.way.length - 1, len = []; let sum = 0; for (let k = 0; k < end; k++) { len.push(Math.hypot(s.way[k + 1][0] - s.way[k][0], s.way[k + 1][1] - s.way[k][1])); sum += len[k]; } s.sum = sum; const pos = v => { v = clamp(v, 0, sum); let k = 0; while (k < end - 1 && v > len[k]) v -= len[k++]; const f = len[k] ? v / len[k] : 0; return place(s.way[k][0] + (s.way[k + 1][0] - s.way[k][0]) * f, s.way[k][1] + (s.way[k + 1][1] - s.way[k][1]) * f); }; if (s.u < 0) continue; for (let q = 0; q < 14; q++) { const v = s.u - q * .13; if (v < 0) break; if (v > sum) continue; const [x, y] = pos(v); P.dot(x, y, (q ? 1.5 - q * .06 : 3) * S.unit * s.size, s.col, q ? .75 * (1 - q / 14) ** 1.5 : 1); } }
    for (const p of fly) { const k = p.t / p.life; if (p.zap) { for (let q = 0; q < 4; q++) { const f = clamp(k - q * .12, 0, 1); P.dot(p.x + (p.x1 - p.x) * f, p.y + (p.y1 - p.y) * f, u * .8, p.col, .9 - q * .2); } } else P.dot(p.x, p.y, d * (1 - k * .5), p.col, (1 - k) ** 1.3 * .95, p.turn); } P.show();
}

/* ---------- time ---------- */

let last = 0, left = 0; function tick(dt) {
    clock += dt; since += dt; orbit += dt; for (const own of [1, 2]) flash[own] *= Math.exp(-dt / .2); for (const a of arrive.values()) a.t += dt; for (const [i, a] of arrive) if (a.t > 1.2) arrive.delete(i);
    if (state === 'play') { left += dt; while (left >= STEP) { left -= STEP; if (seen.touch || at > 1) mind.step(STEP); if (plan.length) { plan = plan.filter(wanted); if (g.bank[1] >= 1) { const i = plan.find(j => g.free(1, j)); if (i !== undefined && g.put(1, i)) plan = plan.filter(j => j !== i); } } g.step(); if (g.over) break; } hint(); } else if (state === 'won' && since > 2.4) begin(at + 1); news();
    for (const p of fly) { p.t += dt; if (!p.zap) { p.x += p.vx * dt; p.y += p.vy * dt; const f = Math.exp(-dt * 2.4); p.vx *= f; p.vy *= f; p.turn += p.spin * dt; } } fly = fly.filter(p => p.t < p.life); for (const s of sparks) { s.u += s.pace * dt; if (s.sum !== undefined && s.u >= s.sum && !s.done) { s.done = true; s.then?.(); } } sparks = sparks.filter(s => !(s.done && s.u > s.sum + 1.9));
}
const frame = now => { const dt = Math.min(.05, last ? (now - last) / 1000 : 0); last = now; if (!tools.hold) { tick(dt); draw(dt); } requestAnimationFrame(frame); }, tools = globalThis.lattice = { get g() { return g; }, get state() { return state; }, get plan() { return plan; }, get S() { return S; }, get mind() { return mind; }, set mind(m) { mind = m; }, begin, of, seen, P, hold: false, run(sec) { for (let t = 0; t < sec; t += STEP) tick(STEP); draw(STEP); } };
const label = () => { $('sound').textContent = sound.on ? 'Sound on' : 'Sound off'; }; sound.on = store.get('play-sound') !== 'off'; label(); $('sound').onclick = () => { sound.on = !sound.on; sound.wake(); store.set('play-sound', sound.on ? 'on' : 'off'); label(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { pointer = null; sound.rest(); } else if (seen.touch) sound.wake(); }); let size = ''; new ResizeObserver(() => { const s = stage.clientWidth + 'x' + stage.clientHeight; if (s === size) return; const first = !size; size = s; if (!first) fit(); }).observe(stage); begin(at); requestAnimationFrame(frame);
