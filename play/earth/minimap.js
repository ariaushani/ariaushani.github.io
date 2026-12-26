// The flat world map: whose land is whose, cities, forces, and the part of the Earth you are looking at. A press goes there.
//
// const map = createMinimap(g, box);  map.world(world)   map.update(state, view, now)   Colours follow `ui.map`: countries, or how they see you, or what lies in the ground.
import { UNITS } from './data.js';
import { R, cellAt, clamp, latOf, lonOf, place, unit } from './globe.js';
import { attr, button, make } from './dom.js';
import { icon } from './icons.js';
import { hostile, seen } from './sim.js';
import { opinionOf } from './talk.js';

const TOP = 84, LOW = -57, W = 720, H = Math.round(W * (TOP - LOW) / 360);      // degrees shown, and dots of the picture
const MODES = [['auto', 'Natural', 'The Earth as it is, with countries tinted from afar.'], ['countries', 'Countries', 'Who holds what.'], ['opinion', 'Relations', 'How each country sees you.'], ['goods', 'Resources', 'What lies in the ground, and where.']];
const SEA = [13, 20, 29], NOBODY = [58, 66, 75], ME = [255, 196, 112];
const FEEL = [[232, 96, 70], [206, 128, 84], [122, 132, 142], [96, 150, 208], [84, 170, 255]];
const GOODS = { oil: '#d8a35a', gas: '#7fb7e6', coal: '#c9ced4', iron: '#d97b5b', uranium: '#b9a2f2', rare: '#6fd0c0' };
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const X = lon => (lon + 180) / 360, Y = lat => (TOP - lat) / (TOP - LOW);

export function createMinimap(g, box) {
    const { ui, act, note } = g, frame = make('div', 'frame'), c = make('canvas'), modes = make('div', 'modes'); c.width = W; c.height = H; c.tabIndex = 0; c.setAttribute('role', 'application'); c.setAttribute('aria-label', 'World map. Arrow keys move the view, Enter looks at your capital.');
    modes.setAttribute('role', 'group'); modes.setAttribute('aria-label', 'Colours of the map');
    const picks = MODES.map(([id, name, says]) => { const b = button('', '', name); b.onclick = () => act.map(id); note.explain(b, () => ({ title: name, says })); modes.append(b); return [id, b]; });
    const home = button('', 'Go to your capital', icon('home')), idle = button('', 'Next force without orders', icon('idle')); home.onclick = () => act.home(); idle.onclick = () => act.idle(1);
    note.explain(home, () => ({ title: 'Your capital', key: 'Home' })); note.explain(idle, () => ({ title: 'Next force without orders', key: 'Tab' }));
    frame.append(c); box.append(frame, make('div', 'tools', modes, home, idle));
    const ctx = c.getContext('2d'), land = document.createElement('canvas'); land.width = W; land.height = H; const lx = land.getContext('2d'), img = lx.createImageData(W, H);
    let world = null, region = null, paintedAs = '', paintAt = 0, drawAt = 0, drawnAs = '';

    // Which city each dot belongs to. Worked out once: the borders move, the land doesn't.
    const survey = () => { region = new Uint16Array(W * H); const { nav, n } = world; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = place(TOP - (y + .5) / H * (TOP - LOW), (x + .5) / W * 360 - 180); region[y * W + x] = nav.region[cellAt(n, p[0], p[1], p[2])]; } };
    const paint = (state, mode) => {
        const colours = new Map(), owner = i => state ? state.cities[i].owner : world.cities[i].nation, of = p => {
            let v = colours.get(p); if (v) return v; const n = world.nations[p];
            v = p === ui.me ? ME : p < 0 || !n ? NOBODY : mode === 'opinion' && state ? FEEL[clamp(Math.floor((opinionOf(state, p, ui.me) + 100) / 40), 0, 4)] : mode === 'goods' ? NOBODY : mix(mix(rgb(n.color), NOBODY, .35), SEA, .22);
            if (state && p !== ui.me && p >= 0 && hostile(state, ui.me, p) && mode !== 'goods') v = [226, 84, 62]; colours.set(p, v); return v;
        };
        const d = img.data, own = new Int16Array(W * H); for (let i = 0; i < own.length; i++) own[i] = region[i] ? owner(region[i] - 1) : -2;
        for (let i = 0, k = 0; i < own.length; i++, k += 4) { const o = own[i]; let v = o === -2 ? SEA : of(o); const edge = o !== -2 && ((i + 1) % W && own[i + 1] !== o && own[i + 1] !== -2 || own[i + W] !== undefined && own[i + W] !== o && own[i + W] !== -2); if (edge) v = mix(v, SEA, .6); d[k] = v[0]; d[k + 1] = v[1]; d[k + 2] = v[2]; d[k + 3] = o === -2 ? 150 : 235; }
        lx.putImageData(img, 0, 0);
    };

    // The edge of what is seen, as places on the Earth: where the rays through the edge of the screen meet it, or its rim where they pass it by.
    const outline = view => {
        const cam = view.camera, bend = view.bend; if (!cam?.matrixWorld || !bend) return null; const m = cam.matrixWorld.elements, pi = cam.projectionMatrixInverse.elements, q = R / bend.k, C = bend.f.map(v => -v * q), o = [m[12], m[13], m[14]], out = [];
        const hit = (x, y) => {
            const w = pi[3] * x + pi[7] * y + pi[11] * .5 + pi[15], v = [(pi[0] * x + pi[4] * y + pi[8] * .5 + pi[12]) / w, (pi[1] * x + pi[5] * y + pi[9] * .5 + pi[13]) / w, (pi[2] * x + pi[6] * y + pi[10] * .5 + pi[14]) / w], d = unit([m[0] * v[0] + m[4] * v[1] + m[8] * v[2], m[1] * v[0] + m[5] * v[1] + m[9] * v[2], m[2] * v[0] + m[6] * v[1] + m[10] * v[2]]);
            const a = o.map((e, i) => e - C[i]), b = a[0] * d[0] + a[1] * d[1] + a[2] * d[2], s = b * b - (a[0] ** 2 + a[1] ** 2 + a[2] ** 2 - q * q); let t = s > 0 ? -b - Math.sqrt(s) : -b;
            let p = a.map((e, i) => e + d[i] * t); if (s <= 0) p = unit(p).map(e => e * q); return bend.back(p[0] + C[0], p[1] + C[1], p[2] + C[2]).p;
        };
        const N = 7; for (let i = 0; i < N; i++) out.push([-1 + 2 * i / N, 1]); for (let i = 0; i < N; i++) out.push([1, 1 - 2 * i / N]); for (let i = 0; i < N; i++) out.push([1 - 2 * i / N, -1]); for (let i = 0; i < N; i++) out.push([-1, -1 + 2 * i / N]);
        return out.map(([x, y]) => hit(x, y));
    };
    const draw = (state, view) => {
        ctx.clearRect(0, 0, W, H); ctx.drawImage(land, 0, 0); const at = p => [X(lonOf(p)) * W, Y(latOf(p)) * H], u = Math.max(1, W / Math.max(1, c.clientWidth));
        if (ui.map === 'goods') for (const s of world.sites) { const [x, y] = at([s.x, s.y, s.z]); ctx.fillStyle = GOODS[s.res]; ctx.beginPath(); ctx.arc(x, y, 2 * u, 0, 7); ctx.fill(); }
        if (state) {
            ctx.fillStyle = 'rgb(255 255 255 / .75)'; for (const s of state.cities) if (s.owner === ui.me) { const w = world.cities[s.i], [x, y] = at([w.x, w.y, w.z]), r = (w.capital ? 1.6 : 1) * u; ctx.fillRect(x - r, y - r, 2 * r, 2 * r); }
            for (const m of state.units) { const own = m.p === ui.me; if (!own && !(hostile(state, ui.me, m.p) && seen(state, ui.me, m))) continue; const [x, y] = at([m.x, m.y, m.z]), r = 1.7 * u; ctx.fillStyle = own ? '#fff' : '#ff6a4d'; ctx.strokeStyle = '#07090c'; ctx.lineWidth = u * .8; ctx.beginPath(); if (UNITS[m.line].kind === 'air') { ctx.moveTo(x, y - r * 1.4); ctx.lineTo(x + r * 1.2, y + r); ctx.lineTo(x - r * 1.2, y + r); ctx.closePath(); } else if (UNITS[m.line].kind === 'sea') { ctx.moveTo(x - r * 1.5, y - r * .6); ctx.lineTo(x + r * 1.5, y - r * .6); ctx.lineTo(x, y + r * 1.2); ctx.closePath(); } else ctx.arc(x, y, r, 0, 7); ctx.stroke(); ctx.fill(); }
        }
        const edge = view && outline(view); if (edge) {
            // Where the outline crosses the edge of the map, or goes round a pole, it is drawn in pieces.
            ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.3 * u; ctx.beginPath(); let last = null; for (const p of [...edge, edge[0]]) { const [x, y0] = at(p), y = clamp(y0, -2, H + 2); if (last && Math.abs(x - last[0]) > W * .5) { const s = x > last[0] ? -1 : 1; ctx.lineTo(x + s * W, y); ctx.moveTo(last[0] - s * W, last[1]); ctx.lineTo(x, y); } else if (last) ctx.lineTo(x, y); else ctx.moveTo(x, y); last = [x, y]; } ctx.stroke();
        }
    };

    const go = e => { const r = c.getBoundingClientRect(), lon = clamp((e.clientX - r.left) / r.width, 0, 1) * 360 - 180, lat = TOP - clamp((e.clientY - r.top) / r.height, 0, 1) * (TOP - LOW); act.look(place(lat, lon), e.type === 'pointermove' ? undefined : Math.min(g.view?.cam?.dist ?? 90, 130)); };
    c.addEventListener('pointerdown', e => { if (e.button) return; c.setPointerCapture?.(e.pointerId); go(e); }); c.addEventListener('pointermove', e => { if (e.buttons & 1) go(e); });
    c.addEventListener('keydown', e => { if (e.key === 'Enter') { act.home(); e.preventDefault(); return; } const way = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [1, 0], ArrowDown: [-1, 0] }[e.key], f = g.view?.bend?.f; if (!way || !f) return; e.preventDefault(); e.stopPropagation(); act.look(place(clamp(latOf(f) + way[0] * 8, -56, 80), lonOf(f) + way[1] * 10), g.view.cam?.dist); });

    return {
        world(w) { world = w; region = null; paintedAs = ''; },
        update(state, view, now) {
            for (const [id, b] of picks) attr(b, 'aria-pressed', String((ui.map === 'none' ? 'auto' : ui.map) === id));
            if (!world || !c.clientWidth || now - drawAt < 90) return; drawAt = now;
            if (!region) survey();
            if (now - paintAt > 1500 || !paintedAs.startsWith(`${ui.map} ${ui.me}`)) { paintAt = now; const as = `${ui.map} ${ui.me} ${state.cities.map(s => s.owner).join()} ${ui.map === 'opinion' ? world.nations.map(n => Math.floor((opinionOf(state, n.i, ui.me) + 100) / 40)).join('') : Object.keys(state.pacts).filter(k => state.pacts[k].war).join()}`; if (as !== paintedAs) { paintedAs = as; paint(state, ui.map); drawnAs = ''; } }
            const f = view?.bend?.f || [0, 0, 0], as = `${f.map(v => v.toFixed(3))} ${(view?.cam?.dist || 0).toFixed(1)} ${state.t >> 2} ${c.clientWidth}`; if (as === drawnAs) return; drawnAs = as; draw(state, view);
        }
    };
}
