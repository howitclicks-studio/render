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
    (-0.14, 0.070, 0.90, 0.64, 0.00),   # back of the skull: pinched
    (0.00, 0.105, 1.02, 0.58, 0.16),
    (0.14, 0.140, 1.10, 0.53, 0.40),    # casque peak
    (0.30, 0.155, 1.16, 0.50, 0.13),    # saddle behind the eye
    (0.40, 0.158, 1.15, 0.50, 0.09),    # eye station: widest through the turrets
    (0.58, 0.145, 1.13, 0.52, 0.04),
    (0.74, 0.112, 1.10, 0.58, 0.01),
    (0.88, 0.072, 1.07, 0.66, 0.00),
    (0.99, 0.030, 1.03, 0.78, 0.00),
]
N = 16


def loop_pts(x, w, zt, zb, crest):
    zc = (zt + zb) * 0.5
    h = (zt - zb) * 0.5
    pts = []
    for i in range(N):
        a = 2.0 * math.pi * i / N
        c, s_ = math.cos(a), math.sin(a)
        e = 0.40                       # boxy section: near-vertical sides, rounded bottom
        px = math.copysign(abs(c) ** e, c) * w
        pz = math.copysign(abs(s_) ** e, s_) * h
        # pinch only the top third into a ridge, and keep it gentle
        r = max(0.0, (pz / h - 0.50) / 0.50) if h else 0.0
        px = px * (1.0 - r) + 0.016 * r          # the crest is a thin blade at every station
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
jverts = [(0.26, 0.150, 0.36), (0.99, 0.072, 0.55), (0.99, 0.072, 0.80), (0.26, 0.150, 0.72)]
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
    bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=0.125, radius2=0.080, depth=0.19,
                                    location=(0.44, s_ * 0.110, 0.97),
                                    rotation=(math.radians(90 * s_), 0, 0))
    t = bpy.context.object
    t.data.materials.append(M_BONE)
    for p in t.data.polygons:
        p.use_smooth = True
    sphere((0.44, s_ * 0.240, 0.97), (0.070, 0.070, 0.070), M_EYE)

# ---- mouth line: a thin dark band along the jaw seam
M_MOUTH = mat("mouth", (0.055, 0.045, 0.035), 0.6)
mouth_pts = [(0.30, 0.74), (0.52, 0.70), (0.72, 0.66), (0.88, 0.63), (1.00, 0.62)]
for s_ in (1, -1):
    for i in range(len(mouth_pts) - 1):
        (x0, z0), (x1, z1) = mouth_pts[i], mouth_pts[i + 1]
        mx, mz = (x0 + x1) / 2, (z0 + z1) / 2
        L = math.hypot(x1 - x0, z1 - z0)
        ang = math.atan2(z1 - z0, x1 - x0)
        # width of the head at this x, interpolated from the cage sections
        w_here = SECT[-1][1]
        for k in range(len(SECT) - 1):
            if SECT[k][0] <= mx <= SECT[k + 1][0]:
                t = (mx - SECT[k][0]) / max(SECT[k + 1][0] - SECT[k][0], 1e-6)
                w_here = SECT[k][1] * (1 - t) + SECT[k + 1][1] * t
                break
        yy = w_here * 0.93
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(mx, s_ * yy, mz),
                                        rotation=(0, -ang, 0))
        b = bpy.context.object
        b.scale = (L * 1.05, 0.030, 0.016)
        bpy.ops.object.transform_apply(scale=True)
        b.data.materials.append(M_MOUTH)
        for pl in b.data.polygons:
            pl.use_smooth = True

# ---- throat: a curved mass under the jaw
th = sphere((0.50, 0.0, 0.52), (0.22, 0.095, 0.085), M_BONE)
th.name = "throat"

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
