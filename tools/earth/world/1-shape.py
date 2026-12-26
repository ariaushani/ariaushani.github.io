# Step 1: land and water, and heights. Writes out/coast.npy (uint8 8192x4096, 0 sea .. 255 land, 127.5 the coast), out/bridge.npy (the same with bridges as land),
# out/lakes.npy (painted lakes, high up), out/h.npy (float32 4096x2048 metres, big lakes sunk to sea level). Run: python3 -I 1-shape.py [heights]
import json, sys, os, math, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
Image.MAX_IMAGE_PIXELS = None
W0 = os.path.dirname(os.path.abspath(__file__)); R = W0 + '/../raw/'; O = W0 + '/out/'
W, H = 24576, 12288
KM = 6371 * 2 * math.pi / 360          # km in a degree

# Water that must be open: (half width in km, points lat, lon). Straits as wide as life or wider, canals wide enough to be seen and sailed.
CUT = {
    'Gibraltar': (8, [(35.95, -5.95), (35.93, -5.6), (36.0, -5.2)]),
    'Bosporus': (5.5, [(41.35, 29.2), (41.2, 29.1), (41.05, 29.04), (40.9, 28.95)]),
    'Dardanelles': (5.5, [(40.0, 26.0), (40.05, 26.25), (40.2, 26.42), (40.4, 26.75), (40.5, 27.1)]),
    'Sound': (6, [(56.25, 12.3), (56.03, 12.63), (55.8, 12.72), (55.6, 12.82), (55.3, 12.75)]),
    'Great Belt': (7, [(55.9, 10.9), (55.5, 10.9), (55.2, 11.0), (54.7, 10.8)]),
    'Suez': (5.5, [(31.55, 32.4), (31.2, 32.33), (30.7, 32.33), (30.4, 32.36), (30.1, 32.57), (29.8, 32.53), (29.5, 32.6)]),
    'Panama': (5.5, [(9.6, -80.0), (9.3, -79.92), (9.15, -79.82), (9.0, -79.6), (8.75, -79.45)]),
    'Hormuz': (12, [(26.2, 55.4), (26.5, 56.2), (26.45, 56.6), (25.9, 56.7)]),
    'Bab el Mandeb': (9, [(13.0, 43.0), (12.6, 43.3), (12.35, 43.6)]),
    'Malacca': (9, [(3.0, 100.5), (2.2, 101.7), (1.6, 102.7), (1.22, 103.3), (1.15, 103.75), (1.2, 104.2), (1.4, 104.7)]),
    'Sunda': (9, [(-5.6, 105.9), (-6.0, 105.6), (-6.4, 105.1)]),
    'Lombok': (8, [(-8.2, 115.8), (-8.7, 115.75), (-9.0, 115.7)]),
    'Dover': (13, [(50.7, 1.0), (51.0, 1.45), (51.3, 1.9)]),
    'Messina': (4.5, [(38.45, 15.75), (38.25, 15.62), (37.9, 15.55)]),
    'Bonifacio': (6, [(41.3, 8.9), (41.3, 9.3), (41.25, 9.6)]),
    'Kerch': (5.5, [(45.7, 36.6), (45.3, 36.55), (45.0, 36.45)]),
    'Magellan': (6, [(-52.4, -68.4), (-52.6, -69.6), (-52.7, -70.4), (-53.3, -70.7), (-53.8, -71.0), (-53.7, -72.2), (-53.2, -73.2), (-52.7, -74.6)]),
    'Bering': (14, [(65.0, -168.6), (65.75, -168.5), (66.4, -168.4)]),
    'Korea': (14, [(34.3, 128.6), (34.75, 129.2), (35.3, 129.9)]),
    'Tsugaru': (8, [(41.3, 140.0), (41.5, 140.6), (41.75, 141.2)]),
    'La Perouse': (14, [(45.7, 141.6), (45.75, 142.0), (45.8, 142.6)]),
    'Torres': (12, [(-10.5, 141.5), (-10.45, 142.2), (-10.3, 143.2)]),
    'Kiel': (0, []),
    'Cook': (9, [(-40.7, 174.2), (-41.2, 174.45), (-41.6, 174.7)]),
    'Bass': (14, [(-39.6, 144.0), (-39.6, 146.0)]),
    'Palk': (9, [(9.3, 79.6), (9.9, 79.7), (10.2, 80.1)]),
    'Irish north': (9, [(54.6, -5.3), (55.2, -5.75), (55.4, -6.5)]),
    'Euripus': (0, []),
    'Corfu': (4.5, [(39.2, 20.2), (39.6, 20.0), (39.85, 19.85)]),
    'Saint Lawrence': (5, [(49.0, -67.0), (48.2, -69.2), (47.4, -70.2), (47.0, -70.8)]),
    'Golden Gate': (4.5, [(37.8, -122.8), (37.82, -122.5), (37.75, -122.35)]),
    'Puget': (4.5, [(48.3, -124.3), (48.2, -123.3), (48.1, -122.75), (47.7, -122.45)]),
    'Chesapeake': (5, [(36.95, -75.9), (37.0, -76.15), (37.9, -76.2)]),
    'Plate': (8, [(-35.1, -56.0), (-34.75, -57.4), (-34.4, -58.2)]),
    'Shimonoseki': (4.5, [(34.0, 130.75), (33.94, 130.95), (33.95, 131.1)]),
    'Bungo': (6, [(32.8, 132.1), (33.3, 132.0), (33.6, 131.9)]),
    'Kii': (6, [(33.6, 134.9), (34.3, 134.98), (34.6, 135.2)]),
    'Oresund south': (6, [(55.3, 12.75), (55.0, 12.9)]),
    'Scheldt': (4.5, [(51.45, 3.3), (51.4, 3.75), (51.35, 4.15)]),
    'Elbe': (4.5, [(54.0, 8.5), (53.87, 9.0), (53.65, 9.5), (53.55, 9.85)]),
    'Thames': (4.5, [(51.55, 1.2), (51.5, 0.7), (51.47, 0.4)]),
    'Maas': (4.5, [(52.0, 3.7), (51.95, 4.15)]),
    'Neva': (4, [(59.95, 29.5), (59.92, 30.1)]),
    'Volga mouth': (0, []),
}
# Land forces cross here as if on land: bridges, tunnels, dams, short causeways. (half width km, a, b)
BRIDGE = [
    ('Suez Canal', 'Al-Firdan', (30.75, 31.95), (30.75, 32.75)), ('Suez Canal', 'Suez', (30.05, 32.2), (30.05, 32.95)),
    ('Panama Canal', 'Bridge of the Americas', (9.05, -79.95), (9.02, -79.2)), ('Panama Canal', 'Atlantic Bridge', (9.22, -80.15), (9.22, -79.65)),
    ('Bosporus', 'Istanbul', (41.08, 28.75), (41.08, 29.35)), ('Dardanelles', 'Gallipoli', (40.42, 26.45), (40.25, 26.85)),
    ('Little Belt', 'Fredericia', (55.52, 9.45), (55.45, 10.1)), ('Great Belt', 'Korsør', (55.35, 10.55), (55.4, 11.4)), ('Øresund', 'Copenhagen', (55.62, 12.35), (55.58, 13.2)),
    ('Kanmon Strait', 'Shimonoseki', (34.1, 131.05), (33.75, 130.85)), ('Seto Inland Sea', 'Seto', (34.65, 133.85), (34.15, 133.8)), ('Akashi Strait', 'Kobe', (34.72, 135.0), (34.5, 134.88)), ('Naruto Strait', 'Naruto', (34.3, 134.75), (34.17, 134.5)),
    ('Strait of Johor', 'Johor', (1.6, 103.75), (1.36, 103.82)), ('Gulf of Bahrain', 'King Fahd Causeway', (26.2, 50.0), (26.15, 50.55)),
    ('Lake Maracaibo', 'Maracaibo', (10.6, -71.75), (10.55, -71.35)), ('Hangzhou Bay', 'Hangzhou Bay', (30.7, 121.05), (30.2, 121.25)),
    ('Saint Lawrence', 'Québec', (46.95, -71.5), (46.6, -71.1)), ('Saint Lawrence', 'Montréal', (45.7, -73.9), (45.35, -73.3)),
    ('Bay of Bengal', 'Padma', (23.6, 90.0), (23.3, 90.5)), ('Limfjord', 'Aalborg', (57.15, 9.9), (56.9, 9.9)), ('Pearl River', 'Hong Kong', (22.7, 113.5), (22.6, 114.1)),
    ('Zeeland', 'Zeeland', (51.8, 4.3), (51.3, 4.3)),
]
# Lakes sunk to sea level so that ships and shores work there as at sea; the land about them is let down with them. The others stay where they are and are only painted.
SINK = ['Lake Superior', 'Lake Victoria', 'Lake Huron', 'Lake Michigan', 'Lake Tanganyika', 'Great Bear Lake', 'Lake Baikal', 'Lake Malawi', 'Great Slave Lake', 'Lake Erie', 'Lake Winnipeg', 'Lake Ontario',
    'Lake Ladoga', 'Lake Balkhash', 'Lake Onega', 'Lake Athabasca', 'Lago de Nicaragua', 'Lake Turkana', 'Vänern', 'Lake Albert', 'North Aral Sea', 'South Aral Sea', 'IJsselmeer', 'Vättern', 'Lake Peipus', 'Lake Volta', 'Lago de Maracaibo']
SALT = ['Lake Eyre North', 'Lake Torrens', 'Lake Gairdner', 'Lake Mackay', 'Lake Frome', 'Lake Barlee', 'Syvash', 'Kakhovka Reservoir']   # dry salt pans, or gone
# Small islands that carry a country: land is given them where the picture would lose it. (lat, lon, radius km)
ISLES = [(1.36, 103.82, 14), (26.05, 50.55, 15), (35.9, 14.42, 13), (-20.28, 57.55, 24), (15.05, -23.6, 17), (16.75, -22.95, 12), (14.95, -24.35, 11), (25.03, -77.4, 13), (21.45, -158.0, 22), (11.7, 92.74, 14), (26.35, 127.85, 11)]

def circle(draw, lat, lon, km, fill):
    ry = km / KM / 180 * H; rx = ry / max(.05, math.cos(math.radians(lat))); x = (lon + 180) / 360 * W; y = (90 - lat) / 180 * H
    draw.ellipse([x - rx, y - ry, x + rx, y + ry], fill=fill)
def stroke(draw, pts, km, fill):
    for (a, b), (c, d) in zip(pts, pts[1:]):
        n = max(2, int(math.hypot(c - a, d - b) * KM / 1.2))
        for i in range(n + 1): circle(draw, a + (c - a) * i / n, b + (d - b) * i / n, km, fill)
def polys(g): return [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
def paint(draw, g, fill, hole):
    for poly in polys(g):
        for k, ring in enumerate(poly): draw.polygon([((x + 180) / 360 * W, (90 - y) / 180 * H) for x, y, *_ in ring], fill=fill if k == 0 else hole)
def small(img):                           # 3x3 pixels to one, softened by a hair: how much of a pixel is land
    a = np.asarray(img); a = a.reshape(H // 3, 3, W // 3, 3).sum((1, 3), dtype=np.uint16).astype(np.float32) * (255 / 9)
    return nd.gaussian_filter(a, .62, mode=('nearest', 'wrap'))

def shape():
    img = Image.new('L', (W, H), 0); d = ImageDraw.Draw(img); land = []
    for f in json.load(open(R + 'ne_10m_land.geojson'))['features']:
        if f['properties'].get('featurecla') == 'Null island' or f['geometry']['type'] == 'Polygon' and len(f['geometry']['coordinates'][0]) < 6: continue
        land += polys(f['geometry'])
    size = lambda p: -(max(x[0] for x in p[0]) - min(x[0] for x in p[0])) * (max(x[1] for x in p[0]) - min(x[1] for x in p[0]))
    for p in sorted(land, key=size): paint(d, {'type': 'Polygon', 'coordinates': p}, 1, 0)
    for f in json.load(open(R + 'ne_10m_minor_islands.geojson'))['features']: paint(d, f['geometry'], 1, 0)
    lakes = Image.new('L', (W, H), 0); e = ImageDraw.Draw(lakes); sunk = Image.new('L', (W, H), 0); s = ImageDraw.Draw(sunk)
    for f in json.load(open(R + 'ne_50m_lakes.geojson'))['features']:
        n = f['properties']['name']
        if n in SINK: paint(d, f['geometry'], 0, 1); paint(s, f['geometry'], 1, 0)
        elif n not in SALT and n is not None: paint(e, f['geometry'], 1, 0)
    for lat, lon, km in ISLES: circle(d, lat, lon, km, 1)
    for km, pts in CUT.values():
        if km: stroke(d, pts, km, 0)
    # Suez, Panama and the rest keep a rim of land where a cut would leave crumbs.
    c = small(img); np.save(O + 'coast.npy', np.clip(np.rint(c), 0, 255).astype(np.uint8))
    np.save(O + 'lakes.npy', np.clip(np.rint(small(lakes)), 0, 255).astype(np.uint8)); np.save(O + 'sunk.npy', np.clip(np.rint(small(sunk)), 0, 255).astype(np.uint8))
    for _, _, a, b in BRIDGE:
        if a != b: stroke(d, [a, b], 4.5, 1)
    np.save(O + 'bridge.npy', np.clip(np.rint(small(img)), 0, 255).astype(np.uint8))
    json.dump([{'water': w, 'name': n, 'a': a, 'b': b} for w, n, a, b in BRIDGE if a != b], open(O + 'bridges.json', 'w'))
    print('land share', float((c > 127).mean()))

def heights():
    import netCDF4
    v = netCDF4.Dataset(R + 'etopo60.nc').variables['z']; rows = []; tops = []; one = []; two = []
    for y in range(0, 10800, 1350):
        a = np.asarray(v[y:y + 1350], dtype=np.float32)
        m = np.asarray(Image.fromarray(a).resize((8192, 1350), Image.BOX)); rows.append(m); g = np.maximum(a, 0)
        one.append(np.asarray(Image.fromarray(g).resize((2048, 1350), Image.BOX))); two.append(np.asarray(Image.fromarray(g * g).resize((2048, 1350), Image.BOX)))
        t = nd.maximum_filter(a, 3)[1::3, 1::3]; tops.append(np.asarray(Image.fromarray(t).resize((4096, t.shape[0]), Image.BOX)))
    a = np.concatenate(rows)[::-1]; t = np.concatenate(tops)[::-1]
    fine = np.asarray(Image.fromarray(np.ascontiguousarray(a)).resize((8192, 4096), Image.BOX)); np.save(O + 'h8.npy', fine)
    up = lambda l: np.asarray(Image.fromarray(np.ascontiguousarray(np.concatenate(l)[::-1])).resize((2048, 1024), Image.BOX)).astype(np.float64)
    a1, a2 = up(one), up(two); np.save(O + 'relief.npy', np.sqrt(np.maximum(0, a2 - a1 * a1)).astype(np.float32))
    mean = fine.reshape(2048, 2, 4096, 2).mean((1, 3)); top = np.asarray(Image.fromarray(np.ascontiguousarray(t)).resize((4096, 2048), Image.BOX)); np.save(O + 'top.npy', top)
    np.save(O + 'mean.npy', mean); print('h', fine.min(), fine.max(), mean.max(), top.max())
if 'heights' in sys.argv: heights()
else: shape()
