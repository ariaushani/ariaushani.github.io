// Somebody who plays Squadron: the other side, and whoever tests the rules. It sees what everybody sees and does what everybody can do: draw.
//   const m = createMind(g, own, { wit, pace, order })     m.step(dt)  draws now and then     wit 0 (anything, anywhere) … 1 (thinks)
import { W, stroke, PEN } from './rules.js';
const bar = (w, d) => { const l = [], s = PEN - 1; for (let y = 0; y <= d - PEN; y += s) { const a = [[0, y], [w - PEN, y]]; l.push(...(l.length % 4 ? a.reverse() : a)); } return stroke(l.length ? l : [[0, 0], [w - PEN, 0]]); };
export const MAKE = { bar, dot: () => stroke([[0, 0], [2, 0]]), pole: (d = 36) => stroke([[0, 0], [0, d]]) };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export function createMind(g, own, { wit = 1, pace = 2.4, order = ['rocks', 'build', 'go'], keep = 190, greedy = 1, base = 2, big = 15, like = '', knows = true, rnd = Math.random } = {}) {
    const H = g.H, up = own === 1, foe = 3 - own, m = { drew: 0 }, away = o => up ? H - (o.y + o.h) : o.y, over = (a, x0, x1) => Math.max(0, Math.min(a.x + a.w, x1) - Math.max(a.x, x0)); let wait = .8 + rnd() * pace;
    // k: how many rows in front of the wall; on the wall itself if it is to stay
    const draw = (s, x, k, wall) => { x = clamp(Math.round(x - s.w / 2), 0, W - s.w); const l = g.line(own, x, s.w), o = g.launch(own, x, wall ? (up ? l - s.h : l) : up ? l - 4 - k - s.h : l + 4 + k, up ? s : { ...s, cells: s.cells.slice().reverse() }); if (o) m.drew++; return o; };
    const kind = o => o.w >= 22 && o.n / o.w < 10 ? 'wide' : o.h >= 17 && o.h > o.w * 1.4 ? 'long' : o.n < 60 ? 'small' : 'mid';
    // Several small ones, one long one or one wide one, for about n squares, around x.
    const send = { small(n, x, k) { const c = clamp(Math.round(n / 21), 1, 7); let o; for (let i = 0; i < c; i++) o = draw(MAKE.dot(), x + (i - (c - 1) / 2) * 12 + rnd() * 4, k + rnd() * 9); return o; }, long: (n, x, k) => draw(MAKE.pole(clamp(Math.round(n / 5) - 5, 14, 40)), x, k * .3), wide: (n, x, k) => draw(bar(clamp(Math.round(n / 5), 22, 60), 5), x, k), mid: (n, x, k) => draw(bar(clamp(Math.round(Math.sqrt(n * 1.6)), 12, 24), clamp(Math.round(Math.sqrt(n / 1.6)), 6, 16)), x, k) }, BEATS = { wide: 'small', long: 'wide', small: 'long', mid: 'mid' };
    // Which columns nobody of the other side guards, and nothing lies in.
    function lane(w) { let b = W / 2, l = 1e9; for (let i = 0; i < 9; i++) { const x = w / 2 + (W - w) * i / 8; let v = Math.abs(x - W / 2) * .02 + rnd() * 4; for (const o of g.ships) v += over(o, x - w / 2, x + w / 2) * (o.own === foe ? 1.6 : .25); for (const o of g.rocks) v += over(o, x - w / 2, x + w / 2) * .7; if (v < l) { l = v; b = x; } } return [b, l]; }
    function think() {
        const room = g.room(own), mine = g.ships.filter(o => o.own === own), his = g.ships.filter(o => o.own === foe && !o.stay);
        if (rnd() > wit) { const k = like && rnd() < .7 ? like : ['small', 'long', 'wide', 'mid'][Math.floor(rnd() * 4)]; if (room > 60) send[k](Math.min(room, 60 + rnd() * 160), rnd() * W, rnd() * 40); return; }
        // somebody is coming who will meet nobody
        const risk = his.map(o => { const guard = mine.reduce((n, a) => n + (up ? a.y > o.y : a.y < o.y) * over(a, o.x, o.x + o.w) / a.w * a.n, 0); return [o, (o.n - guard * 1.05) * (1.5 - clamp(away(o) / H, 0, 1) * 1.6)]; }).filter(v => v[1] > 12).sort((a, b) => b[1] - a[1])[0];
        if (risk && away(risk[0]) < H * .72) { const o = risk[0], x = o.x + o.w / 2, k = kind(o), n = Math.min(room, o.n * 1.2 + 24); if (n < 24) return; if (like && rnd() < .8) send[like](n, x, 6); else if (knows) send[BEATS[k]](k === 'mid' ? n * 1.1 : n, x, 6); else { const s = bar(clamp(o.w + 4, 9, 52), clamp(Math.ceil(o.n / o.w * 1.25) + 2, 5, 18)); draw(s.n < room ? s : bar(clamp(room / 6, 8, 40), 5), x, 6); } return; }
        for (const k of order) if (DO[k](room, mine, his)) return;
    }
    const DO = {
        // a rock nobody of mine is at
        rocks(room, mine) { const r = g.rocks.filter(o => o.x > -o.w * .4 && o.x < W - o.w * .6 && o.n > 60).map(o => [o, mine.reduce((n, a) => n + (!a.stay && over(a, o.x, o.x + o.w) > a.w * .4 ? a.n : 0), 0)]).filter(v => v[1] < 170 * greedy).sort((a, b) => a[1] - b[1])[0]; return r && (room <= 190 || draw(bar(18, 9), r[0].x + r[0].w / 2 + r[0].vx * 3, 40), true); },
        // something on the wall, where there is most place
        build(room, mine) { const b = mine.filter(o => o.stay); if (b.reduce((n, o) => n + o.n, 0) >= base * big * 9) return false; if (room < big * 12 + 40) return true; let x = W / 2, l = -1; for (let i = 0; i < 7; i++) { const c = W * (.1 + .8 * i / 6), d = b.reduce((n, o) => Math.min(n, Math.abs(o.x + o.w / 2 - c)), 60) - Math.abs(c - W / 2) * .1; if (d > l) { l = d; x = c; } } draw(bar(big, 12), x, 0, true); return true; },
        // where nobody is, with as much as can be spared
        go(room, mine, his) { const spare = room - keep; if (spare <= 130) return false; const [x, v] = lane(40); if (like) return send[like](clamp(spare * .8, 130, 300), x, 34); if (v < 26) return send.wide(spare * .9, x, 40); const o = his.filter(o => o.n / o.w > 8).sort((a, b) => b.n - a.n)[0]; if (o && rnd() < .5) return send.long(210, o.x + o.w / 2, 30); return send.mid(spare * .9, lane(24)[0], 36); }
    };
    m.step = dt => { if ((wait -= dt) < 0) { wait = pace * (.6 + rnd() * .8); think(); } }; return m;
}
