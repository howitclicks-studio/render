import bpy, bmesh, math, sys, random
from mathutils import Vector
def arg(n,d=None):
    for a in sys.argv:
        if a.startswith(n+"="): return a.split("=",1)[1]
    return d
# ---- shot4 photoreal look: the tuned values, so a bare `-a` render matches the approved frame ----
SHOT4={"pitch":16,"bowl":0,"seaz":-11.0,"flankE":0,"fillS":20,"snowfar_e":0.022,"snownear":0,
 "fstop":5.6,"focusk":0.88,"cx":-8.5,"cy":-11.5,"cz":2.2,"tx":0,"ty":-1.8,"tz":0.4,"lens":34,
 "beamoff":1.4,"portE":4.0,"fillspec":0.6,"fillSy":2.5,"keyE":0,"rimE":0,"sea":0,"portspill":2,
 "beamgeo":0,"beamdeg":52,"snowspread":0.55,"drift":1,
 "beam":20000,"fillE":520,"worldstr":0.75,"lampE":8,"exposure":2.0,
 "dens":0.0012,"snow":700,"snowfar":14,"snowclump":80,"wscale":2.2,"bloomk":0.10,"bloom_lo":0.58,"bloom_hi":0.78,
 "wear_rustk":0.95,"wear_chipk":0.5,"wear_rustk2":1.0,"wear_chipk2":0.55,"chip_ns":14,
 "denoise":1,"camk":0.90}
def fl(n,d):
    if n in SHOT4: d=SHOT4[n]
    return float(arg(n,str(d)))

bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.render.engine='CYCLES'; sc.cycles.device='CPU'
sc.render.resolution_x=int(arg("resx",arg("rx","720"))); sc.render.resolution_y=int(arg("resy",arg("ry","1280")))
sc.render.resolution_percentage=100
sc.cycles.samples=int(fl("samples",32)); sc.cycles.use_denoising=bool(int(fl("denoise",1)))
sc.cycles.max_bounces=int(fl("bounces",6)); sc.cycles.volume_bounces=int(fl("vb",1))
sc.cycles.caustics_reflective=False; sc.cycles.caustics_refractive=False

def mat(name,base,rough=0.6,metal=0.0,emit=None,estr=0.0):
    m=bpy.data.materials.new(name); m.use_nodes=True
    b=m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value=(*base,1)
    b.inputs["Roughness"].default_value=rough
    b.inputs["Metallic"].default_value=metal
    if emit:
        b.inputs["Emission Color"].default_value=(*emit,1)
        b.inputs["Emission Strength"].default_value=estr
    return m

def bumpify(m,scale=None,strength=None,detail=6.0):
    scale=fl("bumpsc",14.0) if scale is None else scale
    strength=fl("bump1",0.12) if strength is None else strength
    nt=m.node_tree; b=nt.nodes.get("Principled BSDF")
    tex=nt.nodes.new("ShaderNodeTexNoise"); tex.inputs["Scale"].default_value=scale
    tex.inputs["Detail"].default_value=detail; tex.inputs["Roughness"].default_value=0.6
    bp=nt.nodes.new("ShaderNodeBump"); bp.inputs["Strength"].default_value=strength
    nt.links.new(tex.outputs["Fac"],bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"],b.inputs["Normal"])
    return m

def vary(m,scale=1.2,lo=0.75,hi=1.25):
    # patchy tone variation in the base colour, keeps the paint from reading flat
    nt=m.node_tree; b=nt.nodes.get("Principled BSDF")
    base=tuple(b.inputs["Base Color"].default_value)
    tex=nt.nodes.new("ShaderNodeTexNoise"); tex.inputs["Scale"].default_value=scale
    tex.inputs["Detail"].default_value=8.0
    rmp=nt.nodes.new("ShaderNodeValToRGB")
    rmp.color_ramp.elements[0].position=0.35
    rmp.color_ramp.elements[1].position=0.72
    rmp.color_ramp.elements[0].color=(base[0]*lo,base[1]*lo,base[2]*lo,1)
    rmp.color_ramp.elements[1].color=(base[0]*hi,base[1]*hi,base[2]*hi,1)
    nt.links.new(tex.outputs["Fac"],rmp.inputs["Fac"])
    nt.links.new(rmp.outputs["Color"],b.inputs["Base Color"])
    return m

def paint_finish(m,r0=0.30,r1=0.62,coat=0.45,coatr=0.12,ior=1.45,scale=3.0):
    """Painted steel is a dielectric with a coat, never a half-metal.
    Roughness is not uniform: worn patches read drier than the intact paint."""
    nt=m.node_tree; b=nt.nodes.get("Principled BSDF")
    b.inputs["Metallic"].default_value=0.0
    b.inputs["IOR"].default_value=ior
    try:
        b.inputs["Coat Weight"].default_value=coat
        b.inputs["Coat Roughness"].default_value=coatr
    except Exception: pass
    tex=nt.nodes.new("ShaderNodeTexNoise"); tex.inputs["Scale"].default_value=scale
    tex.inputs["Detail"].default_value=8.0; tex.inputs["Roughness"].default_value=0.65
    rmp=nt.nodes.new("ShaderNodeValToRGB")
    rmp.color_ramp.elements[0].position=0.30; rmp.color_ramp.elements[0].color=(r0,r0,r0,1)
    rmp.color_ramp.elements[1].position=0.78; rmp.color_ramp.elements[1].color=(r1,r1,r1,1)
    nt.links.new(tex.outputs["Fac"],rmp.inputs["Fac"])
    nt.links.new(rmp.outputs["Color"],b.inputs["Roughness"])
    return m


def wear(m,rustc=(0.20,0.082,0.028),metc=(0.26,0.27,0.28),rustk=0.85,chipk=0.75,streaksc=1.0):
    """Wear pass: rust streaks running down from fittings, chipped paint on edges,
    a chalky bloom on the flat panels. Reads as age, not as a texture layer."""
    nt=m.node_tree; b=nt.nodes.get("Principled BSDF")
    src_col=b.inputs["Base Color"].links[0].from_socket if b.inputs["Base Color"].links else None
    src_rgh=b.inputs["Roughness"].links[0].from_socket if b.inputs["Roughness"].links else None
    tc=nt.nodes.new("ShaderNodeTexCoord")
    # streaks: object coords stretched along Z so noise runs vertically
    mp=nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value=(fl("wear_sx",7.0)*streaksc,fl("wear_sy",7.0)*streaksc,fl("wear_sz",0.55))
    _gw=nt.nodes.new("ShaderNodeNewGeometry")
    nt.links.new(_gw.outputs["Position"],mp.inputs["Vector"])
    nz=nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value=fl("wear_ns",3.2)
    nz.inputs["Detail"].default_value=9.0; nz.inputs["Roughness"].default_value=0.72
    nt.links.new(mp.outputs[0],nz.inputs["Vector"])
    rr=nt.nodes.new("ShaderNodeValToRGB")
    rr.color_ramp.elements[0].position=fl("wear_lo",0.55); rr.color_ramp.elements[0].color=(0,0,0,1)
    rr.color_ramp.elements[1].position=fl("wear_hi",0.64); rr.color_ramp.elements[1].color=(1,1,1,1)
    nt.links.new(nz.outputs["Fac"],rr.inputs["Fac"])
    # break the streaks up with a second, coarser noise so they are not uniform
    nz2=nt.nodes.new("ShaderNodeTexNoise"); nz2.inputs["Scale"].default_value=fl("wear_ns2",9.0)
    nz2.inputs["Detail"].default_value=5.0
    nt.links.new(_gw.outputs["Position"],nz2.inputs["Vector"])
    r2=nt.nodes.new("ShaderNodeValToRGB")
    r2.color_ramp.elements[0].position=0.30; r2.color_ramp.elements[0].color=(0.35,0.35,0.35,1)
    r2.color_ramp.elements[1].position=0.70; r2.color_ramp.elements[1].color=(1,1,1,1)
    nt.links.new(nz2.outputs["Fac"],r2.inputs["Fac"])
    mul=nt.nodes.new("ShaderNodeMath"); mul.operation='MULTIPLY'
    nt.links.new(rr.outputs["Color"],mul.inputs[0]); nt.links.new(r2.outputs["Color"],mul.inputs[1])
    # streaks start at the casing lip and run down, thinning as they go
    _sp=nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(_gw.outputs["Position"],_sp.inputs[0])
    _lipz=fl("wear_lipz",1.05); _drop=fl("wear_drop",2.3)
    _ln=nt.nodes.new("ShaderNodeTexNoise"); _ln.inputs["Scale"].default_value=fl("wear_len_ns",1.7)
    _ln.inputs["Detail"].default_value=3.0
    nt.links.new(_gw.outputs["Position"],_ln.inputs["Vector"])
    _lr=nt.nodes.new("ShaderNodeMapRange")
    _lr.inputs["From Min"].default_value=0.0; _lr.inputs["From Max"].default_value=1.0
    _lr.inputs["To Min"].default_value=fl("wear_len_lo",0.18); _lr.inputs["To Max"].default_value=fl("wear_len_hi",1.0)
    nt.links.new(_ln.outputs["Fac"],_lr.inputs["Value"])
    _d2=nt.nodes.new("ShaderNodeMath"); _d2.operation='MULTIPLY'; _d2.inputs[1].default_value=_drop
    nt.links.new(_lr.outputs[0],_d2.inputs[0])
    _num=nt.nodes.new("ShaderNodeMath"); _num.operation='SUBTRACT'; _num.inputs[0].default_value=_lipz
    nt.links.new(_sp.outputs["Z"],_num.inputs[1])
    _t=nt.nodes.new("ShaderNodeMath"); _t.operation='DIVIDE'
    nt.links.new(_num.outputs[0],_t.inputs[0]); nt.links.new(_d2.outputs[0],_t.inputs[1])
    _c=nt.nodes.new("ShaderNodeClamp"); _c.inputs["Min"].default_value=0.0; _c.inputs["Max"].default_value=1.0
    nt.links.new(_t.outputs[0],_c.inputs[0])
    _inv=nt.nodes.new("ShaderNodeMath"); _inv.operation='SUBTRACT'; _inv.inputs[0].default_value=1.0
    nt.links.new(_c.outputs[0],_inv.inputs[1])
    _hp=nt.nodes.new("ShaderNodeMath"); _hp.operation='POWER'; _hp.inputs[1].default_value=fl("wear_hp",1.6)
    nt.links.new(_inv.outputs[0],_hp.inputs[0])
    _m2=nt.nodes.new("ShaderNodeMath"); _m2.operation='MULTIPLY'
    nt.links.new(mul.outputs[0],_m2.inputs[0]); nt.links.new(_hp.outputs[0],_m2.inputs[1])
    # the bow takes the water first, so it wears hardest
    _bm=nt.nodes.new("ShaderNodeMapRange")
    _bm.inputs["From Min"].default_value=fl("wear_bowy",-3.1); _bm.inputs["From Max"].default_value=fl("wear_bowy2",-0.6)
    _bm.inputs["To Min"].default_value=fl("wear_bowk",2.2); _bm.inputs["To Max"].default_value=1.0
    nt.links.new(_sp.outputs["Y"],_bm.inputs["Value"])
    _m3=nt.nodes.new("ShaderNodeMath"); _m3.operation='MULTIPLY'
    nt.links.new(_m2.outputs[0],_m3.inputs[0]); nt.links.new(_bm.outputs[0],_m3.inputs[1])
    rmul=nt.nodes.new("ShaderNodeMath"); rmul.operation='MULTIPLY'; rmul.inputs[1].default_value=rustk
    nt.links.new(_m3.outputs[0],rmul.inputs[0])
    # chipping: pointiness on the edges, plus a fine noise so the chips have shape
    geo=nt.nodes.new("ShaderNodeNewGeometry")
    pr=nt.nodes.new("ShaderNodeValToRGB")
    pr.color_ramp.elements[0].position=fl("chip_lo",0.58); pr.color_ramp.elements[0].color=(0,0,0,1)
    pr.color_ramp.elements[1].position=fl("chip_hi",0.65); pr.color_ramp.elements[1].color=(1,1,1,1)
    nt.links.new(geo.outputs["Pointiness"],pr.inputs["Fac"])
    nz3=nt.nodes.new("ShaderNodeTexNoise"); nz3.inputs["Scale"].default_value=fl("chip_ns",40.0)
    nz3.inputs["Detail"].default_value=6.0
    nt.links.new(tc.outputs["Object"],nz3.inputs["Vector"])
    r3=nt.nodes.new("ShaderNodeValToRGB")
    r3.color_ramp.elements[0].position=0.35; r3.color_ramp.elements[0].color=(0,0,0,1)
    r3.color_ramp.elements[1].position=0.62; r3.color_ramp.elements[1].color=(1,1,1,1)
    nt.links.new(nz3.outputs["Fac"],r3.inputs["Fac"])
    cmul=nt.nodes.new("ShaderNodeMath"); cmul.operation='MULTIPLY'
    nt.links.new(pr.outputs["Color"],cmul.inputs[0]); nt.links.new(r3.outputs["Color"],cmul.inputs[1])
    cmul2=nt.nodes.new("ShaderNodeMath"); cmul2.operation='MULTIPLY'; cmul2.inputs[1].default_value=chipk
    nt.links.new(cmul.outputs[0],cmul2.inputs[0])
    # colour stack: paint -> rust -> bare metal
    if src_col is None: src_col=nt.nodes.new("ShaderNodeRGB").outputs[0]
    m1=nt.nodes.new("ShaderNodeMixRGB"); m1.blend_type='MIX'
    nt.links.new(rmul.outputs[0],m1.inputs[0])
    nt.links.new(src_col,m1.inputs[1])
    m1.inputs[2].default_value=(rustc[0],rustc[1],rustc[2],1)
    m2=nt.nodes.new("ShaderNodeMixRGB"); m2.blend_type='MIX'
    nt.links.new(cmul2.outputs[0],m2.inputs[0])
    nt.links.new(m1.outputs[0],m2.inputs[1])
    m2.inputs[2].default_value=(metc[0],metc[1],metc[2],1)
    # chalky bloom: pale mineral film, heaviest toward the bow
    _cn=nt.nodes.new("ShaderNodeTexNoise"); _cn.inputs["Scale"].default_value=fl("bloom_ns",5.5)
    _cn.inputs["Detail"].default_value=8.0
    nt.links.new(_gw.outputs["Position"],_cn.inputs["Vector"])
    _cr=nt.nodes.new("ShaderNodeValToRGB")
    _cr.color_ramp.elements[0].position=fl("bloom_lo",0.50); _cr.color_ramp.elements[0].color=(0,0,0,1)
    _cr.color_ramp.elements[1].position=fl("bloom_hi",0.72); _cr.color_ramp.elements[1].color=(1,1,1,1)
    nt.links.new(_cn.outputs["Fac"],_cr.inputs["Fac"])
    # chalk only where water sits: seams, corners and the leading edge of the bow
    _cm=nt.nodes.new("ShaderNodeMath"); _cm.operation='MULTIPLY'
    nt.links.new(_cr.outputs["Color"],_cm.inputs[0]); nt.links.new(_bm.outputs[0],_cm.inputs[1])
    _ce=nt.nodes.new("ShaderNodeMath"); _ce.operation='MULTIPLY'
    nt.links.new(_cm.outputs[0],_ce.inputs[0]); nt.links.new(pr.outputs["Color"],_ce.inputs[1])
    _ck=nt.nodes.new("ShaderNodeMath"); _ck.operation='MULTIPLY'; _ck.inputs[1].default_value=fl("bloomk",0.10)
    nt.links.new(_ce.outputs[0],_ck.inputs[0])
    m3=nt.nodes.new("ShaderNodeMixRGB"); m3.blend_type='MIX'
    nt.links.new(_ck.outputs[0],m3.inputs[0])
    nt.links.new(m2.outputs[0],m3.inputs[1])
    m3.inputs[2].default_value=(fl("bloomc",0.115),fl("bloomc",0.12),fl("bloomc",0.125),1)
    nt.links.new(m3.outputs[0],b.inputs["Base Color"])
    # chipped metal is rougher and less coated than intact paint
    if src_rgh is None: src_rgh=nt.nodes.new("ShaderNodeValue").outputs[0]
    m3=nt.nodes.new("ShaderNodeMixRGB"); m3.blend_type='MIX'
    nt.links.new(cmul2.outputs[0],m3.inputs[0])
    nt.links.new(src_rgh,m3.inputs[1]); m3.inputs[2].default_value=(0.78,0.78,0.78,1)
    nt.links.new(m3.outputs[0],b.inputs["Roughness"])
    return m

PAINT=paint_finish(vary(bumpify(mat("HullPaint",(0.048,0.058,0.064),0.52,0.0),scale=fl("paintsc",55.0),strength=fl("paintst",0.06)),scale=fl("varysc",7.0),lo=0.86,hi=1.12),r0=fl("paint_r0",0.30),r1=fl("paint_r1",0.62),coat=fl("paint_coat",0.45),coatr=fl("paint_coatr",0.12),scale=fl("paint_rsc",3.0))
PAINT2=paint_finish(vary(bumpify(mat("HullPaint2",(0.036,0.044,0.050),0.58,0.0),scale=fl("paintsc2",70.0),strength=fl("paintst2",0.05)),scale=fl("varysc2",9.0),lo=0.88,hi=1.08),r0=fl("paint2_r0",0.36),r1=fl("paint2_r1",0.68),coat=fl("paint2_coat",0.30),coatr=fl("paint2_coatr",0.16),scale=fl("paint2_rsc",3.6))
PAINT=wear(PAINT,rustk=fl("wear_rustk",0.55),chipk=fl("wear_chipk",0.55))
PAINT2=wear(PAINT2,rustk=fl("wear_rustk2",0.70),chipk=fl("wear_chipk2",0.60))
STEEL=bumpify(mat("Steel",(fl("steelc",0.42),fl("steelc",0.42)*1.03,fl("steelc",0.42)*1.06),fl("steelr",0.42),1.0),scale=26.0,strength=fl("steelb",0.10))
DARKSTEEL=mat("DarkSteel",(fl("ds_c",0.30),fl("ds_c",0.30)*1.06,fl("ds_c",0.30)*1.12),fl("ds_r",0.50),1.0)
RUBBER=mat("Rubber",(0.016,0.017,0.019),0.80,0.0)
LENS=mat("LampLens",(0.90,0.94,1.0),0.10,0.0,emit=(0.80,0.90,1.0),estr=fl("lampE",18))
GLASSDOME=mat("DomeGlass",(0.35,0.55,0.62),0.05,0.0)
GLASSDOME.node_tree.nodes["Principled BSDF"].inputs["Transmission Weight"].default_value=1.0

BOAT=[]
TRACK=[True]
def cyl(name,r,depth,loc,rot=(0,0,0),m=None,verts=48):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts,radius=r,depth=depth,location=loc,rotation=rot)
    o=bpy.context.object; o.name=name
    if m: o.data.materials.append(m)
    if TRACK[0]: BOAT.append(o)
    return o
def box(name,loc,size,rot=(0,0,0),m=None,bev=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1.0,location=loc,rotation=rot)
    o=bpy.context.object; o.name=name; o.scale=size
    if m: o.data.materials.append(m)
    if TRACK[0]: BOAT.append(o)
    if bev:
        md=o.modifiers.new("b",'BEVEL'); md.width=bev; md.segments=3
    return o
def sph(name,r,loc,scale=(1,1,1),m=None,seg=48,ring=24):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=ring,radius=r,location=loc)
    o=bpy.context.object; o.name=name; o.scale=scale
    if m: o.data.materials.append(m)
    if TRACK[0]: BOAT.append(o)
    return o
def tor(name,R,r,loc,rot=(math.radians(90),0,0),m=None,seg=72,mseg=10):
    bpy.ops.mesh.primitive_torus_add(major_radius=R,minor_radius=r,major_segments=seg,minor_segments=mseg,location=loc,rotation=rot)
    o=bpy.context.object; o.name=name
    if m: o.data.materials.append(m)
    if TRACK[0]: BOAT.append(o)
    return o

# ---------------- the boat ----------------
R=fl("R",1.15)          # same pressure-hull radius as the cabin interior
L=fl("L",7.0)
Y0=fl("y0",-3.10)       # nose
Y1=Y0+L                 # 1.90, start of the stern taper
hull=cyl("Hull",R,L,(0,Y0+L*0.5,0),(math.radians(90),0,0),PAINT,96)
_hb=bmesh.new(); _hb.from_mesh(hull.data)
_caps=[f for f in _hb.faces if abs(f.normal.z)>0.9]
bmesh.ops.delete(_hb,geom=_caps,context='FACES'); _hb.to_mesh(hull.data); _hb.free()
# rounded nose: shallower skirt, small flat face plate
bpy.ops.mesh.primitive_cone_add(vertices=64,radius1=R,radius2=fl("faceR",0.62),depth=fl("nosel",0.55),
                                location=(0,Y0-fl("nosel",0.55)*0.5,0),rotation=(math.radians(90),0,0))
skirt=bpy.context.object; skirt.name="BowSkirt"; skirt.data.materials.append(PAINT); BOAT.append(skirt)
# stern taper and shroud
bpy.ops.mesh.primitive_cone_add(vertices=64,radius1=R,radius2=fl("sternr",0.42),depth=fl("sternl",2.0),
                                location=(0,Y1+fl("sternl",2.0)*0.5,0),rotation=(math.radians(-90),0,0))
stern=bpy.context.object; stern.name="Stern"; stern.data.materials.append(PAINT2)
YS=Y1+fl("sternl",2.0)
tor("Shroud",fl("shroudR",0.44),0.045,(0,YS+0.02,0),m=STEEL)
for i in range(int(fl("nblade",4))):
    a=2*math.pi*i/float(fl("nblade",4))
    bl=box("Blade%d"%i,(math.cos(a)*0.21,YS+0.02,math.sin(a)*0.21),(fl("blt",0.022),fl("blw",0.085),fl("bll",0.30)),
           (0,a,math.radians(fl("blpitch",34))),DARKSTEEL,0.006)
cyl("Hub",0.10,0.16,(0,YS+0.02,0),(math.radians(90),0,0),DARKSTEEL,24)
# --- bow face: flat plate set back inside a raised rim, dark hull around it ---
FY=Y0-fl("nosel",0.55)
cyl("BowRim",fl("faceR",0.62)+0.055,0.10,(0,FY+0.02,0),(math.radians(90),0,0),DARKSTEEL,64)
cyl("BowFace",fl("faceR",0.62),0.05,(0,FY+0.10,0),(math.radians(90),0,0),PAINT2,64)
PR=fl("portR",0.30)
# collar stands proud of the face plate (plate front is FY+0.075) and shades the glass it rings
tor("PortRing",PR+fl("portring",0.055),fl("portringr",0.055),(0,FY-fl("portringy",0.10),0.0),m=STEEL)
cyl("PortTube",PR+0.03,0.24,(0,FY+0.19,0.0),(math.radians(90),0,0),DARKSTEEL,48)
# glow sits just off the plate, inside the collar, and is covered by the glass
PORTGLOW=mat("PortGlow",(0.015,0.012,0.010),0.65,0.0,emit=(1.00,0.66,0.38),estr=fl("portE",2.5)*fl("portwarm",1.0))
cyl("PortInner",PR*fl("portgr",0.95),0.02,(0,FY-fl("portin",-0.035),0.0),(math.radians(90),0,0),PORTGLOW,32)
# dome: front pole sits inside the collar so the ring shades its edge
PORTGLASS=mat("PortGlass",(fl("pgc",0.96),fl("pgc",0.96)*1.01,fl("pgc",0.96)*1.02),fl("pgr",0.03),0.0)
try:
    PORTGLASS.node_tree.nodes["Principled BSDF"].inputs["Transmission Weight"].default_value=1.0
    PORTGLASS.node_tree.nodes["Principled BSDF"].inputs["IOR"].default_value=1.5
except Exception: pass
if int(fl("portdomeon",1)): sph("PortDome",PR,(0,FY+fl("portdomey",-0.015),0.0),(1,fl("portdomeflat",0.42),1),PORTGLASS)
if int(fl("portsil",1)):
    PORTFIG=mat("PortFig",(0.012,0.011,0.010),0.72,0.0)
    sph("PortHead",fl("portheadr",0.056),(fl("portheadx",0.062),FY-fl("portsilhead",-0.016),0.052),(1,0.72,1),PORTFIG,24,12)
    box("PortShoulder",(0.0,FY-fl("portsilbody",-0.030),-0.075),(fl("portsilw",0.17),0.05,0.10),(0,0,0),PORTFIG,0.02)
_ps=bpy.data.lights.new("PortSpill",'POINT'); _ps.energy=fl("portspill",14); _ps.color=(1.0,0.62,0.32)
_ps.shadow_soft_size=0.10
try: _ps.volume_factor=fl("portvol",0.15)
except Exception: pass
_pso=bpy.data.objects.new("PortSpill",_ps); sc.collection.objects.link(_pso)
_pso.location=(0,FY+0.34,0.0); BOAT.append(_pso)
LM=fl("lampmul",1.0)
LAMPOUT=fl("lampout",0.30)
for sx,nm in ((-1,"LampL"),(1,"LampR")):
    lx=sx*fl("lampsx",0.42)
    box(nm+"Bracket",(lx,FY+0.02,0.0),(0.055,0.10,0.16),(0,0,0),DARKSTEEL,0.008)
    cyl(nm,0.105,0.26,(lx,FY-LAMPOUT*0.5,0.0),(math.radians(90),0,0),STEEL,32)
    tor(nm+"Bezel",0.105,0.018,(lx,FY-LAMPOUT-0.01,0.0),m=DARKSTEEL)
    cyl(nm+"Lens",0.088,0.03,(lx,FY-LAMPOUT-0.02,0.0),(math.radians(90),0,0),LENS,32)
PY=FY-LAMPOUT-0.02
# skids
for sx in (-1,1):
    box("Skid%d"%sx,(sx*0.98,0.30,-1.18),(0.10,4.2,0.10),(0,0,0),DARKSTEEL,0.02)
    for y in (-1.6,-0.2,1.2):
        box("Strut%d_%d"%(sx,int(y*10)),(sx*0.86,y,-0.95),(0.06,0.10,0.42),(0,0,0),DARKSTEEL,0.01)
# a couple of hull fittings so the flank is not bare
cyl("FloodFair",0.16,0.55,(0.0,-1.9,R-0.02),(math.radians(90),0,0),PAINT2,24)
box("Hatch",(0,-0.15,R+0.60),(0.42,0.42,0.04),(0,0,0),STEEL,0.01)
for _sx in (-1,1):
    for _z in (-0.35,0.45):
        box("LongSeam%d_%d"%(_sx,int(_z*10)),(_sx*(R*0.985),-0.4,_z),(0.02,(Y1-Y0)*0.92,0.025),(0,0,0),DARKSTEEL,0.0)
box("HatchB",(0.0,-2.2,R*0.92),(0.34,0.34,0.03),(0,0,0),STEEL,0.01)
cyl("Sensor",0.09,0.14,(0.0,PY+0.06,0.62),(math.radians(90),0,0),DARKSTEEL,20)
# deck casing along the top, dive planes, light bar, fittings: the silhouette of a real boat
box("Casing",(0,(Y0+0.55+Y1)*0.5,R+0.10),(fl("casw",1.52),(Y1-Y0-0.55),0.34),(0,0,0),PAINT,0.11)
box("CasingTop",(0,(Y0+0.9+Y1)*0.5,R+0.28),(fl("casw",1.52)*0.82,(Y1-Y0-1.2),0.06),(0,0,0),PAINT2,0.02)
for sx in (-1,1):
    box("Plane%d"%sx,(sx*0.95,Y1+0.35,0.05),(1.15,0.46,0.035),(0,0,0),DARKSTEEL,0.012)
box("Keel",(0,(Y0+Y1)*0.5,-R-0.16),(0.16,(Y1-Y0)*0.72,0.30),(0,0,0),DARKSTEEL,0.03)
# light bar under the nose
box("Bar",(0,PY+0.55,-0.62),(1.05,0.12,0.10),(0,0,0),DARKSTEEL,0.02)
for i,lx in enumerate((-0.36,0.0,0.36)):
    cyl("BarLens%d"%i,0.075,0.05,(lx,PY+0.47,-0.62),(math.radians(90),0,0),LENS,24)
box("BarArm",(0,PY+0.75,-0.45),(0.10,0.30,0.36),(0,0,0),DARKSTEEL,0.01)
cyl("Antenna",0.020,0.75,(0.22,-1.35,R+0.95),(0,0,0),STEEL,12)
cyl("Sonar",0.22,0.16,(0,PY+0.14,-0.30),(math.radians(90),0,0),DARKSTEEL,32)
# faint warm light behind the porthole dome: somebody is in there

# ---------------- surface at human scale: panel breaks, welds, fittings ----------------
PB=mat("PanelLine",(0.020,0.023,0.026),0.85,0.0)
WELD=mat("Weld",(0.075,0.082,0.088),0.60,0.35)
for i,y in enumerate([Y0+1.15,Y0+2.35,Y0+3.55,Y0+4.75,Y0+5.85]):
    tor("Weld%d"%i,R+0.008,fl("weldT",0.020),(0,y,0),m=WELD,seg=96,mseg=8)
for _a in (-0.55,0.35,1.25,2.35):
    box("LongSeam%.2f"%_a,(math.sin(_a)*(R-0.01),-0.3,math.cos(_a)*(R-0.01)),
        (0.030,(Y1-Y0)*0.94,0.018),(0,_a,0),PB,0.0)
for (py,pz,pl,pw) in ((-1.75,0.42,0.62,0.40),(-0.35,-0.30,0.55,0.34),(1.15,0.20,0.46,0.30)):
    box("Acc%.2f"%py,(0.0,py,pz),(0.02,pl,pw),(0,0,0),PB,0.0)
    for dz in (-pw*0.5,pw*0.5):
        box("AccR%.2f%.2f"%(py,dz),(0.0,py,pz+dz),(0.028,pl,0.020),(0,0,0),WELD,0.004)
for i in range(5):
    box("Rung%d"%i,(0.0,-0.75+i*0.22,R+0.40),(0.30,0.022,0.022),(0,0,0),STEEL,0.004)
for i,y in enumerate((-1.9,-0.6,0.7,1.6)):
    box("Cleat%d"%i,(0.30,y,R+0.30),(0.10,0.10,0.05),(0,0,0),STEEL,0.006)
box("CableRun",(-0.34,-0.2,R+0.29),(0.035,(Y1-Y0-1.0),0.035),(0,0,0),DARKSTEEL,0.004)
for i,y in enumerate((-2.3,-0.9,0.5,1.7)):
    box("Anode%d"%i,(0.0,y,-R+0.02),(0.14,0.26,0.06),(0,0,0),DARKSTEEL,0.01)
for i,(py,pz) in enumerate(((-2.5,0.25),(-1.1,0.72),(0.4,-0.62),(1.6,-0.25))):
    cyl("Pen%d"%i,0.045,0.05,(math.sin(0.4)*(R-0.005),py,pz),(0,0,math.radians(90)),STEEL,16)

# pitch the whole boat nose-down: it is descending
_p=math.radians(fl("pitch",0.0))
if abs(_p)>1e-6:
    root=bpy.data.objects.new("BoatRoot",None); sc.collection.objects.link(root)
    root.location=(0,-0.6,0.0); root.rotation_euler=(_p,0,0)
    for _o in BOAT:
        _o.parent=root
        _o.matrix_parent_inverse=root.matrix_world.inverted()
TRACK[0]=False

# ---------------- water ----------------
DOM=mat("SeaWater",(0.02,0.08,0.11),0.9,0.0)
DOM.use_nodes=True
_dn=DOM.node_tree; _db=_dn.nodes["Principled BSDF"]; _dn.nodes.remove(_db)
_out=_dn.nodes["Material Output"]; _vol=_dn.nodes.new("ShaderNodeVolumePrincipled")
_nz=_dn.nodes.new("ShaderNodeTexNoise"); _nz.inputs["Scale"].default_value=fl("wscale",0.9)
_nz.inputs["Detail"].default_value=4.0
_cr=_dn.nodes.new("ShaderNodeValToRGB")
_cr.color_ramp.elements[0].position=0.30; _cr.color_ramp.elements[0].color=(0.45,0.45,0.45,1)
_cr.color_ramp.elements[1].position=0.80; _cr.color_ramp.elements[1].color=(1.0,1.0,1.0,1)
_mul=_dn.nodes.new("ShaderNodeMath"); _mul.operation='MULTIPLY'; _mul.inputs[1].default_value=fl("dens",0.030)
_dn.links.new(_nz.outputs["Fac"],_cr.inputs["Fac"]); _dn.links.new(_cr.outputs["Color"],_mul.inputs[0])
_dn.links.new(_mul.outputs[0],_vol.inputs["Density"])
_vol.inputs["Color"].default_value=(0.20,0.55,0.66,1)
_vol.inputs["Anisotropy"].default_value=fl("aniso",0.62)
_vol.inputs["Absorption Color"].default_value=(0.02,0.10,0.13,1)
_dn.links.new(_vol.outputs[0],_out.inputs["Volume"])
box("SeaDomain",(0,0,0),(fl("domx",44.0),fl("domy",44.0),fl("domz",60.0)),(0,0,0),DOM,0.0)

# surface light far above: a broad dim emitter so the water brightens toward the top of frame
SURF=mat("Surface",(0.02,0.07,0.10),0.9,0.0,emit=(0.30,0.62,0.78),estr=fl("surfE",0.45))
bpy.ops.mesh.primitive_plane_add(size=fl("surfS",60.0),location=(0,0,fl("surfZ",26.0)))
sp=bpy.context.object; sp.name="SurfaceGlow"; sp.data.materials.append(SURF)
sp.visible_camera=bool(int(fl("surfvis",0)))

# the boat's own lamps: spot cones in the water
for sx in (-1,1):
    ld=bpy.data.lights.new("Beam%d"%sx,'SPOT')
    ld.energy=fl("beam",320000)*LM; ld.color=(0.74,0.86,1.0)
    ld.spot_size=math.radians(fl("beamdeg",40)); ld.spot_blend=fl("blend",0.9)
    lo=bpy.data.objects.new("Beam%d"%sx,ld); sc.collection.objects.link(lo)
    lx=sx*fl("lampsx",0.70)
    lo.location=(lx,PY-fl("beamoff",0.28),0.14)
    tgt=Vector((sx*fl("beamtx",0.9),fl("beamty",-16.0),fl("beamtg",-2.2)))
    lo.rotation_euler=(tgt-lo.location).to_track_quat('-Z','Y').to_euler()
    lo.visible_camera=False

_root=bpy.data.objects.get("BoatRoot")
if _root:
    for _sx in (-1,1):
        _b=bpy.data.objects.get("Beam%d"%_sx)
        if _b:
            _b.parent=_root; _b.matrix_parent_inverse=_root.matrix_world.inverted()

if fl("bowl",0)>0:
    bl=bpy.data.lights.new("BowPool",'POINT'); bl.energy=fl("bowl",0); bl.color=(0.70,0.83,1.0)
    bl.shadow_soft_size=0.30
    bo=bpy.data.objects.new("BowPool",bl); sc.collection.objects.link(bo)
    bo.location=(0,PY-0.55,0.10); bo.visible_camera=False
    _r2=bpy.data.objects.get("BoatRoot")
    if _r2:
        bo.parent=_r2; bo.matrix_parent_inverse=_r2.matrix_world.inverted()
if fl("wash",0)>0:
    wl=bpy.data.lights.new("HullWash",'SPOT'); wl.energy=fl("wash",0); wl.color=(0.72,0.82,0.95)
    wl.spot_size=math.radians(fl("washdeg",70)); wl.spot_blend=0.9
    wo=bpy.data.objects.new("HullWash",wl); sc.collection.objects.link(wo)
    wo.location=(fl("washx",0.0),fl("washy",-2.6),fl("washz",2.6))
    wo.rotation_euler=(Vector((0.0,fl("washty",1.2),0.0))-wo.location).to_track_quat('-Z','Y').to_euler()
    wo.visible_camera=False
    _root=bpy.data.objects.get("BoatRoot")
    if _root:
        wo.parent=_root; wo.matrix_parent_inverse=_root.matrix_world.inverted()


# ---------------- explicit light shafts: readable cones, independent of view angle ----------------
if fl("beamgeo",1)>0:
    BEAMM=bpy.data.materials.new("BeamShaft"); BEAMM.use_nodes=True; BEAMM.blend_method='BLEND'
    _bn=BEAMM.node_tree
    for _n in list(_bn.nodes):
        if _n.type!='OUTPUT_MATERIAL': _bn.nodes.remove(_n)
    _o2=_bn.nodes["Material Output"]
    _em=_bn.nodes.new("ShaderNodeEmission"); _em.inputs["Color"].default_value=(0.42,0.62,0.95,1)
    _em.inputs["Strength"].default_value=fl("shaftE",3.0)
    _tr=_bn.nodes.new("ShaderNodeBsdfTransparent")
    _mx=_bn.nodes.new("ShaderNodeMixShader")
    _tc2=_bn.nodes.new("ShaderNodeTexCoord"); _sp2=_bn.nodes.new("ShaderNodeSeparateXYZ")
    _bn.links.new(_tc2.outputs["Object"],_sp2.inputs[0])
    # fade along the cone: bright at the lamp, gone at the far end
    _mr=_bn.nodes.new("ShaderNodeMapRange"); _mr.inputs["From Min"].default_value=0.0
    _mr.inputs["From Max"].default_value=1.0; _mr.inputs["To Min"].default_value=1.0
    _mr.inputs["To Max"].default_value=0.0
    _bn.links.new(_sp2.outputs["Z"],_mr.inputs["Value"])
    _pw=_bn.nodes.new("ShaderNodeMath"); _pw.operation='POWER'; _pw.inputs[1].default_value=fl("shaftP",1.6)
    _bn.links.new(_mr.outputs[0],_pw.inputs[0])
    # soften the silhouette of the cone
    _lw=_bn.nodes.new("ShaderNodeLayerWeight"); _lw.inputs["Blend"].default_value=0.55
    _cr2=_bn.nodes.new("ShaderNodeValToRGB")
    _cr2.color_ramp.elements[0].position=0.0; _cr2.color_ramp.elements[0].color=(0,0,0,1)
    _cr2.color_ramp.elements[1].position=0.85; _cr2.color_ramp.elements[1].color=(1,1,1,1)
    _bn.links.new(_lw.outputs["Facing"],_cr2.inputs["Fac"])
    _mm=_bn.nodes.new("ShaderNodeMath"); _mm.operation='MULTIPLY'
    _bn.links.new(_pw.outputs[0],_mm.inputs[0]); _bn.links.new(_cr2.outputs["Color"],_mm.inputs[1])
    _ms=_bn.nodes.new("ShaderNodeMath"); _ms.operation='MULTIPLY'; _ms.inputs[1].default_value=fl("shaftK",0.55)
    _bn.links.new(_mm.outputs[0],_ms.inputs[0])
    _bn.links.new(_ms.outputs[0],_mx.inputs["Fac"])
    _bn.links.new(_tr.outputs[0],_mx.inputs[1]); _bn.links.new(_em.outputs[0],_mx.inputs[2])
    _bn.links.new(_mx.outputs[0],_o2.inputs["Surface"])
    _L=fl("shaftL",16.0); _ha=math.radians(fl("beamdeg",32))*0.5
    for sx in (-1,1):
        apex=Vector((sx*fl("lampsx",0.70),PY-0.30,0.14))
        aim=Vector((sx*fl("beamtx",0.9),fl("beamty",-16.0),fl("beamtg",-2.2)))
        d=(aim-apex).normalized()
        bpy.ops.mesh.primitive_cone_add(vertices=48,radius1=0.06,radius2=_L*math.tan(_ha),depth=_L,
                                        location=(0,0,0),rotation=(0,0,0))
        co=bpy.context.object; co.name="Shaft%d"%sx; co.data.materials.append(BEAMM)
        co.location=apex+d*(_L*0.5)
        co.rotation_euler=d.to_track_quat('Z','Y').to_euler()
        co.visible_shadow=False
        _r3=bpy.data.objects.get("BoatRoot")
        if _r3:
            co.parent=_r3; co.matrix_parent_inverse=_r3.matrix_world.inverted()


# work lights raking the flank, and the last of the daylight rimming the top
if fl("flankE",0)>0:
    for sx in (-1,1):
        fl_l=bpy.data.lights.new("Flank%d"%sx,'SPOT'); fl_l.energy=fl("flankE",4000)
        fl_l.color=(0.80,0.88,1.0); fl_l.spot_size=math.radians(fl("flankdeg",55)); fl_l.spot_blend=0.8
        fo=bpy.data.objects.new("Flank%d"%sx,fl_l); sc.collection.objects.link(fo)
        fo.location=(sx*fl("flankx",0.85),fl("flanky",-2.2),fl("flankz",1.0))
        fo.rotation_euler=(Vector((sx*0.9,fl("flankty",2.6),fl("flanktz",-0.1)))-fo.location).to_track_quat('-Z','Y').to_euler()
        fo.visible_camera=False
        try: fl_l.volume_factor=fl("flankvol",0.0)
        except Exception: pass
        _r4=bpy.data.objects.get("BoatRoot")
        if _r4:
            fo.parent=_r4; fo.matrix_parent_inverse=_r4.matrix_world.inverted()
if fl("rimE",0)>0:
    rim=bpy.data.lights.new("Rim",'AREA'); rim.energy=fl("rimE",2000); rim.size=fl("rimS",8.0)
    rim.color=(0.42,0.62,0.92)
    ro=bpy.data.objects.new("Rim",rim); sc.collection.objects.link(ro)
    ro.location=(fl("rimx",0.0),fl("rimy",7.0),fl("rimz",14.0))
    ro.rotation_euler=(Vector((0,0,0))-ro.location).to_track_quat('-Z','Y').to_euler()
    ro.visible_camera=False
    try: rim.volume_factor=fl("rimvol",0.0)
    except Exception: pass

if fl("fillE",0)>0:
    flt=bpy.data.lights.new("Fill",'AREA'); flt.energy=fl("fillE",2500); flt.size=fl("fillS",12.0)
    flt.color=(0.55,0.72,0.95); flt.shape='RECTANGLE'; flt.size_y=fl('fillSy',2.5)
    try: flt.volume_factor=fl("fillvol",0.0)
    except Exception: pass
    try: flt.specular_factor=fl("fillspec",0.0)
    except Exception: pass
    fo2=bpy.data.objects.new("Fill",flt); sc.collection.objects.link(fo2)
    fo2.location=(fl("fillx",-6.0),fl("filly",-9.0),fl("fillz",4.0))
    fo2.rotation_euler=(Vector((0.0,-1.0,-0.4))-fo2.location).to_track_quat('-Z','Y').to_euler()
    fo2.visible_camera=False

if fl("keyE",0)>0:
    k=bpy.data.lights.new("Key",'AREA'); k.energy=fl("keyE",400); k.shape='RECTANGLE'
    k.size=fl("keyS",8.0); k.size_y=fl("keySy",0.8); k.color=(0.62,0.78,1.0)
    try: k.volume_factor=fl("keyvol",0.0)
    except Exception: pass
    ko=bpy.data.objects.new("Key",k); sc.collection.objects.link(ko)
    ko.location=(fl("keyx",-1.0),fl("keyy",-1.0),fl("keyz",6.0))
    ko.rotation_euler=(Vector((0.0,-0.5,-0.5))-ko.location).to_track_quat('-Z','Y').to_euler()
    ko.visible_camera=False

# ---------------- marine snow, only where a lamp can reach ----------------
random.seed(int(fl("mseed",11)))
MN=mat("Snow",(0.55,0.60,0.60),0.7,0.0,emit=(0.40,0.52,0.55),estr=fl("snowE",1.2))
cent=[]
for sx in (-1,1):
    apex=Vector((sx*fl("lampsx",0.70),PY-fl("beamoff",0.28),0.14))
    aim=Vector((sx*fl("beamtx",0.9),fl("beamty",-16.0),fl("beamtg",-2.2)))
    cent.append((apex,(aim-apex).normalized(),math.radians(fl("beamdeg",42))*0.42))
cnt=int(fl("snow",170))
for i in range(cnt):
    apex,d,spread=cent[i%2]
    t=random.uniform(0.6,fl("snowfar",12.0))
    p=apex+d*t
    rr=t*math.tan(spread)*math.sqrt(random.random())
    a=random.uniform(0,2*math.pi)
    p=p+Vector((math.cos(a)*rr,0.0,math.sin(a)*rr))
    s=fl("snowmin",0.010)+fl("snowmax",0.030)*random.random()**3
    _ob=sph("Snow%d"%i,s,tuple(p),m=MN,seg=6,ring=4)
    if int(fl("frames",0))>0 and int(fl("drift",1)):
        _dft=random.uniform(0.0,0.05)
        _dr=random.uniform(-0.6,0.6)
        for _f,_k in ((1,0.0),(int(fl("frames",0)),1.0)):
            _ob.location=(p.x+_dr*_k*_dft,p.y+random.uniform(-0.3,0.3)*0.0*_k,p.z-_dft*_k)
            _ob.keyframe_insert(data_path="location",frame=_f)


# ---------------- marine snow across the whole frame: clumped, size-varied, lit only near a lamp
MN2=mat("SnowFar",(0.50,0.56,0.58),0.8,0.0,emit=(0.40,0.52,0.55),estr=fl("snowE",1.0)*fl("snowfar_e",0.022))
_c=Vector((fl("cx",-16.0),fl("cy",-13.0),fl("cz",5.2)))
_t=Vector((fl("tx",0.0),fl("ty",-1.0),fl("tz",-2.0)))
_v=(_t-_c); _d=_v.length; _n=_v.normalized()
_u=_n.cross(Vector((0,0,1))).normalized(); _w=_n.cross(_u).normalized()
_k=0
for _ci in range(int(fl("snowclump",22))):
    tt=random.uniform(0.10,1.0)*_d
    spread=tt*fl("snowspread",0.42)
    cc=_c+_n*tt+_u*random.uniform(-1,1)*spread+_w*random.uniform(-1,1)*spread
    rad=fl("clumpr",0.35)*(0.5+random.random())
    for _j in range(random.randint(2,6)):
        q=cc+Vector((random.gauss(0,rad),random.gauss(0,rad),random.gauss(0,rad)))
        sz=fl("snowamin",0.0018)*(1.0+fl("snowaspr",7.0)*random.random()**4)
        sph("SnowFar%d"%_k,sz,tuple(q),m=MN2,seg=5,ring=3); _k+=1
# a few motes right by the lens: they should sit out of focus, not sparkle
for _i in range(int(fl("snownear",0))):
    q=_c+_n*random.uniform(0.5,1.6)+_u*random.uniform(-0.4,0.4)+_w*random.uniform(-0.4,0.4)
    sph("SnowNear%d"%_i,fl("nearr",0.020)*(0.6+random.random()),tuple(q),m=MN2,seg=8,ring=6)

# ---------------- seabed: the floor the beams land on, so depth has a reference ----------------
if fl("sea",1)>0:
    SEAM=mat("Silt",(0.030,0.027,0.022),0.96,0.0)
    _sn=SEAM.node_tree.nodes.new("ShaderNodeTexNoise"); _sn.inputs["Scale"].default_value=fl("seasc",1.6)
    _sn.inputs["Detail"].default_value=9.0; _sn.inputs["Roughness"].default_value=0.62
    _sb=SEAM.node_tree.nodes.new("ShaderNodeBump"); _sb.inputs["Strength"].default_value=fl("seabump",0.55)
    _sb.inputs["Distance"].default_value=0.35
    SEAM.node_tree.links.new(_sn.outputs["Fac"],_sb.inputs["Height"])
    SEAM.node_tree.links.new(_sb.outputs["Normal"],SEAM.node_tree.nodes["Principled BSDF"].inputs["Normal"])
    bpy.ops.mesh.primitive_plane_add(size=fl("seasize",160.0),location=(0,fl("seay",-6.0),fl("seaz",-7.2)))
    SE=bpy.context.object; SE.name="Seabed"; SE.data.materials.append(SEAM)
    for _i in range(1,3):
        _m=SE.modifiers.new("sub%d"%_i,'SUBSURF'); _m.subdivision_type='SIMPLE'; _m.levels=2
    _d=SE.modifiers.new("disp",'DISPLACE'); _d.strength=fl("seadisp",0.55)
    _d.texture=bpy.data.textures.new("silttex",'CLOUDS'); _d.texture.noise_scale=3.2

# ---------------- camera ----------------
if int(fl("dbg",0)):
    for _o in bpy.data.objects:
        if _o.name.startswith(("Port","Lamp","Bow")):
            print("DBG", _o.name, tuple(round(v,3) for v in _o.matrix_world.translation), "dims", tuple(round(v,3) for v in _o.dimensions))

cd=bpy.data.cameras.new("Cam"); cd.lens=fl("lens",28); cd.sensor_fit='AUTO'
cam=bpy.data.objects.new("Cam",cd); sc.collection.objects.link(cam); sc.camera=cam
if int(fl("dof",1)):
    cam.data.dof.use_dof=True
    _tgt=Vector((fl("tx",0.0),fl("ty",-1.0),fl("tz",-2.0)))
    cam.data.dof.focus_distance=(_tgt-Vector((fl("cx",-16.0),fl("cy",-13.0),fl("cz",5.2)))).length
    cam.data.dof.aperture_fstop=fl("fstop",2.8)
_C0=Vector((fl("cx",6.2),fl("cy",-10.0),fl("cz",2.9)))
cam.location=_C0
tgt=Vector((fl("tx",0.0),fl("ty",-0.9),fl("tz",0.55)))
cam.rotation_euler=(tgt-_C0).to_track_quat('-Z','Y').to_euler()
cd.dof.use_dof=True; cd.dof.aperture_fstop=fl("fstop",2.8)
cd.dof.focus_distance=(tgt-_C0).length*fl("focusk",1.0)
cd.clip_end=400.0
# ---- camera move: a slow dolly in along the view axis, no rotation change ----
_NF=int(fl("frames",0))
if _NF>0:
    _k=fl("camk",0.90)                      # end distance as a fraction of the start distance
    _C1=tgt+(_C0-tgt)*_k
    cam.location=_C0
    cam.keyframe_insert(data_path="location",frame=1)
    cam.location=_C1
    cam.keyframe_insert(data_path="location",frame=_NF)
    cam.location=_C0
    cd.dof.keyframe_insert(data_path="focus_distance",frame=1)
    cd.dof.focus_distance=(tgt-_C1).length*fl("focusk",1.0)
    cd.dof.keyframe_insert(data_path="focus_distance",frame=_NF)
    for _ob in (cam,cd):
        _ad=_ob.animation_data
        if _ad and _ad.action:
            for _fc in _ad.action.fcurves:
                for _kp in _fc.keyframe_points:
                    _kp.interpolation='LINEAR'
    print("CAM MOVE frames=%d k=%.3f" % (_NF,_k))

w=bpy.data.worlds.new("W"); sc.world=w; w.use_nodes=True
bg=w.node_tree.nodes["Background"]
bg.inputs["Color"].default_value=(0.0015,0.004,0.007,1)
bg.inputs["Strength"].default_value=fl("worldstr",0.06)

sc.render.film_transparent=False
sc.view_settings.view_transform='Filmic' if 'Filmic' in [t.name for t in sc.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Standard'
sc.view_settings.view_transform='AgX'
sc.view_settings.exposure=fl("exposure",0.0)
sc.view_settings.look='AgX - Medium High Contrast'
sc.render.image_settings.file_format='PNG'
sc.render.filepath=arg("out","/tmp/ext/f0001.png")
_hide=[h for h in arg("hide","").split(",") if h]
if _hide:
    for _o in list(bpy.data.objects):
        if any(_o.name.startswith(h) for h in _hide):
            _o.hide_render=True
# ---------------- ANIMATED LOOK (designed light, flat palette) ----------------
if int(fl("anim",0)):
    def _tn(name,dark,mid,light,rim=(0.62,0.80,0.95),rimw=0.45):
        m=bpy.data.materials.new(name); m.use_nodes=True
        nt=m.node_tree; nt.nodes.clear()
        out=nt.nodes.new("ShaderNodeOutputMaterial")
        em=nt.nodes.new("ShaderNodeEmission"); em.inputs["Strength"].default_value=fl("animE",1.0)
        geo=nt.nodes.new("ShaderNodeNewGeometry")
        sep=nt.nodes.new("ShaderNodeSeparateXYZ")
        mr=nt.nodes.new("ShaderNodeMapRange"); mr.inputs[1].default_value=-1.0; mr.inputs[2].default_value=1.0
        ramp=nt.nodes.new("ShaderNodeValToRGB")
        cr=ramp.color_ramp
        cr.interpolation='CONSTANT'
        cr.elements[0].position=fl("animLo",0.44); cr.elements[0].color=(dark[0],dark[1],dark[2],1)
        cr.elements[1].position=fl("animHi",0.70); cr.elements[1].color=(light[0],light[1],light[2],1)
        e2=cr.elements.new(fl("animMid",0.54)); e2.color=(mid[0],mid[1],mid[2],1)
        nt.links.new(geo.outputs["Normal"],sep.inputs[0])
        nt.links.new(sep.outputs["Z"],mr.inputs[0])
        _tc=nt.nodes.new("ShaderNodeTexCoord")
        _nz=nt.nodes.new("ShaderNodeTexNoise"); _nz.inputs["Scale"].default_value=fl("animNs",2.6)
        _nz.inputs["Detail"].default_value=fl("animNd",1.0)
        nt.links.new(_tc.outputs["Object"],_nz.inputs["Vector"])
        _mu=nt.nodes.new("ShaderNodeMath"); _mu.operation='MULTIPLY'; _mu.inputs[1].default_value=fl("animNk",0.13)
        nt.links.new(_nz.outputs["Fac"],_mu.inputs[0])
        _ad=nt.nodes.new("ShaderNodeMath"); _ad.operation='ADD'
        nt.links.new(mr.outputs[0],_ad.inputs[0]); nt.links.new(_mu.outputs[0],_ad.inputs[1])
        nt.links.new(_ad.outputs[0],ramp.inputs[0])
        lw=nt.nodes.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value=fl("animLB",0.4)
        rr=nt.nodes.new("ShaderNodeValToRGB")
        rr.color_ramp.elements[0].position=fl("animRimLo",0.72); rr.color_ramp.elements[0].color=(0,0,0,1)
        rr.color_ramp.elements[1].position=fl("animRimHi",0.96); rr.color_ramp.elements[1].color=(rim[0],rim[1],rim[2],1)
        nt.links.new(lw.outputs["Facing"],rr.inputs[0])
        add=nt.nodes.new("ShaderNodeMixRGB"); add.blend_type='ADD'; add.inputs[0].default_value=rimw
        nt.links.new(ramp.outputs["Color"],add.inputs[1])
        nt.links.new(rr.outputs["Color"],add.inputs[2])
        nt.links.new(add.outputs[0],em.inputs["Color"])
        nt.links.new(em.outputs[0],out.inputs["Surface"])
        return m
    def _flat(name,c,s=1.0):
        m=bpy.data.materials.new(name); m.use_nodes=True
        nt=m.node_tree; nt.nodes.clear()
        out=nt.nodes.new("ShaderNodeOutputMaterial"); em=nt.nodes.new("ShaderNodeEmission")
        em.inputs["Color"].default_value=(c[0],c[1],c[2],1); em.inputs["Strength"].default_value=s
        nt.links.new(em.outputs[0],out.inputs["Surface"]); return m
    HULL=_tn("aHull",(0.016,0.026,0.040),(0.032,0.050,0.072),(0.090,0.128,0.175),(0.32,0.66,0.95),0.90)
    DARK=_tn("aDark",(0.016,0.024,0.036),(0.028,0.042,0.058),(0.052,0.075,0.100),(0.35,0.65,0.95),0.40)
    STEELY=_tn("aSteel",(0.055,0.078,0.105),(0.100,0.135,0.175),(0.200,0.260,0.330),(0.65,0.85,1.00),0.60)
    SILT=_flat("aSilt",(0.014,0.022,0.032))
    PORTF=_flat("aPort",(1.00,0.42,0.06),fl("animPortE",2.6))
    LAMPF=_flat("aLamp",(0.85,0.95,1.00),fl("animLampE",3.0))
    SNOWF=_flat("aSnow",(0.75,0.86,0.95),fl("animSnowE",0.9))
    _map=(("HullPaint",HULL),("HullPaint2",HULL),("DarkSteel",DARK),("Steel",STEELY),
          ("Silt",SILT),("PortGlow",PORTF),("PortFig",DARK),("LampLens",LAMPF),("Snow",SNOWF))
    for _o in list(bpy.data.objects):
        if _o.type!='MESH': continue
        nm=_o.name
        if nm.startswith("Snow") or nm.startswith("SnowFar"): _o.data.materials.clear(); _o.data.materials.append(SNOWF); continue
        if nm.startswith(("PortDome","PortHead","PortShoulder")): _o.hide_render=True; continue
        if nm.startswith("PortInner"):
            _o.data.materials.clear(); _o.data.materials.append(PORTF)
            _o.location.y-=fl("animPortFwd",0.10)
            continue
        if nm.startswith(("PortInner",)): _o.data.materials.clear(); _o.data.materials.append(PORTF); continue
        if nm.startswith(("LampLLens","LampRLens")): _o.data.materials.clear(); _o.data.materials.append(LAMPF); continue
        if nm.startswith("Seabed"): _o.data.materials.clear(); _o.data.materials.append(SILT); continue
        if not _o.material_slots: continue
        cur=_o.material_slots[0].material.name if _o.material_slots[0].material else ""
        for key,mm in _map:
            if cur.startswith(key):
                _o.data.materials.clear(); _o.data.materials.append(mm); break
    # seabed fades into the water with distance so it has no hard horizon
    _snt=SILT.node_tree
    _o3=[n for n in _snt.nodes if n.type=='OUTPUT_MATERIAL'][0]
    for _n in list(_snt.nodes):
        if _n.type=='EMISSION': _snt.nodes.remove(_n)
    _e4=_snt.nodes.new("ShaderNodeEmission"); _e4.inputs["Color"].default_value=(0.014,0.022,0.032,1)
    _e5=_snt.nodes.new("ShaderNodeEmission"); _e5.inputs["Color"].default_value=(0.006,0.013,0.026,1)
    _vin=_snt.nodes.new("ShaderNodeCameraData")
    _mr2=_snt.nodes.new("ShaderNodeMapRange"); _mr2.inputs[1].default_value=fl("siltNear",18.0); _mr2.inputs[2].default_value=fl("siltFar",70.0)
    _mx2=_snt.nodes.new("ShaderNodeMixShader")
    _snt.links.new(_vin.outputs["View Distance"],_mr2.inputs[0])
    _snt.links.new(_mr2.outputs[0],_mx2.inputs["Fac"])
    _snt.links.new(_e4.outputs[0],_mx2.inputs[1]); _snt.links.new(_e5.outputs[0],_mx2.inputs[2])
    _snt.links.new(_mx2.outputs[0],_o3.inputs["Surface"])
    for _nm in ("PortInner","PortDome","PortHead","PortRing"):
        _ob=bpy.data.objects.get(_nm)
        print("ANIMDBG",_nm, (_ob.data.materials[0].name if (_ob and _ob.data.materials) else "none"), (_ob.hide_render if _ob else "missing"))
    # ---- line work: Freestyle outlines with hand-drawn modifiers ----
    if int(fl("lines",0)):
        sc.render.use_freestyle=True
        sc.render.line_thickness_mode='ABSOLUTE'
        sc.render.line_thickness=fl("linethick",1.7)
        vl=sc.view_layers[0]; vl.use_freestyle=True
        fs=vl.freestyle_settings
        ls=fs.linesets[0] if len(fs.linesets) else fs.linesets.new("LS")
        ls.select_silhouette=True; ls.select_border=True; ls.select_crease=True
        ls.select_contour=True; ls.select_external_contour=True; ls.select_edge_mark=False
        ls.select_suggestive_contour=False; ls.select_material_boundary=False
        fs.crease_angle=math.radians(fl("crease",132.0))
        _lc=bpy.data.collections.new("LineSet")
        sc.collection.children.link(_lc)
        _rt=bpy.data.objects.get("BoatRoot")
        _n=0
        for _o in list(bpy.data.objects):
            if _o.type!='MESH': continue
            if (_rt and _o.parent==_rt) or _o.name.startswith(("Port","Lamp","Bow")):
                if _o.name not in _lc.objects: _lc.objects.link(_o); _n+=1
        print("LINESET objects=%d"%_n)
        ls.collection=_lc; ls.collection_negation='INCLUSIVE'
        ls.select_by_collection=True
        lst=ls.linestyle
        if lst is None:
            lst=bpy.data.linestyles.new("LineStyle"); ls.linestyle=lst
        lst.color=(fl("lineR",0.035),fl("lineG",0.060),fl("lineB",0.090))
        lst.thickness=fl("linethick",1.7)
        try:
            m1=lst.modifiers.new(name="wobble",type='SPATIAL_NOISE')
            m1.amplitude=fl("linewob",1.6); m1.period=fl("lineper",18.0); m1.blend='MIX'
        except Exception as _e: print("NOISE MOD FAIL",_e)
        try:
            m2=lst.modifiers.new(name="press",type='CALLIGRAPHY')
            m2.orientation=math.radians(fl("calliA",35.0)); m2.thickness_min=0.55; m2.thickness_max=1.15
        except Exception as _e: print("CALLI MOD FAIL",_e)
    # ---- line boil: sub-pixel camera jitter so the drawing breathes ----
    if fl("boil",0.0)>0:
        _fi=fl("bframe",0.0)
        _b=fl("boil",0.0)
        cam.location.x+=math.sin(_fi*2.17)*_b
        cam.location.z+=math.cos(_fi*1.63)*_b
    cd.dof.use_dof=False
    sc.view_settings.view_transform='Standard'
    sc.view_settings.look='None'
    sc.view_settings.exposure=fl("animExp",0.0)
    w.use_nodes=True
    _nt=w.node_tree
    for _n in list(_nt.nodes):
        if _n.type=='BACKGROUND': _nt.nodes.remove(_n)
    _outs=[n for n in _nt.nodes if n.type=='OUTPUT_WORLD']
    _o2=_outs[0] if _outs else _nt.nodes.new("ShaderNodeOutputWorld")
    for _x in _outs[1:]: _nt.nodes.remove(_x)
    _b=_nt.nodes.new("ShaderNodeBackground"); _b.inputs["Strength"].default_value=1.0
    _tc=_nt.nodes.new("ShaderNodeTexCoord"); _sp=_nt.nodes.new("ShaderNodeSeparateXYZ")
    _rr=_nt.nodes.new("ShaderNodeValToRGB")
    _rr.color_ramp.elements[0].position=0.02; _rr.color_ramp.elements[0].color=(0.022,0.048,0.085,1)
    _rr.color_ramp.elements[1].position=0.98; _rr.color_ramp.elements[1].color=(0.070,0.140,0.230,1)
    _nt.links.new(_tc.outputs["Window"],_sp.inputs[0])
    _nt.links.new(_sp.outputs["Y"],_rr.inputs[0])
    _nt.links.new(_rr.outputs["Color"],_b.inputs["Color"])
    _nt.links.new(_b.outputs[0],_o2.inputs["Surface"])


# ---------------- NPR MODE: Eevee toon fill + inverted-hull outline ----------------
if int(fl("npr",0)):
    import math as _m
    sc.render.engine='BLENDER_EEVEE_NEXT'
    try: sc.eevee.taa_render_samples=int(fl("esamp",4))
    except Exception as _e: print("EEVEE SAMP ERR",_e)
    # single directional key -> stable discrete bands
    _kd=bpy.data.lights.new("NprKey",type='SUN')
    _kd.energy=fl("nprKey",3.0); _kd.angle=_m.radians(2.0)
    _ko=bpy.data.objects.new("NprKey",_kd); sc.collection.objects.link(_ko)
    _ko.rotation_euler=(_m.radians(fl("nprKa",46.0)),0.0,_m.radians(fl("nprKz",-28.0)))
    for _L in [o for o in bpy.data.objects if o.type=='LIGHT' and o is not _ko]:
        _L.data.energy=0.0
    _AMB=fl("nprAmb",0.0)
    for _o in bpy.data.objects:
        if _o.name.startswith(("Sea","Silt","Vol","Domain","SurfaceGlow")):
            _o.visible_shadow=False
            try: _o.hide_render=True
            except Exception: pass
            print("NPR shadow-off/hidden:",_o.name)
    # toon fill: Diffuse -> Shader to RGB -> CONSTANT ramp -> Emission
    def _t2(name,dark,mid,light):
        m=bpy.data.materials.new(name); m.use_nodes=True
        nt=m.node_tree; nt.nodes.clear()
        out=nt.nodes.new("ShaderNodeOutputMaterial")
        df=nt.nodes.new("ShaderNodeBsdfDiffuse")
        df.inputs["Color"].default_value=(1,1,1,1)
        s2r=nt.nodes.new("ShaderNodeShaderToRGB")
        _L=(float(fl("ldx",-0.35)),float(fl("ldy",-0.55)),float(fl("ldz",0.76)))
        _geo=nt.nodes.new("ShaderNodeNewGeometry")
        _dot=nt.nodes.new("ShaderNodeVectorMath"); _dot.operation='DOT_PRODUCT'
        _dot.inputs[1].default_value=_L
        _mr2=nt.nodes.new("ShaderNodeMapRange")
        _mr2.inputs[1].default_value=-1.0; _mr2.inputs[2].default_value=1.0
        nt.links.new(_geo.outputs["Normal"],_dot.inputs[0])
        nt.links.new(_dot.outputs["Value"],_mr2.inputs[0])
        rmp=nt.nodes.new("ShaderNodeValToRGB")
        cr=rmp.color_ramp; cr.interpolation='CONSTANT'
        cr.elements[0].position=fl("nprLo",0.16); cr.elements[0].color=(dark[0],dark[1],dark[2],1)
        cr.elements[1].position=fl("nprHi",0.62); cr.elements[1].color=(light[0],light[1],light[2],1)
        _e=cr.elements.new(fl("nprMid",0.40)); _e.color=(mid[0],mid[1],mid[2],1)
        em=nt.nodes.new("ShaderNodeEmission"); em.inputs["Strength"].default_value=1.0
        if int(fl("nprS2R",0)):
            nt.links.new(df.outputs[0],s2r.inputs[0])
            nt.links.new(s2r.outputs["Color"],rmp.inputs[0])
        else:
            nt.links.new(_mr2.outputs[0],rmp.inputs[0])
        nt.links.new(rmp.outputs["Color"],em.inputs["Color"])
        nt.links.new(em.outputs[0],out.inputs["Surface"])
        return m
    _T=_t2("t_hull",(0.048,0.070,0.100),(0.165,0.215,0.275),(0.300,0.365,0.430))
    _D=_t2("t_dark",(0.030,0.045,0.065),(0.095,0.125,0.160),(0.175,0.215,0.260))
    _S=_t2("t_steel",(0.038,0.055,0.078),(0.090,0.118,0.150),(0.150,0.185,0.225))
    _map={"aHull":_T,"aDark":_D,"aSteel":_S,"aPortFig":_D}
    _nsw=0
    for _o in list(bpy.data.objects):
        if _o.type!='MESH': continue
        for _i,_ms in enumerate(_o.data.materials):
            if _ms and _ms.name in _map:
                _o.data.materials[_i]=_map[_ms.name]; _nsw+=1
    _MID=_t2("t_mid",(0.034,0.050,0.072),(0.034,0.050,0.072),(0.034,0.050,0.072))
    for _nm in ("Stern","BowSkirt","Keel","Weld0","Weld1"):
        _ob=bpy.data.objects.get(_nm)
        if _ob:
            for _i in range(len(_ob.data.materials)): _ob.data.materials[_i]=_MID
    print("NPR palette swaps",_nsw)
    # outline: inverted hull via Geometry Nodes
    _om=bpy.data.materials.new("n2_outline"); _om.use_nodes=True
    _on=_om.node_tree; _on.nodes.clear()
    _oo=_on.nodes.new("ShaderNodeOutputMaterial"); _oe=_on.nodes.new("ShaderNodeEmission")
    _oe.inputs["Color"].default_value=(fl("lineR",0.020),fl("lineG",0.035),fl("lineB",0.055),1)
    _oe.inputs["Strength"].default_value=1.0
    _on.links.new(_oe.outputs[0],_oo.inputs["Surface"])
    _om.use_backface_culling=True
    _ng=bpy.data.node_groups.new("HullOutline","GeometryNodeTree")
    _ng.interface.new_socket("Geometry",in_out='INPUT',socket_type='NodeSocketGeometry')
    _ng.interface.new_socket("Width",in_out='INPUT',socket_type='NodeSocketFloat')
    _ng.interface.new_socket("Geometry",in_out='OUTPUT',socket_type='NodeSocketGeometry')
    _gi=_ng.nodes.new("NodeGroupInput"); _go=_ng.nodes.new("NodeGroupOutput")
    _ex=_ng.nodes.new("GeometryNodeExtrudeMesh"); _ex.mode='FACES'
    _ex.inputs["Offset Scale"].default_value=0.085
    _ex.inputs["Selection"].default_value=True
    _sp=_ng.nodes.new("GeometryNodeSeparateGeometry"); _sp.domain='FACE'
    _fl2=_ng.nodes.new("GeometryNodeFlipFaces")
    _sm=_ng.nodes.new("GeometryNodeSetMaterial"); _sm.inputs["Material"].default_value=_om
    _jn=_ng.nodes.new("GeometryNodeJoinGeometry")
    # position-driven wobble along normal, seed from frame
    _pos=_ng.nodes.new("GeometryNodeInputPosition")
    _nz=_ng.nodes.new("ShaderNodeTexNoise"); _nz.noise_dimensions='3D'
    _nz.inputs["Scale"].default_value=fl("nprNs",2.2); _nz.inputs["Detail"].default_value=1.0
    _adw=_ng.nodes.new("ShaderNodeVectorMath"); _adw.operation='ADD'
    _adw.inputs[1].default_value=(0,0,0)
    _cen=_ng.nodes.new("ShaderNodeMath"); _cen.operation='SUBTRACT'; _cen.inputs[1].default_value=0.5
    _mul=_ng.nodes.new("ShaderNodeMath"); _mul.operation='MULTIPLY'
    _mul.inputs[1].default_value=fl("nprWob",0.35)
    _nrm=_ng.nodes.new("GeometryNodeInputNormal")
    _sc2=_ng.nodes.new("ShaderNodeVectorMath"); _sc2.operation='SCALE'
    _setp=_ng.nodes.new("GeometryNodeSetPosition")
    _ng.links.new(_pos.outputs[0],_nz.inputs["Vector"])
    _ng.links.new(_nz.outputs["Fac"],_cen.inputs[0])
    _ng.links.new(_cen.outputs[0],_mul.inputs[0])
    _ng.links.new(_mul.outputs[0],_sc2.inputs["Scale"])
    _ng.links.new(_nrm.outputs[0],_sc2.inputs[0])
    _ng.links.new(_sc2.outputs[0],_setp.inputs["Offset"])
    _ng.links.new(_gi.outputs[0],_ex.inputs["Mesh"])
    _ng.links.new(_gi.outputs[1],_ex.inputs["Offset Scale"])
    _ng.links.new(_ex.outputs["Top"],_sp.inputs["Geometry"])
    _ng.links.new(_ex.outputs["Top"],_sp.inputs["Geometry"])
    _ng.links.new(_sp.outputs[0],_setp.inputs["Geometry"])
    _ng.links.new(_setp.outputs[0],_fl2.inputs[0])
    _ng.links.new(_fl2.outputs[0],_sm.inputs["Geometry"])
    _ng.links.new(_sm.outputs[0],_jn.inputs[0])
    _ng.links.new(_gi.outputs[0],_jn.inputs[0])
    _ng.links.new(_jn.outputs[0],_go.inputs[0])
    for _l in list(_ng.links):
        if _l.from_node==_sp or _l.to_node==_sp: _ng.links.remove(_l)
    for _l in list(_ng.links):
        if _l.to_node==_ex and _l.to_socket.name=="Offset Scale": _ng.links.remove(_l)
    _tp=_ng.nodes.new("ShaderNodeTexNoise"); _tp.inputs["Scale"].default_value=fl("tapNs",1.5)
    _tp.inputs["Detail"].default_value=1.0
    _tp2=_ng.nodes.new("ShaderNodeMath"); _tp2.operation='MULTIPLY_ADD'
    _tp2.inputs[1].default_value=fl("tapAmp",0.62)
    _tp2.inputs[2].default_value=1.0-fl("tapAmp",0.62)*0.55
    _bo=_ng.nodes.new("ShaderNodeVectorMath"); _bo.operation='ADD'
    _bo.inputs[1].default_value=(0.0,0.0,fl("bframe",0.0)*fl("lineboil",0.55))
    _ng.links.new(_pos.outputs[0],_bo.inputs[0])
    _ng.links.new(_bo.outputs[0],_tp.inputs["Vector"])
    _ng.links.new(_tp.outputs["Fac"],_tp2.inputs[0])
    _wmul=_ng.nodes.new("ShaderNodeMath"); _wmul.operation='MULTIPLY'
    _ng.links.new(_gi.outputs[1],_wmul.inputs[0])
    _ng.links.new(_tp2.outputs[0],_wmul.inputs[1])
    _ng.links.new(_wmul.outputs[0],_ex.inputs["Offset Scale"])
    _ng.links.new(_nrm.outputs[0],_ex.inputs["Offset"])
    _ng.links.new(_ex.outputs["Mesh"],_sp.inputs["Geometry"])
    _ng.links.new(_ex.outputs["Top"],_sp.inputs["Selection"])
    _ng.links.new(_sp.outputs[0],_setp.inputs["Geometry"])
    _HW=fl("hullw",0.085); _nn=0
    for _o in list(bpy.data.objects):
        if _o.type!='MESH': continue
        nm=_o.name
        if nm.startswith(("Snow","SnowFar","Sea","Silt")): continue
        if not (nm.startswith(("Port","Lamp","Bow")) or (_o.parent and _o.parent.name=="BoatRoot")): continue
        _dim=min([d*abs(s) for d,s in zip(_o.dimensions,_o.scale)] or [1.0])
        _dg2=(_o.dimensions[0]**2+_o.dimensions[1]**2+_o.dimensions[2]**2)**0.5
        if _dg2 < fl("hullskip",0.14): continue
        _ms0=_o.data.materials[0].name if _o.data.materials else ""
        if _ms0.startswith(("PanelLine","Weld")): continue
        _w=min(_HW, max(fl("hullwmin",0.055), fl("hullwk",0.018)*_dg2))
        _md=_o.modifiers.new("Outline",'NODES'); _md.node_group=_ng
        try: _md["Socket_2"]=_w
        except Exception as _e: print("WIDTH SET FAIL",nm,_e)
        _nn+=1
    print("NPR outlines on",_nn,"objects; engine",sc.render.engine)
    if int(fl("nprdbg",0))==2:
        from bpy_extras.object_utils import world_to_camera_view as _w2c
        import mathutils as _mu
        _cam=sc.camera
        for _o in bpy.data.objects:
            if _o.type!='MESH' or _o.hide_render: continue
            _bb=[_o.matrix_world @ _mu.Vector(c) for c in _o.bound_box]
            _pr=[_w2c(sc,_cam,v) for v in _bb]
            _x0=min(q.x for q in _pr); _x1=max(q.x for q in _pr)
            _y0=min(q.y for q in _pr); _y1=max(q.y for q in _pr)
            if _x1>0.02 and _x0<0.20 and _y1>0.35 and _y0<0.60:
                print("ROI",_o.name,round(_x0,3),round(_x1,3),round(_y0,3),round(_y1,3),(_o.data.materials[0].name if _o.data.materials else "-"))

    if int(fl("nprdbg",0)):
        _rows=[]
        for _o in bpy.data.objects:
            if _o.type!='MESH': continue
            _d=(_o.dimensions[0]**2+_o.dimensions[1]**2+_o.dimensions[2]**2)**0.5
            _c=_o.matrix_world.translation
            _m=_o.data.materials[0].name if _o.data.materials else "-"
            _rows.append((round(_d,2),_o.name,tuple(round(v,2) for v in _c),_m))
        for _r in sorted(_rows,reverse=True)[:14]: print("BIGOBJ",_r)

    if int(fl("nprdbg",0)):
        _dg=bpy.context.evaluated_depsgraph_get()
        print("EXTRUDE OUTS",[ (o.name,o.type) for o in _ex.outputs])
        print("NG LINKS",len(_ng.links))
        for _l in _ng.links: print("  L",_l.from_node.type,_l.from_socket.name,"->",_l.to_node.type,_l.to_socket.name)
        _cnt=0
        for _o in bpy.data.objects:
            if _o.type!='MESH' or not _o.modifiers: continue
            _ev=_o.evaluated_get(_dg)
            print("OBJ",_o.name,"src",len(_o.data.vertices),"eval",len(_ev.data.vertices),"mods",[(m.name,m.type) for m in _o.modifiers], "w",(_o.modifiers[0].get("Socket_2") if _o.modifiers[0].type=='NODES' else None))
            _cnt+=1
            if _cnt>=3: break

    # world: flat gradient + drifting drawn bands (water motion)
    w.use_nodes=True; _nt=w.node_tree
    for _n in list(_nt.nodes):
        if _n.type=='BACKGROUND': _nt.nodes.remove(_n)
    _outs=[n for n in _nt.nodes if n.type=='OUTPUT_WORLD']
    _o2=_outs[0] if _outs else _nt.nodes.new("ShaderNodeOutputWorld")
    for _x in _outs[1:]: _nt.nodes.remove(_x)
    _bg=_nt.nodes.new("ShaderNodeBackground"); _bg.inputs["Strength"].default_value=1.0
    _tc=_nt.nodes.new("ShaderNodeTexCoord"); _spx=_nt.nodes.new("ShaderNodeSeparateXYZ")
    _rr=_nt.nodes.new("ShaderNodeValToRGB")
    _rr.color_ramp.elements[0].position=0.02; _rr.color_ramp.elements[0].color=(0.018,0.038,0.070,1)
    _rr.color_ramp.elements[1].position=0.98; _rr.color_ramp.elements[1].color=(0.045,0.098,0.170,1)
    _nt.links.new(_tc.outputs["Window"],_spx.inputs[0])
    _nt.links.new(_spx.outputs["Y"],_rr.inputs[0])
    # drawn water strata: hard horizontal bands sliding with the frame
    _st=_nt.nodes.new("ShaderNodeMath"); _st.operation='MULTIPLY_ADD'
    _st.inputs[1].default_value=fl("watBands",7.0)
    _st.inputs[2].default_value=fl("bframe",0.0)*fl("watDrift",0.05)
    _nt.links.new(_spx.outputs["Y"],_st.inputs[0])
    _wk=_nt.nodes.new("ShaderNodeMath"); _wk.operation='MULTIPLY_ADD'
    _wk.inputs[1].default_value=fl("watWaveK",3.4)
    _wk.inputs[2].default_value=fl("bframe",0.0)*fl("watWavePh",0.35)
    _nt.links.new(_spx.outputs["X"],_wk.inputs[0])
    _ws=_nt.nodes.new("ShaderNodeMath"); _ws.operation='SINE'
    _nt.links.new(_wk.outputs[0],_ws.inputs[0])
    _wa=_nt.nodes.new("ShaderNodeMath"); _wa.operation='MULTIPLY'
    _wa.inputs[1].default_value=fl("watWaveA",0.22)
    _nt.links.new(_ws.outputs[0],_wa.inputs[0])
    _st2=_nt.nodes.new("ShaderNodeMath"); _st2.operation='ADD'
    _nt.links.new(_st.outputs[0],_st2.inputs[0])
    _nt.links.new(_wa.outputs[0],_st2.inputs[1])
    _st=_st2
    _fr=_nt.nodes.new("ShaderNodeMath"); _fr.operation='FRACT'
    _nt.links.new(_st.outputs[0],_fr.inputs[0])
    _wr=_nt.nodes.new("ShaderNodeValToRGB"); _wr.color_ramp.interpolation='CONSTANT'
    _wr.color_ramp.elements[0].position=0.0; _wr.color_ramp.elements[0].color=(1-fl("watAmp",0.05),1-fl("watAmp",0.05),1-fl("watAmp",0.05),1)
    _wr.color_ramp.elements[1].position=fl("watThr",0.70); _wr.color_ramp.elements[1].color=(1,1,1,1)
    _nt.links.new(_fr.outputs[0],_wr.inputs[0])
    _mx=_nt.nodes.new("ShaderNodeMixRGB"); _mx.blend_type='MULTIPLY'; _mx.inputs[0].default_value=1.0
    _nt.links.new(_rr.outputs["Color"],_mx.inputs[1])
    _nt.links.new(_wr.outputs["Color"],_mx.inputs[2])
    _nt.links.new(_mx.outputs[0],_bg.inputs["Color"])
    _nt.links.new(_bg.outputs[0],_o2.inputs["Surface"])
    sc.view_settings.view_transform='Standard'
    sc.view_settings.look='None'
    print("NPR world ok")

print("BUILD ok objects=%d"%len(bpy.data.objects))
if _NF>0:
    print("ANIM ready frames 1..%d (render with -a)"%_NF)
else:
    bpy.ops.render.render(write_still=True)
    print("RENDER done",sc.render.filepath)
