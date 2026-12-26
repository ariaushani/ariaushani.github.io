# The instruments of First Fire, all worked out from nothing: strings, skins, wood, stone, breath and voices. Used by score.py
import numpy as np
from scipy.signal import lfilter, butter, sosfilt, sosfiltfilt, fftconvolve, resample_poly
SR = 44100
rng = np.random.default_rng(4)
hz = lambda m: 440 * 2 ** ((np.asarray(m, float) - 69) / 12)
db = lambda x: 10 ** (x / 20)
def bp(x, lo, hi, order=2): return sosfilt(butter(order, [lo, min(hi, SR * .49)], 'band', fs=SR, output='sos'), x)
def lp(x, f, order=2, sr=SR): return sosfilt(butter(order, min(f, sr * .49), 'low', fs=sr, output='sos'), x)
def hp(x, f, order=2): return sosfilt(butter(order, f, 'high', fs=SR, output='sos'), x)
def smooth(x, sec, sr=SR):
    n = max(3, int(sec * sr)); w = np.hanning(n + 2)[1:-1]; w /= w.sum(); return fftconvolve(np.pad(x, (n, n), 'edge'), w, 'same')[n:-n]
def slow(n, rate, sr=SR):                       # a slowly wandering line, -1 to 1
    k = max(4, int(n / sr * rate) + 4); return np.interp(np.arange(n) / sr * rate, np.arange(k), rng.uniform(-1, 1, k))

_kept = {}
def pluck(m, sec=3.2, bright=.5, damp=.9965, pick=.18, body='lyre', soft=0., take=0):
    """a gut string: Karplus and Strong's loop, plucked at `pick` of its length, on a wooden body"""
    key = ('p', m, sec, bright, damp, pick, body, soft, take)
    if key in _kept: return _kept[key]
    f = float(hz(m)); n = int(sec * SR); period = SR / f - .5; N = int(period); frac = period - N
    burst = rng.uniform(-1, 1, N + 2); burst = lfilter([1 - bright], [1, -bright * 0], burst) if bright >= 1 else lfilter([bright], [1, bright - 1], burst); burst -= burst.mean()
    x = np.zeros(n); x[:len(burst)] = burst; k = int(max(1, pick * N)); x[k:] -= .9 * x[:-k].copy()
    g = damp ** (110 / f * .5 + .5) if f > 110 else damp; a = np.zeros(N + 3); a[0] = 1; w = .5; a[N] -= g * w * (1 - frac); a[N + 1] -= g * (w * (1 - frac) + w * frac); a[N + 2] -= g * w * frac
    y = lfilter([1], a, x); y += .25 * soft * lp(y, 700)
    res = {'lyre': [(210, 1.2), (410, .9), (930, .5), (1900, .25)], 'oud': [(105, 1.4), (190, 1.2), (390, .8), (760, .4)], 'none': []}[body]
    out = y * .7
    for c, a_ in res: out += a_ * .55 * bp(y, c * .8, c * 1.25, 1)
    t = np.arange(n) / SR; out *= np.minimum(1, t / .0012) * np.minimum(1, (sec - t) / .12); out = hp(out, 60); out /= np.abs(out).max() + 1e-9; _kept[key] = out; return out

def modes(f, parts, sec, click=(0, 0, 0), bend=1., bendt=.05):
    """something struck: [(ratio, loudness, seconds)], and the click of the blow (hertz, loudness, seconds)"""
    n = int(sec * SR); t = np.arange(n) / SR; y = np.zeros(n)
    for r, a, d in parts:
        fr = f * r
        if fr > 16000: continue
        ph = 2 * np.pi * np.cumsum(fr * (1 + (bend - 1) * np.exp(-t / bendt))) / SR; y += a * np.sin(ph + rng.uniform(0, .6)) * np.exp(-t * 5.2 / d)
    if click[1]: y += click[1] * bp(rng.uniform(-1, 1, n), click[0] * .6, click[0] * 1.6, 1) * np.exp(-t / click[2])
    return y * np.minimum(1, t / .0008) * np.minimum(1, (sec - t) / .05)
def kalimba(m, take=0):
    key = ('k', m, take)
    if key not in _kept: f = hz(m); y = modes(f, [(1, 1, 2.1 * (300 / f) ** .3), (2.003, .16, 1.0), (3.01, .05, .5), (5.4, .12, .16), (8.9, .05, .07)], 2.6, (1700, .22, .006)); _kept[key] = y / np.abs(y).max()
    return _kept[key]
def litho(m, take=0):
    key = ('l', m, take)
    if key not in _kept: f = hz(m); y = modes(f, [(1, 1, 2.8), (1.003, .35, 2.6), (2.76, .22, .9), (5.4, .07, .35)], 3.2, (3200, .10, .004)); _kept[key] = y / np.abs(y).max()
    return _kept[key]
def dum(f=82, sec=1.1, take=0):
    y = modes(f, [(1, 1, .75), (1.59, .42, .42), (2.14, .30, .32), (2.65, .18, .24), (3.5, .12, .16), (4.6, .08, .12)], sec, (520, 1.5, .02), 1.35, .028); return y / np.abs(y).max()
def tak(f=310, sec=.4, take=0):
    y = modes(f, [(1, .6, .16), (1.7, .5, .12), (2.6, .5, .10), (3.9, .35, .08), (5.2, .25, .06)], sec, (2300, 1.6, .018), 1.06, .01); return y / np.abs(y).max()
def brush(sec=.3): t = np.arange(int(sec * SR)) / SR; y = bp(rng.uniform(-1, 1, len(t)), 700, 3800, 1) * np.minimum(1, t / .03) * np.exp(-t / .06); return y / np.abs(y).max()
def seeds(sec=.16, sharp=.5):
    n = int(sec * SR); t = np.arange(n) / SR; g = np.zeros(n)
    for _ in range(26): i = int(rng.beta(1.6, 3.5) * n * .85); g[i:i + 260] += rng.uniform(.2, 1) * np.exp(-np.arange(len(g[i:i + 260])) / 55)
    y = bp(rng.uniform(-1, 1, n), 3300, 8200, 1) * g * np.minimum(1, t / .008); return y / (np.abs(y).max() + 1e-9)
def cymbal(f=2950): y = modes(f, [(1, 1, 1.6), (1.004, .7, 1.5), (1.52, .5, 1.0), (2.46, .45, .7), (3.31, .2, .5)], 1.8, (7000, .15, .004)); return y / np.abs(y).max()
def clap():
    n = int(.25 * SR); y = np.zeros(n)
    for d in (0, .009, .017, .026): i = int((d + rng.uniform(0, .003)) * SR); m = n - i; y[i:] += bp(rng.uniform(-1, 1, m), 800, 2600, 1) * np.exp(-np.arange(m) / SR / .022) * rng.uniform(.6, 1)
    return y / np.abs(y).max()

def wind(notes, spb, bright=.5, breath=.5, vib=.22, glide=.05, low=False):
    """one breath of a flute: notes = [(beat, midi, beats, loud)]. The pitch slides, each long note opens into a vibrato, and the air can be heard"""
    t0 = notes[0][0]; end = max(b + d for b, _, d, _ in notes); n = int(((end - t0) * spb + .7) * SR); f = np.zeros(n); a = np.zeros(n); v = np.zeros(n); f[:] = notes[0][1]
    for i, (b, m, d, k) in enumerate(notes):
        s = int((b - t0) * spb * SR); e = int((b + d - t0) * spb * SR); f[s:] = m; ln = e - s; u = np.arange(ln) / SR; tied = i + 1 < len(notes) and abs(notes[i + 1][0] - b - d) < .02
        shape = k * (.62 + .38 * np.minimum(1, u / .22)) * (1 - .16 * u / max(.6, ln / SR)); shape *= np.minimum(1, (u + .03) / .07)
        if tied: shape[-int(.035 * SR):] *= .58
        a[s:e] = shape; v[s:e] = np.clip((u - .28) / .55, 0, 1) * (ln / SR > .5)
    a = np.maximum(a, 0); f = smooth(f, glide); u = np.arange(n) / SR; f -= .75 * np.exp(-u / .045); a = np.maximum(0, smooth(a, .055)); v = smooth(v, .1)
    rate = 5.0 + .35 * slow(n, .8); f = f + vib * v * np.sin(2 * np.pi * np.cumsum(rate) / SR) + .035 * slow(n, 3.1); a = np.maximum(0, a * (1 + .10 * v * np.sin(2 * np.pi * np.cumsum(rate) / SR + .9)) * (1 + .05 * slow(n, 6)))
    ph = 2 * np.pi * np.cumsum(hz(f)) / SR; y = np.zeros(n); coef = [1, .42, .20, .085, .045, .02] if not low else [1, .30, .26, .07, .06, .02]
    for k, c in enumerate(coef, 1): y += c * (bright * 2) ** (k - 1) * a ** (1 + .45 * (k - 1)) * np.sin(k * ph + k * .7)
    # the air: a narrow hiss that rides on the tone, and a wide one above it
    nar = lp(rng.normal(0, 1, n), 95) * 9; air = bp(rng.normal(0, 1, n), 1100, 3900, 2); on = np.zeros(n)
    for b, _, _, k in notes: i = int((b - t0) * spb * SR); w = np.exp(-np.arange(min(n - i, 6000)) / SR / .03); on[i:i + len(w)] += w * k
    y += breath * (.24 * a * nar * (np.sin(ph) + .5 * np.sin(2 * ph)) + .15 * a ** 1.5 * air + .20 * smooth(on, .012) * air); return y * .5

FORM = {'mm': [(270, 95, 1), (900, 170, .11), (2200, 280, .03)], 'oo': [(330, 90, 1), (820, 130, .34), (2350, 240, .07)], 'ah': [(640, 120, 1), (1120, 150, .55), (2550, 230, .12)]}
def voices(m, sec, vowel='mm', n=4, attack=.9, release=1.3, lean=0.):
    """a few people humming or singing one note, none of them quite together"""
    sr = SR // 2; N = int((sec + release) * sr); t = np.arange(N) / sr; L = np.zeros(N); R = np.zeros(N)
    for i in range(n):
        late = rng.uniform(0, .12); at = attack * rng.uniform(.8, 1.3); env = np.clip((t - late) / at, 0, 1) ** 1.4 * np.clip((sec + release - t) / release, 0, 1) ** 1.6 * (1 + lean * np.sin(np.pi * np.clip(t / sec, 0, 1)))
        p = m + rng.normal(0, .06) + .07 * slow(N, 1.7, sr) + .13 * np.clip((t - .7) / 1.2, 0, 1) * np.sin(2 * np.pi * rng.uniform(4.6, 5.6) * t + rng.uniform(0, 6)) - .5 * np.exp(-t / .09); f = hz(p); ph = 2 * np.pi * np.cumsum(f) / sr + rng.uniform(0, 6); y = np.zeros(N); fm = float(hz(m)); size = rng.uniform(.93, 1.08)
        for k in range(1, int(min(26, 3600 / fm)) + 1):
            g = sum(a / (1 + ((k * fm - c * size) / w) ** 2) for c, w, a in FORM[vowel]) / k ** .55
            if g > .004: y += g * np.sin(k * ph)
        y = y * env * (1 + .06 * slow(N, 4, sr)); pan = (i + .5) / n * 1.5 - .75; L += y * np.cos((pan + 1) * np.pi / 4); R += y * np.sin((pan + 1) * np.pi / 4)
    return np.stack([resample_poly(L, 2, 1), resample_poly(R, 2, 1)]) / n ** .5
def bow(m, sec, attack=.8, release=1.0, bright=900):
    """a low string that is bowed: the ground the rest stands on"""
    n = int((sec + release) * SR); t = np.arange(n) / SR; out = []
    for d in (-.06, .06):
        f = hz(m + d + .04 * slow(n, 1.3)); ph = 2 * np.pi * np.cumsum(f) / SR; y = np.zeros(n)
        for k in range(1, 22): 
            if k * hz(m) < 4000: y += np.sin(k * ph + k * k) / k * (1 / (1 + (k * hz(m) / bright) ** 2)) * (1 + .5 * slow(n, .7 + k * .1))
        out.append(y * np.clip(t / attack, 0, 1) ** 1.2 * np.clip((sec + release - t) / release, 0, 1) ** 1.5 * (1 + .12 * slow(n, 2)))
    return np.stack(out)

def room(sec, dark, seed, early=((.013, .5), (.021, -.42), (.034, .33), (.047, -.26))):
    """the place it is played in: a stereo echo that loses its high tones first"""
    r = np.random.default_rng(seed); n = int(sec * 1.25 * SR); t = np.arange(n) / SR; out = []
    for c in range(2):
        x = np.zeros(n); edges = [90, 250, 600, 1400, 3200, 7000]
        for lo, hi in zip(edges[:-1], edges[1:]): mid = (lo * hi) ** .5; d = sec / (1 + (mid / dark) ** 1.1); x += sosfilt(butter(1, [lo, hi], 'band', fs=SR, output='sos'), r.normal(0, 1, n)) * np.exp(-6.9 * t / d)
        x *= np.clip(t / .028, 0, 1)
        for e, a in early: x[int((e + c * .0031) * SR)] += a * 6
        out.append(x)
    out = np.stack(out); return out / np.sqrt((out ** 2).sum(1)).max()
ROOMS = {}
def wetroom(name):
    if name not in ROOMS: ROOMS[name] = room(3.0, 1500, 3) if name == 'valley' else room(1.9, 2600, 8, ((.009, .6), (.015, -.5), (.024, .4), (.036, -.3)))
    return ROOMS[name]

class Tape:
    """tracks laid side by side: put(sound, second, loudness in dB, pan -1..1, how much of the room)"""
    def __init__(s, sec, place='valley'): s.n = int((sec + 4) * SR); s.dry = np.zeros((2, s.n)); s.wet = np.zeros((2, s.n)); s.place = place; s.sec = sec
    def put(s, x, at, loud=0., pan=0., wet=.25):
        i = int(max(0, at) * SR); x = x if x.ndim == 2 else np.stack([x * np.cos((pan + 1) * np.pi / 4), x * np.sin((pan + 1) * np.pi / 4)]) * 1.2; m = min(x.shape[1], s.n - i)
        if m <= 0: return
        x = x[:, :m] * db(loud); s.dry[:, i:i + m] += x; s.wet[:, i:i + m] += x * wet
    def mix(s, target=-18., tail=2.6):
        ir = wetroom(s.place); w = np.stack([fftconvolve(hp(s.wet[c], 160), ir[c])[:s.n] for c in range(2)]); w += .25 * w[::-1]; y = s.dry + w
        y = np.stack([hp(c, 38) for c in y])
        # presence, so that a phone's small speaker has something to play; then a slow hand on the whole, and a ceiling
        lev = np.sqrt((y ** 2).mean()) * 4
        for c in range(2): x = lev * np.tanh(y[c] / lev * 1.6) / 1.6; y[c] = .7 * y[c] + .3 * x + .35 * hp(lev * np.tanh(hp(y[c], 180) / lev * 3) / 3, 900) + .30 * bp(y[c], 800, 3000, 1) + .75 * hp(y[c], 2600, 1) + .3 * hp(y[c], 5200, 1)
        y *= db(target - loudness(y)); e = np.sqrt(np.maximum(0, smooth((y ** 2).mean(0), .25))) + 1e-6; over = np.maximum(0, 20 * np.log10(e) + 17); y *= db(-over * .45); y *= db(target - loudness(y)); y = ceiling(y, db(-2.2))
        n = int((s.sec + tail) * SR); y = y[:, :n]; f = int(tail * SR); y[:, -f:] *= np.cos(np.linspace(0, np.pi / 2, f)) ** 2; y[:, :200] *= np.linspace(0, 1, 200); return y
def ceiling(y, top):
    from scipy.ndimage import minimum_filter1d
    p = np.abs(y).max(0); g = np.minimum(1, top / np.maximum(p, 1e-9)); w = int(.006 * SR); g = minimum_filter1d(g, 2 * w + 1); g = smooth(g, .006); return y * np.minimum(g, 1)
def loudness(y):
    """as the ear weighs it: ITU-R BS.1770, with its gates"""
    from scipy.signal import bilinear
    def shelf(x): return lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585], x)
    def high(x): return lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], x)
    z = np.stack([high(shelf(c)) for c in y]) ** 2; z = z.sum(0); w = int(.4 * SR); h = w // 4; c = np.concatenate([[0], np.cumsum(z)]); i = np.arange(0, len(z) - w, h); p = (c[i + w] - c[i]) / w; l = -.691 + 10 * np.log10(p + 1e-12); p = p[l > -70]
    if not len(p): return -70.
    g = -.691 + 10 * np.log10(p.mean()) - 10; q = p[-.691 + 10 * np.log10(p) > g]; return -.691 + 10 * np.log10(q.mean())
