# Step 3: countries, cities, regions and deposits. Writes out/region.npy (uint16 2048x4096, city + 1, spread a little over the sea) and out/world.json without what step 5 adds.
import json, math, os, sys, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
W0 = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, W0); R = W0 + '/../raw/'; O = W0 + '/out/'
import tables as T
from sites import SITES
W, H = 4096, 2048
coast = np.load(O + 'coast.npy')
def unit(lat, lon): a, o = np.radians(lat), np.radians(lon); return np.stack([np.cos(a) * np.cos(o), np.sin(a), -np.cos(a) * np.sin(o)], -1)
nib = np.rint(coast / 17.).astype(np.float32) * 17
def coast_at(lat, lon):                    # as the game reads it: straight between four pixels
    x, y = (lon + 180) / 360 * 8192 - .5, (90 - lat) / 180 * 4096 - .5; i, j = math.floor(x), min(4094, max(0, math.floor(y))); a, b = x - i, y - j; l, r = i % 8192, (i + 1) % 8192
    return (nib[j, l] * (1 - a) + nib[j, r] * a) * (1 - b) + (nib[j + 1, l] * (1 - a) + nib[j + 1, r] * a) * b

# Countries and their cities
nations = []; cities = []; places = [f['properties'] for f in json.load(open(R + 'ne_10m_populated_places.geojson'))['features']]
rows = [(l.split('|'), i == 0) for i, t in enumerate([T.MAJORS, T.MINORS]) for l in t.strip().split('\n')]
SOV = {'US1': 'USA', 'CH1': 'CHN', 'GB1': 'GBR', 'FR1': 'FRA', 'AU1': 'AUS', 'NL1': 'NLD', 'DN1': 'DNK', 'FI1': 'FIN', 'NZ1': 'NZL', 'IS1': 'ISR', 'KA1': 'KAZ', 'CU1': 'CUB'}
A3 = {'PSX': 'PSE', 'SDS': 'SSD', 'SOL': 'SOM', 'CYN': 'CYP', 'KAS': 'IND'}      # Natural Earth's codes, and lands that the world counts to another country
codes = [r[0][0] for r in rows]
def dry(lat, lon, least=205):              # the nearest spot well on land, not further than need be
    if coast_at(lat, lon) >= least: return lat, lon
    for r in range(1, 17):
        for k in range(48):
            a = k / 48 * 2 * math.pi; q, w = lat + .02 * r * math.sin(a), lon + .02 * r * math.cos(a) / math.cos(math.radians(lat))
            if coast_at(q, w) >= least: return q, w
    if least > 140: return dry(lat, lon, least - 25)
    print('no land', lat, lon); return lat, lon
for i, ((code, iso, name, adj, pop, gdp, arms, towns), major) in enumerate(rows):
    ids = []
    for t in towns.split(';'):
        if '@' in t:
            shown, at = t.split('@'); lat, lon, p = map(float, at.split(',')); 
        else:
            shown = t.split('=')[0]; ask = t.split('=')[-1]; hit = [q for q in places if ask in (q['NAME'], q['NAMEASCII'], q['NAMEALT']) and (code in (q['ADM0_A3'], A3.get(q['ADM0_A3'])) or SOV.get(q['SOV_A3']) == code or (code, ask) in (('SAH', 'Laayoune'), ('PSE', 'Gaza')))]
            if not hit: print('no such place', code, ask); continue
            q = max(hit, key=lambda q: q['POP_MAX']); lat, lon, p = q['LATITUDE'], q['LONGITUDE'], q['POP_MAX'] / 1e6
        lat, lon = dry(lat, lon); ids.append(len(cities)); cities.append({'name': shown, 'nation': i, 'lat': lat, 'lon': lon, 'pop': p})
    ps = np.array([cities[k]['pop'] for k in ids]) ** .8; ps[0] *= 1.25; ps /= ps.sum(); f = (float(pop) / 1.0)
    for k, s in zip(ids, ps):
        c = cities[k]; c['pop'] = round(min(c['pop'], float(pop) * .9), 2); c['gdp'] = round(float(gdp) * float(s), 1); c['size'] = 1 + sum(c['pop'] >= x for x in (.6, 1.8, 5, 11)); c['capital'] = k == ids[0]
    nations.append({'code': code, 'iso2': iso, 'name': name, 'adj': adj, 'pop': float(pop), 'gdp': float(gdp), 'arms': float(arms), 'nukes': T.NUKES.get(code, 0), 'major': major, 'capital': ids[0], 'cities': ids,
        'blocs': [b for b, m in T.BLOCS.items() if code in m.split()], 'calm': T.CALM.get(code, 65)})
P = unit(np.array([c['lat'] for c in cities]), np.array([c['lon'] for c in cities]))
D = np.degrees(np.arccos(np.clip(P @ P.T, -1, 1))) * 111.2 / 24.887; np.fill_diagonal(D, 99)
for a, b in zip(*np.where(D < 2.1)):
    if a < b: print('close', cities[a]['name'], cities[b]['name'], round(float(D[a, b]), 2))

# Which country each pixel belongs to
img = Image.new('I;16', (W, H), 0); img = Image.new('I', (W, H), 0); d = ImageDraw.Draw(img); NOBODY = 999; FILL = {'AND', 'MCO', 'LIE', 'SMR', 'VAT'}
def paint(g, v):
    for poly in [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']: d.polygon([((x + 180) / 360 * W, (90 - y) / 180 * H) for x, y, *_ in poly[0]], fill=v, outline=v)
feats = json.load(open(R + 'ne_50m_admin_0_countries.geojson'))['features']; big = lambda f: -max((max(x[0] for x in p[0]) - min(x[0] for x in p[0])) * (max(x[1] for x in p[0]) - min(x[1] for x in p[0])) for p in ([f['geometry']['coordinates']] if f['geometry']['type'] == 'Polygon' else f['geometry']['coordinates']))
lost = []
for f in sorted(feats, key=big):
    p = f['properties']; a = p['ADM0_A3']; code = A3.get(a, a); code = code if code in codes else SOV.get(p['SOV_A3'], code)
    if a in FILL: continue
    if code not in codes: lost.append(p['NAME'])
    paint(f['geometry'], codes.index(code) + 1 if code in codes else NOBODY)
print('nobody’s:', ', '.join(lost))
for f in json.load(open(R + 'ne_10m_admin_1_states_provinces.geojson'))['features']:
    if f['properties']['name'] in ('Crimea', 'Sevastopol') and f['properties']['adm0_a3'] == 'RUS': paint(f['geometry'], codes.index('UKR') + 1)
paint({'type': 'Polygon', 'coordinates': [[(35.64, 33.30), (35.80, 33.38), (35.90, 33.15), (35.89, 32.75), (35.67, 32.70), (35.66, 32.9), (35.63, 33.1)]]}, codes.index('SYR') + 1)     # the Golan Heights
paint({'type': 'Polygon', 'coordinates': [[(87.9, 26.30), (87.9, 26.95), (89.2, 26.95), (89.9, 26.75), (89.9, 26.20), (89.0, 26.25)]]}, codes.index('IND') + 1)     # the narrow neck of land at Siliguri, a little wider than life so that the grid sees it
own = np.asarray(img).astype(np.int32); land = coast.reshape(H, 2, W, 2).astype(np.float32).mean((1, 3)) > 100
for c in cities:                           # a city's own ground is its country's, however coarse the border
    y, x = int((90 - c['lat']) / 180 * H), int((c['lon'] + 180) / 360 * W); k = max(1, round(1 / math.cos(math.radians(c['lat'])))); own[y - 1:y + 2, x - k:x + k + 1] = np.where(own[y - 1:y + 2, x - k:x + k + 1] == 0, c['nation'] + 1, own[y - 1:y + 2, x - k:x + k + 1])
    if own[y, x] != c['nation'] + 1: print('not at home', c['name'], own[y, x]); own[y, x - k:x + k + 1] = c['nation'] + 1
pad = 64; wide = np.concatenate([own[:, -pad:], own, own[:, :pad]], 1); dist, (iy, ix) = nd.distance_transform_edt(wide == 0, return_indices=True); near = wide[iy, ix][:, pad:-pad]; dist = dist[:, pad:-pad]
own = np.where((own == 0) & (land | (dist < 5)), near, own)
own[own == NOBODY] = 0; print('land with nobody', int(((own == 0) & land).sum()), 'of', int(land.sum()))
# Within a country every pixel goes to its nearest city
lat = 90 - (np.arange(H) + .5) / H * 180; lon = (np.arange(W) + .5) / W * 360 - 180; region = np.zeros((H, W), np.uint16)
for n, na in enumerate(nations):
    y, x = np.where(own == n + 1); v = unit(lat[y], lon[x]); region[y, x] = np.array(na['cities'])[np.argmax(v @ P[na['cities']].T, 1)] + 1
np.save(O + 'region.npy', region); np.save(O + 'own.npy', own.astype(np.uint16))
area = np.cos(np.radians(lat))[:, None] * np.ones(W) * land; size = np.bincount(region.ravel(), area.ravel(), len(cities) + 1)[1:]
for i, c in enumerate(cities):
    if size[i] < 1.5: print('tiny region', c['name'], round(float(size[i]), 1))

# How a country lives: farmland for each person, technology from wealth, and so on, all 0..100
cover = np.load(O + 'cover.npy'); farm = np.asarray(Image.fromarray(cover[:, :, 1]).resize((W, H), Image.BILINEAR)) / 255 * area
for n, na in enumerate(nations):
    m = own == n + 1; na['land'] = round(float(area[m].sum() * 9.785 ** 2), 0); f = float(farm[m].sum()) * 95.7; per = f / na['pop']       # km2 of fields for a million people
    rich = na['gdp'] / na['pop']; na['farm'] = round(min(100, 28 * (per / 700) ** .42 * 1.6)) if f else 0; na['tech'] = round(min(100, max(6, 12 + 34 * math.log10(max(rich, .4) * 1.6) + T.EDGE.get(na['code'], 0))))
    na['industry'] = round(min(100, max(2, 20 * math.log10(max(1, na['gdp'] / 3)) * 1.05)))
json.dump({'nations': nations, 'cities': cities}, open(O + 'lands.json', 'w'), ensure_ascii=False)

# Deposits: well on land or well out at sea, never on the line
sites = []; seen = set()
for l in SITES.strip().split('\n'):
    res, name, la, lo, rich = l.split('|'); la, lo = float(la), float(lo); c = coast_at(la, lo); sea = c < 127
    if sea and c > 40:
        for r in range(1, 60):
            hit = [(la + .02 * r * math.sin(a), lo + .02 * r * math.cos(a) / math.cos(math.radians(la))) for a in np.linspace(0, 6.2, 32)]; hit = [h for h in hit if coast_at(*h) < 20]
            if hit: la, lo = hit[0]; break
    elif not sea: la, lo = dry(la, lo, 235)
    y, x = int((90 - la) / 180 * H), int((lo + 180) / 360 * W); r = int(region[y, x]) - 1 if not sea else -1; v = unit(la, lo); near = P @ v; best = int(np.argmax(near)); gap = math.degrees(math.acos(min(1, near[best]))) * 111.2 / 24.887
    if not sea and r < 0: print('site of nobody', name)
    if sea and gap > 14: print('far out at sea', name, cities[best]['name'], round(gap, 1))
    sites.append({'res': res, 'name': name, 'lat': la, 'lon': lo, 'sea': bool(sea), 'rich': float(rich), 'city': r})
    seen.add((nations[cities[r if r >= 0 else best]['nation']]['code'], res))
V = unit(np.array([s['lat'] for s in sites]), np.array([s['lon'] for s in sites])); G = np.degrees(np.arccos(np.clip(V @ V.T, -1, 1))) * 111.2 / 24.887; np.fill_diagonal(G, 99)
for a, b in zip(*np.where(G < 1.3)):
    if a < b: print('sites close', sites[a]['name'], sites[b]['name'], round(float(G[a, b]), 2))
for n in nations[:26]: print(n['code'], 'farm', n['farm'], 'tech', n['tech'], 'ind', n['industry'], ' '.join(r + str(sum(1 for s in sites if s['res'] == r and (s['city'] in n['cities'] or s['city'] < 0 and int(np.argmax(P @ unit(s['lat'], s['lon']))) in n['cities']))) for r in ('oil', 'gas', 'coal', 'iron', 'uranium', 'rare')))
json.dump(sites, open(O + 'sites.json', 'w'), ensure_ascii=False)
print(len(nations), len(cities), len(sites), 'countries with something', len({s[0] for s in seen}))

ties = [t.split() for t in T.TIES.replace('\n', ' ').split(';') if t.strip()]
json.dump({'ties': ties, 'words': T.WORDS, 'navy': T.NAVY}, open(O + 'extra.json', 'w'), ensure_ascii=False)
