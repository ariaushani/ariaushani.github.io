// The field of the home page and of the top of the Work page: thousands of small squares that spell the heading, drawn with WebGL.
// They stream into place on load. After that each square has momentum and a spring:
// moving the pointer drags them along, a click sends out a ring, and they glide home.
// Tilting or turning a phone stirs all of them at once, as a swipe does.
// Behind the letters is a grid of dots. They glow around the pointer, and small signals
// run along them, turning corners and passing behind the letters.
// Pointing at a link at the bottom, or touching it, turns its word into its logo.
// Nothing runs once everything is at rest.
(async () => {
    const root = document.documentElement, canvas = document.querySelector('canvas'), h1 = document.querySelector('h1');
    const gl = canvas.getContext('webgl2', { antialias: false });
    const giveUp = () => { root.classList.remove('js'); canvas.hidden = true; };   // shows the plain heading
    if (!gl) return giveUp();
    canvas.addEventListener('webglcontextlost', giveUp);

    const INTRO = 2.7, TAIL = 11, STEP = 1 / 60;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

    const VERT = `#version 300 es
    precision highp float;
    layout(location=0) in vec2 home;   // resting centre, device pixels
    layout(location=1) in vec3 look;   // size, alpha, how much it glows near the pointer
    layout(location=2) in vec3 seed;   // all zero for squares that skip the intro
    layout(location=3) in vec2 off;    // how far it is from home right now
    layout(location=4) in vec3 tint;   // its colour
    uniform vec2 res;
    uniform float t, unit;             // seconds, device pixels per CSS pixel
    uniform vec3 glow;                 // pointer x, y, strength
    out vec2 centre; out vec2 turn; out float half_; out float alpha; out vec3 ink;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }
    void main() {
        vec2 p = home + off, near = (home - glow.xy) / (150. * unit); float size = look.x, a = look.y;
        float lit = look.z * glow.z * exp(-dot(near, near));
        a = mix(a, .85, lit); size += lit * 1.1 * unit;
        // Squares tumble a little as they travel, and are square to the grid at rest.
        float spin = (seed.x - .5) * 2.6 * (1. - exp(-length(off) / (26. * unit)));

        // Intro: neighbours share a current, so the squares arrive in streams.
        float k = clamp((t - home.x / res.x * .75 - seed.x * .4) / 1.5, 0., 1.), away = pow(1. - k, 3.);
        if (seed.z > 0. && away > 0.) {
            float dir = noise(home / (210. * unit)) * 12.6 + seed.y * .9 + away * 1.5;
            p += vec2(cos(dir), sin(dir)) * away * (90. + 330. * seed.z) * unit;
            a *= smoothstep(0., .35, k);
            size *= 1. - .4 * away;
            spin += away * (seed.y - .5) * 6.;
        }
        centre = p; turn = vec2(cos(spin), sin(spin)); half_ = size * .5; alpha = a; ink = tint;
        gl_Position = vec4(p / res * vec2(2, -2) + vec2(-1, 1), 0, 1);
        gl_PointSize = ceil(size * (abs(turn.x) + abs(turn.y))) + 2.;
    }`;
    // Edges are blended by hand, so squares glide between pixels and are razor sharp at rest.
    const FRAG = `#version 300 es
    precision highp float;
    in vec2 centre; in vec2 turn; in float half_; in float alpha; in vec3 ink;
    uniform vec2 res; out vec4 colour;
    void main() {
        vec2 q = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) - centre;
        q = vec2(q.x * turn.x + q.y * turn.y, q.y * turn.x - q.x * turn.y);
        vec2 d = clamp(half_ + .5 - abs(q), 0., 1.);
        float a = d.x * d.y * alpha;
        colour = vec4(ink * a, a);
    }`;
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return giveUp();
    gl.useProgram(prog);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const uni = {};
    for (const n of ['res', 't', 'unit', 'glow']) uni[n] = gl.getUniformLocation(prog, n);

    // Eight floats per square (home, look, seed), plus an offset for the ones that move and a colour for the ones that make a logo.
    const attrs = list => list.forEach(([i, n, stride, at]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, at); });
    const layer = (moves, tinted) => {
        const l = { vao: gl.createVertexArray(), buf: gl.createBuffer(), off: moves && gl.createBuffer(), tint: tinted && gl.createBuffer(), count: 0 };
        gl.bindVertexArray(l.vao); gl.bindBuffer(gl.ARRAY_BUFFER, l.buf);
        attrs([[0, 2, 32, 0], [1, 3, 32, 8], [2, 3, 32, 20]]);
        if (moves) { gl.bindBuffer(gl.ARRAY_BUFFER, l.off); attrs([[3, 2, 8, 0]]); }
        if (tinted) { gl.bindBuffer(gl.ARRAY_BUFFER, l.tint); attrs([[4, 3, 12, 0]]); }
        return l;
    };
    const field = layer(true), lights = layer(false);
    gl.vertexAttrib3f(4, .949, .961, .969);   // everything else is off-white
    const send = (buf, data, use) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, use); };

    let W, H, unit, reach, speck, N = 0, home, off, vel, spring, base;   // base: the line the name stands on
    // The dots as a grid of their own: how many across and down, where the first is, how far apart,
    // which square each one is, how brightly it is lit, and what the letters cover.
    let across, down, gx, gy, gap, dotAt, heat, hidden = () => false;
    const box = el => {
        const c = canvas.getBoundingClientRect(), r = el.getBoundingClientRect();
        return [r.left - c.left, r.top - c.top, r.right - c.left, r.bottom - c.top].map(v => v * unit);
    };

    // The heading as it is broken into lines on the page.
    function lined(el) {
        const out = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), part = document.createRange(), upper = getComputedStyle(el).textTransform === 'uppercase';
        let was = -1e9;
        for (let node; node = walk.nextNode();) for (const word of node.data.matchAll(/\S+/g)) {
            part.setStart(node, word.index); part.setEnd(node, word.index + word[0].length);
            const { top, height } = part.getBoundingClientRect(), text = upper ? word[0].toUpperCase() : word[0];
            if (top > was + height / 2) { out.push(text); was = top; } else out[out.length - 1] += ' ' + text;
        }
        return out;
    }

    function build() {
        unit = Math.min(devicePixelRatio || 1, 3);
        W = canvas.clientWidth; H = canvas.clientHeight;
        const w = canvas.width = Math.round(W * unit), h = canvas.height = Math.round(H * unit);
        gl.viewport(0, 0, w, h);
        const m = document.createElement('canvas'), mc = m.getContext('2d', { willReadFrequently: true });
        const cs = getComputedStyle(h1), [left, top, , bottom] = box(h1), words = lined(h1), capitals = words.join('') === words.join('').toUpperCase();
        const font = px => { mc.font = `${cs.fontWeight} ${px}px ${cs.fontFamily}`; };
        let px = parseFloat(cs.fontSize) * unit;
        font(px);
        const cap = mc.measureText('H').actualBoundingBoxAscent;
        // Whole device pixels only, so the grid stays even. A heading in small letters has finer squares than the name.
        const normal = Math.max(4, Math.round(Math.max(2.6, Math.min(5, W / 400)) * unit)), pitch = capitals ? normal : Math.max(3, Math.min(normal, Math.floor(cap / 20)));
        const dot = pitch - Math.max(1, Math.round(pitch * .2)), every = Math.round(16 * unit / pitch), S = 3;
        speck = Math.max(1, Math.round(unit));
        reach = Math.max(46, Math.min(96, W * .062)) * unit;

        // Fit the lettering to the grid: flat tops, baselines and the left margin all land on a grid line.
        const tall = Math.round(cap / pitch);
        font(px *= tall * pitch / cap);
        const line = (bottom - top) / words.length, first = Math.round(top + line / 2 + tall * pitch / 2), lead = Math.round(line / pitch) * pitch;
        // Where the ink of each word really starts and how wide it is. Browsers report this loosely, so look at the pixels.
        const pad = Math.ceil(px / 6), deep = Math.ceil(px * 1.2), strip = pad * 2;
        const ink = words.map(word => {
            const long = mc.measureText(word).width;
            m.width = Math.ceil(long) + strip; m.height = deep;
            font(px);
            mc.fillText(word, pad, px);
            // Only the first and last few columns matter. Finds the outermost one with ink in it.
            const edge = (from, dir) => {
                const d = mc.getImageData(from, 0, strip, deep).data;
                for (let n = 0; n < strip; n++) {
                    const x = dir > 0 ? n : strip - 1 - n;
                    for (let y = 0; y < deep; y++) if (d[(y * strip + x) * 4 + 3] > 127) return from + x;
                }
                return from;
            };
            const a = edge(0, 1), b = edge(m.width - strip, -1);
            return [pad - a, b - a + 1];
        });
        const wide = Math.max(...ink.map(b => b[1])), room = w - 2 * left, fit = capitals && Math.abs(room / wide - 1) < .04 ? room / wide : 1;
        const x0 = Math.round(left) % pitch - pitch, y0 = first % pitch - pitch;
        base = first + lead * (words.length - 1);
        const cols = Math.ceil((w - x0) / pitch), rows = Math.ceil((h - y0) / pitch);

        // Draw the lettering offscreen, then read how much of each cell it covers.
        m.width = cols * S; m.height = rows * S;
        font(px);
        words.forEach((word, i) => {
            mc.setTransform(S / pitch * fit, 0, 0, S / pitch, (Math.round(left) - x0) * S / pitch, (first + lead * i - y0) * S / pitch);
            mc.fillText(word, ink[i][0], 0);
        });
        const cover = new Float32Array(cols * rows), lines = words.map((s, i) => Math.round((first + lead * i - y0) / pitch));
        const spare = capitals ? 1 : Math.ceil(tall * .5);       // small letters reach above the capitals and below the line
        const from = Math.max(0, lines[0] - tall - spare), to = Math.min(rows, lines[lines.length - 1] + spare);
        const img = mc.getImageData(0, from * S, m.width, (to - from) * S).data;
        for (let j = 0; j < (to - from) * S; j++) for (let i = 0; i < cols * S; i++) cover[(from + (j / S | 0)) * cols + (i / S | 0)] += img[(j * cols * S + i) * 4 + 3] / (S * S * 255);

        const g = 14 * unit;
        const text = [...document.querySelectorAll('.nav a, .links li:not([hidden]), .top p, .actions a')].map(box);
        const gi = Math.round((Math.round(left) - x0) / pitch) % every, gj = Math.round((first - y0) / pitch) % every;
        // Straight edges snap to whole cells and stay crisp. On curves and diagonals,
        // cells the letter only partly covers are dimmer, which keeps them smooth.
        const like = (k, d) => Math.abs((cover[k + d] || 0) - cover[k]) < .06;
        const flat = (k, d) => like(k, d) && (like(k, -d) || like(k, 2 * d)) || like(k, -d) && like(k, -2 * d);
        const shade = k => {
            const c = cover[k], row = k / cols | 0;
            // Round letters dip slightly past the line. On a grid that reads as a stray row, so trim it.
            if (!c || capitals && !lines.some(b => row < b && row >= b - tall)) return 0;
            if (flat(k, 1) || flat(k, cols)) return c >= .5 ? 1 : 0;
            const e = Math.max(0, Math.min(1, (c - .22) / .6)), a = e * e * (3 - 2 * e);
            return a > .2 ? a : 0;
        };
        const data = [], put = (i, j, size, a, lit) => data.push(x0 + i * pitch + size / 2, y0 + j * pitch + size / 2, size, a, lit, Math.random(), Math.random(), .001 + Math.random());
        across = Math.ceil((cols - gi) / every); down = Math.ceil((rows - gj) / every);
        gx = x0 + gi * pitch + speck / 2; gy = y0 + gj * pitch + speck / 2; gap = every * pitch;
        // Where the page goes on below the canvas, its own background continues the grid.
        for (const [k, v] of Object.entries({ x: gx - speck / 2, y: gy - speck / 2, gap, dot: speck })) root.style.setProperty('--grid-' + k, v / unit + 'px');
        dotAt = new Int32Array(across * down).fill(-1); heat = new Float32Array(across * down);
        hidden = (x, y) => cover[Math.floor((y - y0) / pitch) * cols + Math.floor((x - x0) / pitch)] > .2;
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
            const at = j * cols + i, c = cover[at], c1 = shade(at);
            if (c1) { put(i, j, dot, (.9 + Math.random() * .1) * c1, 0); continue; }
            if (i % every !== gi || j % every !== gj) continue;
            const x = x0 + i * pitch, y = y0 + j * pitch;
            // The grid runs on behind everything. Dots only step aside for the letters of the name.
            if ([-1, 0, 1].some(q => cover[at + q] || cover[at + q * cols])) continue;
            const behind = text.some(k => x > k[0] - g / 2 && x < k[2] + g / 2 && y > k[1] && y < k[3]);
            dotAt[(j - gj) / every * across + (i - gi) / every] = data.length / 8;
            put(i, j, speck, .3, behind ? .4 : 1);   // under text they glow less, so it stays easy to read
        }
        N = field.count = data.length / 8;
        home = new Float32Array(N * 2); off = new Float32Array(N * 2); vel = new Float32Array(N * 2); spring = new Float32Array(N);
        for (let i = 0; i < N; i++) {
            home[i * 2] = data[i * 8]; home[i * 2 + 1] = data[i * 8 + 1];
            spring[i] = 34 + 44 * Math.random();   // uneven, so a disturbed edge frays instead of moving as a sheet
        }
        send(field.buf, new Float32Array(data), gl.STATIC_DRAW);
        send(field.off, off, gl.DYNAMIC_DRAW);
        logos.place();
    }

    // Send a signal out from the dot nearest to a point. It runs along the grid and now and then turns a corner.
    function launch(x, y, dx, dy, far) {
        const a = Math.round((x - gx) / gap), b = Math.round((y - gy) / gap);
        if (signals.length < 18 && a >= 0 && b >= 0 && a < across && b < down) signals.push({ a, b, dx, dy, u: 0, far, path: [[a, b]], pace: 28 + 14 * Math.random() });
    }
    const pick = (a, b) => a + (b - a) * Math.random(), side = () => Math.random() < .5 ? 1 : -1;

    let lean = [0, 0, 0], drift = 0;       // how the phone has turned since the last picture: across, down, round
    let mouse = null, hand = null, glow = { x: 0, y: 0, s: 0 }, signals = [], walked = 0, opening = 0, pulses = [], clock = 0, last = 0, running = false, awake = false;

    // One small slice of time for every square. Returns whether any is still moving.
    function step(dt, from, to, tilt) {
        const mx = to ? to.x - from.x : 0, my = to ? to.y - from.y : 0, len = Math.hypot(mx, my);
        const soft = len ? 1 / (1 + len / (reach * .35)) : 0, r2 = reach * reach, far = r2 * 5;
        const rings = pulses.map(p => ({ x: p.x, y: p.y, front: (1 - (1 - p.age) ** 2) * 640 * unit, push: 5200 * unit * p.power * (1 - p.age) ** 1.6 * dt }));
        const band = 44 * unit, wave = 120 * unit, cx = canvas.width / 2, cy = canvas.height / 2;
        let moving = false;
        for (let i = 0; i < N; i++) {
            const a = i * 2, b = a + 1, hx = home[a], hy = home[b];
            let vx = vel[a], vy = vel[b], ox = off[a], oy = off[b];
            if (len) {
                // Distance to the path the pointer took, not just to where it ended up.
                const x = hx + ox * .5 - from.x, y = hy + oy * .5 - from.y;
                const u = Math.max(0, Math.min(1, (x * mx + y * my) / (len * len))), dx = x - mx * u, dy = y - my * u, d2 = dx * dx + dy * dy;
                if (d2 < far) {
                    const f = Math.exp(-d2 / r2) * soft, d = Math.sqrt(d2) + 1;
                    vx += (mx * 6.4 + dx / d * len * 4.6) * f;
                    vy += (my * 6.4 + dy / d * len * 4.6) * f;
                }
            }
            if (tilt) {
                // Some places are looser than others and give way a little to the side, so the squares stream instead of moving as a sheet.
                const s = Math.sin(hx / wave + drift), give = .8 + .5 * Math.sin(hy / wave - drift * .7 + s), aside = .45 * s;
                const x = tilt[0] - (hy - cy) * tilt[2], y = tilt[1] + (hx - cx) * tilt[2], f = 6.4 / (1 + Math.hypot(x, y) / (reach * .35));
                vx += (x * give - y * aside) * f; vy += (y * give + x * aside) * f;
            }
            for (let r = 0; r < rings.length; r++) {
                const p = rings[r], dx = hx - p.x, dy = hy - p.y, d = Math.hypot(dx, dy) + 1, z = (d - p.front) / band;
                if (z > -2.5 && z < 2.5) { const f = Math.exp(-z * z) * p.push / d; vx += dx * f; vy += dy * f; }
            }
            if (vx || vy || ox || oy) {
                const k = spring[i], c = 1.5 * Math.sqrt(k);   // just short of fully damped, for a slight settle
                vx += (-k * ox - c * vx) * dt; vy += (-k * oy - c * vy) * dt;
                ox += vx * dt; oy += vy * dt;
                if (Math.abs(ox) + Math.abs(oy) < .04 && Math.abs(vx) + Math.abs(vy) < 1) ox = oy = vx = vy = 0;
                else moving = true;
                vel[a] = vx; vel[b] = vy; off[a] = ox; off[b] = oy;
            }
        }
        return moving;
    }

    function frame(now) {
        const dt = Math.min(.05, last ? (now - last) / 1000 : 0), n = Math.max(1, Math.round(dt / STEP));
        last = now; clock += dt;
        let moving = logos.step(dt) || clock < INTRO, stirred = false;
        const tilt = lean.some(v => v) && lean.map(v => v / n);
        lean = [0, 0, 0]; drift += dt * .4;

        for (let s = 0; s < n; s++) {
            let from = hand;
            if (mouse) {
                // The hand trails the pointer slightly, which rounds off jerky input.
                if (!hand) from = hand = { ...mouse };
                const e = 1 - Math.exp(-dt / n / .035);
                hand = { x: hand.x + (mouse.x - hand.x) * e, y: hand.y + (mouse.y - hand.y) * e };
                if (Math.hypot(mouse.x - hand.x, mouse.y - hand.y) > .5) moving = true;
            } else hand = from = null;
            for (const p of pulses) p.age += dt / n / 1.2;
            pulses = pulses.filter(p => p.age < 1);
            stirred = step(dt / n, from, hand, tilt);
        }

        // A few signals cross the grid while the name forms.
        while (opening < 7 && clock > .5 + opening * .28) {
            if (opening++ % 2) launch(pick(gx, canvas.width), gy, 0, 1, pick(26, 44));
            else launch(gx, pick(gy, canvas.height), 1, 0, pick(34, 56));
        }
        if (hand) { glow.x = hand.x; glow.y = hand.y; }
        const to = hand ? 1 : 0;
        glow.s += (to - glow.s) * (1 - Math.exp(-dt / .16));
        if (Math.abs(to - glow.s) > .01) moving = true;
        else glow.s = to;

        const cool = Math.exp(-dt / .34);
        for (let i = 0; i < heat.length; i++) if (heat[i]) heat[i] = heat[i] < .02 ? 0 : heat[i] * cool;
        for (const s of signals) {
            s.u += s.pace * dt;
            while (s.u >= 1 && s.far > 0) {
                if (s.a >= 0 && s.b >= 0 && s.a < across && s.b < down) heat[s.b * across + s.a] = 1;
                s.a += s.dx; s.b += s.dy; s.u--; s.far--;
                s.path.push([s.a, s.b]);
                if (s.a < 0 || s.b < 0 || s.a >= across || s.b >= down) s.far = 0;
                else if (Math.random() < .13) [s.dx, s.dy] = side() > 0 ? [s.dy, s.dx] : [-s.dy, -s.dx];
            }
        }
        // One that has arrived waits for its tail to run in behind it.
        signals = signals.filter(s => s.far > 0 || s.u < TAIL);
        if (signals.length || heat.some(h => h)) moving = true;
        if (stirred || awake) send(field.off, off, gl.DYNAMIC_DRAW);
        awake = stirred;
        draw();
        return moving || stirred || pulses.length > 0;
    }

    function draw() {
        const data = [], put = (x, y, size, a) => data.push(x, y, size, a, 0, 0, 0, 0);
        for (let i = 0; i < heat.length; i++) if (heat[i] && dotAt[i] >= 0) {
            const k = dotAt[i] * 2;
            put(home[k] + off[k], home[k + 1] + off[k + 1], speck + heat[i] * 1.6 * unit, heat[i]);
        }
        // Each signal is a bright head and a fine tail, drawn back along the path it took.
        for (const s of signals) {
            const done = s.far <= 0, last = s.path.length - 1, head = done ? last : last + s.u, end = Math.max(0, last + s.u - TAIL);
            for (let d = head; d >= end; d -= .25) {
                const n = Math.min(last, Math.floor(d)), f = d - n, [a, b] = s.path[n], [c, e] = s.path[n + 1] || [a + s.dx, b + s.dy];
                const x = gx + (a + (c - a) * f) * gap, y = gy + (b + (e - b) * f) * gap;
                if (hidden(x, y)) continue;
                const k = (d - last - s.u + TAIL) / TAIL;
                if (d === head && !done) put(x, y, 4 * unit, 1);
                else put(x, y, (1 + k) * unit, .75 * k * k);
            }
        }
        lights.count = data.length / 8;
        send(lights.buf, new Float32Array(data), gl.DYNAMIC_DRAW);
        gl.uniform2f(uni.res, canvas.width, canvas.height);
        gl.uniform1f(uni.t, clock); gl.uniform1f(uni.unit, unit); gl.uniform3f(uni.glow, glow.x, glow.y, glow.s);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        for (const l of [field, lights, ...logos.layers]) { gl.bindVertexArray(l.vao); gl.drawArrays(gl.POINTS, 0, l.count); }
    }

    function run() {
        if (running || still) return;
        running = true; last = 0;
        requestAnimationFrame(function next(now) {
            if (frame(now)) requestAnimationFrame(next);
            else running = false;
        });
    }
    const settle = () => { clock = INTRO + 1; opening = 7; pulses = []; signals = []; glow.s = 0; draw(); };

    // The logos of the links. The squares of a word break up, take the logo's colours and fly to where it belongs. Where one lands,
    // that piece of the owner's own picture appears, so the real logo is put together square by square. It is never drawn in
    // squares, because the owners don't allow it to be altered. Dark squares fly ahead and cover the dots of the page where the logo
    // will be. Afterwards it all comes apart into the word again. With a mouse the logo takes
    // the place of the word. A finger would cover it there, so for a finger it is just above.
    const logos = (() => {
        const TRAVEL = .6, LATE = .28;   // seconds: a square's way, and how much later the last one leaves
        const finger = matchMedia('(pointer: coarse)').matches, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
        const list = document.querySelector('.links'), loading = [document.fonts.load(`20px 'Aria Pixel'`).catch(() => {}), document.fonts.ready];
        const marks = [...list.querySelectorAll('li:not([hidden]) [data-logo]')].map(el => {
            const img = new Image(), part = document.createElement('canvas'), m = { el, img, part, whole: document.createElement('canvas'), ok: false, wide: 1, cells: [], letters: [], ground: [] };
            loading.push(new Promise(done => { img.onload = () => { m.ok = true; done(); }; img.onerror = done; }));
            img.src = el.dataset.logo; img.alt = ''; img.className = part.className = 'mark';
            canvas.after(part, img);
            return m;
        });
        let ready = false, above = false;

        // Where the pictures go, and how each is made of squares: x, y, size, alpha, red, green, blue.
        function place() {
            if (!ready) return;
            const square = parseFloat(getComputedStyle(marks[0].el).fontSize) / 10 * unit, dot = square < 3.5 ? square : square - 1, S = 4;
            for (const m of marks) {
                const text = document.createRange();
                text.selectNodeContents(m.el);
                m.word = box(text);
                m.wide = m.img.naturalWidth / m.img.naturalHeight || 1;
            }
            // They are all equally tall, each keeps its own proportions, and their squares are as big as the letters'. The shortest
            // word sets the size: in the row its logo is as wide as the word. Above the row it may also take half of the gap to
            // the next word, no more, so that it stays clear of that one. A word ends in an empty column, which doesn't count.
            const first = Math.min(...marks.map(m => m.word[0])), last = Math.max(...marks.map(m => m.word[2])) - square;
            const short = Math.min(...marks.map(m => m.word[2] - m.word[0])) - square, between = Math.min(...marks.slice(1).map((m, i) => m.word[0] - marks[i].word[2] + square).filter(v => v > 0));
            const large = Math.min(short + (between < 1e4 ? between / 2 : 0), 72 * unit), foot = Math.min(...marks.map(m => box(m.el)[1])) - 18 * unit;
            above = finger && foot - base >= large * 7 / 6;                                    // a sixth of its size stays clear below the name
            const n = Math.floor((above ? large : short) / square + .01), size = n * square;
            for (const m of marks) {
                const cols = Math.round(n * m.wide), wide = Math.ceil(size * m.wide - .01), [l, t, r, b] = m.word, y = Math.round(above ? foot - size : (t + b - size) / 2);
                // How much of each cell the picture covers, and in which colour.
                const c = document.createElement('canvas'), cc = c.getContext('2d', { willReadFrequently: true }), sum = new Float32Array(cols * n * 4);
                c.width = cols * S; c.height = n * S;
                let d = null;
                try { cc.drawImage(m.img, 0, 0, wide / square * S, n * S); d = cc.getImageData(0, 0, cols * S, n * S).data; } catch { /* it can't be read: then it shows without squares */ }
                for (let j = 0; d && j < n * S; j++) for (let i = 0; i < cols * S; i++) {
                    const o = (j * cols * S + i) * 4, q = ((j / S | 0) * cols + (i / S | 0)) * 4, a = d[o + 3] / 255;
                    for (let v = 0; v < 3; v++) sum[q + v] += d[o + v] / 255 * a;
                    sum[q + 3] += a;
                }
                // Centred on the word, as far as the margins allow, by its body. A small sign beside it, like the one LinkedIn's has, doesn't count.
                const body = [...Array(cols).keys()].filter(i => { let a = 0; for (let j = 0; j < n; j++) a += sum[(j * cols + i) * 4 + 3]; return a > .15 * n * S * S; });
                const middle = body.length ? (body[0] + body[body.length - 1] + 1) / 2 * square : wide / 2, x = Math.round(clamp((l + r - square) / 2 - middle, first, last - wide));
                for (const v of [m.img, m.part]) Object.assign(v.style, { left: x / unit + 'px', top: y / unit + 'px', width: wide / unit + 'px', height: size / unit + 'px' });
                // The picture as large as it is shown, to take the pieces from.
                m.x = x; m.y = y;
                for (const v of [m.whole, m.part]) { v.width = Math.round(wide); v.height = Math.round(size); }
                const real = Math.min(wide / m.wide, size), whole = m.whole.getContext('2d');
                whole.imageSmoothingQuality = 'high';
                try { whole.drawImage(m.img, (wide - real * m.wide) / 2, (size - real) / 2, real * m.wide, real); } catch { /* as above */ }
                m.cells = [];
                for (let q = 0; q < cols * n; q++) {
                    const a = sum[q * 4 + 3], full = Math.sqrt(a / (S * S));
                    if (full > .1) m.cells.push([x + q % cols * square + dot / 2, y + (q / cols | 0) * square + dot / 2, dot, full, sum[q * 4] / a, sum[q * 4 + 1] / a, sum[q * 4 + 2] / a]);
                }
                // The ground that is cleared for it: what its body encloses. The dots around it stay, except those that touch it and would
                // stick out from behind its edge. A dot stays whole or goes whole.
                const ink = (i, j) => sum[(j * cols + i) * 4 + 3] > .1 * S * S, solid = i => i >= body[0] && i <= body[body.length - 1];
                const span = (count, long, at) => [...Array(count).keys()].map(a => { let lo = 1e9, hi = -1; for (let b = 0; b < long; b++) if (at(a, b)) { lo = Math.min(lo, b); hi = b; } return [lo, hi]; });
                const level = span(n, cols, (j, i) => solid(i) && ink(i, j)), upright = span(cols, n, (i, j) => solid(i) && ink(i, j));
                const dark = (cx, cy, side) => m.ground.push([cx, cy, side, 1, .027, .035, .047]);
                m.ground = [];
                for (let j = 0; j < n; j++) for (let i = 0; i < cols; i++) if (ink(i, j) || i >= level[j][0] && i <= level[j][1] || j >= upright[i][0] && j <= upright[i][1]) dark(x + (i + .5) * square, y + (j + .5) * square, square);
                const cells = m.ground.slice(), touch = square / 2 + speck / 2 + 1.5 * unit;     // dots grow a little near the finger
                for (let j = Math.floor((y - gy) / gap); j <= (y + size - gy) / gap + 1; j++) for (let i = Math.floor((x - gx) / gap); i <= (x + wide - gx) / gap + 1; i++) {
                    const cx = gx + i * gap, cy = gy + j * gap;
                    if (cells.some(q => Math.abs(q[0] - cx) < touch && Math.abs(q[1] - cy) < touch)) dark(cx, cy, speck + 3 * unit);
                }
                // The squares of the word, read off its font: ten to the em, seven to a capital, which stands in the middle of its line.
                const long = Math.round((r - l) / square), top = Math.round((t + b) / 2 - 3.5 * square);
                c.width = long * 5; c.height = 45;
                cc.font = `50px 'Aria Pixel'`; cc.fillText(m.el.textContent, 0, 35);
                const f = cc.getImageData(0, 0, long * 5, 45).data;
                m.letters = [];
                for (let j = 0; j < 9; j++) for (let i = 0; i < long; i++)
                    if (f[((j * 5 + 3) * long * 5 + i * 5 + 1) * 4 + 3] > 127) m.letters.push([l + i * square + dot / 2, top + (j + 1) * square - dot / 2, dot, 1, .949, .961, .969]);
                // Dealt out from left to right, so that the streams don't cross.
                for (const v of ['cells', 'letters']) m[v] = m[v].map(q => [q[0] + Math.random() * 12 * unit, q]).sort((a, b) => a[0] - b[0]).map(q => q[1]);
            }
            for (const m of marks) m.cell = Math.round(square);
            for (const f of flocks) f.settle(size);
        }

        const hash = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
        const noise = (x, y) => {
            const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j);
            return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
        };

        // The squares of one link: first the dark ones, then those of the letters and the logo.
        function flock(m) {
            const swarm = layer(false, true), pieces = m.part.getContext('2d');
            let D = 0, P = 0, wild = 0, now, from, to, chance, late, first, down, shown = false, settled = false, busy = false, t = 0;

            // Spreads the squares over the letters or the logo. Where there are more squares than cells, the rest hide behind others.
            function deal(into, cells, seen) {
                for (let i = D, was = -1; i < P; i++) {
                    const n = Math.floor((i - D) * cells.length / (P - D));
                    into.set(cells[n], i * 7);
                    if (n === was) into[i * 7 + 3] = 0;
                    if (seen) seen[i] = n !== was;
                    was = n;
                }
                // The dark ones come out of the word and go out there again.
                for (let i = 0; i < D; i++) {
                    into.set(m.ground[i], i * 7);
                    if (cells === m.letters) { const l = m.letters[Math.floor(chance[i * 3] * m.letters.length)]; into[i * 7] = l[0]; into[i * 7 + 1] = l[1]; into[i * 7 + 3] = 0; }
                }
            }
            // The piece of the picture in the place of square i, there or gone.
            function piece(i, there) {
                const [x, y, dot] = m.cells[Math.floor((i - D) * m.cells.length / (P - D))], at = [Math.round(x - dot / 2 - m.x), Math.round(y - dot / 2 - m.y), m.cell, m.cell];
                pieces.clearRect(...at);
                if (there) pieces.drawImage(m.whole, ...at, ...at);
                down[i] = there;
            }
            function upload(count) {
                const data = new Float32Array(P * 8), tint = new Float32Array(P * 3);
                for (let i = 0; i < P; i++) {
                    data.set([now[i * 7], now[i * 7 + 1], now[i * 7 + 2], down[i] ? 0 : now[i * 7 + 3]], i * 8);
                    tint.set([now[i * 7 + 4], now[i * 7 + 5], now[i * 7 + 6]], i * 3);
                }
                send(swarm.buf, data, gl.DYNAMIC_DRAW); send(swarm.tint, tint, gl.DYNAMIC_DRAW);
                swarm.count = count;
            }
            // As it is once everything has arrived: either the picture or the word.
            function settle(size = wild) {
                const plain = !m.cells.length || !m.letters.length;
                wild = size;                                 // larger logos have wider currents
                D = plain ? 0 : m.ground.length; P = plain ? 0 : D + Math.max(m.cells.length, m.letters.length);
                now = new Float32Array(P * 7); from = new Float32Array(P * 7); to = new Float32Array(P * 7);
                chance = Float32Array.from({ length: P * 3 }, Math.random); late = new Float32Array(P);
                first = new Uint8Array(P); down = new Uint8Array(P);
                busy = false; swarm.count = 0; settled = shown;
                m.img.classList.toggle('on', shown); m.part.classList.remove('on');
                m.el.classList.toggle('gone', shown);
                if (plain) return;
                deal(to, m.cells, first);
                // It builds up in one sweep, from the lower left to the upper right, a little uneven like the name when the page opens.
                for (let i = 0; i < P; i++) late[i] = .72 * clamp(.62 * (to[i * 7] - m.x) / size + .38 * (1 - (to[i * 7 + 1] - m.y) / size), 0, 1) + .28 * chance[i * 3 + 2];
                if (shown) { for (let i = D; i < P; i++) if (first[i]) piece(i, true); now.set(to); upload(D); }
            }
            function show(yes) {
                if (yes === shown || yes && !m.ok) return;
                shown = yes;
                if (still || !P) { settle(); return draw(); }
                if (settled) deal(now, m.cells);             // the picture comes apart
                else if (!busy) deal(now, m.letters);        // or the word does
                m.img.classList.remove('on'); m.part.classList.add('on'); m.el.classList.add('gone');
                from.set(now); deal(to, yes ? m.cells : m.letters);
                settled = false; busy = true; t = 0; run();
            }
            function step(dt) {
                if (!busy) return false;
                t += dt;
                const done = t >= TRAVEL + LATE;
                for (let i = 0; i < P; i++) {
                    // The dark ones are ahead when the logo comes, and the last to leave when it goes.
                    const o = i * 7, wait = i < D && !shown ? .14 : 0, way = i >= D ? TRAVEL : shown ? .4 : .44;
                    const k = done ? 1 : clamp((t - wait - late[i] * LATE) / way, 0, 1), go = smooth(k * 1.25);
                    for (let v = 0; v < 7; v++) now[o + v] = from[o + v] + (to[o + v] - from[o + v]) * go;
                    // They ride the same currents as the squares of the name do when the page opens.
                    const away = (1 - k) ** 3 * smooth(k / .32) * 1.9, dir = noise(to[o] / (210 * unit), to[o + 1] / (210 * unit)) * 12.6 + chance[i * 3] * .9 + away * 1.5, out = away * (.25 + .85 * chance[i * 3 + 1]) * wild;
                    now[o] += Math.cos(dir) * out; now[o + 1] += Math.sin(dir) * out;
                    if (first[i] && (shown ? !down[i] && k > .82 : down[i] && k > 0)) piece(i, shown);
                }
                upload(P);
                if (done) {
                    busy = false; settled = shown; swarm.count = shown ? D : 0;       // the dark ones stay as long as the logo does
                    m.img.classList.toggle('on', shown); m.part.classList.remove('on');       // the whole picture in place of its pieces
                    if (!shown) m.el.classList.remove('gone');
                }
                return true;
            }
            return { m, swarm, show, step, settle };
        }
        const flocks = marks.map(flock);
        let shown = null;                    // the link whose logo is out, or on its way
        const show = m => { shown = m; if (ready) for (const f of flocks) f.show(f.m === m); };
        const step = dt => flocks.map(f => f.step(dt)).some(v => v);

        // A mouse or the keyboard shows a logo while the link is pointed at or focused. The wait bridges the gap to the next link.
        let leaving = 0, over = null, press = null, opening = 0, through = false;
        const see = m => { clearTimeout(leaving); show(m); }, leave = wait => { clearTimeout(leaving); leaving = setTimeout(show, wait, null); };
        for (const m of marks) {
            m.el.draggable = false;
            m.el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { over = m; see(m); } });
            m.el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { over = null; leave(160); } });
            m.el.addEventListener('focus', () => { if (m.el.matches(':focus-visible')) see(m); });
            m.el.addEventListener('blur', () => { if (!press && over !== m && shown === m) leave(160); });
            // A finger shows it at once. Holding only looks, and sliding along the row goes from logo to logo.
            m.el.addEventListener('pointerdown', e => {
                if (e.pointerType === 'mouse') return;
                clearTimeout(opening);
                press = { id: e.pointerId, m, at: e.timeStamp, look: false }; see(m);
            });
            m.el.addEventListener('contextmenu', e => { if (press) e.preventDefault(); });
        }
        addEventListener('pointermove', e => {
            if (!press || press.id !== e.pointerId) return;
            const gaps = marks.map(m => { const r = m.el.getBoundingClientRect(); return Math.max(r.left - e.clientX, e.clientX - r.right, 0) + 4 * Math.max(r.top - e.clientY, e.clientY - r.bottom, 0); });
            const near = marks[gaps.indexOf(Math.min(...gaps))];
            if (near !== press.m) { press.m = near; press.look = true; see(near); }
        }, { passive: true });
        let last = null;                     // the touch that has just ended: the click it causes comes after it
        const lift = e => {
            if (!press || press.id !== e.pointerId) return;
            last = { look: press.look || e.timeStamp - press.at > 350 || e.type === 'pointercancel', at: e.timeStamp };
            press = null;
            leave(!last.look ? 2600 : above ? 120 : 1000);         // where the finger was in the way, leave a moment to see it
        };
        addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
        // A quick tap lets the logo finish, then opens the link. Safari counts that as the visitor's own doing for one second.
        list.addEventListener('click', e => {
            const m = marks.find(m => m.el.contains(e.target)), touch = last && e.timeStamp - last.at < 700 && last;
            if (!m || through || !touch) return;
            last = null;
            if (!touch.look && still) return;
            e.preventDefault(); e.stopPropagation();
            if (!touch.look) opening = setTimeout(() => { through = true; m.el.click(); through = false; }, 800);
        }, true);
        addEventListener('pageshow', e => { if (e.persisted) { clearTimeout(leaving); show(null); } });

        Promise.all(loading).then(() => { ready = marks.length > 0; if (W) place(); });
        return { place, step, layers: flocks.map(f => f.swarm) };
    })();

    // Both fonts first: the text around the heading decides how tall the field is.
    await Promise.all([`800 100px 'Saira Expanded'`, `20px 'Aria Pixel'`].map(f => document.fonts.load(f).catch(() => {})));
    // The canvas can have no size for a moment, for example in a tab that opens in the background.
    while (!canvas.clientWidth || !canvas.clientHeight) await new Promise(r => setTimeout(r, 100));
    await new Promise(r => setTimeout(r));   // let the page breathe between setup steps
    build();
    // When the page fits the screen there is nothing to scroll, so a finger can stir in any direction.
    const touch = () => { canvas.style.touchAction = root.scrollHeight > innerHeight + 1 ? '' : 'pinch-zoom'; };
    touch();
    const refit = () => {
        if (!canvas.clientWidth || !canvas.clientHeight) return;
        if (canvas.clientWidth === W && canvas.clientHeight === H && Math.min(devicePixelRatio || 1, 3) === unit) return;
        build(); settle(); touch();
    };
    new ResizeObserver(refit).observe(canvas);
    // Moving the window to a sharper screen changes the pixels but not the size.
    (function watch() { matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => { refit(); watch(); }, { once: true }); })();
    if (still) return settle();
    run();

    // Further down a longer page the pointer leaves the squares alone.
    const beyond = e => e.clientY > canvas.getBoundingClientRect().bottom + 80;
    const at = e => { const c = canvas.getBoundingClientRect(); return { x: (e.clientX - c.left) * unit, y: (e.clientY - c.top) * unit }; };
    addEventListener('pointermove', e => {
        if (beyond(e)) { if (mouse) { mouse = null; run(); } return; }
        const p = at(e), mx = mouse ? p.x - mouse.x : 0, my = mouse ? p.y - mouse.y : 0;
        mouse = p;
        // Moving sets a signal off every so often, ahead or to one side.
        if ((walked += Math.hypot(mx, my)) > 150 * unit) {
            walked = 0;
            const flat = Math.abs(mx) > Math.abs(my) === Math.random() < .6;
            launch(p.x, p.y, flat ? Math.sign(mx) || side() : 0, flat ? 0 : Math.sign(my) || side(), pick(12, 30));
        }
        run();
    }, { passive: true });
    addEventListener('pointerdown', e => {
        if (beyond(e)) return;
        mouse = at(e);
        if (pulses.length < 6) {
            pulses.push({ ...mouse, age: 0, power: 1 });
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) launch(mouse.x + dy * gap * 2, mouse.y + dx * gap * 2, dx, dy, pick(16, 34));
        }
        run();
    }, { passive: true });
    // A phone that is tilted or turned stirs the squares the way a swipe does: they slide downhill, then glide home.
    // The sensor gives three angles that jump about when the phone is upright, so compare whole orientations instead.
    (() => {
        const Sensor = window.DeviceOrientationEvent, D = Math.PI / 180;
        if (!Sensor || !matchMedia('(pointer: coarse)').matches) return;
        let was = null, at = 0, pace = [0, 0, 0], gone = 0;
        const feel = e => {
            if (canvas.getBoundingClientRect().bottom < 0) { was = null; return; }       // scrolled out of sight
            if (e.beta === null || e.gamma === null) return;               // a computer without the sensor
            const [a, b, c] = [e.alpha || 0, e.beta, e.gamma].map(v => v * D), [ca, sa, cb, sb, cc, sc] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c)];
            const now = [ca * cc - sa * sb * sc, -cb * sa, cc * sa * sb + ca * sc, cc * sa + ca * sb * sc, ca * cb, sa * sc - ca * cc * sb, -cb * sc, sb, cb * cc];
            const dt = (e.timeStamp - at) / 1000, old = was;
            was = now; at = e.timeStamp;
            if (!old || dt <= 0 || dt > .3) { pace = [0, 0, 0]; return; }
            // The turn from the last reading to this one, about the phone's own three axes.
            const m = (i, j) => old[i] * now[j] + old[i + 3] * now[j + 3] + old[i + 6] * now[j + 6];
            const turned = [(m(2, 1) - m(1, 2)) / 2, (m(0, 2) - m(2, 0)) / 2, (m(1, 0) - m(0, 1)) / 2], soft = 1 - Math.exp(-dt / .05);
            pace = pace.map((v, i) => v + (turned[i] / dt - v) * soft);
            // A hand is never quite still. Below a few degrees a second nothing moves, so the page can come to rest.
            const speed = Math.hypot(...pace) / D, much = Math.max(0, Math.min(1, (speed - 7) / 12)) * dt;
            if (!much) return;
            const q = (screen.orientation ? screen.orientation.angle : window.orientation || 0) * D, x = pace[0] * Math.cos(q) - pace[1] * Math.sin(q), y = pace[0] * Math.sin(q) + pace[1] * Math.cos(q);
            const go = [y * 300 * unit * much, x * 300 * unit * much, pace[2] * .9 * much];
            lean = lean.map((v, i) => v + go[i]);
            // Now and then the movement sends a signal off across the grid.
            if ((gone += Math.hypot(go[0], go[1])) > 90 * unit) {
                gone = 0;
                const across = Math.abs(go[0]) > Math.abs(go[1]);
                launch(pick(0, canvas.width), pick(0, canvas.height), across ? Math.sign(go[0]) : 0, across ? 0 : Math.sign(go[1]), pick(12, 30));
            }
            run();
        };
        // Android just starts. An iPhone has to ask its owner, and lets a page put the question only when it is touched,
        // so the first touch that isn't on a link does. Whoever says no is left alone for a month.
        const refused = () => { try { return Date.now() - localStorage.getItem('tilt-no') < 30 * 864e5; } catch { return false; } };
        const refuse = () => { try { localStorage.setItem('tilt-no', Date.now()); } catch { /* private window */ } };
        const ask = async () => {
            const answer = await (Sensor.requestPermission?.() ?? 'granted');
            if (answer === 'granted') addEventListener('deviceorientation', feel);
            return answer;
        };
        const listen = on => { for (const type of ['touchend', 'click']) (on ? addEventListener : removeEventListener)(type, touched); };
        const touched = e => {
            if (e.target.closest('a, button')) return;
            listen(false);
            ask().then(answer => { if (answer === 'denied') refuse(); }, () => listen(true));       // it didn't count as a touch: the next one may
        };
        const later = answer => { if (answer !== 'granted' && !refused()) listen(true); };
        ask().then(later, later);
    })();
    const leave = () => { mouse = null; };
    root.addEventListener('pointerleave', leave);
    addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') leave(); });
    addEventListener('pointercancel', leave);
})();
