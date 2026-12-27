// Overrun: the rules, without any picture. Blocks of squares grow squares; squares are sent from block to block; one square takes one square.
//
//   const g = createGame({ level, perks, ease, tall, seed })     g.step()  one sixtieth of a second     g.send([from …], to)     g.over  '' | 'won' | 'lost'
//   g.blocks [{ x, y, side, cap, n, own, kind }]   g.units [{ x, y, own, to }]   g.news  what has just happened; whoever draws empties it
//   own: 0 nobody, 1 you, 2 3 4 the others.  Everything is measured in squares: the panel is 78 by 124 of them, or 124 by 78 when it lies.
export const LONG = 124, WIDE = 78, STEP = 1 / 60, SPEED = 31;
export const SIZE = { s: 7, m: 10, l: 13, xl: 18 }, RATE = { s: 1.9, m: 2.7, l: 3.6, xl: 5.2 };

// What one can pick after a win. Each up to five times.
export const PERKS = {
    grow: ['Grow faster', .11], fly: ['Fly faster', .14], hold: ['Hold more', .16], start: ['Bigger start', 14], loot: ['Bonus on capture', 8], wall: ['Harder to take', .09], hit: ['Hit harder', .08], guns: ['Blocks shoot', 1.1], chain: ['Captures spread', 6]
};
export const MOST = 5;
// → three that are still open, not the same three as last time if that can be helped
export function offer(level, perks, rnd = Math.random) {
    const open = Object.keys(PERKS).filter(k => (perks[k] || 0) < MOST && (level > 3 || !/guns|chain|wall/.test(k))), out = []; while (out.length < 3 && open.length) out.push(open.splice(Math.floor(rnd() * open.length), 1)[0]); return out;
}

/* ---------- the levels ---------- */

const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// u runs across (0 to 1), v from the far end (0) to yours (1). [u, v, size, owner, squares, kind]
const FIRST = [
    [[.5, .86, 'm', 1, 24], [.27, .60, 's', 0, 5], [.73, .60, 's', 0, 5], [.5, .16, 'm', 2, 10]],
    [[.5, .88, 'm', 1, 22], [.22, .68, 's', 0, 6], [.78, .68, 's', 0, 6], [.5, .5, 'l', 0, 16], [.22, .32, 's', 0, 6], [.78, .32, 's', 0, 6], [.5, .12, 'm', 2, 20]],
    [[.24, .86, 'm', 1, 20], [.76, .80, 's', 0, 6], [.28, .58, 's', 0, 8], [.72, .52, 'm', 0, 10], [.30, .33, 's', 0, 8], [.24, .14, 's', 2, 12], [.76, .16, 'm', 2, 18]]
];
// How strong the others are: how fast they grow, how often they think, how many of them, how many blocks they begin with.
export function foe(level) { const k = level - 1, many = special(level) === 'boss' || level < 8 ? 1 : level < 18 ? 1 + (level % 3 === 2) : 1 + (level % 2) + (level % 7 === 0); return { grow: (clamp(.50 + k * .032, 0, 1.05) + Math.max(0, k - 17) * .022) * (level > 7 && many > 1 ? 1.18 : 1), think: Math.max(.8, 3.4 - k * .13), wit: clamp(.3 + k * .04, 0, 1), many, start: 16 + Math.min(26, k * 1.3), more: Math.floor(clamp((level - 2) / 4, 0, 3)) }; }
export const special = level => level % 10 === 0 ? 'boss' : level === 5 || level > 5 && level % 4 === 1 ? 'guns' : '';

function plan(level, rnd) {
    if (level <= FIRST.length) return FIRST[level - 1]; const f = foe(level), what = special(level), out = [], ok = (u, v, r) => u > .1 && u < .9 && v > .07 && v < .93 && out.every(o => Math.hypot((o[0] - u) * WIDE, (o[1] - v) * LONG) > r + SIZE[o[2]] / 2 + 8);
    const put = (u, v, size, own, n, kind) => { if (!ok(u, v, SIZE[size] / 2)) return false; out.push([u, v, size, own, n, kind]); return true; }, pick = l => l[Math.floor(rnd() * l.length)];
    if (what === 'boss') { out.push([.5, .16, 'xl', 2, 40 + level]); put(.3 + rnd() * .4, .88, 'l', 1, 26); for (const s of [-1, 1]) put(.5 + s * .3, .84, 's', 0, 6); }
    else if (f.many > 1) { put(.5, .89, 'l', 1, 24); const at = f.many === 2 ? [[.2, .12], [.8, .16]] : [[.5, .1], [.14, .38], [.86, .42]]; at.forEach(([u, v], i) => put(u, v, 'm', 2 + i, f.start * .8)); }
    else { const u = .2 + rnd() * .6; put(u, .88, 'm', 1, 22); put(1 - u, .12, 'm', 2, f.start); }
    for (let i = 0, tries = 0; i < f.more && tries < 60; tries++) if (put(.12 + rnd() * .76, .08 + rnd() * .30, pick(['s', 'm']), 2 + i % f.many, f.start * .5)) i++;
    if (what === 'guns') for (const u of rnd() < .5 ? [.5] : [.27, .73]) put(u, .5, 'm', 0, 14, 'gun');
    // Free ones lie as in a mirror, so that both sides have the same way to them.
    const pairs = Math.min(5, 2 + Math.floor(level / 6) + (rnd() < .5)); for (let i = 0, tries = 0; i < pairs && tries < 90; tries++) { const u = .12 + rnd() * .76, v = .30 + rnd() * .5, size = pick(['s', 's', 'm', 'm', 'l']), n = Math.round((size === 's' ? 5 : size === 'm' ? 10 : 18) + rnd() * 5 + Math.min(8, level * .3)); if (!put(u, v, size, 0, n)) continue; i++; put(1 - u, 1 - v, size, 0, n); }
    if (level > 5 && rnd() < .5) put(.5, .5, 'l', 0, 24); return out;
}

/* ---------- a game ---------- */

const NONE = {};
export function createGame({ level = 1, perks = NONE, ease = 0, tall = true, seed = 1 } = {}) {
    const rnd = mulberry(seed * 7919 + level * 104729), p = k => (perks[k] || 0) * PERKS[k][1], F = foe(level), weak = Math.max(.45, 1 - ease * .12), W = tall ? WIDE : LONG, H = tall ? LONG : WIDE;
    const g = { level, t: 0, W, H, tall, over: '', blocks: [], units: [], news: [], sides: 1 + F.many, sent: 0, taken: 0 }, orders = [], minds = []; let ids = 0;
    const might = [null, { grow: 1 + p('grow'), fly: 1 + p('fly'), hold: 1 + p('hold'), wall: p('wall'), hit: p('hit') }]; for (let i = 2; i < 5; i++) { might[i] = { grow: F.grow * weak, fly: 1, hold: 1, wall: 0, hit: 0 }; minds[i] = { next: (level < 3 ? 5 : 2.4) + rnd() * 1.5, think: F.think * (1 + ease * .25), wit: F.wit }; } might[0] = { grow: 0, fly: 1, hold: 1, wall: 0, hit: 0 };
    for (const [u, v, size, own, n, kind] of plan(level, rnd)) { const side = SIZE[size]; g.blocks.push({ id: g.blocks.length, x: tall ? u * W : (1 - v) * W, y: tall ? v * H : u * H, size, side, base: side * side, cap: 0, n: Math.round(own === 1 ? n * 2 + p('start') : own ? n * 2 * weak : n * 2), own, kind: kind || '', rate: kind ? .7 : RATE[size], owe: 0, gun: 0, chip: 0, took: -9, hurt: -9 }); }
    const fit = b => { b.cap = Math.round(b.base * (b.own ? might[b.own].hold : 1));  }; g.blocks.forEach(fit); const say = (type, o) => g.news.push({ type, ...o });

    // Half of what is there goes. The last one stays at home.
    g.half = b => Math.floor(b.n / 2); const count = () => { const c = [0, 0, 0, 0, 0]; for (const b of g.blocks) c[b.own] += b.n; for (const u of g.units) c[u.own]++; for (const o of orders) if (o.left > 0) c[o.own] += 0; return c; }; g.count = count;
    g.send = (from, to, own = 1) => { let all = 0; for (const b of from) { if (b.own !== own || b === to) continue; const n = Math.floor(b.n / 2); if (n < 1) continue; orders.push({ from: b, to, own, left: n, long: n, owe: 0 }); all += n; } if (all) say('send', { own, n: all, to, from }); if (own === 1) g.sent += all; return all; };

    function launch() { for (let i = orders.length - 1; i >= 0; i--) { const o = orders[i], b = o.from; if (b.own !== o.own || o.left < 1) { orders.splice(i, 1); continue; } o.owe += STEP * Math.max(64, o.long * 1.7); while (o.owe >= 1 && o.left > 0 && b.n >= 1) { o.owe--; o.left--; b.n--; const a = Math.atan2(o.to.y - b.y, o.to.x - b.x) + (rnd() - .5) * 1.9, r = b.side * .55; g.units.push({ id: ids++, x: b.x + Math.cos(a) * r, y: b.y + Math.sin(a) * r, vx: Math.cos(a) * 16, vy: Math.sin(a) * 16, own: o.own, to: o.to, from: b, off: (rnd() - .5) * 2.4, seed: rnd(), dead: false, hop: 0 }); } if (b.n < 1) o.left = 0; } }
    // One that arrives: a friend moves in, a stranger takes one with it.
    function land(u) {
        const b = u.to; u.dead = true; if (b.own === u.own) { if (b.n < b.cap * 1.5) b.n++; say('home', { b, u }); return; } const A = might[u.own], D = might[b.own]; if (D.wall && (b.chip += D.wall) >= 1) { b.chip--; say('bounce', { b, u }); return; }
        let k = 1; if (A.hit && rnd() < A.hit) k = 2; b.n -= k; b.hurt = g.t; say('bite', { b, u, k }); if (b.n >= 0) return; const was = b.own; b.own = u.own; b.n = Math.max(1, -b.n); b.took = g.t; b.chip = 0; b.owe = 0; fit(b); if (u.own === 1) { g.taken++; b.n += p('loot'); const c = p('chain'); if (c) { const near = g.blocks.filter(o => o !== b && o.own !== 1).sort((q, r) => Math.hypot(q.x - b.x, q.y - b.y) - Math.hypot(r.x - b.x, r.y - b.y))[0]; if (near) for (let i = 0; i < c; i++) { const a = rnd() * 6.283; g.units.push({ id: ids++, x: b.x + Math.cos(a) * 4, y: b.y + Math.sin(a) * 4, vx: Math.cos(a) * 40, vy: Math.sin(a) * 40, own: 1, to: near, from: b, off: 0, seed: rnd(), dead: false, hop: 0 }); } } } say('take', { b, was, own: u.own });
    }
    const cells = new Map(), key = (x, y) => (Math.floor(x / 4) + 64) * 256 + Math.floor(y / 4) + 64;
    function fly() {
        cells.clear(); let mixed = false; const first = g.units[0]?.own; for (const u of g.units) { if (u.own !== first) mixed = true; } if (mixed) for (const u of g.units) { const k = key(u.x, u.y), l = cells.get(k); if (l) l.push(u); else cells.set(k, [u]); }
        for (const u of g.units) {
            if (u.dead) continue; const b = u.to, dx = b.x - u.x, dy = b.y - u.y, d = Math.hypot(dx, dy) || 1, v = SPEED * might[u.own].fly; let ax = dx / d, ay = dy / d; const wide = u.off * Math.min(1, d / 30) * .42; ax += -dy / d * wide; ay += dx / d * wide;
            // Round the blocks in between, not through them.
            for (const o of g.blocks) { if (o === b || o === u.from) continue; const ex = u.x - o.x, ey = u.y - o.y, r = o.side * .5 + 4.5, e = Math.hypot(ex, ey) || 1; if (e < r) { const k = (r - e) / r * 2.6; ax += ex / e * k; ay += ey / e * k; const s = ex * dy - ey * dx > 0 ? 1 : -1; ax += dy / d * -s * -k * .8; ay += -dx / d * -s * -k * .8; } }
            if (mixed) { let foe = null, best = 7; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const l = cells.get(key(u.x + i * 4, u.y + j * 4)); if (l) for (const o of l) { if (o.own === u.own || o.dead) continue; const e = Math.hypot(o.x - u.x, o.y - u.y); if (e < best) { best = e; foe = o; } } } if (foe) { if (best < 1.5) { const a = might[u.own].hit, c = might[foe.own].hit; if (!(a && rnd() < a)) u.dead = true; if (!(c && rnd() < c)) foe.dead = true; say('clash', { x: (u.x + foe.x) / 2, y: (u.y + foe.y) / 2, a: u.own, b: foe.own }); if (u.dead) continue; } else { ax += (foe.x - u.x) / best * 1.4; ay += (foe.y - u.y) / best * 1.4; } } }
            const m = Math.hypot(ax, ay) || 1, turn = Math.min(1, STEP * 9); u.vx += (ax / m * v - u.vx) * turn; u.vy += (ay / m * v - u.vy) * turn; u.x += u.vx * STEP; u.y += u.vy * STEP; if (Math.max(Math.abs(b.x - u.x), Math.abs(b.y - u.y)) < b.side * .5 + .8) land(u);
        }
        let k = 0; for (const u of g.units) if (!u.dead) g.units[k++] = u; g.units.length = k;
    }
    function grow() { const guns = p('guns'); for (const b of g.blocks) { if (!b.own) continue; if (b.n < b.cap) b.n = Math.min(b.cap, b.n + b.rate * might[b.own].grow * STEP); else if (b.n > b.cap) b.n = Math.max(b.cap, b.n - STEP * 3); const pace = b.kind === 'gun' ? 8 : b.own === 1 ? guns : 0; if (pace && (b.gun -= STEP) < 0) { let t = null, least = b.kind === 'gun' ? 26 : 17; for (const u of g.units) if (u.own !== b.own) { const d = Math.hypot(u.x - b.x, u.y - b.y); if (d < least) { least = d; t = u; } } if (t) { b.gun = 1 / pace; t.dead = true; say('shot', { b, x: t.x, y: t.y, own: t.own }); } else b.gun = .06; } } }

    /* ---------- the others ---------- */

    const span = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), due = (b, own) => { let n = 0; for (const u of g.units) if (u.to === b && (u.own === own)) n++; for (const o of orders) if (o.to === b && o.own === own) n += o.left; return n; }, against = b => { let n = 0; for (const u of g.units) if (u.to === b && u.own !== b.own) n++; for (const o of orders) if (o.to === b && o.own !== b.own) n += o.left; return n; };
    function decide(own, wit) {
        const mine = g.blocks.filter(b => b.own === own), M = might[own]; if (!mine.length) return false; const spare = mine.filter(b => b.n >= 12 && (against(b) < b.n * .5 || rnd() > wit));
        for (const b of mine) { const threat = against(b) - due(b, own); if (threat > b.n && rnd() < wit) { const help = spare.filter(o => o !== b && o.n > 20).sort((p, q) => span(p, b) - span(q, b))[0]; if (help && span(help, b) < 60) { g.send([help], b, own); return true; } } }
        let best = null, top = 0; for (const t of g.blocks) { if (t.own === own) continue; const already = due(t, own); if (already > t.n + 8) continue; const from = spare.slice().sort((p, q) => span(p, t) - span(q, t)); let sum = already, use = []; for (const b of from) { const time = span(b, t) / (SPEED * M.fly), need = t.n + (t.own ? t.rate * might[t.own].grow * time : 0) + (t.own ? due(t, t.own) * .8 : 0); sum += Math.floor(b.n / 2); use.push(b); if (sum > need * (1 + (1 - wit) * .2 * rnd()) + 4) { const worth = (t.kind === 'gun' ? 1 : t.rate) * (t.own ? 1.5 + wit * .4 : 1), s = worth / (need + 10 + span(use[0], t) * .64) * (1 - (1 - wit) * rnd() * .8); if (s > top) { top = s; best = [use.slice(), t]; } break; } if (use.length > 1 + wit * 4) break; } }
        if (best) { g.send(best[0], best[1], own); return true; } const full = mine.find(b => b.n >= b.cap * .92); if (full) { const front = mine.filter(b => b !== full && b.n < b.cap * .7).sort((p, q) => toFoe(p, own) - toFoe(q, own))[0]; if (front && toFoe(front, own) < toFoe(full, own)) { g.send([full], front, own); return true; } } return false;
    }
    const toFoe = (b, own) => { let m = 1e9; for (const o of g.blocks) if (o.own && o.own !== own) m = Math.min(m, span(o, b)); return m; }; g.decide = decide;

    g.step = () => {
        if (g.over) return; g.t += STEP; launch(); fly(); grow(); for (let i = 2; i <= g.sides; i++) { const m = minds[i]; if ((m.next -= STEP) < 0) { m.next = m.think * (.7 + rnd() * .6); decide(i, m.wit); } }
        const alive = [0, 0, 0, 0, 0]; for (const b of g.blocks) alive[b.own]++; for (const u of g.units) alive[u.own]++; if (!alive[1]) { g.over = 'lost'; say('lost', {}); } else if (!alive[2] && !alive[3] && !alive[4]) { g.over = 'won'; say('won', {}); }
    };
    return g;
}
