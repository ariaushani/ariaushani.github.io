# Step 4: the heights as the game has them. Below zero is water and nothing else, zero lies on the coast. Writes out/height.npy (int16 2048x4096 metres).
import json, math, os, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
W0 = os.path.dirname(os.path.abspath(__file__)); R = W0 + '/../raw/'; O = W0 + '/out/'; W, H = 4096, 2048
c8 = np.load(O + 'coast.npy').astype(np.float32); mean = np.load(O + 'mean.npy'); top = np.load(O + 'top.npy'); h = np.where(mean > 0, mean + .45 * np.maximum(0, top - mean), mean)
# How high the water of the lakes that become sea stands in life. The land about them comes down by as much, less and less with the distance.
LAKES = {'Lake Superior': 183, 'Lake Victoria': 1134, 'Lake Huron': 176, 'Lake Michigan': 176, 'Lake Tanganyika': 773, 'Great Bear Lake': 156, 'Lake Baikal': 456, 'Lake Malawi': 474, 'Great Slave Lake': 156, 'Lake Erie': 174, 'Lake Winnipeg': 217, 'Lake Ontario': 75,
    'Lake Ladoga': 5, 'Lake Balkhash': 341, 'Lake Onega': 33, 'Lake Athabasca': 213, 'Lago de Nicaragua': 32, 'Lake Turkana': 360, 'Vänern': 44, 'Lake Albert': 615, 'North Aral Sea': 42, 'South Aral Sea': 30, 'IJsselmeer': 0, 'Vättern': 88, 'Lake Peipus': 30, 'Lake Volta': 85}
drop = np.zeros((H, W), np.float32)
for f in json.load(open(R + 'ne_50m_lakes.geojson'))['features']:
    up = LAKES.get(f['properties']['name'])
    if not up: continue
    g = f['geometry']; polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']; xs = [p[0] for q in polys for p in q[0]]; ys = [p[1] for q in polys for p in q[0]]
    reach = 60 + up * .17; m = math.cos(math.radians(sum(ys) / len(ys))); dy = reach / 111; dx = dy / m
    x0, x1 = int((min(xs) - dx + 180) / 360 * W), int((max(xs) + dx + 180) / 360 * W) + 1; y0, y1 = int((90 - max(ys) - dy) / 180 * H), int((90 - min(ys) + dy) / 180 * H) + 1
    img = Image.new('L', (x1 - x0, y1 - y0), 1); d = ImageDraw.Draw(img)
    for q in polys: d.polygon([((x + 180) / 360 * W - x0, (90 - y) / 180 * H - y0) for x, y, *_ in q[0]], fill=0, outline=0)
    far = nd.distance_transform_edt(np.asarray(img), sampling=(9.78, 9.78 * m)); t = np.clip(1 - far / reach, 0, 1); t = t * t * (3 - 2 * t)
    drop[y0:y1, x0:x1] = np.maximum(drop[y0:y1, x0:x1], up * t)
h = h - drop
half = lambda a: a.reshape(H, 2, W, 2).mean((1, 3)); c = half(c8); soft = nd.gaussian_filter(c, 1.3, mode=('nearest', 'wrap')) / 127.5 - 1; s = c / 127.5 - 1
up = np.clip(s, 0, 1) * .3 + np.clip(soft * 1.15, 0, 1) * .7; down = np.clip(-s, 0, 1) * .3 + np.clip(-soft * 1.15, 0, 1) * .7
high = np.where(s > 0, np.maximum(h, 4) * up + 3 * np.clip(s, 0, 1), np.minimum(h, -14) * down - 5 * np.clip(-s, 0, 1)); out = np.rint(high).astype(np.int16)
out[(s > 0) & (out < 1)] = 1; out[(s <= 0) & (out > -1)] = -1
np.save(O + 'height.npy', out); print(out.min(), out.max())
a = np.clip(out, -6000, 6000); see = np.zeros((H, W, 3), np.uint8); land = a > 0; gy, gx = np.gradient(np.where(land, a, 0).astype(np.float32)); shade = np.clip(.75 - (gx + gy) / 500, .3, 1.3)
see[..., 0] = np.where(land, np.clip((90 + a / 30) * shade, 0, 255), 20); see[..., 1] = np.where(land, np.clip((120 + a / 45) * shade, 0, 255), np.clip(110 + a / 50, 20, 200)); see[..., 2] = np.where(land, np.clip((70 + a / 25) * shade, 0, 255), np.clip(190 + a / 45, 60, 255))
Image.fromarray(see).save(O + 'see-height.png')
