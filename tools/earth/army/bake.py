# Smoke and fire for the effects: a small fluid simulation, lit from four sides, laid out as film strips.
# Each book: 36 frames of 128 px, six grey sheets one above the other: how thick, light from the right, left, top, bottom, and heat.
import sys, time
import numpy as np
from scipy import fft, ndimage as nd
from PIL import Image
F = np.float32

book = sys.argv[1]
fast = '--fast' in sys.argv
K = .5 if fast else 1

def noise3(shape, scale, power=1.7, seed=0):
    r = np.random.default_rng(seed)
    n = fft.rfftn(r.standard_normal(shape).astype(F), workers=2)
    ks = np.meshgrid(*(fft.fftfreq(s) for s in shape[:2]), fft.rfftfreq(shape[2]), indexing='ij')
    k = np.sqrt(sum(a * a for a in ks)); lo = 1 / scale
    n *= np.where(k < lo * .5, 0, (np.maximum(k, lo) / lo) ** (-power - 1.2))
    out = fft.irfftn(n, s=shape, workers=2).astype(F); return out / out.std()

class Fluid:
    def __init__(s, nx, ny, nz):
        s.shape = (nx, ny, nz); s.v = [np.zeros(s.shape, F) for _ in range(3)]; s.d = np.zeros(s.shape, F); s.t = np.zeros(s.shape, F)
        s.grid = np.meshgrid(*(np.arange(n, dtype=F) for n in s.shape), indexing='ij')
        ks = np.meshgrid(fft.fftfreq(nx).astype(F), fft.fftfreq(ny).astype(F), fft.rfftfreq(nz).astype(F), indexing='ij')
        s.k = ks; s.k2 = sum(a * a for a in ks); s.k2[0, 0, 0] = 1
        edge = [np.minimum(g, n - 1 - g) / (n * .06) for g, n in zip(s.grid, s.shape)]; s.edge = np.clip(np.minimum(np.minimum(edge[0], edge[1]), edge[2]), 0, 1).astype(F)
        q = np.sqrt(sum(((g - (n - 1) / 2) / (n / 2)) ** 2 for g, n in zip(s.grid, s.shape))); s.ball = (1 - .16 * np.clip((q - .72) / .22, 0, 1) - .3 * np.clip((q - .9) / .08, 0, 1)).astype(F)
        s.soft = np.exp(-(np.sqrt(s.k2) / .40) ** 6).astype(F)
    def advect(s, f, dt, back=None):
        return nd.map_coordinates(f, back, order=1, mode='constant', cval=0, prefilter=False)
    def sharp(s, f, dt, back, fore):
        # There and back again, to keep the fine detail a plain step would blur away.
        a = nd.map_coordinates(f, back, order=1, mode='nearest', prefilter=False); b = nd.map_coordinates(a, fore, order=1, mode='nearest', prefilter=False)
        out = a + .5 * (f - b); lo = nd.minimum_filter(f, 3); hi = nd.maximum_filter(f, 3)
        lo = nd.map_coordinates(lo, back, order=0, mode='nearest', prefilter=False); hi = nd.map_coordinates(hi, back, order=0, mode='nearest', prefilter=False)
        return np.clip(out, lo, hi)
    def project(s):
        V = [fft.rfftn(a, workers=2) for a in s.v]; div = sum(k * a for k, a in zip(s.k, V)) / s.k2
        s.v = [fft.irfftn((a - k * div) * s.soft, s=s.shape, workers=2).astype(F) for k, a in zip(s.k, V)]
    def swirl(s, eps):
        v = s.v; g = lambda a, i: np.gradient(a, axis=i)
        w = [g(v[2], 1) - g(v[1], 2), g(v[0], 2) - g(v[2], 0), g(v[1], 0) - g(v[0], 1)]; m = np.sqrt(sum(a * a for a in w))
        n = [g(m, i) for i in range(3)]; l = np.sqrt(sum(a * a for a in n)) + 1e-5; n = [a / l for a in n]
        s.v[0] += eps * (n[1] * w[2] - n[2] * w[1]); s.v[1] += eps * (n[2] * w[0] - n[0] * w[2]); s.v[2] += eps * (n[0] * w[1] - n[1] * w[0])
    def step(s, dt, lift, cool, eps, drag=0, thin=0):
        s.v[1] += dt * lift * s.t; s.swirl(eps); s.project()
        back = [g - dt * a for g, a in zip(s.grid, s.v)]; fore = [g + dt * a for g, a in zip(s.grid, s.v)]
        s.v = [s.advect(a, dt, back) * s.edge * (1 - drag) for a in s.v]
        s.d = np.maximum(s.sharp(s.d, dt, back, fore), 0) * s.edge * s.ball * (1 - thin); s.t = np.maximum(s.sharp(s.t, dt, back, fore), 0) * s.edge * cool

def light(d, sigma):
    """What reaches each spot from the four sides, softened as smoke scatters it about."""
    out = []
    for ax, rev in ((0, True), (0, False), (1, True), (1, False)):
        a = np.flip(d, ax) if rev else d; c = np.cumsum(a, ax) - a * .5; c = np.flip(c, ax) if rev else c
        c = c * .72 + nd.gaussian_filter(c, 3 * K) * .28
        out.append(.8 * np.exp(-sigma * c) + .2 * np.exp(-sigma * .22 * c))
    return out
def shoot(d, t, sigma, size=128, heat=None):
    lit = light(d, sigma); thick = np.cumsum(d[:, :, ::-1], 2)[:, :, ::-1] - d * .5; see = np.exp(-sigma * thick); w = see * (1 - np.exp(-sigma * d)); a = w.sum(2)
    pics = [a] + [(l * w).sum(2) / np.maximum(a, 1e-3) for l in lit]
    e = heat(t, d) if heat else t; pics.append((e * see).sum(2))
    return [np.asarray(Image.fromarray(p.T[::-1].astype(F)).resize((size, size), Image.LANCZOS)) for p in pics]

def fade_edges(p, r0=.8):
    n = p.shape[0]; y, x = np.mgrid[0:n, 0:n]; q = np.maximum(abs(x - (n - 1) / 2), abs(y - (n - 1) / 2)) / (n / 2); return p * np.clip((1 - q) / (1 - r0), 0, 1) ** .7

t0 = time.time(); frames = []
if book == 'smoke':
    # One burst of warm smoke that curls, swells and thins: every cloud of dust or smoke in the game is made of these.
    n = int(128 * K); f = Fluid(n, n, int(112 * K)); X, Y, Z = f.grid; c = n / 2; cz = f.shape[2] / 2
    na = noise3(f.shape, 26 * K, 1.5, 11); nb = noise3(f.shape, 12 * K, 1.2, 12)
    r = np.sqrt((X - c) ** 2 + ((Y - c * .92) * 1.05) ** 2 + (Z - cz) ** 2) / (n * .205); r = r + na * .20 + nb * .10
    f.d = np.clip((1.02 - r) * 4, 0, 1).astype(F) * (1 + .3 * nb.clip(-1, 1)); f.t = f.d * (1 + .7 * na.clip(-1, 1)) * .8
    rr = np.sqrt((X - c) ** 2 + (Y - c * .92) ** 2 + (Z - cz) ** 2) + 1e-3; push = f.d * 1.5 * K
    s1, s2, s3 = (noise3(f.shape, 18 * K, 1.4, 20 + i) for i in range(3))
    f.v = [(push * (X - c) / rr + s1 * .55 * K * f.d).astype(F), (push * .8 * (Y - c * .9) / rr + s2 * .55 * K * f.d).astype(F), (push * (Z - cz) / rr + s3 * .55 * K * f.d).astype(F)]
    steps, warm = 72, 4
    for i in range(warm + steps):
        # Swelling: everything is carried a little outwards all the time, less and less.
        g = .0062 * max(0, 1 - i / 70)
        f.v[0] += 0; f.step(1.0, .05 * K, .985, .30 * np.exp(-i / 22), drag=.02, thin=.004)
        zoom = 1 + g * 1.0
        co = [(a - m) / zoom + m for a, m in zip(f.grid, (c, c, cz))]
        f.d = nd.map_coordinates(f.d, co, order=1, prefilter=False) * (1 - .3 * g); f.t = nd.map_coordinates(f.t, co, order=1, prefilter=False); f.v = [nd.map_coordinates(a, co, order=1, prefilter=False) for a in f.v]
        # Keep it in the middle of the frame.
        m = f.d.sum(); cy = (f.d * Y).sum() / m; f.v[1] -= (cy - c * .97) * .012 * (f.d > .01)
        if i >= warm and (i - warm) % 2 == 0: frames.append(shoot(f.d, f.t, .20 / K)); print(len(frames), round(time.time() - t0), round(float(f.d.max()), 2), flush=True)
if book == 'blast':
    # A ball of burning fuel: bright at first, then rolled up in its own black smoke.
    n = int(128 * K); f = Fluid(n, n, int(112 * K)); X, Y, Z = f.grid; c = n / 2; cz = f.shape[2] / 2; low = c * .74
    na = noise3(f.shape, 22 * K, 1.4, 31); nb = noise3(f.shape, 10 * K, 1.2, 32)
    r = np.sqrt((X - c) ** 2 + (Y - low) ** 2 + (Z - cz) ** 2) / (n * .115) + na * .30 + nb * .16
    f.d = (np.clip((1.05 - r) * 3, 0, 1) * 3.6).astype(F); f.t = np.clip((1.05 - r) * 3, 0, 1).astype(F) * np.clip(1.25 + .55 * nb + .3 * na, .45, 2.6)
    rr = np.sqrt((X - c) ** 2 + (Y - low) ** 2 + (Z - cz) ** 2) + 1e-3; s = [noise3(f.shape, 16 * K, 1.3, 40 + i) for i in range(3)]
    steps = 72
    for i in range(steps):
        burst = 4.6 * K * np.exp(-i / 5) * np.clip(f.d, 0, 1)
        if i < 14:
            for a, (g, m) in enumerate(((X, c), (Y, low), (Z, cz))): f.v[a] = f.v[a] * .6 + (burst * ((g - m) / rr * (1 + .45 * na) + s[a] * .32)).astype(F)
        # The first push swells the ball, which a flow without sources can't: carry it outwards by hand.
        g = .074 * np.exp(-i / 6.5) + .0022 * np.exp(-i / 50); lift = .06 * K * min(1, i / 10)
        f.step(1.0, lift, .972 if i > 8 else .99, .40 * np.exp(-i / 26), drag=.014, thin=.003)
        co = [(a - m) / (1 + g) + m for a, m in zip(f.grid, (c, low + i * .22 * K, cz))]
        f.d = nd.map_coordinates(f.d, co, order=1, prefilter=False) * (1 - 1.5 * g); f.t = nd.map_coordinates(f.t, co, order=1, prefilter=False) * (1 - .25 * g); f.v = [nd.map_coordinates(a, co, order=1, prefilter=False) for a in f.v]
        m = f.d.sum(); cy = (f.d * Y).sum() / m
        if cy > c * 1.0: f.v[1] -= (cy - c) * .03 * (f.d > .01)
        if i % 2 == 0: frames.append(shoot(f.d, f.t, .22 / K, heat=lambda t, d: np.clip(t - .24, 0, 9) ** 1.7 * np.clip(d * 3, 0, 1) * .30 / K)); print(len(frames), round(time.time() - t0), round(float(f.t.max()), 2), round(float(cy / n), 2), flush=True)
if book == 'flame':
    # Flames that burn on: a hot bed feeding the air above it, filmed once it has settled, the end faded into the start.
    n = int(112 * K); f = Fluid(n, n, n); X, Y, Z = f.grid; c = n / 2
    bed = noise3((n, n, n), 13 * K, 1.2, 51)
    warm, need, over = 70, 36, 12; raw = []
    r = np.sqrt((X - c) ** 2 + (Z - c) ** 2) / (n * .15)
    for i in range(warm + (need + over) * 2):
        shift = nd.shift(bed, (0, i * 1.1, i * .4), order=1, mode='wrap') if i % 1 == 0 else bed
        src = np.clip(1.1 - r + .5 * shift, 0, 1) * np.exp(-((Y - n * .1) / (n * .035)) ** 2)
        f.d = np.maximum(f.d, (src * 1.1).astype(F)); f.t = np.maximum(f.t, (src * 1.6).astype(F))
        f.v[0] += (src * shift * .25 * K).astype(F); f.step(1.0, .16 * K, .952, .38, drag=.006, thin=.028)
        pull = np.clip(Y / n, 0, 1); f.v[0] -= .0022 * (X - c) * (1 - pull); f.v[2] -= .0022 * (Z - c) * (1 - pull)
        if i >= warm and (i - warm) % 2 == 0: raw.append(shoot(f.d, f.t, .10 / K, heat=lambda t, d: np.clip(t - .16, 0, 9) ** 1.3 * .085 / K)); print(len(raw), round(time.time() - t0), round(float(f.t.max()), 2), flush=True)
    for i in range(need):
        if i < over: w = (i + .5) / over; frames.append([raw[i][j] * w + raw[need + i][j] * (1 - w) for j in range(6)])
        else: frames.append(raw[i])
np.save(f'{book}{"-fast" if fast else ""}.npy', np.array(frames, F))
