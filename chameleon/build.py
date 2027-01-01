"""Veiled chameleon built from measured cross-sections (Blender, headless).

Geometry is generated procedurally from six head stations and a body profile
traced off a reference photograph (1 model unit = 248 px in the photo).

Run:  blender -b -P build.py -- --out /path/out --views side,quarter,ortho
"""
import bpy
import bmesh
import math
import sys
import os

# ---------------------------------------------------------------- args
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def arg(name, default=None):
    for i, a in enumerate(argv):
        if a == name and i + 1 < len(argv):
            return argv[i + 1]
        if a.startswith(name + "="):
            return a.split("=", 1)[1]
    return default


OUT = arg("--out", "/tmp/out")
SAMPLES = int(arg("--samples", "64"))
VIEWS = arg("--views", "side,quarter,ortho").split(",")
FLAT = arg("--flat", "0") == "1"

# ---------------------------------------------------------------- proportions
# x = along the body (snout +x), y = lateral, z = up
# body: (x, top, bottom, half width, superellipse n, crest narrowing, jaw bulge)
TRUNK = [
    (2.00, 1.000, 1.000, 0.022, 2.0, 0.22, 0.00),
    (1.94, 1.070, 0.920, 0.092, 2.0, 0.24, 0.00),
    (1.88, 1.140, 0.845, 0.142, 2.0, 0.26, 0.00),
    (1.82, 1.210, 0.765, 0.180, 2.0, 0.26, 0.04),
    (1.74, 1.290, 0.690, 0.205, 2.0, 0.24, 0.10),
    (1.66, 1.360, 0.640, 0.232, 2.0, 0.20, 0.18),
    (1.58, 1.420, 0.608, 0.255, 2.0, 0.16, 0.24),
    (1.50, 1.500, 0.596, 0.268, 2.0, 0.13, 0.28),
    (1.42, 1.590, 0.590, 0.276, 2.0, 0.11, 0.26),
    (1.34, 1.686, 0.586, 0.282, 2.0, 0.15, 0.20),
    (1.28, 1.755, 0.570, 0.284, 2.0, 0.19, 0.14),
    (1.20, 1.848, 0.560, 0.282, 2.0, 0.21, 0.10),
    (1.12, 1.940, 0.600, 0.258, 2.0, 0.21, 0.06),
    (1.06, 2.000, 0.615, 0.248, 2.0, 0.20, 0.00),
    (1.02, 1.950, 0.520, 0.250, 2.1, 0.10, 0.00),
    (0.96, 1.560, 0.400, 0.258, 2.2, 0.00, 0.00),
    (0.86, 1.440, 0.250, 0.292, 2.3, 0.00, 0.00),
    (0.74, 1.560, 0.180, 0.340, 2.3, 0.00, 0.06),
    (0.60, 1.640, 0.150, 0.372, 2.2, 0.00, 0.10),
    (0.44, 1.690, 0.140, 0.405, 2.2, 0.00, 0.13),
    (0.24, 1.670, 0.140, 0.390, 2.2, 0.00, 0.15),
    (0.04, 1.600, 0.160, 0.400, 2.2, 0.00, 0.15),
    (-0.16, 1.520, 0.210, 0.412, 2.2, 0.00, 0.14),
    (-0.36, 1.420, 0.360, 0.400, 2.2, 0.00, 0.12),
    (-0.52, 1.330, 0.500, 0.355, 2.2, 0.00, 0.08),
    (-0.66, 1.240, 0.580, 0.330, 2.2, 0.00, 0.05),
    (-0.78, 1.100, 0.620, 0.310, 2.2, 0.00, 0.00),
    (-0.88, 1.000, 0.620, 0.300, 2.2, 0.00, 0.00),
    (-0.96, 0.900, 0.630, 0.272, 2.2, 0.00, 0.00),
    (-1.02, 0.780, 0.645, 0.216, 2.2, 0.00, 0.00),
]

# head stations: (x, half width, crest narrowing, jaw bulge, n up, n down)
HEAD = [
    (2.000, 0.075, 0.15, 0.00, 2.4, 2.2),
    (1.860, 0.190, 0.20, 0.04, 2.4, 2.2),
    (1.620, 0.300, 0.24, 0.20, 2.4, 2.3),
    (1.380, 0.350, 0.34, 0.26, 2.4, 2.3),
    (1.240, 0.320, 0.72, 0.16, 2.3, 2.2),
    (0.900, 0.272, 0.06, 0.00, 2.3, 2.3),
]

EYE_X, EYE_Z, EYE_R = 1.450, 1.230, 0.180
HEAD_FROM, HEAD_TO = 0.90, 2.00
BODY_FROM, BODY_TO = -1.02, 0.92


def lerp_table(tab, x):
    """linear interpolation over a table sorted by descending x"""
    if x >= tab[0][0]:
        return tab[0]
    if x <= tab[-1][0]:
        return tab[-1]
    for i in range(1, len(tab)):
        if x >= tab[i][0]:
            a, b = tab[i - 1], tab[i]
            t = (a[0] - x) / (a[0] - b[0])
            return tuple(a[k] + (b[k] - a[k]) * t for k in range(len(a)))
    return tab[-1]


def trunk_at(x):
    x_, top, bot, w, n, crest, jaw = lerp_table(TRUNK, x)
    return dict(x=x, top=top, bottom=bot, w=w, n=n, crest=crest, jaw=jaw)


def head_at(x):
    hx, w, crest, jaw, nu, nd = lerp_table(HEAD, x)
    t = trunk_at(x)
    return dict(x=x, top=t["top"], bottom=t["bottom"], w=w, crest=crest, jaw=jaw,
                nUp=nu, nDn=nd)


def ring(st, M, eye=None):
    top, bottom, w = st["top"], st["bottom"], st["w"]
    cz = (top + bottom) / 2.0
    hu = top - cz
    hd = cz - bottom
    nu = st.get("nUp", st.get("n", 2.0))
    nd = st.get("nDn", st.get("n", 2.0))
    crest = st.get("crest", 0.0)
    jaw = st.get("jaw", 0.0)
    pts = []
    for j in range(M):
        a = 2.0 * math.pi * j / M
        c = math.cos(a)
        s = math.sin(a)
        p = 2.0 / (nu if s >= 0 else nd)
        up = max(0.0, s)
        dn = max(0.0, -s)
        f_crest = 1.0 - crest * (up ** 2.4)
        f_jaw = 1.0 + jaw * (dn ** 1.2) * (1.0 - dn ** 5)
        y = math.copysign(abs(c) ** p, c) * w * f_crest * f_jaw
        z = cz + math.copysign(abs(s) ** p, s) * (hu if s >= 0 else hd)
        if eye:
            y *= 1.0 + eye["amp"] * math.exp(-(((z - eye["z"]) / eye["sigma"]) ** 2))
        pts.append((st["x"], y, z))
    return pts


def loft(rings, cap_start=True, cap_end=True, name="part", crease_idx=None, crease_weight=1.0):
    bm = bmesh.new()
    layers = []
    for r in rings:
        layers.append([bm.verts.new(p) for p in r])
    M = len(rings[0])
    for i in range(len(rings) - 1):
        A, B = layers[i], layers[i + 1]
        for j in range(M):
            j2 = (j + 1) % M
            try:
                bm.faces.new((A[j], A[j2], B[j2], B[j]))
            except ValueError:
                pass
    if cap_start:
        try:
            bm.faces.new(layers[0][::-1])
        except ValueError:
            pass
    if cap_end:
        try:
            bm.faces.new(layers[-1])
        except ValueError:
            pass
    if crease_idx is not None:
        cl = bm.edges.layers.float.get("crease_edge") or bm.edges.layers.float.new("crease_edge")
        for i in range(len(rings) - 1):
            v1 = layers[i][crease_idx % M]
            v2 = layers[i + 1][crease_idx % M]
            e = bm.edges.get((v1, v2))
            if e is not None:
                e[cl] = crease_weight
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    return ob


def tube_along(points, radii, radial=20, name="tube"):
    """points: list of Vector or 3-tuples, radii: list of float"""
    from mathutils import Vector
    points = [Vector(p) for p in points]
    rings = []
    for i, (p, r) in enumerate(zip(points, radii)):
        if i == 0:
            d = (points[1] - points[0])
        elif i == len(points) - 1:
            d = (points[-1] - points[-2])
        else:
            d = (points[i + 1] - points[i - 1])
        d = d.normalized()
        ref = Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((1, 0, 0))
        e1 = d.cross(ref).normalized()
        e2 = d.cross(e1).normalized()
        ring_pts = []
        for j in range(radial):
            a = 2 * math.pi * j / radial
            q = p + e1 * (r * math.cos(a)) + e2 * (r * math.sin(a))
            ring_pts.append((q.x, q.y, q.z))
        rings.append(ring_pts)
    return loft(rings, True, True, name)


def bone(p1, p2, r_end, r_mid, segs=16, radial=18, name="bone"):
    from mathutils import Vector
    p1, p2 = Vector(p1), Vector(p2)
    pts, radii = [], []
    for i in range(segs + 1):
        t = i / segs
        pts.append(p1.lerp(p2, t))
        radii.append(r_mid + (r_end - r_mid) * (abs(2 * t - 1) ** 1.4))
    return tube_along(pts, radii, radial, name)


def smooth(ob, levels=2):
    m = ob.modifiers.new("subsurf", "SUBSURF")
    m.levels = levels
    m.render_levels = levels
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


# ---------------------------------------------------------------- scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def mat(name, color, rough=0.8, spec=0.35):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1.0)
    b.inputs["Roughness"].default_value = rough
    if "Specular IOR Level" in b.inputs:
        b.inputs["Specular IOR Level"].default_value = spec
    return m


def nodes_of(m):
    return m.node_tree.nodes, m.node_tree.links


def tex_node(m, kind, loc=(-600, 0), **kw):
    n = m.node_tree.nodes.new(kind)
    n.location = loc
    for k, v in kw.items():
        setattr(n, k, v)
    return n


def mapping(m, scale, loc=(-800, 0)):
    tc = m.node_tree.nodes.new("ShaderNodeTexCoord")
    tc.location = (loc[0] - 200, loc[1])
    mp = m.node_tree.nodes.new("ShaderNodeMapping")
    mp.location = loc
    mp.inputs["Scale"].default_value = scale
    m.node_tree.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    return mp


def muscle_material():
    m = bpy.data.materials.new("muscle")
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    mp = mapping(m, (1.2, 7.0, 7.0), (-700, 100))
    noise = tex_node(m, "ShaderNodeTexNoise", (-500, 200))
    noise.inputs["Scale"].default_value = 9.0
    noise.inputs["Detail"].default_value = 8.0
    noise.inputs["Roughness"].default_value = 0.62
    noise.inputs["Distortion"].default_value = 0.6
    m.node_tree.links.new(mp.outputs["Vector"], noise.inputs["Vector"])
    ramp = tex_node(m, "ShaderNodeValToRGB", (-280, 220))
    ramp.color_ramp.elements[0].position = 0.34
    ramp.color_ramp.elements[0].color = (0.135, 0.016, 0.014, 1)
    ramp.color_ramp.elements[1].position = 0.68
    ramp.color_ramp.elements[1].color = (0.330, 0.052, 0.040, 1)
    m.node_tree.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    m.node_tree.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    bump = tex_node(m, "ShaderNodeBump", (-280, -60))
    bump.inputs["Strength"].default_value = 0.35
    bump.inputs["Distance"].default_value = 0.02
    m.node_tree.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    m.node_tree.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    b.inputs["Roughness"].default_value = 0.86
    if "Specular IOR Level" in b.inputs:
        b.inputs["Specular IOR Level"].default_value = 0.22
    return m


def bone_material():
    m = bpy.data.materials.new("bone")
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    mp = mapping(m, (3.0, 3.0, 3.0), (-700, 100))
    noise = tex_node(m, "ShaderNodeTexNoise", (-500, 200))
    noise.inputs["Scale"].default_value = 14.0
    noise.inputs["Detail"].default_value = 6.0
    m.node_tree.links.new(mp.outputs["Vector"], noise.inputs["Vector"])
    ramp = tex_node(m, "ShaderNodeValToRGB", (-280, 220))
    ramp.color_ramp.elements[0].position = 0.30
    ramp.color_ramp.elements[0].color = (0.760, 0.700, 0.560, 1)
    ramp.color_ramp.elements[1].position = 0.75
    ramp.color_ramp.elements[1].color = (0.885, 0.845, 0.720, 1)
    m.node_tree.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    m.node_tree.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    bump = tex_node(m, "ShaderNodeBump", (-280, -60))
    bump.inputs["Strength"].default_value = 0.15
    m.node_tree.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    m.node_tree.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    b.inputs["Roughness"].default_value = 0.64
    return m


def skin_material():
    m = bpy.data.materials.new("skin")
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    mp = mapping(m, (1.0, 1.0, 1.0), (-700, 100))
    vor = tex_node(m, "ShaderNodeTexVoronoi", (-500, 200))
    vor.feature = 'DISTANCE_TO_EDGE'
    vor.inputs["Scale"].default_value = 90.0
    m.node_tree.links.new(mp.outputs["Vector"], vor.inputs["Vector"])
    ramp = tex_node(m, "ShaderNodeValToRGB", (-280, 220))
    ramp.color_ramp.elements[0].position = 0.00
    ramp.color_ramp.elements[0].color = (0.22, 0.10, 0.07, 1)
    ramp.color_ramp.elements[1].position = 0.35
    ramp.color_ramp.elements[1].color = (0.40, 0.20, 0.13, 1)
    m.node_tree.links.new(vor.outputs["Distance"], ramp.inputs["Fac"])
    m.node_tree.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    bump = tex_node(m, "ShaderNodeBump", (-280, -60))
    bump.inputs["Strength"].default_value = 0.45
    m.node_tree.links.new(vor.outputs["Distance"], bump.inputs["Height"])
    m.node_tree.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    b.inputs["Roughness"].default_value = 0.88
    return m


def wood_material():
    m = bpy.data.materials.new("wood")
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    mp = mapping(m, (0.35, 1.0, 1.0), (-700, 100))
    noise = tex_node(m, "ShaderNodeTexNoise", (-500, 200))
    noise.inputs["Scale"].default_value = 22.0
    noise.inputs["Detail"].default_value = 9.0
    noise.inputs["Distortion"].default_value = 1.4
    m.node_tree.links.new(mp.outputs["Vector"], noise.inputs["Vector"])
    ramp = tex_node(m, "ShaderNodeValToRGB", (-280, 220))
    ramp.color_ramp.elements[0].position = 0.30
    ramp.color_ramp.elements[0].color = (0.075, 0.048, 0.030, 1)
    ramp.color_ramp.elements[1].position = 0.72
    ramp.color_ramp.elements[1].color = (0.190, 0.130, 0.082, 1)
    m.node_tree.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    m.node_tree.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    bump = tex_node(m, "ShaderNodeBump", (-280, -60))
    bump.inputs["Strength"].default_value = 0.6
    m.node_tree.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    m.node_tree.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    b.inputs["Roughness"].default_value = 0.93
    return m


M_MUSCLE = muscle_material() if not FLAT else mat("muscle", (0.26, 0.03, 0.028), 0.88, 0.25)
M_DEEP = muscle_material() if not FLAT else mat("muscle_deep", (0.16, 0.02, 0.02), 0.9, 0.2)
if not FLAT:
    M_DEEP.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.22, 0.035, 0.03, 1)
M_BONE = bone_material() if not FLAT else mat("bone", (0.86, 0.80, 0.66), 0.70, 0.35)
M_SKIN = skin_material() if not FLAT else mat("skin", (0.30, 0.14, 0.10), 0.88, 0.2)
M_EYE = mat("eye", (0.015, 0.015, 0.015), 0.18, 0.55)

parts = []

# ---------------- head and body: union of simple masses, voxel remesh, smooth ----------------
from mathutils import Vector


def prim_sphere(loc, scale, segs=24):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1.0, segments=segs, ring_count=segs // 2 + 2, location=loc)
    o = bpy.context.object
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return o


def prim_box(loc, scale, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return o


def prim_cone(loc, r1, r2, depth, rot=(0, 0, 0), verts=24):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    return bpy.context.object


def union_remesh(objs, name, voxel=0.025, smooth_iters=6, smooth_factor=0.6, subsurf=1):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    ob = bpy.context.object
    ob.name = name
    m = ob.modifiers.new("remesh", "REMESH")
    m.mode = 'VOXEL'
    m.voxel_size = voxel
    m.use_smooth_shade = True
    bpy.ops.object.modifier_apply(modifier=m.name)
    sm = ob.modifiers.new("smooth", "SMOOTH")
    sm.factor = smooth_factor
    sm.iterations = smooth_iters
    bpy.ops.object.modifier_apply(modifier=sm.name)
    if subsurf:
        ss = ob.modifiers.new("subsurf", "SUBSURF")
        ss.levels = subsurf
        ss.render_levels = subsurf
    for pl in ob.data.polygons:
        pl.use_smooth = True
    return ob


# --- head masses: tapered shapes that overlap heavily, so the union reads as one skull
head_parts = []


def prim_taper(p0, p1, r0, r1, verts=20):
    """cone from p0 (radius r0) to p1 (radius r1), lying along the p0->p1 axis"""
    a = Vector(p0)
    b = Vector(p1)
    v = b - a
    L = v.length
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r0, radius2=r1, depth=L,
                                    location=(a + b) / 2.0)
    o = bpy.context.object
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = v.to_track_quat('Z', 'Y')
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return o


head_parts.append(prim_sphere((1.36, 0.0, 1.14), (0.28, 0.175, 0.235)))      # skull
head_parts.append(prim_sphere((1.16, 0.0, 1.30), (0.24, 0.150, 0.215)))      # crown behind the eye
head_parts.append(prim_taper((1.34, 0.0, 1.06), (2.02, 0.0, 1.00), 0.175, 0.075))   # snout
head_parts.append(prim_taper((1.30, 0.0, 0.74), (2.00, 0.0, 0.80), 0.150, 0.080))   # lower jaw
head_parts.append(prim_sphere((1.40, 0.0, 0.84), (0.24, 0.185, 0.155)))      # jaw mass / throat
for s_ in (1, -1):
    head_parts.append(prim_sphere((1.47, s_ * 0.185, 0.98), (0.175, 0.135, 0.150)))   # cheek
    head_parts.append(prim_taper((1.44, s_ * 0.185, 1.21), (1.45, s_ * 0.345, 1.22),
                                 0.120, 0.072, verts=24))                             # eye turret
# casque: thin triangular blade leaning back, not a box
_cas = [(0.98, 1.20), (1.50, 1.26), (1.16, 1.58)]
_verts = []
for (_x, _z) in _cas:
    _verts.append((_x, -0.055, _z))
for (_x, _z) in _cas:
    _verts.append((_x, 0.055, _z))
_faces = [(0, 1, 2), (5, 4, 3), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)]
_me = bpy.data.meshes.new("casque")
_me.from_pydata(_verts, [], _faces)
_me.update()
_cas_ob = bpy.data.objects.new("casque", _me)
bpy.context.collection.objects.link(_cas_ob)
head_parts.append(_cas_ob)
head_parts.append(prim_taper((1.00, 0.0, 1.18), (1.40, 0.0, 1.34), 0.235, 0.115))   # casque root wedge
head = union_remesh(head_parts, "head", voxel=0.020, smooth_iters=5, smooth_factor=0.50, subsurf=1)
head.data.materials.append(M_BONE)
parts.append(head)

# --- body masses
body_parts = []
body_parts.append(prim_sphere((0.18, 0.0, 0.92), (0.60, 0.375, 0.40)))     # torso
body_parts.append(prim_sphere((0.34, 0.0, 1.16), (0.46, 0.325, 0.44)))     # back hump
body_parts.append(prim_sphere((0.06, 0.0, 0.56), (0.56, 0.345, 0.36)))     # belly
body_parts.append(prim_sphere((-0.52, 0.0, 0.86), (0.42, 0.335, 0.37)))    # hips
body_parts.append(prim_sphere((0.72, 0.0, 1.02), (0.30, 0.29, 0.32)))      # chest / neck base
body = union_remesh(body_parts, "body", voxel=0.028, smooth_iters=6, smooth_factor=0.55, subsurf=1)
body.data.materials.append(M_MUSCLE)
parts.append(body)

# --- muscle straps: procedural displacement carving grooves along the body
if not FLAT:
    tex = bpy.data.textures.new("strap", type='VORONOI')
    tex.noise_scale = 0.30
    tex.distance_metric = 'DISTANCE'
    empty = bpy.data.objects.new("texmap", None)
    bpy.context.collection.objects.link(empty)
    empty.scale = (1.0, 7.0, 7.0)
    dsp = body.modifiers.new("straps", "DISPLACE")
    dsp.texture = tex
    dsp.texture_coords = 'OBJECT'
    dsp.texture_coords_object = empty
    dsp.strength = -0.055
    dsp.mid_level = 0.42
    sub = body.modifiers.new("subd", "SUBSURF")
    sub.levels = 1
    sub.render_levels = 1
    body.modifiers.move(len(body.modifiers) - 1, 0)

# eyes: turret cone + ball + pupil
for s in (1, -1):
    cone_pts, cone_r = [], []
    for i in range(13):
        t = i / 12
        cone_pts.append((EYE_X + 0.006 * t, s * (0.330 + 0.150 * t), EYE_Z + 0.004 * t))
        cone_r.append(EYE_R * (1 - t) + 0.050 * t)
    cone = tube_along(cone_pts, cone_r, 28, "eyecone")
    cone.data.materials.append(M_BONE)
    smooth(cone, 1)
    parts.append(cone)

    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.052, segments=24, ring_count=16,
                                         location=(EYE_X + 0.006, s * 0.470, EYE_Z + 0.004))
    ball = bpy.context.object
    ball.name = "eyeball"
    ball.data.materials.append(M_EYE)
    for p in ball.data.polygons:
        p.use_smooth = True
    parts.append(ball)

    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.016, segments=16, ring_count=10,
                                         location=(EYE_X + 0.007, s * 0.512, EYE_Z + 0.005))
    pupil = bpy.context.object
    pupil.name = "pupil"
    pupil.data.materials.append(M_EYE)
    for p in pupil.data.polygons:
        p.use_smooth = True
    parts.append(pupil)

# legs: hip -> knee -> ankle, thick at the joints, thin in the middle
LEGS = [(0.68, 1, -1), (0.68, -1, -1), (-0.45, 1, 1), (-0.45, -1, 1)]
for (lx, sgn, knee_dir) in LEGS:
    w = trunk_at(lx)["w"]
    hip = (lx, sgn * w * 0.52, 0.50)
    knee = (lx + knee_dir * 0.10, sgn * (w + 0.11), 0.20)
    ankle = (lx + knee_dir * 0.01, sgn * (w + 0.06), -0.17)
    parts.append(smooth(bone(hip, knee, 0.185, 0.112, 16, 18, "thigh"), 1))
    parts[-1].data.materials.append(M_DEEP)
    parts.append(smooth(bone(knee, ankle, 0.150, 0.092, 16, 18, "shin"), 1))
    parts[-1].data.materials.append(M_DEEP)

    # foot pad + toes (same material as the leg)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.074, segments=20, ring_count=14,
                                         location=ankle)
    pad = bpy.context.object
    pad.name = "pad"
    pad.scale = (1.15, 1.05, 0.95)
    pad.data.materials.append(M_SKIN)
    for p in pad.data.polygons:
        p.use_smooth = True
    parts.append(pad)

    for dz in (-0.045, 0.045, -0.07, 0.0, 0.07):
        ax = ankle[0] - 0.04 if abs(dz) > 0.06 else ankle[0]
        tip = ankle[0] + (0.10 if abs(dz) < 0.06 else 0.04)
        pts = [(ankle[0], ankle[1] + dz, ankle[2] - 0.02),
               (ax + 0.10, ankle[1] + dz * 1.1, -0.10),
               (tip + 0.02, ankle[1] + dz * 1.2, -0.26),
               (tip - 0.02, ankle[1] + dz * 1.2, -0.37)]
        from mathutils import Vector
        pv = [Vector(p) for p in pts]
        toe = tube_along(pv, [0.070, 0.062, 0.052, 0.040], 14, "toe")
        toe.data.materials.append(M_SKIN)
        smooth(toe, 1)
        parts.append(toe)

# tail: root -> arch -> spiral
from mathutils import Vector
C = Vector((-1.02, 0.0, 0.10))
a0, R0, R1, turns, NT = math.pi * 0.62, 0.42, 0.13, 1.45, 60
tail_pts = [Vector((-0.68, 0.0, 0.86)), Vector((-0.90, 0.0, 0.74)), Vector((-1.06, 0.0, 0.60))]
tail_pts.append(Vector((C.x + math.cos(a0) * R0, 0.0, C.y + math.sin(a0) * R0)))
for i in range(1, NT + 1):
    t = i / NT
    a = a0 - t * math.pi * 2 * turns
    r = R0 + (R1 - R0) * t
    tail_pts.append(Vector((C.x + math.cos(a) * r, -0.07 * t, C.y + math.sin(a) * r)))
tail_r = [0.170 * (1 - (i / len(tail_pts)) ** 1.4) + 0.020 for i in range(len(tail_pts))]
tail = tube_along(tail_pts, tail_r, 22, "tail")
tail.data.materials.append(M_MUSCLE)
smooth(tail, 2)
parts.append(tail)

# branch the animal stands on (not part of the silhouette/framing)
M_WOOD = wood_material() if not FLAT else mat("wood", (0.20, 0.13, 0.08), 0.92, 0.20)
bpy.ops.mesh.primitive_cylinder_add(radius=0.20, depth=6.4, vertices=48,
                                    location=(0.55, 0.0, -0.58),
                                    rotation=(0, math.pi / 2, 0))
branch = bpy.context.object
branch.name = "branch"
branch.data.materials.append(M_WOOD)
for pl in branch.data.polygons:
    pl.use_smooth = True
bpy.ops.object.modifier_add(type='BEVEL')
branch.modifiers["Bevel"].width = 0.02
scene_objs = parts + [branch]

# ---- environment: real leaf meshes in depth layers, closed background ----
import random
random.seed(11)


def leaf_mesh(length=1.0, width=0.42, fold=0.10, droop=0.22, segs=9):
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=segs, y_subdivisions=segs, size=1.0)
    ob = bpy.context.object
    for v in ob.data.vertices:
        u = v.co.x + 0.5
        prof = math.sin(math.pi * min(max(u, 0.0), 1.0)) ** 0.75
        v.co.y = v.co.y * 2.0 * prof * width
        v.co.x = (u - 0.5) * length
        v.co.z = fold * abs(v.co.y) - droop * (u ** 2.2) * length
    sol = ob.modifiers.new("sol", "SOLIDIFY")
    sol.thickness = 0.008
    for pl in ob.data.polygons:
        pl.use_smooth = True
    return ob


def leaf_material(name, col, rough=0.55):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (col[0], col[1], col[2], 1)
    b.inputs["Roughness"].default_value = rough
    if "Subsurface Weight" in b.inputs:
        b.inputs["Subsurface Weight"].default_value = 0.12
        b.inputs["Subsurface Radius"].default_value = (0.12, 0.22, 0.08)
    return m


M_LEAF_FAR = leaf_material("leaf_far", (0.34, 0.42, 0.24), 0.7)
M_LEAF_MID = leaf_material("leaf_mid", (0.075, 0.20, 0.055), 0.55)
M_LEAF_NEAR = leaf_material("leaf_near", (0.030, 0.085, 0.028), 0.5)

base_leaf = leaf_mesh()
env_objs = []


def scatter(mat, count, dist, size_rng, ang_rng, z_rng, spread=1.0):
    for i in range(count):
        o = base_leaf.copy()
        o.data = base_leaf.data
        o.name = "leaf"
        bpy.context.collection.objects.link(o)
        th = random.uniform(ang_rng[0], ang_rng[1])
        d = random.uniform(dist[0], dist[1])
        o.location = (0.3 + math.cos(th) * d * spread + random.uniform(-1.2, 1.2),
                      math.sin(th) * d,
                      0.9 + random.uniform(z_rng[0], z_rng[1]))
        o.rotation_euler = (random.uniform(-1.3, 1.3), random.uniform(-1.3, 1.3), random.uniform(0, 6.283))
        sc = random.uniform(size_rng[0], size_rng[1])
        o.scale = (sc, sc, sc)
        o.data.materials.clear()
        o.data.materials.append(mat)
        env_objs.append(o)


# far pale wall (fills the frame, kills the blown-out sky)
scatter(M_LEAF_FAR, 90, (7.0, 13.0), (2.6, 4.6), (math.pi * 0.42, math.pi * 1.58), (-3.0, 6.0), spread=1.6)
# mid saturated layer
scatter(M_LEAF_MID, 70, (3.6, 6.5), (1.3, 2.4), (math.pi * 0.38, math.pi * 1.62), (-2.2, 4.2), spread=1.35)
# near dark frame at the edges (out of focus)
scatter(M_LEAF_NEAR, 26, (2.0, 3.2), (1.5, 2.6), (math.pi * 0.30, math.pi * 1.70), (-2.4, 3.4), spread=1.9)

# ground: closes the black void under the branch
bpy.ops.mesh.primitive_plane_add(size=60, location=(0.0, 0.0, -2.4))
ground = bpy.context.object
ground.name = "ground"
M_GROUND = bpy.data.materials.new("ground")
M_GROUND.use_nodes = True
_gb = M_GROUND.node_tree.nodes["Principled BSDF"]
_gb.inputs["Base Color"].default_value = (0.045, 0.085, 0.035, 1)
_gb.inputs["Roughness"].default_value = 0.95
ground.data.materials.append(M_GROUND)
env_objs.append(ground)

# ---------------------------------------------------------------- lights / world
world = bpy.data.worlds.new("W")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
if FLAT:
    bg.inputs[0].default_value = (1, 1, 1, 1)
    bg.inputs[1].default_value = 1.0
else:
    bg.inputs["Color"].default_value = (0.46, 0.55, 0.42, 1)
    bg.inputs["Strength"].default_value = 1.35



def add_light(kind, loc, energy, size=2.0, color=(1, 1, 1)):
    d = bpy.data.lights.new("L", kind)
    d.energy = energy
    d.color = color
    if kind == "AREA":
        d.size = size
    if kind == "SUN":
        d.angle = math.radians(4)
    o = bpy.data.objects.new("L", d)
    o.location = loc
    bpy.context.collection.objects.link(o)
    return o


def look_at(ob, target):
    from mathutils import Vector
    d = Vector(target) - ob.location
    ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()


key = add_light("SUN", (-3.0, -4.0, 6.0), 5.0, color=(1.0, 0.92, 0.80))
look_at(key, (0.4, 0, 0.8))
fill = add_light("AREA", (3.0, -5.0, 2.0), 90, size=6, color=(0.85, 0.92, 1.0))
look_at(fill, (0.4, 0, 0.8))
rim = add_light("AREA", (-2.0, 5.0, 3.5), 130, size=5, color=(1.0, 0.95, 0.85))
look_at(rim, (0.4, 0, 0.8))

if FLAT:
    flat = bpy.data.materials.new("flat")
    flat.use_nodes = True
    nt = flat.node_tree
    for n in list(nt.nodes):
        if n.type != 'OUTPUT_MATERIAL':
            nt.nodes.remove(n)
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs[0].default_value = (0, 0, 0, 1)
    em.inputs[1].default_value = 1.0
    nt.links.new(em.outputs[0], nt.nodes["Material Output"].inputs[0])
    for ob in scene_objs:
        ob.data.materials.clear()
        ob.data.materials.append(flat)
    for l in (key, fill, rim):
        l.hide_render = True

# ---------------------------------------------------------------- render setup
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 6
scene.render.film_transparent = False
scene.view_settings.view_transform = 'AgX' if 'AgX' in [i.name for i in scene.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Filmic'

cam_data = bpy.data.cameras.new("cam")
cam = bpy.data.objects.new("cam", cam_data)
bpy.context.collection.objects.link(cam)
scene.camera = cam

def world_bbox(objs):
    from mathutils import Vector
    dg = bpy.context.evaluated_depsgraph_get()
    lo = Vector((1e9, 1e9, 1e9)); hi = Vector((-1e9, -1e9, -1e9))
    for ob in objs:
        ev = ob.evaluated_get(dg)
        me = ev.to_mesh()
        for v in me.vertices:
            w = ev.matrix_world @ v.co
            for i in range(3):
                lo[i] = min(lo[i], w[i]); hi[i] = max(hi[i], w[i])
        ev.to_mesh_clear()
    return lo, hi


def frame_camera(cam, direction, res, fill=0.86, lens=45.0, target=None, objs=None, roll=0.0):
    from mathutils import Vector
    lo, hi = world_bbox(objs or parts)
    ctr = (lo + hi) / 2.0 if target is None else Vector(target)
    d = Vector(direction).normalized()
    up = Vector((0, 0, 1))
    right = d.cross(up)
    if right.length < 1e-6:
        right = Vector((1, 0, 0))
    right.normalize()
    upc = right.cross(d).normalized()
    rx, ry = res
    tan_v = 18.0 / lens
    tan_h = 18.0 * (min(rx, ry) / max(rx, ry)) / lens
    maxh = 1e-6; maxv = 1e-6
    for cx in (lo.x, hi.x):
        for cy in (lo.y, hi.y):
            for cz in (lo.z, hi.z):
                q = Vector((cx, cy, cz)) - ctr
                maxh = max(maxh, abs(q.dot(right)))
                maxv = max(maxv, abs(q.dot(upc)))
    dist = max(maxh / (fill * tan_h), maxv / (fill * tan_v))
    cam.location = ctr + d * dist
    look_at(cam, ctr)
    if roll:
        cam.rotation_mode = 'XYZ'
        cam.rotation_euler.rotate_axis('Z', math.radians(roll))
    return ctr, dist


VIEWS_DEF = {
    # name: (ortho?, direction, lens, fill, target, res)
    "ortho": (True, (0, -1, 0), 50, 1.0, (0.5, 0.0, 0.8), (1400, 1000), 0.0),
    "side": (False, (0.0, -1.0, 0.10), 50, 1.00, None, (1080, 1920), 0.0),
    "quarter": (False, (0.62, 0.72, 0.30), 50, 1.02, None, (1080, 1920), -24.0),
    "head": (False, (0.60, 0.74, 0.30), 85, 0.95, None, (1080, 1080), 0.0),
}

os.makedirs(OUT, exist_ok=True)
for v in VIEWS:
    v = v.strip()
    if v not in VIEWS_DEF:
        continue
    is_ortho, direction, lens, fill, tgt, res, roll = VIEWS_DEF[v]
    cam_data.type = 'ORTHO' if is_ortho else 'PERSP'
    if is_ortho:
        cam_data.ortho_scale = 4.2
        cam.location = (0.5, -10.0, 0.8)
        look_at(cam, (0.5, 0.0, 0.8))
    else:
        cam_data.lens = lens
        objs = [head] if v == "head" else None
        ctr, dist = frame_camera(cam, direction, res, fill, lens, tgt, objs, roll)
        if not FLAT:
            cam_data.dof.use_dof = True
            cam_data.dof.focus_distance = dist
            cam_data.dof.aperture_fstop = 2.2
        print("CAM", v, "dist %.2f" % dist, "centre", tuple(round(c, 2) for c in ctr))
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    suffix = "_flat" if FLAT else ""
    scene.render.filepath = os.path.join(OUT, f"{v}{suffix}.png")
    bpy.ops.render.render(write_still=True)
    print("RENDERED", scene.render.filepath)

print("DONE")
