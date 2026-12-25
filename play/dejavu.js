// The rules, with no drawing in them. Distances are in units, and one step is 1/120 s.
// You always move, always curling. Pressing flips the curl and flies straight until you let go.
const RATE = 120, RADIUS = 46, LAP = 150;                 // one full circle takes 150 steps
const LAG = Math.round(LAP * 0.618);                      // the golden ratio keeps echoes from landing on a circling player
const SPEED = 2 * Math.PI * RADIUS / LAP, TURN = 2 * Math.PI / LAP;
const HIT = 9, CLOSE = 20, REACH = 26, FADE = 80, LIFE = 900, MEMORY = 8192;

function world(W, H, rnd = Math.random) {
    const X = new Float32Array(MEMORY), Y = new Float32Array(MEMORY), A = new Float32Array(MEMORY);
    const w = { W, H, X, Y, A, t: 0, x: W / 2, y: H / 2, a: -Math.PI / 2, dir: 1, held: false, echoes: [], light: null, loop: 1, got: 0, need: 4, keep: [0, 0, 34, 34], score: 0, closing: 0, dead: 0, events: [] };
    const wrap = (v, m) => ((v % m) + m) % m;
    const far = (ax, ay, bx, by) => { let dx = Math.abs(ax - bx), dy = Math.abs(ay - by); if (dx > w.W / 2) dx = w.W - dx; if (dy > w.H / 2) dy = w.H - dy; return Math.hypot(dx, dy); };
    const say = (type, x, y, n) => w.events.push({ type, x, y, n });
    w.far = far; w.wrap = wrap;
    w.pace = () => Math.min(1.6, .85 + .075 * (w.loop - 1));
    // Where echo number k stands: exactly where you were k lags ago.
    w.when = k => { const c = w.closing / 84; return w.t - Math.round((k + 1) * LAG * (1 - c * c)); };
    const spawn = () => {
        let best = null, room = -Infinity;
        for (let i = 0; i < 14; i++) {
            const x = 34 + rnd() * (w.W - 68), y = w.keep[2] + rnd() * (w.H - w.keep[2] - w.keep[3]);
            let d = Math.min(140, far(x, y, w.x, w.y));
            w.echoes.forEach((e, k) => { const j = w.when(k); if (j >= 0) d = Math.min(d, 2 * far(x, y, X[j % MEMORY], Y[j % MEMORY])); });
            if (x < w.keep[0] && y < w.keep[1]) d -= 200;   // not underneath the score
            if (d > room) { room = d; best = { x, y, age: 0 }; }
        }
        w.light = best;
    };
    w.fit = (nw, nh) => {
        const sx = nw / w.W, sy = nh / w.H;
        for (let i = 0; i < MEMORY; i++) { X[i] *= sx; Y[i] *= sy; }
        w.x *= sx; w.y *= sy; if (w.light) { w.light.x *= sx; w.light.y *= sy; }
        w.W = nw; w.H = nh;
    };
    const haunt = () => { if (w.echoes.length < 70) w.echoes.push({ age: 0, near: 0 }); };
    w.press = () => { if (!w.held) { w.held = true; w.dir = -w.dir; } };
    w.release = () => { w.held = false; };
    w.step = () => {
        if (w.dead) return;
        w.t++;
        if (!w.held) w.a += w.dir * TURN;
        w.x = wrap(w.x + Math.cos(w.a) * SPEED, w.W); w.y = wrap(w.y + Math.sin(w.a) * SPEED, w.H);
        const i = w.t % MEMORY; X[i] = w.x; Y[i] = w.y; A[i] = w.a;
        if (w.closing) {
            if (++w.closing > 84) { w.closing = 0; w.echoes = []; w.loop++; w.got = 0; w.need = Math.min(3 + w.loop, 12); say('loop', w.x, w.y, w.loop); spawn(); }
            return;
        }
        if (!w.light) spawn();
        for (let k = 0; k < w.echoes.length; k++) {
            const e = w.echoes[k], j = w.when(k);
            if (j < 1 || ++e.age < FADE) continue;
            const d = far(w.x, w.y, X[j % MEMORY], Y[j % MEMORY]);
            if (d < HIT) { w.dead = k + 1; say('dead', w.x, w.y, k + 1); return; }
            if (e.near > 0) e.near--;
            else if (d < CLOSE) { e.near = 150; w.score++; say('close', X[j % MEMORY], Y[j % MEMORY]); }
        }
        if (far(w.x, w.y, w.light.x, w.light.y) < REACH) {
            const { x, y } = w.light;
            w.score++; w.got++; w.light = null;
            if (w.got >= w.need) { w.closing = 1; say('closing', x, y, w.got); }
            else { haunt(); say('catch', x, y, w.got); }
        } else if (++w.light.age > LIFE) { say('miss', w.light.x, w.light.y); haunt(); w.light = null; }
    };
    return w;
}

// Looks a second and a half ahead and decides whether to press, and for how long.
function autopilot(w, slack = 16, blind = false) {
    if (!w.light) return 0;
    let best = Infinity, choice = 0;
    for (const hold of [0, 5, 12, 22, 36, 54, 76, 104]) {
        let { x, y, a } = w, near = Infinity, fear = 0;
        const dir = hold ? -w.dir : w.dir;
        for (let j = 1; j <= 180; j++) {
            if (j > hold) a += dir * TURN;
            x = w.wrap(x + Math.cos(a) * SPEED, w.W); y = w.wrap(y + Math.sin(a) * SPEED, w.H);
            if (j % 4) continue;
            if (!blind && w.echoes.some((e, k) => { const q = w.when(k) + j; return q > 0 && q <= w.t && e.age + j > FADE && w.far(x, y, w.X[q % MEMORY], w.Y[q % MEMORY]) < slack; })) { fear = 700 - 2.5 * j; break; }
            const d = w.far(x, y, w.light.x, w.light.y);
            near = Math.min(near, Math.max(d, REACH - 4) + j * .4);
            if (d < REACH - 4 && j > 20) break;
        }
        if (near + fear < best - .5) { best = near + fear; choice = hold; }
    }
    return choice;
}

{
    const root = document.documentElement;
    const stage = $('stage'), canvas = $('field'), ctx = canvas.getContext('2d');
    const INK = pixels.css(pixels.INK), SIGNAL = pixels.css(pixels.SIGNAL), AREA = 230000;   // every screen gets the same amount of room, so scores compare
    const touch = matchMedia('(pointer: coarse)').matches, tap = touch ? 'Tap' : 'Click or press space';

    let mode = 'title', w, U = 1, unit = 1, gap = 16, speck = 1, field, best = +store.get('dejavu-best') || 0, old = best, fresh = !best;
    let last = 0, spare = 0, flow = 1, clock = 0, frame = 0, ended = 0, shown = 0, plan = 0, demo = 0, tipAt = 0, quiet = 0;
    let rings = [], bits = [], words = [];
    const downs = new Set(), panel = pixels.screen(), g = panel.g;

    // Fit the drawing to the screen, in whole device pixels.
    const size = () => {
        const b = stage.getBoundingClientRect();
        if (!b.width || !b.height) return false;
        unit = Math.min(devicePixelRatio || 1, 3);
        canvas.width = Math.round(b.width * unit); canvas.height = Math.round(b.height * unit);
        U = Math.sqrt(canvas.width * canvas.height / AREA);
        gap = Math.round(16 * unit); speck = Math.max(1, Math.round(unit));
        field = pixels.dots(ctx, gap, speck, .26); panel.size(ctx, canvas.width, canvas.height, Math.max(unit, Math.min(2 * unit, .9 * U)));
        const W = canvas.width / U, H = canvas.height / U;
        if (w) w.fit(W, H);
        return [W, H];
    };
    const begin = () => { const s = size(); w = world(...s); w.keep = [230 * unit / U, 200 * unit / U, Math.max(34, 92 * unit / U), fresh ? Math.max(34, 140 * unit / U) : 34]; rings = []; bits = []; words = []; spare = 0; };

    // Where the path was at any moment, in between steps too.
    const spot = tick => {
        const i = Math.floor(tick), f = tick - i, a = ((i % MEMORY) + MEMORY) % MEMORY, b = (a + 1) % MEMORY;
        let dx = w.X[b] - w.X[a], dy = w.Y[b] - w.Y[a];
        if (Math.abs(dx) > w.W / 2) dx -= Math.sign(dx) * w.W;
        if (Math.abs(dy) > w.H / 2) dy -= Math.sign(dy) * w.H;
        return [w.wrap(w.X[a] + dx * f, w.W) * U, w.wrap(w.Y[a] + dy * f, w.H) * U, w.A[f ? b : a]];
    };
    // Anything near an edge shows on the far side as well, because the field wraps around.
    const both = (x, y, m, f) => {
        const cw = canvas.width, ch = canvas.height, xs = [x], ys = [y];
        if (x < m) xs.push(x + cw); else if (x > cw - m) xs.push(x - cw);
        if (y < m) ys.push(y + ch); else if (y > ch - m) ys.push(y - ch);
        for (const a of xs) for (const b of ys) f(a, b);
    };
    const square = (s, round) => { g.save(); g.scale(s / 2, s / 2); pixels.box(g, 1, round); g.restore(); };
    const halo = (x, y, r, tint, a, power = 2.4) => {
        const f = g.createRadialGradient(x, y, 0, x, y, r);
        for (let q = 0; q <= 10; q++) f.addColorStop(q / 10, pixels.css(tint, a * (1 - q / 10) ** power));
        g.globalAlpha = 1; g.fillStyle = f; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    };

    const draw = (T, ghost = 1) => {
        const cw = canvas.width, ch = canvas.height, half = (gap - speck) >> 1;
        ctx.globalAlpha = 1; ctx.clearRect(0, 0, cw, ch);
        ctx.fillStyle = field; ctx.fillRect(0, 0, cw, ch);
        const [px, py, pa] = spot(T);

        // The grid answers: brighter around you, and in rings where something happened.
        ctx.fillStyle = INK;
        const lit = (x, y, rad, f) => {
            for (let j = Math.max(0, Math.floor((y - rad) / gap)); j <= Math.min(ch / gap, (y + rad) / gap); j++) for (let i = Math.max(0, Math.floor((x - rad) / gap)); i <= Math.min(cw / gap, (x + rad) / gap); i++) {
                const a = f(Math.hypot(i * gap + gap / 2 - x, j * gap + gap / 2 - y));
                if (a > .03) { ctx.globalAlpha = Math.min(1, a); const s = speck + (a > .45 ? speck : 0), o = half - ((s - speck) >> 1); ctx.fillRect(i * gap + o, j * gap + o, s, s); }
            }
        };
        lit(px, py, 62 * U, d => .75 * Math.max(0, 1 - d / (62 * U)) ** 1.5);
        for (const r of rings) { const at = r.age * r.speed * U, wide = 26 * U, fade = 1 - r.age / r.life; lit(r.x * U, r.y * U, at + wide, d => .95 * fade * Math.max(0, 1 - Math.abs(d - at) / wide)); }

        // From here on it is drawn on the panel of fine pixels.
        panel.clear(); g.lineCap = 'butt'; g.lineJoin = 'round';
        const n = w.echoes.length, c = w.closing / 84, pull = 1 - c * c, long = Math.min(T - 1, n ? n * LAG * pull : 34);
        for (const r of rings) {
            const at = r.age * r.speed * U, wide = 30 * U, x = r.x * U, y = r.y * U, f = g.createRadialGradient(x, y, Math.max(0, at - wide), x, y, at + wide * .6);
            f.addColorStop(0, pixels.css(r.tint, 0)); f.addColorStop(.62, pixels.css(r.tint, .34)); f.addColorStop(1, pixels.css(r.tint, 0));
            g.globalAlpha = (1 - r.age / r.life) ** 1.5; g.fillStyle = f; g.fillRect(x - at - wide, y - at - wide, 2 * (at + wide), 2 * (at + wide));
        }

        // Your path: the road the echoes are on. It glows behind you and behind each of them.
        g.strokeStyle = INK;
        const lap = n ? LAG * pull : 34, end = Math.min(T - 1, long + (n ? 46 : 0));
        for (let from = 0; from < end; from += Math.max(lap, 1)) for (let b = from ? 0 : 1, step; b < lap && from + b < end; b += step) {
            step = Math.min(b < 48 ? 2 : 8, lap - b);
            const d = from + b, tail = Math.max(0, 1 - b / 48) ** 2, road = d < long ? (n ? .4 - .2 * d / long : .3 * (1 - d / long)) : 0;
            const grown = n && d > long - lap ? Math.min(1, w.echoes[n - 1].age / FADE) : 1, a = (road + .6 * tail) * grown * ghost;
            if (a < .02) continue;
            let [x, y] = spot(T - d); g.beginPath(); g.moveTo(x, y);
            for (let k = 1, m = step > 3 ? 4 : 1; k <= m; k++) { const [u, v] = spot(Math.max(0, T - d - k * step / m)); if (Math.abs(u - x) + Math.abs(v - y) > cw / 4) g.moveTo(u, v); else g.lineTo(u, v); x = u; y = v; }
            g.globalAlpha = a * .2; g.lineWidth = (3.6 + 5 * tail) * U; g.stroke();
            g.globalAlpha = a; g.lineWidth = (.9 + 1.5 * tail) * U; g.stroke();
        }

        // The light, and how long it has left.
        if (w.light) {
            const l = w.light, x = l.x * U, y = l.y * U, up = Math.min(1, l.age / 24), left = Math.max(0, 1 - l.age / LIFE), beat = 1 + .1 * Math.sin(l.age / 9), late = left < .3 ? .55 + .45 * Math.sin(l.age / 5) : 1;
            halo(x, y, 40 * U * beat, pixels.SIGNAL, .42 * up * ghost);
            g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.globalAlpha = up * ghost;
            g.fillStyle = SIGNAL; square(10.5 * U * beat * up, .3); g.fill();
            g.fillStyle = '#fff'; g.globalAlpha = .75 * up * ghost; square(4.4 * U * beat * up, .5); g.fill(); g.restore();
            const rad = (19 + 14 * (1 - up)) * U, full = 2 * Math.PI * rad;
            g.strokeStyle = SIGNAL; g.lineWidth = 1.1 * U; g.globalAlpha = .16 * up * ghost; g.beginPath(); g.arc(x, y, rad, 0, 7); g.stroke();
            g.lineWidth = 2.1 * U; g.globalAlpha = .95 * up * late * ghost; g.setLineDash([full / 48 * .62, full / 48 * .38]); g.beginPath(); g.arc(x, y, rad, -Math.PI / 2, -Math.PI / 2 + left * 2 * Math.PI); g.stroke(); g.setLineDash([]);
        }

        // Your past selves: the same square, hollow.
        g.strokeStyle = INK;
        for (let k = n - 1; k >= 0; k--) {
            const t = T - (k + 1) * LAG * pull;
            if (t < 1) continue;
            const [x, y, a] = spot(t), up = Math.min(1, w.echoes[k].age / FADE), z = 10 * U * (1 + .7 * (1 - up));
            both(x, y, 19 * U, (x, y) => {
                halo(x, y, 19 * U, pixels.INK, .3 * up * ghost, 1.8);
                g.save(); g.translate(x, y); g.rotate(a);
                g.globalAlpha = up * ghost; g.fillStyle = '#07090C'; square(z, .22); g.fill();
                g.globalAlpha = (.25 + .75 * up * up) * ghost; g.lineWidth = 1.7 * U; square(z, .22); g.stroke();
                g.restore();
            });
        }

        // You, and where the curl is taking you.
        g.fillStyle = INK;
        if (!w.dead && mode !== 'over') {
            let x = px, y = py, a = pa;
            for (let q = 1; q <= 48; q++) {
                if (!w.held) a += w.dir * TURN;
                x += Math.cos(a) * SPEED * U; y += Math.sin(a) * SPEED * U;
                if (q % 4 || q < 10) continue;
                g.globalAlpha = .75 * (1 - q / 52); g.beginPath(); g.arc(w.wrap(x, cw), w.wrap(y, ch), .95 * U, 0, 7); g.fill();
            }
        }
        if (!w.dead || mode === 'rewind') both(px, py, 52 * U, (x, y) => {
            halo(x, y, 52 * U, pixels.INK, .34 * ghost, 2.8);
            g.save(); g.translate(x, y); g.rotate(pa); g.globalAlpha = 1; g.fillStyle = INK; square(12 * U, .26); g.fill(); g.restore();
        });
        for (const b of bits) { g.fillStyle = b.tint; g.globalAlpha = (1 - b.age / b.life) ** 1.3; const z = b.size * unit; g.fillRect(b.x * U - z / 2, b.y * U - z / 2, z, z); }
        panel.show(ctx);

        ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.font = `600 ${Math.round(15 * unit)}px Geist, sans-serif`;
        for (const t of words) { ctx.globalAlpha = Math.min(1, 2 - 2 * t.age / t.life); ctx.fillText(t.text, Math.max(40 * unit, Math.min(cw - 40 * unit, t.x * U)), Math.max(30 * unit, t.y * U - (16 + 22 * t.age) * unit)); }
        ctx.globalAlpha = 1;
    };

    const ring = (x, y, speed = 340, life = .8, tint = pixels.INK) => { if (!still.matches) rings.push({ x, y, speed, life, tint, age: 0 }); };
    const burst = (x, y, n, tint, push = 120) => { if (!still.matches) for (let i = 0; i < 4 * n; i++) { const a = Math.random() * 7, v = push * (.15 + 1.5 * Math.random() ** 2); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, tint, size: 2 + Math.random() * 2.6, age: 0, life: .35 + Math.random() * .4 }); } };
    const drift = dt => {
        for (const list of [rings, bits, words]) for (let i = list.length; i--;) {
            const o = list[i]; o.age += dt;
            if (o.vx !== undefined) { o.x += o.vx * dt; o.y += o.vy * dt; o.vx *= .94; o.vy *= .94; }
            if (o.age >= o.life) list.splice(i, 1);
        }
    };

    const pips = () => {
        $('score').textContent = w.score; $('best').textContent = Math.max(best, w.score) || '';
        $('besting').hidden = !Math.max(best, w.score); $('loop').textContent = `Loop ${w.loop}`;
        while ($('pips').children.length < w.need) $('pips').append(document.createElement('i'));
        while ($('pips').children.length > w.need) $('pips').lastChild.remove();
        [...$('pips').children].forEach((p, i) => p.classList.toggle('on', i < (w.closing ? w.need : w.got)));
    };
    const tip = (text, secs = 5) => { $('tip').textContent = text; $('tip').classList.add('on'); tipAt = clock + secs; };

    const react = () => {
        for (const e of w.events.splice(0)) {
            const playing = mode === 'play';
            if (e.type === 'catch') { ring(e.x, e.y, 340, .8, pixels.SIGNAL); burst(e.x, e.y, 14, SIGNAL); }
            if (e.type === 'closing') { ring(e.x, e.y, 520, 1.1, pixels.SIGNAL); burst(e.x, e.y, 26, SIGNAL, 200); }
            if (e.type === 'loop') { ring(e.x, e.y, 620, 1.2); burst(e.x, e.y, 30, INK, 230); }
            if (e.type === 'close' && playing) words.push({ text: 'Close +1', x: e.x, y: e.y, age: 0, life: .8 });
            if (e.type === 'dead') { ring(e.x, e.y, 460, 1); burst(e.x, e.y, 40, INK, 210); }
            if (!playing) continue;
            if (e.type === 'catch') { sound.note(sound.scale(e.n + 1)); if (fresh && w.loop === 1 && e.n === 1) tip('The hollow square is you, a moment ago. Don’t touch it.'); if (fresh && w.loop === 1 && e.n === 3) tip('One more closes the loop.'); }
            if (e.type === 'closing') for (let i = 0; i < e.n + 2; i++) sound.note(sound.scale(i + 2), { wait: i * .065, len: .22, loud: .8 });
            if (e.type === 'loop') { sound.note(0, { len: .9, loud: .9 }); sound.note(7, { len: .9, loud: .6 }); sound.note(12, { len: .9, loud: .6 }); sound.echo(LAG / RATE / w.pace()); if (fresh && e.n === 2) tip('Loop closed, past erased. The next one is faster.'); }
            if (e.type === 'close') sound.note(31, { len: .09, type: 'sine', loud: .5 });
            if (e.type === 'miss') { sound.note(-12, { len: .35, type: 'sine', loud: .8 }); tip('Too slow. You get an echo anyway.', 2.5); }
            if (e.type === 'dead') { sound.note(12, { len: .7, type: 'sawtooth', loud: .45, slide: -36 }); setMode('rewind'); ended = clock; }
            if (best && w.score > best && !shown) { shown = 1; tip('New best. Keep going.', 3); }
            pips();
        }
    };

    const setMode = m => {
        mode = stage.dataset.mode = root.dataset.mode = m;
        $('title').hidden = m !== 'title'; $('over').hidden = m !== 'over'; $('pause').hidden = m !== 'pause';
        $('hud').hidden = m === 'title';
        if (m !== 'play') { downs.clear(); w.release(); $('tip').classList.remove('on'); }
    };
    const start = () => {
        sound.listen(); begin(); setMode('play'); pips(); old = best; shown = 0; flow = .2; quiet = 0;
        stage.focus({ preventScroll: true });
        if (fresh) tip(`${tap} to curl the other way. Hold to fly straight.`, 60);
        sound.echo(LAG / RATE / w.pace());
        run();
    };
    const finish = () => {
        const s = w.score, ago = (w.dead * LAG / RATE / w.pace()).toFixed(1);
        $('final').textContent = s;
        $('cause').textContent = `You ran into yourself from ${ago} seconds ago.`;
        const versus = s > old ? (old ? `New best, up from ${old}.` : 'That’s the one to beat.') : s === old && s ? 'You matched your best.' : old ? `${old - s} short of your best.` : 'Fly into the green light to score.';
        $('tally').textContent = `Loop ${w.loop}. ${versus}`;
        $('say').textContent = `${s} ${s === 1 ? 'point' : 'points'}. ${$('cause').textContent} ${versus}`;
        if (s > best) { best = s; store.set('dejavu-best', s); }
        if (s) fresh = false;
        setMode('over'); pips(); ended = performance.now();
    };
    const pause = () => { if (mode === 'play') { setMode('pause'); } };
    const resume = () => { sound.listen(); setMode('play'); flow = .2; quiet = 0; stage.focus({ preventScroll: true }); run(); };

    const fly = (dt, pace) => {
        spare += dt * pace * RATE;
        while (spare >= 1) {
            spare--;
            if (mode === 'title') {
                if (w.held ? --plan <= 0 : false) w.release();
                else if (!w.held && w.t % 12 === 0) { plan = autopilot(w); if (plan) w.press(); }
            }
            w.step();
            if (w.dead) { spare = 0; break; }
        }
    };
    const tick = now => {
        frame = 0;
        const dt = Math.min(.05, (now - last) / 1000 || 0);
        last = now; clock += dt; drift(dt);
        if (tipAt && clock > tipAt) { $('tip').classList.remove('on'); tipAt = 0; }
        if (mode === 'play') {
            flow = Math.min(1, flow + dt); quiet += dt;
            if (quiet > 25) { pause(); draw(w.t - 1 + spare); return; }   // nobody there
            fly(dt, w.pace() * flow); react();
            draw(w.t - 1 + spare);
        } else if (mode === 'title') {
            demo += dt; fly(dt, .8); react();
            if (w.dead || w.loop > 3) begin();
            draw(w.t - 1 + spare);
            if (demo > 45) return;       // enough of a show: rest until someone plays
        } else if (mode === 'rewind') {
            // Time runs backwards over the last few seconds, then stops.
            const u = still.matches ? 1 : Math.max(0, Math.min(1, (clock - ended - .28) / .95)), e = u * u * (3 - 2 * u);
            draw(w.t - e * Math.min(w.t - 2, 420), 1 - .5 * e);
            if (u >= 1) { finish(); draw(w.t - (still.matches ? 0 : Math.min(w.t - 2, 420)), .5); return; }
        } else return;
        frame = requestAnimationFrame(tick);
    };
    const run = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } };

    const push = () => {
        if (mode === 'play') { w.press(); sound.note(24, { len: .05, type: 'sine', loud: .18 }); quiet = 0; }
        else if (mode === 'over' && performance.now() - ended > 350) start();
        else if (mode === 'pause') resume();
    };
    stage.addEventListener('pointerdown', e => {
        if (e.target.closest('button') || e.button) return;
        if (mode !== 'title') e.preventDefault();
        if (mode === 'play') { downs.add(e.pointerId); try { stage.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer */ } w.held = false; }
        push();
    });
    const lift = e => { if (downs.delete(e.pointerId) && !downs.size) w.release(); };
    stage.addEventListener('pointerup', lift);
    stage.addEventListener('pointercancel', lift);
    stage.addEventListener('contextmenu', e => { if (mode === 'play') e.preventDefault(); });
    const keys = new Set(['Space', 'Enter', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'ArrowDown']);
    addEventListener('keydown', e => {
        if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) return mode === 'play' ? pause() : mode === 'pause' ? resume() : undefined;
        if (!keys.has(e.code) || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('a, button')) return;
        if (mode === 'title') return;
        e.preventDefault();
        if (!e.repeat) { if (mode === 'play') downs.add(e.code); push(); }
    });
    addEventListener('keyup', e => { if (downs.delete(e.code) && !downs.size) w.release(); });
    addEventListener('blur', pause);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); sound.rest(); } });

    $('play').onclick = start; $('again').onclick = start; $('go').onclick = resume;
    sound.button(() => { if (mode === 'play') stage.focus({ preventScroll: true }); });
    $('play').hidden = false;
    $('keys').textContent = `You never stop curling. ${tap} to curl the other way, or hold to fly straight.`;

    // Behind the title, the game plays itself. With reduced motion it's a still from the same run.
    const scene = () => {
        for (let tries = 0; tries < 9; tries++) {
            begin(); plan = 0;
            for (let i = 0; i < 4000 && !w.dead && w.echoes.length < 3; i++) fly(1.0001 / RATE, 1);
            if (!w.dead && w.echoes.length > 2) break;
        }
        w.events.length = 0;
    };
    new ResizeObserver(() => {
        if (!w) return;
        size();
        if (mode === 'play') pause();
        if (!frame) draw(mode === 'over' ? w.t - (still.matches ? 0 : Math.min(w.t - 2, 420)) : w.t - 1 + spare, mode === 'over' ? .5 : 1);
    }).observe(stage);
    scene(); setMode('title');
    if (still.matches) draw(w.t); else run();
}
