// The field of the home page and of the top of the Work page, drawn with WebGL. The heading is one sharp drawing, cut into
// thousands of small squares. They stream into place on load and close up into smooth letters. After that each square has
// momentum and a spring: moving the pointer breaks them out and drags them along, a click sends out a ring, and they glide home.
// Tilting or turning a phone stirs all of them at once, as a swipe does, and the words of the links with them.
// Behind the letters is a grid of dots. They glow around the pointer, and small signals
// run along them, turning corners, cutting across diagonally and passing behind the letters.
// Pointing at a link at the bottom, or touching it, turns its word into its logo and sends currents out along the grid.
// Nothing runs once everything is at rest.
(async () => {
    const root = document.documentElement, canvas = document.querySelector('canvas'), h1 = document.querySelector('h1');
    const gl = canvas.getContext('webgl2', { antialias: false });
    const giveUp = () => { root.classList.remove('js'); canvas.hidden = true; };   // shows the plain heading
    // A high-contrast theme brings its own colours, which a canvas doesn't follow: the name would be white on white.
    const contrast = matchMedia('(forced-colors: active)');
    if (!gl || contrast.matches) return giveUp();
    canvas.addEventListener('webglcontextlost', giveUp);
    contrast.addEventListener('change', giveUp);          // switched on while the page is open

    const INTRO = 2.7, TAIL = 11, STEP = 1 / 60;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

    const VERT = `#version 300 es
    precision highp float;
    layout(location=0) in vec2 home;   // resting centre, device pixels
    layout(location=1) in vec3 look;   // size, alpha, how much it glows near the pointer (-1: it carries a piece of the heading)
    layout(location=2) in vec3 seed;   // all zero for squares that skip the intro
    layout(location=3) in vec2 off;    // how far it is from home right now
    layout(location=4) in vec3 tint;   // its colour
    uniform vec2 res;
    uniform float t, unit;             // seconds, device pixels per CSS pixel
    uniform vec3 glow;                 // pointer x, y, strength
    uniform float whole;               // how much larger a piece of the heading is at rest, so that they close up
    out vec2 from; out float piece;
    out vec2 centre; out vec2 turn; out float half_; out float alpha; out vec3 ink;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }
    void main() {
        vec2 p = home + off, near = (home - glow.xy) / (150. * unit); float size = look.x, a = look.y;
        from = home; piece = look.z < 0. ? 1. : 0.;
        float lit = max(look.z, 0.) * glow.z * exp(-dot(near, near));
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
        if (piece > .5) size *= mix(whole, 1., clamp(max(away * 9., length(off) / (2.5 * unit)), 0., 1.));
        centre = p; turn = vec2(cos(spin), sin(spin)); half_ = size * .5; alpha = a; ink = tint;
        gl_Position = vec4(p / res * vec2(2, -2) + vec2(-1, 1), 0, 1);
        gl_PointSize = ceil(size * (abs(turn.x) + abs(turn.y))) + 2.;
    }`;
    // Edges are blended by hand, so squares glide between pixels and are razor sharp at rest.
    const FRAG = `#version 300 es
    precision highp float;
    in vec2 centre; in vec2 turn; in float half_; in float alpha; in vec3 ink; in vec2 from; in float piece;
    uniform sampler2D heading; uniform vec2 res; out vec4 colour;
    void main() {
        vec2 q = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) - centre;
        q = vec2(q.x * turn.x + q.y * turn.y, q.y * turn.x - q.x * turn.y);
        vec2 d = clamp(half_ + .5 - abs(q), 0., 1.);
        float a = d.x * d.y * alpha;
        if (piece > .5) a *= texture(heading, (from + q) / res).a;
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
    for (const n of ['res', 't', 'unit', 'glow', 'whole']) uni[n] = gl.getUniformLocation(prog, n);

    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());        // the heading, as sharp as the screen can show it
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    let whole = 1, lettering;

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
    const WHITE = [.949, .961, .969];         // everything without a colour of its own
    const send = (buf, data, use) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, use); };

    let W, H, unit, reach, speck, N = 0, home, off, vel, spring, base;   // base: the line the name stands on
    // The dots as a grid of their own: how many across and down, where the first is, how far apart,
    // which square each one is, how brightly it is lit, and what the letters cover.
    let across, down, gx, gy, gap, dotAt, heat, hidden = () => false;
    const box = el => {
        const c = canvas.getBoundingClientRect(), r = el.getBoundingClientRect();
        return [r.left - c.left, r.top - c.top, r.right - c.left, r.bottom - c.top].map(v => v * unit);
    };

    // The heading as it is broken into lines on the page. It goes letter by letter, because a line can also end inside a word:
    // after a hyphen, or anywhere in a language without spaces.
    function lined(el) {
        const out = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), part = document.createRange(), upper = getComputedStyle(el).textTransform === 'uppercase';
        let was = -1e9, space = '';
        for (let node; node = walk.nextNode();) for (const { 0: letter, index } of node.data.matchAll(/\S|\s+/gu)) {
            if (!letter.trim()) { space = ' '; continue; }
            part.setStart(node, index); part.setEnd(node, index + letter.length);
            const { top, height } = part.getBoundingClientRect();
            if (!out.length || height && top > was + height / 2) { out.push(letter); was = top; } else out[out.length - 1] += space + letter;
            space = '';
        }
        return upper ? out.map(line => line.toUpperCase()) : out;
    }

    function build() {
        unit = Math.min(devicePixelRatio || 1, 3);
        W = canvas.clientWidth; H = canvas.clientHeight;
        const w = canvas.width = Math.round(W * unit), h = canvas.height = Math.round(H * unit);
        gl.viewport(0, 0, w, h);
        const m = document.createElement('canvas'), mc = m.getContext('2d', { willReadFrequently: true });
        const cs = getComputedStyle(h1), [left, top, , bottom] = box(h1), words = lined(h1), px = parseFloat(cs.fontSize) * unit;
        const font = c => { c.font = `${cs.fontWeight} ${px}px ${cs.fontFamily}`; c.fillStyle = '#fff'; };
        font(mc);
        // Whole device pixels only, so the squares close up without a seam and the grid stays even.
        const pitch = Math.max(4, Math.round(Math.max(2, Math.min(5, W / 400)) * unit)), dot = pitch - Math.max(1, Math.round(pitch * .2)), every = Math.round(16 * unit / pitch);
        whole = pitch / dot;
        speck = Math.max(1, Math.round(unit));
        reach = Math.max(46, Math.min(96, W * .062)) * unit;
        const line = (bottom - top) / words.length, first = Math.round(top + (line + mc.measureText('H').actualBoundingBoxAscent) / 2), lead = Math.round(line);
        // Where the ink of each word really starts and how wide it is. Browsers report this loosely, so look at the pixels.
        const pad = Math.ceil(px / 6), deep = Math.ceil(px * 1.2), strip = pad * 2;
        const ink = words.map(word => {
            const long = mc.measureText(word).width;
            m.width = Math.ceil(long) + strip; m.height = deep;
            font(mc);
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
        const wide = Math.max(...ink.map(b => b[1])), room = w - 2 * left, fit = words.join('') === words.join('').toUpperCase() && Math.abs(room / wide - 1) < .04 ? room / wide : 1;   // a name in capitals ends on the margin
        const x0 = Math.round(left) % pitch - pitch, y0 = first % pitch - pitch;
        base = first + lead * (words.length - 1);
        const cols = Math.ceil((w - x0) / pitch), rows = Math.ceil((h - y0) / pitch);

        // Draw the heading once, then read how much of each cell it covers.
        m.width = w; m.height = h;
        font(mc);
        words.forEach((word, i) => { mc.setTransform(fit, 0, 0, 1, Math.round(left), first + lead * i); mc.fillText(word, ink[i][0], 0); });
        lettering = m;
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, m);
        const cover = new Float32Array(cols * rows), up = Math.max(0, Math.floor(first - px)), img = mc.getImageData(0, up, w, Math.min(h, Math.ceil(base + px * .4)) - up);
        for (let y = 0; y < img.height; y++) for (let x = 0; x < w; x++) cover[Math.floor((y + up - y0) / pitch) * cols + Math.floor((x - x0) / pitch)] += img.data[(y * w + x) * 4 + 3] / (pitch * pitch * 255);

        const g = 14 * unit;
        const text = [...document.querySelectorAll('.nav a, .links li:not([hidden]), .top p, .actions a')].map(box);
        const gi = Math.round((Math.round(left) - x0) / pitch) % every, gj = Math.round((first - y0) / pitch) % every;
        const data = [], put = (x, y, size, a, lit) => data.push(x, y, size, a, lit, Math.random(), Math.random(), .001 + Math.random());
        across = Math.ceil((cols - gi) / every); down = Math.ceil((rows - gj) / every);
        gx = x0 + gi * pitch + speck / 2; gy = y0 + gj * pitch + speck / 2; gap = every * pitch;
        // Where the page goes on below the canvas, its own background continues the grid.
        for (const [k, v] of Object.entries({ x: gx - speck / 2, y: gy - speck / 2, gap, dot: speck })) root.style.setProperty('--grid-' + k, v / unit + 'px');
        dotAt = new Int32Array(across * down).fill(-1); heat = new Float32Array(across * down);
        hidden = (x, y) => cover[Math.floor((y - y0) / pitch) * cols + Math.floor((x - x0) / pitch)] > .2;
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
            const at = j * cols + i;
            if (cover[at]) { put(x0 + (i + .5) * pitch, y0 + (j + .5) * pitch, dot, 1, -1); continue; }
            if (i % every !== gi || j % every !== gj) continue;
            const x = x0 + i * pitch, y = y0 + j * pitch;
            // The grid runs on behind everything. Dots only step aside for the letters of the heading.
            if ([-1, 0, 1].some(q => cover[at + q] || cover[at + q * cols])) continue;
            const behind = text.some(k => x > k[0] - g / 2 && x < k[2] + g / 2 && y > k[1] && y < k[3]);
            dotAt[(j - gj) / every * across + (i - gi) / every] = data.length / 8;
            put(x + speck / 2, y + speck / 2, speck, .3, behind ? .4 : 1);   // under text they glow less, so it stays easy to read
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

    // The eight ways from a dot to the next. Turning is mostly by an eighth, onto a diagonal or off it again, and now and then a full corner.
    const WAYS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
    const turned = (x, y, eighths) => WAYS[(WAYS.findIndex(w => w[0] === x && w[1] === y) + eighths + 8) % 8];
    const bend = () => side() * (Math.random() < .75 ? 1 : 2);

    // Send a signal out from the dot nearest to a point. It runs along the grid and now and then turns.
    function launch(x, y, dx, dy, far) {
        const a = Math.round((x - gx) / gap), b = Math.round((y - gy) / gap);
        if (signals.length < 18 && a >= 0 && b >= 0 && a < across && b < down) signals.push({ a, b, dx, dy, u: 0, far, path: [[a, b]], pace: 28 + 14 * Math.random() });
    }
    const pick = (a, b) => a + (b - a) * Math.random(), side = () => Math.random() < .5 ? 1 : -1;

    let lean = [0, 0, 0], drift = 0;       // how the phone has turned since the last picture: across, down, round
    let mouse = null, hand = null, glow = { x: 0, y: 0, s: 0 }, signals = [], walked = 0, opening = 0, pulses = [], clock = 0, last = 0, running = false, awake = false;

    // One small slice of time for a set of squares: the field, or the word of a link. Returns whether any is still moving.
    function step({ home, off, vel, spring }, dt, from, to, tilt, pulses = []) {
        const mx = to ? to.x - from.x : 0, my = to ? to.y - from.y : 0, len = Math.hypot(mx, my);
        const soft = len ? 1 / (1 + len / (reach * .35)) : 0, r2 = reach * reach, far = r2 * 5;
        const rings = pulses.map(p => ({ x: p.x, y: p.y, front: (1 - (1 - p.age) ** 2) * 640 * unit, push: 5200 * unit * p.power * (1 - p.age) ** 1.6 * dt }));
        const band = 44 * unit, wave = 120 * unit, cx = canvas.width / 2, cy = canvas.height / 2;
        let moving = false;
        for (let i = 0; i < spring.length; i++) {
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
        const flowing = currents.step(dt);
        let moving = logos.pass(dt) || flowing || clock < INTRO, stirred = false;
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
            stirred = step({ home, off, vel, spring }, dt / n, from, hand, tilt, pulses);
            if (logos.stir(dt / n, tilt)) moving = true;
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
            s.u += s.pace * dt / Math.hypot(s.dx, s.dy);
            while (s.u >= 1 && s.far > 0) {
                if (s.a >= 0 && s.b >= 0 && s.a < across && s.b < down) heat[s.b * across + s.a] = 1;
                s.a += s.dx; s.b += s.dy; s.u--; s.far--;
                s.path.push([s.a, s.b]);
                if (s.a < 0 || s.b < 0 || s.a >= across || s.b >= down) s.far = 0;
                else if (Math.random() < (s.dx && s.dy ? .24 : .16)) [s.dx, s.dy] = turned(s.dx, s.dy, bend());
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
            for (let d = head, fine; d >= end; d -= fine) {
                const n = Math.min(last, Math.floor(d)), f = d - n, [a, b] = s.path[n], [c, e] = s.path[n + 1] || [a + s.dx, b + s.dy];
                fine = .25 / (Math.hypot(c - a, e - b) || 1);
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
        for (const l of [field, lights, ...logos.layers, currents.layer]) {
            if (!l.count) continue;
            gl.vertexAttrib3f(4, ...(l.ink || WHITE)); gl.uniform1f(uni.whole, l.whole || whole);
            gl.bindVertexArray(l.vao); gl.drawArrays(gl.POINTS, 0, l.count);
        }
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

    // Currents: when a word breaks up, lines in the colour of its logo run out from it along the grid, turning and cutting across.
    // They are gone before the first piece of the logo lands, because the owners don't want anything added to their logos.
    // A link with data-black sends out pure black ones too. On this page they show by what they cross: they put out the dots,
    // cut through the other lines and run over the letters of the name, which everything else passes behind.
    const currents = (() => {
        const l = layer(false, true), FIRST = .475, TRAIL = 5, COOL = .2;      // seconds until all are gone, dots a tail is long, seconds a dot stays lit
        let now = 0, runs = [], lit = [];

        // The dots just outside a word, each with its way out.
        function ring([l, t, r, b]) {
            const a0 = Math.floor((l - gx) / gap), a1 = Math.ceil((r - gx) / gap), b0 = Math.floor((t - gy) / gap), b1 = Math.ceil((b - gy) / gap), out = [];
            for (let a = a0 + 1; a < a1; a++) out.push([a, b0, 0, -1], [a, b1, 0, 1]);
            for (let b = b0 + 1; b < b1; b++) out.push([a0, b, -1, 0], [a1, b, 1, 0]);
            out.push([a0, b0, -1, -1], [a1, b0, 1, -1], [a0, b1, -1, 1], [a1, b1, 1, 1]);
            return { out, inside: (a, b) => a > a0 && a < a1 && b > b0 && b < b1 };
        }
        // From dot to dot, turning now and then, but never through the word or across another line.
        function walk({ inside }, taken, [a, b, dx, dy], length, rising) {
            const path = [[a, b]], key = (a, b) => a + ',' + b;
            const free = ([x, y]) => !taken.has(key(a + x, b + y)) && !taken.has(key(a + x / 2, b + y / 2)) && !inside(a + x, b + y) && !(rising && y > 0);
            taken.add(key(a, b));
            for (let i = 0; i < length; i++) {
                const e = bend(), ways = [0, e, -e, e > 0 ? 3 - e : -3 - e].map(v => turned(dx, dy, v));
                if (i && Math.random() < (!rising ? .36 : dy ? .12 : .6)) ways.push(ways.shift());
                const way = ways.find(free);
                if (!way) break;
                [dx, dy] = way;
                taken.add(key(a + dx / 2, b + dy / 2));          // two diagonals can cross between the dots
                a += dx; b += dy;
                path.push([a, b]); taken.add(key(a, b));
            }
            return path;
        }
        function start(m) {
            const around = ring(m.at), taken = new Set(), end = now + FIRST;
            const shoot = (ways, count, black, least, most) => ways.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).slice(0, count).forEach(([, from]) => {
                const path = walk(around, black || taken, from, Math.floor(pick(least, most)), !!black), wait = black ? 0 : pick(.02, .1);
                if (path.length > 1) runs.push({ m, path, end, from: now + wait, time: FIRST - wait - pick(.02, .1), seen: 0, black: !!black });
            });
            const dark = 'black' in m.el.dataset;
            shoot(around.out, dark ? 11 : 16, null, 5, 10);
            if (dark) shoot(around.out.filter(v => v[3] < 0), 7, new Set(), 18, 27);         // upwards, far enough to reach the name
        }
        // The visitor has changed their mind: what is there fades at once, and nothing more comes.
        function stop(m) {
            runs = runs.filter(r => r.m !== m || r.from <= now);
            for (const v of [...runs, ...lit]) if (v.m === m) v.end = Math.min(v.end, now + .14);
        }
        function step(dt) {
            now += dt;
            const data = [], tint = [], black = [], put = (a, b, size, alpha, v) => {
                const x = gx + a * gap, y = gy + b * gap, seen = alpha * Math.min(1, (v.end - now) / .08);
                if (v.black) black.push(x, y, (size * 1.3 + 1.6) * Math.sqrt(seen) * unit, 1, 0, 0, 0, 0);       // these shrink instead of fading, so they stay black
                else if (!hidden(x, y)) { data.push(x, y, size * unit, seen, 0, 0, 0, 0); tint.push(...v.m.ink); }
            };
            runs = runs.filter(r => now < r.end && now < r.from + r.time);
            for (const r of runs) {
                if (now < r.from) continue;
                const last = r.path.length - 1, u = (1 - (1 - (now - r.from) / r.time) ** 1.5) * (last + TRAIL), head = Math.min(u, last);
                const at = d => { const n = Math.min(last - 1, Math.floor(d)), [a, b] = r.path[n], [c, e] = r.path[n + 1]; return [a + (c - a) * (d - n), b + (e - b) * (d - n)]; };
                for (; r.seen <= head; r.seen++) lit.push({ m: r.m, spot: r.path[r.seen], from: now, end: r.end, black: r.black });
                for (let d = Math.max(0, u - TRAIL), fine; d < head; d += fine) {
                    const k = (d - u + TRAIL) / TRAIL, n = Math.min(last - 1, Math.floor(d)), [a, b] = r.path[n], [c, e] = r.path[n + 1];
                    fine = .2 / Math.hypot(c - a, e - b);
                    put(...at(d), 1.2 + 1.4 * k, k * k, r);
                }
                if (u < last) put(...at(head), 4.4, 1, r);
            }
            lit = lit.filter(d => now < d.end && now < d.from + COOL);
            for (const d of lit) { const k = 1 - (now - d.from) / COOL; put(...d.spot, 1 + 2.2 * k, .9 * k, d); }
            for (const v of black) data.push(v);                 // over all others
            while (tint.length < data.length / 8 * 3) tint.push(0);
            l.count = data.length / 8;
            send(l.buf, new Float32Array(data), gl.DYNAMIC_DRAW); send(l.tint, new Float32Array(tint), gl.DYNAMIC_DRAW);
            return runs.length + lit.length > 0;
        }
        return { start, stop, step, clear: () => { runs = []; lit = []; l.count = 0; }, layer: l };
    })();

    // The logos of the links. A word breaks up into squares, which take the logo's colours and fly to where it belongs. Where one
    // lands, that piece of the owner's own picture appears, so the real logo is put together square by square. It is never drawn in
    // squares, because the owners don't allow it to be altered. Dark squares fly ahead and cover the dots of the page where the logo
    // will be. Afterwards it all comes apart again, and the real letters are put together in the same way. They keep the logo's colour
    // until the word is whole, and only then turn white.
    // With a mouse the logo takes the place of the word. A finger would cover it there, so for a finger it is just above.
    const logos = (() => {
        const TRAVEL = .6, LATE = .28, FADE = .4;   // seconds: a square's way, how much later the last one leaves, and how long the word takes to turn white
        const finger = matchMedia('(pointer: coarse)').matches, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
        const list = document.querySelector('.links'), loading = [document.fonts.load(`500 17px 'Geist'`).catch(() => {}), document.fonts.ready];
        // Something that is put together from pieces: what it looks like whole, what of it is there, and its cells,
        // each with x, y, size, alpha, red, green, blue of the square that belongs there.
        const sheet = () => { const s = { whole: document.createElement('canvas'), part: document.createElement('canvas'), x: 0, y: 0, cells: [] }; s.part.className = 'mark'; canvas.after(s.part); return s; };
        const marks = [...list.querySelectorAll('li:not([hidden]) [data-logo]')].map(el => {
            const img = new Image(), m = { el, img, ok: false, word: sheet(), logo: sheet(), ground: [], ink: WHITE };
            loading.push(new Promise(done => { img.onload = () => { m.ok = true; done(); }; img.onerror = done; }));
            img.src = el.dataset.logo;
            return m;
        });
        let ready = false, above = false, square = 0, dot = 0, grain = 1;
        const put = (el, x, y, w, h) => Object.assign(el.style, { left: x / unit + 'px', top: y / unit + 'px', width: w / unit + 'px', height: h / unit + 'px' });

        // Draws a sheet and reads how much of each cell is covered, and in which colour. Returns that for the cells, row by row.
        function draft(s, x, y, w, h, paint) {
            const cols = Math.ceil(w / square), rows = Math.ceil(h / square), sum = new Float32Array(cols * rows * 4), c = s.whole.getContext('2d', { willReadFrequently: true });
            s.x = x; s.y = y; s.cells = [];
            for (const v of [s.whole, s.part]) { v.width = w; v.height = h; }
            put(s.part, x, y, w, h);
            c.imageSmoothingQuality = 'high';
            let d = null;
            try { paint(c); d = c.getImageData(0, 0, w, h).data; } catch { /* it can't be read: then it shows without squares */ }
            for (let j = 0; d && j < h; j++) for (let i = 0; i < w; i++) {
                const o = (j * w + i) * 4, q = ((j / square | 0) * cols + (i / square | 0)) * 4, a = d[o + 3] / 255;
                for (let v = 0; v < 3; v++) sum[q + v] += d[o + v] / 255 * a;
                sum[q + 3] += a;
            }
            for (let q = 0; q < cols * rows; q++) {
                const a = sum[q * 4 + 3];
                if (a) s.cells.push([x + q % cols * square + dot / 2, y + (q / cols | 0) * square + dot / 2, dot, Math.sqrt(Math.min(1, a / (square * square))), sum[q * 4] / a, sum[q * 4 + 1] / a, sum[q * 4 + 2] / a]);
            }
            // Dealt out from left to right, so that the streams don't cross.
            s.cells = s.cells.map(q => [q[0] + Math.random() * 12 * unit, q]).sort((a, b) => a[0] - b[0]).map(q => q[1]);
            return { cols, rows, ink: (i, j) => sum[(j * cols + i) * 4 + 3] / (square * square), blank: !!d && !s.cells.length };
        }

        // Whether a link can turn into its logo: it is in place, there is something to see, and the field is still running.
        const able = m => !!m.at && m.ok && !m.blank && root.classList.contains('js');

        // Where everything goes.
        function place() {
            if (!ready) return;
            square = Math.max(2, Math.round(2 * unit)); dot = square < 4 ? square : square - 1;
            grain = Number.isInteger(unit) ? unit : 1;       // sheets start and end on whole pixels of the page, or a browser may shift or stretch them
            for (const m of marks) {
                const text = document.createRange();
                text.selectNodeContents(m.el);
                m.at = box(text);
            }
            // The logos are all equally tall, and each keeps its own proportions. The shortest word sets the size: in the row its logo
            // is as wide as the word. Above the row it may also take half of the gap to the next word, no more, so that it stays clear
            // of that one.
            const first = Math.min(...marks.map(m => m.at[0])), last = Math.max(...marks.map(m => m.at[2]));
            const short = Math.min(...marks.map(m => m.at[2] - m.at[0])), between = Math.min(...marks.slice(1).map((m, i) => m.at[0] - marks[i].at[2]).filter(v => v > 0));
            const large = Math.min(short + (between < 1e4 ? between / 2 : 0), 72 * unit), foot = Math.min(...marks.map(m => box(m.el)[1])) - 18 * unit;
            above = finger && foot - base >= large * 7 / 6;                                    // a sixth of its size stays clear below the name
            const size = Math.floor((above ? large : short) / square) * square;
            for (const m of marks) {
                const [l, t, r, b] = m.at, ratio = m.img.naturalWidth / m.img.naturalHeight || 1, wide = Math.ceil((size * ratio - .01) / grain) * grain, y = Math.round((above ? foot - size : (t + b - size) / 2) / grain) * grain;
                const { cols, rows, ink, blank } = draft(m.logo, 0, y, wide, size, c => c.drawImage(m.img, (wide - size * ratio) / 2, 0, size * ratio, size));
                // Centred on the word, as far as the margins allow, by its body. A small sign beside it, like the one LinkedIn's has, doesn't count.
                const body = [...Array(cols).keys()].filter(i => { let a = 0; for (let j = 0; j < rows; j++) a += ink(i, j); return a > .15 * rows; });
                const middle = body.length ? (body[0] + body[body.length - 1] + 1) / 2 * square : wide / 2, x = Math.floor(clamp((l + r) / 2 - middle, first, last - wide) / grain + .01) * grain;
                m.logo.x = x; m.blank = blank;
                for (const q of m.logo.cells) q[0] += x;
                put(m.logo.part, x, y, wide, size);
                // Its colour, from the squares that it fills.
                const full = m.logo.cells.filter(q => q[3] > .95);
                m.ink = full.length ? [4, 5, 6].map(v => full.reduce((sum, q) => sum + q[v], 0) / full.length) : WHITE;
                for (const q of m.logo.cells) if (q[3] < .6) q.splice(4, 3, ...m.ink);       // the edge has hardly any colour to go by
                // The ground that is cleared for it: what its body encloses. The dots around it stay, except those that touch it and would
                // stick out from behind its edge. A dot stays whole or goes whole.
                const inked = (i, j) => ink(i, j) > .1, solid = i => i >= body[0] && i <= body[body.length - 1];
                const span = (count, long, at) => [...Array(count).keys()].map(a => { let lo = 1e9, hi = -1; for (let b = 0; b < long; b++) if (at(a, b)) { lo = Math.min(lo, b); hi = b; } return [lo, hi]; });
                const level = span(rows, cols, (j, i) => solid(i) && inked(i, j)), upright = span(cols, rows, (i, j) => solid(i) && inked(i, j));
                const dark = (cx, cy, side) => m.ground.push([cx, cy, side, 1, .027, .035, .047]);
                m.ground = [];
                for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (inked(i, j) || i >= level[j][0] && i <= level[j][1] || j >= upright[i][0] && j <= upright[i][1]) dark(x + (i + .5) * square, y + (j + .5) * square, square);
                const cells = m.ground.slice(), touch = square / 2 + speck / 2 + 1.5 * unit;     // dots grow a little near the finger
                for (let j = Math.floor((y - gy) / gap); j <= (y + size - gy) / gap + 1; j++) for (let i = Math.floor((x - gx) / gap); i <= (x + wide - gx) / gap + 1; i++) {
                    const cx = gx + i * gap, cy = gy + j * gap;
                    if (cells.some(q => Math.abs(q[0] - cx) < touch && Math.abs(q[1] - cy) < touch)) dark(cx, cy, speck + 3 * unit);
                }
                // The word, drawn as the page would show it, on a whole pixel of the screen.
                const style = getComputedStyle(m.el), wx = (Math.floor(l / grain) - 2) * grain, wy = (Math.floor(t / grain) - 2) * grain;
                draft(m.word, wx, wy, (Math.ceil(r / grain) + 2) * grain - wx, (Math.ceil(b / grain) + 2) * grain - wy, c => {
                    c.font = `${style.fontWeight} ${parseFloat(style.fontSize) * unit}px ${style.fontFamily}`; c.fillStyle = getComputedStyle(root).getPropertyValue('--ink');
                    c.fillText(m.el.textContent, l - wx, Math.round(t + Math.round(c.measureText('H').fontBoundingBoxAscent / unit) * unit) - wy);
                });
            }
            // Tilting a phone breaks the words up like the name, so their squares need to carry pieces of them too.
            const all = lettering.getContext('2d');
            all.setTransform(1, 0, 0, 1, 0, 0);
            for (const m of marks) all.drawImage(m.word.whole, m.word.x, m.word.y);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, lettering);
            currents.clear();
            for (const f of flocks) { f.settle(size); if (f.m === shown) f.show(true); }      // a link may have been pointed at before its logo was here
        }

        const hash = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
        const noise = (x, y) => {
            const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j);
            return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
        };

        // The squares of one link: first the dark ones, then those of the word and the logo.
        function flock(m) {
            const swarm = layer(false, true), loose = layer(true), WORD = 1, LOGO = 2;      // loose: the word while a tilt has it in pieces
            let body = null;
            let D = 0, P = 0, wild = 0, now, from, to, chance, late, at, shown = false, busy = false, t = 0, warm = 0;   // warm: how much the word has of the logo's colour. at: the word or the logo a square has landed in, or 0

            // Which cell of a sheet square i belongs to. Where there are more squares than cells, only the first one counts.
            const cell = (s, i) => Math.floor((i - D) * s.cells.length / (P - D)), leads = (s, i) => i === D || cell(s, i) !== cell(s, i - 1);
            function deal(into, s) {
                for (let i = D; i < P; i++) {
                    into.set(s.cells[cell(s, i)], i * 7);
                    if (s === m.word) into.set(into === to ? m.ink : colour(), i * 7 + 4);
                    if (!leads(s, i)) into[i * 7 + 3] = 0;
                }
                // The dark ones come out of the word and go out there again.
                for (let i = 0; i < D; i++) {
                    into.set(m.ground[i], i * 7);
                    if (s === m.word) { const q = s.cells[Math.floor(chance[i * 3] * s.cells.length)]; into[i * 7] = q[0]; into[i * 7 + 1] = q[1]; into[i * 7 + 3] = 0; }
                }
            }
            const colour = () => WHITE.map((v, i) => v + (m.ink[i] - v) * warm);
            // Gives what there is of the word its colour. The shapes stay just as they are.
            function dye() {
                const c = m.word.part.getContext('2d');
                c.globalCompositeOperation = 'source-atop'; c.fillStyle = `rgb(${colour().map(v => Math.round(v * 255))})`;
                c.fillRect(0, 0, m.word.part.width, m.word.part.height);
                c.globalCompositeOperation = 'source-over';
            }
            // A phone is tilted: the word goes with the name. Its squares move by the same rules and carry pieces of it in the same way.
            // The further they get, the more they take the logo's colour, and they keep it until the word is whole again.
            function stir(dt, tilt) {
                if (!loose.count) {
                    if (!tilt || busy || shown || !P) return false;
                    body.off.fill(0); body.vel.fill(0);
                    loose.count = body.spring.length; loose.whole = square / dot;
                    m.word.part.classList.remove('on');
                }
                const moving = step(body, dt, null, null, tilt);
                let far = 0;
                for (const v of body.off) far = Math.max(far, Math.abs(v));
                warm = Math.max(warm, Math.min(1, far / (5 * unit), warm + dt / .12));
                loose.ink = colour();
                send(loose.off, body.off, gl.DYNAMIC_DRAW);
                if (!moving) { loose.count = 0; rest(); }                      // whole again: from here on it turns white
                return true;
            }
            // The piece of a sheet where square i belongs, there or gone.
            function piece(s, i, there) {
                if (!leads(s, i)) return;
                const [cx, cy] = s.cells[cell(s, i)], x = Math.round(cx - dot / 2 - s.x), y = Math.round(cy - dot / 2 - s.y), w = Math.min(square, s.whole.width - x), h = Math.min(square, s.whole.height - y), c = s.part.getContext('2d');
                c.clearRect(x, y, w, h);
                if (there) c.drawImage(s.whole, x, y, w, h, x, y, w, h);
            }
            function upload(count) {
                const data = new Float32Array(P * 8), tint = new Float32Array(P * 3);
                for (let i = 0; i < P; i++) {
                    data.set([now[i * 7], now[i * 7 + 1], now[i * 7 + 2], at[i] ? 0 : now[i * 7 + 3]], i * 8);
                    tint.set([now[i * 7 + 4], now[i * 7 + 5], now[i * 7 + 6]], i * 3);
                }
                send(swarm.buf, data, gl.DYNAMIC_DRAW); send(swarm.tint, tint, gl.DYNAMIC_DRAW);
                swarm.count = count;
            }
            // At rest one sheet is whole, the word or the logo, so nothing is swapped when the last piece lands. The text of the page is
            // there all the time, unseen. The dark squares stay as long as the logo does.
            function rest() {
                const plain = !P && !shown;                  // without squares the text shows itself
                busy = false; swarm.count = shown ? D : 0;
                for (const s of [m.word, m.logo]) {
                    const c = s.part.getContext('2d'), on = !plain && s === (shown ? m.logo : m.word);
                    c.clearRect(0, 0, s.part.width, s.part.height);
                    if (on) c.drawImage(s.whole, 0, 0);
                    s.part.classList.toggle('on', on);
                }
                if (warm && !shown) dye();
                m.el.classList.toggle('gone', !plain);
            }
            function settle(size = wild) {
                const plain = !m.word.cells.length || !m.logo.cells.length;
                wild = size; warm = 0; loose.count = 0;      // larger logos have wider currents
                D = plain ? 0 : m.ground.length; P = plain ? 0 : D + Math.max(m.word.cells.length, m.logo.cells.length);
                now = new Float32Array(P * 7); from = new Float32Array(P * 7); to = new Float32Array(P * 7);
                chance = Float32Array.from({ length: P * 3 }, Math.random); late = new Float32Array(P); at = new Uint8Array(P);
                if (!plain) {
                    const cells = m.word.cells, n = cells.length, middle = (square - dot) / 2;
                    body = { home: new Float32Array(n * 2), off: new Float32Array(n * 2), vel: new Float32Array(n * 2), spring: Float32Array.from({ length: n }, () => 34 + 44 * Math.random()) };
                    cells.forEach((q, i) => body.home.set([q[0] + middle, q[1] + middle], i * 2));
                    send(loose.buf, new Float32Array(cells.flatMap((q, i) => [body.home[i * 2], body.home[i * 2 + 1], dot, 1, -1, Math.random(), Math.random(), 0])), gl.STATIC_DRAW);
                    deal(now, m.logo);
                    // It builds up in one sweep, from the lower left to the upper right, a little uneven like the heading when the page opens.
                    for (let i = 0; i < P; i++) late[i] = .72 * clamp(.62 * (now[i * 7] - m.logo.x) / size + .38 * (1 - (now[i * 7 + 1] - m.logo.y) / size), 0, 1) + .28 * chance[i * 3 + 2];
                    if (shown) upload(D);
                }
                rest();
            }
            function show(yes) {
                if (yes === shown || yes && !able(m)) return;
                shown = yes;
                if (still || !P) { settle(); return draw(); }
                if (!busy) {
                    at.fill(yes ? WORD : LOGO, D); deal(now, yes ? m.word : m.logo);
                    for (const s of [m.word, m.logo]) s.part.classList.add('on');
                    if (loose.count) {
                        // A tilt has the word in pieces: they go on from where they are.
                        for (let i = D; i < P; i++) { const c = cell(m.word, i) * 2; now[i * 7] += body.off[c]; now[i * 7 + 1] += body.off[c + 1]; }
                        at.fill(0, D); m.word.part.getContext('2d').clearRect(0, 0, m.word.part.width, m.word.part.height);
                        loose.count = 0;
                    }
                    if (!yes) warm = 1;
                }
                from.set(now); deal(to, yes ? m.logo : m.word);
                busy = true; t = 0; currents[yes ? 'start' : 'stop'](m); run();
            }
            function pass(dt) {
                if (!busy) {
                    if (!warm || shown || loose.count) return false;
                    warm = Math.max(0, warm - dt / FADE); rest();             // the word is whole: now it turns white
                    return true;
                }
                t += dt;
                if (!shown) warm = Math.min(1, warm + dt / .15);              // letters that hadn't left yet take the colour too
                const done = t >= TRAVEL + LATE, [here, there, HERE, THERE] = shown ? [m.word, m.logo, WORD, LOGO] : [m.logo, m.word, LOGO, WORD];
                for (let i = 0; i < P; i++) {
                    // The dark ones are ahead when the logo comes, and the last to leave when it goes.
                    const o = i * 7, wait = i < D && !shown ? .14 : 0, way = i >= D ? TRAVEL : shown ? .4 : .44;
                    const k = done ? 1 : clamp((t - wait - late[i] * LATE) / way, 0, 1), go = smooth(k * 1.25);
                    for (let v = 0; v < 7; v++) now[o + v] = from[o + v] + (to[o + v] - from[o + v]) * go;
                    // They ride the same currents as the squares of the heading do when the page opens.
                    const away = (1 - k) ** 3 * smooth(k / .32) * 1.9, dir = noise(to[o] / (210 * unit), to[o + 1] / (210 * unit)) * 12.6 + chance[i * 3] * .9 + away * 1.5, out = away * (.25 + .85 * chance[i * 3 + 1]) * wild;
                    now[o] += Math.cos(dir) * out; now[o + 1] += Math.sin(dir) * out;
                    if (i < D) continue;
                    if (at[i] === HERE && k > 0) { piece(here, i, false); at[i] = 0; }
                    if (!at[i] && k > .82) { piece(there, i, true); at[i] = THERE; }
                }
                if (!shown) dye();
                upload(P);
                if (done) rest();
                return true;
            }
            return { m, swarm, loose, show, pass, stir, settle };
        }
        const flocks = marks.map(flock);
        let shown = null;                    // the link whose logo is out, or on its way
        const show = m => { shown = m; if (ready) for (const f of flocks) f.show(f.m === m); };
        const pass = dt => flocks.map(f => f.pass(dt)).some(v => v), stir = (dt, tilt) => flocks.map(f => f.stir(dt, tilt)).some(v => v);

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
            if (!m || through || !touch || !able(m)) return;       // without a logo to wait for, the link just opens
            last = null;
            if (!touch.look && still) return;
            e.preventDefault(); e.stopPropagation();
            if (!touch.look) opening = setTimeout(() => { through = true; m.el.click(); through = false; }, 800);
        }, true);
        // Whoever goes somewhere else in the meantime has changed their mind.
        addEventListener('click', e => { if (!through && e.target.closest('a, button')) clearTimeout(opening); }, true);
        addEventListener('pagehide', () => clearTimeout(opening));
        addEventListener('pageshow', e => { if (e.persisted) { clearTimeout(leaving); show(null); } });

        Promise.all(loading).then(() => { ready = marks.length > 0; if (W) place(); });
        return { place, pass, stir, layers: [...flocks.map(f => f.loose), ...flocks.map(f => f.swarm)] };
    })();

    // Both fonts first: the text around the heading decides how tall the field is.
    await Promise.all([`800 100px 'Saira Expanded'`, `500 17px 'Geist'`].map(f => document.fonts.load(f).catch(() => {})));
    // The canvas can have no size for a moment, for example in a tab that opens in the background.
    while (!canvas.hidden && (!canvas.clientWidth || !canvas.clientHeight)) await new Promise(r => setTimeout(r, 100));
    await new Promise(r => setTimeout(r));   // let the page breathe between setup steps
    if (canvas.hidden) return;               // given up in the meantime
    const late = !root.classList.contains('js');       // the Work page doesn't wait for long and shows its plain heading by now
    build();
    root.classList.add('js', 'drawn');
    // When the page fits the screen there is nothing to scroll, so a finger can stir in any direction.
    const touch = () => { canvas.style.touchAction = root.scrollHeight > innerHeight + 1 ? '' : 'pinch-zoom'; };
    touch();
    const refit = () => {
        if (!canvas.clientWidth || !canvas.clientHeight) return;
        if (canvas.clientWidth === W && canvas.clientHeight === H && Math.min(devicePixelRatio || 1, 3) === unit) return;
        build();
        // The size often changes just as the page opens: a keyboard goes away, a phone's bars move. The name is still on its way
        // in then, and carries on at the new size.
        if (still || clock >= INTRO) settle(); else draw();
        touch();
    };
    new ResizeObserver(refit).observe(canvas);
    // A browser that translates the page changes the words of the heading, often without changing any size.
    new MutationObserver(() => { W = 0; refit(); }).observe(h1, { childList: true, characterData: true, subtree: true });
    // Moving the window to a sharper screen changes the pixels but not the size.
    (function watch() { matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => { refit(); watch(); }, { once: true }); })();
    if (still || late) settle();             // a heading that is there already doesn't come in once more
    if (still) return;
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
        // so the first touch that isn't on a link does, while the field is in sight. Whoever says no is left alone for a month.
        const refused = () => { try { return Date.now() - localStorage.getItem('tilt-no') < 30 * 864e5; } catch { return false; } };
        const refuse = () => { try { localStorage.setItem('tilt-no', Date.now()); } catch { /* private window */ } };
        const ask = async () => {
            const answer = await (Sensor.requestPermission?.() ?? 'granted');
            if (answer === 'granted') addEventListener('deviceorientation', feel);
            return answer;
        };
        const listen = on => { for (const type of ['touchend', 'click']) (on ? addEventListener : removeEventListener)(type, touched); };
        const touched = e => {
            if (e.target.closest('a, button') || canvas.getBoundingClientRect().bottom <= 0) return;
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
