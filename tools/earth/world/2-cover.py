# Step 2: what grows where, from the MODIS land cover of 2024 (0.05 degrees, 17 kinds). Writes out/lc.npy (3600x7200, north first) and out/cover.npy (1024x2048x4: forest, farmland, bare, relief).
import os, numpy as np
from PIL import Image
from scipy import ndimage as nd
W0 = os.path.dirname(os.path.abspath(__file__)); O = W0 + '/out/'; D = W0 + '/../raw/lc2/wrf_modis_lakes_landcover_data/modis_landuse_20class_3m_with_lakes_2024/'
lc = np.zeros((3600, 7200), np.uint8)
for f in os.listdir(D):
    if f == 'index': continue
    x, y = [int(p.split('-')[0]) - 1 for p in f.split('.')]
    lc[y:y + 1200, x:x + 1200] = np.fromfile(D + f, '>i4').reshape(1200, 1200)
lc = lc[::-1]; np.save(O + 'lc.npy', lc)
print(np.bincount(lc.ravel()), 'Sahara', lc[int((90 - 25) / .05), int((180 + 10) / .05)], 'Amazon', lc[int((90 + 5) / .05), int((180 - 62) / .05)], 'Iowa', lc[int((90 - 42) / .05), int((180 - 94) / .05)])

def part(table):                          # share of the land of each pixel, water left out of the count, spread a little over the sea
    t = np.zeros(22, np.float32)
    for k, v in table.items(): t[k] = v
    land = ((lc != 17) & (lc != 21)).astype(np.float32); f = lambda a: nd.gaussian_filter(np.asarray(Image.fromarray(a).resize((2048, 1024), Image.BOX)), .6, mode=('nearest', 'wrap'))
    a, w = f(t[lc] * land), f(land); y, x = nd.distance_transform_edt(w < .02, return_distances=False, return_indices=True); v = a / np.maximum(w, 1e-6); return v[y, x]
relief = np.minimum(255, nd.gaussian_filter(np.load(O + 'relief.npy'), .7, mode=('nearest', 'wrap')) / 4)
forest = part({1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: .3, 8: .6, 9: .22, 11: .15, 14: .25}); farm = part({12: 1, 14: .6}); bare = part({16: 1, 7: .55, 10: .06})
np.save(O + 'cover.npy', np.stack([forest * 255, farm * 255, bare * 255, relief], -1).clip(0, 255).round().astype(np.uint8)); np.save(O + 'ice.npy', (part({15: 1}) * 255).astype(np.uint8)); np.save(O + 'town.npy', (part({13: 1}) * 255).astype(np.uint8))
Image.fromarray(np.load(O + 'cover.npy')[:, :, :3]).save(O + 'see-cover.png'); Image.fromarray(np.load(O + 'cover.npy')[:, :, 3]).save(O + 'see-relief.png')
