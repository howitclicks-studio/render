import bpy, bmesh, math, sys
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
VIEW = argv[0] if argv else "side"
OUT = argv[1] if len(argv) > 1 else "/tmp/head_%s.png" % VIEW

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = 64
sc.render.resolution_x = 1080
sc.render.resolution_y = 1080
sc.render.film_transparent = False

# ---- grey studio
w = bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs["Color"].default_value = (0.35, 0.35, 0.36, 1)
w.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.85

ld = bpy.data.lights.new("key", 'AREA'); ld.energy = 420; ld.size = 3.0
lo = bpy.data.objects.new("key", ld); sc.collection.objects.link(lo)
lo.location = (1.6, -2.4, 2.6)
lo.rotation_euler = (math.radians(52), 0, math.radians(30))

ld2 = bpy.data.lights.new("fill", 'AREA'); ld2.energy = 90; ld2.size = 4.0
lo2 = bpy.data.objects.new("fill", ld2); sc.collection.objects.link(lo2)
lo2.location = (-1.5, -2.0, 1.2)
lo2.rotation_euler = (math.radians(80), 0, math.radians(-35))

# ---- materials
def mat(name, col, rough):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (col[0], col[1], col[2], 1)
    b.inputs["Roughness"].default_value = rough
    return m
M_BONE = mat("bone", (0.72, 0.66, 0.50), 0.72)
M_EYE = mat("eye", (0.02, 0.02, 0.02), 0.15)

# ---- head cage: narrow tall loops along x, ridge along the top edge (the casque)
# (x, half width, z top, z bottom, crest extra)
SECT = [
    (-0.13, 0.105, 0.92, 0.62, 0.02),   # neck end, drops away
    (0.00, 0.150, 1.02, 0.58, 0.30),
    (0.16, 0.180, 1.10, 0.53, 0.26),
    (0.34, 0.195, 1.16, 0.50, 0.16),    # eye station
    (0.52, 0.170, 1.14, 0.51, 0.07),
    (0.70, 0.130, 1.11, 0.58, 0.02),
    (0.86, 0.090, 1.08, 0.67, 0.00),
    (0.97, 0.062, 1.06, 0.73, 0.00),
    (1.05, 0.025, 1.02, 0.82, 0.00),
]
N = 16


def loop_pts(x, w, zt, zb, crest):
    zc = (zt + zb) * 0.5
    h = (zt - zb) * 0.5
    pts = []
    for i in range(N):
        a = 2.0 * math.pi * i / N
        c, s_ = math.cos(a), math.sin(a)
        e = 0.62
        px = math.copysign(abs(c) ** e, c) * w
        pz = math.copysign(abs(s_) ** e, s_) * h
        r = max(0.0, (zc + pz - zc) / h) if h else 0.0   # 0 at mid height, 1 at the top
        px *= (1.0 - 0.88 * r)                            # pinch the top into a ridge
        pz += crest * r * r
        pts.append((x, px, zc + pz))
    return pts


verts = []
for (x, wd, zt, zb, cr) in SECT:
    verts.extend(loop_pts(x, wd, zt, zb, cr))
faces = []
for k in range(len(SECT) - 1):
    for i in range(N):
        a = k * N + i
        b = k * N + (i + 1) % N
        c = (k + 1) * N + (i + 1) % N
        d = (k + 1) * N + i
        faces.append((a, b, c, d))
faces.append(tuple(range(N - 1, -1, -1)))
last = (len(SECT) - 1) * N
faces.append(tuple(last + i for i in range(N)))

# ---- lower jaw: extruded wedge under the front half
jverts = [(0.38, 0.185, 0.46), (1.03, 0.070, 0.62), (1.03, 0.070, 0.78), (0.38, 0.185, 0.72)]
jverts += [(x, -y, z) for (x, y, z) in jverts]
off2 = len(verts)
verts.extend(jverts)
faces += [(off2 + 0, off2 + 1, off2 + 2, off2 + 3),
          (off2 + 7, off2 + 6, off2 + 5, off2 + 4),
          (off2 + 0, off2 + 4, off2 + 5, off2 + 1),
          (off2 + 1, off2 + 5, off2 + 6, off2 + 2),
          (off2 + 2, off2 + 6, off2 + 7, off2 + 3),
          (off2 + 3, off2 + 7, off2 + 4, off2 + 0)]

me = bpy.data.meshes.new("head")
me.from_pydata(verts, [], faces)
me.update()
ob = bpy.data.objects.new("head", me)
sc.collection.objects.link(ob)
ob.data.materials.append(M_BONE)

# creases on the casque silhouette edges
bm = bmesh.new(); bm.from_mesh(me)
cl = bm.edges.layers.float.new("crease_edge")
for e in bm.edges:
    v0, v1 = e.verts[0].co, e.verts[1].co
    if abs(v0.y) < 0.02 and abs(v1.y) < 0.02 and v0.z > 1.0 and v1.z > 1.0:
        e[cl] = 0.9
bm.to_mesh(me); bm.free()

ss = ob.modifiers.new("ss", "SUBSURF"); ss.levels = 2; ss.render_levels = 2
for p in me.polygons:
    p.use_smooth = True

# ---- eye: turret + ball
def sphere(loc, scale, m):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1.0, segments=32, ring_count=16, location=loc)
    o = bpy.context.object; o.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(m)
    for p in o.data.polygons:
        p.use_smooth = True
    return o

for s_ in (1, -1):
    bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=0.115, radius2=0.095, depth=0.11,
                                    location=(0.34, s_ * 0.185, 0.90),
                                    rotation=(math.radians(90 * s_), 0, 0))
    t = bpy.context.object
    t.data.materials.append(M_BONE)
    for p in t.data.polygons:
        p.use_smooth = True
    sphere((0.34, s_ * 0.215, 0.90), (0.062, 0.062, 0.062), M_EYE)

# ---- camera
cam_d = bpy.data.cameras.new("C"); cam_d.lens = 85
cam = bpy.data.objects.new("C", cam_d); sc.collection.objects.link(cam); sc.camera = cam
target = Vector((0.45, 0.0, 0.85))
if VIEW == "side":
    cam.location = (0.45, -3.2, 0.95)
elif VIEW == "quarter":
    cam.location = (1.85, -2.6, 1.45)
elif VIEW == "top":
    cam.location = (0.45, -0.35, 3.2)
else:
    cam.location = (3.4, -0.6, 0.95)
d = target - cam.location
cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()

sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print("WROTE", OUT)
