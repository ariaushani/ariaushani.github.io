// The whole land in a hand's width, one small pixel at a time.
import { BUILDINGS, SIDES } from './data.js';
import { clamp } from './util.js';
import { heightAt } from './map.js';

const GROUND = [[58, 82, 74], [78, 70, 60], [138, 126, 98], [92, 101, 112], [44, 92, 122], [18, 44, 68], [66, 73, 83]];       // grass, dirt, sand, rock, shallows, deep, cliff
const NODE = { tree: [30, 56, 52], berry: [222, 78, 104], ore: [186, 202, 218], crystal: [120, 226, 255], ruin: [226, 216, 190] }, KINDS = [null, ...Object.values(NODE)], KIND = Object.fromEntries(Object.keys(NODE).map((k, i) => [k, i + 1]));
const SLICES = 6, CYCLE = 125, PING = 3200;          // redrawn in this many parts, once in this many milliseconds; how long a call for attention shows

// The land itself, lit from the upper left, as rows of red, green, blue. It only depends on the map, so it is made once.
const relief = (map, size, n) => {
    const out = new Uint8Array(n * n * 3), step = size / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const x = (i + .5) * step, z = (j + .5) * step, g = map.ground[Math.floor(z) * size + Math.floor(x)], here = heightAt(map, size, x, z), wet = g === 4 || g === 5;
        const lean = here - heightAt(map, size, Math.min(size, x + .8), Math.min(size, z + .8)), light = wet ? 1 : clamp(.92 + here * .075 + lean * .85, .5, 1.75);
        for (let k = 0; k < 3; k++) out[(j * n + i) * 3 + k] = Math.min(255, GROUND[g][k] * light);
    }
    return out;
};
const share = canvas => { const dpr = window.devicePixelRatio || 1; return Math.max(64, Math.round(canvas.clientWidth * dpr / Math.max(1, Math.round(dpr)))); };

// The land on its own, for choosing where to play. `woods` are the map's trees and stones.
export function drawLand(canvas, map, size, nodes, start) {
    const n = share(canvas), x = canvas.getContext('2d'), land = relief(map, size, n), k = n / size;
    canvas.width = canvas.height = n;
    const image = x.createImageData(n, n);
    for (let i = 0; i < n * n; i++) { image.data[i * 4] = land[i * 3]; image.data[i * 4 + 1] = land[i * 3 + 1]; image.data[i * 4 + 2] = land[i * 3 + 2]; image.data[i * 4 + 3] = 255; }
    x.putImageData(image, 0, 0);
    for (const o of nodes) { const [r, g, b] = NODE[o.kind]; x.fillStyle = `rgb(${r},${g},${b})`; x.fillRect(Math.floor(o.x * k), Math.floor(o.z * k), Math.ceil(k * .8), Math.ceil(k * .8)); }
    if (start) { const u = Math.round(start.x * k), v = Math.round(start.z * k); x.fillStyle = '#07090C'; x.fillRect(u - 5, v - 5, 11, 11); x.fillStyle = SIDES[0].css; x.fillRect(u - 4, v - 4, 9, 9); x.fillStyle = '#07090C'; x.fillRect(u - 2, v - 2, 5, 5); }
}

export function createMinimap(canvas, { act, ui }) {
    // `mine` is whose eyes the map is seen through; once the game is over everything shows.
    let mine = 0, open = false;
    const ctx = canvas.getContext('2d'), sheet = document.createElement('canvas'), draft = sheet.getContext('2d');
    let world = null, n = 0, k = 1, land, image, cells, edge, kinds, slice = 0, sliceAt = 0, drawnAt = 0, was = '', view = null, asked = 0;

    const begin = state => {
        world = state.map; n = share(canvas); k = n / state.size; slice = 0; was = '';
        canvas.width = canvas.height = sheet.width = sheet.height = n;
        land = relief(state.map, state.size, n); image = draft.createImageData(n, n); kinds = new Uint8Array(state.size * state.size);
        // For each row or column of pixels: the tile it shows, and whether it is that tile's first or last.
        cells = Uint8Array.from({ length: n }, (_, i) => Math.floor((i + .5) / k)); edge = Uint8Array.from({ length: n }, (_, i) => (i === 0 || cells[i - 1] !== cells[i] ? 1 : 0) | (i === n - 1 || cells[i + 1] !== cells[i] ? 2 : 0));
        for (let s = 0; s < SLICES; s++) shade(state, s);
    };
    // One part of the land: what grows there, whose it is, and how much of it you know.
    const shade = (state, part) => {
        const { size, owner } = state, sight = state.players[mine].sight, D = image.data, from = Math.floor(part * n / SLICES), to = Math.floor((part + 1) * n / SLICES);
        if (!part) { kinds.fill(0); for (const o of state.nodes) kinds[o.z * size + o.x] = KIND[o.kind]; }
        for (let j = from; j < to; j++) for (let i = 0; i < n; i++) {
            const tx = cells[i], tz = cells[j], c = tz * size + tx, at = (j * n + i) * 4, seen = open ? 2 : sight[c];
            if (!seen) { const dot = i % 7 === 3 && j % 7 === 3; D[at] = 152; D[at + 1] = 162; D[at + 2] = 173; D[at + 3] = dot ? 64 : 0; continue; }
            let r = land[at / 4 * 3], g = land[at / 4 * 3 + 1], b = land[at / 4 * 3 + 2];
            const kind = kinds[c], side = owner[c];
            if (kind > 1 || kind === 1 && (i + j) % 3) [r, g, b] = KINDS[kind];
            if (side >= 0) {
                const e = edge[i], f = edge[j], line = e & 1 && (!tx || owner[c - 1] !== side) || e & 2 && (tx === size - 1 || owner[c + 1] !== side) || f & 1 && (!tz || owner[c - size] !== side) || f & 2 && (tz === size - 1 || owner[c + size] !== side);
                const t = line ? .8 : .13, [p, q, s] = SIDES[side].color; r += (p - r) * t; g += (q - g) * t; b += (s - b) * t;
            }
            const m = seen === 2 ? 1.12 : .6;
            D[at] = r * m; D[at + 1] = g * m; D[at + 2] = b * m; D[at + 3] = 255;
        }
        draft.putImageData(image, 0, 0, 0, from, n, to - from);
    };
    // A line of whole pixels, light over dark so it shows on any land.
    const trace = (x0, y0, x1, y1) => {
        const steps = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1));
        for (let i = 0; i <= steps; i++) { const x = Math.round(x0 + (x1 - x0) * i / steps), y = Math.round(y0 + (y1 - y0) * i / steps); if (x >= 0 && y >= 0 && x < n && y < n) ctx.fillRect(x, y, 1, 1); }
    };
    const outline = cam => {
        if (cam.mode === 'eyes') {
            const x = cam.x * k, y = cam.z * k; ctx.fillStyle = '#F2F5F7';
            for (const a of [-.55, .55]) trace(x, y, x + Math.sin(cam.yaw + a) * 14, y + Math.cos(cam.yaw + a) * 14);
            return;
        }
        const w = innerWidth, h = innerHeight, spots = [[0, 0], [w, 0], [w, h], [0, h]].map(([px, py]) => cam.spot(px, py));
        if (spots.some(s => !s)) return;
        ctx.fillStyle = '#F2F5F7';
        spots.forEach((s, i) => { const e = spots[(i + 1) % 4]; trace(s.x * k, s.z * k, e.x * k, e.z * k); });
    };
    const paint = (state, cam, now) => {
        const { size } = state, sight = state.players[mine].sight, seen = (x, z) => open ? 2 : sight[Math.min(size - 1, Math.floor(z)) * size + Math.min(size - 1, Math.floor(x))];
        ctx.clearRect(0, 0, n, n); ctx.drawImage(sheet, 0, 0);
        for (const b of state.buildings) {
            const known = b.p === mine || b.type === 'beacon' || seen(b.x, b.z) || seen(b.x + b.size - 1, b.z + b.size - 1);
            if (!known) continue;
            const x = Math.floor(b.x * k), y = Math.floor(b.z * k), w = Math.max(3, Math.round(b.size * k)), hurt = state.t - b.hurtAt < 30 && Math.floor(now / 180) % 2;
            ctx.fillStyle = '#07090C'; ctx.fillRect(x - 1, y - 1, w + 2, w + 2);
            ctx.fillStyle = hurt ? '#FFFFFF' : SIDES[b.p].css; ctx.fillRect(x, y, w, w);
            if (b.done < 1) { ctx.fillStyle = '#07090C'; ctx.fillRect(x + 1, y + 1, w - 2, w - 2); }
            else if (b.type === 'hearth' || b.type === 'beacon') { ctx.fillStyle = '#07090C'; ctx.fillRect(x + 2, y + 2, w - 4, w - 4); }
        }
        const dot = k > 1.3 ? 2 : 1;
        for (const u of state.units) {
            if (u.p !== mine && seen(u.x, u.z) !== 2) continue;
            const x = Math.round(u.x * k - dot / 2), y = Math.round(u.z * k - dot / 2);
            ctx.fillStyle = 'rgb(7 9 12 / .55)'; ctx.fillRect(x, y, dot + 1, dot + 1);
            ctx.fillStyle = ui.sel.has(u.id) || state.t - u.hurtAt < 10 && Math.floor(now / 180) % 2 ? '#FFFFFF' : SIDES[u.p].css; ctx.fillRect(x, y, dot, dot);
        }
        outline(cam);
        // Something happened there: square rings close in on the place, so it is seen without colour too.
        const pings = ui.pings || [];
        for (const p of pings) {
            const t = (now - p.at) / PING, r = ui.still ? 7 : Math.round(4 + 16 * (1 - (t * 3 % 1))), x = Math.round(p.x * k), y = Math.round(p.z * k);
            ctx.fillStyle = p.kind === 'attack' ? '#FF6838' : p.kind === 'good' ? '#C8FF3E' : '#F2F5F7';
            ctx.fillRect(x - r, y - r, 2 * r + 1, 1); ctx.fillRect(x - r, y + r, 2 * r + 1, 1); ctx.fillRect(x - r, y - r, 1, 2 * r + 1); ctx.fillRect(x + r, y - r, 1, 2 * r + 1); ctx.fillRect(x - 1, y - 1, 3, 3);
        }
        if (pings.length && now - pings[0].at > PING) pings.shift();
    };

    const spot = e => { const r = canvas.getBoundingClientRect(), size = view ? view.size : 1; return { x: clamp((e.clientX - r.left) / r.width, 0, .999) * size, z: clamp((e.clientY - r.top) / r.height, 0, .999) * size }; };
    const send = (e, { x, z }) => {
        const { state } = view, chosen = [...state.units, ...state.buildings].filter(o => o.p === mine && ui.sel.has(o.id)), ids = chosen.filter(o => o.line).map(o => o.id);
        if (ids.length) act.order({ do: ui.order === 'charge' || ui.order === 'patrol' ? ui.order : 'move', ids, x, z, more: e.shiftKey });
        else for (const b of chosen) if (BUILDINGS[b.type].trains) act.order({ do: 'rally', id: b.id, x, z });
        if (chosen.length) (ui.pings ||= []).push({ x, z, kind: ui.order === 'charge' ? 'attack' : 'move', at: performance.now() - PING * .66 });
        ui.order = null; asked = 0;
    };
    let held = false;
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('pointerdown', e => {
        if (!view) return;
        e.preventDefault(); e.stopPropagation();
        if (e.button === 2 || e.button === 0 && ui.order) { send(e, spot(e)); return; }
        if (e.button || ui.view === 'eyes') return;
        held = true; canvas.setPointerCapture(e.pointerId);
        const s = spot(e); act.look(s.x, s.z);
    });
    canvas.addEventListener('pointermove', e => { if (held) { const s = spot(e); act.look(s.x, s.z); } });
    for (const name of ['pointerup', 'pointercancel']) canvas.addEventListener(name, () => { held = false; });
    canvas.addEventListener('keydown', e => {
        const go = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (!go || !view || ui.view === 'eyes') return;
        e.preventDefault(); e.stopPropagation();
        act.look(clamp(view.x + go[0] * 8, 0, view.size), clamp(view.z + go[1] * 8, 0, view.size));
    });
    addEventListener('resize', () => { asked = 1; });

    return {
        // Call every frame. Most calls do nothing; the rest do a small part.
        update(state, me, cam) {
            const now = performance.now();
            mine = me; open = !!state.over;
            if (state.map !== world || asked) { asked = 0; if (canvas.clientWidth) begin(state); }
            if (!n) return;
            view = { state, size: state.size, x: cam.x, z: cam.z };
            if (now - sliceAt > CYCLE / SLICES) { sliceAt = now; shade(state, slice); slice = (slice + 1) % SLICES; }
            // The frame that shows what you are looking at follows the view a little faster than the rest.
            const pose = `${cam.mode} ${cam.x.toFixed(1)} ${cam.z.toFixed(1)} ${cam.yaw.toFixed(2)} ${cam.dist?.toFixed(1)}`, wait = pose === was ? CYCLE : 40;
            if (now - drawnAt < wait) return;
            drawnAt = now; was = pose; paint(state, cam, now);
        }
    };
}
