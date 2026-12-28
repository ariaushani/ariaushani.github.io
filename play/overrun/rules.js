// Overrun: the rules, without any picture. Blocks of squares grow squares; squares are sent from block to block; one square takes one square.
//
//   const g = createGame({ level, perks, big, ease, tall, seed })     g.step()  one sixtieth of a second     g.send([from …], to)     g.rush()  your power, once g.charge is 1     g.over  '' | 'won' | 'lost'
//   g.blocks [{ x, y, side, cap, n, own, kind }]   g.units [{ x, y, own, to }]   g.things  gates and beams   g.news  what has just happened; whoever draws empties it     g.flip()  the field lies down, or stands up
//   own: 0 nobody, 1 you, 2 3 4 the others     kind: '' | 'gun' shoots | 'core' grows fast | 'bomb' goes off when it is taken
//   Everything is measured in squares: the panel is 78 by 124 of them, or 124 by 78 when it lies.
import { LEVELS } from './levels.js';
export const LONG = 124, WIDE = 78, STEP = 1 / 60, SPEED = 31, RUSH = 5;
export const SIZE = { s: 7, m: 10, l: 13, xl: 18 }, RATE = { s: 1.9, m: 2.7, l: 3.6, xl: 4.6 };

// What one can pick after a win: words, and what one step of it does. Every further step does a little less.
export const PERKS = { grow: ['Grow faster', .10], fly: ['Fly faster', .12], hold: ['Hold more', .15], start: ['Bigger start', 7], loot: ['Bonus on capture', 2.6], wall: ['Harder to take', .08], hit: ['Hit harder', .08], guns: ['Blocks shoot', .9], chain: ['Captures spread', 2.6] };
export const MOST = 9, worth = (k, n) => PERKS[k][1] * (1 - .92 ** (n || 0)) / .08;
// What a boss leaves behind: each only once, and each changes how one plays.
export const BIG = { twin: 'Start with two blocks', most: 'Send two thirds', blast: 'Captures explode', shell: 'Blocks get shields', rage: 'Overrun charges faster', thief: 'Turn squares you hit' };
export const isBoss = level => level % 10 === 0, NEW = { 5: 'gun', 8: 'gate', 11: 'core', 14: 'bomb', 17: 'beam' };
// → three that are still open
export function offer(level, perks, big = [], rnd = Math.random) {
    const left = isBoss(level) ? Object.keys(BIG).filter(k => !big.includes(k)) : [], open = left.length ? left : Object.keys(PERKS).filter(k => (perks[k] || 0) < MOST && (level > 3 || !/guns|chain|wall/.test(k))), out = []; while (out.length < 3 && open.length) out.push(open.splice(Math.floor(rnd() * open.length), 1)[0]); return out;
}

/* ---------- the levels ---------- */

const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// u runs across (0 to 1), v from the far end (0) to yours (1). [u, v, size, owner, squares, kind]
const FIRST = [
    [[.5, .86, 'm', 1, 46], [.27, .60, 's', 0, 10], [.73, .60, 's', 0, 10], [.5, .16, 'm', 2, 20]],
    [[.5, .88, 'm', 1, 44], [.22, .68, 's', 0, 12], [.78, .68, 's', 0, 12], [.5, .5, 'l', 0, 34], [.22, .32, 's', 0, 12], [.78, .32, 's', 0, 12], [.5, .12, 'm', 2, 40]],
    [[.24, .86, 'm', 1, 42], [.76, .80, 's', 0, 12], [.28, .58, 's', 0, 16], [.72, .52, 'm', 0, 22], [.30, .33, 's', 0, 16], [.24, .14, 's', 2, 24], [.76, .16, 'm', 2, 38]]
];
// How strong the others are. `power` is set for every level by itself (levels.js): 1 is somebody as strong as you were at the start.
export function foe(level, power = 1) { const k = level - 1, many = isBoss(level) || level < 7 ? 1 : level === 7 ? 2 : level < 18 ? 1 + (level % 3 === 0) : 1 + (level % 2) + (level % 7 === 0); return { grow: (.62 + .02 * Math.min(20, k)) * Math.sqrt(power), think: Math.max(1.0, 3.2 - k * .13), wit: clamp(.25 + k * .045, 0, 1), many, start: (28 + Math.min(40, k * 2.2)) * power, more: Math.floor(clamp((level - 1) / 4, 0, 4)) - (many > 1 ? 1 : 0) + (level > 50 ? 1 : 0) }; }

export function plan(level, rnd, power) {
    if (level <= FIRST.length) return { blocks: FIRST[level - 1].map(b => b.slice()), things: [] }; const f = foe(level, power), boss = isBoss(level), out = [], things = []; let row = null, hub = false;
    const known = Object.entries(NEW).filter(([l]) => l < level).map(([, k]) => k), pick = l => l[Math.floor(rnd() * l.length)], extra = NEW[level] ? [NEW[level]] : []; if (!NEW[level] && level > 5) for (let i = 0; i < 2; i++) { const k = pick(known); if (rnd() < (i ? .15 + Math.min(.4, level * .008) : .72) && !extra.includes(k)) extra.push(k); }
    const ok = (u, v, r) => u > .1 && u < .9 && v > .07 && v < .93 && !(row !== null && Math.abs(v - row) * LONG < r + 5) && !(hub && Math.hypot((u - .5) * WIDE, (v - .5) * LONG) < r + 7) && out.every(o => Math.hypot((o[0] - u) * WIDE, (o[1] - v) * LONG) > r + SIZE[o[2]] / 2 + 8), put = (u, v, size, own, n, kind = '') => { if (!ok(u, v, SIZE[size] / 2)) return false; out.push([u, v, size, own, Math.round(n), kind]); return true; };
    if (extra.includes('gate')) { row = pick([.5, .56, .44]); things.push({ kind: 'gate', v: row, half: 9 + rnd() * 3, long: 5.5 + rnd() * 2.5, at: rnd() }); } if (extra.includes('beam')) { hub = true; things.push({ kind: 'beam', r: 27, spin: (rnd() < .5 ? 1 : -1) * (.55 + rnd() * .3), at: rnd() * 6.28 }); }
    if (boss) { put(.5, .15, 'xl', 2, 110 * (power || 1), level % 20 === 0 ? 'gun' : ''); put(.3 + rnd() * .4, .88, 'l', 1, 54); for (const s of [-1, 1]) put(.5 + s * .33, .80, 's', 0, 14); if (level >= 30) put(.16, .3, 'm', 2, f.start * .7); if (level >= 50) put(.84, .3, 'm', 2, f.start * .7); }
    else if (f.many > 1) { put(.5, .89, 'l', 1, 50); const at = f.many === 2 ? [[.2, .12], [.8, .16]] : [[.5, .1], [.14, .36], [.86, .40]]; at.forEach(([u, v], i) => put(u, v, 'm', 2 + i, f.start * .85)); }
    else { const u = .2 + rnd() * .6; put(u, .88, 'm', 1, 46); put(1 - u, .12, 'm', 2, f.start); }
    if (!boss) for (let i = 0, tries = 0; i < f.more && tries < 60; tries++) if (put(.12 + rnd() * .76, .08 + rnd() * .34, pick(level > 9 ? ['s', 'm', 'm', 'l'] : ['s', 'm']), 2 + i % f.many, f.start * .55)) i++;
    for (const k of extra) if (/gun|core|bomb/.test(k)) { const size = k === 'gun' ? 'm' : 's', n = k === 'gun' ? 30 : k === 'core' ? 36 : 16; if (rnd() < .5 && !hub && row === null) put(.5, .5, size, 0, n, k); else { const u = .2 + rnd() * .14, v = row === null ? .5 : row + .13; for (const s of [0, 1]) { let w = s ? 1 - v : v; put(s ? 1 - u : u, w, size, 0, n, k); } } }
    // Free ones lie as in a mirror, so that both sides have the same way to them.
    const pairs = Math.min(5, 2 + Math.floor(level / 7) + (rnd() < .5)); for (let i = 0, tries = 0; i < pairs && tries < 120; tries++) { const u = .12 + rnd() * .76, v = .52 + rnd() * .28, size = pick(['s', 's', 'm', 'm', 'l']), n = (size === 's' ? 11 : size === 'm' ? 20 : 34) + rnd() * 9; if (!ok(1 - u, 1 - v, SIZE[size] / 2) || !put(u, v, size, 0, n)) continue; i++; put(1 - u, 1 - v, size, 0, n); }
    return { blocks: out, things };
}

/* ---------- a game ---------- */

// The others are not all the same: red wants what is yours, blue wants what is free, violet waits until it is sure.
const NATURE = [null, { foe: 1.6, free: 1, sure: 1 }, { foe: 1.9, free: .9, sure: 1 }, { foe: 1.3, free: 1.4, sure: 1.05 }, { foe: 1.6, free: 1, sure: 1.35 }], NONE = {};
export function createGame({ level = 1, perks = NONE, big = [], ease = 0, tall = true, seed = null, power = null } = {}) {
    const L = LEVELS[level - 1] || [level * 31 + 7, 1.3 + (level - 100) * .01, 45], force = power ?? L[1], rnd = mulberry((seed ?? L[0]) * 7919 + level * 104729), p = k => worth(k, perks[k]), has = k => big.includes(k), F = foe(level, force), weak = Math.max(.4, 1 - ease * .13), W0 = WIDE, H0 = LONG;
    const g = { level, t: 0, W: W0, H: H0, tall: true, over: '', blocks: [], units: [], things: [], news: [], sides: 1 + F.many, sent: 0, taken: 0, killed: 0, charge: 0, power: level > 2, rage: 0, par: L[2], streak: 0, last: -9 }, orders = [], minds = []; let ids = 0; if (level === 3) g.charge = .55;
    const might = [{ grow: 0, fly: 1, hold: 1, wall: 0, hit: 0 }, { grow: 1 + p('grow'), fly: 1 + p('fly'), hold: 1 + p('hold'), wall: p('wall'), hit: p('hit') }]; for (let i = 2; i < 5; i++) { might[i] = { grow: F.grow * weak, fly: 1 + clamp((force - 2) * .05, 0, .3), hold: 1 + clamp((force - 1.6) * .16, 0, .9), wall: 0, hit: 0 }; minds[i] = { next: (level < 3 ? 5 : 2.2) + rnd() * 1.6, think: F.think * (1 + ease * .25), wit: F.wit }; }
    const M = plan(level, rnd, force), add = ([u, v, size, own, n, kind]) => { const side = SIZE[size], b = { id: g.blocks.length, x: u * W0, y: v * H0, size, side, base: side * side, cap: 0, n: Math.round(own === 1 ? n + p('start') : own ? n * weak : n), own, kind: kind || '', rate: kind === 'gun' ? .8 : kind === 'core' ? 6.4 : RATE[size], gun: 0, chip: 0, shell: 0, took: -9, hurt: -9 }; g.blocks.push(b); return b; }; M.blocks.forEach(add);
    if (has('twin')) { const me = g.blocks.find(b => b.own === 1); for (const u of [me.x / W0 < .5 ? .84 : .16, me.x / W0 < .5 ? .7 : .3, .5]) { const v = Math.min(.92, me.y / H0 + .02); if (g.blocks.every(o => Math.hypot(o.x - u * W0, o.y - v * H0) > o.side / 2 + 10)) { add([u, v, 's', 1, 18 - p('start')]); break; } } }
    for (const o of M.things) g.things.push(o.kind === 'gate' ? { ...o, x: W0 / 2, y: o.v * H0, ax: 0, reach: W0 / 2 - o.half - 3, s: 0 } : { ...o, x: W0 / 2, y: H0 / 2, a: o.at });
    const fit = b => { b.cap = Math.round(b.base * might[b.own].hold); }; g.blocks.forEach(b => { fit(b); if (b.own) b.n = Math.min(b.n, b.cap); }); const say = (type, o) => g.news.push({ type, ...o }), charge = v => { if (g.power && !g.rage && g.charge < 1) { g.charge = Math.min(1, g.charge + v * (has('rage') ? 1.6 : 1)); if (g.charge === 1) say('ready'); } };
    g.flip = () => { const turn = o => { const { x, y } = o; if (g.tall) { o.x = g.H - y; o.y = x; } else { o.x = y; o.y = g.W - x; } if ('vx' in o) { const u = o.vx, v = o.vy; if (g.tall) { o.vx = -v; o.vy = u; } else { o.vx = v; o.vy = -u; } } }; g.blocks.forEach(turn); g.units.forEach(turn); for (const t of g.things) { turn(t); if (t.kind === 'gate') t.ax = 1 - t.ax; else t.a += g.tall ? Math.PI / 2 : -Math.PI / 2; } [g.W, g.H] = [g.H, g.W]; g.tall = !g.tall; }; if (!tall) g.flip();

    // Half of what is there goes; the rest stays at home.
    const share = own => own === 1 && has('most') ? 2 / 3 : .5; g.half = b => Math.floor(b.n * share(b.own)); g.count = () => { const c = [0, 0, 0, 0, 0]; for (const b of g.blocks) c[b.own] += b.n; for (const u of g.units) c[u.own]++; return c; };
    g.send = (from, to, own = 1) => { let all = 0; for (const b of from) { if (b.own !== own || b === to) continue; const n = g.half(b); if (n < 1) continue; orders.push({ from: b, to, own, left: n, long: n, owe: 0 }); all += n; } if (all) say('send', { own, n: all, to, from }); if (own === 1) g.sent += all; return all; };
    g.rush = () => { if (g.charge < 1 || g.rage || g.over) return false; g.charge = 0; g.rage = RUSH + (has('rage') ? 2 : 0); say('rush'); return true; };
    const unit = (x, y, vx, vy, own, to, from) => { const u = { id: ids++, x, y, vx, vy, own, to, from, off: (rnd() - .5) * 2.4, seed: rnd(), dead: false, twice: 0 }; g.units.push(u); return u; };
    function launch() { for (let i = orders.length - 1; i >= 0; i--) { const o = orders[i], b = o.from; if (b.own !== o.own || o.left < 1) { orders.splice(i, 1); continue; } o.owe += STEP * Math.max(64, o.long * 1.7); while (o.owe >= 1 && o.left > 0 && b.n >= 1) { o.owe--; o.left--; b.n--; const a = Math.atan2(o.to.y - b.y, o.to.x - b.x) + (rnd() - .5) * 1.9, r = b.side * .55; unit(b.x + Math.cos(a) * r, b.y + Math.sin(a) * r, Math.cos(a) * 16, Math.sin(a) * 16, o.own, o.to, b); } if (b.n < 1) o.left = 0; } }
    const strong = own => own === 1 && g.rage > 0 ? .6 : might[own].hit, killed = by => { if (by === 1) { g.killed++; charge(1 / 210); } };
    // One that arrives: a friend moves in, a stranger takes one with it. What does not fit in is lost.
    function land(u) {
        const b = u.to; u.dead = true; if (b.own === u.own) { if (b.n < b.cap) { b.n++; say('home', { b, u }); } else say('spill', { b, u }); return; } const D = might[b.own]; if (b.shell > 0) { b.shell--; b.hurt = g.t; say('bounce', { b, u }); return; } if (D.wall && (b.chip += D.wall) >= 1) { b.chip--; say('bounce', { b, u }); return; }
        const h = strong(u.own), k = h && rnd() < h ? 2 : 1; b.n -= k; b.hurt = g.t; killed(u.own); say('bite', { b, u, k }); if (b.n >= 0) return; const was = b.own; b.own = u.own; b.n = Math.max(1, -b.n); b.took = g.t; b.chip = 0; b.shell = 0; fit(b); if (b.kind === 'bomb') { b.kind = ''; boom(b, 27, 0, .5); }
        if (u.own === 1) { g.taken++; g.streak = g.t - g.last < 3.2 ? g.streak + 1 : 1; g.last = g.t; charge(.05 + .02 * Math.min(4, g.streak)); b.n = Math.min(b.cap, b.n + p('loot')); if (has('blast')) boom(b, 17, 1, .12); const c = Math.round(p('chain')); if (c) { const near = g.blocks.filter(o => o !== b && o.own !== 1).sort((q, r) => span(q, b) - span(r, b))[0]; if (near) for (let i = 0; i < c; i++) { const a = rnd() * 6.283; unit(b.x + Math.cos(a) * 4, b.y + Math.sin(a) * 4, Math.cos(a) * 40, Math.sin(a) * 40, 1, near, b); } } } say('take', { b, was, own: u.own, streak: u.own === 1 ? g.streak : 0 });
    }
    // Everything that flies near it is gone, and the blocks around lose a part. spare: whom it does not hurt
    function boom(b, r, spare, part) { say('boom', { b, r, own: b.own }); for (const u of g.units) if (!u.dead && u.own !== spare && Math.hypot(u.x - b.x, u.y - b.y) < r) { u.dead = true; if (spare) killed(1); say('spark', { x: u.x, y: u.y, own: u.own }); } for (const o of g.blocks) if (o !== b && o.own !== spare && Math.hypot(o.x - b.x, o.y - b.y) < r + o.side / 2) { o.n = Math.floor(o.n * (1 - part)); o.hurt = g.t; } }
    const cells = new Map(), key = (x, y) => (Math.floor(x / 4) + 64) * 256 + Math.floor(y / 4) + 64;
    function fly() {
        cells.clear(); let mixed = false; const first = g.units[0]?.own; for (const u of g.units) if (u.own !== first) { mixed = true; break; } if (mixed) for (const u of g.units) { const k = key(u.x, u.y), l = cells.get(k); if (l) l.push(u); else cells.set(k, [u]); } const n = g.units.length;
        for (let q = 0; q < n; q++) {
            const u = g.units[q]; if (u.dead) continue; const b = u.to, dx = b.x - u.x, dy = b.y - u.y, d = Math.hypot(dx, dy) || 1, v = SPEED * might[u.own].fly * (u.own === 1 && g.rage > 0 ? 1.45 : 1); let ax = dx / d, ay = dy / d; const wide = u.off * Math.min(1, d / 30) * .42; ax += -dy / d * wide; ay += dx / d * wide;
            // Round the blocks in between, not through them.
            for (const o of g.blocks) { if (o === b || o === u.from) continue; const ex = u.x - o.x, ey = u.y - o.y, r = o.side * .5 + 4.5; if (ex > r || ex < -r || ey > r || ey < -r) continue; const e = Math.hypot(ex, ey) || 1; if (e < r) { const k = (r - e) / r * 2.6; ax += ex / e * k; ay += ey / e * k; const s = ex * dy - ey * dx > 0 ? 1 : -1; ax += dy / d * s * k * .8; ay -= dx / d * s * k * .8; } }
            if (mixed) { let foe = null, near = 7; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const l = cells.get(key(u.x + i * 4, u.y + j * 4)); if (l) for (const o of l) { if (o.own === u.own || o.dead) continue; const e = Math.hypot(o.x - u.x, o.y - u.y); if (e < near) { near = e; foe = o; } } } if (foe) { if (near < 1.5) { const a = strong(u.own), c = strong(foe.own), me = u.own; if (!(a && rnd() < a * .5)) u.dead = true; if (!(c && rnd() < c * .5)) foe.dead = true; if (foe.dead) killed(me); if (u.dead) killed(foe.own); say('clash', { x: (u.x + foe.x) / 2, y: (u.y + foe.y) / 2, a: me, b: foe.own }); if (has('thief') && (me === 1 ? foe.dead : u.dead) && rnd() < .3) { const w = me === 1 ? u : foe; unit(foe.x, foe.y, w.vx, w.vy, 1, w.to, w.from); } if (u.dead) continue; } else { ax += (foe.x - u.x) / near * 1.4; ay += (foe.y - u.y) / near * 1.4; } } }
            const m = Math.hypot(ax, ay) || 1, turn = Math.min(1, STEP * 9), x0 = u.x, y0 = u.y; u.vx += (ax / m * v - u.vx) * turn; u.vy += (ay / m * v - u.vy) * turn; u.x += u.vx * STEP; u.y += u.vy * STEP;
            for (const t of g.things) if (t.kind === 'gate') { if (u.twice || g.units.length > 1500) continue; const a = t.ax ? x0 - t.x : y0 - t.y, c = t.ax ? u.x - t.x : u.y - t.y; if (a * c <= 0 && a !== c && Math.abs(t.ax ? u.y - t.y : u.x - t.x) < t.half) { u.twice = 1; const w = unit(u.x + (t.ax ? 0 : u.off), u.y + (t.ax ? u.off : 0), u.vx, u.vy, u.own, b, u.from); w.twice = 1; say('twice', { x: u.x, y: u.y, own: u.own }); } } else { const ex = u.x - t.x, ey = u.y - t.y, c = Math.cos(t.a), s = Math.sin(t.a), along = ex * c + ey * s; if (Math.abs(along) < t.r && Math.abs(along) > 2 && Math.abs(-ex * s + ey * c) < 1.1) { u.dead = true; say('spark', { x: u.x, y: u.y, own: u.own, burnt: 1 }); break; } }
            if (!u.dead && Math.max(Math.abs(b.x - u.x), Math.abs(b.y - u.y)) < b.side * .5 + .8) land(u);
        }
        let k = 0; for (const u of g.units) if (!u.dead) g.units[k++] = u; g.units.length = k;
    }
    // Squares make squares: a block that is almost empty hardly grows, one that is well filled grows fast.
    const pace = b => .22 + 1.15 * Math.min(1, b.n / b.base / .8);
    function grow() { const guns = p('guns'), shell = has('shell') ? 14 : 0; for (const b of g.blocks) { if (!b.own) continue; if (b.n < b.cap) b.n = Math.min(b.cap, b.n + b.rate * pace(b) * might[b.own].grow * (b.own === 1 && g.rage > 0 ? 2.5 : 1) * STEP); if (shell && b.own === 1 && b.shell < shell && g.t - b.hurt > 5) b.shell = Math.min(shell, b.shell + STEP * 8); const shots = b.kind === 'gun' ? 7 : b.own === 1 ? guns : 0; if (shots && (b.gun -= STEP) < 0) { let t = null, near = b.kind === 'gun' ? 26 : 17; for (const u of g.units) if (u.own !== b.own && !u.dead) { const d = Math.hypot(u.x - b.x, u.y - b.y); if (d < near) { near = d; t = u; } } if (t) { b.gun = 1 / shots; t.dead = true; killed(b.own); say('shot', { b, x: t.x, y: t.y, own: t.own }); } else b.gun = .06; } } }

    /* ---------- the others ---------- */

    const span = (a, b) => Math.hypot(a.x - b.x, a.y - b.y); function streams() { const to = new Map(); const put = (b, own, n) => { let l = to.get(b); if (!l) to.set(b, l = [0, 0, 0, 0, 0]); l[own] += n; }; for (const u of g.units) put(u.to, u.own, 1); for (const o of orders) put(o.to, o.own, o.left); return to; }
    // How much of a swarm would come through on the way: guns and beams take some, a gate that is there in time makes it twice as many.
    function through(a, b, own) { let k = 1, lost = 0; const d = span(a, b), v = SPEED * might[own].fly; for (const o of g.blocks) if (o.kind === 'gun' && o.own && o.own !== own && o !== b) { const u = clamp(((o.x - a.x) * (b.x - a.x) + (o.y - a.y) * (b.y - a.y)) / (d * d || 1), 0, 1), e = Math.hypot(a.x + (b.x - a.x) * u - o.x, a.y + (b.y - a.y) * u - o.y); if (e < 26) lost += Math.sqrt(26 * 26 - e * e) * 2 / v * 7; } for (const t of g.things) if (t.kind === 'gate') { const p0 = t.ax ? a.x - t.x : a.y - t.y, p1 = t.ax ? b.x - t.x : b.y - t.y; if (p0 * p1 < 0) { const f = p0 / (p0 - p1), at = t.ax ? a.y + (b.y - a.y) * f : a.x + (b.x - a.x) * f, when = d * f / v + .35; if (Math.abs(place(t, g.t + when) - at) < t.half - 1.5) k = 1.9; } } return [k, lost]; }
    const place = (t, at) => { const mid = (t.ax ? g.H : g.W) / 2; return mid + Math.sin(at * 6.283 / t.long + t.at * 6.283) * t.reach; };
    function decide(own, wit) {
        const mine = g.blocks.filter(b => b.own === own), M = might[own], N = NATURE[own]; if (!mine.length) return false; const to = streams(), sum = (b, me) => { const l = to.get(b); if (!l) return 0; return me ? l[own] : l[1] + l[2] + l[3] + l[4] - (b.own ? l[b.own] : 0) - (b.own === own ? 0 : l[own]); }, v = SPEED * M.fly;
        for (const b of mine) { const l = to.get(b); if (!l) continue; const threat = l[1] + l[2] + l[3] + l[4] - l[own] * 2; if (threat > b.n * .9 && rnd() < wit) { const help = mine.filter(o => o !== b && o.n > 24 && span(o, b) < 55).sort((p, q) => span(p, b) - span(q, b)).slice(0, 2); if (help.length && help.reduce((n, o) => n + Math.floor(o.n / 2), b.n) > threat) { g.send(help, b, own); return true; } } }
        // Whoever has just sent everything away is easy to take: keep an eye on what stands near.
        const safe = b => { if (wit < .55) return true; for (const e of g.blocks) if (e.own && e.own !== own && span(e, b) < 46 && e.n * .5 > b.n * .5 + b.rate * M.grow * span(e, b) / SPEED + 3) return rnd() > wit; return true; }, spare = mine.filter(b => b.n >= 14 && (sum(b) < b.n * .4 || rnd() > wit) && safe(b) && (wit < .5 || b.n > b.cap * .42)); let best = null, top = 0;
        for (const t of g.blocks) { if (t.own === own) continue; const coming = sum(t, true), D = t.own ? might[t.own] : null; if (coming > t.n + 10) continue; const from = spare.slice().sort((p, q) => span(p, t) - span(q, t)); let all = coming, use = [], need = 0, time = 0; for (const b of from) { time = span(b, t) / v; const [k, lost] = wit > .5 ? through(b, t, own) : [1, 0], n = Math.floor(g.half(b) * k - lost); if (n < 3) continue; const help = D ? g.blocks.reduce((m, o) => o !== t && o.own === t.own && span(o, t) < 34 ? Math.max(m, o.n * .3) : m, 0) * wit : 0; need = (t.n + (D ? t.rate * D.grow * (time + .5) + (to.get(t)?.[t.own] || 0) * .8 + help : 0) + (t.shell || 0)) * (1 + (D?.wall || 0)) * N.sure * (1 + (1 - wit) * (rnd() - .3) * .5) + 4; all += n; use.push(b); if (all > need || use.length > 1 + wit * 4) break; }
            if (all > need && use.length) { const cap = t.base * M.hold, waste = Math.max(0, all - need - cap), value = (t.kind === 'gun' ? 2.4 : t.kind === 'bomb' ? 1.2 : t.rate) * (t.own ? N.foe : N.free), s = value / (need + 12 + waste * .7 + span(use[0], t) * .55) * (1 - (1 - wit) * rnd() * .8); if (s > top) { top = s; best = [use, t]; } } }
        if (best) { g.send(best[0], best[1], own); return true; } const full = mine.find(b => b.n >= b.cap * .9); if (full) { const front = mine.filter(b => b !== full && b.n + sum(b, true) < b.cap * .6).sort((p, q) => toFoe(p, own) - toFoe(q, own))[0]; if (front && toFoe(front, own) < toFoe(full, own)) { g.send([full], front, own); return true; } } return false;
    }
    const toFoe = (b, own) => { let m = 1e9; for (const o of g.blocks) if (o.own && o.own !== own) m = Math.min(m, span(o, b)); return m; }; g.decide = decide;

    g.step = () => {
        if (g.over) return; g.t += STEP; for (const t of g.things) if (t.kind === 'gate') t[t.ax ? 'y' : 'x'] = place(t, g.t); else t.a += t.spin * STEP; if (g.rage > 0 && (g.rage -= STEP) <= 0) { g.rage = 0; say('calm'); } launch(); fly(); grow(); if (g.power) charge(STEP / 75);
        for (let i = 2; i <= g.sides; i++) { const m = minds[i]; if ((m.next -= STEP) < 0) { m.next = m.think * (.7 + rnd() * .6); decide(i, m.wit); } } const alive = [0, 0, 0, 0, 0]; for (const b of g.blocks) alive[b.own]++; for (const u of g.units) alive[u.own]++; if (!alive[1]) { g.over = 'lost'; say('lost', {}); } else if (!alive[2] && !alive[3] && !alive[4]) { g.over = 'won'; say('won', {}); }
    };
    return g;
}
