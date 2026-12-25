// Livewire. A spark leaves the core and every piece it touches makes power. The core needs more each round.
// The rules come first and know nothing about the screen; the drawing starts at the lone brace further down.
const SIZE = 7, CORE = 24, USES = 3, LIVES = 3;
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];

// How often each piece is dealt.
const DEALT = { plain: 2, boost: 1.6, slash: 1.7, back: 1.7, split: 1.5, bounce: 1.5, memory: 2, crowd: 2, runner: 2, swarm: 1.8, streak: 1.8, herd: 1.8 };
const KINDS = Object.keys(DEALT), FIRST = ['plain', 'slash', 'back', 'split', 'memory', 'crowd', 'runner'];
const TURNS = ['slash', 'back', 'split', 'bounce'];
const LAWS = ['wrap', 'down', 'sides', 'wear', 'home', 'glass', 'trail', 'recall', 'hand', 'last', 'zoo', 'space'];
const target = round => Math.round(1 + .036 * round ** 3.4);

const beside = (c, d) => { const x = c % SIZE + DX[d], y = Math.floor(c / SIZE) + DY[d]; return x < 0 || y < 0 || x >= SIZE || y >= SIZE ? -1 : y * SIZE + x; };
const across = (c, d) => (Math.floor(c / SIZE) + DY[d] + SIZE) % SIZE * SIZE + (c % SIZE + DX[d] + SIZE) % SIZE;
const NEAR = Array.from({ length: SIZE * SIZE }, (_, c) => Array.from({ length: SIZE * SIZE }, (_, o) => o).filter(o => o !== c && Math.abs(o % SIZE - c % SIZE) < 2 && Math.abs(Math.floor(o / SIZE) - Math.floor(c / SIZE)) < 2));

// Fire the machine once. Nothing outside is changed; `log`, if given, records every step for the drawing.
function fire(cells, laws, log) {
    const left = cells.map(p => p ? USES + laws.has('wear') : 0), lit = cells.map(() => false), gains = {};
    const herd = cells.filter(p => p && p.kind === 'herd').length;
    let total = 0, tick = 0, touched = 0;
    const make = (kind, n) => { if (n) { gains[kind] = (gains[kind] || 0) + n; total += n; } };
    let sparks = [0, ...(laws.has('down') ? [2] : []), ...(laws.has('sides') ? [1, 3] : [])]
        .map(d => ({ at: CORE, d, run: 0, seen: 0, boost: 1, kinds: new Set(), wraps: +laws.has('wrap') }));
    while (sparks.length) {
        const next = [], flying = sparks.length;
        tick++;
        for (const s of sparks) {
            const from = s.at, d = s.d;
            let to = beside(from, d), wrapped = false, n = 0;
            if (to < 0 && s.wraps) { s.wraps--; wrapped = true; to = across(from, d); }
            if (to < 0) {
                const trail = laws.has('trail') ? s.seen : 0, zoo = laws.has('zoo') ? 3 * s.kinds.size : 0;
                make('trail', trail); make('zoo', zoo);
                if (log) log.push({ tick, from, to, d, n: trail + zoo });
                continue;
            }
            const p = left[to] ? cells[to] : null;
            s.at = to;
            if (to === CORE) { if (laws.has('home')) make('home', n = 8); s.run = 0; }
            else if (!p) s.run++;
            else {
                const k = p.kind;
                left[to]--; lit[to] = true; touched++; s.seen++; s.kinds.add(k);
                if (k === 'plain') n = 5;
                else if (k === 'memory') n = (p.age + 1) * (laws.has('recall') ? 2 : 1);
                else if (k === 'crowd') n = NEAR[to].filter(c => cells[c]).length;
                else if (k === 'runner') n = s.run * (laws.has('space') ? 4 : 2);
                else if (k === 'swarm') n = flying * 2;
                else if (k === 'streak') n = s.seen;
                else if (k === 'herd') n = herd;
                else if (k === 'bounce') s.d = (d + 2) % 4;
                else if (k === 'slash' || k === 'back') { s.d = (k === 'slash' ? [1, 0, 3, 2] : [3, 2, 1, 0])[d]; if (laws.has('glass')) n = 4; }
                if (n) { n *= s.boost * (laws.has('last') && !left[to] ? 2 : 1); s.boost = 1; make(k, n); }
                if (k === 'boost') s.boost++;
                s.run = 0;
                if (k === 'split') { next.push({ ...s, kinds: new Set(s.kinds), d: (d + 3) % 4 }); s.d = (d + 1) % 4; }
            }
            if (log) log.push({ tick, from, to, d, wrapped, n, hit: !!p, worn: !!p && !left[to] });
            next.push(s);
        }
        sparks = next;
    }
    return { total, lit, gains, ticks: tick, touched };
}

// Every hand holds something that sends the spark elsewhere and something that makes power; the rest is chance.
function deal(g) {
    const open = g.round < 3 ? FIRST.slice() : KINDS.slice(), hand = [];
    const draw = from => {
        let i = 0, r = g.rnd() * from.reduce((sum, k) => sum + DEALT[k], 0);
        while (i < from.length - 1 && (r -= DEALT[from[i]]) > 0) i++;
        const kind = from[i];
        open.splice(open.indexOf(kind), 1);
        hand.splice(Math.floor(g.rnd() * (hand.length + 1)), 0, kind);
    };
    draw(open.filter(k => TURNS.includes(k)));
    draw(open.filter(k => !TURNS.includes(k) && k !== 'boost'));
    while (hand.length < (g.laws.has('hand') ? 5 : 3)) draw(open);
    return hand;
}
// Every game starts with the bones of an old machine: four mirrors that bend the spark's way across the board.
function bones(rnd) {
    for (;;) {
        const cells = Array(SIZE * SIZE).fill(null), crossed = new Set([CORE]);
        let at = CORE, d = 0, n = 0;
        while (n < 4) {
            const way = [];
            for (let c = beside(at, d); c >= 0 && c !== CORE && !cells[c]; c = beside(c, d)) way.push(c);
            const spots = way.filter(c => !crossed.has(c));
            if (!spots.length) break;
            const next = spots[Math.floor(rnd() * spots.length)], kind = rnd() < .5 ? 'slash' : 'back';
            for (const c of way) { crossed.add(c); if (c === next) break; }
            cells[next] = { kind, age: 0 };
            d = (kind === 'slash' ? [1, 0, 3, 2] : [3, 2, 1, 0])[d]; at = next; n++;
        }
        const log = [];
        if (n === 4) fire(cells, new Set(), log);
        if (new Set(log.map(e => e.to)).size >= 14) return cells;
    }
}
function newGame(rnd = Math.random) {
    const g = { rnd, round: 1, lives: LIVES, cells: bones(rnd), laws: new Set(), choice: null, gains: {}, over: false };
    g.hand = deal(g);
    return g;
}
const withPiece = (g, kind, at) => g.cells.map((p, c) => c === at ? { kind, age: 0 } : p);

// Build a piece and fire. Every fifth round a rule of the world is up for change before the next piece.
function build(g, kind, at, log) {
    g.cells = withPiece(g, kind, at);
    const f = fire(g.cells, g.laws, log);
    f.target = target(g.round); f.short = f.total < f.target;
    g.cells = g.cells.map((p, c) => p && f.lit[c] ? { ...p, age: p.age + 1 } : p);
    for (const k in f.gains) g.gains[k] = (g.gains[k] || 0) + f.gains[k];
    if (f.short && !--g.lives) { g.over = true; return f; }
    g.round++;
    g.hand = deal(g);
    if (g.round % 5 === 0 && g.laws.size < 6) {
        const open = LAWS.filter(l => !g.laws.has(l));
        g.choice = [0, 1, 2].map(() => open.splice(Math.floor(g.rnd() * open.length), 1)[0]);
    }
    return f;
}
function adopt(g, law) { g.laws.add(law); g.choice = null; if (law === 'hand') g.hand = deal(g); }

// Builds what pays now and what makes the spark travel. It plays behind the title.
function tinker(g) {
    const log = [];
    fire(g.cells, g.laws, log);
    const spots = [...new Set(log.map(e => e.to))].filter(c => c >= 0 && c !== CORE);
    let best = -1, pick;
    for (const kind of g.hand) for (const at of spots) {
        const steps = [], f = fire(withPiece(g, kind, at), g.laws, steps);
        const v = f.total + f.touched * 1.5 + new Set(steps.map(e => e.to)).size * 4 + 3 * g.rnd() - (g.cells[at] ? 6 : 0);
        if (v > best) { best = v; pick = [kind, at]; }
    }
    return pick;
}

{
    const PIECES = {
        plain: ['Cell', 'Makes 5.'],
        boost: ['Boost', 'The next piece makes double. Two in a row, triple.'],
        slash: ['Mirror', 'Turns the spark.'],
        back: ['Mirror', 'Turns the spark.'],
        split: ['Split', 'One spark in, two out: left and right.'],
        bounce: ['Bounce', 'Sends the spark back.'],
        memory: ['Memory', 'Makes 1, and 1 more after every round it’s lit.'],
        crowd: ['Crowd', 'Makes 1 for every piece around it.'],
        runner: ['Runner', 'Makes 2 for every cell the spark just crossed.'],
        swarm: ['Swarm', 'Makes 2 for every spark in flight.'],
        streak: ['Streak', 'Makes 1 for every piece this spark has touched.'],
        herd: ['Herd', 'Makes 1 for every Herd on the board.']
    };
    const RULES = {
        wrap: ['Round world', 'A spark that leaves comes back once on the other side.'],
        down: ['Two-way core', 'The core fires down as well.'],
        sides: ['Side sparks', 'The core fires left and right as well.'],
        wear: ['Hard-wearing', 'Every piece works one more time a round.'],
        home: ['Homing', 'Passing through the core makes 8.'],
        glass: ['Bright mirrors', 'Mirrors make 4.'],
        trail: ['Long goodbye', 'A spark that leaves makes 1 for every piece it touched.'],
        recall: ['Good memory', 'Memories make double.'],
        hand: ['Big hand', 'Choose from five pieces instead of three.'],
        last: ['Last gasp', 'A piece’s last use each round makes double.'],
        zoo: ['Variety', 'A spark that leaves makes 3 for every kind it touched.'],
        space: ['Open road', 'Runners make double.']
    };
    // What you turned out to be, by where most of your power came from.
    const STYLES = {
        plain: ['The Purist', 'plain cells'], memory: ['The Archivist', 'memories'], crowd: ['The City Builder', 'crowds'], runner: ['The Long Hauler', 'runners'],
        swarm: ['The Beekeeper', 'swarms'], streak: ['The Pathfinder', 'streaks'], herd: ['The Shepherd', 'herds'], slash: ['The Mirror Maker', 'mirrors'], back: ['The Mirror Maker', 'mirrors'],
        home: ['The Homebody', 'passing the core'], trail: ['The Wanderer', 'long goodbyes'], zoo: ['The Curator', 'variety']
    };
    const stage = $('stage'), canvas = $('field'), ctx = canvas.getContext('2d');
    const { INK, SIGNAL, css, path } = pixels, DARK = '#07090C';
    const touch = matchMedia('(pointer: coarse)').matches;

    // The sign on each piece, drawn between -1 and 1. Memories show their number instead.
    const SIGNS = {
        plain: x => { path(x, [-.62, 0], [.62, 0]); x.stroke(); path(x, [0, -.62], [0, .62]); x.stroke(); },
        boost: x => { for (const y of [-.12, .5]) { path(x, [-.62, y], [0, y - .5], [.62, y]); x.stroke(); } },
        slash: x => { x.lineWidth = .24; path(x, [-.7, .7], [.7, -.7]); x.stroke(); },
        back: x => { x.lineWidth = .24; path(x, [-.7, -.7], [.7, .7]); x.stroke(); },
        split: x => { path(x, [-.76, 0], [.76, 0]); x.stroke(); for (const k of [-1, 1]) { path(x, [k * .4, -.36], [k * .78, 0], [k * .4, .36]); x.stroke(); } },
        bounce: x => { x.beginPath(); x.arc(0, 0, .62, 0, 7); x.stroke(); x.beginPath(); x.arc(0, 0, .2, 0, 7); x.fill(); },
        crowd: x => { for (const a of [-.58, 0, .58]) for (const b of [-.58, 0, .58]) { x.beginPath(); x.arc(a, b, a || b ? .14 : .22, 0, 7); x.fill(); } },
        runner: x => { path(x, [-.1, -.55], [.45, 0], [-.1, .55]); x.stroke(); path(x, [.3, -.55], [.82, 0], [.3, .55]); x.stroke(); for (const [y, a] of [[-.3, -.6], [0, -.85], [.3, -.6]]) { path(x, [a, y], [-.3, y]); x.lineWidth = .12; x.stroke(); } },
        swarm: x => { x.beginPath(); x.arc(0, 0, .16, 0, 7); x.fill(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? .62 : .76; x.beginPath(); x.arc(Math.cos(a) * r, Math.sin(a) * r, .1, 0, 7); x.fill(); x.lineWidth = .08; path(x, [Math.cos(a) * .3, Math.sin(a) * .3], [Math.cos(a) * (r - .2), Math.sin(a) * (r - .2)]); x.stroke(); } },
        streak: x => { [.25, .6, .95, 1.35].forEach((h, i) => { x.fillRect(-.74 + i * .4, .68 - h, .26, h); }); },
        herd: x => { for (const a of [-.4, .4]) for (const b of [-.4, .4]) { x.save(); x.translate(a, b); pixels.box(x, .29, .1); x.fill(); x.restore(); } }
    };
    const number = v => x => { x.scale(1.2, 1.2); const t = String(v); x.font = `800 ${t.length > 1 ? 1.15 : 1.45}px "Saira Expanded", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 0, .06, 1.75); };

    let mode = 'title', g, best = +store.get('livewire-best') || 0, old = best, fresh = !best;
    let unit = 1, n = 33, q = 3, s = 2, cell = 99, left = 0, top = 0, hide = false, field, mesh, bright, cache = new Map();   // n pixels of size q make a cell
    let sel = 0, aim = -1, law = -1, plan = null, show = null, last = 0, frame = 0, clock = 0, next = 0, ended = 0, tipping = 0, dark = 0, shake = 0;
    let rings = [], bits = [], words = [], flash = new Map(), told = new Set(), grab = null;

    const kept = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };
    const worth = piece => piece.kind === 'memory' ? Math.min(99, (piece.age + 1) * (g.laws.has('recall') ? 2 : 1)) : 0;
    const sprite = (piece, look = 'cool') => { const v = worth(piece); return kept(piece.kind + v + look, () => pixels.tile(n, q, v ? number(v) : SIGNS[piece.kind], look)); };
    const size = () => {
        const b = stage.getBoundingClientRect();
        if (!b.width || !b.height) return;
        unit = Math.min(devicePixelRatio || 1, 3);
        const W = canvas.width = Math.round(b.width * unit), H = canvas.height = Math.round(b.height * unit);
        const low = b.height <= 460, wide = b.width > 900 || low, edge = Math.max(20, b.width * .05), playing = mode !== 'title' && mode !== 'over';
        let roof = 76, floor = low ? 8 : 84, room = b.width - 2 * edge, start = edge;
        if (playing && wide) { start += low ? 118 : 196; room -= low ? 330 : 500; }
        if (playing && !wide) { roof = 174; floor = b.width < 360 ? 206 : 192; }
        if (!playing && wide) { room = b.width * .5 - edge; if (low) floor = 56; }
        if (!playing && !wide) floor = b.height - document.querySelector('.card:not([hidden])').firstElementChild.getBoundingClientRect().top + b.top + 24;
        const most = Math.min(b.height - roof - floor, room, 700) * unit / SIZE;
        [n, q] = pixels.fit(most, unit); s = pixels.inner(q); cell = n * q; hide = most < 14 * unit;
        const wideness = cell * SIZE;
        left = Math.round(playing ? start * unit + (room * unit - wideness) / 2 : wide ? W - edge * unit - wideness : edge * unit);
        top = Math.round(playing && !wide ? roof * unit : (roof + (b.height - roof - floor) / 2) * unit - wideness / 2);
        for (const [k, v] of [['--bx', left], ['--by', top], ['--bs', wideness]]) stage.style.setProperty(k, `${Math.round(v / unit)}px`);
        cache = new Map();
        field = pixels.dots(ctx, Math.round(16 * unit), Math.max(1, Math.round(unit)), .2); mesh = pixels.mesh(ctx, q, .05); bright = pixels.mesh(ctx, q, 1);
    };
    const X = c => left + (c % SIZE) * cell, Y = c => top + Math.floor(c / SIZE) * cell;
    const put = (img, c, a = 1) => { if (a > 0) { ctx.globalAlpha = a; ctx.drawImage(img, Math.round(X(c) + (cell - img.width) / 2), Math.round(Y(c) + (cell - img.height) / 2)); } };
    const glow = (img, x, y, a = 1) => { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a; ctx.drawImage(img, x - img.width / 2, y - img.height / 2); ctx.globalCompositeOperation = 'source-over'; };
    const snap = (v, from) => from + Math.round((v - from) / q) * q;

    // Wire from the middle of a cell toward the next, for `long` pixels, starting `skip` pixels in.
    const wire = (kind, c, d, long, skip = 0) => {
        const flat = kept('wire' + kind, () => kind === 'live' ? pixels.wire(n, q, SIGNAL) : pixels.wire(n, q, INK, 2)), img = d % 2 ? flat : kept('tall' + kind, () => pixels.upright(flat));
        const mid = (n >> 1) * q, x = X(c) + mid, y = Y(c) + mid, a = skip * q, l = Math.round(long - skip) * q, thick = Math.min(img.width, img.height), off = (thick - q) / 2;
        if (l <= 0) return;
        if (d % 2) ctx.drawImage(img, a, 0, l, thick, d === 1 ? x + a : x + q - a - l, y - off, l, thick);
        else ctx.drawImage(img, 0, a, thick, l, x - off, d === 2 ? y + a : y + q - a - l, thick, l);
    };
    const half = () => (n >> 1) + 1;
    const step = (kind, e, part = 1) => {
        const now = part * n;
        wire(kind, e.from, e.d, Math.min(now, e.to < 0 || e.wrapped ? half() : n));
        // Coming in on the other side, it runs from the edge to the middle.
        if (e.wrapped && now > half()) { const back = (e.d + 2) % 4, gone = half() - (now - half()); wire(kind, e.to, back, half(), Math.max(0, gone)); }
    };
    const core = (a, beat) => {
        put(kept('ring', () => {
            const m = pixels.mask(n, x => { x.lineWidth = .13; pixels.box(x, .7, .26); x.stroke(); }), g = pixels.soften(m, n, n * .05);
            return pixels.panel(n, n, q, (i, j, k) => [pixels.mix(INK, [140, 154, 168], .6 * j / n), Math.max(m[k], g[k] * .4)]);
        }), CORE, a);
        const heart = kept('heart', () => { const m = pixels.mask(n, x => { x.rotate(Math.PI / 4); pixels.box(x, .27, .08); x.fill(); }), g = pixels.soften(m, n, n * .07); return pixels.panel(n, n, q, (i, j, k) => [pixels.mix(SIGNAL, [255, 255, 255], .45 * m[k]), Math.max(m[k], g[k] * .8)]); });
        put(heart, CORE, a * beat); glow(kept('heartglow', () => pixels.bloom(heart, 2.2)), X(CORE) + cell / 2, Y(CORE) + cell / 2, a * beat * .8);
        // A notch on each side it fires from.
        for (const d of [0, ...(g.laws.has('down') ? [2] : []), ...(g.laws.has('sides') ? [1, 3] : [])])
            put(kept('notch' + d, () => { const m = pixels.mask(n, x => { x.rotate(d * Math.PI / 2); path(x, [-.16, -.8], [0, -.96], [.16, -.8]); x.closePath(); x.lineWidth = .05; x.fill(); x.stroke(); }); return pixels.panel(n, n, q, (i, j, k) => [SIGNAL, m[k]]); }), CORE, a);
    };

    const draw = () => {
        const W = canvas.width, H = canvas.height, B = cell * SIZE, jolt = shake > 0 ? Math.round(Math.sin(shake * 60) * 4 * unit * shake / .35) : 0;
        ctx.globalAlpha = 1; ctx.clearRect(0, 0, W, H); ctx.fillStyle = field; ctx.fillRect(0, 0, W, H);
        if (hide) return;
        ctx.save(); ctx.translate(jolt, 0);
        pixels.board(ctx, { left, top, cell, count: SIZE, q, unit, grain: mesh });
        for (const r of rings) pixels.wave(ctx, { left, top, cell, count: SIZE, bright }, X(r.c) + cell / 2, Y(r.c) + cell / 2, r.age / r.life * cell * 5.4, cell * .9, .8 * (1 - r.age / r.life) ** 1.5, SIGNAL);

        const part = show ? show.t / show.step % 1 : 0, now = show ? Math.floor(show.t / show.step) : 0, cells = show ? show.cells : plan ? plan.cells : g.cells;
        const off = c => dark && Math.sin(c * 12.9 + Math.floor(clock * 22) * 7.3) < (clock - dark) * 2.6 - 1.2 ? .1 : 1;
        // How close this round is to what the core needs, along the top edge.
        if (mode !== 'title' && mode !== 'over') {
            const need = show ? show.f.target : target(g.round), made = show ? show.made : plan ? plan.f.total : 0, all = n * SIZE, full = Math.min(all, Math.round(all * made / need)), y = top - Math.max(2, Math.round(3 * unit)) - 5 * q;
            ctx.fillStyle = css(INK, .12); for (let i = 0; i < all; i++) ctx.fillRect(left + i * q, y + q, s, s);
            ctx.fillStyle = css(made >= need ? SIGNAL : INK); ctx.globalAlpha = show || made >= need ? 1 : .6;
            for (let i = 0; i < full; i++) for (let j = 0; j < 3; j++) ctx.fillRect(left + i * q, y + j * q, s, s);
            if (full) glow(kept('tip' + (made >= need), () => pixels.light(15, q, made >= need ? SIGNAL : INK, 2)), left + full * q - q / 2, y + 1.5 * q, .8);
        }
        const heads = [];
        if (show && !dark) {
            for (const [, w] of show.trail) { const age = now - w.tick; ctx.globalAlpha = Math.max(.24, 1 - age * .1); step('live', w); }
            for (let i = show.i; i < show.log.length && show.log[i].tick === now + 1; i++) {
                const e = show.log[i], late = e.wrapped && part > .5, c = late ? e.to : e.from, k = (late ? part - 1 : part) * cell;
                ctx.globalAlpha = 1; step('live', e, part);
                if (e.to >= 0 || part < .5) heads.push([X(c) + cell / 2 + DX[e.d] * k, Y(c) + cell / 2 + DY[e.d] * k]);
            }
            const halo = kept('halo', () => pixels.light(2 * n + 1, q, SIGNAL, 2.4));
            for (const [x, y] of heads) glow(halo, snap(x, left) + s / 2, snap(y, top) + s / 2, .34);
        } else if (show) { for (const [, w] of show.trail) { ctx.globalAlpha = .24 * off(w.from); step('live', w); } }
        else if (plan) { ctx.globalAlpha = plan.ghost ? .85 : .5; for (const e of plan.wires) step(mode === 'title' ? 'live' : 'plan', e); }

        cells.forEach((piece, c) => {
            if (!piece) return;
            const age = flash.has(c) ? clock - flash.get(c) : 9, ghost = plan && !show && plan.at === c, a = off(c) * (show ? (show.worn.has(c) ? .42 : 1) : plan && !plan.f.lit[c] && !ghost ? .5 : 1);
            put(sprite(piece), c, a);
            const heat = ghost && plan.f.lit[c] ? .9 : Math.max(0, 1 - age / .26);
            if (heat > 0 && !dark) { glow(kept('warm', () => pixels.bloom(pixels.tile(n, q, null, 'hot'), 1.9)), X(c) + cell / 2, Y(c) + cell / 2, heat * .5); put(sprite(piece, 'hot'), c, heat); }
        });
        core(off(CORE), show ? 1 : .8 + .2 * Math.sin(clock * 3));
        if (plan && !show && plan.at >= 0) { const good = plan.f.total >= target(g.round); put(kept('mark' + good, () => pixels.corners(n, q, good ? SIGNAL : INK)), plan.at); }
        const spark = kept('spark', () => pixels.light(n % 4 === 1 ? n : n + 2, q, SIGNAL, 2.6, 1.6));
        for (const [x, y] of heads) { const u = snap(x, left), v = snap(y, top); glow(spark, u + s / 2, v + s / 2, 1); ctx.globalAlpha = 1; ctx.fillStyle = '#fff'; const r = n > 26 ? 2 : 1; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.abs(i) + Math.abs(j) <= r + (r > 1 ? 1 : 0)) ctx.fillRect(u + i * q, v + j * q, s, s); }
        for (const b of bits) { ctx.fillStyle = b.tint; ctx.globalAlpha = (1 - b.age / b.life) ** 1.4; ctx.fillRect(snap(b.x, left), snap(b.y, top), s, s); }
        const type = Math.round(Math.max(13 * unit, cell * .23));
        ctx.textAlign = 'center'; ctx.font = `600 ${type}px Geist, sans-serif`; ctx.fillStyle = css(INK); ctx.strokeStyle = DARK; ctx.lineWidth = type * .28; ctx.lineJoin = 'round';
        for (const w of words) { ctx.globalAlpha = Math.min(1, 2 - 2 * w.age / w.life); const at = [w.text, X(w.c) + cell / 2, Y(w.c) + cell * .2 - 12 * unit * w.age / w.life]; ctx.strokeText(...at); ctx.fillText(...at); }
        ctx.restore(); ctx.globalAlpha = 1;
    };

    const burst = (c, many, tint, push = 1) => {
        if (still.matches || bits.length > 600) return;
        for (let i = 0; i < many; i++) { const a = Math.random() * 7, v = (.2 + Math.random() ** 2 * 2.6) * cell * push; bits.push({ x: X(c) + Math.random() * cell, y: Y(c) + Math.random() * cell, vx: Math.cos(a) * v, vy: Math.sin(a) * v, tint, age: 0, life: .25 + Math.random() * .6 }); }
    };
    const hush = () => { clearTimeout(tipping); $('tip').classList.remove('on'); };
    const tip = (text, secs = 7) => { hush(); $('tip').textContent = text; $('tip').classList.add('on'); tipping = setTimeout(hush, secs * 1000); };
    const once = (key, text, secs) => { if (fresh && !told.has(key)) { told.add(key); tip(text, secs); return true; } return false; };

    // What would happen: with this piece here, or with this rule.
    const look = () => {
        if (show) return;
        const kind = g.hand[sel], trying = !g.choice && aim >= 0 && mode === 'play', laws = g.choice && law >= 0 ? new Set([...g.laws, g.choice[law]]) : g.laws;
        const cells = trying ? withPiece(g, kind, aim) : g.cells, log = [], f = fire(cells, laws, log), seen = new Set();
        const wires = log.filter(e => { const key = e.from * 4 + e.d; return !seen.has(key) && seen.add(key); });
        plan = { cells, f, wires, at: trying ? aim : -1, ghost: trying || law >= 0 };
        if (mode === 'play') meter(f.total, target(g.round));
        run();
    };
    const meter = (made, need) => { $('score').textContent = made; $('score').classList.toggle('met', made >= need); $('need').textContent = `of ${need} needed`; };
    const hud = () => {
        $('round').textContent = `Round ${g.round}`; $('best').textContent = Math.max(best, g.round); $('besting').hidden = !best;
        [...$('pips').children].forEach((q, i) => q.classList.toggle('on', i < g.lives));
        $('lives').textContent = `${g.lives} ${g.lives === 1 ? 'miss' : 'misses'} left`;
    };
    // A piece on its button, at whole pixels so it stays sharp.
    const icon = kind => {
        const low = innerHeight <= 460, wide = innerWidth > 900 && !low, room = low ? 32 : wide ? 46 : 38, q = Math.max(1, Math.round((wide ? 2 : 1.4) * unit)), n = Math.floor(room * unit / q), c = pixels.tile(n % 2 ? n : n - 1, q, kind === 'memory' ? number(1) : SIGNS[kind]);
        c.style.width = c.style.height = `${c.width / unit}px`;
        return c;
    };
    // The buttons: pieces to build, or rules to change.
    const offer = () => {
        const ruling = !!g.choice, list = ruling ? g.choice : g.hand, now = fire(g.cells, g.laws).total;
        stage.dataset.ask = ruling ? 'rule' : 'piece';
        $('ask').textContent = ruling ? 'Change one rule, for good' : 'Build one';
        $('hand').replaceChildren(...list.map((k, i) => {
            const b = document.createElement('button'), name = document.createElement('b'), text = document.createElement('span'), key = document.createElement('kbd');
            b.type = 'button'; [name.textContent, text.textContent] = ruling ? RULES[k] : PIECES[k]; key.textContent = i + 1; key.setAttribute('aria-hidden', 'true');
            if (!ruling) { const c = icon(k); c.setAttribute('aria-hidden', 'true'); b.append(c); b.setAttribute('aria-pressed', i === sel); }
            if (ruling) { const more = fire(g.cells, new Set([...g.laws, k])).total - now; key.removeAttribute('aria-hidden'); key.textContent = more ? `+${more} now` : ''; }
            b.append(name, text, key);
            b.onclick = e => { if (ruling) { if (g.choice) rule(i); } else { pick(i); if (e.detail) stage.focus({ preventScroll: true }); } };
            if (ruling) { b.onpointerenter = b.onfocus = () => { law = i; look(); }; b.onpointerleave = b.onblur = () => { law = -1; look(); }; }
            else b.onpointerdown = e => { pick(i); grab = { id: e.pointerId, tray: true, x: e.clientX, y: e.clientY, lift: e.pointerType === 'mouse' ? 0 : 44 }; };
            return b;
        }));
        if (!ruling) describe();
    };
    const describe = () => { const [name, text] = PIECES[g.hand[sel]], b = document.createElement('b'); b.textContent = name; $('info').replaceChildren(b, ` ${text}`); };
    const pick = i => {
        if (mode !== 'play' || show || g.choice || i >= g.hand.length) return;
        sel = i; [...$('hand').children].forEach((b, n) => b.setAttribute('aria-pressed', n === i));
        hush(); describe(); look();
    };
    const rule = i => {
        const chosen = g.choice[i];
        adopt(g, chosen); law = -1; sound.note(12, { len: .4 }); sound.note(19, { len: .5, wait: .08 });
        $('say').textContent = `${RULES[chosen][0]}. ${RULES[chosen][1]}`;
        turn(); stage.focus({ preventScroll: true });
    };
    const turn = () => {
        sel = 0; aim = -1; hud(); offer(); look();
        if (g.choice) once('rule', 'Every fifth round you change how this world works.');
    };
    const setMode = m => {
        mode = m; stage.dataset.mode = document.documentElement.dataset.mode = m === 'dark' ? 'play' : m;
        $('title').hidden = m !== 'title'; $('over').hidden = m !== 'over'; $('hud').hidden = $('tray').hidden = m === 'title' || m === 'over';
        if (m !== 'play') hush();
        size();
    };

    const place = at => {
        if (show || at < 0 || at === CORE || g.choice) return;
        const kind = g.hand[sel], round = g.round, lives = g.lives, log = [], before = withPiece(g, kind, at), f = build(g, kind, at, log), mine = mode === 'play';
        plan = null; aim = -1; if (mine) hush();
        show = { log, f, cells: before, t: 0, i: 0, made: 0, worn: new Set(), trail: new Map(), round, lost: g.lives < lives, step: still.matches ? 1e-6 : Math.max(.5, Math.min(2.4, f.ticks * .085)) / f.ticks };
        if (mine) { sound.listen(); sound.note(-9, { len: .12, type: 'sine', loud: .6 }); $('hand').inert = true; meter(0, f.target); }
        run();
    };
    // Play the record up to now: light what was touched, and count.
    const follow = until => {
        const mine = mode === 'play';
        while (show.i < show.log.length && show.log[show.i].tick <= until) {
            const e = show.log[show.i++];
            show.made += e.n; show.trail.set(e.from * 4 + e.d, e);
            if (e.worn) show.worn.add(e.to);
            if (e.hit) { flash.set(e.to, clock); if (e.n) burst(e.to, 7, css(SIGNAL), .7); if (mine && show.i % 2) sound.note(sound.scale(Math.min(17, Math.floor(show.i / 4))) - 5, { len: .1, loud: .45 }); }
            if (e.n && !still.matches) { const c = e.to < 0 ? e.from : e.to; words = words.filter(w => w.c !== c); words.push({ c, text: `+${e.n}`, age: 0, life: .6 }); }
        }
        if (mine) meter(show.made, show.f.target);
    };
    const settle = () => {
        const { f, round, lost } = show, mine = mode === 'play';
        follow(Infinity);
        plan = null;
        if (!mine) { show = null; next = clock + .5; look(); return; }
        if (lost) { shake = still.matches ? 0 : .35; sound.note(-14, { len: .3, type: 'square', loud: .3 }); } else { burst(CORE, 90, css(SIGNAL)); if (!still.matches) rings.push({ c: CORE, age: 0, life: .8 }); sound.note(12, { len: .25, loud: .7 }); }
        $('say').textContent = `Made ${f.total} of ${f.target}. ${lost ? `Short. ${g.lives} left. ` : ''}`;
        if (g.over) { ended = dark = clock; hud(); setMode('dark'); sound.note(3, { len: 1.1, type: 'sawtooth', loud: .3, slide: -26 }); return; }
        show = null; words = []; $('hand').inert = false; turn();
        $('say').textContent += g.choice ? `Round ${g.round}. Change one rule: ${g.choice.map((l, i) => `${i + 1}, ${RULES[l][0]}`).join('; ')}.` : `Round ${g.round} needs ${target(g.round)}. ${g.hand.map((k, i) => `${i + 1}, ${PIECES[k][0]}`).join('; ')}.`;
        if (lost) once('lost', `Too little for the core. ${g.lives === 1 ? 'One more miss' : 'Two more misses'} and it goes dark.`);
        else if (round === 1) once('goal', 'Make what the core needs. It needs more every round.');
        else if (round === 3) once('uses', 'Every piece works three times a round, so loops pay.');
        else if (round === 6) once('over', 'You can build over a piece you no longer want.');
    };
    const finish = () => {
        const all = Object.values(g.gains).reduce((a, b) => a + b, 0), sums = {}, r = g.round;
        for (const k in g.gains) { const key = k === 'back' ? 'slash' : k; sums[key] = (sums[key] || 0) + g.gains[k]; }
        const [top, most] = Object.entries(sums).sort((a, b) => b[1] - a[1])[0] || [];
        $('final').textContent = r;
        $('cause').textContent = `The core went dark in round ${r}. ${r > old && old ? `New best, up from ${old}.` : r === old ? 'You matched your best.' : old ? `Your best is ${old}.` : ''}`.trim();
        $('style').replaceChildren();
        if (top) { const b = document.createElement('b'); b.textContent = STYLES[top][0]; $('style').append(b, `. ${Math.round(100 * most / all)}% of your power came from ${STYLES[top][1]}.`); }
        $('world').textContent = g.laws.size ? `Your rules: ${[...g.laws].map(l => RULES[l][0]).join(', ')}.` : '';
        $('say').textContent = `${$('cause').textContent} ${$('style').textContent} ${$('world').textContent}`;
        if (r > best) { best = r; store.set('livewire-best', r); }
        if (r > 7) fresh = false;
        show = null; dark = 0; setMode('over'); look(); ended = performance.now();
    };
    const start = () => {
        sound.listen(); sound.echo(.22);
        g = newGame(); show = null; plan = null; dark = 0; shake = 0; bits = []; words = []; rings = []; flash = new Map(); told = new Set(); old = best;
        $('hand').inert = false; setMode('play'); turn(); stage.focus({ preventScroll: true });
        once('go', touch ? 'Tap a cell to test a piece there. Tap it again to build.' : 'Point at a cell to test a piece there. Click to build.', 30);
    };

    const tick = now => {
        frame = 0;
        const dt = Math.min(.05, (now - last) / 1000 || 0);
        last = now; clock += dt;
        for (const list of [bits, words, rings]) for (let i = list.length; i--;) {
            const o = list[i]; o.age += dt;
            if (o.vx !== undefined) { o.x += o.vx * dt; o.y += o.vy * dt; o.vx *= .9; o.vy *= .9; }
            if (o.age >= o.life) list.splice(i, 1);
        }
        shake = Math.max(0, shake - dt);
        if (show && !dark) { show.t += dt; follow(Math.floor(show.t / show.step)); if (show.t >= show.step * show.f.ticks) settle(); }
        if (mode === 'title' && !show && clock > next) {
            if (g.round > 30) g = demo();
            if (g.choice) adopt(g, g.choice[0]);
            const [kind, at] = tinker(g); sel = g.hand.indexOf(kind); place(at);
        }
        if (dark && clock - dark > (still.matches ? .4 : 1.5)) finish();
        draw();
        const busy = show || dark || shake || bits.length || words.length || rings.length || (mode === 'title' && !still.matches && clock < 90) || [...flash.values()].some(t => clock - t < .3);
        if (busy) frame = requestAnimationFrame(tick);
    };
    const run = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } };

    const cellAt = (x, y) => {
        const b = canvas.getBoundingClientRect(), u = Math.floor(((x - b.left) * unit - left) / cell), v = Math.floor(((y - b.top) * unit - top) / cell);
        return u < 0 || v < 0 || u >= SIZE || v >= SIZE || v * SIZE + u === CORE ? -1 : v * SIZE + u;
    };
    const point = c => { if (c !== aim) { aim = c; look(); } };
    const ready = () => mode === 'play' && !show && !g.choice;
    stage.addEventListener('pointerdown', e => {
        if (e.target.closest('button, a') || e.button) return;
        if (mode === 'over') { if (performance.now() - ended > 350) start(); return; }
        if (mode === 'play' && show) { show.t = Infinity; return; }   // a tap while it runs skips to the result
        if (!ready()) return;
        e.preventDefault();
        const c = cellAt(e.clientX, e.clientY);
        grab = { id: e.pointerId, again: c >= 0 && c === aim, mouse: e.pointerType === 'mouse' };
        point(c);
    });
    stage.addEventListener('pointermove', e => {
        if (!ready()) return;
        if (grab && e.pointerId === grab.id) {
            if (grab.tray && !grab.off && Math.hypot(e.clientX - grab.x, e.clientY - grab.y) < 12) return;
            grab.off = true;
            const c = cellAt(e.clientX, e.clientY - (grab.lift || 0));
            if (c !== aim) grab.again = false;
            point(c);
        } else if (e.pointerType === 'mouse') point(e.target.closest('button, a') ? -1 : cellAt(e.clientX, e.clientY));
    });
    addEventListener('pointerup', e => {
        if (!grab || e.pointerId !== grab.id) return;
        const held = grab; grab = null;
        // A mouse builds on click, a dragged piece where it is dropped, a finger on the second tap.
        if (ready() && aim >= 0 && (held.mouse || held.again || (held.tray && held.off))) place(aim);
        else if (ready() && aim >= 0 && !held.tray) once('again', 'Tap it again to build, or try another cell.');
    });
    addEventListener('pointercancel', () => { grab = null; });
    stage.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !grab && ready()) point(-1); });
    const KEYS = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 };
    addEventListener('keydown', e => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const go = e.code === 'Space' || e.code === 'Enter', digit = /^(?:Digit|Numpad)([1-5])$/.exec(e.code);
        if (mode === 'over' && go && !e.repeat && !e.target.closest('a, button') && performance.now() - ended > 350) { e.preventDefault(); start(); return; }
        if (mode !== 'play') return;
        if (show) { if (go && !e.repeat && !e.target.closest('a')) { e.preventDefault(); show.t = Infinity; } return; }
        if (digit) { const i = digit[1] - 1; if (g.choice) { if (i < g.choice.length) rule(i); } else pick(i); return; }
        if (g.choice) return;
        if (e.code in KEYS) {
            e.preventDefault();
            let c = aim < 0 ? CORE : beside(aim, KEYS[e.code]);
            if (c === CORE) c = beside(CORE, KEYS[e.code]);
            if (c >= 0) { point(c); $('say').textContent = `Row ${Math.floor(c / SIZE) + 1}, column ${c % SIZE + 1}${g.cells[c] ? `, over ${PIECES[g.cells[c].kind][0]}` : ''}: makes ${plan.f.total} of ${target(g.round)}.`; }
        } else if (go && !e.repeat && !e.target.closest('a, button')) { e.preventDefault(); place(aim); }
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) sound.rest(); else sound.listen(); });

    $('play').onclick = start; $('again').onclick = start; $('play').hidden = false;
    sound.button(() => { if (mode === 'play') stage.focus({ preventScroll: true }); });

    const demo = () => { const d = newGame(); d.lives = Infinity; while (d.round < 13) { build(d, ...tinker(d)); if (d.choice) adopt(d, d.choice[0]); } return d; };
    g = demo();
    setMode('title'); look();
    new ResizeObserver(() => { bits = []; size(); draw(); }).observe(stage);
    document.fonts.ready.then(() => { cache = new Map(); if (!frame) draw(); });
}
