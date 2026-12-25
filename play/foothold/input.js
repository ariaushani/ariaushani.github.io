// Hands on the game: mouse, keys, pen and fingers, in both views. It turns them into orders (`act`) and moves the camera; it never touches the state.
//
// const input = createInput({ canvas, ui, cam, act, state });     state() gives the game as it is now
//   input.update(dt)      every frame, before cam.update(). Keeps ui.hover, and takes the dead out of ui.sel.
//   input.ghost           null | {type, x, z, ok, why}: the building about to be placed, for the renderer
//   input.marks           [{x, z, kind, at}]: where orders were given, `at` in seconds of performance.now()
// The letters of the order card belong to hud.js (Q W E R T, Z X C V B, D G N, from above); all other keys are here.
import { BUILDINGS, RALLY, UNITS } from './data.js';
import { clamp, hypot, lerp } from './util.js';
import { floorAt } from './map.js';
import { canPlace, find, seen, unitStats } from './sim.js';
import { buildingModel } from './builds3d.js';
import { eyeHeight, strike } from './camera.js';
import { $, make } from './dom.js';

const EDGE = 4, WAIT = .14;                    // pixels from the edge of the window that push the view, once the pointer has stayed that long (seconds)
const DRAG = 5, SLOP = 10;                     // pixels a mouse or a finger may stray and still be a click
const TWICE = 340, LONG = .4;                  // a double click in milliseconds, and a finger held still in seconds
const SLACK = 13, THUMB = 24;                  // how far beside a unit a click still counts, in pixels
const LOOK = .0021, SWIPE = .0058;             // radians a pixel, for a mouse and for a finger
const TREE = { tree: 2.2, berry: .7, ore: .9, crystal: 1, ruin: 1.4 };       // how tall things on the land are to a pointer, in tiles

/* ---------- what is under a point: only sums, no page ---------- */

// Where a unit is drawn right now, and how tall it is.
const placeOf = (state, u, k) => {
    const x = lerp(u.px, u.x, k), z = lerp(u.pz, u.z, k), land = floorAt(state.map, state.size, x, z), fly = UNITS[u.line].fly;
    return { x, z, y: fly ? Math.max(land, 0) + fly : land, tall: fly ? .5 : eyeHeight(u.line, state.players[u.p].age) + .15 };
};
export const middle = o => { const d = o.type ? o.size / 2 : o.left !== undefined ? .5 : 0; return { x: o.x + d, z: o.z + d }; };
// How far a point is from a line between two others.
const away = (px, py, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy, t = l ? clamp(((px - a.x) * dx + (py - a.y) * dy) / l, 0, 1) : 0; return hypot(px - a.x - dx * t, py - a.y - dy * t); };
const tallOf = b => { const h = buildingModel(b.type, b.age, b.id).height * .92; return BUILDINGS[b.type].flat ? Math.min(h, .45) : b.done < 1 ? h * Math.max(.3, b.done) : h; };
// How far along a ray a building is met, or Infinity.
export function meets({ o, d }, state, b) {
    const c = middle(b), low = floorAt(state.map, state.size, c.x, c.z) - .3, lo = [b.x + .08, low, b.z + .08], hi = [b.x + b.size - .08, low + .3 + tallOf(b), b.z + b.size - .08];
    let from = 0, to = Infinity;
    for (let i = 0; i < 3; i++) {
        if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) return Infinity; continue; }
        const a = (lo[i] - o[i]) / d[i], e = (hi[i] - o[i]) / d[i];
        from = Math.max(from, Math.min(a, e)); to = Math.min(to, Math.max(a, e));
    }
    return from <= to ? from : Infinity;
}
// What a click at (px, py) means, from above. People come first, then what stands there. Just beside somebody counts too, unless the pointer is plainly on something else.
// `foes`: an order is about to be given, so enemies are the likelier target and friends must be hit squarely.
export function pick(state, me, cam, px, py, { slack = SLACK, foes = false } = {}) {
    const ray = cam.ray(px, py), spot = cam.spot(px, py);
    let who = null, least = Infinity, deep = Infinity, beside = null, near = Infinity;
    for (const u of state.units) {
        const ours = u.p === me;
        if (!ours && !seen(state, me, u)) continue;
        const at = placeOf(state, u, cam.k), a = cam.screen(at.x, at.y + .1, at.z);
        if (Math.abs(a.x - px) > 160 || Math.abs(a.y - py) > 160) continue;
        const wide = Math.max(4, UNITS[u.line].body * a.tile), d = away(px, py, a, cam.screen(at.x, at.y + at.tall, at.z)), late = ours === foes ? .45 : 0;
        if (d <= wide * 1.12) { if (d / wide + late < least) { least = d / wide + late; who = u; deep = Math.hypot(at.x - ray.o[0], at.y - ray.o[1], at.z - ray.o[2]); } }
        else if (d - wide < slack && !(foes && ours) && d - wide + late * 20 < near) { near = d - wide + late * 20; beside = u; }
    }
    let thing = null, first = Infinity;
    for (const b of state.buildings) { const t = meets(ray, state, b); if (t < first && seen(state, me, b)) { first = t; thing = b; } }
    if (who && deep < first + .9) return who;
    if (!thing && spot) {
        let close = 0;
        for (const n of state.nodes) {
            if (Math.abs(n.x + .5 - spot.x) > 6 || Math.abs(n.z + .5 - spot.z) > 6 || !seen(state, me, n)) continue;
            const x = n.x + .5, z = n.z + .5, y = floorAt(state.map, state.size, x, z), a = cam.screen(x, y, z);
            if (a.tile > close && away(px, py, a, cam.screen(x, y + TREE[n.kind], z)) < a.tile * .52) { close = a.tile; thing = n; }
        }
    }
    return who || (beside && (!thing || (foes && beside.p !== me && thing.p === undefined)) ? beside : thing);
}
// Who a box round part of the screen means: fighters if there are any, else workers, else buildings of one kind.
export function boxed(state, me, cam, x0, y0, x1, y1) {
    const within = (x, y, z) => { const s = cam.screen(x, y, z); return s.x >= Math.min(x0, x1) - 3 && s.x <= Math.max(x0, x1) + 3 && s.y >= Math.min(y0, y1) - 3 && s.y <= Math.max(y0, y1) + 3; };
    const men = state.units.filter(u => { if (u.p !== me) return false; const at = placeOf(state, u, cam.k); return within(at.x, at.y + at.tall / 2, at.z); }), army = men.filter(u => u.line !== 'worker');
    if (men.length) return (army.length ? army : men).map(u => u.id);
    const kinds = {};
    for (const b of state.buildings) if (b.p === me) { const c = middle(b); if (within(c.x, floorAt(state.map, state.size, c.x, c.z) + .4, c.z)) (kinds[b.type] ||= []).push(b.id); }
    return Object.entries(kinds).sort(([a, x], [b, y]) => !!BUILDINGS[b].trains - !!BUILDINGS[a].trains || y.length - x.length)[0]?.[1] || [];
}
// Everyone of the same kind on screen.
export const alike = (state, me, cam, o) => (o.line ? state.units.filter(u => u.p === me && u.line === o.line) : state.buildings.filter(b => b.p === me && b.type === o.type))
    .filter(v => { const c = middle(v); return v === o || cam.screen(c.x, floorAt(state.map, state.size, c.x, c.z) + .4, c.z).seen; }).map(v => v.id);
// Is there something for these units to do with that thing? If not, they had better just walk there.
export function useful(state, me, units, o, loads = true) {
    if (o.p !== undefined && o.p !== me) return state.players[o.p].alive;
    if (o.line) return !units.includes(o);
    const workers = units.filter(u => u.line === 'worker'), def = BUILDINGS[o.type];
    if (o.left !== undefined) return o.kind === 'ruin' || workers.length > 0;
    return workers.length > 0 && (o.done < 1 || o.hp < o.max || !!def.slots || loads && workers.some(u => u.carry?.n > 0 && def.takes?.includes(u.carry.res)));
}
// A building about to be placed, its middle under (x, z). Where it can't stand but could one tile over, it goes there.
export function ghostAt(state, me, type, x, z) {
    const n = BUILDINGS[type].size, i = clamp(Math.round(x - n / 2), 0, state.size - n), j = clamp(Math.round(z - n / 2), 0, state.size - n), can = canPlace(state, me, type, i, j);
    if (can.ok) return { type, x: i, z: j, ok: true, why: '' };
    let best = null, least = 1.45;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const d = hypot(i + a + n / 2 - x, j + b + n / 2 - z); if (d < least && canPlace(state, me, type, i + a, j + b).ok) { least = d; best = { type, x: i + a, z: j + b, ok: true, why: '' }; } }
    return best || { type, x: i, z: j, ok: false, why: can.why };
}
// What the sights are on, out of a unit's head: {id, x, z, o}. Enemies draw the aim a little: `assist` is how far beside them it may be, in radians.
export function aimAt(state, me, cam, self, { assist = .04, reach = 34, ray = cam.ray() } = {}) {
    const { o, d } = ray, land = strike(ray, cam.floor, reach * 1.6), at = t => ({ x: o[0] + d[0] * t, z: o[2] + d[2] * t });
    let thing = null, first = land ? land.t : reach * 1.6;
    for (const b of state.buildings) { const t = meets(ray, state, b); if (t < first && seen(state, me, b)) { first = t; thing = b; } }
    const wall = first;                          // trees hide people less than they seem to: only buildings and the land do
    for (const n of state.nodes) {
        const x = n.x + .5 - o[0], z = n.z + .5 - o[2], flat = d[0] * d[0] + d[2] * d[2] || 1e-9, t = (x * d[0] + z * d[2]) / flat;
        if (t < .1 || t > first || hypot(x - d[0] * t, z - d[2] * t) > .42) continue;
        const y = o[1] + d[1] * t - floorAt(state.map, state.size, n.x + .5, n.z + .5);
        if (y > -.2 && y < TREE[n.kind] && seen(state, me, n)) { first = Math.max(.1, t - .4); thing = n; }
    }
    let who = null, least = Infinity;
    for (const u of state.units) {
        if (u.id === self.id || (u.p !== me && !seen(state, me, u))) continue;
        const c = placeOf(state, u, cam.k), wide = UNITS[u.line].body, x = c.x - o[0], y = c.y + c.tall / 2 - o[1], z = c.z - o[2], t = x * d[0] + y * d[1] + z * d[2];
        if (t < .15 || t > reach || t > wall + .5) continue;
        const h = o[1] + d[1] * t, miss = Math.hypot(d[0] * t - x, Math.max(c.y - h, 0, h - c.y - c.tall), d[2] * t - z) - wide * .9, off = Math.max(0, miss) / t;
        if (off > (u.p === me ? .012 : assist)) continue;
        const score = off * 24 + t * .035 + (u.p === me ? .25 : 0);
        if (score < least) { least = score; who = u; }
    }
    if (who) { const c = placeOf(state, who, cam.k); return { id: who.id, x: c.x, z: c.z, o: who }; }
    if (thing) return { id: thing.id, ...at(first + .05), o: thing };
    return { id: 0, ...at(first), o: null };
}
// Which way to walk in the world, from what the keys or the stick say and which way we look.
export function walk(right, ahead, yaw) {
    const l = Math.max(1, hypot(right, ahead)), s = Math.sin(yaw), c = Math.cos(yaw);
    return { dx: (s * ahead - c * right) / l, dz: (c * ahead + s * right) / l };
}
// Wheels zoom and two fingers on a trackpad pan, but browsers call both the same. A trackpad's old-style number is exactly three times its new one; a wheel's isn't, except
// on a Mac, where wheels give fractions. What it was a moment ago it still is. `memo` is {at, pad}.
export function wheel(e, now, memo, mac = false) {
    const dx = e.deltaX, dy = e.deltaY || (e.shiftKey ? e.deltaX : 0), old = e.wheelDeltaY || 0;
    if (e.ctrlKey) return { zoom: -clamp(dy, -17, 17) * .06 };               // a pinch comes as a wheel with Ctrl
    if (dx && e.deltaY) memo.pad = !e.deltaMode;
    else if (now - memo.at > 400) memo.pad = !e.deltaMode && (old ? Math.abs(old + 3 * e.deltaY) < .5 : Math.abs(dy) < 40) && !(mac && dy % 1);
    memo.at = now;
    if (memo.pad) return { dx, dy: e.deltaY };
    return { zoom: -Math.sign(dy) * clamp(e.deltaMode ? Math.abs(dy) / (e.deltaMode === 1 ? 3 : 1) : old && old % 120 === 0 ? Math.abs(old) / 120 : Math.abs(dy) / 60, .3, 3) };
}

/* ---------- pointers, drawn in single pixels ---------- */

const INK = '#F2F5F7', GREEN = '#C8FF3E', EMBER = '#FF6838', LAMP = '#FFC46B';
// Each is a few shapes on 24 by 24 pixels, and the pixel that points.
const CURSORS = {
    arrow: [3, 2, [INK, 'M3 2V17L7 13.5L9.8 19.6L12.4 18.4L9.7 12.6H15Z']],
    point: [3, 2, [GREEN, 'M3 2V17L7 13.5L9.8 19.6L12.4 18.4L9.7 12.6H15Z']],
    attack: [2, 2, [INK, 'M2 2H6L16 12L14 14L12 16L2 6Z'], [EMBER, 'M10 17L17 10L19 12L16 15L21 20L20 21L15 16L12 19Z']],
    work: [3, 3, [INK, 'M3 3L8 2L14 5L11 7L9 6L8 9L6 11L3 8Z'], [LAMP, 'M9 8L20 19L18 21L7 10Z']],
    build: [3, 3, [INK, 'M2 7L7 2L13 6L10 9L9 8L5 11Z'], [LAMP, 'M9 8L20 19L18 21L7 10Z']],
    charge: [12, 12, [EMBER, 'M11 1H13V8H11ZM11 16H13V23H11ZM1 11H8V13H1ZM16 11H23V13H16ZM11 11H13V13H11Z']],
    patrol: [12, 12, [GREEN, 'M2 6H16V3L22 7.5L16 12V9H2ZM22 15H8V12L2 16.5L8 21V18H22Z']],
    rally: [6, 21, [INK, 'M5 2H7V21H5Z'], [GREEN, 'M7 3H19L15 7L19 11H7Z']],
    no: [12, 12, [EMBER, 'M4 6L6 4L12 10L18 4L20 6L14 12L20 18L18 20L12 14L6 20L4 18L10 12Z']],
    pan: [12, 12, [INK, 'M12 1L16 5H13V11H19V8L23 12L19 16V13H13V19H16L12 23L8 19H11V13H5V16L1 12L5 8V11H11V5H8Z']],
    turn: [12, 12, [INK, 'M4 13A8 8 0 0 1 18 7L20 5V12H13L15.6 9.4A5 5 0 0 0 7 13Z'], [INK, 'M20 14A8 8 0 0 1 7 19L9 17A5 5 0 0 0 17 14Z']]
};
function drawCursor([x, y, ...shapes], times) {
    const n = 24, sheet = document.createElement('canvas'), pen = sheet.getContext('2d', { willReadFrequently: true }), cells = Array(n * n).fill('');
    sheet.width = sheet.height = n;
    for (const [color, path] of shapes) {
        pen.clearRect(0, 0, n, n); pen.fill(new Path2D(path));
        const d = pen.getImageData(0, 0, n, n).data;
        for (let i = 0; i < n * n; i++) if (d[i * 4 + 3] > 127) cells[i] = color;
    }
    const lit = (i, j) => i >= 0 && j >= 0 && i < n && j < n && cells[j * n + i];
    sheet.width = sheet.height = n * times;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        // A dark rim round every shape, so it shows on any land.
        const color = lit(i, j) || (lit(i - 1, j) || lit(i + 1, j) || lit(i, j - 1) || lit(i, j + 1) ? '#07090C' : lit(i - 1, j - 1) || lit(i + 1, j - 1) || lit(i - 1, j + 1) || lit(i + 1, j + 1) ? 'rgb(7 9 12 / .55)' : '');
        if (color) { pen.fillStyle = color; pen.fillRect(i * times, j * times, times, times); }
    }
    return sheet.toDataURL();
}
function makeCursors() {
    const spare = { attack: 'crosshair', charge: 'crosshair', patrol: 'crosshair', rally: 'crosshair', no: 'not-allowed', pan: 'grabbing', turn: 'ew-resize', point: 'pointer' }, out = {}, sharp = CSS.supports('cursor', 'image-set(url("data:,") 1x) 0 0, auto');
    for (const name in CURSORS) { const one = `url("${drawCursor(CURSORS[name], 1)}")`, [x, y] = CURSORS[name]; out[name] = `${sharp ? `image-set(${one} 1x, url("${drawCursor(CURSORS[name], 2)}") 2x)` : one} ${x} ${y}, ${spare[name] || 'default'}`; }
    return out;
}

/* ---------- the hands themselves ---------- */

export function createInput({ canvas, ui, cam, act, state }) {
    const mac = /Mac|iP(hone|ad|od)/.test(navigator.platform || ''), cursors = makeCursors(), marks = [], held = new Set(), stick = $('stick'), strikeB = $('strike'), pace = { x: 0, y: 0 }, memo = { at: 0, pad: false };
    let left = 0, top = 0, px = 0, py = 0, over = false, here = false, atEdge = 0, shown = '', touchAt = -1e4, byPointer = false;
    let press = null, dragging = null, ghost = null, ghostKey = '', placed = 0, placing = null, clicked = { at: 0, x: 0, y: 0, o: 0 };
    let tick = -1, sent = '', locked = false, letGo = false, askedAt = -1e4, striking = false, struck = false, spunAt = -1e4, alone = 0, view = 'sky', busy = false;
    // The box drawn round people: a hairline with a small square at each corner, like everything else on the deck.
    const frame = make('div'); frame.hidden = true; frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = `position:absolute;left:0;top:0;pointer-events:none;border:1px solid rgb(200 255 62 / .75);background:linear-gradient(${GREEN} 0 0) 0 0/4px 4px,linear-gradient(${GREEN} 0 0) 100% 0/4px 4px,linear-gradient(${GREEN} 0 0) 0 100%/4px 4px,linear-gradient(${GREEN} 0 0) 100% 100%/4px 4px,rgb(200 255 62 / .07);background-repeat:no-repeat,no-repeat,no-repeat,no-repeat,repeat;background-origin:border-box`;
    canvas.after(frame);

    const now = () => performance.now(), playing = () => ui.mode === 'play' && !!state(), above = () => ui.view !== 'eyes';
    const measure = () => { const r = canvas.getBoundingClientRect(); left = r.left; top = r.top; };
    const chosen = () => [...ui.sel].map(id => find(state(), id)).filter(o => o && o.p === ui.me), men = () => chosen().filter(o => o.line), ids = list => list.map(o => o.id);
    const mark = (x, z, kind) => { marks.push({ x, z, kind, at: now() / 1000 }); };
    const on = (x, z) => ({ x: clamp(x, 0, state().size), z: clamp(z, 0, state().size) });

    /* ---------- orders from above ---------- */

    // Use the thing there, or walk there. Buildings alone take it as the place for new people to go.
    const send = (x, y, more, slack) => {
        const s = state(), units = men(), halls = chosen().filter(o => o.type && BUILDINGS[o.type].trains), spot = cam.spot(x, y);
        if (!units.length && !halls.length) return false;
        const thing = pick(s, ui.me, cam, x, y, { slack, foes: true });
        if (!units.length) { rally(halls, thing, spot); return true; }
        if (thing && useful(s, ui.me, units, thing)) {
            const c = middle(thing);
            if (act.order({ do: 'use', ids: ids(units), id: thing.id, more })?.ok !== false) mark(c.x, c.z, thing.p !== undefined && thing.p !== ui.me ? 'attack' : 'move');
        } else if (spot) {
            const c = thing && !thing.line ? middle(thing) : on(spot.x, spot.z);
            if (act.order({ do: 'move', ids: ids(units), ...c, more })?.ok !== false) mark(c.x, c.z, 'move');
        }
        return true;
    };
    const rally = (halls, thing, spot) => {
        const c = thing ? middle(thing) : spot && on(spot.x, spot.z);
        if (!c) return;
        let done = false;
        for (const b of halls) done = act.order({ do: 'rally', id: b.id, ...c, target: thing && !halls.includes(thing) ? thing.id : 0 })?.ok !== false || done;
        if (done) mark(c.x, c.z, 'rally');
    };
    // An order that was waiting for its place. With Shift it waits for another.
    const point = (x, y, more, slack) => {
        const s = state(), what = ui.order, units = men(), spot = cam.spot(x, y), thing = pick(s, ui.me, cam, x, y, { slack, foes: true });
        if (what === 'rally') rally(chosen().filter(o => o.type && BUILDINGS[o.type].trains), thing, spot);
        else if (what === 'charge' && thing && thing.p !== undefined && thing.p !== ui.me) { const c = middle(thing); if (act.order({ do: 'use', ids: ids(units), id: thing.id, more })?.ok !== false) mark(c.x, c.z, 'attack'); }
        else if (spot) { const c = on(spot.x, spot.z); if (act.order({ do: what, ids: ids(units), ...c, more })?.ok !== false) mark(c.x, c.z, what === 'charge' ? 'attack' : 'move'); }
        if (!more || what === 'rally') ui.order = null;
    };
    const build = more => {
        if (!ghost) return;
        const workers = men().filter(u => u.line === 'worker');
        // Refused: act.order has said why, and the plan stays in hand.
        if (act.order({ do: 'place', type: ghost.type, x: ghost.x, z: ghost.z, ids: ids(workers), more: placed > 0 })?.ok === false) return;
        placed++; ghostKey = '';
        if (!more) { ui.placing = null; ghost = null; }
    };
    const choose = (x, y, { shift = false, all = false, slack } = {}) => {
        const s = state(), o = pick(s, ui.me, cam, x, y, { slack }), twice = o && clicked.o === o.id && now() - clicked.at < TWICE && hypot(x - clicked.x, y - clicked.y) < SLOP;
        clicked = { at: twice ? 0 : now(), x, y, o: o ? o.id : 0 };
        if (!o) { if (!shift && ui.sel.size) act.select([]); return; }
        if (o.p !== ui.me) { if (!shift) act.select([o.id]); return; }
        const group = twice || all ? alike(s, ui.me, cam, o) : [o.id], first = chosen()[0], fits = shift && first && !!first.line === !!o.line;
        if (fits && !twice && !all && ui.sel.has(o.id)) act.select([...ui.sel].filter(id => id !== o.id)); else act.select(group, fits);
    };
    const surround = (x0, y0, x1, y1, shift) => {
        const found = boxed(state(), ui.me, cam, x0, y0, x1, y1), first = chosen()[0], same = first && found.length && !!first.line === !!find(state(), found[0]).line;
        if (found.length) act.select(found, shift && !!same); else if (!shift && ui.sel.size) act.select([]);
    };
    const putAway = () => { if (!ui.placing && !ui.order) return false; ui.placing = null; ui.order = null; return true; };

    /* ---------- mouse and pen ---------- */

    // Buttons pressed while another is down give no pointer event, only a mouse event. Those a finger leaves behind are passed over.
    const mouse = e => playing() && !(now() - touchAt < 800);
    canvas.addEventListener('mousedown', e => {
        if (!mouse(e)) return;
        e.preventDefault(); measure(); document.activeElement?.blur?.();
        const x = px = e.clientX - left, y = py = e.clientY - top; over = here = true;
        const right = e.button === 2 || (mac && e.button === 0 && e.ctrlKey);
        if (!above()) {
            if (!locked && now() - askedAt > 1300) lock();
            if (right) cam.aim(ranged()); else if (e.button === 0) striking = struck = true;
            return;
        }
        if (e.button === 1 || (e.button === 0 && e.altKey)) { press = null; dragging = { turn: e.altKey || e.shiftKey, x, y }; if (!dragging.turn) cam.grab(x, y); }
        else if (right) { if (press) press = null; else if (!putAway()) send(x, y, e.shiftKey); }
        else if (e.button === 0) {
            if (ui.placing) { track(true); build(e.shiftKey); } else if (ui.order) point(x, y, e.shiftKey); else press = { x, y, spot: cam.spot(x, y), box: false, shift: e.shiftKey, all: e.ctrlKey || e.metaKey };
        }
    });
    addEventListener('mousemove', e => {
        here = true; over = e.target === canvas;
        // Where the pointer rests is known before the war begins, or it would seem to push at a corner of the screen until it moves.
        if (!playing()) { px = e.clientX - left; py = e.clientY - top; return; }
        if (!mouse(e)) return;
        if (!above()) { if (locked || over) { const s = LOOK / cam.proj[5] / .7265, most = v => clamp(v, -240, 240); cam.head(-most(e.movementX) * s, -most(e.movementY) * s); } }
        const x = e.clientX - left, y = e.clientY - top;
        if (dragging) { if (dragging.turn) cam.spin(-(x - px) * .0052); else cam.drag(x, y); }
        else if (press && !press.box && hypot(x - press.x, y - press.y) > DRAG) press.box = true;
        px = x; py = y;
    });
    addEventListener('mouseup', e => {
        if (e.button === 2) cam.aim(false);
        if (e.button === 0) striking = false;
        if (dragging && (e.button === 1 || e.button === 0)) { if (dragging.turn) { cam.settle(); spunAt = now(); } else cam.release(); dragging = null; return; }
        if (!press || e.button !== 0) return;
        const p = press; press = null;
        if (!playing() || !above()) return;
        if (p.box) { const from = corner(p); surround(from.x, from.y, e.clientX - left, e.clientY - top, e.shiftKey || p.shift); clicked.at = 0; } else choose(p.x, p.y, p);
    });
    document.documentElement.addEventListener('mouseleave', () => { here = over = false; });
    addEventListener('contextmenu', e => { if (e.target === canvas && ui.mode === 'play') e.preventDefault(); });
    canvas.addEventListener('auxclick', e => e.preventDefault());
    canvas.addEventListener('wheel', e => {
        if (!playing()) return;
        e.preventDefault();
        if (!above()) return;
        measure();
        const got = wheel(e, now(), memo, mac), x = e.clientX - left, y = e.clientY - top;
        if (got.zoom) cam.zoom(got.zoom, x, y);
        else { px = x; py = y; slide.x += got.dx || 0; slide.y += got.dy || 0; }
    }, { passive: false });
    const slide = { x: 0, y: 0, on: false };    // how far two fingers on a trackpad went since the last frame
    // The corner a box began at stays on its spot of land while the view moves.
    const corner = p => { const s = p.spot && cam.screen(p.spot.x, p.spot.y, p.spot.z); return s && s.tile ? s : p; };

    /* ---------- fingers ---------- */

    // From above: 'tap' until it moves, then 'pan', or 'box' if it was held still first, or 'plan' while placing. Two fingers pinch, twist and move.
    const fingers = new Map();
    let hand = '', rested = 0, two = null;
    const buzz = () => { try { navigator.vibrate?.(12); } catch { /* not allowed: no matter */ } };
    const span = () => { const [a, b] = [...fingers.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, l: Math.max(20, hypot(b.x - a.x, b.y - a.y)), a: Math.atan2(b.y - a.y, b.x - a.x) }; };
    addEventListener('pointerdown', e => { byPointer = true; if (e.pointerType === 'touch') { touchAt = now(); ui.touch = true; } else ui.touch = false; }, true);
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) ui.touch = false; else if (e.pointerType === 'touch') touchAt = now(); }, { capture: true, passive: true });
    canvas.addEventListener('pointerdown', e => {
        if (e.pointerType !== 'touch' || !playing()) return;
        e.preventDefault(); measure(); document.activeElement?.blur?.();
        try { canvas.setPointerCapture(e.pointerId); } catch { /* already gone */ }
        const x = e.clientX - left, y = e.clientY - top, f = { x, y, x0: x, y0: y, at: e.timeStamp, moved: false, does: '' };
        fingers.set(e.pointerId, f); over = false;
        if (!above()) { f.does = x < cam.aspect * canvas.clientHeight * .38 && ![...fingers.values()].some(o => o !== f && o.does === 'walk') ? 'walk' : 'look'; return; }
        if (fingers.size === 1) {
            hand = 'tap'; rested = 0; px = x; py = y;
            if (ui.placing) { hand = 'plan'; track(true); }
        } else if (fingers.size === 2) { press = null; hand = 'two'; const c = span(); two = { ...c, at: e.timeStamp, moved: false }; cam.grab(c.x, c.y); }
    });
    canvas.addEventListener('pointermove', e => {
        const f = fingers.get(e.pointerId);
        if (!f) return;
        const x = e.clientX - left, y = e.clientY - top, dx = x - f.x, dy = y - f.y;
        f.x = x; f.y = y; if (hypot(x - f.x0, y - f.y0) > SLOP) f.moved = true;
        if (f.does) { if (f.does === 'walk') lean((x - f.x0) / 52, (y - f.y0) / 52); else swing(dx, dy); return; }
        if (hand === 'two' && fingers.size === 2) {
            const c = span(), turned = Math.atan2(Math.sin(c.a - two.a), Math.cos(c.a - two.a));
            if (f.moved) two.moved = true;
            // A small twist is only an unsteady hand.
            if (!two.twist && Math.abs(turned) > .16) { two.twist = true; two.a = c.a; }
            cam.drag(c.x, c.y, c.l / two.l, two.twist ? turned : 0);
            two.l = c.l; if (two.twist) two.a = c.a;
            return;
        }
        px = x; py = y;
        if (hand === 'tap' && f.moved) { hand = 'pan'; cam.grab(f.x0, f.y0); }
        if (hand === 'pan') cam.drag(x, y); else if (hand === 'plan') track(true);
    });
    const lift = (e, lost) => {
        const f = fingers.get(e.pointerId);
        if (!f) return;
        fingers.delete(e.pointerId); touchAt = now();
        if (f.does) { if (f.does === 'walk') lean(0, 0); else if (!lost && !f.moved && e.timeStamp - f.at < 260) prod(f.x, f.y); return; }
        if (!playing() || !above()) { hand = ''; press = null; return; }
        if (hand === 'two') {
            cam.release();
            const [last] = fingers.values();
            if (last) { hand = 'pan'; cam.grab(last.x, last.y); return; }
            hand = '';
            return;
        }
        const did = hand; hand = '';
        if (did === 'pan') { if (two && !two.moved && e.timeStamp - two.at < 300 && !putAway() && ui.sel.size) act.select([]); cam.release(); two = null; return; }
        if (did === 'box') { const p = press; press = null; if (lost) return; if (f.moved) { const from = corner(p); surround(from.x, from.y, f.x, f.y, false); } else hold(f.x, f.y); return; }
        if (lost) return;
        if (did === 'plan') build(false); else if (did === 'tap') tap(f.x, f.y);
    };
    canvas.addEventListener('pointerup', e => lift(e, false)); canvas.addEventListener('pointercancel', e => lift(e, true));
    // One finger has to both choose and act: what it means depends on who is chosen and what it lands on.
    const tap = (x, y) => {
        const s = state(), units = men();
        if (ui.order) { point(x, y, false, THUMB); return; }
        if (!units.length) { choose(x, y, { slack: THUMB }); return; }
        const o = pick(s, ui.me, cam, x, y, { slack: THUMB, foes: false });
        // A finger has no second button, so a tap on the Hearth opens it even when somebody has a load. They bring that in by themselves.
        if (o && o.p === ui.me && (o.line || !useful(s, ui.me, units, o, false))) choose(x, y, { slack: THUMB }); else send(x, y, false, THUMB);
    };
    // Held still and let go: everyone of that kind, a closer look at anything else, or nobody.
    const hold = (x, y) => { const o = pick(state(), ui.me, cam, x, y, { slack: THUMB }); act.select(!o ? [] : o.p === ui.me ? alike(state(), ui.me, cam, o) : [o.id]); };

    // Through a unit's eyes: a stick for the left thumb, the view under the right one.
    const lean = (x, y) => { const l = Math.max(1, hypot(x, y)); pace.x = x / l; pace.y = y / l; if (stick) { stick.style.setProperty('--x', pace.x.toFixed(2)); stick.style.setProperty('--y', pace.y.toFixed(2)); } };
    const swing = (dx, dy) => { const foe = ui.hover && find(state(), ui.hover), s = SWIPE / cam.proj[5] / .7265 * (foe && foe.p !== undefined && foe.p !== ui.me ? .6 : 1); cam.head(-dx * s, -dy * s); };
    const pad = (b, down, move, up) => {
        let id = null, x = 0, y = 0;
        b?.addEventListener('pointerdown', e => { if (!playing()) return; e.preventDefault(); id = e.pointerId; x = e.clientX; y = e.clientY; try { b.setPointerCapture(id); } catch { /* already gone */ } down(e); });
        b?.addEventListener('pointermove', e => { if (e.pointerId !== id) return; move(e, e.clientX - x, e.clientY - y); x = e.clientX; y = e.clientY; });
        for (const end of ['pointerup', 'pointercancel']) b?.addEventListener(end, e => { if (e.pointerId === id) { id = null; up(); } });
    };
    const tilt = e => { const r = stick.getBoundingClientRect(); lean((e.clientX - r.left - r.width / 2) / (r.width * .38), (e.clientY - r.top - r.height / 2) / (r.height * .38)); };
    pad(stick, tilt, tilt, () => lean(0, 0));
    pad(strikeB, () => { striking = struck = true; }, (e, dx, dy) => swing(dx, dy), () => { striking = false; });
    strikeB?.addEventListener('click', e => { if (!e.detail && playing()) struck = true; });

    /* ---------- keys ---------- */

    const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const typing = e => e.isComposing || e.target.closest?.('input:not([type=radio]), textarea, select, [contenteditable], dialog[open]');
    // Reached with Tab, a button keeps its own keys. Left over from a click, it doesn't.
    const onButton = e => !byPointer && e.target.closest?.('button, a, summary');
    addEventListener('keydown', e => {
        if (e.key === 'Tab') byPointer = false;
        if (typing(e) || (ui.mode !== 'play' && ui.mode !== 'pause')) return;
        const { code, key } = e, digit = /^Digit([1-9])$/.exec(code)?.[1];
        if (key === 'Escape') { if (e.repeat) return; e.preventDefault(); if (press?.box) press = null; else if (ui.mode === 'pause') act.pause(false); else act.cancel(); return; }
        if (!playing()) return;
        // With Ctrl and the like the page and the browser have the say, apart from making groups. Brackets need such keys on some keyboards.
        if ((e.ctrlKey || e.metaKey) && key !== '[' && key !== ']') { if (digit && !e.altKey && above() && chosen().length) { e.preventDefault(); if (!e.repeat) act.group(+digit, true); } return; }
        if ((key === ' ' || key === 'Enter') && onButton(e)) return;
        if (above() ? keyAbove(e, code, key, digit) : keyInside(e, code, key)) e.preventDefault();
    });
    // Both give true for a key that was theirs.
    const keyAbove = (e, code, key, digit) => {
        if (ARROWS[code]) { held.add(code); return true; }
        if (key === '[' || key === ']') { if (!e.repeat || now() - turnedAt > 260) { turnedAt = now(); cam.turn(key === '[' ? 1 : -1); } return true; }
        if (key === '+' || key === '=' || code === 'PageUp') { cam.zoom(1); return true; }
        if (key === '-' || code === 'PageDown') { cam.zoom(-1); return true; }
        if (key === ' ') { if (!e.repeat && ui.alertAt) act.look(ui.alertAt.x, ui.alertAt.z); return true; }
        if (e.repeat || e.altKey) return false;
        if (digit) { const n = +digit; if (e.shiftKey) { const more = (ui.groups?.[n] || []).filter(id => find(state(), id)); if (more.length) act.select(more, true); } else act.group(n, false); return true; }
        if (key === '.' || key === '>') { act.idle(); return true; }
        if (key === ',' || key === '<') { act.army(); return true; }
        if (code === 'Home') { act.home(); return true; }
        const units = men(), order = what => { ui.placing = null; ui.order = ui.order === what ? null : what; };
        if (code === 'KeyF') { act.eyes(true); if (!above()) lock(); return true; }
        if (!units.length) return false;
        if (code === 'KeyA') order('charge');
        else if (code === 'KeyP') order('patrol');
        else if (code === 'KeyS') { putAway(); act.order({ do: 'stop', ids: ids(units) }); }
        else if (code === 'KeyH') act.order({ do: 'stance', ids: ids(units), stance: units.every(u => u.stance === 'hold') ? 'free' : 'hold' });
        else return false;
        return true;
    };
    let turnedAt = 0;
    const WALK = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
    const keyInside = (e, code, key) => {
        if (WALK.has(code)) { held.add(code); return true; }
        if (key === ' ') { if (!e.repeat) striking = struck = true; return true; }
        if (!['KeyF', 'KeyE', 'KeyQ', 'KeyR', 'KeyT'].includes(code) || e.altKey) return false;
        if (e.repeat) return true;
        const s = state(), u = body();
        if (code === 'KeyF') act.eyes(false);
        else if (!u) return true;
        else if (code === 'KeyE') { const o = sights(s, u).o; if (o && o.line && o.p === ui.me) enter(o); }
        else if (code === 'KeyQ') { if (u.line === 'commander') act.cheer(); }
        else lead(s, u, code === 'KeyT');
        return true;
    };
    addEventListener('keyup', e => {
        held.delete(e.code); if (e.key === ' ') striking = false;
        if (e.key === 'Meta') held.clear();                 // on a Mac, keys let go while it is down never say so
        // Alt let go after turning the view would open the browser's menu, and Space would press the button that was clicked last.
        if (e.key === 'Alt' && now() - spunAt < 4000 || e.key === ' ' && !typing(e) && playing() && !onButton(e)) e.preventDefault();
    });

    /* ---------- through a unit's eyes ---------- */

    const body = () => state().units.find(u => u.p === ui.me && u.drive), ranged = () => { const u = body(); return !!u && unitStats(state(), ui.me, u.line).range > 0; };
    const sights = (s, u, ray) => { const far = unitStats(s, ui.me, u.line).range; return aimAt(s, ui.me, cam, u, { assist: ui.touch ? .085 : far ? .035 : .06, ray }); };
    const enter = o => { act.select([o.id]); act.eyes(true); };
    // A tap in the view: step into a friend, or strike.
    const prod = (x, y) => { const s = state(), u = body(); if (!u) return; const { o } = sights(s, u, cam.ray(x, y)); if (o && o.line && o.p === ui.me) enter(o); else struck = true; };
    // Those near enough to hear: come with me, or go where I look.
    const lead = (s, u, away) => {
        const near = s.units.filter(o => o.p === ui.me && o !== u && o.line !== 'worker' && (hypot(o.x - u.x, o.z - u.z) <= RALLY.reach || (o.task?.kind === 'follow' && o.task.id === u.id)));
        if (!near.length) { act.say('No troops are near enough to hear you.'); return; }
        if (!away) { if (act.order({ do: 'use', ids: ids(near), id: u.id })?.ok !== false) mark(u.x, u.z, 'move'); return; }
        const { o, x, z } = sights(s, u), foe = o && o.p !== undefined && o.p !== ui.me, c = foe ? middle(o) : on(x, z);
        if (act.order(foe ? { do: 'use', ids: ids(near), id: o.id } : { do: 'charge', ids: ids(near), ...c })?.ok !== false) mark(c.x, c.z, 'attack');
    };
    const lock = () => {
        if (ui.touch || !canvas.requestPointerLock || locked || now() - askedAt < 250) return;
        askedAt = now(); letGo = false;
        // Refused or missing, the mouse still turns the head, and keeps turning it at the edge of the window.
        try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* the same */ }
    };
    const unlock = () => { letGo = true; if (locked) document.exitPointerLock?.(); };
    document.addEventListener('pointerlockchange', () => {
        const was = locked; locked = document.pointerLockElement === canvas;
        if (!was || locked || letGo) return;
        striking = false; cam.aim(false);
        // Esc gives the mouse back before we hear of the key, so it means the same as Esc. Going to another window doesn't.
        setTimeout(() => { if (!locked && document.hasFocus() && ui.mode === 'play' && !above()) act.eyes(false); }, 90);
    });

    /* ---------- every frame ---------- */

    const drop = () => {
        if (dragging && !dragging.turn) cam.release();
        held.clear(); fingers.clear(); hand = ''; press = dragging = two = null; frame.hidden = true; striking = struck = false; atEdge = 0; lean(0, 0); cam.push(0, 0); cam.aim(false);
    };
    addEventListener('blur', () => { drop(); here = over = false; });
    addEventListener('resize', measure);

    // Where the plan in hand would stand. Asked again when it moves to another tile, and a few times a second in case the world has changed.
    const track = again => {
        const s = state(), at = cam.spot(px, py);
        if (!at) { ghost = null; ghostKey = ''; return; }
        const n = BUILDINGS[ui.placing.type].size, key = `${ui.placing.type} ${Math.round((at.x - n / 2) * 4)} ${Math.round((at.z - n / 2) * 4)} ${s.t >> 2}`;
        if (key !== ghostKey || again) { ghostKey = key; ghost = ghostAt(s, ui.me, ui.placing.type, at.x, at.z); }
    };
    const cursor = name => { if (name !== shown) { shown = name; canvas.style.cursor = name ? cursors[name] || 'none' : ''; } };
    const sign = (s, o) => {
        if (dragging) return dragging.turn ? 'turn' : 'pan';
        if (ui.placing) return ghost && !ghost.ok ? 'no' : 'build';
        if (ui.order) return ui.order;
        if (!o || press) return 'arrow';
        const units = men();
        if (!units.length || !useful(s, ui.me, units, o)) return o.p === ui.me ? 'point' : 'arrow';
        return o.p === undefined ? 'work' : o.p !== ui.me ? 'attack' : o.line ? 'point' : 'build';
    };
    const fromAbove = (dt, s) => {
        let right = 0, down = 0;
        for (const code of held) if (ARROWS[code]) { right += ARROWS[code][0]; down += ARROWS[code][1]; }
        // The edges of the window push the view, but not while the pointer is only passing on its way out.
        const x = left + px, y = top + py, ex = x <= EDGE ? -1 : x >= innerWidth - 1 - EDGE ? 1 : 0, ey = y <= EDGE ? -1 : y >= innerHeight - 1 - EDGE ? 1 : 0;
        atEdge = here && !ui.touch && !dragging && (ex || ey) && document.hasFocus() ? atEdge + dt : 0;
        if (atEdge > WAIT) { right += ex; down += ey; }
        cam.push(clamp(right, -1, 1), clamp(down, -1, 1));
        // Only one frame's worth is held at a time: a trackpad never says when the fingers lift, and slides on by itself.
        if (!dragging) { if (slide.x || slide.y) { cam.grab(px, py); cam.drag(px - slide.x, py - slide.y); slide.on = true; } else if (slide.on) { slide.on = false; cam.release(); } }
        slide.x = slide.y = 0;

        // Counted in frames of no more than a twentieth, so that a hitch never turns a tap into a hold.
        if (hand === 'tap' && (rested += Math.min(dt, .15)) > LONG) { hand = 'box'; press = { x: px, y: py, spot: cam.spot(px, py), box: true }; buzz(); }
        if (ui.placing !== placing) { placing = ui.placing; placed = 0; ghost = null; ghostKey = ''; }
        if (ui.placing && !men().some(u => u.line === 'worker')) ui.placing = null;
        if (ui.order && !(ui.order === 'rally' ? chosen() : men()).length) ui.order = null;
        if (ui.placing && (ui.touch ? hand === 'plan' : over)) track(false); else if (!ui.placing || !ui.touch) ghost = null;

        const o = over && !ui.touch && !dragging && !ui.placing && !press?.box ? pick(s, ui.me, cam, px, py, { foes: men().length > 0 }) : null;
        ui.hover = o ? o.id : 0;
        frame.hidden = !press?.box;
        if (press?.box) {
            const a = corner(press), x0 = Math.min(a.x, px), y0 = Math.min(a.y, py);
            frame.style.transform = `translate(${Math.round(x0)}px, ${Math.round(y0)}px)`; frame.style.width = `${Math.max(4, Math.round(Math.abs(a.x - px)))}px`; frame.style.height = `${Math.max(4, Math.round(Math.abs(a.y - py)))}px`;
        }
        cursor(sign(s, o));
    };
    const fromInside = (dt, s) => {
        cursor('none');
        const u = body();
        // Whoever we were is gone. A moment to take it in, then up.
        if (!u) { alone += dt; ui.hover = 0; if (alone > .7) { alone = 0; act.eyes(false); } return; }
        alone = 0;
        const down = code => held.has(code) ? 1 : 0, ahead = clamp(down('KeyW') + down('ArrowUp') - down('KeyS') - down('ArrowDown') - pace.y, -1, 1), right = clamp(down('KeyD') - down('KeyA') + pace.x, -1, 1);
        let turn = down('ArrowLeft') - down('ArrowRight');
        if (!locked && here && !ui.touch) { const w = innerWidth, x = left + px, rim = w * .07; turn += x < rim ? 1 - x / rim : x > w - rim ? (w - rim - x) / rim : 0; }
        if (turn) cam.head(turn * 2.1 * dt, 0);
        if (cam.flying) { ui.hover = 0; struck = false; return; }
        const aim = sights(s, u), foe = aim.o && aim.o.p !== undefined && aim.o.p !== ui.me;
        ui.hover = aim.id;
        const fresh = s.t !== tick;
        if (fresh) {
            const { dx, dz } = walk(right, ahead, cam.heading), want = `${u.id} ${dx.toFixed(3)} ${dz.toFixed(3)} ${cam.heading.toFixed(4)}`;
            if (want !== sent) { sent = want; act.order({ do: 'steer', id: u.id, dx, dz, face: cam.heading }); }
        }
        // Held down, it strikes again as soon as it can.
        if (struck || (striking && fresh && u.cool <= 3 && !u.blow)) {
            struck = false;
            const works = u.line === 'worker' && aim.o && !aim.o.line, far = unitStats(s, ui.me, u.line).range + 1, near = hypot(aim.x - u.x, aim.z - u.z) < .4 ? { x: u.x + Math.sin(cam.heading) * far, z: u.z + Math.cos(cam.heading) * far } : aim;
            act.order({ do: 'strike', id: u.id, target: foe || works ? aim.id : 0, ...on(near.x, near.z) });
        }
    };

    measure();
    return {
        marks,
        get ghost() { return ghost; },
        update(dt) {
            const s = state(), t = now() / 1000;
            cam.still = ui.still;
            while (marks.length && t - marks[0].at > 1.2) marks.shift();
            if (!playing()) {
                if (busy) { busy = false; drop(); unlock(); ui.hover = 0; ghost = null; cursor(''); }
                return;
            }
            if (!busy || view !== ui.view) { if (view !== ui.view) putAway(); busy = true; view = ui.view; drop(); sent = ''; ghost = null; ui.hover = 0; if (above()) unlock(); else lock(); }
            if (above()) fromAbove(dt, s); else fromInside(dt, s);
            if (s.t !== tick) { tick = s.t; for (const id of ui.sel) { const o = find(s, id); if (!o || (o.line && o.p !== ui.me && !seen(s, ui.me, o))) ui.sel.delete(id); } }
        }
    };
}
