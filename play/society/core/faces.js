// Portraits. A head is built as a small landscape (skull, brow, nose, lips, by inherited features and age), turned,
// lit by one fire from the left, and then set in 128 x 128 dots with few steps of light. No pictures are loaded.
//   face({ seed, sex, age, role, mood, like, size, turn, ground }) → a new canvas, size x size css pixels
//     like: [mother, father], each a seed or { seed, like }     turn: -1 looks to our left, 1 to our right, else by seed
//     ground: false leaves the background empty                  prepare([{…}, …]): draw ahead of time, when it is quiet
import { genes, looks, describe, trait } from './people.js';
export { person, describe, NAMES } from './people.js';

const N = 128, NN = N * N, PI = Math.PI;
const { min, max, abs, sin, cos, sqrt, pow, floor, hypot } = Math;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
const sq = v => v * v;
const step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const G = new Float32Array(1025); for (let i = 0; i < 1024; i++) G[i] = Math.exp(-i / 128);          // exp(-t), 0 to 8
const gauss = t => t >= 7.99 ? 0 : G[(t * 128) | 0];
const hash2 = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const noise = (x, y) => { const i = floor(x), j = floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return mix(mix(hash2(i, j), hash2(i + 1, j), a), mix(hash2(i, j + 1), hash2(i + 1, j + 1), a), b); };
function spline(pts) {                                      // a smooth line through [x, y] points, x rising
  const n = pts.length, m = pts.map((p, i) => { const a = pts[max(0, i - 1)], b = pts[min(n - 1, i + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); });
  return x => {
    if (x <= pts[0][0]) return pts[0][1]; if (x >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0; while (x > pts[i + 1][0]) i++;
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], h = x1 - x0, t = (x - x0) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * y1 + (t3 - t2) * h * m[i + 1];
  };
}

// ---------- colours: ramps from the deepest shadow to the brightest light ----------
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const STEPS = 16;
const ramp = stops => {                                     // 5 stops → 16 steps
  const c = stops.map(s => typeof s === 'string' ? hex(s) : s), out = new Float32Array(STEPS * 3);
  for (let i = 0; i < STEPS; i++) { const t = i / (STEPS - 1) * (c.length - 1), k = min(c.length - 2, floor(t)); for (let j = 0; j < 3; j++) out[i * 3 + j] = mix(c[k][j], c[k + 1][j], t - k); }
  return out;
};
const SKIN = [['#28120f', '#5b2f22', '#9a5e3e', '#c88e5e', '#eec693'], ['#220f12', '#4c271d', '#865036', '#bb7b50', '#edbd85'], ['#190b10', '#381b1b', '#653829', '#98603e', '#d9a06b'], ['#110910', '#26131a', '#472722', '#754734', '#bf8a60']];
const LIPS = [['#2c0f10', '#66281f', '#a34e3c', '#cf7c5f', '#f5bf9c'], ['#260c0e', '#571f1b', '#8a3d30', '#b96650', '#eaaa88'], ['#1c090c', '#421819', '#6d2f2a', '#9a5144', '#d69478'], ['#15070b', '#301214', '#532424', '#7f4139', '#bd7e68']];
const toned = (set, t) => { const k = min(2, floor(t * 3)), u = t * 3 - k; return ramp(set[k].map((h, i) => { const a = hex(h), b = hex(set[k + 1][i]); return a.map((v, j) => mix(v, b[j], u)); })); };
const HAIR = ramp(['#0a0809', '#150f10', '#291c18', '#4d3527', '#94704c']), GREY = ramp(['#1b191b', '#403b3b', '#7b736d', '#b5aa9d', '#ece0cd']), HENNA = ramp(['#170908', '#35140d', '#632a16', '#9b4c25', '#dc8f4e']);
const M = {
  linen: ramp(['#231c1e', '#574a44', '#9a8873', '#d6c3a1', '#fdeecf']), raw: ramp(['#1f1715', '#4b3a2e', '#83694e', '#b99a72', '#ecd3a4']),
  leather: ramp(['#130b09', '#33190f', '#643619', '#9c602f', '#dba264']), gold: ramp(['#2a1507', '#6e420f', '#b67f22', '#edc04a', '#fff3b4']),
  blue: ramp(['#071319', '#12363c', '#22696a', '#4fae9f', '#b9f0d2']), red: ramp(['#1f0808', '#54170f', '#99331b', '#d1653a', '#ffbd85']),
  lapis: ramp(['#0a0c20', '#182650', '#2f478c', '#6080c2', '#b9cdf0']), green: ramp(['#0c1310', '#22342a', '#476450', '#86a17c', '#d3dcb0']),
  ochre: ramp(['#211309', '#5a3513', '#a0691f', '#d79e42', '#fbdd92']), indigo: ramp(['#0c0c18', '#1f2140', '#3b406f', '#6b719f', '#b8b9cf']),
};
const DYES = [['red', 'ochre'], ['indigo', 'raw'], ['green', 'ochre'], ['ochre', 'indigo'], ['red', 'indigo']];

// ---------- a surface: a grid of points, set into the picture with a depth ----------
const Z = new Float32Array(NN), ID = new Int8Array(NN), GU = new Float32Array(NN), GV = new Float32Array(NN), CR = new Float32Array(NN);
const [LV, PA, PB, PC, SP, RI, DI, SH, AO, NY] = Array.from({ length: 10 }, () => new Float32Array(NN));
let sheet = null;
const slots = [];
function slot(k, nu, nv) {
  const n = nu * nv; let s = slots[k];
  if (!s || s.cap < n) { s = slots[k] = { cap: n + 200 }; for (const a of ['x', 'y', 'z', 'nx', 'ny', 'nz', 'a', 'b', 'c']) s[a] = new Float32Array(n + 200); }
  s.nu = nu; s.nv = nv; return s;
}
function normals(s) {
  const { x, y, z, nx, ny, nz, nu, nv } = s;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const k = j * nu + i, l = i ? k - 1 : s.open ? k : k + nu - 2, r = i < nu - 1 ? k + 1 : s.open ? k : k - nu + 2, u = j ? k - nu : k, d = j < nv - 1 ? k + nu : k;
    const ax = x[r] - x[l], ay = y[r] - y[l], az = z[r] - z[l], bx = x[d] - x[u], by = y[d] - y[u], bz = z[d] - z[u];
    let X = ay * bz - az * by, Y = az * bx - ax * bz, W = ax * by - ay * bx; const q = 1 / (sqrt(X * X + Y * Y + W * W) || 1);
    nx[k] = X * q; ny[k] = Y * q; nz[k] = W * q;
  }
}
function raster(s, id, both) {                              // x and y in dots (y down), z towards us
  const { x, y, z, c, nu, nv } = s, cut = s.cut;
  for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) {
    const a = j * nu + i;
    for (let h = 0; h < 2; h++) {
      const p = h ? a + 1 : a, q = h ? a + nu + 1 : a + 1, r = a + nu;
      if (cut && c[p] <= 0 && c[q] <= 0 && c[r] <= 0) continue;
      const x0 = x[p], y0 = y[p], x1 = x[q], y1 = y[q], x2 = x[r], y2 = y[r], area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
      if (area > -1e-5 && area < 1e-5 || !both && area < 0) continue;
      const X0 = max(0, Math.ceil(min(x0, x1, x2))), X1 = min(N - 1, floor(max(x0, x1, x2))), Y0 = max(0, Math.ceil(min(y0, y1, y2))), Y1 = min(N - 1, floor(max(y0, y1, y2)));
      if (X0 > X1 || Y0 > Y1) continue;
      const q1 = 1 / area;
      for (let yy = Y0; yy <= Y1; yy++) for (let xx = X0; xx <= X1; xx++) {
        const w1 = ((xx - x0) * (y2 - y0) - (x2 - x0) * (yy - y0)) * q1, w2 = ((x1 - x0) * (yy - y0) - (xx - x0) * (y1 - y0)) * q1, w0 = 1 - w1 - w2;
        if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4) continue;
        const zz = w0 * z[p] + w1 * z[q] + w2 * z[r], k = yy * N + xx;
        if (zz <= Z[k] || cut && w0 * c[p] + w1 * c[q] + w2 * c[r] <= 0) continue;
        Z[k] = zz; ID[k] = id; GU[k] = i + (h ? w0 + w1 : w1); GV[k] = j + (h ? w1 + w2 : w2);
      }
    }
  }
}

// the fire stands at the left, a little above and before us; what is in its way throws a shadow
const LX = -.70, LY = .43, LZ = .57, AOX = [3, 4, 0, -4, -3, -4, 0, 4], AOY = [0, 4, 3, 4, 0, -4, -3, -4];
function light() {
  const sx = LX / .82 * 2.2, sy = -LY / .82 * 2.2, sz = LZ / .82 * 2.2 / SS;
  for (let y = 0, k = 0; y < N; y++) for (let x = 0; x < N; x++, k++) {
    const id = ID[k]; if (!id) continue;
    const q = slots[id], nu = q.nu, gu = GU[k], gv = GV[k], i = min(nu - 2, gu | 0), j = min(q.nv - 2, gv | 0), u = gu - i, v = gv - j, K = j * nu + i, D = K + nu;
    const a = (1 - u) * (1 - v), b = u * (1 - v), c = (1 - u) * v, d = u * v, z = Z[k], qx = q.nx, qy = q.ny, qz = q.nz, qa = q.a, qb = q.b, qc = q.c;
    let nx = qx[K] * a + qx[K + 1] * b + qx[D] * c + qx[D + 1] * d, ny = -(qy[K] * a + qy[K + 1] * b + qy[D] * c + qy[D + 1] * d), nz = qz[K] * a + qz[K + 1] * b + qz[D] * c + qz[D + 1] * d;
    if (id === 5) { nx *= 1.45; ny *= 1.3; nz = max(nz, .3); }                 // the planes of a face, a little clearer than they are
    const l = (nz < 0 ? -1 : 1) / (sqrt(nx * nx + ny * ny + nz * nz) || 1); nx *= l; ny *= l; nz *= l;
    PA[k] = qa[K] * a + qa[K + 1] * b + qa[D] * c + qa[D + 1] * d; PB[k] = qb[K] * a + qb[K + 1] * b + qb[D] * c + qb[D + 1] * d; PC[k] = qc[K] * a + qc[K + 1] * b + qc[D] * c + qc[D + 1] * d;
    const nl = nx * LX + ny * LY + nz * LZ; let sh = 0, ao = 0;
    if (nl > -.05) for (let t = 1; t < 11; t++) {
      const xx = (x + sx * t + .5) | 0, yy = (y + sy * t + .5) | 0; if (xx < 0 || yy < 0) break;
      const e = Z[yy * N + xx] - (z + sz * t); if (e > .025 && e < .75) { const n = min(1, (e - .02) * 9) * (1 - t * .048); if (n > sh) sh = n; }
    }
    for (let t = 0; t < 8; t++) { const xx = x + AOX[t], yy = y + AOY[t]; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue; const e = Z[yy * N + xx] - z; if (e > .03) ao += e > .3125 ? 1 : e * 3.2; }
    ao = 1 - ao * .085;
    const dif = max(0, nl * .95 + .05) * (1 - sh * .84), fill = max(0, nx * .7 + ny * .1 + nz * .45) * .13 + (ny > 0 ? ny * .05 : ny * -.15), hl = nx * -.395 + ny * .243 + nz * .887, fr = 1 - nz;
    LV[k] = (.07 + fill) * ao + dif * .86 * (.45 + .55 * ao); DI[k] = dif; SH[k] = sh; AO[k] = ao; NY[k] = ny;
    SP[k] = hl > .7 ? pow(hl, 20) * (1 - sh) : 0; RI[k] = nx > 0 ? fr * fr * fr * nx : 0; if (nx < 0 && nz < .62) LV[k] += (.62 - nz) * -nx * (1 - sh) * .3;
  }
}

// ---------- moods: what brows, lids, eyes, mouth and neck do ----------
const MOODS = {
  //        brow: in out  lift  pinch   lids: up low   gaze x y    mouth: corner  open press  cheek   head: turn nod tilt
  calm:   { bi: 0, bo: 0, bl: 0, pin: 0, lu: 1, ll: 1, gx: 0, gy: 0, mc: .012, op: 0, pr: 0, ch: 0, t: 0, n: 0, r: 0 },
  glad:   { bi: .02, bo: 0, bl: .035, pin: 0, lu: .82, ll: .5, gx: 0, gy: 0, mc: .085, op: .042, pr: 0, ch: 1, t: 0, n: -.05, r: .07 },
  angry:  { bi: -.105, bo: .05, bl: -.02, pin: 1, lu: .74, ll: .6, gx: 0, gy: .05, mc: -.05, op: 0, pr: 1, ch: .25, t: 0, n: .13, r: 0 },
  afraid: { bi: .1, bo: -.03, bl: .065, pin: .55, lu: 1.42, ll: 1.2, gx: .28, gy: .02, mc: -.045, op: .05, pr: 0, ch: 0, t: -.12, n: .02, r: -.05 },
  sad:    { bi: .095, bo: -.055, bl: -.01, pin: .3, lu: .68, ll: .95, gx: -.05, gy: -.3, mc: -.062, op: 0, pr: .1, ch: 0, t: .04, n: .15, r: -.09 },
  sly:    { bi: -.02, bo: .015, bl: .0, pin: 0, lu: .62, ll: .6, gx: .52, gy: .02, mc: .045, op: 0, pr: .25, ch: .4, t: -.14, n: .06, r: .06, one: 1 },
  proud:  { bi: .0, bo: .045, bl: .045, pin: 0, lu: .7, ll: .9, gx: 0, gy: -.08, mc: -.012, op: 0, pr: .5, ch: 0, t: .08, n: -.17, r: 0 },
};

// ---------- the head as numbers: everything a drawing needs to know about this person at this age ----------
function measure(o) {
  const g = genes(o.seed, o.like), age = o.age, f = o.sex === 'f', L = looks(o), m = MOODS[o.mood] || MOODS.calm;
  const s = k => g[k] * 2 - 1;                              // -1 to 1
  const kid = 1 - step(1, 17, age), baby = 1 - step(0, 6, age), old = step(48, 84, age), ripe = step(22, 58, age), grown = 1 - kid, man = f ? 0 : step(12, 21, age);
  const H = { g, L, m, f, kid, baby, old, ripe, grown, man, age, s };
  H.eyeY = -.015 - kid * .15 - baby * .09;
  const low = H.eyeY + 1;                                   // chin to eyes
  H.browY = H.eyeY + .185 + s('ridge') * -.012 + (f ? .02 : -.012 * man) + kid * .012 - old * .012;
  H.noseY = H.eyeY - low * (.375 + s('nose') * .055 - kid * .07 + old * .022);
  H.mouthY = H.eyeY - low * (.61 + s('lipY') * .03 - kid * .035 + old * .012);
  H.mouthY = min(H.mouthY, H.noseY - .195);
  H.ew = (.142 + s('eye') * .02 + (f ? .01 : -.004)) * (1 + kid * .17 + baby * .13);
  H.ex = .298 + s('apart') * .032 + s('wide') * .012 - kid * .008;
  H.tilt = .05 + s('tilt') * .13 - old * .07;
  H.open = (.47 + s('lid') * -.08 + (f ? .03 : 0) + kid * .1 - old * .09) * m.lu; H.openL = (.27 + kid * .05) * m.ll;
  H.mw = (.215 + s('mouth') * .042 - kid * .045 - baby * .015 + man * .008) * (1 + max(0, m.mc) * 2.2 - m.op * 1.1 * (m.mc < 0 ? 1 : 0));
  H.lu = max(.02, (.074 + s('lipU') * .026 + (f ? .008 : 0) - old * .03) * (1 - m.pr * .5) * (1 - max(0, m.mc) * 2));
  H.ll = max(.026, (.09 + s('lipL') * .028 + (f ? .007 : 0) - old * .024) * (1 - m.pr * .4) * (1 - max(0, m.mc) * 1.6));
  H.mc = m.mc * (1 + kid * .1) - old * .014 + s('asym') * .006; H.op = m.op * (1 + s('lipL') * .2);
  const fat = s('cheek') * .7 + kid * .85 + baby * .7 + (1 - ripe) * .22 * grown - ripe * .12 - old * .4, W = 1 + s('wide') * .07 - s('long') * .035 + kid * .025;
  H.wS = (.735 + s('temple') * .02 + kid * .025) * (.5 + W / 2);
  const wC = (.675 + s('bone') * .025 + s('wide') * .012 - kid * .005 + old * .005) * W;
  const wM = (.605 + fat * .04 + s('jaw') * .03 + kid * .03 - old * .012) * W;
  const wJ = (.49 + s('jaw') * .062 + man * .03 + fat * .026 + kid * .012 + baby * .025 - (f ? .03 * grown : 0) + old * .012) * W;
  const wB = (.29 + s('chin') * .055 + man * .035 + s('square') * man * .04 - kid * .012 - (f ? .018 * grown : 0)) * W;
  const jy = -.62 + s('square') * -.045;
  H.top = TOP;
  H.w = spline([[-.87, wB], [jy, wJ], [-.36, wM], [-.06, wC], [H.top, H.wS]]);
  const co = s('chinOut') * .055 - kid * .06 + old * .035, mz = (g.tone - .4) * .03 + s('lipL') * .015;
  H.fz = spline([[-.87, .80 + co], [-.7, .775 + co * .5], [H.mouthY, .80 + mz - old * .03], [H.noseY, .80], [H.eyeY, .775], [H.browY, .84 + s('ridge') * .02 * man], [H.top + .02, .85 + kid * .035]]);
  H.b = spline([[-.87, .28], [-.62, -.28], [-.4, -.58], [-.1, -.86], [H.top, -.95]]);
  H.fT = H.fz(H.top); H.flat = .77 + s('wide') * -.02;
  // small landscapes: x (both sides), y, width, height up, height down, how much
  const F = H.F = [], add = (x, y, sx, up, dn, a) => a && F.push([x, y, 1 / sx, 1 / up, 1 / dn, a]);
  const deep = .085 + s('deep') * .03 - kid * .028 + old * .032;
  add(H.ex - .01, H.eyeY + .02, .165, .105, .12, -deep); add(H.ex, H.eyeY, H.ew * .78, .07, .062, .062);
  add(.24, H.browY - .015, .17, .075, .05, .012 + (.026 + s('ridge') * .024) * man + old * .012 + m.pin * .012);
  add(.05, H.browY - .01, .055, .06, .05, m.pin * .028);
  add(.43, H.eyeY - .17, .13, .09, .1, .042 + s('bone') * .034 + ripe * .008 + old * .016 - kid * .025 + m.ch * .03);
  add(.36, H.noseY + .02, .13, .12, .13, m.ch * .045 + kid * .03 + fat * .022);
  add(.40, H.mouthY + .04, .13, .14, .16, fat * .042 - ripe * .022 * (1 - g.cheek * .6) - s('bone') * .012);
  add(.0, H.mouthY, .23, .16, .14, .028 + mz * .6); add(.0, -.87, .15, .09, .1, .03 + s('chinOut') * .02 + man * .012 - kid * .01);
  add(.0, (H.mouthY - .87) / 2 - .03, .16, .035, .04, -.03);
  add(.56, .25, .1, .16, .2, -.012 - old * .035); add(.0, .42, .4, .2, .2, .012 + kid * .02);
  add(.31, -.74, .1, .09, .11, old * .034); add(.23, -.7, .05, .1, .1, -old * .022);
  if (g.square > .7 && man) add(0, -.88, .022, .07, .07, -.024 * man);                       // a cleft chin
  // nose
  const nh = (1 - kid * .42 - baby * .1) * (f ? .92 : 1); H.bridge = (.1 + s('bridge') * .045 - (g.tone - .5) * .02) * nh; H.tipH = (.245 + s('nose') * .035 + old * .02 + man * .015) * nh;
  H.hook = s('hook') * .042 * grown + old * .012 - kid * .02; H.noseW = (.082 + s('noseW') * .024 + man * .004) * (1 - kid * .12); H.tip = .05 + s('tip') * .022;
  // hair colour
  H.white = L.grey; H.wig = L.hair === 'bob' && L.beard === 'none' && trait(o.seed, 'wig') < .7; H.scale = 41.5 * (1 - kid * .08 - baby * .03);
  return H;
}
const smile = (H, X) => H.mc * (X * X - .32) ;             // how the line between the lips runs, X -1 to 1

function dent(H, x, y, F, n) {                              // how far the skin stands out here
  const ax = abs(x); let d = 0;
  for (let i = 0; i < n; i++) { const q = F[i], u = (ax - q[0]) * q[2], v = q[5], w = q[6] + u * u; if (w < 7.9) d += v * gauss(w); }
  // nose
  const t = (H.browY - .03 - y) / (H.browY - .03 - H.noseY);
  if (t > -.25 && t < 1.32 && ax < .42) {
    const tt = clamp(t), under = t > 1.02 ? 1 - step(1.02, 1.18, t) : 1, h = (mix(H.bridge, H.tipH, pow(tt, 1.35)) + H.hook * sin(PI * tt)) * under * step(-.25, .12, t), w = mix(.062, H.noseW * .82, tt), u = ax / w;
    d += h * (.74 * gauss(u * u * u * .8) + .26 * gauss(u * u * .2));
    const v = (y - H.noseY) / .085; d += H.tip * gauss(u * u * .9 + v * v) * under;
    const aw = H.noseW * 1.32, p = (ax - aw) / (H.noseW * .5), q = (y - H.noseY + .012) / .062; d += (.075 + H.tip * .5) * gauss(p * p + q * q) * (1 - H.kid * .3);
  }
  // lips
  const X = x / H.mw, my = y - H.mouthY;
  if (X > -1.35 && X < 1.35 && my > -.3 && my < .2) {
    const c = smile(H, clamp(X, -1, 1)), e = sqrt(max(0, 1 - X * X)), a = (my - c - H.op * .3 * e - H.lu * .45) / (H.lu * .75), b = (my - c + H.op * .9 * e + H.ll * .5) / (H.ll * .72);
    d += e * (.012 + H.lu * .16) * gauss(a * a) + e * (.03 + H.ll * .3) * gauss(b * b);
    const l = (my - c) / .02; d -= .022 * gauss(l * l) * (X * X < 1 ? 1 : 0);
    const k = (abs(X) - 1.04) / .16, kk = (my - smile(H, 1)) / .045; d -= (.006 + H.m.ch * .012) * gauss(k * k + kk * kk);
    const ph = x / .028; if (my > H.lu) d -= .012 * gauss(ph * ph + (my - H.lu - .05) * (my - H.lu - .05) * 500);
  }
  return d;
}

// ---------- drawing ----------
const IDS = { body: 1, neck: 2, ear1: 3, ear2: 4, head: 5, beard: 6, hair: 7, over: 8, bun: 9, bun2: 10, ring1: 11, ring2: 12, reed: 13, lock: 14, lock2: 15 };
const COLS = 68, TOP = .30, YS = [];                       // the grid of the head: dense where the face is
const HU = new Float32Array(COLS), HS = new Float32Array(COLS), HC = new Float32Array(COLS);
for (let i = 0; i < COLS; i++) { const t = i / (COLS - 1) * 2 - 1; HU[i] = PI * (.52 * t + .48 * t * t * t); }

for (let j = 0; j < 20; j++) YS.push(TOP + (1 - TOP) * pow(cos(j / 20 * PI / 2), .9));
for (let j = 0; j < 52; j++) YS.push(mix(TOP, -.86, j / 52));
for (let j = 0; j < 9; j++) YS.push(-.86 - .15 * sin(j / 8 * PI / 2));

// ---------- the one who sits for the portrait: set anew by draw(), read by everything below ----------
let o, H, g, L, m, f, age, kid, baby, old, ripe, grown, man, s, F, side, sy, cy, cn, sn, cr, sr, bc, bs, OX, OY, SS, se, hair, under, stub;
const PY = -.8, PZ = -.15, ZC = -.06, NR = YS.length;
function draw(who) {
  o = who; H = measure(o); ({ g, L, m, f, age, kid, baby, old, ripe, grown, man, s, F } = H);
  Z.fill(-99); ID.fill(0); CR.fill(0);
  side = o.turn != null ? o.turn : trait(o.seed, 'side') < .5 ? -1 : 1; se = trait(o.seed, 'scarS') < .5 ? -1 : 1;
  const yaw = clamp((o.turn != null ? side * .5 : side * (.2 + trait(o.seed, 'yaw') * .22)) + m.t * (side || 1), -.62, .62), nod = m.n + kid * .02, roll = m.r * (side || 1) + s('asym') * .025;
  cy = cos(yaw); sy = sin(yaw); cn = cos(nod); sn = sin(nod); cr = cos(roll); sr = sin(roll); bc = cos(yaw * .45); bs = sin(yaw * .45);
  SS = H.scale * o.zoom; OX = 63.5 - sy * 5; OY = 60.5 + kid * 7 + baby * 4 - (o.zoom - 1) * 14;
  for (let i = 0; i < COLS; i++) { const a = HU[i]; HS[i] = bulge(sin(a), .86); HC[i] = bulge(cos(a), H.flat); }
  doHead(); doEars(); doBody(); doHair(); doBeard(); doLines(); light(); return paint();
}
const bulge = (v, p) => v < 0 ? -pow(-v, p) : pow(v, p);
function put(q, k, x, y, z) {                               // a point of the head, turned and set into the picture
  const x1 = x * cy + z * sy, z1 = -x * sy + z * cy, y1 = y - PY, z2 = z1 - PZ, y2 = y1 * cn - z2 * sn, z3 = y1 * sn + z2 * cn;
  q.x[k] = OX + (x1 * cr - y2 * sr) * SS; q.y[k] = OY - (x1 * sr + y2 * cr + PY) * SS; q.z[k] = z3 + PZ;
}
function putB(q, k, x, y, z) { q.x[k] = OX + (x * bc + z * bs) * SS; q.y[k] = OY - y * SS; q.z[k] = -x * bs + z * bc; }
const cap = (y, top, e) => pow(max(0, 1 - pow(min(1, (y - TOP) / (top - TOP)), e)), 1 / e);
const SL = new Float32Array(3);
function slice(y) {                                         // half width, front, back of the skull at this height
  if (y >= TOP) { const c = cap(y, 1, 2.25); SL[0] = H.wS * c; SL[1] = ZC + (H.fT - ZC) * c; SL[2] = ZC + (-.95 - ZC) * c; }
  else if (y >= -.86) { SL[0] = H.w(y); SL[1] = H.fz(y); SL[2] = H.b(y); }
  else { const k = min(1, (-.86 - y) / .15), c = sqrt(max(0, 1 - k * k)); SL[0] = H.w(-.86) * (c * .86 + .14 * (1 - k)); SL[1] = mix(.42, H.fz(-.86), .25 + .75 * c); SL[2] = .28 + k * .1; }
  return SL;
}

function doHead() {
  const q = slot(IDS.head, COLS, NR); q.cut = false;
  for (let j = 0; j < NR; j++) {
    const y = YS[j], [w, fr, bk] = slice(y), zc = (fr + bk) / 2, d = (fr - bk) / 2; let n = 0;
    for (const p of F) { const v = (y - p[1]) * (y > p[1] ? p[3] : p[4]); p[6] = v * v; }
    const near = F.filter(p => p[6] < 7.9); n = near.length;
    for (let i = 0; i < COLS; i++) {
      const k = j * COLS + i, x = w * HS[i], c = HC[i]; let z = zc + d * c;
      if (c > 0) z += dent(H, x, y, near, n) * step(0, .45, c);
      put(q, k, x, y, z); q.a[k] = c > -.05 ? x : 9; q.b[k] = y; q.c[k] = HU[i];
    }
  }
  normals(q); raster(q, IDS.head);
}
function at(x, y) {                                         // where a point of the face is in the picture: [x, y, z]
  const q = slots[IDS.head]; let j = 0; while (j < NR - 2 && YS[j + 1] > y) j++;
  const w = slice(y)[0], S1 = Math.sign(x) * pow(min(1, abs(x) / w), 1 / .86); let i = 0; const a = Math.asin(S1); while (i < COLS - 2 && HU[i + 1] < a) i++;
  const u = clamp((a - HU[i]) / (HU[i + 1] - HU[i])), v = clamp((y - YS[j]) / (YS[j + 1] - YS[j])), k = j * COLS + i;
  const l = A => mix(mix(A[k], A[k + 1], u), mix(A[k + COLS], A[k + COLS + 1], u), v); return [l(q.x), l(q.y), l(q.z)];
}

function doEars() {
  if (L.over === 'hood') return;
  const earY = H.eyeY - .06, es = (.165 + s('ear') * .026 + old * .02 - kid * .01), out = .34 + s('earOut') * .24 + kid * .1;
  for (const e of [-1, 1]) {
    const id = e < 0 ? IDS.ear1 : IDS.ear2, R = 7, T = 15, p = slot(id, T, R), [w] = slice(earY); p.cut = false; p.open = false;
    for (let j = 0; j < R; j++) for (let i = 0; i < T; i++) {
      const r = j / (R - 1), t = -e * i / (T - 1) * PI * 2, k = j * T + i, u = cos(t) * r * (1 - .22 * step(.2, -1, sin(t))), v = sin(t) * r, rim = r > .55 && r < .95 ? .03 : r <= .55 ? -.012 : -.02;
      const along = (.05 + u * .1) * (es / .165);
      put(p, k, e * (w * .975 + along * out + rim), earY - .01 + v * es + u * .03, -.06 - along * .95); p.a[k] = r; p.b[k] = v;
    }
    normals(p); raster(p, id, true);
  }
  if (L.earring) for (const e of [-1, 1]) { const big = L.kind === 'ruler' || L.ears > .8; ball(e < 0 ? IDS.ring1 : IDS.ring2, e * (slice(earY)[0] + .06), earY - es - (big ? .075 : .03), -.09, big ? .06 : .035, big ? .075 : .04, .05, { kind: L.ears > .6 || L.kind === 'ruler' ? 'gold' : 'stone' }); }
}

function doBody() {                                         // neck and shoulders
  const heavy = s('neck'), nw = (.375 + heavy * .03 + man * .055 - kid * .07 - baby * .05 - (f ? .02 : 0) - old * .015), sh = (1 + heavy * .035) * (f ? .87 : .9 + man * .1) * (1 - kid * .24 - baby * .06) * (1 - old * .05), drop = .09 + kid * .07 + baby * .09 + (m === MOODS.afraid ? .06 : m === MOODS.proud ? -.03 : 0) - old * .02 + (m === MOODS.sad ? -.04 : 0);
  { const p = slot(IDS.neck, 33, 14); p.cut = false; p.open = false;
    for (let j = 0; j < 14; j++) for (let i = 0; i < 33; i++) {
      const y = mix(-.45, -1.42, j / 13), a = (i / 32 * 2 - 1) * PI, k = j * 33 + i, x = nw * (1 + .1 * step(-1.05, -1.4, y)) * sin(a); let z = mix(-.12, -.2, j / 13) + (nw * .98) * cos(a) + step(-.9, -1.2, y) * .02;
      const u = (abs(x) - mix(.33, .07, j / 13) * nw / .4) / .055; if (cos(a) > 0) z += (.02 + old * .018) * gauss(u * u) + man * .04 * gauss((sq(x / .07)) + sq((y + 1.04) / .07));
      putB(p, k, x + sy * .06 * (1 - j / 13), y + drop * j / 13, z + .02); p.a[k] = x; p.b[k] = y;
    }
    normals(p); raster(p, IDS.neck); }
  const sw = spline([[-2.4, 1.36], [-1.9, 1.33], [-1.66, 1.24], [-1.5, 1.1], [-1.38, .88], [-1.27, .62], [-1.16, .44], [-1.06, .36]]), sf = spline([[-2.4, .62], [-1.9, .56], [-1.6, .45], [-1.4, .33], [-1.25, .2], [-1.06, .1]]);
  { const p = slot(IDS.body, 49, 26); p.cut = false; p.open = false;
    for (let j = 0; j < 26; j++) for (let i = 0; i < 49; i++) {
      const y = mix(-1.06, -2.35, pow(j / 25, 1.15)), a = (i / 48 * 2 - 1) * PI, k = j * 49 + i, sa = sin(a), x = sw(y) * sh * Math.sign(sa) * pow(abs(sa), .9), fr = sf(y) * (1 - kid * .15), ca = cos(a);
      let z = -.2 + (fr + .2) * (ca > 0 ? pow(ca, .75) : ca * 1.2);
      if (ca > 0 && L.wear !== 'robe') { const cl = -1.4 + .1 * abs(x) + .1 * x * x, u = (y - cl) / .038; z += (.02 + old * .02 - kid * .01) * gauss(u * u) * step(.03, .16, abs(x)) * step(.95, .6, abs(x)); const v = x / .07, w = (y + 1.39) / .07; z -= .045 * gauss(v * v + w * w); const e = (y - cl + .11) / .06; z -= .018 * gauss(e * e) * step(.1, .3, abs(x)); }
      if (L.neck === 'broad' || L.wear === 'collar') { const r = hypot(x * .92, y + 1.12); if (r > .38 && r < .8) z += .025; }
      putB(p, k, x, y + drop, z); p.a[k] = x; p.b[k] = y;
    }
    normals(p); raster(p, IDS.body); }
}

// hair, cloth, beard: shells that follow the skull and may hang down
function shell(id, h) {
  const nu = 53, nv = h.nv || 42, p = slot(id, nu, nv); p.cut = true; p.open = false; p.h = h;
  const top = 1 + h.top; if (id === IDS.hair) under = h;
  for (let j = 0; j < nv; j++) {
    const t = j / (nv - 1), y = t < .4 ? H.top + (top - H.top) * cos(t / .4 * PI / 2) : mix(H.top, h.to, (t - .4) / .6);
    let w, fr, bk;
    if (y >= H.top) { const c = cap(y, top, h.e || 2.25); w = (H.wS + h.side) * c; fr = ZC + (H.fT + h.front - ZC) * c; bk = ZC + (-.95 - h.back - ZC) * c; }
    else {
      const [a, b, c] = slice(max(y, -.8)), dn = H.top - y, hang = h.hang || 0;
      w = mix(a + h.side, (H.wS + h.side) * (1 + (h.flare || 0) * dn), hang); fr = mix(b + h.front, .74 - .3 * step(-.5, -1.3, y), hang * step(H.top, -.2, y)); bk = mix(c - h.back, -.95 - h.back + dn * .06, hang);
    }
    const zc = (fr + bk) / 2, d = (fr - bk) / 2;
    for (let i = 0; i < nu; i++) {
      const u = i / (nu - 1) * 2 - 1, a = PI * (.7 * u + .3 * u * u * u), k = j * nu + i, sa = sin(a), ca = cos(a); let x = w * Math.sign(sa) * pow(abs(sa), .86), z = zc + d * Math.sign(ca) * pow(abs(ca), H.flat);
      const cov = h.mask(abs(a), y, x, a); let b = h.bump ? h.bump(a, y, x) : 0; if (cov < .05) b -= (.05 - max(cov, -.05)) * (h.edge ?? .5);
      put(p, k, x * (1 + b), y + (y > H.top ? b * .8 * (y - H.top) : 0), z + b * ca); p.a[k] = a; p.b[k] = y; p.c[k] = cov;
    }
  }
  normals(p); raster(p, id, true);
}
function ball(id, x, y, z, rx, ry, rz, kind) {
  const p = slot(id, 19, 11); p.cut = false; p.open = false; p.h = kind;
  for (let j = 0; j < 11; j++) for (let i = 0; i < 19; i++) { const b = j / 10 * PI, a = i / 18 * PI * 2, k = j * 19 + i; put(p, k, x + rx * sin(b) * sin(a), y + ry * cos(b), z + rz * sin(b) * cos(a)); p.a[k] = a; p.b[k] = cos(b); }
  normals(p); raster(p, id);
}
function tube(id, pts, r, kind) {                         // a braid or a reed along points of the head
  const n = 22, p = slot(id, 11, n), sp = [0, 1, 2].map(d => spline(pts.map((P, i) => [i / (pts.length - 1), P[d]]))); p.cut = false; p.open = false; p.h = kind;
  for (let j = 0; j < n; j++) { const t = j / (n - 1), R = r(t); for (let i = 0; i < 11; i++) { const a = i / 10 * PI * 2, k = j * 11 + i; put(p, k, sp[0](t) + R * sin(a), sp[1](t), sp[2](t) + R * cos(a)); p.a[k] = a; p.b[k] = t; } }
  normals(p); raster(p, id);
}

function doHair() {
  under = null;
  const line = .60 + s('line') * .06 + kid * .03, rec = L.reced, edge = a => (hash2(floor(a * 24), o.seed & 1023) - .5) * .035;
  // where the hair begins: over the brow, down before the ear, round it, and to the nape
  const own = (a, y) => {
    const fr = line + rec * .3 * (.55 + .45 * step(.05, .6, a)) + rec * rec * .5, tp = mix(fr, .40 + rec * .12, step(.45, .98, a));
    const e = a < 1.0 ? tp : a < 1.22 ? mix(.40 + rec * .12, -.02 + (f ? .06 : 0), step(1.0, 1.2, a)) : a < 1.95 ? mix(-.02 + (f ? .06 : 0), .1, step(1.2, 1.3, a)) - step(1.75, 1.95, a) * .5 : -.42;
    return y - e - edge(a);
  };
  const bald = rec > .8 ? (a, y) => min(own(a, y), .62 - (rec - .8) * .4 - y) : own;
  hair = L.hair;
  const covered = L.over === 'hood' || L.over === 'wrap' || L.over === 'turban';
  const rough = (n, k) => (a, y) => (noise(a * n + 9, y * n * .9 + (o.seed & 63)) - .5) * k;
  const thin = 1 - rec * .5, long = f ? 1 : .8;
  if (covered && hair !== 'braids' && hair !== 'long' && hair !== 'locks' && hair !== 'waves') hair = 'under';
  if (L.over === 'hood') hair = 'none';
  let over = L.over; if (over === 'cloth') { if (hair === 'round' || hair === 'curls') over = 'strip'; else if (hair === 'bob' || hair === 'locks' || hair === 'bun') hair = 'under'; }
  const H1 = IDS.hair;
  if (hair === 'crop') shell(H1, { kind: 'crop', top: .028 * thin, side: .018, front: .012, back: .03, to: -.5, mask: bald, nv: 40, edge: .25 });
  else if (hair === 'under') shell(H1, { kind: 'crop', top: 0, side: .012, front: .01, back: .03, to: -.5, mask: own, nv: 36, edge: .2 });
  else if (hair === 'curls') shell(H1, { kind: 'curls', top: .1 * thin, side: .065, front: .05, back: .1, to: -.5, mask: bald, bump: rough(5, .09), edge: 1.1 });
  else if (hair === 'round') { const r = .17 + g.curl * .13; shell(H1, { kind: 'curls', top: r * thin, side: r * .92, front: r * .5, back: r, to: -.55, mask: bald, bump: rough(4, .08), e: 2.1, edge: 2.2 }); }
  else if (hair === 'bob') {
    const to = -.62 - trait(o.seed, 'cut') * .3 + kid * .1, fringe = trait(o.seed, 'fringe') < .72 ? .33 + trait(o.seed, 'fr') * .1 : line, op = .98;
    shell(H1, { kind: trait(o.seed, 'plait') < .5 ? 'plaits' : 'straight', top: .1, side: .1, front: .06, back: .1, hang: 1, flare: .1 + trait(o.seed, 'flare') * .12, to, mask: (a, y) => a < op ? y - mix(fringe, fringe - .05, a / op) : 1, bump: (a, y) => .012 * sin(a * 34) + step(to + .22, to, y) * -.03, edge: .4 });
  } else if (hair === 'long' || hair === 'waves') {
    const w = hair === 'waves', op = 1.0;
    shell(H1, { kind: w ? 'waves' : trait(o.seed, 'plait') < .4 ? 'plaits' : 'straight', part: 1, top: .06, side: .07, front: .045, back: .1, hang: 1, flare: w ? .1 : .03, to: w ? -1.25 : -1.95, nv: 54,
      mask: (a, y) => a < op ? y - line + .01 + .4 * a * a - edge(a) : 1, bump: w ? (a, y) => .028 * sin(y * 13 + a * 5 + noise(a * 3, y * 2) * 4) + .012 * sin(a * 30) : a => .012 * sin(a * 30) - .03 * gauss(sq(a / .05)), edge: .5 });
  } else if (hair === 'braids') {
    shell(H1, { kind: 'rows', top: .035, side: .03, front: .02, back: .05, to: -.5, mask: own, nv: 40, edge: .4 });
    const len = f || L.kind !== 'military' ? -1.75 : -1.1;
    for (const [e, id] of [[-1, IDS.lock], [1, IDS.lock2]]) tube(id, [[e * .72, .12, -.18], [e * .8, -.3, -.1], [e * .74, -.9, .1], [e * .66, (len - .9) / 2, .3], [e * .6, len, .46]], t => .095 * (1 - t * .35), { kind: 'plait', bead: true });
  } else if (hair === 'bun') { shell(H1, { kind: 'pulled', top: .045, side: .03, front: .02, back: .06, to: -.45, mask: own, nv: 40, edge: .4 }); ball(IDS.bun, 0, 1.12, -.28, .3, .23, .3, { kind: 'pulled' }); }
  else if (hair === 'locks') shell(H1, { kind: 'locks', part: trait(o.seed, 'part') < .5 ? 1 : 0, top: .09 * thin, side: .1, front: .06, back: .12, hang: .9, flare: .08, to: -.75 - .35 * long, nv: 50,
    mask: (a, y) => a < .96 ? y - line + .04 - .05 * sin(a * 40) : y - (-.62 - .35 * long) - .12 * hash2(floor((a + 4) * 5.1), 3), bump: (a, y) => .035 * abs(sin(a * 8 + y * .8)) + .01 * sin(y * 24), edge: .5 });
  else if (hair === 'lock') { const e = -side || 1; ball(IDS.bun, e * .6, .52, -.05, .17, .17, .2, { kind: 'pulled' }); tube(IDS.lock, [[e * .68, .5, 0], [e * .86, .25, .02], [e * .88, -.2, .05], [e * .8, -.62, .1], [e * .9, -.92, .16]], t => .12 * (1 - t * .45) + (t > .93 ? -.03 : 0), { kind: 'plait', bead: true }); }
  else if (hair === 'tufts') { shell(H1, { kind: 'pulled', top: .02, side: .015, front: .012, back: .03, to: -.45, mask: own, nv: 36, edge: .3 }); ball(IDS.bun, -.58, .86, -.12, .24, .23, .24, { kind: 'curls' }); ball(IDS.bun2, .58, .86, -.12, .24, .23, .24, { kind: 'curls' }); }

  stub = hair === 'lock' ? own : hair === 'shaved' ? bald : null;
  // on the head
  const HO = IDS.over;
  const pad = under?.bump ? .024 : 0, brow = under ? 0 : .03 + kid * .035, band = (y0, h, kind) => shell(HO, { kind, e: under?.e, top: (under?.top || 0) + .014 + pad, side: (under?.side || 0) + .012 + pad, front: (under?.front || 0) + .016 + pad + brow, back: (under?.back || 0) + .014 + pad, to: y0 - .3, nv: 60, mask: (a, y) => { const c = y0 + .035 * cos(a); return h - abs(y - c); }, edge: 0, y0, h });
  const lay = h => shell(HO, { ...h, top: max(h.top, (under?.top || 0) + .03), side: max(h.side, (under?.side || 0) + .025), front: max(h.front, (under?.front || 0) + .025), back: max(h.back, (under?.back || 0) + .03) });
  if (over === 'gold') band(.47, .04, 'gold'); else if (over === 'leather') band(.47, .055, 'leather'); else if (over === 'healer') band(.46, .075, 'healer'); else if (over === 'band') band(.47, .05, 'dyed'); else if (over === 'strip') band(.48, .09, 'strip');
  else if (over === 'cloth') lay({ kind: 'cloth', top: .05, side: .045, front: .035, back: .1, to: -.3, e: 2.4, mask: (a, y) => y - mix(.5, .1, step(.2, 1.7, a)) - .012 * sin(a * 9), bump: (a, y) => .018 * sin(y * 17 + a * 4) * step(.2, .8, a), edge: .2 });
  else if (over === 'wrap') lay({ kind: 'wrap', top: .17, side: .08, front: .06, back: .2, to: -.3, e: 2.1, mask: (a, y) => y - mix(.53, .06, step(.2, 1.8, a)), bump: (a, y) => .028 * sin(y * 13 + sin(a) * 4.2 + a), edge: .2 });
  else if (over === 'turban') lay({ kind: 'turban', top: .2, side: .17, front: .13, back: .2, to: -.2, e: 2.7, mask: (a, y) => y - mix(.5, .16, step(.2, 1.6, a)), bump: (a, y) => .034 * sin(y * 15 + sin(a + .6) * 5), edge: .3 });
  else if (over === 'hood') shell(HO, { kind: 'hood', top: .07, side: .09, front: .035, back: .12, hang: 1, flare: .3, to: -1.5, nv: 56, mask: (a, y) => a < 1.02 ? y - .46 + .02 * a : 1, bump: (a, y) => .008 * sin(a * 40) - step(-.9, -1.4, y) * .1, edge: .3 });
  if (L.over === 'reed') { const e = side > 0 ? -1 : 1, X = slice(.1)[0] + .06 + (hair === 'bob' ? .1 : 0); tube(IDS.reed, [[e * (X + .03), .36, -.42], [e * (X + .02), .2, -.05], [e * (X - .02), .03, .36]], t => .024 - (t > .9 ? (t - .9) * .2 : 0), { kind: 'reed' }); }
}

function doBeard() {
  if (L.beard === 'full' || L.beard === 'short' || L.beard === 'chin') {
    const len = L.beard === 'full' ? .3 : L.beard === 'short' ? .07 : .2, th = L.beard === 'full' ? .07 : L.beard === 'short' ? .028 : .045, chin = L.beard === 'chin';
    const p = slot(IDS.beard, 57, 34); p.cut = true; p.open = true; p.h = { kind: 'beard' };
    for (let j = 0; j < 34; j++) {
      const y = mix(.02, -1.0, j / 33), [w, fr, bk] = slice(y), zc = (fr + bk) / 2, d = (fr - bk) / 2, near = F.filter(P => { const v = (y - P[1]) * (y > P[1] ? P[3] : P[4]); P[6] = v * v; return P[6] < 7.9; });
      for (let i = 0; i < 57; i++) {
        const a = (i / 56 * 2 - 1) * 1.75, k = j * 57 + i, x = w * Math.sign(sin(a)) * pow(abs(sin(a)), .86), ca = cos(a), ax = abs(x);
        let z = zc + d * Math.sign(ca) * pow(abs(ca), H.flat) + (ca > 0 ? dent(H, x, y, near, near.length) * step(0, .45, ca) : 0);
        const X = x / H.mw, my = y - H.mouthY - smile(H, clamp(X, -1, 1)), cheek = mix(H.noseY - .17, .02, step(.36, .69, ax)) + (ax < .3 ? .03 : 0);
        let c = min(cheek - y, chin ? .2 - ax + (y < -.8 ? .05 : 0) : 1, hypot(X / 1.12, my > 0 ? my / (H.lu * 1.0) : my / (H.ll * 1.35)) - 1);
        if (chin) c = min(c, H.mouthY - H.ll * 1.3 - .05 - y);
        if (L.beard === 'short' && my > .0 && ax < .035) c = min(c, .0);
        c += (hash2(floor(x * 40), 7) - .5) * .04;
        c = min(c, (mix(1.2, 1.75, step(-.3, -.62, y)) - abs(a)) * .7);
        const t = .008 + clamp(c * 7) * th * (.25 + .75 * step(.0, -.4, y)) * (.75 + .5 * noise(x * 14, y * 12)), dn = step(-.55, -1.0, y) * len * (1 - sq(ax / .62) * .7);
        put(p, k, x * (1 + t * .5), y - dn, z + t - dn * .15); p.a[k] = x; p.b[k] = y; p.c[k] = c;
      }
    }
    normals(p); raster(p, IDS.beard);
  }
}

// ---------- thin lines: brows, wrinkles, scars, set along the skin ----------
function doLines() {
  const stroke = (pts, w, a) => {                           // pts: [x, y] on the face; w: dots; a: strength, may be a function of 0 to 1
    let last = null; const P = pts.map(p => at(p[0], p[1]));
    for (let i = 0; i < P.length; i++) {
      const c = P[i]; if (last) {
        const d = hypot(c[0] - last[0], c[1] - last[1]), n = max(1, Math.ceil(d * 2));
        for (let k = 0; k < n; k++) {
          const t = (i - 1 + k / n) / (P.length - 1), x = mix(last[0], c[0], k / n), y = mix(last[1], c[1], k / n), z = mix(last[2], c[2], k / n), A = typeof a === 'function' ? a(t) : a, r = (typeof w === 'function' ? w(t) : w) / 2, R = Math.ceil(r + .5);
          for (let yy = floor(y - R); yy <= y + R; yy++) for (let xx = floor(x - R); xx <= x + R; xx++) {
            if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue; const K = yy * N + xx; if (ID[K] !== IDS.head || abs(Z[K] - z) > .12) continue;
            const v = clamp(r + .5 - hypot(xx - x, yy - y)) * A; if (abs(v) > abs(CR[K])) CR[K] = v;
          }
        }
      } last = c;
    }
  };
  const curve = (n, fn) => { const r = []; for (let i = 0; i <= n; i++) r.push(fn(i / n)); return r; };
  for (const e of [-1, 1]) {
    const E = e * side, X = u => e * (H.ex + u * H.ew);
    // wrinkles
    stroke(curve(5, t => [e * H.noseW * (1.72 + .42 * sin(PI * t * .9)), H.noseY + .058 - t * .105]), 1.2, t => (.34 + old * .1 + g.noseW * .12) * (1 - kid * .3) * sin(PI * clamp(t * .8 + .1)));
    const fold = ripe * .58 + old * .36 + m.ch * .36 * (1 - kid * .5); if (fold > .05) stroke(curve(7, t => [e * mix(H.noseW * 1.95, H.mw * (1.14 + m.ch * .22) + .05 + old * .015, pow(t, .75)), mix(H.noseY + .01, H.mouthY + .0 + smile(H, 1) - .03 - old * .05, t)]), 1.5, t => fold * (1 - t * .35));
    if (old > .15) stroke(curve(5, t => [e * (H.mw + .045 + t * .03), H.mouthY + smile(H, 1) - .04 - t * .17]), 1.3, t => old * .5 * (1 - t));
    const bag = ripe * .4 + old * .32 + (m === MOODS.sad ? .14 : 0); if (bag > .08) stroke(curve(6, t => [X(-.85 + t * 1.6), H.eyeY - H.ew * (.5 + .3 * sin(PI * t)) - old * .012]), 1.3, t => bag * sin(PI * clamp(t + .12)));
    const crow = (old * .5 + ripe * .34) * (1 + m.ch * .6) + m.ch * .13 * grown; if (crow > .1) for (const d of [-.28, 0, .3]) stroke([[X(1.32), H.eyeY + d * .13 + .008], [X(1.72), H.eyeY + d * .32 + .012]], 1.1, t => crow * (1 - t * .6));
    const pin = m.pin * .5 * grown + (ripe * .12 + old * .16) * trait(o.seed, 'frown'); if (pin > .1) stroke(curve(3, t => [e * (.042 + t * .012), H.browY - .03 + t * .11 + m.bi * .4]), 1.2, t => pin * (1 - t * .5));
    // brows, hair by hair
    const thick = (.038 + s('thick') * .018 + man * .011 - (f ? .004 : 0) + old * .002 * man) * (1 - kid * .25 - baby * .3), arch = .03 + s('arch') * .035 + (f ? .012 : 0) - (m.pin > .8 ? .012 : 0), lift = m.one ? (E > 0 ? .07 : -.022) : m.bl;
    const x0 = .1 - s('join') * .035 - m.pin * .022, x1 = H.ex + H.ew * 1.35, bw = t => max(.9, thick * SS * 1.45 * (t < .12 ? .6 + t * 3.3 : 1 - (t - .12) * .72));
    stroke(curve(12, t => [e * mix(x0, x1, t), H.browY - .035 + mix(m.bi, m.bo - old * .02, t) + lift * (.4 + .6 * sin(PI * t)) + arch * sin(PI * pow(t, 1.25)) - .018 * t * t]), bw, t => 2 * (.72 + .28 * hash2(t * 40, o.seed & 255)) * (H.white > .7 ? .72 : 1) * (t > .9 ? .7 : 1));
    if (g.join > .9 && man) stroke([[0, H.browY - .03 + m.bi], [e * x0, H.browY - .03 + m.bi]], thick * SS * .8, 1.25);
  }
  const lines = old * .36 + ripe * .36 * (.4 + .6 * trait(o.seed, 'brows')) + max(0, m.bi + m.bl - .05) * 3 * (grown * .8 + .1); if (lines > .1) for (let k = 0; k < 3; k++) stroke(curve(8, t => [(t * 2 - 1) * (.36 - k * .03), H.browY + .11 + k * .075 + .012 * cos((t - .5) * 7 + k + g.arch * 5) + (m.bi > .05 ? .02 * cos((t - .5) * PI * 2) : 0)]), 1.1, t => lines * sin(PI * clamp(t, .06, .94)) * (.75 + .25 * hash2(t * 9, k)));
  if (old > .5) for (const x of [-.6, -.25, .15, .5]) stroke([[x * H.mw, H.mouthY + H.lu * 1.1], [x * H.mw * 1.08, H.mouthY + H.lu * 1.1 + .045]], 1, (old - .5) * .5);
  const sc = L.marks.scar;
  if (sc) { const P = sc === 'brow' ? [[.36, .36], [.33, .22], [.31, .1]] : sc === 'cheek' ? [[.5, -.12], [.42, -.26], [.3, -.38]] : sc === 'lip' ? [[.13, -.38], [.115, H.mouthY], [.14, H.mouthY - .15]] : [[.4, .34], [.36, .12], [.4, -.18], [.36, -.42]]; stroke(P.map(p => [p[0] * se, p[1]]), t => 1.1 + .5 * sin(PI * t), t => -.55 - .35 * hash2(t * 12, 5)); }
}

// ---------- from light to colour ----------
// one dot at a time: l is how much light it has, R its ramp, R2 and m2 a second one mixed in; `own` when it brings its own colour
let l = 0, R = null, R2 = null, m2 = 0, r = 0, gg = 0, bb = 0, own = false, skin, lips, hr, dA, dB, epx, litL, litR;
const dist = (a, b) => sqrt(a * a + b * b);
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16 - .5);
let ground = null;
function theGround(px) {                                    // dark, with a little fire in it: always the same
  if (!ground) { ground = new Uint8ClampedArray(NN * 4);
    for (let k = 0; k < NN; k++) { const x = k % N, y = k / N | 0, q = clamp(1 - dist(x - 80, (y - 60) * .9) / 90), v = floor(q * q * 11 + BAY[(y & 3) * 4 + (x & 3)] * .55 + .5) / 11; ground.set([13 + v * 58, 11 + v * 32, 13 + v * 21, 255], k * 4); } }
  px.set(ground);
}
function paint() {
  const u = g.red, img = (sheet ??= new ImageData(N, N)), px = img.data;
  skin = toned(SKIN, g.tone).map((v, i) => v * (i % 3 === 0 ? .965 + u * .055 : i % 3 === 1 ? 1.035 - u * .06 : .97 + g.cheek * .06)); lips = toned(LIPS, g.tone);
  hr = trait(o.seed, 'henna') < (f ? .13 : .05) && age > 16 ? HENNA : HAIR; dA = M[DYES[L.dye][0]]; dB = M[DYES[L.dye][1]];
  epx = 1 / SS / H.ew; litL = clamp(.82 - sy * .5, .34, 1); litR = clamp(.42 - sy * .5, .34, 1);
  if (o.ground) theGround(px); else px.fill(0);
  for (let k = 0, w = 0; k < NN; k++, w += 4) {
    const id = ID[k]; if (!id) continue;
    const x = k % N, y = k / N | 0, rim = RI[k], n1 = STEPS - 1, b4 = BAY[(y & 3) * 4 + (x & 3)], q = slots[id];
    l = LV[k]; R = skin; R2 = null; m2 = 0; own = false;
    if (id === 5) paintFace(k, x, y, PA[k], PB[k], SP[k], DI[k], SH[k]);
    else if (id < 3) paintBody(id, PA[k], PB[k], SP[k]);
    else if (id < 5) { l += .03; R2 = lips; m2 = .3; if (PA[k] < .5) l -= .11 * (1 - PA[k]); }
    else paintHair(id, q.h, q.h.kind, x, y, PA[k], PB[k], SP[k], DI[k], NY[k]);
    if (!own) {
      const C = CR[k]; if (id === 5 && C) { if (C > 1) { const t = clamp((C - 1) * 1.15); R2 = H.white > .55 ? GREY : hr; m2 = max(m2, t); l = mix(l, l * .5 + .02, t * .8); } else if (C > 0) l -= C * .24; else { l += .085; m2 = max(m2, .35); } }
      const n = clamp(Math.round((id < 6 ? .5 + (l - .53) * 1.32 : l * 1.06) * n1 + b4 * (id < 6 ? .11 : .17)), 0, n1) * 3;
      r = R[n]; gg = R[n + 1]; bb = R[n + 2];
      if (R2 && m2 > .04) { const t = Math.round(m2 * 6) / 6; r = mix(r, R2[n], t); gg = mix(gg, R2[n + 1], t); bb = mix(bb, R2[n + 2], t); }
      if (rim > .06) { const t = min(1, rim * 1.5) * (.55 + .45 * AO[k]); r += 92 * t; gg += 44 * t; bb += 30 * t; }        // a last glow on the dark side
    }
    px[w] = r; px[w + 1] = gg; px[w + 2] = bb; px[w + 3] = 255;
  }
  return img;
}
function paintFace(k, x, y, fx, fy, spec, dif, sh) {
  l += spec * (.16 + g.tone * .09 - kid * .04 + man * .02) + .03;
  const warm = gauss(sq((abs(fx) - .37) / .15) + sq((fy - H.noseY - .04) / .13)) * (.16 + g.red * .2 + kid * .14) + gauss(sq(fx / .11) + sq((fy - H.noseY) / .09)) * (.15 + old * .12);
  R2 = lips; m2 = warm;
  if (stub) { const c = stub(abs(PC[k]), fy); if (c > -.02) { R2 = H.white > .5 ? GREY : hr; m2 = clamp((c + .02) * 9) * (.2 + .05 * hash2(x, y * 7)); l -= m2 * .1; } }
  if (man && L.beard !== 'none' || man && g.line > .55 && L.kind !== 'belief') { const c = step(H.noseY - .06, H.noseY - .13, fy + (abs(fx) > .25 ? -(abs(fx) - .25) * .9 : 0)) * step(-1.02, -.9, fy); l -= c * (L.beard === 'stubble' ? .075 + .05 * (hash2(x, y) - .5) : L.beard === 'none' ? .022 : .04) * man; }
  if (L.beard === 'lip') { const t = fy - H.mouthY - smile(H, clamp(fx / H.mw, -1, 1)) - H.lu * .9, c = clamp((.052 - abs(t - .032) - abs(fx) * .11) * SS) * step(H.mw * 1.35, H.mw * 1.1, abs(fx)); if (c > 0) CR[k] = max(CR[k], 1.2 + .8 * c * (.75 + .25 * hash2(x, 3))); }
  if (L.marks.dots && abs(fx) < .4) { const t = H.browY + .1 + .05 * fx * fx, X = fx / .1, d = dist((X - Math.round(X)) * .1, fy - t); l += d < .022 ? .08 : d < .04 ? -.06 : 0; }
  const mo = L.marks.mole; if (mo) { const P = mo === 'lip' ? [.15, H.mouthY + .1] : mo === 'cheek' ? [.36, -.2] : mo === 'eye' ? [.44, H.eyeY - .12] : [.1, -.82]; if (dist(fx - P[0] * se, fy - P[1]) < .023) l -= .2; }
  if (L.kind === 'worker' && age > 12) { if (fy < H.eyeY && noise(fx * 5, fy * 5 + 40) > .62) l -= .035; }
  if (abs(fx) < .2 && fy > H.mouthY && fy < H.noseY + .01) { const v = f ? .47 : .43; l = max(l, v + (l - v) * .3); }        // light from the skin around it, under the nose
  // nostrils
  { const p = (abs(fx) - H.noseW * .62) / (H.noseW * .36), t = (fy - H.noseY + .052) / .02, c = clamp(1.25 - p * p - t * t); l -= c * (f ? .2 : .25); }
        // lips
  const X = fx / H.mw, my = fy - H.mouthY;
  if (X > -1.12 && X < 1.12 && my > -.3 && my < .2) {
    const c = smile(H, X), e = sqrt(max(0, 1 - X * X)), bow = 1 - .28 * gauss(sq(X / .16)) + .1 * gauss(sq((abs(X) - .3) / .2)), up = c + H.lu * pow(e, 1.15) * bow + H.op * .25 * e, dn = c - H.ll * pow(e, .85) - H.op * e, a = clamp(min(up - my, my - dn) * SS + .5) * (e > 0 ? 1 : 0);
    if (a > 0) { m2 = max(m2, a * (.62 + (f ? .2 : 0) - old * .18)); l -= a * .012; if (my > c) l -= a * .01; else l += a * (.02 + .07 * gauss(sq((X + .25) / .3) + sq((my - c + H.ll * .45) / (H.ll * .3)))); }
    const o1 = c + H.op * .25 * e, o2 = c - H.op * e, gap = clamp(min(o1 - my, my - o2) * SS + .6) * (abs(X) < .96 ? 1 : 0), ln = clamp(1.05 - abs(my - (o1 + o2) / 2) * SS * (H.op ? .8 : 1) / 1.0) * step(1.12, .9, abs(X));
    l -= ln * (.27 + .05 * m.pr) * (H.op ? 0 : 1);
    if (H.op && gap > .3) {
      const teeth = age > 1 && m.mc > 0 && abs(X) < .8; own = true; const d = L.marks.gap && abs(X) < .035 || age > 72 && hash2(X * 7 + 20, o.seed & 63) < .3;
      if (teeth && !d) { const t = (.34 + .5 * dif) * (1 - abs(X) * .45); r = 240 * t + 22; gg = 208 * t + 13; bb = 168 * t + 10; } else { r = 38; gg = 12; bb = 13; }
    }
  }
  // the cheek beyond the mouth lies in the lee of the face
  if (sy > .05 && fx > H.mw * .9 && fy < H.noseY + .05 && fy > H.mouthY - .24) l -= dif * .62 * step(H.mw * .9, H.mw * 1.2, fx) * min(1, sy * 3.5) * step(H.noseY + .05, H.noseY - .04, fy) * step(H.mouthY - .24, H.mouthY - .1, fy);
  // eyes
  const e = fx < 0 ? -1 : 1, U = (fx * e - H.ex) / H.ew;
  if (U > -1.6 && U < 1.9) {
    const V = (fy - H.eyeY) / H.ew - H.tilt * U;
    if (V > -1.3 && V < 1.5) {
      const c = max(0, 1 - U * U), up = H.open * pow(c, .55) * (1 - .12 * U) * (m.one && e * side < 0 ? .86 : 1), dn = -H.openL * pow(c, .75) * (1 + .15 * U), inn = clamp(min(up - V, V - dn) / epx + .45) * (c > 0 ? 1 : 0);
      const crease = up + .3 + .1 * s('deep') + m.bl * 1.4 - old * .04, cd = clamp(1.1 - abs(V - crease * (.55 + .45 * sqrt(c))) / epx) * step(1.25, .8, abs(U)); l -= cd * (.1 + s('deep') * .04 + old * .03) * (1 - kid * .3);
      if (V > up && V < crease && c > 0) l += .028;
      if (V < dn - epx * .5 && V > dn - epx * 2 && abs(U) < .9) l += .02;
      if (inn > 0) {
        const lit = e < 0 ? litL : litR, gxx = m.gx * -side * e * .55 + -sy * e * .5, X = U - gxx, Y = V - .04 - m.gy * .6, d = dist(X, Y), ir = .5 + kid * .05, pale = L.marks.pale === e;
        const top = clamp((up - V) / .3), sc1 = (.4 + .56 * lit) * (.62 + .38 * top) * (1 - .3 * U * U) * (1 - sh * .2); let er = 232 * sc1 + 12, eg = 208 * sc1 + 8, eb = 178 * sc1 + 8;
        if (old) { er -= old * 10; eg -= old * 18; eb -= old * 26; }
        if (U < -.78) { er = 128 * lit + 30; eg = 62 * lit + 12; eb = 48 * lit + 10; }
        const ci = clamp((ir - d) / epx + .5);
        if (ci > 0) { const br = .5 + .5 * g.iris, glow = clamp(.5 - Y * 1.3 + X * e * .55); let ir1 = mix(34, 78 * br + 28, glow) * (.5 + lit * .6), ig = mix(17, 42 * br + 12, glow) * (.5 + lit * .6), ib = mix(13, 20 * br + 8, glow) * (.5 + lit * .6);
          if (g.iris > .93) { ir1 *= .95; ig *= 1.35; ib *= 1.3; } if (d < .21 + (m === MOODS.afraid ? -.03 : .02)) { ir1 = 9; ig = 6; ib = 8; } if (pale) { ir1 = 128 * lit + 30; ig = 132 * lit + 28; ib = 126 * lit + 28; }
          er = mix(er, ir1, ci); eg = mix(eg, ig, ci); eb = mix(eb, ib, ci); }
        const hx = X * e + .2, hy = Y - .2; if (hx * hx + hy * hy < .024 + epx * epx * .16) { er = 255; eg = 238; eb = 206; }
        own = inn > .5; if (own) { r = er; gg = eg; bb = eb; }
      }
      // lashes, and the dark line drawn with kohl
      const ko = L.kohl, upx = U > 1 ? H.open * -.0 - .04 * (U - 1) + (ko > .6 ? .03 : -.05) * (U - .9) : up, w1 = 1.02 + ko * .75, end = 1 + ko * .72, a1 = U < end && U > -1.04 ? clamp((w1 * (U > 1 ? 1 - (U - 1) / (end - .98) * .5 : 1)) - abs(V - upx - epx * .35) / epx * 1.0) : 0;
      const a2 = ko > .5 && abs(U) < 1 ? clamp(.95 - abs(V - dn + epx * .5) / epx) * (ko - .25) : 0, a = max(a1 * (.72 + ko * .28), a2);
      if (a > .2) { const t = clamp(a); if (own) { r = mix(r, 12, t); gg = mix(gg, 8, t); bb = mix(bb, 10, t); } else l -= t * (.34 + ko * .2); }
    }
  }
}
function paintBody(id, fx, fy, spec) {
  l += spec * .1 + 0.015; const ax = abs(fx), rr = dist(fx * .92, fy + 1.12), an = Math.atan2(fx, -(fy + 1.0)); let cloth = null, tex = 0;
  if (id === 1) {
    const wr = L.wear, fold = sin(fx * 21 + fy * 12 + noise(fx * 3, fy * 3) * 5) * .035;
    const sash = (dir) => { const t = (fx * dir + (fy + 1.55) * 1.15); return t > -.38 && t < .34; };
    if (wr === 'tunic' && rr > .5 - (ax < .05 ? -.12 : 0)) { cloth = M.linen; tex = fold; if (rr < .54) l -= .08; }
    else if (wr === 'robe' && (ax > (-1.12 - fy) * .55 + .02 || fy < -1.95)) { cloth = M.linen; tex = fold; if (ax < (-1.12 - fy) * .55 + .06) l -= .09; else if (ax < (-1.12 - fy) * .55 + .13) { cloth = M.blue; } }
    else if (wr === 'sash' && fx * se + (fy + 1.55) * .95 > -.05 && fx * se > -.4) { cloth = M.linen; tex = fold; if (fx * se + (fy + 1.55) * .95 < .0) l -= .1; }
    else if (wr === 'priest' && sash(se)) { cloth = M.linen; const t = fx * se + (fy + 1.55) * 1.15; tex = sin(t * 46) * .03; if (t < -.33 || t > .29) { l -= .07; } }
    else if (wr === 'collar' && rr > .74) { cloth = M.linen; tex = sin(an * 44) * .045; }
    else if (wr === 'dress' && (fy < -1.57 + .02 * sin(fx * 9) || ax > .4 && ax < .62)) { cloth = trait(o.seed, 'dc') < .6 ? M.linen : trait(o.seed, 'dc') < .8 ? M.raw : dA; tex = fold * .8; if (ax < .43 || ax > .59 && fy > -1.57) l -= .06; }
    else if ((wr === 'strap' || wr === 'strapF') && sash(se)) { const t = fx * se + (fy + 1.55) * 1.15; cloth = M.leather; if (t < -.32 || t > .28) l -= .1; else { const h = dist(((t + 5) % .22) - .11, ((fx * se * 1.15 - fy + 9) % .24) - .12); if (h < .032) { cloth = M.gold; l += .06; } } }
    else if (wr === 'strapF' && fy < -1.5) { cloth = M.leather; tex = fold * .5; }
    else if (wr === 'pattern' && rr > .46) { const t = floor((rr - .46) / .075); cloth = t % 4 === 0 ? dB : dA; if (t % 4 === 2 && ((an * rr * 9 + 40) % 1) < .45) cloth = dB; tex = fold; if (rr < .485) l -= .09; }
    if (!cloth && ripe * grown > .3 && !f) l -= .0;
    // round the neck
    const nk = L.neck;
    if (nk === 'broad' && rr > .4 && rr < .79) { const t = floor((rr - .4) / .065), cell = ((an * (5 + t) * 1.9 + 60 + t * .5) % 1), pat = [M.gold, M.blue, M.red, M.blue, M.lapis, M.gold][t] || M.gold; cloth = pat; tex = 0; l += cell < .22 ? -.13 : .055; if (((rr - .4) / .065) % 1 < .16) l -= .12; if (t === 5 && cell > .3) l += .05; }
    else if (nk === 'beads' || nk === 'beads2' || nk === 'small' || nk === 'cord' || nk === 'bead' || nk === 'amulet') {
      const R0 = nk === 'amulet' || nk === 'cord' ? .62 : .5, line = (r0, set, n) => { const d = abs(rr - r0); if (d < .036 && fy < -1.15) { const c = (an * n + 40) % 1; cloth = set[floor(an * n + 40) % set.length]; tex = 0; l += c < .2 ? -.16 : d < .015 ? .1 : -.03; } };
      if (nk === 'beads') line(R0, [M.blue, M.blue, M.red], 8.5); else if (nk === 'beads2') { line(.47, [M.red, M.gold], 9); line(.59, [M.blue, M.lapis, M.blue], 9.5); } else if (nk === 'small') line(.46, [M.ochre, M.linen], 10);
      else { const d = abs(rr - R0); if (d < .016 && fy < -1.15) l -= .17; if (dist(fx, fy + 1.12 + R0 / 1.0 + .03) < (nk === 'amulet' ? .062 : .05)) { cloth = nk === 'amulet' ? M.blue : nk === 'bead' ? M.red : M.linen; l += fy + 1.12 + R0 > -.02 ? .12 : 0; } }
    }
    if (cloth) { R = cloth; l = l * 1.02 + tex; if (cloth === M.gold) l += spec * .4 + .04; }
  } else if (old > .2) { const t = abs(((fy + .02 * cos(fx * 9)) * 9.2 + 20) % 1 - .5); if (t < .1 && ax < .3) l -= old * .1; }
  if (id === 2 && ax < .5 && fy < -1.3 && L.wear === 'robe') l -= .02;
}
function paintHair(id, h, kind, x, y, a, b, spec, dif, ny) {
  R = hr; let t = 0, grey = H.white; const hi = pow(max(0, 1 - abs(ny - .42) * 1.5), 5) * dif;
  if (kind === 'crop') { t = (hash2(x * 3 + 1, y * 5) - .5) * .07; l = l * .78 + spec * .05; const c = h.mask(abs(a), b); if (c < .07) { R2 = skin; m2 = clamp((.07 - c) * 9) * .55; } }
  else if (kind === 'curls') { const n = noise(a * 15 + 3, b * 15) * .6 + noise(a * 31, b * 31 + 9) * .4; t = (n - .5) * .3; l = l * .84 + max(0, n - .55) * dif * .5; }
  else if (kind === 'straight') { if (H.wig) grey = 0; t = sin(a * 62) * .035 + (hash2(floor(a * 30 + 200), 1) - .5) * .06; l = l * .74 + hi * .42; }
  else if (kind === 'plaits') { if (H.wig) grey = 0; const c = (a * 11 + 80) % 1, z1 = ((b * 13 + (floor(a * 11 + 80) & 1) * .5 + 40) % 1); t = (c < .18 ? -.1 : 0) + (z1 < .3 ? -.05 : .03); l = l * .8 + hi * .4; }
  else if (kind === 'waves') { t = sin(a * 40 + sin(b * 13 + a * 5) * 2.2) * .06; l = l * .8 + hi * .4; }
  else if (kind === 'locks') { const c = (a * 5.1 + 40) % 1; t = (c < .14 ? -.12 : 0) + sin(b * 40 + floor(a * 5.1 + 40) * 2) * .035; l = l * .86 + hi * .14; }
  else if (kind === 'rows') { const c = (a * 5.6 + b * .7 + 40) % 1; t = c < .22 ? -.08 : ((b * 15 + 30) % 1 < .35 ? -.03 : .05); l = l * .9; if (c < .16) { R2 = skin; m2 = .35; } }
  else if (kind === 'pulled') { t = sin(a * 48 + (id === 9 ? b * 9 : 0)) * .04; l = l * .82 + hi * .2; }
  else if (kind === 'plait') { const c = (b * 13 + (a < PI ? a : 2 * PI - a) * .32) % 1; t = c < .25 ? -.12 : c > .6 ? .05 : 0; l = l * .95; if (b > .92) { R = L.kind === 'ruler' ? M.gold : M.blue; grey = 0; l += .1; t = 0; } }
  else if (kind === 'beard') { t = (noise(a * 34, b * 16) - .5) * .2; l = l * .86; grey = clamp(H.white * 1.25); if (L.beard === 'short') { R2 = skin; m2 = .22; } }
  else {
    grey = 0; const cy1 = h.y0, e = cy1 != null ? (b - cy1 - .035 * cos(a)) / h.h : 0;
    if (kind === 'gold') { R = M.gold; l += spec * .5 + .05 - (abs(e) > .7 ? .12 : 0); } else if (kind === 'stone') { R = M.red; l += .06; }
    else if (kind === 'leather') { R = M.leather; if (abs(e) > .72) l -= .09; else if ((a * 4.2 + 40) % 1 < .2 && abs(e) < .4) { R = M.gold; l += .08; } }
    else if (kind === 'healer') { R = abs(e) < .34 ? M.blue : M.linen; l += .02; if (abs(e) > .28 && abs(e) < .42) l -= .07; }
    else if (kind === 'strip') { R = M.linen; t = sin(a * 3 + e * 7) * .035; if (abs(e) > .82) l -= .07; }
    else if (kind === 'dyed') { R = (a * 5 + e + 40) % 1 < .5 ? dA : dB; if (abs(e) > .74) l -= .08; }
    else if (kind === 'cloth') { R = L.kind === 'military' ? M.raw : trait(o.seed, 'cc') < .6 ? M.linen : M.raw; t = sin(b * 17 + a * 4) * .02; if (h.mask(abs(a), b) < .06) l += .035; else if (h.mask(abs(a), b) < .085) l -= .1; }
    else if (kind === 'wrap') { R = dA; t = sin(b * 13 + sin(a) * 4.2 + a) * .05; if (h.mask(abs(a), b) < .055) R = dB; }
    else if (kind === 'turban') { R = trait(o.seed, 'tc') < .4 ? M.linen : dA; const c = (b * 15 + sin(a + .6) * 5) / (2 * PI); t = ((c + 20) % 1 < .16 ? -.12 : 0); if ((floor(c + 20) & 3) === 1 && R !== M.linen) R = dB; }
    else if (kind === 'hood') { const c = (b * 9 + 30) % 1; R = M.linen; t = b < .4 ? (c < .22 ? -.075 : .02) : 0; if (b > .38 && b < .5 + .02 && abs(a) < 1.1) { R = M.gold; l += .05 + spec * .3; } }
    else if (kind === 'reed') { R = b > .8 ? HAIR : M.ochre; l = l * 1.1 + .1; }
  }
  l += t; if (grey > 0) { const n = kind === 'beard' ? noise(a * 30, b * 14) * .5 + .2 : noise(a * 9 + 5, b * 5) * .6 + hash2(floor(a * 40), 4) * .4, gm = kind === 'beard' ? clamp(grey * 1.15 + (n - .45) * .5 * (1 - grey)) : clamp(grey * 1.7 - n * .8); if (R2 === null) { R2 = GREY; m2 = gm; } else if (gm > .4) R = GREY; }
}

// ---------- one portrait, kept for the next time ----------
const kept = new Map(), KEEP = 160;
const canvas = w => { const c = document.createElement('canvas'); c.width = c.height = w; return c; };
let big = null;
function dots(o) {
  const key = JSON.stringify([o.seed, o.sex, o.age, o.role, o.mood, o.like, o.turn, o.ground, o.zoom]); let c = kept.get(key);
  if (c) { kept.delete(key); kept.set(key, c); return c; }
  c = canvas(N); c.getContext('2d').putImageData(draw(o), 0, 0); kept.set(key, c);
  if (kept.size > KEEP) kept.delete(kept.keys().next().value);
  return c;
}
const norm = ({ seed = 1, sex = 'f', age = 30, role, mood = 'calm', like, size = 96, turn, ground = true }) => ({ seed, sex: sex === 'm' ? 'm' : 'f', age: Math.round(clamp(age, 0, 95)), role, mood, like, turn, ground, zoom: size < 72 ? 1.14 : 1 });
// the first faces take longer: whoever knows who will come next lets them be drawn while nothing else happens
export function prepare(list) {
  const todo = [...list], idle = window.requestIdleCallback || (fn => setTimeout(fn, 60));
  const next = () => { if (todo.length) { dots(norm(todo.shift())); idle(next); } };
  idle(next);
}
export function face(who = {}) {
  const { size = 96, dpr } = who, o = norm(who);
  const src = dots(o), d = dpr || (typeof devicePixelRatio === 'number' ? min(3, max(1, devicePixelRatio)) : 1), px = Math.round(size * d), c = canvas(px), g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  if (px <= N) g.drawImage(src, 0, 0, px, px);
  else if (px % N === 0) { g.imageSmoothingEnabled = false; g.drawImage(src, 0, 0, px, px); }
  else {                                                    // whole dots first, then to size: fine, but not blurred
    const k = N * Math.ceil(px / N), b = (big ??= canvas(k)).getContext('2d'); if (big.width !== k) big.width = big.height = k;
    b.imageSmoothingEnabled = false; b.globalCompositeOperation = 'copy'; b.drawImage(src, 0, 0, k, k); g.drawImage(big, 0, 0, px, px);
  }
  c.style.width = c.style.height = size + 'px'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', describe(o));
  return c;
}
