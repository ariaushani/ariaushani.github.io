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
    const INK = '#F2F5F7', SIGNAL = '#C8FF3E', BODY = '#252E38', DUST = '#5A6673', CELL = 11;   // a cell is 11 pixels wide, a square 9
    const ARROW = ['.#######.', '####o####', '###ooo###', '##ooooo##', '#ooooooo#', '###ooo###', '###ooo###', '###ooo###', '.#######.'];
    const CROSS = ['.#######.', '#oo###oo#', '#ooo#ooo#', '##ooooo##', '###ooo###', '##ooooo##', '#ooo#ooo#', '#oo###oo#', '.#######.'];
    const quarter = rows => rows.map((_, y) => rows.map((_, x) => rows[8 - x][y]).join(''));
    const SHAPES = [ARROW, quarter(ARROW), quarter(quarter(ARROW)), quarter(quarter(quarter(ARROW))), CROSS];
    const NAMES = ['up', 'right', 'down', 'left'], touch = matchMedia('(pointer: coarse)').matches;

    let mode = 'title', g, best = +store.get('lockstep-best') || 0, fresh = !best, old = best;
    let unit = 1, p = 4, hide = false, left = 0, top = 0, gap = 16, speck = 1, tile, sprites = [];
    let move = null, queue = -1, aim = -1, no = null, last = 0, frame = 0, clock = 0, next = 0, ended = 0, tipping = 0, longest = 0;
    let bits = [], rings = [], words = [], landed = new Map(), told = new Set(), grab = null;

    // Everything is drawn on one grid of small squares, like the name on the front page.
    const paint = (rows, on, body, p) => {
        const c = document.createElement('canvas'); c.width = c.height = 9 * p;
        const x = c.getContext('2d'), s = p - Math.max(1, Math.round(p * .16));
        rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') { x.fillStyle = ch === 'o' ? on : body; x.fillRect(i * p, j * p, s, s); } }));
        return c;
    };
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
        p = Math.floor(Math.min(b.height - roof - floor, room, 700) * unit / (SIZE * CELL));
        hide = p < 1.4 * unit; p = Math.max(1, p);
        const board = p * SIZE * CELL, across = show ? (W - board) / 2 : wide ? W - edge * unit - board : edge * unit;
        left = Math.round(across); top = Math.round((roof + (b.height - roof - floor) / 2) * unit - board / 2);
        stage.style.setProperty('--below', `${Math.ceil((top + board) / unit) + 12}px`);
        gap = Math.round(16 * unit); speck = Math.max(1, Math.round(unit));
        const t = document.createElement('canvas'); t.width = t.height = gap;
        const c = t.getContext('2d'); c.fillStyle = INK; c.globalAlpha = .2; c.fillRect((gap - speck) >> 1, (gap - speck) >> 1, speck, speck);
        tile = ctx.createPattern(t, 'repeat');
        sprites = SHAPES.map(s => paint(s, INK, BODY, p));
        sprites.me = paint(SHAPES[0].map((_, i) => i % 8 ? '.ooooooo.' : '.........'), INK, INK, p);
        sprites.hot = SHAPES.map(s => paint(s, '#07090C', SIGNAL, p));
        sprites.small = SHAPES.map(s => paint(s, INK, BODY, Math.max(1, Math.round(p * .6))));
    };
    const X = c => left + (c % SIZE) * CELL * p, Y = c => top + Math.floor(c / SIZE) * CELL * p;
    const put = (img, x, y, a = 1) => { ctx.globalAlpha = a; const o = (CELL * p - img.width) / 2; ctx.drawImage(img, Math.round(x + o), Math.round(y + o)); };
    // Four corners around a cell.
    const corners = (c, tint, a, long = 2) => {
        ctx.fillStyle = tint; ctx.globalAlpha = a;
        const x = X(c), y = Y(c), s = p - Math.max(1, Math.round(p * .16)), e = CELL - 1;
        for (let i = 0; i <= long; i++) for (const [u, v] of [[i, 0], [0, i], [e - i, 0], [e, i], [i, e], [0, e - i], [e - i, e], [e, e - i]]) ctx.fillRect(x + u * p, y + v * p, s, s);
    };
    // A bar on the side of your cell: that way is blocked, so you'd stay put while the rest move.
    const bar = (c, d, tint, a) => {
        ctx.fillStyle = tint; ctx.globalAlpha = a;
        const s = p - Math.max(1, Math.round(p * .16)), e = CELL - 1;
        for (let i = 3; i <= 7; i++) { const [u, v] = [[i, 0], [e, i], [i, e], [0, i]][d]; ctx.fillRect(X(c) + u * p, Y(c) + v * p, s, s); }
    };
    const dust = (c, life) => {
        ctx.fillStyle = DUST; const s = p - Math.max(1, Math.round(p * .16)), full = life / RUBBLE;
        for (let i = 0; i < 81; i++) {
            let h = Math.imul(i * 97 + c * 1013 + 1, 2654435761); h = Math.imul(h ^ (h >>> 15), 2246822519); h = (h ^ (h >>> 13)) >>> 0;
            if ((h >>> 8) % 1000 / 1000 > .14 + .8 * full) continue;
            ctx.globalAlpha = .4 + .06 * (h % 11);
            ctx.fillRect(X(c) + (1 + i % 9) * p, Y(c) + (1 + Math.floor(i / 9)) * p, s, s);
        }
    };

    const draw = () => {
        const W = canvas.width, H = canvas.height, B = p * SIZE * CELL;
        ctx.globalAlpha = 1; ctx.clearRect(0, 0, W, H); ctx.fillStyle = tile; ctx.fillRect(0, 0, W, H);
        if (hide) return;
        ctx.fillStyle = '#07090C'; ctx.globalAlpha = .55; ctx.fillRect(left, top, B, B);
        ctx.fillStyle = INK;
        for (const r of rings) {
            const at = r.age * 420 * unit, wideness = 46 * unit, fade = 1 - r.age / r.life, x0 = X(r.c) + CELL * p / 2, y0 = Y(r.c) + CELL * p / 2;
            for (let j = Math.max(0, Math.floor((y0 - at - wideness) / gap)); j <= Math.min(H / gap, (y0 + at + wideness) / gap); j++) for (let i = Math.max(0, Math.floor((x0 - at - wideness) / gap)); i <= Math.min(W / gap, (x0 + at + wideness) / gap); i++) {
                const a = .9 * fade * (1 - Math.abs(Math.hypot((i + .5) * gap - x0, (j + .5) * gap - y0) - at) / wideness);
                if (a > .04) { ctx.globalAlpha = a; ctx.fillRect(i * gap + ((gap - speck) >> 1), j * gap + ((gap - speck) >> 1), speck, speck); }
            }
        }
        // The board: a frame, because its edges are walls, and a mark where cells meet.
        ctx.globalAlpha = 1; ctx.strokeStyle = '#3A444F'; ctx.lineWidth = Math.max(1, Math.round(1.5 * unit)); ctx.strokeRect(left - p * .8, top - p * .8, B + p * 1.4, B + p * 1.4);
        ctx.fillStyle = '#4A5561';
        for (let j = 1; j < SIZE; j++) for (let i = 1; i < SIZE; i++) ctx.fillRect(Math.round(left + i * CELL * p - p * .3 - speck), Math.round(top + j * CELL * p - p * .3 - speck), 2 * speck, 2 * speck);

        const t = move ? Math.min(1, move.age / move.long) : 1, e = 1 - (1 - t) ** 3, nudge = Math.sin(Math.PI * t) * .16;
        const rubble = move ? move.rubble : g.rubble;
        rubble.forEach((life, c) => { if (life) dust(c, life); });
        for (const u of move ? move.coming : g.coming) { corners(u.at, INK, .28, 1); put(sprites.small[u.kind], X(u.at), Y(u.at), .4); }

        const looks = !move && mode === 'play' ? options(g) : null, plan = looks && aim >= 0 ? looks[aim] : null;
        if (looks) for (const o of looks) {
            if (o.dead) continue;
            const tint = o.crashed ? SIGNAL : INK, a = plan ? (o === plan ? 1 : .15) : o.crashed ? 1 : .5;
            if (o.bump) bar(g.me, o.d, tint, a); else corners(o.me, tint, a);
        }
        if (move) {
            for (const u of move.units) {
                const d = u.dir, stay = u.from === u.to, x = X(u.from) + (stay && d >= 0 ? DX[d] * nudge * CELL * p : (X(u.to) - X(u.from)) * e), y = Y(u.from) + (stay && d >= 0 ? DY[d] * nudge * CELL * p : (Y(u.to) - Y(u.from)) * e);
                put(sprites[u.kind], x, y);
            }
            const stay = move.me === move.go, d = move.d;
            put(sprites.me, X(move.me) + (stay ? DX[d] * nudge * CELL * p : (X(move.go) - X(move.me)) * e), Y(move.me) + (stay ? DY[d] * nudge * CELL * p : (Y(move.go) - Y(move.me)) * e));
        } else {
            g.units.forEach((u, i) => {
                const pop = landed.has(u.id) ? Math.min(1, (clock - landed.get(u.id)) / .2) : 1, bad = (no && no.f.hit === i) || (plan && plan.hit === i);
                put(plan && plan.gone[i] ? sprites.hot[u.kind] : sprites[u.kind], X(u.at), Y(u.at), .4 + .6 * pop);
                if (bad) corners(u.at, INK, no ? .5 + .5 * Math.sin(clock * 40) : 1, 9);
                // Where everyone would go.
                if (plan && plan.to[i] !== u.at) {
                    ctx.fillStyle = plan.gone[i] ? SIGNAL : INK; ctx.globalAlpha = .9;
                    const mx = X(u.at) + 5 * p, my = Y(u.at) + 5 * p, dx = X(plan.to[i]) - X(u.at), dy = Y(plan.to[i]) - Y(u.at), s = p - Math.max(1, Math.round(p * .16));
                    for (let q = 5; q <= 9; q++) ctx.fillRect(Math.round(mx + dx / CELL * q), Math.round(my + dy / CELL * q), s, s);
                    if (!plan.gone[i]) corners(plan.to[i], INK, .4, 1);
                }
            });
            if (!(mode === 'over' || (mode === 'mate' && clock - ended > .75))) {
                const shake = no ? Math.sin(no.age * 46) * p * 1.2 * (1 - no.age / .3) : 0;
                if (plan && !plan.dead && !plan.bump) put(sprites.me, X(plan.me), Y(plan.me), .28);
                put(sprites.me, X(g.me) + (no ? DX[no.f.d] * shake : 0), Y(g.me) + (no ? DY[no.f.d] * shake : 0));
            }
        }
        for (const b of bits) { ctx.fillStyle = b.tint; ctx.globalAlpha = 1 - b.age / b.life; const s = Math.max(1, Math.round(b.size * p)); ctx.fillRect(Math.round(b.x), Math.round(b.y), s, s); }
        ctx.textAlign = 'center'; ctx.font = `600 ${Math.round(Math.max(17 * unit, p * 3.4))}px Geist, sans-serif`;
        for (const w of words) { ctx.globalAlpha = Math.min(1, 2 - 2 * w.age / w.life); ctx.fillStyle = INK; ctx.fillText(w.text, X(w.c) + CELL * p / 2, Y(w.c) + CELL * p * .62 - 26 * unit * w.age); }
        ctx.globalAlpha = 1;
    };

    const burst = (c, n, tint) => {
        if (still.matches) return;
        for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = (2 + Math.random() * 9) * CELL * p * .35; bits.push({ x: X(c) + (1 + Math.random() * 9) * p, y: Y(c) + (1 + Math.random() * 9) * p, vx: Math.cos(a) * v, vy: Math.sin(a) * v, tint, size: .5 + Math.random() * .5, age: 0, life: .3 + Math.random() * .4 }); }
    };
    const hush = () => { clearTimeout(tipping); $('tip').classList.remove('on'); };
    const tip = (text, secs = 6) => { hush(); $('tip').textContent = text; $('tip').classList.add('on'); tipping = setTimeout(hush, secs * 1000); };
    const once = (key, text, secs) => { if (fresh && !told.has(key)) { told.add(key); tip(text, secs); return true; } return false; };
    const hud = () => {
        $('score').textContent = g.score; const b = Math.max(best, g.score);
        $('best').textContent = b; $('besting').hidden = !b;
        $('chaining').style.visibility = g.chain ? 'visible' : 'hidden'; $('chain').textContent = `Chain ×${g.chain}`;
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
        for (const c of spots) { burst(c, 16, INK); if (!still.matches) rings.push({ c, age: 0, life: .7 }); }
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
            if (clock - ended > .75 && !told.has('bang')) { told.add('bang'); burst(g.me, 50, INK); if (!still.matches) rings.push({ c: g.me, age: 0, life: .9 }); }
            if (clock - ended > (still.matches ? .5 : 1.5)) finish();
        }
        draw();
        const busy = move || no || bits.length || rings.length || words.length || mode === 'mate' || (mode === 'title' && !still.matches && clock < 60) || [...landed.values()].some(t => clock - t < .25);
        if (busy) frame = requestAnimationFrame(tick);
    };
    const run = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } };

    // Point, press or swipe: the direction is from you to there, or along the swipe.
    const toward = (dx, dy, least) => Math.max(Math.abs(dx), Math.abs(dy)) < least ? -1 : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0;
    const from = e => { const b = canvas.getBoundingClientRect(), half = CELL * p / 2; return [(e.clientX - b.left) * unit - X(g.me) - half, (e.clientY - b.top) * unit - Y(g.me) - half]; };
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
        if (grab && grab.swipe) { if (e.pointerId === grab.id) { const d = toward(e.clientX - grab.x, e.clientY - grab.y, 18); if (d >= 0) grab.far = true; look(d); } } else if (e.pointerType === 'mouse') look(e.target.closest('button, a') ? -1 : toward(...from(e), CELL * p / 2));
    });
    stage.addEventListener('pointerup', e => {
        if (!grab || e.pointerId !== grab.id) return;
        const held = grab; grab = null;
        if (mode !== 'play') return;
        const slid = toward(e.clientX - held.x, e.clientY - held.y, 18);
        // A swipe that comes back to where it began is a change of mind; a plain tap means "go that way".
        const d = held.swipe && (slid >= 0 || held.far) ? slid : toward(...from(e), CELL * p / 2);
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
