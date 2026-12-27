// Overrun: the panel, the finger, the light. The rules are in rules.js.
import { createGame, offer, special, PERKS, MOST, WIDE, LONG, STEP } from './rules.js';
import { createSound } from './sound.js';

const $ = id => document.getElementById(id), clamp = (v, a, b) => v < a ? a : v > b ? b : v, still = matchMedia('(prefers-reduced-motion: reduce)'), rnd = Math.random, TAU = Math.PI * 2;
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private window: play on */ } } };
const stage = $('stage'), canvas = $('field'), ctx = canvas.getContext('2d'), sound = createSound(), hash = (x, y, s = 0) => { let h = Math.imul(x * 374761 + y * 668265 + s * 9176 + 1, 2654435761); h = Math.imul(h ^ (h >>> 15), 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
let saved = { level: 1, perks: {}, seen: {} }; try { saved = { ...saved, ...JSON.parse(store.get('overrun') || '{}') }; } catch { /* what was kept cannot be read: begin again */ } const keep = () => store.set('overrun', JSON.stringify(saved));

/* ---------- colours: every one in sixteen strengths, so that nothing is mixed while drawing ---------- */

const INK = [242, 245, 247], TINT = [[128, 140, 152], [200, 255, 62], [255, 96, 78], [88, 190, 255], [186, 140, 255]], WHITE = [255, 255, 255];
const shades = c => Array.from({ length: 17 }, (_, i) => `rgba(${c[0]},${c[1]},${c[2]},${(i / 16).toFixed(3)})`), SHADE = TINT.map(shades), PALE = shades(WHITE), GREY = shades(INK);
let inkNow = ''; const ink = s => { if (s !== inkNow) ctx.fillStyle = inkNow = s; }, lit = (table, a) => ink(table[a <= 0 ? 0 : a >= 1 ? 16 : Math.round(a * 16)]);

/* ---------- the panel ---------- */

let g = null, mode = 'title', W = 1, H = 1, D = 1, cell = 5, ox = 0, oy = 0, tall = true, dots = [], gap = 3, time = 0, fails = 0, speed = 1, shake = 0, dim = 1, ended = 0, combo = 0, owned = 0;
function size() {
    D = Math.min(sharp, devicePixelRatio || 1); W = canvas.width = Math.round(stage.clientWidth * D); H = canvas.height = Math.round(stage.clientHeight * D); inkNow = ''; const upright = H > W * .95; if (g && upright !== tall) turn(); tall = upright; const top = (tall ? 112 : 84) * D, bottom = 56 * D, w = tall ? WIDE : LONG, h = tall ? LONG : WIDE;
    cell = Math.max(2, Math.floor(Math.min((W - 12 * D) / w, (H - top - bottom) / h, 8.4 * D))); ox = Math.round((W - w * cell) / 2); oy = Math.round(top + (H - top - bottom - h * cell) / 2); lay();
}
// The field lies down or stands up with the screen; everything on it goes along.
function turn() { const flip = o => { const x = o.x, y = o.y; if (g.tall) { o.x = g.H - y; o.y = x; } else { o.x = y; o.y = g.W - x; } if ('vx' in o) { const u = o.vx, v = o.vy; if (g.tall) { o.vx = -v; o.vy = u; } else { o.vx = v; o.vy = -u; } } }; g.blocks.forEach(flip); g.units.forEach(flip); [g.W, g.H] = [g.H, g.W]; g.tall = !g.tall; }
// The dots of the panel, over the whole screen; each belongs to whoever holds the block nearest to it.
function lay() {
    dots = []; if (!g) return; const x0 = -Math.ceil(ox / cell / gap) * gap, y0 = -Math.ceil(oy / cell / gap) * gap; for (let y = y0; y * cell + oy < H + gap * cell; y += gap) for (let x = x0; x * cell + ox < W + gap * cell; x += gap) { let best = null, least = 1e9; for (const b of g.blocks) { const d = Math.hypot(b.x - x, b.y - y) - b.side * .5; if (d < least) { least = d; best = b; } } const out = Math.max(0, -x, -y, x - g.W, y - g.H); dots.push({ x, y, b: best, far: least, own: best ? best.own : 0, k: 0, heat: 0, tint: 1, in: clamp(1 - out / 26, .12, 1), seed: hash(x, y) }); } across = Math.floor((W - ox) / cell / gap) - x0 / gap + 1; first = [x0, y0]; across = dots.findIndex(d => d.y > y0); if (across < 0) across = dots.length;
}
let across = 1, first = [0, 0];

/* ---------- a round ---------- */

// A device that cannot keep up gets fewer dots to an inch, in two steps.
let sharp = 3, slow = 0; function ease(dt) { slow = clamp(slow + (dt > .024 ? dt : -dt * 2), 0, 3); if (slow > 1.6 && sharp > 1.5) { sharp = Math.min(sharp, devicePixelRatio || 1) > 2 ? 2 : 1.5; slow = 0; size(); } }

const looks = new Map(), sparks = [], waves = [], beams = [], shapes = new Map();
// The squares of a block, from the middle outwards; the corners come last, so that it looks round while it grows.
function shape(cap) { if (shapes.has(cap)) return shapes.get(cap); const s = Math.ceil(Math.sqrt(cap)) + 2, c = (s - 1) / 2, odd = Math.ceil(Math.sqrt(cap)) % 2 ? 0 : .5, l = []; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const x = Math.round(i - c) + odd, y = Math.round(j - c) + odd; l.push([x, y, (x ** 6 + y ** 6) ** (1 / 6) + hash(i, j, cap) * .1]); } const seen = new Set(), out = l.sort((a, b) => a[2] - b[2]).filter(([x, y]) => { const k = x + ',' + y; return !seen.has(k) && seen.add(k); }); shapes.set(cap, out); return out; }
const look = b => { let l = looks.get(b); if (!l) looks.set(b, l = { on: new Float32Array(720), hot: new Float32Array(720), born: 0, delay: hash(b.id, 3) * .25 }); return l; };
function begin(level, o = {}) {
    g = createGame({ level, perks: saved.perks, ease: fails, tall, seed: 1 + Math.floor(rnd() * 1e6), ...o }); looks.clear(); sparks.length = waves.length = beams.length = 0; hand.from = []; hand.on = false; time = 0; speed = 1; ended = 0; combo = 0; owned = 1; ghost = 0; lay(); for (const d of dots) d.k = 0;
}
function play() {
    mode = stage.dataset.mode = 'play'; for (const id of ['title', 'won', 'over']) $(id).hidden = true; $('level').hidden = $('redo').hidden = false; $('level').textContent = `Level ${saved.level}`; begin(saved.level); sound.play('go'); $('say').textContent = `Level ${saved.level}`;
}
function demo() { mode = stage.dataset.mode = 'title'; begin(6 + Math.floor(rnd() * 3), { perks: {}, ease: 0 }); }

/* ---------- the finger ---------- */

const hand = { on: false, x: 0, y: 0, from: [], over: null, id: null, moved: 0, sx: 0, sy: 0 }; let tapped = { b: null, at: -9 }, idle = 0;
const under = (x, y) => { let best = null, least = 1e9; for (const b of g.blocks) { const d = Math.max(Math.abs(b.x - x), Math.abs(b.y - y)) - b.side / 2; if (d < least) { least = d; best = b; } } return least * cell < 20 * D ? best : null; };
const spot = e => { const r = canvas.getBoundingClientRect(); hand.x = ((e.clientX - r.left) * D - ox) / cell; hand.y = ((e.clientY - r.top) * D - oy) / cell; };
canvas.addEventListener('pointerdown', e => {
    sound.wake(); if (mode !== 'play' || g.over || hand.id !== null) return; e.preventDefault(); hand.id = e.pointerId; try { canvas.setPointerCapture(e.pointerId); } catch { /* already gone */ } spot(e); hand.sx = hand.x; hand.sy = hand.y; hand.moved = 0; hand.on = true; idle = 0; const b = under(hand.x, hand.y), twice = b && tapped.b === b && time - tapped.at < .38; hand.over = b;
    if (twice) { strike(g.blocks.filter(o => o.own === 1 && o !== b), b); tapped = { b: null, at: -9 }; hand.from = []; hand.done = true; saved.seen.all = 1; return; } hand.done = false; tapped = { b, at: time };
    if (hand.from.length && b && !hand.from.includes(b)) { strike(hand.from, b); hand.from = []; hand.done = true; } else if (b?.own === 1) { hand.from = [b]; sound.play('pick'); } else hand.from = [];
});
canvas.addEventListener('pointermove', e => { if (e.pointerId !== hand.id) return; spot(e); hand.moved = Math.max(hand.moved, Math.hypot(hand.x - hand.sx, hand.y - hand.sy) * cell / D); const b = under(hand.x, hand.y); if (b !== hand.over) { hand.over = b; if (!hand.done && hand.from.length && b?.own === 1 && !hand.from.includes(b)) { hand.from.push(b); sound.play('pick'); } } });
const up = e => { if (e.pointerId !== hand.id) return; hand.id = null; hand.on = false; if (hand.done) return; const b = hand.over; if (hand.moved < 9) { if (b?.own !== 1) hand.from = []; return; } if (e.type === 'pointerup' && b && hand.from.length) strike(hand.from.filter(o => o !== b), b); hand.from = []; };
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, up); canvas.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('touchmove', e => { if (mode === 'play') e.preventDefault(); }, { passive: false });
function strike(from, to) { const n = g.send(from, to); if (n) { saved.seen.drag = 1; if (from.length > 1) saved.seen.swipe = 1; idle = 0; } return n; }

/* ---------- what has happened ---------- */

const spark = (x, y, own, n, fast = 14) => { for (let i = 0; i < n && sparks.length < 420; i++) { const a = rnd() * TAU, v = fast * (.3 + rnd()); sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, long: .25 + rnd() * .35, own }); } }, wave = (x, y, own, power = 1) => { if (waves.length > 7) waves.shift(); waves.push({ x, y, own, t: 0, power }); };
function hear(e) {
    const b = e.b; if (e.type === 'home') { if (e.u.own === 1) { sound.land(combo++ % 15); calm = 0; } look(b).hot[Math.min(719, Math.floor(b.n))] = 1; } else if (e.type === 'bite') { const o = shape(b.cap)[Math.max(0, Math.floor(b.n))]; if (o) { look(b).hot[Math.floor(Math.max(0, b.n))] = 1; spark(b.x + o[0], b.y + o[1], b.own, 1); } spark(e.u.x, e.u.y, e.u.own, 1); if (e.u.own === 1 || b.own === 1) sound.play('bite'); } else if (e.type === 'clash') { spark(e.x, e.y, e.a, 2, 18); spark(e.x, e.y, e.b, 2, 18); if (e.a === 1 || e.b === 1) sound.play('clash'); }
    else if (e.type === 'send') { if (e.own === 1) sound.play('send', e.n); combo = 0; } else if (e.type === 'shot') { beams.push({ x0: b.x, y0: b.y, x1: e.x, y1: e.y, own: b.own, t: 0 }); spark(e.x, e.y, e.own, 3, 16); if (b.own === 1 || e.own === 1) sound.play('shot'); } else if (e.type === 'bounce') { spark(e.u.x, e.u.y, e.u.own, 3, 20); if (e.u.own === 1 || b.own === 1) sound.play('bounce'); }
    else if (e.type === 'take') { const l = look(b); l.hot.fill(1); spark(b.x, b.y, e.own, 14 + b.side * 2, 34); if (e.was) spark(b.x, b.y, e.was, 12, 24); wave(b.x, b.y, e.own, .6 + b.side / 14); if (e.own === 1) { owned = g.blocks.filter(o => o.own === 1).length; sound.play('take', Math.min(8, owned)); if (!still.matches) navigator.vibrate?.(14); } else if (e.was === 1) { sound.play('lose'); shake = Math.max(shake, .7); if (!still.matches) navigator.vibrate?.([20, 40, 30]); } else sound.play('other'); if (b.side > 12) shake = Math.max(shake, .5); hand.from = hand.from.filter(o => o.own === 1); }
    else if (e.type === 'won' || e.type === 'lost') { if (mode === 'play') { sound.play(e.type); speed = .3; } ended = .001; const c = g.blocks[0]; wave(g.W / 2, g.H / 2, e.type === 'won' ? 1 : 2, 2.4); void c; }
}
let calm = 0;

/* ---------- after a round ---------- */

const ART = {
    grow: ['....#....', '...###...', '..#####..', '.###.###.', '....#....', '....#....', '....#....', '....#....', '.........'], fly: ['#...#....', '##..##...', '.##..##..', '..##..##.', '...##..##', '..##..##.', '.##..##..', '##..##...', '#...#....'], hold: ['###...###', '#.......#', '#.#####.#', '..#####..', '..#####..', '..#####..', '#.#####.#', '#.......#', '###...###'], start: ['.........', '.#######.', '.#.....#.', '.#..#..#.', '.#.###.#.', '.#..#..#.', '.#.....#.', '.#######.', '.........'], loot: ['....#....', '....#....', '...###...', '.#######.', '..#####..', '...###...', '..##.##..', '..#...#..', '.........'],
    wall: ['#########', '#########', '##.....##', '##.....##', '##.....##', '.##...##.', '.###.###.', '..#####..', '....#....'], hit: ['.....##..', '....##...', '...##....', '..#####..', '....##...', '...##....', '..##.....', '..#......', '.........'], guns: ['....#....', '..#####..', '.##.#.##.', '.#..#..#.', '#########', '.#..#..#.', '.##.#.##.', '..#####..', '....#....'], chain: ['###......', '###......', '###.#....', '...###...', '..#####..', '...###...', '....#.###', '......###', '......###']
};
function icon(name) { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 45; x.fillStyle = '#C8FF3E'; ART[name].forEach((r, j) => [...r].forEach((v, i) => { if (v === '#') { x.globalAlpha = .82 + hash(i, j, 5) * .18; x.fillRect(i * 5, j * 5, 4, 4); } })); return c; }
function win() {
    const level = saved.level, list = offer(level, saved.perks); fails = 0; saved.level++; keep(); mode = stage.dataset.mode = 'won'; $('won').hidden = false; $('level').hidden = $('redo').hidden = true; mapAt = 0; mapLevel = level; sound.play('square'); $('say').textContent = `Level ${level} won. Pick one.`; $('pickone').textContent = list.length ? 'Pick one' : `Level ${level + 1}`;
    if (!list.length) { const b = document.createElement('button'); b.textContent = 'Next'; b.onclick = play; $('cards').replaceChildren(b); return; }
    $('cards').replaceChildren(...list.map(k => { const b = document.createElement('button'), pips = document.createElement('i'), has = saved.perks[k] || 0; b.type = 'button'; for (let i = 0; i < MOST; i++) { const p = document.createElement('b'); if (i <= has) p.className = 'on'; pips.append(p); } b.append(icon(k), PERKS[k][0], pips); b.onclick = () => { if (mode !== 'won' || b.disabled) return; for (const o of $('cards').children) o.disabled = true; b.className = 'on'; saved.perks[k] = has + 1; keep(); sound.wake(); sound.play('card'); setTimeout(play, 260); }; return b; }));
}
function lose() { fails++; mode = stage.dataset.mode = 'over'; $('over').hidden = false; $('level').hidden = $('redo').hidden = true; $('say').textContent = 'Overrun. Try again.'; $('again').focus({ preventScroll: true }); }
// Ten by ten squares: one for every level. Every tenth is a big one.
const map = $('map'), mx = map.getContext('2d'); let mapAt = 0, mapLevel = 0;
function drawMap(dt) {
    mapAt += dt; const s = 220 * Math.min(3, D), at = (mapLevel - 1) % 100, base = mapLevel - 1 - at; if (map.width !== s) map.width = map.height = s; mx.clearRect(0, 0, s, s); const p = s / 10; for (let i = 0; i < 100; i++) { const x = i % 10, y = 9 - Math.floor(i / 10), won = i < at, now = i === at, what = special(base + i + 1), pop = now ? clamp((mapAt - .12) / .28, 0, 1) : 1, big = now ? 1 + Math.sin(Math.min(1, pop) * Math.PI) * .9 : 1, r = p * (what === 'boss' ? .40 : .31) * big; mx.globalAlpha = won ? .75 + hash(i, 1) * .25 : now ? 1 : i === at + 1 ? .55 + .35 * Math.sin(mapAt * 6) : what ? .34 : .14; mx.fillStyle = won || now && pop > 0 ? now && pop < 1 ? '#fff' : '#C8FF3E' : what === 'boss' ? '#FF604E' : '#F2F5F7'; const cx = (x + .5) * p, cy = (y + .5) * p; if (!won && !now && what === 'guns') { mx.fillRect(cx - r, cy - r, r * 2, r * .5); mx.fillRect(cx - r, cy + r * .5, r * 2, r * .5); mx.fillRect(cx - r, cy - r, r * .5, r * 2); mx.fillRect(cx + r * .5, cy - r, r * .5, r * 2); } else mx.fillRect(cx - r, cy - r, r * 2, r * 2); }
}

/* ---------- drawing ---------- */

const sq = (x, y, s) => ctx.fillRect(Math.round(ox + x * cell - s / 2), Math.round(oy + y * cell - s / 2), s, s);
const glows = new Map(); function glow(own) { if (glows.has(own)) return glows.get(own); const c = document.createElement('canvas'), x = c.getContext('2d'), r = x.createRadialGradient(64, 64, 0, 64, 64, 64), [a, b, d] = TINT[own]; c.width = c.height = 128; const h = x.createRadialGradient(64, 64, 0, 64, 64, 64); void r; for (const [at, v] of [[0, .34], [.35, .16], [.7, .04], [1, 0]]) h.addColorStop(at, `rgba(${a},${b},${d},${v})`); x.fillStyle = h; x.fillRect(0, 0, 128, 128); glows.set(own, c); return c; }
function panel(dt) {
    // Light that the swarms leave on the dots below them.
    for (const u of g.units) { const i = Math.round((u.x - first[0]) / gap), j = Math.round((u.y - first[1]) / gap), d = dots[j * across + i]; if (d && i >= 0 && i < across) { d.heat = Math.min(1, d.heat + dt * 9); d.tint = u.own; } }
    const px = Math.max(1, Math.round(cell * .42)), tile = gap * cell, fade = Math.exp(-dt * 3.2); for (const d of dots) {
        const own = d.b.own; if (d.own !== own) { if (g.t - d.b.took > d.far / 55) { d.own = own; d.k = 1.6; } } const to = d.own ? 1 : 0; d.k += (to - d.k) * Math.min(1, dt * 4); d.heat *= fade; let x = d.x, y = d.y, up = 0; for (const w of waves) { const ex = x - w.x, ey = y - w.y, e = Math.hypot(ex, ey) || 1, r = w.t * 62, k = Math.max(0, 1 - Math.abs(e - r) / 9) * Math.max(0, 1 - w.t / 1.1) * w.power; if (k > 0) { up += k; if (!still.matches) { x += ex / e * k * 1.7; y += ey / e * k * 1.7; } d.tint = w.own || d.tint; } }
        if (d.own && d.k > .02) { lit(SHADE[d.own], d.k * .062 * d.in * dim); ctx.fillRect(Math.round(ox + (d.x - gap / 2) * cell), Math.round(oy + (d.y - gap / 2) * cell), tile, tile); }
        if (d.own) lit(SHADE[d.own], (.17 + .17 * d.k + d.seed * .06) * d.in * dim); else lit(GREY, .13 * Math.max(.6, d.in) * dim); sq(x, y, px); const h = Math.min(1, d.heat * .75 + up * .8); if (h > .04) { lit(SHADE[d.tint], h * dim); sq(x, y, px + Math.round(cell * .5 * h)); }
    }
}
function block(b, dt, danger) {
    const l = look(b), cells = shape(b.cap), n = Math.floor(b.n), T = SHADE[b.own], full = Math.max(1, Math.round(cell * .82)); l.born = Math.min(1, l.born + dt * 2.6); const age = l.born < 1 ? 1 - l.born : 0, most = Math.min(719, Math.max(b.cap, n + 1, Math.ceil(b.n) + 6)), sweep = (time * 26 + b.id * 17) % 90 - 20, hit = g.t - b.hurt < .12 && !still.matches ? (rnd() - .5) * .5 : 0, chosen = hand.from.includes(b);
    ctx.globalAlpha = dim; const r = (b.side * .5 + 9) * cell * (b.own ? 1 : .7) * (chosen ? 1.35 : 1); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(glow(b.own), ox + b.x * cell - r, oy + b.y * cell - r, r * 2, r * 2); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    for (let i = 0; i < most && i < cells.length; i++) {
        const [cx, cy] = cells[i], x = b.x + cx + hit + cx * age * age * 5, y = b.y + cy + cy * age * age * 5, hole = b.kind === 'gun' && (r => r > 1 && r < 3)(Math.max(Math.abs(cx), Math.abs(cy))), on = i < n && !hole; l.on[i] += ((on ? 1 : 0) - l.on[i]) * Math.min(1, dt * 16); l.hot[i] = Math.max(0, l.hot[i] - dt * 4.5); const a = l.on[i];
        if (hole) continue; if (a < .95 && i < b.cap) { lit(b.own ? T : GREY, (.16 - .08 * a) * dim * (1 - age)); sq(x, y, full); } if (a > .05) { const near = Math.abs(cx + cy + 10 - sweep), v = (.66 + hash(cx * 2, cy * 2, b.id) * .22 + (near < 3 ? .14 * (1 - near / 3) : 0)) * (b.own ? 1 : .62) + (chosen ? .15 : 0); lit(T, a * v * dim * (1 - age * .6)); sq(x, y, Math.max(1, Math.round(full * (.5 + .5 * a)))); } if (l.hot[i] > .06) { lit(PALE, l.hot[i] * .9 * dim); sq(x, y, full); }
    }
    if (b.kind === 'gun' && b.own) { ink(SHADE[b.own][5]); for (let i = 0; i < 44; i++) { const a = i / 44 * TAU + time * .12; sq(b.x + Math.cos(a) * 26, b.y + Math.sin(a) * 26, Math.max(1, Math.round(cell * .3))); } }
    if (danger) frame(b, 2, .5 + .5 * Math.sin(time * 14)); if (chosen) frame(b, 1, 1);
}
function frame(b, own, a) { const r = Math.ceil(Math.sqrt(b.cap)) / 2 + 2, s = Math.max(1, Math.round(cell * .55)); lit(SHADE[own], a * dim); for (const u of [-1, 1]) for (const v of [-1, 1]) for (let i = 0; i < 4; i++) { sq(b.x + u * (r - i), b.y + v * r, s); if (i) sq(b.x + u * r, b.y + v * (r - i), s); } }
function labels() { const s = Math.round(13.5 * D); ctx.font = `800 ${s}px 'Saira Expanded', sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; for (const b of g.blocks) { if (look(b).born < 1) continue; const y = oy + (b.y - Math.ceil(Math.sqrt(b.cap)) / 2 - 1.6) * cell, x = ox + b.x * cell; ink('rgba(7,9,12,.75)'); ctx.fillText(Math.floor(b.n), x + D, y + D); lit(b.own ? SHADE[b.own] : GREY, (b.own ? 1 : .7) * dim); ctx.fillText(Math.floor(b.n), x, y); } }
function line(x0, y0, x1, y1, own, a) { const d = Math.hypot(x1 - x0, y1 - y0), n = Math.floor(d / 2.2), s = Math.max(1, Math.round(cell * .5)); lit(SHADE[own], a); for (let i = 1; i < n; i++) { const k = (i + time * 7 % 1) / n; if (k < 1) sq(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, s); } }
function aim() {
    if (mode !== 'play' || g.over) return; const dragging = hand.on && !hand.done && hand.from.length && hand.moved >= 9; if (!dragging) return; const to = hand.over, all = hand.from.filter(b => b !== to).reduce((n, b) => n + g.half(b), 0), x = to ? to.x : hand.x, y = to ? to.y : hand.y; for (const b of hand.from) if (b !== to) line(b.x, b.y, x, y, 1, .95); if (to && !hand.from.every(b => b === to)) { const enough = to.own === 1 || all > to.n; frame(to, enough ? 1 : 0, 1); }
    if (all) { ctx.font = `800 ${Math.round(24 * D)}px 'Saira Expanded', sans-serif`; const tx = ox + (to ? to.x : hand.x) * cell, ty = Math.min(oy + hand.y * cell - 40 * D, to ? oy + (to.y - Math.ceil(Math.sqrt(to.cap)) / 2 - 1.6) * cell - 20 * D : 1e9); ink('rgba(7,9,12,.85)'); ctx.fillText(all, tx + 1.5 * D, ty + 1.5 * D); ink(!to || to.own === 1 || all > to.n ? SHADE[1][16] : GREY[11]); ctx.fillText(all, tx, ty); }
}
// Who holds how much: one row of squares over the field.
function balance() { const c = g.count(), all = c[1] + c[2] + c[3] + c[4] || 1, n = tall ? 52 : 76, s = Math.max(2, Math.round((tall ? 370 : 560) * D / n)), y = tall ? Math.round(H * 0 + 96 * D + 18 * D) : Math.round(92 * D), x0 = Math.round((W - n * s) / 2); let i = 0, sum = 0; for (const own of [1, 4, 3, 2]) { sum += c[own]; const to = Math.round(sum / all * n); lit(SHADE[own], .95 * dim); for (; i < to; i++) ctx.fillRect(x0 + i * s, y, s - Math.max(1, Math.round(s * .2)), Math.round(4 * D)); } return c[1] / all; }

/* ---------- the first steps: a finger that shows it ---------- */

let ghost = 0; function teach(dt) {
    let words = ''; const mine = g.blocks.filter(b => b.own === 1), S = saved.seen; idle += dt; let way = null; if (mode === 'play' && !g.over && time > .7) {
        if (!S.drag) { words = 'Drag to attack'; way = [mine[0], g.blocks.find(b => !b.own)]; } else if (saved.level === 1 && !g.blocks.some(b => b.own === 2 && b.n > 60) && mine.length > 1 && !S.swipe) { words = 'Swipe through both'; const to = g.blocks.find(b => b.own === 2) || g.blocks.find(b => b.own !== 1); way = to && [mine[1], mine[0], to]; } else if (saved.level === 1 && time < 6 && mine.length < 2) words = 'Take them all'; else if (saved.level === 3 && !S.all && mine.length > 2) words = 'Double-tap: everyone attacks'; else if (special(saved.level) === 'guns' && time < 4.5) words = 'The hollow ones shoot'; else if (special(saved.level) === 'boss' && time < 3.5) words = 'Big one'; }
    const tip = $('tip'); if (tip.textContent !== words && words) tip.textContent = words; tip.classList.toggle('on', !!words); if (!way || !way[0] || !way[1] || hand.on) { ghost = 0; return; } ghost += dt; const long = 1.1 * (way.length - 1), t = ghost % (long + 1.1) - .35, k = clamp(t / long, 0, 1) * (way.length - 1), i = Math.min(way.length - 2, Math.floor(k)), f = k - i, e = f * f * (3 - 2 * f), a = way[i], b = way[i + 1], x = a.x + (b.x - a.x) * e, y = a.y + (b.y - a.y) * e, on = t > -.15 && t < long + .15; for (let j = 0; j <= i; j++) line(way[j].x, way[j].y, x, y, 1, .8); lit(PALE, 1); const s = Math.max(1, Math.round(cell * .55)), r = on ? 3.4 : 4.6; for (let j = 0; j < 20; j++) sq(x + Math.cos(j / 20 * TAU) * r, y + Math.sin(j / 20 * TAU) * r, s); if (on) for (const [u, v] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]]) sq(x + u, y + v, Math.round(cell * .82));
}

/* ---------- once a picture ---------- */

let owe = 0, before = 0;
function advance(dt) { owe += dt * speed; while (owe >= STEP) { owe -= STEP; g.step(); if (mode === 'title') demoHand(); for (const e of g.news.splice(0)) hear(e); } }
let demoAt = 1; function demoHand() { if ((demoAt -= STEP) < 0) { demoAt = 1.1 + rnd() * .6; g.decide(1, .8); } }
function draw(dt) {
    time += dt; const want = mode === 'play' ? 1 : mode === 'title' ? .42 : .22; dim += (want - dim) * Math.min(1, dt * 7); if ((calm += dt) > .6) combo = 0; if (ended) { ended += dt; if (mode === 'title') { if (ended > 1.6) demo(); } else if (mode === 'play') { speed = Math.min(1, speed + dt * .8); if (ended > (g.over === 'won' ? .95 : .85)) g.over === 'won' ? win() : lose(); } }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ink('#07090C'); ctx.fillRect(0, 0, W, H); shake = Math.max(0, shake - dt * 2.4); if (shake > 0 && !still.matches) ctx.translate(Math.round((rnd() - .5) * shake * 7 * D), Math.round((rnd() - .5) * shake * 7 * D));
    for (let i = waves.length - 1; i >= 0; i--) if ((waves[i].t += dt) > 1.1 * (waves[i].power > 2 ? 1.4 : 1)) waves.splice(i, 1); panel(dt); const toward = new Map(); for (const u of g.units) if (u.to.own === 1 && u.own !== 1) toward.set(u.to, (toward.get(u.to) || 0) + 1); for (const b of g.blocks) block(b, dt, mode === 'play' && (toward.get(b) || 0) > b.n);
    const s = Math.max(1, Math.round(cell * .82)), t1 = Math.max(1, Math.round(cell * .5)); for (const u of g.units) { const T = SHADE[u.own]; lit(T, .22 * dim); sq(u.x - u.vx * .05, u.y - u.vy * .05, t1); lit(T, .4 * dim); sq(u.x - u.vx * .026, u.y - u.vy * .026, t1); } for (const u of g.units) { lit(SHADE[u.own], (.8 + u.seed * .2) * dim); sq(u.x, u.y, s); }
    for (let i = beams.length - 1; i >= 0; i--) { const b = beams[i]; if ((b.t += dt) > .14) { beams.splice(i, 1); continue; } const d = Math.hypot(b.x1 - b.x0, b.y1 - b.y0); lit(PALE, (1 - b.t / .14) * dim); for (let k = 2; k < d; k += 1.1) sq(b.x0 + (b.x1 - b.x0) * k / d, b.y0 + (b.y1 - b.y0) * k / d, t1); }
    for (let i = sparks.length - 1; i >= 0; i--) { const p = sparks[i]; if ((p.t += dt) > p.long) { sparks[i] = sparks[sparks.length - 1]; sparks.pop(); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - dt * 3.5; p.vy *= 1 - dt * 3.5; const k = 1 - p.t / p.long; lit(p.t < .06 ? PALE : SHADE[p.own], k * dim); sq(p.x, p.y, Math.max(1, Math.round(cell * (.3 + .5 * k)))); }
    let share = .5; if (mode === 'play' || mode === 'over') { labels(); share = balance(); } aim(); teach(dt); if (mode === 'won') drawMap(dt); if (mode === 'play' && !g.over) sound.beat({ hot: clamp(g.units.length / 140, 0, 1), share });
}
function frameLoop(t) { requestAnimationFrame(frameLoop); const dt = Math.min(.05, (t - before) / 1000 || .016); before = t; if (document.hidden || tools.held) return; ease(dt); advance(dt); draw(dt); }

/* ---------- buttons ---------- */

const label = () => { $('sound').textContent = sound.on ? 'Sound on' : 'Sound off'; }; sound.on = store.get('play-sound') !== 'off'; label(); $('sound').onclick = () => { sound.wake(); sound.on = !sound.on; store.set('play-sound', sound.on ? 'on' : 'off'); label(); };
$('play').hidden = false; $('play').textContent = saved.level > 1 ? `Level ${saved.level}` : 'Play'; $('reset').hidden = saved.level < 2; $('play').onclick = () => { sound.wake(); play(); }; $('again').onclick = () => { sound.wake(); play(); }; $('redo').onclick = () => { sound.wake(); play(); }; let sure = false; $('reset').onclick = () => { if (!sure) { sure = true; $('reset').textContent = 'Tap again to start over'; setTimeout(() => { sure = false; $('reset').textContent = 'Start over'; }, 3000); return; } saved = { level: 1, perks: {}, seen: {} }; keep(); $('play').textContent = 'Play'; $('reset').hidden = true; };
document.addEventListener('visibilitychange', () => { if (document.hidden) { hand.id = null; hand.on = false; hand.from = []; sound.rest(); } else if (mode !== 'title') sound.wake(); }); addEventListener('resize', size); new ResizeObserver(size).observe(stage);
const tools = globalThis.overrun = { get g() { return g; }, get mode() { return mode; }, get saved() { return saved; }, held: false, advance, draw, play, begin, sound, hand, at: b => ({ x: (ox + b.x * cell) / D, y: (oy + b.y * cell) / D }), strike };
size(); demo(); size(); document.body.dataset.ready = ''; requestAnimationFrame(frameLoop);
