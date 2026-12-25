// How the games draw. Everything is made of fine square pixels, each with its own brightness, like a very sharp LED panel.
// Shapes are drawn smooth on a tiny canvas first and then read back, one brightness per pixel.
const pixels = (() => {
    const INK = [242, 245, 247], SIGNAL = [200, 255, 62], WARM = [232, 255, 178];
    const sheet = (w, h = w) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
    const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    const css = ([r, g, b], a = 1) => `rgba(${Math.min(255, Math.round(r))},${Math.min(255, Math.round(g))},${Math.min(255, Math.round(b))},${a.toFixed(3)})`;
    const inner = q => q < 3 ? q : q - Math.max(1, Math.round(q * .18));

    // Choose the pixel: about two and a half screen points wide on a big board, one and a half on a small one, and an odd number to a cell.
    const fit = (cell, unit) => {
        let q = Math.max(1, Math.round(unit * (cell > 62 * unit ? 2.6 : 1.4)));
        while (q > 1 && cell / q < 19) q--;
        const n = Math.floor(cell / q);
        return [Math.max(9, n % 2 ? n : n - 1), q];
    };
    const mask = (n, paint) => {
        const c = sheet(n), x = c.getContext('2d', { willReadFrequently: true });
        x.translate(n / 2, n / 2); x.scale(n / 2, n / 2); x.lineCap = x.lineJoin = 'round'; x.fillStyle = x.strokeStyle = '#fff'; x.lineWidth = .17;
        paint(x);
        const d = x.getImageData(0, 0, n, n).data;
        return Float32Array.from({ length: n * n }, (_, i) => d[i * 4 + 3] / 255);
    };
    const soften = (a, n, r) => {
        r = Math.max(1, Math.round(r));
        for (const [step, line] of [[1, n], [n, 1], [1, n], [n, 1]]) {
            const out = new Float32Array(n * n);
            for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) { let s = 0; for (let o = -r; o <= r; o++) if (i + o >= 0 && i + o < n) s += a[k * line + (i + o) * step]; out[k * line + i * step] = s / (2 * r + 1); }
            a = out;
        }
        return a;
    };
    // Shade w by h pixels one at a time, then blow them up and cut the hairlines between them.
    const cuts = new Map();
    const panel = (w, h, q, shade) => {
        const tiny = sheet(w, h), t = tiny.getContext('2d'), d = t.createImageData(w, h), c = sheet(w * q, h * q), x = c.getContext('2d'), s = inner(q);
        for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) { const p = shade(i, j, k); if (p && p[1] > .012) { d.data.set(p[0], k * 4); d.data[k * 4 + 3] = Math.min(1, p[1]) * 255; } }
        t.putImageData(d, 0, 0);
        x.imageSmoothingEnabled = false; x.drawImage(tiny, 0, 0, w * q, h * q);
        if (s < q) {
            if (!cuts.has(q)) { const m = sheet(q), y = m.getContext('2d'); y.fillRect(0, 0, s, s); cuts.set(q, x.createPattern(m, 'repeat')); }
            x.globalCompositeOperation = 'destination-in'; x.fillStyle = cuts.get(q); x.fillRect(0, 0, w * q, h * q);
        }
        return c;
    };
    const box = (x, r, round) => { x.beginPath(); x.moveTo(0, -r); x.arcTo(r, -r, r, r, round); x.arcTo(r, r, -r, r, round); x.arcTo(-r, r, -r, -r, round); x.arcTo(-r, -r, r, -r, round); x.closePath(); };
    const bodies = new Map();
    const body = n => { if (!bodies.has(n)) { const b = mask(n, x => { box(x, .84, .3); x.fill(); }), s = soften(b, n, n * .035); bodies.set(n, [b, b.map((v, i) => v * Math.max(0, 1 - s[i]) * 2)]); } return bodies.get(n); };

    // A piece: a dark tile lit from above, with its sign glowing on it. `hot` is the same tile switched on.
    const tile = (n, q, sign, look = 'cool') => {
        const [b, rim] = body(n), a = sign ? mask(n, x => { x.scale(.58, .58); x.lineWidth = .23; sign(x); }) : new Float32Array(n * n), g = soften(a, n, n * .07);
        return panel(n, n, q, (i, j, k) => {
            const up = 1 - j / n;
            if (look === 'hot') return [mix(mix(SIGNAL, [120, 160, 20], .55 * (1 - up)), mix([10, 14, 4], SIGNAL, .08), a[k]).map(v => v + rim[k] * 60 * (1 - a[k])), b[k]];
            if (look === 'solid') return [mix(INK, [150, 164, 178], .5 * (1 - up)).map(v => v + rim[k] * 40), b[k]];
            const base = [22 + 18 * up, 29 + 22 * up, 37 + 27 * up].map((v, c) => v + rim[k] * (up * 70 + 14) + g[k] * [58, 66, 74][c]);
            return [mix(base, INK, a[k]), b[k]];
        });
    };
    // Light falling on the panel around a point.
    const light = (n, q, tint, power = 2.2, heart = 0) => panel(n, n, q, (i, j) => { const r = Math.hypot(i - (n - 1) / 2, j - (n - 1) / 2) / (n / 2); return r < 1 ? [mix(tint, [255, 255, 255], heart * (1 - r) ** 5), (1 - r) ** power] : null; });
    // A soft halo of anything already drawn.
    const bloom = (c, grow = 1.7) => {
        const W = c.width * grow, tiny = sheet(W / 14), half = sheet(W / 4), out = sheet(W), k = tiny.width / W, t = tiny.getContext('2d'), h = half.getContext('2d'), o = out.getContext('2d');
        for (const x of [t, h, o]) { x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; }
        t.drawImage(c, (W - c.width) / 2 * k, (W - c.height) / 2 * k, c.width * k, c.height * k);
        h.drawImage(tiny, 0, 0, half.width, half.height); o.drawImage(half, 0, 0, out.width, out.height);
        return out;
    };
    // A length of wire, one cell long, lying along x; `dash` breaks it up.
    const wire = (n, q, tint, dash = 0) => {
        const fall = dash ? [1, .16] : [1, .5, .2, .07], r = fall.length - 1;
        return panel(n, 2 * r + 1, q, (i, j) => dash && i % (2 * dash) >= dash ? null : [mix(tint, [255, 255, 255], j === r && !dash ? .35 : 0), fall[Math.abs(j - r)]]);
    };
    const upright = c => { const o = sheet(c.height, c.width), x = o.getContext('2d'); x.transform(0, 1, 1, 0, 0, 0); x.drawImage(c, 0, 0); return o; };
    // Four corners around a cell, or its whole edge.
    const corners = (n, q, tint, long = .22) => {
        const thick = Math.max(1, Math.round(n / 16)), run = Math.round(n * long);
        return panel(n, n, q, (i, j) => { const x = Math.min(i, n - 1 - i), y = Math.min(j, n - 1 - j), edge = Math.min(x, y); return edge < thick && Math.max(x, y) < run ? [tint, edge ? .8 : 1] : null; });
    };
    const noise = (x, y, s) => { let h = Math.imul(x * 374761 + y * 668265 + s * 9176 + 1, 2654435761); h = Math.imul(h ^ (h >>> 15), 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
    const cloud = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, f = t => t * t * (3 - 2 * t), a = noise(i, j, s), b = noise(i + 1, j, s), c = noise(i, j + 1, s), d = noise(i + 1, j + 1, s); return a + (b - a) * f(u) + (c - a) * f(v) + (a - b - c + d) * f(u) * f(v); };
    // The faint pixels of the panel itself.
    const mesh = (ctx, q, a) => { const c = sheet(q), x = c.getContext('2d'), s = Math.max(1, inner(q) - (q > 3 ? 1 : 0)); x.fillStyle = css(INK, a); x.fillRect(0, 0, s, s); return ctx.createPattern(c, 'repeat'); };
    const dots = (ctx, gap, speck, a) => { const c = sheet(gap), x = c.getContext('2d'); x.fillStyle = css(INK, a); x.fillRect((gap - speck) >> 1, (gap - speck) >> 1, speck, speck); return ctx.createPattern(c, 'repeat'); };
    // The board itself: a dark panel of faint pixels, a frame, and a mark where cells meet.
    const board = (ctx, { left, top, cell, count, q, unit, grain }) => {
        const B = cell * count, s = inner(q), rim = Math.max(2, Math.round(3 * unit)), hair = Math.max(1, Math.round(unit)), arm = Math.round(cell * .3);
        ctx.fillStyle = '#07090C'; ctx.globalAlpha = .7; ctx.fillRect(left, top, B, B);
        ctx.save(); ctx.translate(left, top); ctx.fillStyle = grain; ctx.globalAlpha = 1; ctx.fillRect(0, 0, B - q + s, B - q + s); ctx.restore();
        ctx.fillStyle = css([58, 68, 79]);
        for (const [x, y, w, h] of [[left - rim, top - rim, B + 2 * rim, hair], [left - rim, top + B + rim - hair, B + 2 * rim, hair], [left - rim, top - rim, hair, B + 2 * rim], [left + B + rim - hair, top - rim, hair, B + 2 * rim]]) ctx.fillRect(x, y, w, h);
        ctx.fillStyle = css(INK, .7);
        for (const u of [0, 1]) for (const v of [0, 1]) { ctx.fillRect(u ? left + B + rim - arm : left - rim, v ? top + B + rim - hair : top - rim, arm, hair); ctx.fillRect(u ? left + B + rim - hair : left - rim, v ? top + B + rim - arm : top - rim, hair, arm); }
        ctx.fillStyle = css([92, 106, 120], .8);
        for (let j = 1; j < count; j++) for (let i = 1; i < count; i++) for (const u of [q, 0]) for (const v of [q, 0]) ctx.fillRect(left + i * cell - u, top + j * cell - v, s, s);
    };
    // A ring of light running over the board's own pixels.
    let pool;
    const wave = (ctx, { left, top, cell, count, bright }, x, y, r, wide, a, tint) => {
        const B = cell * count;
        if (!pool || pool.width !== B) pool = sheet(B);
        const p = pool.getContext('2d'), g = p.createRadialGradient(x - left, y - top, Math.max(0, r - wide), x - left, y - top, r + wide);
        for (const [at, v] of [[0, 0], [.3, .25], [.5, 1], [.7, .25], [1, 0]]) g.addColorStop(at, css(tint, v));
        p.globalCompositeOperation = 'copy'; p.fillStyle = g; p.fillRect(0, 0, B, B);
        p.globalCompositeOperation = 'destination-in'; p.fillStyle = bright; p.fillRect(0, 0, B, B);
        ctx.globalAlpha = a; ctx.drawImage(pool, left, top);
    };
    // A screen of its own: draw on it as usual, and `show` puts it up as fine pixels with a hairline between them.
    const screen = () => {
        const c = document.createElement('canvas'), g = c.getContext('2d'); let q = 1, gaps;
        return {
            g,
            size(ctx, w, h, fine) {
                q = Math.max(1, Math.round(fine)); while (w * h / q / q > 520000) q++;
                c.width = Math.ceil(w / q); c.height = Math.ceil(h / q);
                const t = sheet(q), x = t.getContext('2d'), s = q - Math.max(1, Math.round(q * .18)); x.fillStyle = css([7, 9, 12], q < 3 ? .3 : .62); x.fillRect(s, 0, q - s, q); x.fillRect(0, s, s, q - s);
                gaps = q > 1 ? ctx.createPattern(t, 'repeat') : 'transparent';
            },
            clear() { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, c.width, c.height); g.setTransform(1 / q, 0, 0, 1 / q, 0, 0); },
            show(ctx) { ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false; ctx.drawImage(c, 0, 0, c.width * q, c.height * q); ctx.fillStyle = gaps; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); }
        };
    };
    const path = (x, ...pts) => { x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); };
    return { INK, SIGNAL, WARM, css, mix, inner, fit, panel, mask, soften, tile, light, bloom, wire, upright, corners, cloud, noise, mesh, dots, board, wave, screen, path, box };
})();
