# Step 7: pictures for drawing only: summer and winter colours without the sea, the lights of the night, what grows where, and rivers.
import gzip, json, math, os, struct, numpy as np
from PIL import Image
from scipy import ndimage as nd
Image.MAX_IMAGE_PIXELS = None
W0 = os.path.dirname(os.path.abspath(__file__)); O = W0 + '/out/'; R = W0 + '/../raw/'; D = '/home/user/ariaushani.github.io/play/earth/data/'
def size(n): print(n, os.path.getsize(D + n))
coast = np.load(O + 'coast.npy'); lakes = np.load(O + 'lakes.npy')
def land(w, h): return np.asarray(Image.fromarray(coast).resize((w, h), Image.BOX)).astype(np.float32)
def fill(a, good, w, h):                   # the colours of the shore carried out over the water, softer with the distance, so that nothing dark bleeds in at the coast
    out = a.astype(np.float32).copy(); out[~good] = (70, 84, 66); left = ~good; blur = lambda x, s: nd.gaussian_filter(x, s, mode=('nearest', 'wrap'), truncate=3)
    for s, least in ((1.1, .12), (2.5, .1), (6, .06), (14, .03)):
        g = blur(good.astype(np.float32), s); take = left & (g > least)
        for k in range(3): out[..., k][take] = (blur(np.where(good, a[..., k], 0).astype(np.float32), s) / np.maximum(g, 1e-4))[take]
        left &= ~take
    calm = np.stack([blur(out[..., k], 3) for k in range(3)], -1); far = blur((~good).astype(np.float32), 2.5)[..., None]; far = np.clip((far - .75) * 4, 0, 1); return out * (1 - far) + calm * far
def season(src, name, w, h, q):
    a = np.asarray(Image.open(R + src).convert('RGB').resize((w, h), Image.LANCZOS)) if (w, h) != (5400, 2700) else np.asarray(Image.open(R + src).convert('RGB'))
    c = land(w, h); deep = nd.gaussian_filter(c, .8, mode=('nearest', 'wrap')); hi, lo = a.max(-1).astype(int), a.min(-1).astype(int); r, g, l = (a[..., k].astype(int) for k in range(3))
    wet = (l > g) & (hi < 150) | (hi < 22) | (l > r + 12) & (g > r + 6) & (hi < 170) | (hi < 48) & (l * 5 > g * 4); shore = nd.minimum_filter(c, 7) < 200       # still the colour of water: deep blue, black, or a turquoise shallow
    good = (deep > 215) & ~(wet & shore); few = nd.maximum_filter(good, 9); good |= (c > 110) & ~few & ~wet
    out = Image.fromarray(fill(a, good, w, h).clip(0, 255).astype(np.uint8)); out.save(D + name, 'WEBP', quality=q, method=6); size(name); return out
d = season('bm07.jpg', 'day.webp', 5400, 2700, 90); d.save(O + 'see-day.png')
w = season('bm01.jpg', 'winter.webp', 4096, 2048, 84); w.save(O + 'see-winter.png')
n = np.asarray(Image.open(R + 'night.jpg').convert('RGB')).astype(np.float32); n = np.clip((n[..., 0] - n[..., 2] * .55 - 14) / 125, 0, 1)
n = np.asarray(Image.fromarray(n).resize((5400, 2700), Image.BOX)); n = n ** .7; n[n < .04] = 0; night = Image.fromarray((n * 255).astype(np.uint8)); night.convert('RGB').save(D + 'night.webp', 'WEBP', quality=72, method=6); size('night.webp'); night.save(O + 'see-night.png')
c = np.load(O + 'cover.npy'); near = nd.maximum_filter(np.asarray(Image.fromarray(coast).resize((2048, 1024), Image.BOX)), 13, mode=('nearest', 'wrap')) > 60; c[~near] = 0; c[..., 3] = np.maximum(c[..., 3], 1)
Image.fromarray(c, 'RGBA').save(D + 'cover.webp', 'WEBP', quality=72, method=6, exact=True, alpha_quality=70); size('cover.webp')

# Real relief finer than the heights: what 8192 x 4096 pixels know beyond them, a grey picture round 128, one step of it 6 metres near the middle and more towards the ends.
h8 = np.load(O + 'h8.npy'); h4 = np.load(O + 'mean.npy'); base = nd.zoom(np.pad(h4, ((2, 2), (2, 2)), mode='edge'), 2, order=1, grid_mode=True, mode='nearest')[4:-4, 4:-4]
fine = np.where(coast > 150, h8 - base, 0) * np.clip((coast.astype(np.float32) - 150) / 90, 0, 1); v = np.sign(fine) * np.sqrt(np.abs(fine)) * 5.2; v[np.abs(v) < 3] = 0
Image.fromarray((128 + v).clip(0, 255).astype(np.uint8)).convert('RGB').save(D + 'ridges.webp', 'WEBP', quality=36, method=6); size('ridges.webp')

# Rivers: name, how big (1 a stream .. 5 the Amazon), and the course. A line a river: header in JSON, points as int16 pairs in 1/180 degree steps told by the point before.
BIG = {'Amazonas': 5, 'Amazon': 5, 'Nile': 4.4, 'Mississippi': 4.4, 'Congo': 4.8, 'Yangtze': 4.6, 'Chang Jiang': 4.6, 'Ob': 4.4, 'Lena': 4.4, 'Yenisey': 4.4, 'Paraná': 4.4, 'Volga': 4.2, 'Danube': 3.8, 'Donau': 3.8, 'Ganges': 4, 'Mekong': 4, 'Huang': 3.8}
rows = []; body = []
for f in json.load(open(R + 'ne_50m_rivers_lake_centerlines.geojson'))['features']:
    p = f['properties']; g = f['geometry']
    if not g: continue
    for line in [g['coordinates']] if g['type'] == 'LineString' else g['coordinates']:
        pts = [(round(x * 180), round(y * 180)) for x, y, *_ in line]; pts = [q for i, q in enumerate(pts) if i == 0 or q != pts[i - 1]]
        if len(pts) < 2: continue
        wide = BIG.get(p['name'], max(1, 4 - p['scalerank'] * .42)); rows.append([p['name'] or '', round(wide, 1), len(pts), 1 if 'Lake' in p['featurecla'] else 0]); last = (0, 0)
        for q in pts: body += [q[0] - last[0], q[1] - last[1]]; last = q
head = json.dumps(rows, ensure_ascii=False, separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4)
with open(D + 'rivers.gz', 'wb') as f: f.write(gzip.compress(struct.pack('<I', len(head)) + head + np.array(body, np.int32).clip(-32768, 32767).astype('<i2').tobytes(), 9, mtime=0))
assert max(map(abs, body)) < 32768; size('rivers.gz'); print(len(rows), 'rivers', len(body) // 2, 'points'); print(sum(os.path.getsize(D + x) for x in os.listdir(D)) / 1e6, 'MB in all')
