import bpy, bmesh, math, sys
from mathutils import Vector

ARGS = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
def arg(name, default):
    for a in ARGS:
        if a.startswith(name+"="):
            return a.split("=",1)[1]
    return default

RES_X = int(arg("resx", 405)); RES_Y = int(arg("resy", 720))
SAMPLES = int(arg("samples", 16))
STILL = arg("still", "")
BLEND_OUT = arg("blend", "")
FRAME_END = int(arg("frames", 60))
TILT_DEG = float(arg("tilt", 23.0))
ONLY = arg("only", "")          # "still" -> no animation keys needed for bg render

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'

# ---------------- materials ----------------
def new_mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    return m, m.node_tree.nodes, m.node_tree.links

def principled(name, base=(0.8,0.8,0.8,1), rough=0.4, metal=0.0, transm=0.0, ior=1.45):
    m, nodes, links = new_mat(name)
    b = nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = base
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["IOR"].default_value = ior
    if "Transmission Weight" in b.inputs:
        b.inputs["Transmission Weight"].default_value = transm
    return m

glass_mat = principled("Glass", base=(0.99,0.995,1.0,1), rough=0.015, transm=1.0, ior=1.48)
water_mat = principled("Water", base=(0.78,0.90,0.96,1), rough=0.0, transm=1.0, ior=1.333)
_wb = water_mat.node_tree.nodes.get("Principled BSDF")
_wb.inputs["Emission Color"].default_value = (0.42, 0.62, 0.72, 1.0)
_wb.inputs["Emission Strength"].default_value = 0.12

# wood
wood, wn, wl = new_mat("Wood")
wb = wn.get("Principled BSDF")
tcoord = wn.new("ShaderNodeTexCoord")
mapping = wn.new("ShaderNodeMapping"); mapping.inputs["Scale"].default_value = (6.0, 70.0, 6.0)
wl.new(tcoord.outputs["Object"], mapping.inputs["Vector"])
noise = wn.new("ShaderNodeTexNoise")
noise.inputs["Scale"].default_value = 3.0
noise.inputs["Detail"].default_value = 8.0
noise.inputs["Roughness"].default_value = 0.55
wl.new(mapping.outputs["Vector"], noise.inputs["Vector"])
ramp = wn.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].position = 0.30; ramp.color_ramp.elements[0].color = (0.055,0.028,0.014,1)
ramp.color_ramp.elements[1].position = 0.78; ramp.color_ramp.elements[1].color = (0.215,0.108,0.052,1)
wl.new(noise.outputs["Fac"], ramp.inputs["Fac"])
wl.new(ramp.outputs["Color"], wb.inputs["Base Color"])
wb.inputs["Roughness"].default_value = 0.34
bump = wn.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.12
wl.new(noise.outputs["Fac"], bump.inputs["Height"])
wl.new(bump.outputs["Normal"], wb.inputs["Normal"])

wall_mat = principled("Wall", base=(0.030,0.150,0.175,1), rough=0.92)
_wn = wall_mat.node_tree.nodes; _wl = wall_mat.node_tree.links
_wb2 = _wn.get("Principled BSDF")
_tc = _wn.new("ShaderNodeTexCoord"); _sep = _wn.new("ShaderNodeSeparateXYZ")
_wl.new(_tc.outputs["Object"], _sep.inputs["Vector"])
_ramp = _wn.new("ShaderNodeValToRGB")
_ramp.color_ramp.elements[0].position = 0.0; _ramp.color_ramp.elements[0].color = (0.025,0.135,0.160,1)
_ramp.color_ramp.elements[1].position = 1.0; _ramp.color_ramp.elements[1].color = (0.042,0.220,0.250,1)
_map = _wn.new("ShaderNodeMapRange"); _map.inputs["From Min"].default_value = 0.0; _map.inputs["From Max"].default_value = 0.90
_wl.new(_sep.outputs["Z"], _map.inputs["Value"]); _wl.new(_map.outputs["Result"], _ramp.inputs["Fac"])
_wl.new(_ramp.outputs["Color"], _wb2.inputs["Base Color"])
frame_mat = principled("Frame", base=(0.80,0.79,0.76,1), rough=0.5)
paper_mat = principled("Paper", base=(0.90,0.88,0.82,1), rough=0.72)
pen_mat = principled("PenBody", base=(0.020,0.021,0.025,1), rough=0.18, metal=0.0)
metal_mat = principled("Metal", base=(0.80,0.78,0.72,1), rough=0.20, metal=1.0)

def add_obj(name, mesh):
    ob = bpy.data.objects.new(name, mesh); sc.collection.objects.link(ob); return ob

def box(name, cx, cy, cz, sx, sy, sz, mat, bevel=0.0):
    b = bmesh.new(); bmesh.ops.create_cube(b, size=1.0)
    for v in b.verts:
        v.co.x = v.co.x*sx + cx; v.co.y = v.co.y*sy + cy; v.co.z = v.co.z*sz + cz
    m = bpy.data.meshes.new(name); b.to_mesh(m); b.free()
    o = add_obj(name, m); o.data.materials.append(mat)
    if bevel:
        bv = o.modifiers.new("bv", 'BEVEL'); bv.width = bevel; bv.segments = 3
    return o

# ---------------- table ----------------
table = box("Table", 0.0, -0.02, -0.0225, 1.30, 0.90, 0.045, wood, bevel=0.004)
table.modifiers.new("wn", 'WEIGHTED_NORMAL')

# ---------------- room ----------------
BACK_Y = 0.78
WX0, WX1 = -0.02, 0.44
WZ0, WZ1 = 0.02, 0.58
box("Wall_L", (WX0-0.90)/2, BACK_Y, 0.45, 0.90-WX0 if False else (WX0+0.90), 0.03, 0.90, wall_mat)
box("Wall_R", (WX1+0.90)/2, BACK_Y, 0.45, (0.90-WX1), 0.03, 0.90, wall_mat)
box("Wall_B", 0.0, BACK_Y, WZ0/2, 1.80, 0.03, WZ0, wall_mat)
box("Wall_T", 0.0, BACK_Y, (WZ1+0.90)/2, 1.80, 0.03, 0.90-WZ1, wall_mat)
fw = 0.020
box("F_L", WX0+fw/2, BACK_Y, (WZ0+WZ1)/2, fw, 0.045, WZ1-WZ0, frame_mat)
box("F_R", WX1-fw/2, BACK_Y, (WZ0+WZ1)/2, fw, 0.045, WZ1-WZ0, frame_mat)
box("F_B", 0.0, BACK_Y, WZ0+fw/2, WX1-WX0, 0.045, fw, frame_mat)
box("F_T", 0.0, BACK_Y, WZ1-fw/2, WX1-WX0, 0.045, fw, frame_mat)
box("Mull", 0.21, BACK_Y, (WZ0+WZ1)/2, 0.014, 0.045, WZ1-WZ0, frame_mat)

# ---------------- glass ----------------
R_OUT = 0.0375
profile = [
    (0.0000, 0.0000), (R_OUT*0.92, 0.0000), (R_OUT*0.96, 0.0035),
    (R_OUT, 0.0110), (R_OUT*1.005, 0.0600), (R_OUT*1.020, 0.1020),
    (R_OUT*0.985, 0.1065), (R_OUT*0.955, 0.1035), (R_OUT*0.945, 0.0600),
    (R_OUT*0.905, 0.0160), (R_OUT*0.80, 0.0130), (0.0000, 0.0125),
]
bm = bmesh.new()
vs = [bm.verts.new((r, 0.0, z)) for (r, z) in profile]
es = [bm.edges.new((vs[i], vs[i+1])) for i in range(len(vs)-1)]
bmesh.ops.spin(bm, geom=bm.verts[:]+bm.edges[:], cent=(0,0,0), axis=(0,0,1),
               dvec=(0,0,0), angle=math.radians(360.0), steps=112, use_merge=True)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
me = bpy.data.meshes.new("Glass"); bm.to_mesh(me); bm.free()
glass = add_obj("Glass", me); glass.data.materials.append(glass_mat)
for p in glass.data.polygons: p.use_smooth = True
glass.modifiers.new("wn", 'WEIGHTED_NORMAL')

# ---------------- water: wedge cut by a world-level plane ----------------
INNER_R = R_OUT*0.945 - 0.0009
LEVEL = 0.0665
bpy.ops.mesh.primitive_cylinder_add(vertices=112, radius=INNER_R, depth=LEVEL-0.0125,
                                    location=(0,0,(LEVEL+0.0125)/2))
water = bpy.context.object; water.name = "Water"
water.data.materials.append(water_mat)
for p in water.data.polygons: p.use_smooth = True
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0,0,LEVEL+0.40))
cutter = bpy.context.object; cutter.name = "LevelCutter"
cutter.scale = (1.0,1.0,0.80); cutter.hide_render = True; cutter.hide_viewport = True
bo = water.modifiers.new("level", 'BOOLEAN')
bo.operation='DIFFERENCE'; bo.object=cutter; bo.solver='EXACT'

# meniscus: a thin ring where the water meets the glass wall
bpy.ops.mesh.primitive_torus_add(major_radius=INNER_R, minor_radius=0.00055,
                                 major_segments=96, minor_segments=10, location=(0,0,LEVEL))
men = bpy.context.object; men.name = "Meniscus"
men.data.materials.append(water_mat)
for p in men.data.polygons: p.use_smooth = True

# ---------------- tilt rig ----------------
pivot = bpy.data.objects.new("TiltRig", None); sc.collection.objects.link(pivot)
pivot.location = (0.0, -R_OUT*0.94, 0.0)
glass.parent = pivot; glass.location = (0.0, R_OUT*0.94, 0.0)
water.parent = pivot; water.location = (0.0, R_OUT*0.94, 0.0)
men.parent = pivot; men.location = (0.0, R_OUT*0.94, 0.0)

# ---------------- pen (built in local Z, joined, then laid down) ----------------
parts = []
bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.0050, depth=0.126, location=(0,0,0))
body = bpy.context.object; body.data.materials.append(pen_mat); parts.append(body)
bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=0.0050, radius2=0.0011, depth=0.024, location=(0,0,0.075))
tip = bpy.context.object; tip.data.materials.append(metal_mat); parts.append(tip)
bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.0049, depth=0.016, location=(0,0,-0.062))
cap = bpy.context.object; cap.data.materials.append(metal_mat); parts.append(cap)
bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.0015, depth=0.034, location=(0.0042,0,-0.045))
clip = bpy.context.object; clip.data.materials.append(metal_mat); parts.append(clip)
bpy.ops.object.select_all(action='DESELECT')
for o in parts: o.select_set(True)
bpy.context.view_layer.objects.active = body
bpy.ops.object.join()
pen = bpy.context.object; pen.name = "Pen"
pen.rotation_euler = (0, math.radians(90), math.radians(-38))
pen.location = (0.088, -0.105, 0.0050)
for p in pen.data.polygons: p.use_smooth = True
pen.modifiers.new("wn", 'WEIGHTED_NORMAL')

# ---------------- paper ----------------
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0,0,0))
paper = bpy.context.object; paper.name = "Paper"
paper.scale.z = 0.0006
paper.scale = (0.100, 0.142, 0.0006)
paper.rotation_euler = (0,0, math.radians(-11))
paper.location = (-0.105, 0.085, 0.0006)
paper.data.materials.append(paper_mat)

# ---------------- lights ----------------
sd = bpy.data.lights.new("Sun", 'SUN'); sd.energy = 16.0
sd.angle = math.radians(0.6); sd.color = (1.0,0.92,0.80)
sun = bpy.data.objects.new("Sun", sd); sc.collection.objects.link(sun)
sun.rotation_euler = (math.radians(-55), 0, math.radians(-22))

fd = bpy.data.lights.new("Fill", 'AREA'); fd.energy = 18.0
fd.size = 1.2; fd.color = (0.55,0.68,0.95)
fill = bpy.data.objects.new("Fill", fd); sc.collection.objects.link(fill)
fill.location = (-0.60, -0.50, 0.46)
fill.rotation_euler = (math.radians(64), 0, math.radians(-48))

world = bpy.data.worlds.new("World"); sc.world = world
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs["Color"].default_value = (0.62, 0.70, 0.86, 1.0)
bg.inputs["Strength"].default_value = 3.0

# the black board is gone: Main 16:03, nothing flat and dark directly behind the subject.
# a small warm object sits well behind and off to the side instead, out of the focal plane.
warm_mat = principled("WarmProp", base=(0.55,0.30,0.12,1), rough=0.55)
box("Jar", 0.30, 0.42, 0.06, 0.05, 0.05, 0.12, warm_mat, bevel=0.006)

# bounce card left of the glass
card_mat = principled("Card", base=(0.95,0.94,0.92,1), rough=0.85)
card = box("BounceCard", -0.26, -0.10, 0.16, 0.02, 0.40, 0.34, card_mat)

kd = bpy.data.lights.new("Kick", 'AREA'); kd.energy = 6.0
kd.size = 0.05; kd.color = (1.0,0.96,0.90)
kick = bpy.data.objects.new("Kick", kd); sc.collection.objects.link(kick)
kick.location = (0.10, 0.26, 0.30)
kick.rotation_euler = (math.radians(150), 0, math.radians(18))

# ---------------- camera ----------------
cd = bpy.data.cameras.new("Cam"); cd.lens = 65.0
cd.dof.use_dof = True; cd.dof.aperture_fstop = 3.2
cam = bpy.data.objects.new("Cam", cd); sc.collection.objects.link(cam); sc.camera = cam
tgt = bpy.data.objects.new("Target", None); sc.collection.objects.link(tgt)
tgt.location = (0.0, 0.03, 0.055)
tc = cam.constraints.new('TRACK_TO'); tc.target = tgt
tc.track_axis = 'TRACK_NEGATIVE_Z'; tc.up_axis = 'UP_Y'
cd.dof.focus_object = glass
sc.render.resolution_x = RES_X; sc.render.resolution_y = RES_Y
sc.render.resolution_percentage = 100

# ---------------- animation ----------------
sc.frame_start = 1; sc.frame_end = FRAME_END; sc.render.fps = 24
TILT = math.radians(TILT_DEG)
pivot.rotation_euler = (0,0,0); pivot.keyframe_insert("rotation_euler", frame=1)
pivot.rotation_euler = (0,TILT,0); pivot.keyframe_insert("rotation_euler", frame=FRAME_END)
for fc in pivot.animation_data.action.fcurves:
    for kp in fc.keyframe_points: kp.interpolation = 'BEZIER'
cam.location = (0.040, -0.585, 0.205); cam.keyframe_insert("location", frame=1)
cam.location = (0.018, -0.500, 0.186); cam.keyframe_insert("location", frame=FRAME_END)

# ---------------- render settings ----------------
sc.cycles.samples = SAMPLES
sc.cycles.use_adaptive_sampling = True
sc.cycles.adaptive_threshold = 0.02
sc.cycles.use_denoising = True
sc.cycles.denoiser = 'OPENIMAGEDENOISE'
sc.cycles.max_bounces = 8
sc.cycles.diffuse_bounces = 3
sc.cycles.glossy_bounces = 4
sc.cycles.transmission_bounces = 8
sc.cycles.caustics_reflective = False
sc.cycles.caustics_refractive = False
sc.cycles.blur_glossy = 1.0
sc.render.use_persistent_data = True
sc.view_settings.view_transform = 'AgX'
try: sc.view_settings.look = 'AgX - Punchy'
except Exception: pass
sc.view_settings.exposure = 0.45
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_depth = '8'

OUT = arg("out","")
if OUT:
    sc.render.filepath = OUT
if BLEND_OUT:
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
if STILL:
    sc.frame_set(int(arg("frame","30")))
    sc.render.filepath = STILL
    bpy.ops.render.render(write_still=True)
