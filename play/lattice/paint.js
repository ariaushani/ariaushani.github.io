// Flat squares on nothing, as on the home page: every one its own place, size, turn, color and strength.
//   const P = createPaint(canvas)     P.size(w, h)     P.dot(x, y, size, color, alpha, turn)  middle, device pixels     P.show()
export const INK = [.949, .961, .969], LIME = [.784, 1, .243];
export function createPaint(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: true }); if (!gl) throw new Error('no WebGL 2');
    const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }, prog = gl.createProgram();
    gl.attachShader(prog, make(gl.VERTEX_SHADER, `#version 300 es
    layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform vec2 res; out vec2 mid, turn; out float half_; out vec4 ink;
    void main() { mid = a.xy; half_ = a.z * .5; turn = vec2(cos(a.w), sin(a.w)); ink = b; gl_Position = vec4(a.xy / res * vec2(2, -2) + vec2(-1, 1), 0, 1); gl_PointSize = ceil(a.z * (abs(turn.x) + abs(turn.y))) + 2.; }`));
    // Edges are blended by hand: razor sharp at rest, smooth in flight.
    gl.attachShader(prog, make(gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float; in vec2 mid, turn; in float half_; in vec4 ink; uniform vec2 res; out vec4 o;
    void main() { vec2 q = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) - mid; q = vec2(q.x * turn.x + q.y * turn.y, q.y * turn.x - q.x * turn.y); vec2 d = clamp(half_ + .5 - abs(q), 0., 1.); float a = d.x * d.y * ink.a; o = vec4(ink.rgb * a, a); }`));
    gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog)); gl.useProgram(prog); const res = gl.getUniformLocation(prog, 'res'), buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    let data = new Float32Array(8 * 16384), n = 0, w = 1, h = 1; const room = () => { gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); } }; room();
    return {
        size(a, b) { w = canvas.width = a; h = canvas.height = b; gl.viewport(0, 0, w, h); gl.uniform2f(res, w, h); }, get count() { return n; },
        dot(x, y, size, c, alpha = 1, turn = 0) { if (alpha <= .004 || size <= 0) return; if (n * 8 + 8 > data.length) { const d = new Float32Array(data.length * 2); d.set(data); data = d; room(); } const k = n++ * 8; data[k] = x; data[k + 1] = y; data[k + 2] = size; data[k + 3] = turn; data[k + 4] = c[0]; data[k + 5] = c[1]; data[k + 6] = c[2]; data[k + 7] = alpha; },
        show() { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (n) { gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * 8); gl.drawArrays(gl.POINTS, 0, n); } P_last = n; n = 0; }, get last() { return P_last; }
    };
}
let P_last = 0;
