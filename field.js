// The home page field: a grid of squares that spells the name.
// Noise settles into place on load; after that it only moves when a visitor does.
// Green squares are bad records, sitting off the grid. Go near one to fix it.
(async () => {
    const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d');
    const h1 = document.querySelector('h1');
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const INK = '#F2F5F7', SIGNAL = '#C8FF3E', INTRO = 1500, BAD = 7;
    const TEXT = .3;   // how much of a cell the name must cover before it counts as part of a letter
    let W, H, gap, n, hx, hy, x, y, sx, sy, cover, size, bad = [], free = [];
    let mouse = null, pulses = [], running = false, started = 0;

    const box = el => {
        const c = canvas.getBoundingClientRect(), r = el.getBoundingClientRect();
        return { l: r.left - c.left, t: r.top - c.top, r: r.right - c.left, b: r.bottom - c.top };
    };

    function build() {
        const dpr = Math.min(devicePixelRatio || 1, 2);
        W = canvas.clientWidth; H = canvas.clientHeight;
        canvas.width = W * dpr; canvas.height = H * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        gap = Math.max(5, Math.min(12, W / 120));
        const cols = Math.floor(W / gap), rows = Math.floor(H / gap), S = 4;

        // Draw the heading small, then read how much of each cell it covers.
        const m = document.createElement('canvas'), mc = m.getContext('2d', { willReadFrequently: true });
        m.width = cols * S; m.height = rows * S;
        mc.scale(S / gap, S / gap);
        const cs = getComputedStyle(h1), r = box(h1), lh = parseFloat(cs.lineHeight);
        mc.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        mc.textBaseline = 'middle';
        h1.innerText.trim().split(/\s+/).forEach((w, i) => mc.fillText(w.toUpperCase(), r.l, r.t + lh * (i + .54)));
        const px = mc.getImageData(0, 0, m.width, m.height).data;

        const keep = [...document.querySelectorAll('.nav a, .base p, .links li:not([hidden])')].map(box);
        const pts = [];
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
            const cx = (i + .5) * gap, cy = (j + .5) * gap;
            if (keep.some(k => cx > k.l - 14 && cx < k.r + 14 && cy > k.t - 6 && cy < k.b + 6)) continue;
            let a = 0;
            for (let q = 0; q < S; q++) for (let p = 0; p < S; p++) a += px[((j * S + q) * m.width + i * S + p) * 4 + 3];
            pts.push([cx, cy, a / (S * S * 255)]);
        }
        n = pts.length;
        hx = Float32Array.from(pts, p => p[0]); hy = Float32Array.from(pts, p => p[1]);
        cover = Float32Array.from(pts, p => p[2]);
        size = cover.map(c => c < TEXT ? Math.max(1, gap * .11) : gap * (.34 + .44 * c));
        x = hx.slice(); y = hy.slice();
        sx = new Float32Array(n); sy = new Float32Array(n);
        // Bad records keep clear of the letters and the edges.
        const key = (cx, cy) => Math.floor(cy / gap) * cols + Math.floor(cx / gap), letters = new Set();
        for (let i = 0; i < n; i++) if (cover[i] > 0) letters.add(key(hx[i], hy[i]));
        const clear = i => {
            for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) if (letters.has(key(hx[i], hy[i]) + q * cols + p)) return false;
            return true;
        };
        free = [];
        for (let i = 0; i < n; i++) {
            const e = gap * 2;
            if (clear(i) && hx[i] > e && hx[i] < W - e && hy[i] > e && hy[i] < H - e) free.push(i);
        }
        bad = [];
        for (let k = 0; k < BAD; k++) spawn();
    }

    // A new bad record, away from the pointer and from the others.
    function spawn() {
        for (let t = 0; t < 40; t++) {
            const i = free[Math.random() * free.length | 0], far = Math.min(W, H) * .22;
            if (mouse && Math.hypot(hx[i] - mouse.x, hy[i] - mouse.y) < far * 1.5) continue;
            if (bad.some(b => Math.hypot(hx[i] - hx[b.i], hy[i] - hy[b.i]) < far)) continue;
            bad.push({ i, dx: gap * .45, dy: -gap * .4, s: 0, fixed: false });
            return;
        }
    }

    const R = () => Math.max(60, Math.min(130, W * .1));

    function step(now) {
        const intro = started ? (now - started) / INTRO : 2;
        let moving = intro < 1.4;
        const rad = R();
        pulses = pulses.filter(p => now - p.t < 900);
        for (let i = 0; i < n; i++) {
            if (intro < 1.4) {
                const p = Math.max(0, Math.min(1, (intro - hx[i] / W * .4) / .9)), e = Math.pow(1 - p, 4);
                x[i] = hx[i] + sx[i] * e; y[i] = hy[i] + sy[i] * e;
                continue;
            }
            let tx = hx[i], ty = hy[i];
            if (mouse) {
                const dx = hx[i] - mouse.x, dy = hy[i] - mouse.y, d = Math.hypot(dx, dy);
                if (d < rad && d > 0) { const f = (1 - d / rad) ** 2 * rad * .42 / d; tx += dx * f; ty += dy * f; }
            }
            for (const p of pulses) {
                const dx = hx[i] - p.x, dy = hy[i] - p.y, d = Math.hypot(dx, dy) || 1, age = (now - p.t) / 900;
                const w = 1 - Math.abs(d - age * 520) / 70;
                if (w > 0) { const f = w * (1 - age) * 16 / d; tx += dx * f; ty += dy * f; }
            }
            x[i] += (tx - x[i]) * .2; y[i] += (ty - y[i]) * .2;
            if (Math.abs(tx - x[i]) + Math.abs(ty - y[i]) > .05) moving = true;
        }
        let respawn = 0;
        for (const b of bad) {
            const near = mouse && Math.hypot(hx[b.i] + b.dx - mouse.x, hy[b.i] + b.dy - mouse.y) < rad * .55;
            if (near && !b.fixed && intro >= 1.4) { b.fixed = true; respawn++; }
            const to = b.fixed ? 0 : 1;
            b.s += (to - b.s) * .12;
            if (Math.abs(to - b.s) > .01) moving = true;
        }
        bad = bad.filter(b => !(b.fixed && b.s < .02));
        while (respawn--) spawn();
        draw();
        return moving || pulses.length > 0;
    }

    function draw() {
        ctx.clearRect(0, 0, W, H);
        const hide = new Set(bad.map(b => b.i));
        for (const text of [false, true]) {
            ctx.fillStyle = INK; ctx.globalAlpha = text ? 1 : .26;
            ctx.beginPath();
            for (let i = 0; i < n; i++) {
                if (cover[i] >= TEXT !== text || hide.has(i)) continue;
                const s = size[i];
                ctx.rect(x[i] - s / 2, y[i] - s / 2, s, s);
            }
            ctx.fill();
        }
        ctx.globalAlpha = 1; ctx.fillStyle = SIGNAL;
        for (const b of bad) {
            const s = Math.max(1, gap * .78 * b.s);
            ctx.fillRect(x[b.i] + b.dx * b.s - s / 2, y[b.i] + b.dy * b.s - s / 2, s, s);
        }
    }

    function run() {
        if (running || still.matches) return;
        running = true;
        requestAnimationFrame(function f(now) {
            if (step(now)) requestAnimationFrame(f);
            else { running = false; started = 0; }
        });
    }
    const settle = () => { bad.forEach(b => { b.s = 1; }); started = 0; draw(); };

    await document.fonts.load(`800 100px 'Saira Expanded'`).catch(() => {});
    // The canvas can have no size for a moment, for example in a tab that opens in the background.
    while (!canvas.clientWidth || !canvas.clientHeight) await new Promise(r => setTimeout(r, 100));
    build();
    if (still.matches) settle();
    else {
        for (let i = 0; i < n; i++) { sx[i] = (Math.random() - .5) * 260; sy[i] = (Math.random() - .5) * 260; }
        started = performance.now();
        run();
    }

    const at = e => { const c = canvas.getBoundingClientRect(); return { x: e.clientX - c.left, y: e.clientY - c.top }; };
    addEventListener('pointermove', e => { mouse = at(e); run(); }, { passive: true });
    addEventListener('pointerdown', e => { mouse = at(e); pulses.push({ ...mouse, t: performance.now() }); run(); }, { passive: true });
    const leave = () => { mouse = null; run(); };
    document.documentElement.addEventListener('pointerleave', leave);
    addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') leave(); });
    addEventListener('pointercancel', leave);
    new ResizeObserver(() => {
        if (!canvas.clientWidth || !canvas.clientHeight || canvas.clientWidth === W && canvas.clientHeight === H) return;
        build(); settle();
    }).observe(canvas);
})();
