// How everything is put on the screen: thousands of small squares in one go, with light around them. Without WebGL2 the same squares are drawn one by one, and only the light is missing.
//
//   const p = createPanel(canvas)     p.size(w, h)  in dots of the screen     p.letters(font)  once the lettering is there
//   p.begin({ zoom, x, y })  a new picture, seen a little closer or shaken     p.end(light)  0 to 1: how much everything glows
//   p.sq(x, y, s, [r, g, b], a)  a square around x, y     p.tile(…)  the same without a glow     p.glow(x, y, r, color, a)  light     p.text(t, x, y, h, color, a)  figures, standing on y, x in the middle
const MOST = 26000, F = 12, SIGNS = '0123456789×+−';
const VS = `#version 300 es
layout(location=0) in vec2 q; layout(location=1) in vec4 A; layout(location=2) in vec4 B; layout(location=3) in vec4 U;
uniform vec2 R; uniform vec3 V; uniform float K; out vec2 v; out vec4 c; flat out vec4 u;
void main() { v = q; c = B; u = U; vec2 s = A.zw; if (K < 1. && U.x < .5) { vec2 m = max(s, vec2(1.7 / K)); c.a *= s.x * s.y / (m.x * m.y); s = m; } if (K < 1. && U.x > 2.5) c.a = 0.; vec2 p = (A.xy + (q - .5) * s - R * .5) * V.x + R * .5 + V.yz; gl_Position = vec4(p.x / R.x * 2. - 1., 1. - p.y / R.y * 2., 0., 1.); }`, FS = `#version 300 es
precision mediump float; in vec2 v; in vec4 c; flat in vec4 u; uniform sampler2D T; out vec4 o;
void main() { float a = c.a; if (u.x > .5 && u.x < 1.5) a *= pow(max(0., 1. - length(v - .5) * 2.), 2.3); else if (u.x > 1.5 && u.x < 2.5) a *= texture(T, vec2(mix(u.y, u.z, v.x), v.y)).a; if (a < .003) discard; o = vec4(c.rgb * a, a * (1. - u.w)); }`;
const VP = `#version 300 es
out vec2 v; void main() { v = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(v * 2. - 1., 0., 1.); }`, BLUR = `#version 300 es
precision mediump float; in vec2 v; uniform sampler2D T; uniform vec2 d; out vec4 o;
void main() { o = texture(T, v) * .227 + (texture(T, v + d * 1.385) + texture(T, v - d * 1.385)) * .316 + (texture(T, v + d * 3.231) + texture(T, v - d * 3.231)) * .0703; }`, SHOW = `#version 300 es
precision mediump float; in vec2 v; uniform sampler2D T; uniform sampler2D S; uniform float k; out vec4 o; void main() { o = vec4((texture(T, v).rgb * .42 + texture(S, v).rgb * .8) * k, 0.); }`;

export function createPanel(canvas) {
    let atlas = null, marks = {}; const sheet = document.createElement('canvas'), draw = font => { const x = sheet.getContext('2d'), h = 96; sheet.width = 1024; sheet.height = 128; x.font = `${font}`.replace('SIZE', `${h}px`); x.textBaseline = 'alphabetic'; x.fillStyle = '#fff'; let at = 6; for (const s of SIGNS) { const w = Math.ceil(x.measureText(s).width); x.fillText(s, at, 100); marks[s] = [(at - 4) / 1024, (at + w + 4) / 1024, (w + 8) / h, w / h]; at += w + 10; } };
    let gl = null; try { gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); } catch { /* the plain way, then */ } return gl ? glow(gl) : plain();

    /* ---------- with light ---------- */

    function glow(gl) {
        const D = new Float32Array(MOST * F); let n = 0, W = 1, H = 1, V = [1, 0, 0], P = {}, vao, buf, small = [], lost = false, font = null;
        const program = (vs, fs, names) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p)); const o = { p }; for (const k of names) o[k] = gl.getUniformLocation(p, k); return o; };
        function make() {
            P = { main: program(VS, FS, ['R', 'V', 'K', 'T']), blur: program(VP, BLUR, ['T', 'd']), show: program(VP, SHOW, ['T', 'S', 'k']) }; vao = gl.createVertexArray(); gl.bindVertexArray(vao); const q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, D.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, F * 4, i * 16); gl.vertexAttribDivisor(i + 1, 1); }
            gl.bindVertexArray(null); gl.enable(gl.BLEND); small = []; size(W, H); if (font) letters(font);
        }
        function letters(f) { font = f; draw(f); atlas = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, atlas); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); }
        const target = (w, h) => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
        function size(w, h) { W = w; H = h; if (gl.isContextLost()) return; for (const o of small) { gl.deleteTexture(o.t); gl.deleteFramebuffer(o.f); } const k = Math.max(3, Math.round(Math.max(w, h) / 560)), a = Math.ceil(w / k), b = Math.ceil(h / k); small = [target(a, b), target(a, b), target(Math.ceil(a / 3), Math.ceil(b / 3)), target(Math.ceil(a / 3), Math.ceil(b / 3))]; }
        const put = (x, y, w, h, c, a, kind, u0, u1, add) => { if (n >= MOST || a <= 0) return; const i = n++ * F; D[i] = x; D[i + 1] = y; D[i + 2] = w; D[i + 3] = h; D[i + 4] = c[0] / 255; D[i + 5] = c[1] / 255; D[i + 6] = c[2] / 255; D[i + 7] = a > 1 ? 1 : a; D[i + 8] = kind; D[i + 9] = u0; D[i + 10] = u1; D[i + 11] = add; };
        function squares(k, w, h) { gl.useProgram(P.main.p); gl.bindVertexArray(vao); gl.uniform2f(P.main.R, W, H); gl.uniform3f(P.main.V, ...V); gl.uniform1f(P.main.K, k); gl.uniform1i(P.main.T, 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, atlas); gl.viewport(0, 0, w, h); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.bindVertexArray(null); }
        function blur(from, to, x, y) { gl.bindFramebuffer(gl.FRAMEBUFFER, to.f); gl.viewport(0, 0, to.w, to.h); gl.useProgram(P.blur.p); gl.uniform1i(P.blur.T, 0); gl.uniform2f(P.blur.d, x / from.w, y / from.h); gl.bindTexture(gl.TEXTURE_2D, from.t); gl.drawArrays(gl.TRIANGLES, 0, 3); }
        canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; }); canvas.addEventListener('webglcontextrestored', () => { lost = false; make(); }); make();
        return {
            light: true, size, letters, get count() { return n; }, begin({ zoom = 1, x = 0, y = 0 } = {}) { n = 0; V = [zoom, x, y]; },
            sq(x, y, s, c, a) { const o = (s & 1) / 2; put(Math.round(x - o) + o, Math.round(y - o) + o, s, s, c, a, 0, 0, 0, 0); }, tile(x, y, w, h, c, a) { put(x + w / 2, y + h / 2, w, h, c, a, 3, 0, 0, 0); }, glow(x, y, r, c, a) { put(x, y, r * 2, r * 2, c, a, 1, 0, 0, 1); },
            text(t, x, y, h, c, a) { t = String(t); let w = 0; for (const s of t) w += (marks[s]?.[3] || 0) * h; let at = x - w / 2; for (const s of t) { const m = marks[s]; if (!m) continue; put(at + m[2] * h / 2 - 4 / 96 * h, y + (64 - 100) / 96 * h, m[2] * h, 128 / 96 * h, c, a, 2, m[0], m[1], 0); at += m[3] * h; } },
            end(light = 1) {
                if (lost || !small.length) return; gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D, 0, n * F); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); if (light > 0) { gl.bindFramebuffer(gl.FRAMEBUFFER, small[0].f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); squares(small[0].w / W, small[0].w, small[0].h); gl.disable(gl.BLEND); blur(small[0], small[1], 1, 0); blur(small[1], small[0], 0, 1); blur(small[0], small[2], 1.5, 0); blur(small[2], small[3], 0, 1.2); blur(small[3], small[2], 1.6, 0); blur(small[2], small[3], 0, 1.6); gl.enable(gl.BLEND); }
                gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clearColor(7 / 255, 9 / 255, 12 / 255, 1); gl.clear(gl.COLOR_BUFFER_BIT); squares(1, W, H); if (light > 0) { gl.blendFunc(gl.ONE, gl.ONE); gl.viewport(0, 0, W, H); gl.useProgram(P.show.p); gl.uniform1i(P.show.T, 0); gl.uniform1i(P.show.S, 1); gl.uniform1f(P.show.k, light); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, small[3].t); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, small[0].t); gl.drawArrays(gl.TRIANGLES, 0, 3); }
            }
        };
    }

    /* ---------- without ---------- */

    function plain() {
        const x = canvas.getContext('2d'), sprites = new Map(); let W = 1, H = 1, face = 'sans-serif'; const css = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a.toFixed(3)})`; return {
            light: false, count: 0, size(w, h) { W = w; H = h; }, letters(f) { face = f; }, begin({ zoom = 1, x: u = 0, y: v = 0 } = {}) { x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#07090C'; x.fillRect(0, 0, W, H); x.setTransform(zoom, 0, 0, zoom, W / 2 * (1 - zoom) + u, H / 2 * (1 - zoom) + v); },
            sq(u, v, s, c, a) { if (a <= 0) return; x.fillStyle = css(c, Math.min(1, a)); x.fillRect(Math.round(u - s / 2), Math.round(v - s / 2), s, s); }, tile(u, v, w, h, c, a) { x.fillStyle = css(c, a); x.fillRect(u, v, w, h); },
            glow(u, v, r, c, a) { const k = c.join(); let s = sprites.get(k); if (!s) { s = document.createElement('canvas'); s.width = s.height = 64; const y = s.getContext('2d'), g = y.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [at, q] of [[0, 1], [.3, .44], [.6, .12], [1, 0]]) g.addColorStop(at, css(c, q)); y.fillStyle = g; y.fillRect(0, 0, 64, 64); if (sprites.size < 40) sprites.set(k, s); } x.globalCompositeOperation = 'lighter'; x.globalAlpha = Math.min(1, a); x.drawImage(s, u - r, v - r, r * 2, r * 2); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; },
            text(t, u, v, h, c, a) { x.font = face.replace('SIZE', `${h}px`); x.textAlign = 'center'; x.fillStyle = css(c, Math.min(1, a)); x.fillText(t, u, v); }, end() {}
        };
    }
}
