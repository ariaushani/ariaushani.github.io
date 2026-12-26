# My own quick look at a site in Cycles, before and beside the kit's.
import bpy, math, sys, time, numpy as np, mats
from mathutils import Vector

def nodes(m): m.use_nodes = True; t = m.node_tree; t.nodes.clear(); return t
class N:
    def __init__(s, t): s.t = t
    def __call__(s, kind, inputs={}, **props):
        n = s.t.nodes.new(kind)
        for k, v in props.items(): setattr(n, k, v)
        for k, v in inputs.items():
            i = n.inputs[k]
            if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, i)
            else: i.default_value = v
        return n
    def m(s, op, a, b=0, c=None): return s('ShaderNodeMath', {0: a, 1: b, **({2: c} if c is not None else {})}, operation=op).outputs[0]
    def mix(s, f, a, b): n = s('ShaderNodeMix', {0: f, 6: a, 7: b}, data_type='RGBA'); return n.outputs[2]
C = lambda c: (*[pow(v, 2.2) for v in c], 1)

def material(i):
    # One row of the shared table, drawn about as the game's own shader does.
    name, col, rough, metal, kind, sc = mats.kit.TABLE[i][:6]; m = bpy.data.materials.new(name); t = nodes(m); n = N(t); base = (*mats.kit.hexlin(col), 1); hexc = lambda h: (*mats.kit.hexlin(h), 1)
    att = lambda k: n('ShaderNodeAttribute', attribute_name=k); ao, sp0 = att('ao').outputs['Fac'], att('spare').outputs['Fac']; geo = n('ShaderNodeNewGeometry'); P, Nn = geo.outputs['Position'], geo.outputs['Normal']
    big = n('ShaderNodeTexNoise', {'Vector': P, 'Scale': 9.0, 'Detail': 5.0}).outputs[0]; fine = n('ShaderNodeTexNoise', {'Vector': P, 'Scale': 150.0, 'Detail': 4.0}).outputs[0]
    ground = kind in ('ground', 'rows'); grit = ground or kind == 'grit'
    var = n.m('ADD', n.m('MULTIPLY', big, .5), n.m('MULTIPLY', fine, .5)); shade = n.m('MULTIPLY_ADD', var, 1.5 if grit else .5, .25 if grit else .75)
    if not ground and kind not in ('curtain', 'windows', 'works') and name != 'container': shade = n.m('MULTIPLY', shade, n.m('MULTIPLY_ADD', sp0, .5, .75))
    c = n.mix(1.0, base, base); r = rough; hole = None
    sp = n('ShaderNodeSeparateXYZ', {0: P}).outputs; sn = n('ShaderNodeSeparateXYZ', {0: Nn}).outputs; x, y, z = sp[0], sp[1], sp[2]
    side = n.m('LESS_THAN', n.m('ABSOLUTE', sn[2]), .5); h = n.m('MAXIMUM', n.m('SQRT', n.m('ADD', n.m('MULTIPLY', sn[0], sn[0]), n.m('MULTIPLY', sn[1], sn[1]))), .001)
    u = n.m('DIVIDE', n.m('SUBTRACT', n.m('MULTIPLY', y, sn[0]), n.m('MULTIPLY', x, sn[1])), h)
    cell = lambda v, w: n.m('FRACT', n.m('DIVIDE', v, w)); band = lambda v, w, a, b: n.m('MULTIPLY', n.m('GREATER_THAN', cell(v, w), a), n.m('LESS_THAN', cell(v, w), b))
    fl = n.m('MAXIMUM', n.m('MULTIPLY', sp0, .255), .004)
    if kind == 'curtain': win = n.m('MULTIPLY', n.m('MULTIPLY', band(z, fl, .25, .94), band(u, n.m('MULTIPLY', fl, .5), .06, .94)), side); c = n.mix(win, hexc('#b9bcba'), hexc('#26343f')); r = n.m('MULTIPLY_ADD', win, -.5, .6); metal = 0
    elif kind == 'windows': win = n.m('MULTIPLY', n.m('MULTIPLY', band(z, fl, .35, .8), band(u, n.m('MULTIPLY', fl, .95), .28, .72)), side); c = n.mix(win, base, hexc('#22292e')); r = n.m('MULTIPLY_ADD', win, -.5, rough)
    elif kind == 'works': win = n.m('MULTIPLY', n.m('MULTIPLY', band(z, fl, .62, .8), band(u, n.m('MULTIPLY', fl, .6), .06, .94)), side); c = n.mix(win, base, hexc('#2b343a'))
    elif kind == 'ribs': shade = n.m('MULTIPLY', shade, n.m('MULTIPLY_ADD', n.m('SINE', n.m('MULTIPLY', u, 6.283 / sc)), .09, .95)); metal *= .4
    elif kind == 'cells': c = n.mix(n.m('MAXIMUM', n.m('LESS_THAN', cell(u, sc * .5), .07), n.m('LESS_THAN', cell(z, sc * .6), .06)), base, hexc('#8b96a2'))
    elif kind == 'rows': shade = n.m('MULTIPLY', shade, n.m('MULTIPLY_ADD', n.m('SINE', n.m('MULTIPLY', x, 6.283 / sc * 1.6)), .16, .95))
    elif kind == 'hazard': c = n.mix(n.m('LESS_THAN', cell(n.m('ADD', n.m('ADD', x, y), z), sc), .5), base, hexc('#1a1a1a'))
    elif kind == 'concrete': shade = n.m('MULTIPLY', shade, n.m('MULTIPLY_ADD', n.m('LESS_THAN', n.m('MINIMUM', cell(u, sc), cell(z, sc)), .04), -.18, 1.0))
    elif kind == 'tiles': shade = n.m('MULTIPLY', shade, n.m('MULTIPLY_ADD', cell(z, sc), .35, .8))
    elif kind == 'mesh': hole = n.m('SUBTRACT', 1.0, n.m('MAXIMUM', n.m('LESS_THAN', cell(n.m('ADD', u, z), sc), .2), n.m('LESS_THAN', cell(n.m('SUBTRACT', u, z), sc), .2)))
    elif kind == 'net': hole = n.m('GREATER_THAN', n('ShaderNodeTexNoise', {'Vector': P, 'Scale': 90.0}).outputs[0], .58)
    elif kind == 'leafy': face = n('ShaderNodeLayerWeight', {'Blend': .5}).outputs['Facing']; hole = n.m('GREATER_THAN', n.m('MULTIPLY_ADD', face, .32, n('ShaderNodeTexNoise', {'Vector': P, 'Scale': 150.0, 'Detail': 1.0}).outputs[0]), .72); shade = n.m('MULTIPLY', shade, n.m('MULTIPLY_ADD', fine, .9, .5))
    elif kind == 'truss': hole = n.m('SUBTRACT', 1.0, n.m('MAXIMUM', n.m('LESS_THAN', cell(n.m('ADD', u, z), sc), .2), n.m('LESS_THAN', cell(n.m('SUBTRACT', u, z), sc), .2)))
    elif kind == 'streaks': st = n('ShaderNodeTexNoise', {'Vector': n('ShaderNodeCombineXYZ', {0: n.m('MULTIPLY', x, 40.0), 1: n.m('MULTIPLY', y, 40.0), 2: n.m('MULTIPLY', z, 5.0)}).outputs[0], 'Scale': 1.5}).outputs[0]; c = n.mix(n.m('MULTIPLY', n.m('SUBTRACT', st, .52), 1.5), base, hexc('#6d4a33'))
    if name == 'container': ramp = n('ShaderNodeValToRGB', {0: sp0}); e = ramp.color_ramp; e.interpolation = 'CONSTANT'; cs = ['#8a4a35', '#2f5d8c', '#3f6b45', '#b9682c', '#8d9398', '#c9c9c0']; [e.elements.new(i * 50 / 255 - .08) for i in range(1, 5)]; [setattr(e.elements[i], 'color', hexc(cs[i])) for i in range(6)]; e.elements[5].position = 5 * 50 / 255 - .08; c = ramp.outputs[0]
    ramt = n.m('MULTIPLY', shade, n.m('MULTIPLY_ADD', ao, .8, .2)); c = n('ShaderNodeVectorMath', {0: c, 1: n('ShaderNodeCombineXYZ', {0: ramt, 1: ramt, 2: ramt}).outputs[0]}, operation='MULTIPLY').outputs[0]
    b = n('ShaderNodeBsdfPrincipled', {'Base Color': c, 'Roughness': r, 'Metallic': metal}); out = b.outputs[0]
    if kind in ('lamp', 'hot'): b.inputs['Emission Color'].default_value = base; b.inputs['Emission Strength'].default_value = 2.5
    if ground:      # the rim of a plate: a long soft blend, its line bent a little by noise
        nz = lambda q, d=1.0: n('ShaderNodeTexNoise', {'Vector': P, 'Scale': 1 / q, 'Detail': d}).outputs[0]; k = n.m('ADD', n.m('ADD', n.m('MULTIPLY', nz(.05, 2.0), .22), n.m('MULTIPLY', nz(.012, 0.0), .22)), n.m('MULTIPLY_ADD', nz(.0045, 0.0), .16, .2))
        mr = n('ShaderNodeMapRange', {0: n.m('SUBTRACT', n.m('MULTIPLY_ADD', sp0, 1.7, -.35), k), 1: -.34, 2: .34, 3: 1.0, 4: 0.0}, interpolation_type='SMOOTHSTEP'); hole = mr.outputs[0]
    if hole is not None: out = n('ShaderNodeMixShader', {0: hole, 1: out, 2: n('ShaderNodeBsdfTransparent').outputs[0]}).outputs[0]
    n('ShaderNodeOutputMaterial', {0: out}); return m

B = lambda P: np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1)
def scene(land=(.33, .36, .22), sun=(52, 40), strength=4.2, night=False):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.42, .56, .82, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .75
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = strength; l.angle = .01; l.color = (1, .94, .84); o = bpy.data.objects.new('sun', l); s.collection.objects.link(o); o.rotation_euler = (math.radians(sun[0]), 0, math.radians(sun[1]))
    s.render.engine = 'CYCLES'; s.cycles.samples = 20; s.cycles.device = 'CPU'; s.cycles.use_denoising = True; s.cycles.max_bounces = 3; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.render.threads_mode = 'FIXED'; s.render.threads = 3; return s
def add(L, ao=None, at=(0, 0, 0)):
    F = L['T']; ao = L['O'] if ao is None else ao; me = bpy.data.meshes.new('m'); me.from_pydata(B(L['P'] + np.array(at)).tolist(), [], F.tolist()); used = sorted(set(L['M'].tolist())); ix = {k: i for i, k in enumerate(used)}
    for k in used: me.materials.append(bpy.data.materials.get(mats.NAME[k]) or material(k))
    fm = np.array([ix[k] for k in L['M'].tolist()])[F[:, 0]]; me.polygons.foreach_set('material_index', fm.astype(np.int32)); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); me.normals_split_custom_set_from_vertices(B(L['N']).tolist())
    for k, v in (('ao', ao), ('spare', L['S'] / 255)): a = me.attributes.new(k, 'FLOAT', 'POINT'); a.data.foreach_set('value', np.asarray(v, np.float32))
    o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o); return o
def floor(col, z=-.004, size=60, kind='ground'):
    me = bpy.data.meshes.new('f'); k = size; me.from_pydata([(-k, -k, z), (k, -k, z), (k, k, z), (-k, k, z)], [], [(0, 1, 2, 3)]); m = bpy.data.materials.new('floor'); t = nodes(m); n = N(t); P = n('ShaderNodeNewGeometry').outputs['Position']
    a = n('ShaderNodeTexNoise', {'Vector': P, 'Scale': 1.6, 'Detail': 9.0, 'Roughness': .62}).outputs[0]; c = n.mix(n.m('MULTIPLY_ADD', a, 2.4, -.7), C([v * .72 for v in col]), C([v * 1.22 for v in col])); b = n('ShaderNodeBsdfPrincipled', {'Base Color': c, 'Roughness': .95 if kind == 'ground' else .15}); n('ShaderNodeOutputMaterial', {0: b.outputs[0]}); me.materials.append(m)
    o = bpy.data.objects.new('f', me); bpy.context.scene.collection.objects.link(o)
def shoot(path, target=(0, 0, 0), dist=3, pitch=42, heading=30, w=960, h=640, lens=50, samples=20):
    s = bpy.context.scene; c = bpy.data.cameras.new('c'); c.lens = lens; c.clip_start = .01; o = bpy.data.objects.new('c', c); s.collection.objects.link(o); p, a = math.radians(pitch), math.radians(heading); t = Vector((target[0], -target[2], target[1])); d = Vector((math.sin(a) * math.cos(p), -math.cos(a) * math.cos(p), math.sin(p))); o.location = t + d * dist; o.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); s.camera = o
    s.cycles.samples = samples; s.render.resolution_x, s.render.resolution_y = w, h; s.render.filepath = path; s.render.image_settings.file_format = 'JPEG' if path.endswith('jpg') else 'PNG'; t = time.time(); bpy.ops.render.render(write_still=True); print('shot', path, round(time.time() - t, 1), 's')
