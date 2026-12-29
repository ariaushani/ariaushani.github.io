// Lattice: the rules, without any picture. There is one piece, the square, and one thing to do with it: put it on a free dot next to your station.
// What it does there follows from its place alone, for both sides alike:
//   beside a star it harvests: new squares      three to five in a row are a gun: it shoots along its line, both ways, at the first thing of the other's
//   four in a block are a hangar: it launches fighters, and they fly at what their side has marked      cut off from the core, it goes dark and falls apart      half of what falls comes back to its core
// Whose core is gone has lost.
//
//   const g = createGame({ level map })     g.step()  one thirtieth of a second     g.over  0 | 1 | 2 (who has won)
//   g.put(own, i)  a square on dot i     g.take(own, i)  back again     g.mark(own, i | -1)  where the fighters go; -1: home     g.free(own, i)  may one be put there?
//   g.own[i] 0 | 1 | 2     g.hp[i] 0 … 64     g.land[i] 0 nothing, 1 star, 2 rock     g.lit[i]  joined to the core     g.group[i]  the gun or hangar it is part of     g.bank[own]  squares waiting     g.ships  fighters { own, x, y, a, hp }
//   g.news  what has just happened; whoever draws empties it     own: 1 you, 2 the other. Dots are counted row by row, you are at the end of the board, the other at its beginning.
export const STEP = 1 / 30, FULL = 64;
export const RULE = { core: .42, star: .2, cap: 12, start: 5, corehp: 640, heal: 2.5, dark: 7, back: .5, gun: { every: .9, power: 3.2, range: 2, long: 1 }, hangar: { every: 5, most: 3 }, ship: { hp: 9, v: 2.6, range: 1.7, every: .45, power: 2.4, see: 2.6 } };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, roll = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// A fair board: what one side has, the other has too, turned half round.
export function board(seed, cols = 13, rows = 21, { stars = 3, rocks = 4 } = {}) {
    const rnd = roll(seed * 7919 + 17), land = new Uint8Array(cols * rows), at = (c, r) => r * cols + c, set = (c, r, v) => { land[at(c, r)] = v; land[at(cols - 1 - c, rows - 1 - r)] = v; }, mid = cols >> 1, clear = (c, r, d) => { for (let y = -d; y <= d; y++) for (let x = -d; x <= d; x++) if (land[at(clamp(c + x, 0, cols - 1), clamp(r + y, 0, rows - 1))]) return false; return Math.abs(c - mid) > 2 || r > 5; };
    const home = rnd() < .5 ? -1 : 1; set(mid + home * (4 + (rnd() < .4 ? 1 : 0)), 2 + Math.floor(rnd() * 3), 1);
    for (let k = 1, t = 0; k < stars && t < 200; t++) { const c = 1 + Math.floor(rnd() * (cols - 2)), r = 6 + Math.floor(rnd() * ((rows >> 1) - 6)); if (clear(c, r, 2) && clear(cols - 1 - c, rows - 1 - r, 2)) { set(c, r, 1); k++; } } if (stars > 2) land[at(mid, rows >> 1)] = 1;
    for (let k = 0, t = 0; k < rocks && t < 200; t++) { const c = Math.floor(rnd() * cols), r = 5 + Math.floor(rnd() * ((rows >> 1) - 5)); if (clear(c, r, 1)) { set(c, r, 2); k++; } } return { cols, rows, land };
}

export function createGame({ map, seed = 1, rule = {}, off = [], bank = [0, 0], rate = [1, 1] } = {}) {
    const { cols: C, rows: R, land } = map, N = C * R, Q = { ...RULE, ...rule, gun: { ...RULE.gun, ...rule.gun }, hangar: { ...RULE.hangar, ...rule.hangar }, ship: { ...RULE.ship, ...rule.ship } }, rnd = roll(seed * 104729 + 7), no = k => off.includes(k);
    const g = { C, R, N, land, t: 0, over: 0, own: new Uint8Array(N), hp: new Float32Array(N), lit: new Uint8Array(N), group: new Array(N).fill(null), hit: new Float32Array(N).fill(-9), groups: [], ships: [], news: [], bank: [0, Q.start + bank[0], Q.start + bank[1]], goal: [0, -1, -1], core: [0, 0, 0], corehp: [0, Q.corehp, Q.corehp], made: [0, 0, 0], used: [null, {}, {}], Q }, say = (type, o) => g.news.push({ type, ...o }); let ids = 1;
    const col = i => i % C, row = i => Math.floor(i / C), near = Array.from({ length: N }, (_, i) => { const l = [], c = col(i), r = row(i); if (r > 0) l.push(i - C); if (c > 0) l.push(i - 1); if (c < C - 1) l.push(i + 1); if (r < R - 1) l.push(i + C); return l; }); g.near = near; g.col = col; g.row = row; const inCore = new Uint8Array(N); g.inCore = inCore;
    for (const own of [1, 2]) { const m = own === 1 ? (R - 3) * C + (C >> 1) : 2 * C + (C >> 1); g.core[own] = m; for (const d of [-C - 1, -C, -C + 1, -1, 0, 1, C - 1, C, C + 1]) { g.own[m + d] = own; g.hp[m + d] = FULL; inCore[m + d] = own; } } const stars = [...land.keys()].filter(i => land[i] === 1); g.stars = stars;

    /* ---------- what a square is ---------- */

    // Who is joined to the core.
    function power() { g.lit.fill(0); for (const own of [1, 2]) { if (g.corehp[own] <= 0) continue; const l = [g.core[own]]; g.lit[l[0]] = own; for (let k = 0; k < l.length; k++) for (const j of near[l[k]]) if (g.own[j] === own && !g.lit[j]) { g.lit[j] = own; l.push(j); } } if (no('dark')) for (let i = 0; i < N; i++) g.lit[i] = g.own[i]; }
    const loose = (i, own) => i >= 0 && i < N && g.own[i] === own && !g.group[i] && !inCore[i];
    function join(k, own, cells, axis) { const o = { id: ids++, k, own, cells, axis, cd: .5, n: 0, born: g.t }; for (const c of cells) g.group[c] = o; g.groups.push(o); g.used[own][k] = (g.used[own][k] || 0) + 1; say('join', { o }); return o; }
    function part(o) { for (const c of o.cells) if (g.group[c] === o) g.group[c] = null; o.gone = true; g.groups = g.groups.filter(p => p !== o); }
    const step = (i, d) => { const j = i + d; return j < 0 || j >= N || (d === 1 && col(i) === C - 1) || (d === -1 && col(i) === 0) ? -1 : j; };
    // Has square i, with those around it, become something?
    function look(i) {
        const own = g.own[i]; if (!loose(i, own)) return; const c = col(i), r = row(i);
        if (!no('hangar')) for (const [x, y] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { const a = c + x, b = r + y; if (a < 0 || b < 0 || a > C - 2 || b > R - 2) continue; const l = [b * C + a, b * C + a + 1, b * C + C + a, b * C + C + a + 1]; if (l.every(j => loose(j, own))) return join('hangar', own, l); }
        if (!no('gun')) for (const d of [C, 1]) { const l = [i]; for (const s of [d, -d]) for (let j = step(i, s); j >= 0 && l.length < 5 && loose(j, own); j = step(j, s)) l.push(j); const ends = [1, -1].map(s => { let j = i; while (l.includes(step(j, s * d))) j = step(j, s * d); const o = g.group[step(j, s * d)]; return o && o.k === 'gun' && o.own === own && o.axis === d && o.cells.length + l.length <= 5 ? o : null; }).filter(Boolean); if (ends.length) { const o = ends[0]; for (const j of l) { o.cells.push(j); g.group[j] = o; } o.cells.sort((a, b) => a - b); say('join', { o }); return; } if (l.length > 2) return join('gun', own, l.sort((a, b) => a - b), d); }
    }

    /* ---------- what one can do ---------- */

    g.free = (own, i) => i >= 0 && i < N && !g.own[i] && !land[i] && near[i].some(j => g.lit[j] === own);
    g.put = (own, i) => { if (g.over || g.bank[own] < 1 || !g.free(own, i)) return false; g.bank[own]--; g.own[i] = own; g.hp[i] = FULL * .4; g.hit[i] = -9; g.made[own]++; power(); say('put', { own, i }); look(i); return true; };
    g.take = (own, i) => { if (g.over || g.own[i] !== own || inCore[i]) return false; if (g.hp[i] > FULL * .35) g.bank[own] = Math.min(Q.cap, g.bank[own] + 1); drop(i, 0); say('take', { own, i }); return true; };
    g.mark = (own, i) => { if (i >= 0 && !(g.own[i] && g.own[i] !== own)) return false; g.goal[own] = i; say('mark', { own, i }); return true; };
    function drop(i, by) { const own = g.own[i], o = g.group[i]; g.own[i] = 0; g.hp[i] = 0; if (o) part(o); power(); if (by) { g.bank[own] = Math.min(Q.cap, g.bank[own] + Q.back); say('fall', { own, i, by }); } if (o) for (const c of o.cells) if (c !== i) look(c); }
    function hurt(i, n, by) { const own = g.own[i]; if (!own) return; g.hit[i] = g.t; if (inCore[i]) { g.corehp[own] -= n; say('core', { own, i, n }); if (g.corehp[own] <= 0) { g.over = 3 - own; say('over', { won: g.over }); } return; } g.hp[i] -= n; if (g.hp[i] <= 0) drop(i, by); }

    /* ---------- one step ---------- */

    // The first thing of the other's along a line. A star or a rock is in the way, its own squares are not.
    function sight(o, i, d, range) { let j = i; for (let k = 1; k <= range; k++) { j = step(j, d); if (j < 0 || land[j]) return null; const x = col(j), y = row(j); for (const s of g.ships) if (s.own !== o.own && s.hp > 0 && Math.abs(s.x - x) < .55 && Math.abs(s.y - y) < .55) return [s, k]; if (g.own[j] && g.own[j] !== o.own) return [j, k]; } return null; } g.range = o => Math.floor(Q.gun.range + o.cells.length * Q.gun.long);
    g.step = () => {
        g.t += STEP; if (g.over) return; const dt = STEP;
        for (const own of [1, 2]) { let r = Q.core; for (const s of stars) for (const j of near[s]) if (g.lit[j] === own) r += no('star') ? 0 : Q.star; g.rate = g.rate || [0, 0, 0]; g.rate[own] = r * rate[own - 1]; const b = g.bank[own]; g.bank[own] = Math.min(Q.cap, b + g.rate[own] * dt); if (Math.floor(g.bank[own]) > Math.floor(b)) say('new', { own }); g.corehp[own] = Math.min(Q.corehp, g.corehp[own] + 1.5 * dt); }
        for (let i = 0; i < N; i++) if (g.own[i] && !inCore[i]) { if (!g.lit[i]) hurt(i, Q.dark * dt, 3 - g.own[i]); else if (g.hp[i] < FULL && g.t - g.hit[i] > 1.5) g.hp[i] = Math.min(FULL, g.hp[i] + (g.hit[i] < 0 ? 40 : Q.heal) * dt); if (g.over) return; }
        for (const o of [...g.groups]) {
            if (o.gone || !o.cells.every(c => g.lit[c])) continue; if ((o.cd -= dt) > 0) continue;
            if (o.k === 'gun') { const n = o.cells.length, range = g.range(o); let any = false; for (const [i, d] of [[o.cells[0], -o.axis], [o.cells[n - 1], o.axis]]) { const v = sight(o, i, d, range); if (!v) continue; any = true; const [w, k] = v, p = Q.gun.power * n; if (typeof w === 'number') { say('shot', { own: o.own, i, j: w, k, p, o }); hurt(w, p, o.own); if (g.over) return; } else { say('shot', { own: o.own, i, x: w.x, y: w.y, k, p, o }); w.hp -= p; if (w.hp <= 0) say('die', { s: w }); } if (o.gone) break; } o.cd = any ? Q.gun.every : .1; }
            else if (o.k === 'hangar') { o.n = g.ships.reduce((n, s) => n + (s.home === o && s.hp > 0), 0); if (o.n >= Q.hangar.most) { o.cd = .5; continue; } o.cd = Q.hangar.every; const s = { id: ids++, own: o.own, home: o, x: col(o.cells[0]) + .5, y: row(o.cells[0]) + .5, vx: 0, vy: 0, a: rnd() * 6.28, hp: Q.ship.hp, cd: rnd() * .4, w: rnd() * 6.28 }; g.ships.push(s); g.used[o.own].ship = (g.used[o.own].ship || 0) + 1; say('launch', { s }); }
        }
        const T = Q.ship; for (const s of g.ships) {
            if (s.hp <= 0) continue; const foe = 3 - s.own; let tx, ty, aim = null, l = T.see; for (const e of g.ships) if (e.own === foe && e.hp > 0) { const d = Math.hypot(e.x - s.x, e.y - s.y); if (d < l) { l = d; aim = e; } }
            const goal = g.goal[s.own]; if (aim) { tx = aim.x; ty = aim.y; } else if (goal >= 0) { let j = goal; if (g.own[goal] !== foe) { let b = 1e9; j = -1; for (let i = 0; i < N; i++) if (g.own[i] === foe) { const d = Math.hypot(col(i) - s.x, row(i) - s.y); if (d < b) { b = d; j = i; } } } if (j >= 0) { tx = col(j); ty = row(j); l = Math.hypot(tx - s.x, ty - s.y); aim = l < T.range + (inCore[j] ? .6 : 0) ? j : null; } } if (tx === undefined) { const h = s.home.gone ? g.core[s.own] : s.home.cells[0], a = s.w + g.t * .9; tx = col(h) + (s.home.gone ? 0 : .5) + Math.cos(a) * 1.9; ty = row(h) + (s.home.gone ? 0 : .5) + Math.sin(a) * 1.9; l = 9; }
            if (aim !== null && l < T.range + .7) { const a = s.w + g.t * 1.6; tx += Math.cos(a) * 1.05; ty += Math.sin(a) * 1.05; if ((s.cd -= dt) < 0) { s.cd = T.every * (.85 + rnd() * .3); if (typeof aim === 'number') { say('zap', { own: s.own, x: s.x, y: s.y, x1: col(aim), y1: row(aim) }); hurt(aim, T.power, s.own); if (g.over) return; } else { say('zap', { own: s.own, x: s.x, y: s.y, x1: aim.x, y1: aim.y }); aim.hp -= T.power; if (aim.hp <= 0) say('die', { s: aim }); } } }
            let ax = tx - s.x, ay = ty - s.y; const d = Math.hypot(ax, ay) || 1, v = Math.min(T.v, d * 4); ax = ax / d * v; ay = ay / d * v; for (const e of g.ships) if (e !== s && e.hp > 0) { const x = s.x - e.x, y = s.y - e.y; if (Math.abs(x) < .6 && Math.abs(y) < .6) { const q = Math.hypot(x, y) || .1; if (q < .6) { ax += x / q * (1 - q / .6) * 2; ay += y / q * (1 - q / .6) * 2; } } } s.vx += (ax - s.vx) * dt * 5; s.vy += (ay - s.vy) * dt * 5; s.x = clamp(s.x + s.vx * dt, -.4, C - .6); s.y = clamp(s.y + s.vy * dt, -.4, R - .6); if (Math.abs(s.vx) + Math.abs(s.vy) > .1) s.a = Math.atan2(s.vy, s.vx);
        } if (g.ships.some(s => s.hp <= 0)) g.ships = g.ships.filter(s => s.hp > 0);
    };
    power(); return g;
}
