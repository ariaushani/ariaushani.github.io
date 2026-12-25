// The rules, with no drawing in them. Directions: 0 up, 1 right, 2 down, 3 left.
// A square's kind is the direction it goes when you go up; kind 4 hunts you instead.
const SIZE = 7, RUBBLE = 12, DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], HUNTER = 4, PATIENCE = 3;
const cellOf = (x, y) => y * SIZE + x;
const beside = (c, d) => { const x = c % SIZE + DX[d], y = Math.floor(c / SIZE) + DY[d]; return x < 0 || y < 0 || x >= SIZE || y >= SIZE ? -1 : cellOf(x, y); };

// What one move does to everybody, all at once. Changes nothing itself.
function foresee(g, d) {
    const free = c => c >= 0 && !g.rubble[c];
    const go = beside(g.me, d), me = free(go) ? go : g.me;
    const to = g.units.map(u => {
        if (u.kind !== HUNTER) { const c = beside(u.at, (u.kind + d) % 4); return free(c) ? c : u.at; }
        const dx = me % SIZE - u.at % SIZE, dy = Math.floor(me / SIZE) - Math.floor(u.at / SIZE);
        const h = dx ? beside(u.at, dx > 0 ? 1 : 3) : -1, v = dy ? beside(u.at, dy > 0 ? 2 : 0) : -1;
        const [first, second] = Math.abs(dx) > Math.abs(dy) ? [h, v] : [v, h];
        return free(first) ? first : free(second) ? second : u.at;
    });
    const count = new Map(); to.forEach(c => count.set(c, (count.get(c) || 0) + 1));
    const gone = to.map((c, i) => count.get(c) > 1 || g.units.some((u, j) => j !== i && to[j] === g.units[i].at && c === u.at && c !== g.units[i].at));
    const hit = g.units.findIndex((u, i) => to[i] === me || (to[i] === g.me && u.at === me && me !== g.me));
    return { d, me, to, gone, hit, dead: hit >= 0, bump: me === g.me, crashed: gone.filter(Boolean).length };
}

function newGame(rnd = Math.random, opt = {}) {
    const g = { me: cellOf(3, 3), units: [], rubble: new Uint8Array(SIZE * SIZE), coming: [], turn: 0, score: 0, chain: 0, quiet: 0, due: 0, crashes: 0, over: false, id: 0, rnd, opt };
    arrive(g); arrive(g); land(g); arrive(g);
    return g;
}
const kindsAt = turn => turn < 12 ? [0, 2] : turn < 30 ? [0, 1, 2, 3] : [0, 1, 2, 3, HUNTER];
// New squares per turn: a steady stream that slowly swells, however well you clear.
const stream = (turn, o = {}) => o.none ? 0 : Math.min(o.cap ?? 1.3, (o.base ?? .45) + turn / (o.slope ?? 220));
function arrive(g) {
    const open = [];
    for (let c = 0; c < SIZE * SIZE; c++) {
        const far = Math.abs(c % SIZE - g.me % SIZE) + Math.abs(Math.floor(c / SIZE) - Math.floor(g.me / SIZE));
        if (far > 2 && !g.rubble[c] && !g.units.some(u => u.at === c) && !g.coming.some(u => u.at === c)) open.push(c);
    }
    if (!open.length) return;
    const kinds = kindsAt(g.turn);
    g.coming.push({ id: g.id++, kind: kinds[Math.floor(g.rnd() * kinds.length)], at: open[Math.floor(g.rnd() * open.length)] });
}
const options = g => [0, 1, 2, 3].map(d => foresee(g, d));
const stuck = g => options(g).every(o => o.dead);
function land(g) {
    if (stuck(g)) return;
    for (const u of g.coming.slice()) {
        if (u.at === g.me || g.rubble[u.at] || g.units.some(v => v.at === u.at)) continue;
        g.units.push(u);
        if (stuck(g)) { g.units.pop(); continue; }   // a newcomer never delivers the checkmate: it waits a turn
        g.coming.splice(g.coming.indexOf(u), 1);
    }
}

function play(g, d) {
    const f = foresee(g, d);
    if (f.dead || g.over) return null;
    for (let c = 0; c < g.rubble.length; c++) if (g.rubble[c]) g.rubble[c]--;
    f.to.forEach((c, i) => { if (f.gone[i]) g.rubble[c] = RUBBLE; });
    g.units = g.units.filter((u, i) => { u.at = f.to[i]; return !f.gone[i]; });
    g.me = f.me; g.turn++;
    // A chain grows with every crash and survives a few quiet moves in between.
    if (f.crashed) { g.chain++; g.quiet = 0; } else if (g.chain && ++g.quiet >= PATIENCE) { g.chain = 0; g.quiet = 0; }
    f.points = f.crashed * g.chain;
    g.score += f.points; g.crashes += f.crashed;
    land(g);
    for (g.due += stream(g.turn, g.opt); g.due >= 1; g.due--) arrive(g);
    g.over = stuck(g);
    return f;
}

// Thinks a few moves ahead, as far as anyone can without knowing what arrives. It plays behind the title.
function think(g, deep) {
    const worth = (s, n) => {
        const safe = options(s).filter(o => !o.dead);
        if (!safe.length) return -60;
        if (!n) return safe.length * 1.2 - s.units.length * .6;
        return Math.max(...safe.map(o => ahead(s, o.d, n)));
    };
    const ahead = (s, d, n) => {
        const c = { ...s, units: s.units.map(u => ({ ...u })), rubble: s.rubble.slice(), coming: s.coming.slice(), opt: { none: 1 } };
        return play(c, d).points + .96 * worth(c, n - 1);
    };
    let best = -Infinity, choice = -1;
    for (const o of options(g)) if (!o.dead) { const v = ahead(g, o.d, deep); if (v > best) { best = v; choice = o.d; } }
    return choice;
}

{
    const stage = $('stage'), canvas = $('field'), ctx = canvas.getContext('2d');
    const { INK, SIGNAL, css, path } = pixels, NAMES = ['up', 'right', 'down', 'left'], touch = matchMedia('(pointer: coarse)').matches;
    // The signs: an arrow, turned four ways, and a cross for the ones that hunt you.
    const arrow = d => x => { x.scale(1.16, 1.16); x.rotate(d * Math.PI / 2); x.lineWidth = .16; path(x, [0, -.8], [.72, .02], [.27, .02], [.27, .74], [-.27, .74], [-.27, .02], [-.72, .02]); x.closePath(); x.fill(); x.stroke(); };
    const cross = x => { x.scale(1.12, 1.12); x.lineWidth = .4; path(x, [-.58, -.58], [.58, .58]); x.stroke(); path(x, [.58, -.58], [-.58, .58]); x.stroke(); };
    const SIGNS = [arrow(0), arrow(1), arrow(2), arrow(3), cross];

    let mode = 'title', g, best = +store.get('lockstep-best') || 0, fresh = !best, old = best;
    let unit = 1, n = 33, q = 3, s = 2, cell = 99, hide = false, left = 0, top = 0, gap = 16, speck = 1, field, mesh, bright, cache = new Map();   // n pixels of size q make a cell
    let move = null, queue = -1, aim = -1, no = null, last = 0, frame = 0, clock = 0, next = 0, ended = 0, tipping = 0, longest = 0;
    let bits = [], rings = [], words = [], landed = new Map(), told = new Set(), grab = null;

    const kept = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };
    const sprite = (kind, look = 'cool') => kept(kind + look, () => pixels.tile(n, q, SIGNS[kind], look));
    const size = () => {
        const b = stage.getBoundingClientRect();
        if (!b.width || !b.height) return;
        unit = Math.min(devicePixelRatio || 1, 3);
        const W = canvas.width = Math.round(b.width * unit), H = canvas.height = Math.round(b.height * unit);
        // Playing, the board has the middle. Otherwise it stands beside the words, or above them on a narrow screen.
        const low = b.height <= 460, wide = b.width > 900 || low, edge = Math.max(20, b.width * .05), show = mode === 'play' || mode === 'mate';
        let roof = 76, floor = low ? (show ? 8 : 56) : 84, room = b.width - 2 * edge;
        if (show && !wide) { roof = 172; floor = 122; }
        if (!show && wide) room = b.width * .5 - edge;
        if (!show && !wide) floor = b.height - document.querySelector('.card:not([hidden])').firstElementChild.getBoundingClientRect().top + b.top + 24;
        const most = Math.min(b.height - roof - floor, room, 700) * unit / SIZE;
        [n, q] = pixels.fit(most, unit); s = pixels.inner(q); cell = n * q; hide = most < 14 * unit;
        const board = cell * SIZE, across = show ? (W - board) / 2 : wide ? W - edge * unit - board : edge * unit;
        left = Math.round(across); top = Math.round((roof + (b.height - roof - floor) / 2) * unit - board / 2);
        stage.style.setProperty('--below', `${Math.ceil((top + board) / unit) + 12}px`);
        gap = Math.round(16 * unit); speck = Math.max(1, Math.round(unit)); cache = new Map();
        field = pixels.dots(ctx, gap, speck, .2); mesh = pixels.mesh(ctx, q, .05); bright = pixels.mesh(ctx, q, 1);
    };
    const X = c => left + (c % SIZE) * cell, Y = c => top + Math.floor(c / SIZE) * cell;
    const put = (img, x, y, a = 1) => { if (a > 0) { ctx.globalAlpha = a; ctx.drawImage(img, Math.round(x + (cell - img.width) / 2), Math.round(y + (cell - img.height) / 2)); } };
    const glow = (img, x, y, a = 1) => { ctx.globalCompositeOperation = 'lighter'; put(img, x, y, a); ctx.globalCompositeOperation = 'source-over'; };
    const snap = (v, from) => from + Math.round((v - from) / q) * q;
    const corners = (c, tint, a, long = .22) => put(kept(`corners${tint}${long}`, () => pixels.corners(n, q, tint, long)), X(c), Y(c), a);
    // A bar on the side of your cell: that way is blocked, so you'd stay put while the rest move.
    const bar = (c, d, tint, a) => put(kept(`bar${tint}${d}`, () => pixels.panel(n, n, q, (i, j) => {
        const deep = [j, n - 1 - i, n - 1 - j, i][d], along = Math.abs((d % 2 ? j : i) - (n >> 1)), thick = Math.max(2, Math.round(n / 14));
        return deep < thick && along < n * .3 ? [tint, 1] : deep < 2 * thick && along < n * .3 ? [tint, .16] : null;
    })), X(c), Y(c), a);
    // What a crash leaves: a crumbling block that thins out as it clears.
    const dust = (c, life) => put(kept(`dust${c % 5}/${life}`, () => {
        const m = pixels.mask(n, x => { pixels.box(x, .86, .2); x.fill(); }), full = life / RUBBLE, seed = c % 5;
        return pixels.panel(n, n, q, (i, j, k) => {
            const lump = pixels.cloud(i * 9 / n, j * 9 / n, seed), fine = pixels.noise(i, j, seed), h = .62 * lump + .38 * fine;
            return m[k] < .5 || h > .24 + .5 * full ? null : [pixels.mix([66, 78, 91], [156, 170, 184], Math.max(0, .75 * fine + .5 * (.5 - j / n))), .92];
        });
    }), X(c), Y(c));

    const draw = () => {
        const W = canvas.width, H = canvas.height;
        ctx.globalAlpha = 1; ctx.clearRect(0, 0, W, H); ctx.fillStyle = field; ctx.fillRect(0, 0, W, H);
        if (hide) return;
        ctx.fillStyle = css(INK);
        for (const r of rings) {
            const at = r.age * 420 * unit, wideness = 46 * unit, fade = 1 - r.age / r.life, x0 = X(r.c) + cell / 2, y0 = Y(r.c) + cell / 2;
            for (let j = Math.max(0, Math.floor((y0 - at - wideness) / gap)); j <= Math.min(H / gap, (y0 + at + wideness) / gap); j++) for (let i = Math.max(0, Math.floor((x0 - at - wideness) / gap)); i <= Math.min(W / gap, (x0 + at + wideness) / gap); i++) {
                const a = .9 * fade * (1 - Math.abs(Math.hypot((i + .5) * gap - x0, (j + .5) * gap - y0) - at) / wideness);
                if (a > .04) { ctx.globalAlpha = a; ctx.fillRect(i * gap + ((gap - speck) >> 1), j * gap + ((gap - speck) >> 1), speck, speck); }
            }
        }
        // The board has a frame, because its edges are walls. A crash sends a ring of light across it.
        pixels.board(ctx, { left, top, cell, count: SIZE, q, unit, grain: mesh });
        for (const r of rings) pixels.wave(ctx, { left, top, cell, count: SIZE, bright }, X(r.c) + cell / 2, Y(r.c) + cell / 2, r.age * 420 * unit, cell * .8, .75 * (1 - r.age / r.life) ** 1.4, INK);

        const t = move ? Math.min(1, move.age / move.long) : 1, nudge = Math.sin(Math.PI * t) * .16;
        const rubble = move ? move.rubble : g.rubble;
        rubble.forEach((life, c) => { if (life) dust(c, life); });
        for (const u of move ? move.coming : g.coming) { corners(u.at, INK, .34, .14); put(kept(`small${u.kind}`, () => { const m = Math.round(n * .58) | 1; return pixels.tile(m, q, SIGNS[u.kind]); }), X(u.at), Y(u.at), .5); }

        const looks = !move && mode === 'play' ? options(g) : null, plan = looks && aim >= 0 ? looks[aim] : null;
        if (looks) for (const o of looks) {
            if (o.dead) continue;
            const tint = o.crashed ? SIGNAL : INK, a = plan ? (o === plan ? 1 : .15) : o.crashed ? 1 : .5;
            if (o.bump) bar(g.me, o.d, tint, a); else corners(o.me, tint, a);
        }
        const me = kept('me', () => pixels.tile(Math.round(n * .84) | 1, q, null, 'solid')), aura = kept('aura', () => pixels.bloom(me, 2.6));
        const you = (x, y, a = 1) => { glow(aura, x, y, .34 * a); put(me, x, y, a); };
        if (move) {
            // Each piece leaves a short smear of light behind it.
            const slide = (from, to, d, late = 0) => { const f = Math.max(0, 1 - (1 - Math.max(0, t - late)) ** 3), stay = from === to && d >= 0; return [X(from) + (stay ? DX[d] * nudge * cell : (X(to) - X(from)) * f), Y(from) + (stay ? DY[d] * nudge * cell : (Y(to) - Y(from)) * f)]; };
            for (const late of [.3, .2, .1]) for (const u of move.units) if (u.from !== u.to) put(sprite(u.kind), ...slide(u.from, u.to, u.dir, late), .34 - late);
            for (const late of [.3, .2, .1]) if (move.me !== move.go) put(me, ...slide(move.me, move.go, move.d, late), .4 - late);
            for (const u of move.units) put(sprite(u.kind), ...slide(u.from, u.to, u.dir));
            you(...slide(move.me, move.go, move.d));
        } else {
            g.units.forEach((u, i) => {
                const pop = landed.has(u.id) ? Math.min(1, (clock - landed.get(u.id)) / .2) : 1, bad = (no && no.f.hit === i) || (plan && plan.hit === i);
                put(sprite(u.kind), X(u.at), Y(u.at), .4 + .6 * pop);
                if (plan && plan.gone[i]) { glow(kept('warm', () => pixels.bloom(pixels.tile(n, q, null, 'hot'), 1.9)), X(u.at), Y(u.at), .5); put(sprite(u.kind, 'hot'), X(u.at), Y(u.at)); }
                else if (pop < 1) glow(sprite(u.kind), X(u.at), Y(u.at), 1 - pop);
                if (bad) corners(u.at, INK, no ? .5 + .5 * Math.sin(clock * 40) : 1, 1);
                // Where everyone would go.
                if (plan && plan.to[i] !== u.at) {
                    const d = [0, 1, 2, 3].find(v => beside(u.at, v) === plan.to[i]), hot = !!plan.gone[i], way = kept(`way${d}${hot}`, () => { const m = pixels.mask(n, x => { x.rotate(d * Math.PI / 2); x.lineWidth = .1; path(x, [-.17, .1], [0, -.08], [.17, .1]); x.stroke(); }), g2 = pixels.soften(m, n, n * .05); return pixels.panel(n, n, q, (a, b, k) => [hot ? SIGNAL : INK, Math.max(m[k], g2[k] * .6)]); });
                    put(way, X(u.at) + DX[d] * cell / 2, Y(u.at) + DY[d] * cell / 2);
                    if (!hot) corners(plan.to[i], INK, .4, .14);
                }
            });
            if (!(mode === 'over' || (mode === 'mate' && clock - ended > .75))) {
                const shake = no ? Math.sin(no.age * 46) * cell * .1 * (1 - no.age / .3) : 0;
                if (plan && !plan.dead && !plan.bump) put(me, X(plan.me), Y(plan.me), .28);
                you(X(g.me) + (no ? DX[no.f.d] * shake : 0), Y(g.me) + (no ? DY[no.f.d] * shake : 0));
            }
        }
        for (const b of bits) { ctx.fillStyle = b.tint; ctx.globalAlpha = (1 - b.age / b.life) ** 1.4; ctx.fillRect(snap(b.x, left), snap(b.y, top), s, s); }
        const type = Math.round(Math.max(17 * unit, cell * .3));
        ctx.textAlign = 'center'; ctx.font = `600 ${type}px Geist, sans-serif`; ctx.fillStyle = css(INK); ctx.strokeStyle = '#07090C'; ctx.lineWidth = type * .28; ctx.lineJoin = 'round';
        for (const w of words) { ctx.globalAlpha = Math.min(1, 2 - 2 * w.age / w.life); const at = [w.text, X(w.c) + cell / 2, Y(w.c) + cell * .62 - 26 * unit * w.age]; ctx.strokeText(...at); ctx.fillText(...at); }
        ctx.globalAlpha = 1;
    };

    const burst = (c, many, tint) => {
        if (still.matches || bits.length > 900) return;
        for (let i = 0; i < many; i++) { const a = Math.random() * 7, v = (.3 + Math.random() ** 2 * 4) * cell; bits.push({ x: X(c) + (.1 + Math.random() * .8) * cell, y: Y(c) + (.1 + Math.random() * .8) * cell, vx: Math.cos(a) * v, vy: Math.sin(a) * v, tint, age: 0, life: .3 + Math.random() * .6 }); }
    };
    const hush = () => { clearTimeout(tipping); $('tip').classList.remove('on'); };
    const tip = (text, secs = 6) => { hush(); $('tip').textContent = text; $('tip').classList.add('on'); tipping = setTimeout(hush, secs * 1000); };
    const once = (key, text, secs) => { if (fresh && !told.has(key)) { told.add(key); tip(text, secs); return true; } return false; };
    const hud = () => {
        $('score').textContent = g.score; const b = Math.max(best, g.score);
        $('best').textContent = b; $('besting').hidden = !b;
        $('chaining').style.visibility = g.chain ? '' : 'hidden'; $('chain').textContent = `Chain ×${g.chain}`;
        [...$('pips').children].forEach((q, i) => q.classList.toggle('on', i < PATIENCE - g.quiet));
    };
    const setMode = m => {
        mode = stage.dataset.mode = document.documentElement.dataset.mode = m === 'mate' ? 'play' : m;
        if (m === 'mate') mode = m;
        $('title').hidden = m !== 'title'; $('over').hidden = m !== 'over'; $('hud').hidden = m === 'title';
        if (m !== 'play') hush();
        size();
    };

    const step = d => {
        if (move) { queue = d; return; }
        if (mode !== 'play' && mode !== 'title') return;
        const f = foresee(g, d), mine = mode === 'play';
        aim = -1;
        if (f.dead) {
            if (mine) { no = { f, age: 0 }; sound.note(-14, { len: .16, type: 'square', loud: .25 }); if (!once('no', 'Not that way: the marked square would hit you.', 4)) $('say').textContent = `Not ${NAMES[d]}, you’d be hit.`; }
            return run();
        }
        const known = new Set(g.units.map(u => u.id)), hunts = u => { const a = f.to[g.units.indexOf(u)]; return a === u.at ? -1 : [0, 1, 2, 3].find(q => beside(u.at, q) === a); };
        move = { d, me: g.me, go: f.me, age: 0, long: still.matches ? .001 : mine ? .15 : .26, rubble: g.rubble.slice(), coming: g.coming.slice(),
            units: g.units.map((u, i) => ({ id: u.id, kind: u.kind, from: u.at, to: f.to[i], gone: f.gone[i], dir: u.kind === HUNTER ? hunts(u) : (u.kind + d) % 4 })) };
        const had = g.chain;
        move.f = play(g, d); move.fresh = g.units.filter(u => !known.has(u.id)); move.lost = had > 1 && !g.chain;
        longest = Math.max(longest, g.chain);
        run();
    };
    // The move has finished: show what came of it.
    const settle = () => {
        const { f, units, fresh: news, lost } = move, mine = mode === 'play', spots = [...new Set(units.filter(u => u.gone).map(u => u.to))];
        move = null;
        news.forEach(u => landed.set(u.id, clock));
        for (const c of spots) { burst(c, 140, css(INK)); if (!still.matches) rings.push({ c, age: 0, life: .7 }); }
        if (spots.length) words.push({ c: spots[0], text: `+${f.points}`, age: 0, life: .9 });
        if (!mine) return;
        hud();
        if (spots.length) { for (let i = 0; i < f.crashed; i++) sound.note(sound.scale(Math.min(14, g.chain + 1 + i * 2)), { wait: i * .05, loud: .9 }); } else sound.note(-5, { len: .07, type: 'sine', loud: .4 });
        if (lost) sound.note(-9, { len: .3, type: 'sine', loud: .5 });
        if (g.over) { ended = clock; hush(); aim = -1; setMode('mate'); sound.note(7, { len: .9, type: 'sawtooth', loud: .3, slide: -26 }); return; }
        const safe = options(g).filter(o => !o.dead);
        $('say').textContent = `${spots.length ? `${f.crashed} crashed, plus ${f.points}. ` : ''}Open: ${safe.map(o => NAMES[o.d] + (o.crashed ? ' for a crash' : '')).join(', ')}.`;
        const kinds = new Set(g.units.map(u => u.kind));
        if (spots.length && once('rubble', 'Crash! It leaves rubble that blocks the way for 12 moves.')) return;
        if (g.chain > 1 && once('chain', 'Crash again within three moves to grow the chain. It multiplies your points.')) return;
        if (kinds.has(HUNTER) && once('hunt', 'A cross hunts you. Lead it into somebody else.')) return;
        if ((kinds.has(1) || kinds.has(3)) && once('turn', 'Side arrows turn: when you go up, they go sideways.')) return;
        if (g.turn === 1) once('kinds', 'Up arrows copy you. Down arrows do the opposite.', 9);
        else if (g.turn > 3 && safe.some(o => o.crashed)) once('green', 'A green mark means that move makes a crash.');
        if (best && g.score > best && !told.has('best')) { told.add('best'); tip('New best. Keep going.', 3); }
        if (queue >= 0) { const d = queue; queue = -1; step(d); }
    };
    const finish = () => {
        const s = g.score;
        $('final').textContent = s;
        $('cause').textContent = `Checkmate after ${g.turn} moves.`;
        const versus = s > old ? (old ? `New best, up from ${old}.` : 'That’s the one to beat.') : s === old && s ? 'You matched your best.' : `${old - s} short of your best.`;
        $('tally').textContent = `${longest > 1 ? `Longest chain ×${longest}. ` : ''}${versus}`;
        $('say').textContent = `${s} points. ${$('cause').textContent} ${$('tally').textContent}`;
        if (s > best) { best = s; store.set('lockstep-best', s); }
        if (g.turn > 20) fresh = false;
        setMode('over'); hud(); ended = performance.now();
    };
    const start = () => {
        sound.listen(); sound.echo(.24);
        g = newGame(); move = null; queue = aim = -1; no = null; bits = []; rings = []; words = []; landed = new Map(); told = new Set(); longest = 0; old = best;
        setMode('play'); hud(); stage.focus({ preventScroll: true });
        once('go', touch ? 'Swipe to move. Hold the swipe to see where everyone would go.' : 'Use the arrow keys, or point to look ahead and click to go.', 60);
        run();
    };

    const tick = now => {
        frame = 0;
        const dt = Math.min(.05, (now - last) / 1000 || 0);
        last = now; clock += dt;
        for (const list of [bits, rings, words]) for (let i = list.length; i--;) {
            const o = list[i]; o.age += dt;
            if (o.vx !== undefined) { o.x += o.vx * dt; o.y += o.vy * dt; o.vx *= .9; o.vy *= .9; }
            if (o.age >= o.life) list.splice(i, 1);
        }
        if (no && (no.age += dt) > .3) no = null;
        if (move && (move.age += dt) >= move.long) settle();
        if (mode === 'title' && !move && clock > next) {
            if (g.over || g.turn > 90) g = newGame();
            next = clock + .75; step(think(g, 2));
        }
        if (mode === 'mate') {
            if (clock - ended > .75 && !told.has('bang')) { told.add('bang'); burst(g.me, 320, css(INK)); if (!still.matches) rings.push({ c: g.me, age: 0, life: .9 }); }
            if (clock - ended > (still.matches ? .5 : 1.5)) finish();
        }
        draw();
        const busy = move || no || bits.length || rings.length || words.length || mode === 'mate' || (mode === 'title' && !still.matches && clock < 60) || [...landed.values()].some(t => clock - t < .25);
        if (busy) frame = requestAnimationFrame(tick);
    };
    const run = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } };

    // Point, press or swipe: the direction is from you to there, or along the swipe.
    const toward = (dx, dy, least) => Math.max(Math.abs(dx), Math.abs(dy)) < least ? -1 : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0;
    const from = e => { const b = canvas.getBoundingClientRect(), half = cell / 2; return [(e.clientX - b.left) * unit - X(g.me) - half, (e.clientY - b.top) * unit - Y(g.me) - half]; };
    const look = d => { if (d !== aim) { aim = d; run(); } };
    stage.addEventListener('pointerdown', e => {
        if (e.target.closest('button, a') || e.button) return;
        if (mode === 'over') { if (performance.now() - ended > 350) start(); return; }
        if (mode !== 'play') return;
        e.preventDefault();
        grab = { id: e.pointerId, x: e.clientX, y: e.clientY, swipe: e.pointerType !== 'mouse', far: false };
        try { stage.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer */ }
    });
    stage.addEventListener('pointermove', e => {
        if (mode !== 'play' || move) return;
        if (grab && grab.swipe) { if (e.pointerId === grab.id) { const d = toward(e.clientX - grab.x, e.clientY - grab.y, 18); if (d >= 0) grab.far = true; look(d); } } else if (e.pointerType === 'mouse') look(e.target.closest('button, a') ? -1 : toward(...from(e), cell / 2));
    });
    stage.addEventListener('pointerup', e => {
        if (!grab || e.pointerId !== grab.id) return;
        const held = grab; grab = null;
        if (mode !== 'play') return;
        const slid = toward(e.clientX - held.x, e.clientY - held.y, 18);
        // A swipe that comes back to where it began is a change of mind; a plain tap means "go that way".
        const d = held.swipe && (slid >= 0 || held.far) ? slid : toward(...from(e), cell / 2);
        look(-1);
        if (d >= 0) step(d);
    });
    const drop = () => { grab = null; if (aim >= 0 && mode === 'play') look(-1); };
    stage.addEventListener('pointercancel', drop);
    stage.addEventListener('pointerleave', drop);
    const KEYS = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 };
    addEventListener('keydown', e => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (mode === 'play' && e.code in KEYS) { e.preventDefault(); if (!e.repeat) step(KEYS[e.code]); }
        else if (mode === 'over' && (e.code === 'Space' || e.code === 'Enter') && !e.repeat && !e.target.closest('a, button') && performance.now() - ended > 350) { e.preventDefault(); start(); }
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) sound.rest(); else sound.listen(); });

    $('play').onclick = start; $('again').onclick = start; $('play').hidden = false;
    sound.button(() => { if (mode === 'play') stage.focus({ preventScroll: true }); });

    g = newGame();
    for (let i = 0; i < 24 && !g.over; i++) play(g, think(g, 2));
    if (g.over) g = newGame();
    setMode('title');
    new ResizeObserver(() => { bits = []; size(); draw(); }).observe(stage);
    document.fonts.ready.then(() => { if (!frame) draw(); });
    draw(); if (!still.matches) run();
}
