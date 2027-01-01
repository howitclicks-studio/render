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
sc.render.image_settings.color_mode = "RGBA"
sc.render.film_transparent = (len(argv) > 2 and argv[2] == 'alpha')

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
    (-0.33, 0.100, 1.38, 1.16, 0.00),   # rear tip of the casque blade
    (-0.22, 0.130, 1.34, 0.92, 0.15),
    (-0.12, 0.180, 1.26, 0.74, 0.35),
    (-0.05, 0.240, 1.20, 0.64, 0.50),
    (0.00, 0.300, 1.14, 0.58, 0.60),    # casque peak
    (0.20, 0.360, 1.20, 0.53, 0.52),
    (0.30, 0.400, 1.22, 0.52, 0.28),    # casque rising just behind the eye
    (0.40, 0.420, 1.16, 0.47, 0.12),    # eye station
    (0.58, 0.360, 1.14, 0.45, 0.02),
    (0.74, 0.260, 1.10, 0.45, 0.00),
    (0.88, 0.160, 1.03, 0.64, 0.00),
    (0.93, 0.120, 1.01, 0.71, 0.00),
    (0.97, 0.090, 0.99, 0.78, 0.00),
    (1.00, 0.045, 0.930, 0.880, 0.00),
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
        # width follows the height: wide cheeks and jaw, narrow ridge (so the casque stays a blade)
        u = (pz / h + 1.0) * 0.5 if h else 0.5
        px *= 1.0 - 0.45 * min(1.0, max(0.0, (u - 0.55) / 0.45))
        r = max(0.0, (pz / h - 0.78) / 0.22) if h else 0.0
        px = px * (1.0 - r) + 0.020 * r          # the crest is a thin blade at every station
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
jverts = [(0.10, 0.200, 0.56), (0.30, 0.220, 0.50), (0.62, 0.160, 0.50), (0.88, 0.060, 0.72), (0.88, 0.060, 0.80), (0.62, 0.160, 0.60), (0.30, 0.220, 0.62), (0.10, 0.200, 0.62)]
jverts += [(x, -y, z) for (x, y, z) in jverts]
off2 = len(verts)
verts.extend(jverts)
faces += [(off2 + 0, off2 + 1, off2 + 2, off2 + 3),          # bottom, +y side
          (off2 + 11, off2 + 10, off2 + 9, off2 + 8),        # bottom, -y side
          (off2 + 4, off2 + 5, off2 + 6, off2 + 7),          # top, +y side
          (off2 + 15, off2 + 14, off2 + 13, off2 + 12),      # top, -y side
          (off2 + 0, off2 + 7, off2 + 6, off2 + 1),
          (off2 + 1, off2 + 6, off2 + 5, off2 + 2),
          (off2 + 2, off2 + 5, off2 + 4, off2 + 3),
          (off2 + 8, off2 + 15, off2 + 14, off2 + 9),
          (off2 + 9, off2 + 14, off2 + 13, off2 + 10),
          (off2 + 10, off2 + 13, off2 + 12, off2 + 11),
          (off2 + 3, off2 + 4, off2 + 12, off2 + 11),         # front cap
          (off2 + 0, off2 + 7, off2 + 15, off2 + 8)]          # rear cap

me = bpy.data.meshes.new("head")
me.from_pydata(verts, [], faces)
me.update()
ob = bpy.data.objects.new("head", me)
sc.collection.objects.link(ob)
ob.data.materials.append(M_BONE)

# creases on the casque silhouette edges
# mouth groove: the side vertices near mouth height get pushed in, which subsurf turns into a slit
for v in me.vertices:
    if 0.28 < v.co.x < 0.80 and abs(v.co.y) > 0.14 and 0.50 < v.co.z < 0.64:
        v.co.y *= 0.985
        v.co.z += 0.002

bm = bmesh.new(); bm.from_mesh(me)
cl = bm.edges.layers.float.new("crease_edge")
for e in bm.edges:
    v0, v1 = e.verts[0].co, e.verts[1].co
    if abs(v0.y) < 0.035 and abs(v1.y) < 0.035 and v0.z > 1.0 and v1.z > 1.0:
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
    bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=0.190, radius2=0.130, depth=0.20,
                                    location=(0.42, s_ * 0.200, 0.97),
                                    rotation=(math.radians(90 * s_), 0, math.radians(-38 * s_)))
    t = bpy.context.object
    t.data.materials.append(M_BONE)
    for p in t.data.polygons:
        p.use_smooth = True
    sphere((0.48, s_ * 0.290, 0.97), (0.110, 0.110, 0.110), M_EYE)

# ---- mouth line: carved as a groove in the cage (see the vertex pass above), not as added geometry

# ---- camera
cam_d = bpy.data.cameras.new("C"); cam_d.lens = 85
cam = bpy.data.objects.new("C", cam_d); sc.collection.objects.link(cam); sc.camera = cam
target = Vector((0.35, 0.0, 0.95))
if VIEW == "side":
    cam.location = (0.35, -4.2, 0.95)
elif VIEW == "quarter":
    cam.location = (1.75, -3.6, 1.45)
elif VIEW == "top":
    cam.location = (0.35, 0.0, 5.4)
else:
    cam.location = (4.6, 0.0, 0.95)
d = target - cam.location
cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
if VIEW == "top":
    # straight down, head's snout pointing up in frame
    cam.rotation_euler = (0.0, 0.0, math.radians(90))

sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print("WROTE", OUT)
