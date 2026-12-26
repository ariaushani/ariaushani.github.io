import json, subprocess, sys, os
ids = 'leafy_grass withered_grass grass_ground sparse_grass aerial_grass_rock forrest_ground_01 forest_leaves_03 dirt_aerial_02 dry_ground_rocks aerial_sand sand_03 red_sand aerial_rocks_02 rock_face_03 marble_cliff_05 aerial_rocks_04 rocky_terrain_02 snow_field_aerial snow_02 farm_soil farm_furrows aerial_beach_01 rocks_ground_02 marble_cliff_04'.split()
def get(u, o): return subprocess.run(['curl', '-sS', '-m', '90', '-o', o, u]).returncode == 0
for i in ids:
    if not os.path.exists(i + '.json'): get('https://api.polyhaven.com/files/' + i, i + '.json')
    d = json.load(open(i + '.json')); keys = list(d)
    c = next((k for k in keys if k.lower() in ('diffuse', 'diff', 'col', 'color', 'col_1', 'col_01')), next((k for k in keys if 'diff' in k.lower() or 'col' in k.lower()), None)); n = next((k for k in keys if k == 'nor_gl'), None)
    for k, t in ((c, 'c'), (n, 'n')):
        if k and not os.path.exists(f'{i}.{t}.jpg'): get(d[k]['1k']['jpg']['url'], f'{i}.{t}.jpg')
    print(i, c, n, flush=True)
from PIL import Image, ImageDraw
W = Image.new('RGB', (8 * 200, 3 * 215)); D = ImageDraw.Draw(W)
for q, i in enumerate(ids):
    try: W.paste(Image.open(i + '.c.jpg').convert('RGB').resize((200, 200)), (q % 8 * 200, q // 8 * 215))
    except Exception as e: print(i, e)
    D.text((q % 8 * 200 + 3, q // 8 * 215 + 201), i, fill='white')
W.save('../sheet.png')
