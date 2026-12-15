import bpy, bmesh, math, sys
from mathutils import Vector
def arg(n,d=None):
    for a in sys.argv:
        if a.startswith(n+"="): return a.split("=",1)[1]
    return d
sys.argv.extend('beam=320000 bounceE=15 spillE=65 rx=720 ry=1280 incx=-.50 camy=1.84 incz=.51 intx=-.15 intz=.05 lens=26 spilldeg=35 inty=-1.62 fstop=4 cabscale=1.1 cabfill=.7 pE=24 samples=6 dn=1 fadeframe=1 focusd=2.8 noglass=1 motes=0 portal=0 winglow=0 cabred=1 px=.31 py=1.9 pz=.88 mattehull=1 screenE=0 oceanstr=0 worldstr=.008 mx=-3.2 my=-13 mz=-2.3 msx=1.8 msy=1.8 msz=2.0 bx=-2.0 by=-4.4 bz=2.9 beamx=.45 beamz=-2.0 beamdeg=38 dens=1.3 waterg=.26'.split())
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'
def mat(name,base,rough=0.6,metal=0.0,emit=None,estr=0.0,transm=0.0):
    m=bpy.data.materials.new(name); m.use_nodes=True
    b=m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value=(*base,1)
    b.inputs["Roughness"].default_value=rough
    b.inputs["Metallic"].default_value=metal
    for _n in ("Transmission Weight","Transmission"):
        if _n in b.inputs: b.inputs[_n].default_value=transm
    if "IOR" in b.inputs: b.inputs["IOR"].default_value=1.45
    if emit:
        b.inputs["Emission Color"].default_value=(*emit,1)
        b.inputs["Emission Strength"].default_value=estr
    return m
PAINT=mat("HullPaint",(0.055,0.065,0.070),0.55,0.25)
STEEL=mat("Steel",(0.10,0.11,0.12),0.38,0.85)
RUBBER=mat("Rubber",(0.020,0.021,0.023),0.75)
GLASS=mat("WinGlass",(0.80,0.92,0.94),0.02,0.0,transm=1.0)
SCREEN=mat("Screen",(0.02,0.05,0.06),0.25,0.0,emit=(0.10,0.55,0.60),estr=float(arg("screenE","2.2")))
AMBER=mat("Amber",(0.08,0.04,0.01),0.35,0.0,emit=(1.0,0.45,0.10),estr=6.0)
def cyl(name,r,depth,loc,rot=(0,0,0),m=None,verts=48):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts,radius=r,depth=depth,location=loc,rotation=rot)
    o=bpy.context.object; o.name=name
    if m: o.data.materials.append(m)
    return o
def box(name,loc,size,rot=(0,0,0),m=None,bev=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1.0,location=loc,rotation=rot)
    o=bpy.context.object; o.name=name; o.scale=size
    if m: o.data.materials.append(m)
    if bev: o.modifiers.new("b",'BEVEL').width=bev
    return o
# hull: tube along Y, camera inside looking -Y
HULL_R=1.15
hull=cyl("Hull",HULL_R,5.0,(0,0.6,0),(math.radians(90),0,0),PAINT,64)
_hb=bmesh.new(); _hb.from_mesh(hull.data)
_cap=[f for f in _hb.faces if abs(f.normal.z)>0.9]
bmesh.ops.delete(_hb,geom=_cap,context='FACES')
_hb.to_mesh(hull.data); _hb.free()
for i,y in enumerate((-1.0,-0.4,0.2,0.8,1.4)):
    bpy.ops.mesh.primitive_torus_add(major_radius=HULL_R-0.04, minor_radius=0.055, major_segments=64, minor_segments=10, location=(0,y,0), rotation=(math.radians(90),0,0))
    o=bpy.context.object; o.name="Rib%d"%i; o.data.materials.append(STEEL)
# forward bulkhead with a round window hole (annulus)
def annulus(name,ri,ro,thick,y,m):
    me=bpy.data.meshes.new(name); bm=bmesh.new()
    seg=64
    for i in range(seg):
        a=2*math.pi*i/seg; a2=2*math.pi*(i+1)/seg
        for r in (ri,ro):
            pass
    # build ring faces by hand
    verts=[]
    for i in range(seg):
        a=2*math.pi*i/seg
        verts.append((math.cos(a)*ri, math.sin(a)*ri))
    bm.from_pydata([(x,y,z) for x,z in verts],[],[])
    bm.free()
    return None
# simpler: bulkhead as a disc, window as a glass disc in front of it (no hole needed since we see through glass)
# bulkhead built as a washer mesh: the window hole exists by construction, no boolean
def washer(name,Ro,Ri,t,yc,m,seg=96):
    me=bpy.data.meshes.new(name)
    y0=yc-t*0.5; y1=yc+t*0.5
    V=[]
    for i in range(seg):
        a=2*math.pi*i/seg; c=math.cos(a); s_=math.sin(a)
        V.append((c*Ro,y0,s_*Ro)); V.append((c*Ri,y0,s_*Ri))
        V.append((c*Ri,y1,s_*Ri)); V.append((c*Ro,y1,s_*Ro))
    F=[]
    for i in range(seg):
        j=(i+1)%seg
        a0,a1,a2,a3=i*4,i*4+1,i*4+2,i*4+3
        b0,b1,b2,b3=j*4,j*4+1,j*4+2,j*4+3
        F.append((a0,a1,b1,b0)); F.append((a3,a2,b2,b3))
        F.append((a1,a2,b2,b1)); F.append((a0,b0,b3,a3))
    me.from_pydata(V,[],F); me.validate(); me.update()
    o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o)
    if m: o.data.materials.append(m)
    return o
bulk=washer("Bulkhead",1.15,0.40,0.10,-1.55,PAINT)
print("CAPS",len(_cap)); print("BULKHOLE verts=%d faces=%d"%(len(bulk.data.vertices),len(bulk.data.polygons)))
bpy.ops.mesh.primitive_torus_add(major_radius=0.44, minor_radius=0.055, major_segments=64, minor_segments=12, location=(0,-1.50,0.12), rotation=(math.radians(90),0,0))
frame=bpy.context.object; frame.name="WinFrame"; frame.data.materials.append(STEEL)
bpy.ops.mesh.primitive_torus_add(major_radius=0.40, minor_radius=0.030, major_segments=64, minor_segments=10, location=(0,-1.44,0.12), rotation=(math.radians(90),0,0))
frame2=bpy.context.object; frame2.name="WinFrame2"; frame2.data.materials.append(RUBBER)
win=cyl("Window",0.34,0.03,(0,-1.44,0.12),(math.radians(90),0,0),GLASS,64)
_b=GLASS.node_tree.nodes.get("Principled BSDF")
print("GLASSDBG", [(i.name, getattr(i,"default_value",None)) for i in _b.inputs if i.name in ("Transmission Weight","Transmission","Roughness","Base Color","IOR")])
if arg("noglass","0")=="1": win.hide_render=True
if arg("gmode","refract")=="flat":
    _b.inputs["IOR"].default_value=1.0; _b.inputs["Roughness"].default_value=0.0
if arg("bright","0")=="1":
    BR=mat("BackGlow",(0.02,0.10,0.14),0.9,0.0,emit=(0.10,0.55,0.70),estr=6.0)
    bpy.ops.mesh.primitive_plane_add(size=3.0,location=(0,-2.4,0.12),rotation=(math.radians(90),0,0))
    bp=bpy.context.object; bp.name="BackGlow"; bp.data.materials.append(BR)
# consoles left, pipes along the hull, seat
box("Console",(-0.62,-0.55,0.62),(0.34,0.62,0.30),(0,0,math.radians(-8)),PAINT,0.02)
box("ConsoleScreen",(-0.60,-0.42,0.80),(0.26,0.02,0.16),(math.radians(14),0,math.radians(-8)),SCREEN)
box("Knob",(-0.50,-0.30,0.70),(0.05,0.05,0.05),(0,0,0),AMBER)
for i,y in enumerate((-0.9,-0.2,0.5,1.2)):
    cyl("Pipe%d"%i,0.055,2.6,(0.86,y,0.62),(math.radians(90),0,0),STEEL,24)
cyl("PipeA",0.045,2.6,(-0.88,0.1,0.30),(math.radians(90),0,0),STEEL,24)
box("Seat",(0.0,1.02,0.42),(0.52,0.50,0.10),(0,0,0),RUBBER,0.02)
box("SeatBack",(0.0,1.30,0.80),(0.52,0.10,0.62),(math.radians(-8),0,0),RUBBER,0.02)
box("Floor",(0,0.5,-0.62),(2.0,5.0,0.08),(0,0,0),STEEL)
def area(name,size,loc,tgt,pw,col):
    d=bpy.data.lights.new(name,'AREA'); d.size=size; d.energy=pw; d.color=col
    o=bpy.data.objects.new(name,d); sc.collection.objects.link(o); o.location=loc
    o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    o.visible_camera=False; return o
area("CabFill",1.6,(0.6,0.7,1.6),(0,-0.8,0.45),30,(1.0,0.82,0.64))
area("CabRim",0.9,(-0.7,1.4,1.1),(0,-1.2,0.4),12,(0.55,0.75,1.0))
area("WinGlow",float(arg("wgs","4.0")),(0,-6.0,0.2),(0,-1.4,0.2),float(arg("wgE","700")),(float(arg("wgr","0.18")),float(arg("wgg","0.50")),float(arg("wgb","0.72"))))
area("Practical",0.45,(float(arg("px","0.15")),float(arg("py","1.85")),float(arg("pz","1.15"))),(0,-0.5,0.5),float(arg("pE","190")),(1.0,0.78,0.58))
if arg("mirror","0")=="1":
    _g=GLASS.node_tree.nodes.get("Principled BSDF")
    _g.inputs["Metallic"].default_value=1.0
    _g.inputs["Roughness"].default_value=float(arg("mirrough","0.02"))
    _g.inputs["Transmission Weight"].default_value=0.0
    print("MIRROR glass")
if arg("gspec","0")!="0":
    _g=GLASS.node_tree.nodes.get("Principled BSDF")
    if "Specular IOR Level" in _g.inputs: _g.inputs["Specular IOR Level"].default_value=float(arg("gspec","1.0"))
    _g.inputs["Roughness"].default_value=float(arg("mirrough","0.02"))
    print("GSPEC",arg("gspec","1.0"))
OCEAN=mat("Ocean",(0.01,0.03,0.05),0.9,0.0,emit=(0.05,0.25,0.36),estr=1.0)
_o=bpy.ops.mesh.primitive_plane_add(size=40.0,location=(0,-9.0,0.0),rotation=(math.radians(90),0,0))
oc=bpy.context.object; oc.name="OceanPlane"; oc.data.materials.append(OCEAN)
_nt=OCEAN.node_tree; _bs=_nt.nodes["Principled BSDF"]
_tc=_nt.nodes.new("ShaderNodeTexCoord"); _sp=_nt.nodes.new("ShaderNodeSeparateXYZ")
_rp=_nt.nodes.new("ShaderNodeValToRGB")
_nt.links.new(_tc.outputs["Generated"],_sp.inputs[0]); _nt.links.new(_sp.outputs["Y"],_rp.inputs["Fac"])
_nt.links.new(_rp.outputs["Color"],_bs.inputs["Emission Color"])
_rp.color_ramp.elements[0].position=0.0; _rp.color_ramp.elements[0].color=(0.005,0.030,0.055,1)
_rp.color_ramp.elements[1].position=1.0; _rp.color_ramp.elements[1].color=(0.10,0.45,0.55,1)
_mid=_rp.color_ramp.elements.new(0.55); _mid.color=(0.02,0.16,0.26,1)
# ---- stage two: the water. one local volume outside the window, one lamp cone, particulate
if arg("water","1")=="1":
    # dim the flat backdrop: with a real volume the depth comes from scattering, not a painted plane
    OCEAN.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value=float(arg("oceanstr","0.30"))
    for _l in ("WinGlow",):
        _o=bpy.data.objects.get(_l)
        if _o: _o.data.energy=float(arg("winglow","0"))
    print("WATERDBG dens=%s beam=%s by=%s bx=%s beamx=%s beamz=%s oceanstr=%s winglow=%s"%(arg("dens","0.10"),arg("beam","9000"),arg("by","-1.86"),arg("bx","0"),arg("beamx","0"),arg("beamz","0.9"),arg("oceanstr","0.30"),arg("winglow","120")))
    DOM=mat("SeaWater",(0.02,0.08,0.11),0.9,0.0)
    DOM.use_nodes=True
    _dn=DOM.node_tree; _db=_dn.nodes["Principled BSDF"]
    _dn.nodes.remove(_db)
    _out=_dn.nodes["Material Output"]
    _vol=_dn.nodes.new("ShaderNodeVolumePrincipled")
    _nz=_dn.nodes.new("ShaderNodeTexNoise"); _nz.inputs["Scale"].default_value=1.6
    _nz.inputs["Detail"].default_value=5.0; _nz.inputs["Roughness"].default_value=0.55
    _cr=_dn.nodes.new("ShaderNodeValToRGB")
    _cr.color_ramp.elements[0].position=0.30; _cr.color_ramp.elements[0].color=(0.35,0.35,0.35,1)
    _cr.color_ramp.elements[1].position=0.75; _cr.color_ramp.elements[1].color=(1.0,1.0,1.0,1)
    _mul=_dn.nodes.new("ShaderNodeMath"); _mul.operation='MULTIPLY'; _mul.inputs[1].default_value=float(arg("dens","0.10"))
    _dn.links.new(_nz.outputs["Fac"],_cr.inputs["Fac"]); _dn.links.new(_cr.outputs["Color"],_mul.inputs[0])
    # distance gradient: thin at the glass, thick mid, nothing at the far end
    _gtc=_dn.nodes.new("ShaderNodeTexCoord"); _gsp=_dn.nodes.new("ShaderNodeSeparateXYZ")
    _gr=_dn.nodes.new("ShaderNodeValToRGB")
    _dn.links.new(_gtc.outputs["Generated"],_gsp.inputs[0]); _dn.links.new(_gsp.outputs["Y"],_gr.inputs["Fac"])
    _gr.color_ramp.elements[0].position=0.0;  _gr.color_ramp.elements[0].color=(0.10,0.10,0.10,1)
    _df=float(arg("densfar","0.02")); _gr.color_ramp.elements[1].position=1.0;  _gr.color_ramp.elements[1].color=(_df,_df,_df,1)
    _e=_gr.color_ramp.elements.new(0.25); _e.color=(0.34,0.34,0.34,1)
    _e=_gr.color_ramp.elements.new(0.55); _e.color=(0.60,0.60,0.60,1)
    _e=_gr.color_ramp.elements.new(0.80); _e.color=(0.22,0.22,0.22,1)
    _gm=_dn.nodes.new("ShaderNodeMath"); _gm.operation='MULTIPLY'
    _dn.links.new(_mul.outputs[0],_gm.inputs[0]); _dn.links.new(_gr.outputs["Color"],_gm.inputs[1])
    _dn.links.new(_gm.outputs[0],_vol.inputs["Density"])
    _vol.inputs["Color"].default_value=(0.25,0.62,0.72,1)
    _vol.inputs["Anisotropy"].default_value=float(arg("waterg","0.65"))
    _dn.links.new(_vol.outputs[0],_out.inputs["Volume"])
    box("SeaDomain",(0,-8.0,0.0),(14.0,12.0,12.0),(0,0,0),DOM,0.0)
    # one lamp on the hull, pointing forward: the cone lives in the water
    _bt=arg('beamtype','spot')
    ld=bpy.data.lights.new("SeaBeam",'AREA' if _bt=='area' else 'SPOT')
    ld.energy=float(arg("beam","9000")); ld.color=(0.72,0.86,1.0)
    if _bt=='area': ld.size=float(arg('beamsize','0.18'))
    if _bt!='area':
        ld.spot_size=math.radians(float(arg("beamdeg","46"))); ld.spot_blend=0.45
    lo=bpy.data.objects.new("SeaBeam",ld); sc.collection.objects.link(lo)
    lo.location=(float(arg('bx','0')),float(arg('by','-1.86')),float(arg('bz','0.42')))
    lo.rotation_euler=(Vector((float(arg('beamx','0')),-9.0,float(arg('beamz','0.9'))))-Vector((float(arg('bx','0')),float(arg('by','-1.86')),float(arg('bz','0.42'))))).to_track_quat('-Z','Y').to_euler()
    lo.visible_camera=False
    print('BEAMDBG',ld.energy,ld.type,tuple(round(v,2) for v in lo.location),tuple(round(v,2) for v in lo.rotation_euler))
    _cs=0.0 if arg("caboff","0")=="1" else float(arg("cabscale","1.0"))
    _cf=float(arg("cabfill","1.0"))
    for _n in ("CabFill","CabRim","Practical"):
        _o=bpy.data.objects.get(_n)
        if _o: _o.data.energy=_o.data.energy*_cs*(_cf if _n=="CabFill" else 1.0)
    if arg("hideplane","1")=="1":
        _p=bpy.data.objects.get("OceanPlane")
        if _p: _p.hide_render=True
    if arg("mattehull","1")=="1":
        for _mn in ("HullPaint","Metal","RibPaint"):
            _m=bpy.data.materials.get(_mn)
            if _m and _m.use_nodes and "glass" not in _m.name.lower():
                _b=_m.node_tree.nodes.get("Principled BSDF")
                if _b:
                    _b.inputs["Roughness"].default_value=float(arg("hullrough","0.55"))
                    if "Specular IOR Level" in _b.inputs: _b.inputs["Specular IOR Level"].default_value=0.2
                    print("MATTE",_mn)
    if arg("darkseat","1")=="1":
        for _o in bpy.data.objects:
            if _o.type=='MESH' and _o.name.lower().startswith("seat"):
                for _m in _o.data.materials:
                    _b=_m.node_tree.nodes.get("Principled BSDF") if _m and _m.use_nodes else None
                    if _b:
                        _b.inputs["Base Color"].default_value=(0.020,0.014,0.013,1)
                        _b.inputs["Roughness"].default_value=1.0
                        if "Specular IOR Level" in _b.inputs: _b.inputs["Specular IOR Level"].default_value=0.05
                print("DARKSEAT",_o.name)
    if arg("cabred","1")=="1":
        for _n,_c in (("CabFill",(1.0,0.060,0.022)),("CabRim",(1.0,0.085,0.032)),("Practical",(1.0,0.070,0.026))):
            _o=bpy.data.objects.get(_n)
            if _o: _o.data.color=_c
    if arg("portal","1")=="1":
        _wg=bpy.data.objects.get("WinGlow")
        if _wg:
            _wg.data.size=0.55; _wg.data.energy=float(arg("portalE","90"))
            _wg.data.color=(0.55,0.78,0.92)
            _wg.location=(0.0,-1.98,0.35)
            _wg.rotation_euler=(Vector((0.0,2.0,0.55))-Vector(_wg.location)).to_track_quat('-Z','Y').to_euler()
    if arg("probelight","0")=="1":
        _pl=bpy.data.lights.new("ProbeL",'POINT'); _pl.energy=2000.0; _pl.color=(0.8,0.9,1.0)
        _po=bpy.data.objects.new("ProbeL",_pl); sc.collection.objects.link(_po)
        _po.location=(0.0,-5.0,0.0); _po.visible_camera=False
    print("WATERPOST ocean_str=%s winglow_E=%s"%(OCEAN.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value, (bpy.data.objects["WinGlow"].data.energy if bpy.data.objects.get("WinGlow") else "none")))
    # the far shape: a mass in the water, no detail, nothing animated
    MASSD=mat("FarMass",(float(arg("mr","0.006")),float(arg("mg","0.010")),float(arg("mb","0.014"))),0.95,0.0,emit=(0.03,0.07,0.08),estr=float(arg("masse","0.0")))
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3,radius=1.0,location=(float(arg('mx','0.9')),float(arg('my','-11.0')),float(arg('mz','-0.9'))))
    _ms=bpy.context.object; _ms.name="FarMass"; _ms.data.materials.append(MASSD)
    _ms.scale=(float(arg('msx','2.6')),float(arg('msy','1.4')),float(arg('msz','1.9')))
    # particulate: a scatter of small motes in the near field
    import random as _r
    _r.seed(int(arg("mseed","7")))
    _me=float(arg("moteE","1.4")); _ma=float(arg("malb","1.0"))
    _mc=(0.60*_ma,0.68*_ma,0.66*_ma); _mec=(0.45*_ma,0.60*_ma,0.60*_ma)
    MOTE=mat("Mote",_mc,0.6,0.0,emit=_mec,estr=_me)
    _LM=[mat("MoteA",_mc,0.6,0.0,emit=_mec,estr=_me*0.10),
         mat("MoteB",_mc,0.6,0.0,emit=_mec,estr=_me*0.30),
         mat("MoteC",_mc,0.6,0.0,emit=_mec,estr=_me*0.65),
         MOTE]
    _ncl=int(arg("mclusters","0"))
    _tot=int(arg("motes","160"))
    _ymin=float(arg('mymin','-4.8')); _ymax=float(arg('mymax','-1.7'))
    _lx=float(arg("wlx","1.6")); _ly=float(arg("wly","-1.98")); _lz=float(arg("wlz","0.95"))
    _cent=[]
    if _ncl>0:
        for _ci in range(_ncl):
            _cent.append((_r.uniform(-1.9,1.9),_r.uniform(_ymin,_ymax),_r.uniform(-1.9,2.0),_r.uniform(0.10,0.40)))
    for i in range(_tot):
        if arg("mnear","0")=="1":
            _ccy=float(arg("cx","0.25")); _y=_r.uniform(_ymin,_ymax)
            _tt=abs(_ccy-_y)/abs(_ccy-(-1.62))
            _x=_ccy+_r.uniform(-0.55,0.55)*_tt
            _z=0.12+_r.uniform(-0.80,1.00)*_tt
        elif _cent:
            _cx,_cy,_cz,_cs=_cent[_r.randrange(len(_cent))]
            _x=_r.gauss(_cx,_cs); _y=_r.gauss(_cy,_cs*1.2); _z=_r.gauss(_cz,_cs)
            _x=max(-2.6,min(2.6,_x)); _z=max(-2.4,min(2.4,_z))
            _y=max(_ymin,min(_ymax,_y))
        else:
            _y=_r.uniform(_ymin,_ymax); _x=_r.uniform(-2.4,2.4); _z=_r.uniform(-2.2,2.4)
        _u=_r.random()
        _s=float(arg("msmin","0.008"))+(float(arg("msmax","0.028"))-float(arg("msmin","0.008")))*_u*_u*_u
        bpy.ops.mesh.primitive_uv_sphere_add(segments=6,ring_count=4,radius=_s,location=(_x,_y,_z))
        _m=bpy.context.object; _m.name="Mote%d"%i
        if float(arg("mstr","0"))>0.0:
            _m.scale=(1.0,float(arg("mstrb","0.45")),float(arg("mstr","2.4")))
            _m.rotation_euler=(0.0,0.0,_r.uniform(-0.35,0.35))
        _d=((_x-_lx)**2+(_y-_ly)**2+(_z-_lz)**2)**0.5
        _k=0.06+0.94*math.exp(-_d/float(arg("mfall","0.85")))
        _m.data.materials.append(_LM[min(3,int(_k*3.999))])
# camera: inside, low, looking at the window
cd=bpy.data.cameras.new("Cam"); cd.lens=float(arg("lens","55" if arg("pov","in")=="out" else "28"))
cam=bpy.data.objects.new("Cam",cd); sc.collection.objects.link(cam); sc.camera=cam
if arg("pov","in")=="out":
    cam.location=(float(arg("cx","0.25")),float(arg("cy","-4.60")),float(arg("cz","0.42")))
    tgt=Vector((float(arg("tx","0.0")),float(arg("ty","-1.90")),float(arg("tz","0.36"))))
else:
    cam.location=(float(arg("incx","0.45")),float(arg("camy","1.78")),float(arg("incz","0.95")))
    tgt=Vector((float(arg("intx","-0.08")),float(arg("inty","-1.55")),float(arg("intz","0.32"))))
cam.rotation_euler=(tgt-cam.location).to_track_quat('-Z','Y').to_euler()
cd.dof.use_dof=True; cd.dof.aperture_fstop=float(arg("fstop","4.0")); cd.dof.focus_distance=(float(arg("focusd","0")) or (tgt-cam.location).length)

w=bpy.data.worlds.new("W"); sc.world=w; w.use_nodes=True
bg=w.node_tree.nodes["Background"]; bg.inputs["Color"].default_value=(float(arg("wcr","0.002")),float(arg("wcg","0.006")),float(arg("wcb","0.010")),1); bg.inputs["Strength"].default_value=float(arg("worldstr","0.02" if arg("water","1")=="1" else "1.0"))
_fr=int(arg("frame","1")); sc.frame_set(_fr)
if arg("anim","0")=="1":
    _t=(_fr-1)/24.0
    cam.location.x=cam.location.x+float(arg("amx","0.012"))*_t
    cam.location.y=cam.location.y+float(arg("amy","-0.030"))*_t
    cam.location.z=cam.location.z+float(arg("amz","0.004"))*_t
    print("ANIM frame",_fr,tuple(round(v,4) for v in cam.location))
sc.render.resolution_x=int(arg("rx","1080")); sc.render.resolution_y=int(arg("ry","1920"))
_bd=arg("border","none")
if _bd!="none":
    sc.render.use_border=True; sc.render.use_crop_to_border=True
    if _bd=="top": sc.render.border_min_y=0.5; sc.render.border_max_y=1.0
    else: sc.render.border_min_y=0.0; sc.render.border_max_y=0.5
    sc.render.border_min_x=0.0; sc.render.border_max_x=1.0
sc.cycles.samples=int(arg("samples","2")); sc.cycles.use_denoising=(arg("dn","1")=="1")
sc.cycles.use_adaptive_sampling=(arg("adap","1")=="1")
sc.cycles.adaptive_threshold=float(arg("adth","0.015"))
sc.cycles.adaptive_min_samples=int(arg("admin","4"))
sc.cycles.denoiser='OPENIMAGEDENOISE'
sc.cycles.sample_clamp_indirect=float(arg("clamp","2.0"))
sc.cycles.sample_clamp_direct=float(arg("clampd","0.0"))
try:
    sc.view_settings.view_transform='Filmic'; sc.view_settings.look='Medium High Contrast'; sc.view_settings.exposure=-0.9
except Exception as e:
    print("VT",e)
sc.cycles.tile_size=256; sc.cycles.use_auto_tile=False
sc.cycles.volume_step_rate=float(arg("vstep","2.0"))
sc.cycles.volume_max_steps=int(arg("vmax","256"))
sc.cycles.volume_preview_step_rate=float(arg("vstep","2.0"))
sc.render.use_persistent_data=(arg("persist","0")=="1")
if arg("mb","0")!="0":
    sc.cycles.max_bounces=int(arg("mb","12")); sc.cycles.diffuse_bounces=2; sc.cycles.glossy_bounces=2
    sc.cycles.transmission_bounces=4; sc.cycles.volume_bounces=1
sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'
if arg("backwall","1")=="1":
    _BW=mat("CabinBackM",(0.010,0.007,0.006),0.9,0.0)
    box("CabinBack",(0.0,float(arg("bwy","2.40")),0.20),(4.0,0.10,4.0),(0,0,0),_BW,0.0)
    print("BACKWALL")
if arg("spillE","0")!="0":
    _sl=bpy.data.lights.new("Spill",'SPOT'); _sl.energy=float(arg("spillE","150")); _sl.color=(1.0,0.10,0.04)
    _sl.spot_size=math.radians(float(arg("spilldeg","75"))); _sl.spot_blend=0.6
    _so=bpy.data.objects.new("Spill",_sl); sc.collection.objects.link(_so)
    _so.location=(0.0,float(arg("spilly","-1.18")),float(arg("spillz","0.12")))
    _so.rotation_euler=(Vector((0.0,-8.0,float(arg("spillz","0.12"))))-_so.location).to_track_quat('-Z','Y').to_euler()
    _so.visible_camera=False
    print("SPILL",arg("spillE","150"))
if arg("fadeframe","0")=="1":
    # A shallow rake from the opening gives the room a visible patch of dwindling daylight.
    dl=bpy.data.lights.new('Window spill','SPOT'); dl.color=(.38,.63,.83); dl.energy=float(arg('spillE','80')); dl.spot_size=math.radians(float(arg('spilldeg','29'))); dl.spot_blend=.60; dl.shadow_soft_size=.075
    ob=bpy.data.objects.new(dl.name,dl); sc.collection.objects.link(ob); ob.location=(-.06,-1.36,.14)
    ob.rotation_euler=(Vector((.96,-.47,-.15))-ob.location).to_track_quat('-Z','Y').to_euler()
    for k in ('SeatBack','Seat'):
        so=bpy.data.objects.get(k)
        if so: so.hide_render=True
    wash=area('Daylight wash',.18,(-.12,-1.30,.29),(.65,.76,-.22),float(arg('bounceE','18')),(.31,.56,.82))
    o=bpy.data.objects.get('ConsoleScreen')
    if o: o.hide_render=True
    for o3 in list(sc.objects):
        if o3.name.startswith('Rib') and o3.type=='MESH':
            for poly in o3.data.polygons: poly.use_smooth=True
        if o3.name in ('Console','Knob'): o3.hide_render=True
    fl=bpy.data.objects.get('Floor')
    if fl:
        steel=fl.data.materials[0].copy(); fl.data.materials[0]=steel
        nt=steel.node_tree; pp=nt.nodes.get('Principled BSDF'); pp.inputs['Roughness'].default_value=.60
        co=nt.nodes.new('ShaderNodeTexCoord'); no=nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=68
        bu=nt.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=.24; bu.inputs['Distance'].default_value=.011
        nt.links.new(co.outputs['Object'],no.inputs['Vector']); nt.links.new(no.outputs['Fac'],bu.inputs['Height']); nt.links.new(bu.outputs['Normal'],pp.inputs['Normal'])
    s0=bpy.data.objects.get('Knob')
    if s0:
        am=s0.data.materials[0].node_tree.nodes.get('Principled BSDF'); am.inputs['Emission Strength'].default_value=.12

import os
first,last=int(arg('first','1')),int(arg('last','168'))
assert 1<=first<=last<=168
out=arg('out','frames'); os.makedirs(out,exist_ok=True)
beam=bpy.data.lights['SeaBeam']; interior=bpy.data.lights['Window spill']; wash=bpy.data.lights['Daylight wash']; spill=bpy.data.lights.get('Spill')
lights=[o for o in (beam,interior,wash,spill) if o is not None]
powers=[o.energy for o in lights]; angles={o.name:o.spot_size for o in (beam,interior,spill) if o is not None}
sc.render.image_settings.file_format='PNG'
sc.render.fps=24
for f in range(first,last+1):
    t=(f-1)/167
    k=min(1,max(0,(t-.045)/.89)); decay=1-(k*k*(3-2*k))
    sc.frame_set(f)
    for l,e in zip(lights,powers): l.energy=e*(.0012+.9988*decay)
    for l in (beam,interior,spill):
        if l is not None: l.spot_size=angles[l.name]*(.55+.45*decay)
    sc.render.filepath=os.path.join(out,f'f{f:04}.png'); bpy.ops.render.render(write_still=True)
