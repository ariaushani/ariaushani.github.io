# A stand-in for loadLook until builder A's lands: same shape, straight from raw.
import numpy as np, json, os
from PIL import Image, ImageDraw
from scipy import ndimage as nd
Image.MAX_IMAGE_PIXELS = None
S = '/tmp/claude-0/s/666865733579/scratchpad/earth'; O = S + '/planet/look/'; os.makedirs(O, exist_ok=True)
import netCDF4
v = netCDF4.Dataset(S + '/raw/etopo60.nc').variables['z']; rows = []; rel = []; mx = []
for y in range(0, 10800, 1350):
    a = np.asarray(v[y:y + 1350], np.float32); rows.append(np.asarray(Image.fromarray(a).resize((4096, 256), Image.BOX)))
    l = np.maximum(a, 0); m = nd.uniform_filter(l, 11); s = np.sqrt(np.maximum(nd.uniform_filter(l * l, 11) - m * m, 0)); rel.append(np.asarray(Image.fromarray(s).resize((2048, 128), Image.BOX)))
    mx.append(np.asarray(Image.fromarray(nd.maximum_filter(a, 3)).resize((4096, 256), Image.BOX)))
h = np.concatenate(rows)[::-1]; r = np.concatenate(rel)[::-1]; t = np.concatenate(mx)[::-1]
# land mask
W, H = 16384, 8192; img = Image.new('L', (W, H), 0); d = ImageDraw.Draw(img); land = []
def polys(g): return [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
for f in json.load(open(S + '/raw/ne_10m_land.geojson'))['features']: land += polys(f['geometry'])
size = lambda p: -(max(x[0] for x in p[0]) - min(x[0] for x in p[0])) * (max(x[1] for x in p[0]) - min(x[1] for x in p[0]))
def paint(g, a, b):
    for poly in polys(g):
        for k, ring in enumerate(poly): d.polygon([((x + 180) / 360 * W, (90 - y) / 180 * H) for x, y, *_ in ring], fill=a if k == 0 else b)
for p in sorted(land, key=size): paint({'type': 'Polygon', 'coordinates': p}, 255, 0)
for f in json.load(open(S + '/raw/ne_50m_lakes.geojson'))['features']:
    if (f['properties'].get('scalerank') or 9) <= 1: paint(f['geometry'], 0, 255)
coast = np.asarray(img.resize((8192, 4096), Image.BOX)); coast = np.clip(nd.gaussian_filter(coast.astype(np.float32), .62), 0, 255).astype(np.uint8); coast.tofile(O + 'coast.bin')
half = coast.reshape(2048, 2, 4096, 2).mean((1, 3)); q = (half - 127.5) / 127.5
H2 = np.where(q > 0, np.maximum(np.maximum(h, h * .5 + t * .5), 3 * q + 2), np.minimum(h, -4 + 0 * q)); H2 = np.where(np.abs(q) < 1, H2 * np.abs(q), H2); H2.astype(np.int16).tofile(O + 'height.bin'); print(H2.min(), H2.max())
bm = np.asarray(Image.open(S + '/raw/bm07.jpg').convert('RGB').resize((2048, 1024), Image.LANCZOS)).astype(np.float32) / 255
R, G, B = bm[..., 0], bm[..., 1], bm[..., 2]; lum = bm.mean(2); landm = np.asarray(Image.fromarray(coast).resize((2048, 1024), Image.BOX)) / 255.
bare = np.clip((R - G * 1.02) * 6 + (lum - .42) * 2.2, 0, 1); forest = np.clip((.27 - lum) * 9, 0, 1) * (G >= R * .92); farm = np.clip(1 - bare - forest, 0, 1) * np.clip(1 - r / 160, 0, 1)
lat = np.abs(90 - (np.arange(1024) + .5) / 1024 * 180)[:, None]; farm = farm * (lat < 58); r2 = np.asarray(Image.fromarray(r).resize((2048, 1024), Image.BOX))
Image.fromarray((np.stack([forest * landm, farm * landm, bare * landm, np.clip(r2 / 4 / 255, 0, 1)], -1) * 255).astype(np.uint8), 'RGBA').save(O + 'cover.png')
Image.open(S + '/raw/bm07.jpg').save(O + 'day.jpg', quality=88); Image.open(S + '/raw/bm01.jpg').save(O + 'winter.jpg', quality=88)
Image.open(S + '/raw/night.jpg').convert('L').resize((5400, 2700), Image.LANCZOS).save(O + 'night.jpg', quality=85)
# regions: one number a country is enough here
reg = Image.new('I', (4096, 2048), 0); d = ImageDraw.Draw(reg); W, H = 4096, 2048
for i, f in enumerate(json.load(open(S + '/raw/ne_50m_admin_0_countries.geojson'))['features']): paint(f['geometry'], i + 1, 0)
np.asarray(reg).astype(np.uint16).tofile(O + 'region.bin')
for f in os.listdir(O): print(f, os.path.getsize(O + f))
