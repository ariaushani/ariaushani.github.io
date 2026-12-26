"""Look at models as exported.  S/bl/bin/python show.py name [name ...] [--out x.png] [--sea] [--air] [--top] [--lods] [--view yaw,pitch] [--px 960x480] [--spp 24] [--dir folder]
Without --lods: two copies side by side, from ahead and from behind. --lods: the three levels in a row. --air: no ground. --sea: water at y = 0."""
import sys, os, math, argparse, warnings; warnings.filterwarnings('ignore')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, bpy, kit
from mathutils import Vector

ap = argparse.ArgumentParser(); ap.add_argument('names', nargs='+'); ap.add_argument('--out'); ap.add_argument('--sea', action='store_true'); ap.add_argument('--air', action='store_true'); ap.add_argument('--top', action='store_true')
ap.add_argument('--lods', action='store_true'); ap.add_argument('--view', default='35,24'); ap.add_argument('--px', default='1000x460'); ap.add_argument('--spp', type=int, default=24); ap.add_argument('--dir', default=kit.OUT); ap.add_argument('--ao', action='store_true'); ap.add_argument('--one', action='store_true'); ap.add_argument('--zoom', type=float, default=1); ap.add_argument('--look', default='0,0', help='shift the view, in half widths'); ap.add_argument('--cols', type=int, default=0); ap.add_argument('--paint', help='colour for all camouflaged paint, as #8b959d')
a = ap.parse_args()

def material():
    m = bpy.data.materials.new('all'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; p = n['Principled BSDF']
    col = n.new('ShaderNodeAttribute'); col.attribute_name = 'col'; rm = n.new('ShaderNodeAttribute'); rm.attribute_name = 'rm'; s = n.new('ShaderNodeSeparateColor'); l.new(rm.outputs['Color'], s.inputs[0])
    l.new(col.outputs['Color'], p.inputs['Base Color']); l.new(s.outputs[0], p.inputs['Roughness']); l.new(s.outputs[1], p.inputs['Metallic'])
    l.new(col.outputs['Color'], p.inputs['Emission Color']); l.new(s.outputs[2], p.inputs['Emission Strength']); return m

def make(name, level, yaw, at, mat):
    head, lv = kit.read(f'{a.dir}/{name}.bin'); L = lv[level]; L['T'] = L['T'][L['M'][L['T'][:, 0]] != kit.ID['blur']]; me = bpy.data.meshes.new(name); P = L['P']; c, s = math.cos(yaw), math.sin(yaw)
    turn = lambda V: np.stack([V[:, 0] * c + V[:, 2] * s, -(-V[:, 0] * s + V[:, 2] * c), V[:, 1]], 1)
    me.from_pydata([tuple(q) for q in turn(P) + np.array(at)], [], [tuple(int(i) for i in t) for t in L['T']]); me.update()
    T = np.array([kit.hexlin(r[1]) * (kit.hexlin(a.paint) / kit.hexlin(kit.TABLE[0][1]) if a.paint and r[4] == 'camo' else 1) for r in kit.TABLE]); R = np.array([[r[2], r[3], {'lamp': 1.5, 'hot': 4}.get(r[4], 0)] for r in kit.TABLE]); M = L['M']
    col = T[M] * (.25 + .75 * L['O'][:, None]); w = L['W'][:, None] * .35; col = col * (1 - w) + (col * 1.5 + .05) * w; col *= (1 + (L['S'].astype(float)[:, None] - 128) / 128 * .15 * np.isin(M, [i for i, r in enumerate(kit.TABLE) if r[4] in ('plain', 'metal', 'camo')])[:, None])
    if a.ao: col = np.repeat(L['O'][:, None], 3, 1)
    for nm, v in (('col', col), ('rm', R[M])):
        at_ = me.attributes.new(nm, 'FLOAT_COLOR', 'POINT'); at_.data.foreach_set('color', np.concatenate([v, np.ones((len(v), 1))], 1).astype('f').ravel())
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); N = turn(L['N']); me.normals_split_custom_set_from_vertices([tuple(q) for q in N]); me.materials.append(mat)
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return head

bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; mat = material(); yaw, pitch = (math.radians(float(q)) for q in a.view.split(','))
heads = [kit.read(f'{a.dir}/{n}.bin')[0] for n in a.names]; big = max(max(h['size'][0], h['size'][2]) for h in heads); tall = max(h['high'][1] for h in heads); low = min(h['low'][1] for h in heads); gapx = big * 1.12
things = []
for n in a.names:
    if a.lods: things += [(n, i, 0) for i in range(3)]
    elif a.one: things += [(n, 0, 0)]
    else: things += [(n, 0, 0), (n, 0, math.pi)]
W, H = (int(q) for q in a.px.split('x')); pitch = math.radians(89.9) if a.top else pitch; per = 3 if a.lods else a.cols or (min(len(things), 4) if not len(things) % 4 or len(things) < 5 else 4)
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); S.collection.objects.link(co); S.camera = co; sizes = {n: h for n, h in zip(a.names, heads)}
# every thing gets a place in rows across the picture, as close as their sizes allow; then the camera steps back until all corners are in
fp, sp, cp = [], math.sin(pitch), math.cos(pitch)
def ext(n, y):
    h = sizes[n]; c = [(x * math.cos(y) + z * math.sin(y), -(-x * math.sin(y) + z * math.cos(y))) for x in (h['low'][0], h['high'][0]) for z in (h['low'][2], h['high'][2])]
    return min(q[0] for q in c), max(q[0] for q in c), min(q[1] for q in c), max(q[1] for q in c)
rowy = 0; pts = []
for r in range(0, len(things), per):
    row = things[r:r + per]; es = [ext(n, y + yaw) for n, _, y in row]; gap = max(e[1] - e[0] for e in es) * .12; x = -(sum(e[1] - e[0] for e in es) + gap * (len(es) - 1)) / 2; deep = max(e[3] - e[2] for e in es); high = max(sizes[n]['high'][1] for n, _, _ in row)
    for (n, lv, y), e in zip(row, es):
        at = (x - e[0], rowy - (e[2] + e[3]) / 2, 0); make(n, lv, y + yaw, at, mat); lo, hi = (sizes[n]['low'][1] if a.air else 0), sizes[n]['high'][1]
        for px in (x, x + e[1] - e[0]):
            for py in (rowy - (e[3] - e[2]) / 2, rowy + (e[3] - e[2]) / 2): pts += [(px, py, lo), (px, py, hi)]
        x += e[1] - e[0] + gap
    rowy += deep * 1.08 + high * cp / max(sp, .2) * .9
su = [p[0] for p in pts]; sv = [p[1] * sp + p[2] * cp for p in pts]; cu, cv = (min(su) + max(su)) / 2, (min(sv) + max(sv)) / 2; need = max((max(su) - min(su)) / 2, (max(sv) - min(sv)) / 2 * W / H) * 1.06 / a.zoom
look = [float(q) for q in a.look.split(',')]; cam.type = 'ORTHO'; cam.ortho_scale = need * 2 * max(1, H / W); cu += look[0] * need; cv += look[1] * need; d = need * 20 + rowy * 2
co.location = Vector((cu, cv * sp, cv * cp)) + Vector((0, -cp * d, sp * d)); co.rotation_euler = (math.pi / 2 - pitch, 0, 0); cam.clip_start = d * .001; cam.clip_end = d * 4
if not a.air:
    me = bpy.data.meshes.new('g'); q = big * 60; me.from_pydata([(-q, -q, 0), (q, -q, 0), (q, q, 0), (-q, q, 0)], [], [(0, 1, 2, 3)]); g = bpy.data.materials.new('g'); g.use_nodes = True; b = g.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (.012, .035, .05, 1) if a.sea else (.23, .2, .15, 1); b.inputs['Roughness'].default_value = .18 if a.sea else .95; me.materials.append(g); S.collection.objects.link(bpy.data.objects.new('g', me))
sun = bpy.data.lights.new('s', 'SUN'); sun.energy = 3.4; sun.angle = .02; sun.color = (1, .95, .86); so = bpy.data.objects.new('s', sun); so.rotation_euler = (math.radians(48), 0, math.radians(-52)); S.collection.objects.link(so)
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.42, .52, .66, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .9
S.render.engine = 'CYCLES'; S.cycles.samples = a.spp; S.cycles.device = 'CPU'; S.cycles.use_denoising = True; S.render.resolution_x, S.render.resolution_y = W, H; S.render.film_transparent = False; S.render.threads_mode = 'FIXED'; S.render.threads = 2
S.view_settings.view_transform = 'AgX' if a.ao is False else 'Standard'; S.render.filepath = os.path.abspath(a.out or f'{kit.HERE}/out/{"_".join(a.names)[:60]}.png'); bpy.ops.render.render(write_still=True); print('picture', S.render.filepath)
