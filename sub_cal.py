import bpy, bmesh, math, sys
from mathutils import Vector
def arg(n,d=None):
    for a in sys.argv:
        if a.startswith(n+"="): return a.split("=",1)[1]
    return d
sys.argv += """shoulder=0 pov=out dn=1 exthull=1 noglass=1 floor=0 garmat=1 gcz=-0.010 gcb=-0.40 mseed=21 chx=0.070 chy=-1.15 chz=-1.540 cabfill=0.02 pE=12 rimring=0 rimflood=0 rimE=0 fkE=235 fkx=-0.62 fky=-1.25 fkz=0.22 ftx=0.070 fty=-1.22 ftz=0.18 lens=40 fstop=1.4 wlE=0 wlx=0.0 wly=-1.75 wlz=0.12 mclusters=0 mnear=1 moteE=0.0 malb=0.10 mfall=1.1 mymin=-3.10 mymax=-1.90 worldstr=0.06 eplE=10 egE=1.0 wgs=24 ehm=0.55 ehgs=2.0 ehgx=-2.8 ehgy=-3.0 ehgz=0.9 ehrg=0.75 ehsp=0.10 winglow=2454 ehgE=723 motes=6 msmin=0.012 msmax=0.030 mstr=2.0 dens=0.60 cx=-0.38 cy=-3.65 cz=0.12 tx=0.0 ty=-1.62 tz=0.12""".split()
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
SCREEN=mat("Screen",(0.02,0.05,0.06),0.25,0.0,emit=(0.10,0.55,0.60),estr=2.2)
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
    _vol.inputs["Anisotropy"].default_value=0.65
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
    cam.location=(0.45,float(arg("camy","1.78")),0.95)
    tgt=Vector((-0.08,-1.55,0.32))
cam.rotation_euler=(tgt-cam.location).to_track_quat('-Z','Y').to_euler()
cd.dof.use_dof=True; cd.dof.aperture_fstop=float(arg("fstop","4.0")); cd.dof.focus_distance=(tgt-cam.location).length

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
bpy.ops.wm.save_as_mainfile(filepath="/tmp/sub_v1.blend"); print("SUB BUILT")
if arg("shoulder","1")=="1":
    try:
        with bpy.data.libraries.load(arg("charfile","/tmp/take59.blend"), link=False) as (df,dt):
            dt.objects=[n for n in df.objects if 'eric' in n.lower()]
        for o in dt.objects:
            if o: sc.collection.objects.link(o)
        roots=[o for o in dt.objects if o and o.parent is None]
        print("SHROOTS",[(o.name,o.type,tuple(round(v,2) for v in o.dimensions)) for o in roots])
        root=roots[0]
        root.scale=(root.scale.x*1.0,root.scale.y*1.0,root.scale.z*1.0)
        root.rotation_mode='XYZ'
        root.rotation_euler=(0,0,math.radians(178))
        from bpy_extras.object_utils import world_to_camera_view
        bpy.context.view_layer.update()
        best=None
        for gx in [0.2,0.35,0.5,0.65,0.8,0.95,1.1,1.3,1.5]:
            for gy in [0.3,0.45,0.6,0.75,0.9,1.05,1.2,1.4]:
                for gz in [-1.5,-1.35,-1.2,-1.05,-0.9,-0.75,-0.6,-0.45,-0.3]:
                    P=Vector((gx,gy,gz+1.70))
                    n=world_to_camera_view(sc,cam,P)
                    if n.z<=0: continue
                    d=(n.x-0.40)**2+(n.y-0.20)**2
                    if best is None or d<best[0]: best=(d,gx,gy,gz,n.x,n.y,n.z)
        if arg("pov","in")=="out":
            best=(0.0,float(arg("chx","0.0")),float(arg("chy","-1.20")),float(arg("chz","-1.30")),0,0,0)
            root.rotation_mode='XYZ'
            root.rotation_euler=(math.radians(float(arg("chrotx","0"))),0,math.radians(float(arg("chrot","178"))))
        if best is None: best=(9,0.85,1.25,-0.55,0,0,0)
        print("SHPLACE best d=%.3f x=%.2f y=%.2f z=%.2f ndc=(%.2f,%.2f) dep=%.2f"%best)
        root.location=(best[1],best[2],best[3])
        bpy.context.view_layer.update()
        if arg("hcenter","1")=="1":
            _me=None
            for _o2 in dt.objects:
                if _o2 and _o2.type=='MESH': _me=_o2
            if _me:
                _tgx=float(arg("chx","0.0")); _tgy=float(arg("chy","-1.20")); _tgz=arg("hcz","keep")
                _ex=_ey=_dz=9.0
                for _it in range(int(arg("hiter","12"))):
                    bpy.context.view_layer.update()
                    _dgx=bpy.context.evaluated_depsgraph_get()
                    _oe2=_me.evaluated_get(_dgx)
                    _vs2=[_me.matrix_world@v.co for v in _oe2.data.vertices]
                    _zt=max(v.z for v in _vs2)
                    _tp=[v for v in _vs2 if v.z>_zt-0.20]
                    _hc2=sum(_tp,Vector())/len(_tp)
                    if _it==0: print("HCENTER from (%.3f,%.3f,%.3f) to (%.3f,%.3f,%s)"%(_hc2.x,_hc2.y,_hc2.z,_tgx,_tgy,_tgz))
                    _ex=_tgx-_hc2.x; _ey=_tgy-_hc2.y
                    _dz=0.0 if _tgz=="keep" else float(_tgz)-_hc2.z
                    if abs(_ex)<0.004 and abs(_ey)<0.004 and abs(_dz)<0.004: break
                    root.location.x+=_ex; root.location.y+=_ey; root.location.z+=_dz
                bpy.context.view_layer.update()
                print("HCENTER end err=(%.3f,%.3f,%.3f) it=%d"%(_ex,_ey,_dz,_it))
                print("HCEND",_me.name,"mw",tuple(round(v,3) for v in _me.matrix_world.translation),"hc",tuple(round(v,3) for v in _hc2),"par",(_me.parent.name if _me.parent else None))

        _armd=float(arg("armd","0"))
        if _armd>0.0:
            _armob=[o for o in dt.objects if o and o.type=='ARMATURE']
            if _armob:
                _ao=_armob[0]
                _fad=float(arg("farmd","0"))
                for _bn,_sg in (("rig:LeftArm",-1.0),("rig:RightArm",1.0)):
                    _pb=_ao.pose.bones.get(_bn)
                    if _pb:
                        _pb.rotation_mode='XYZ'
                        _pb.rotation_euler=(0,0,math.radians(_armd*_sg))
                for _bn,_sg in (("rig:LeftForeArm",-1.0),("rig:RightForeArm",1.0)):
                    _pb=_ao.pose.bones.get(_bn)
                    if _pb and _fad>0.0:
                        _pb.rotation_mode='XYZ'
                        _pb.rotation_euler=(0,0,math.radians(_fad*_sg))
                bpy.context.view_layer.update()
                print("ARMPOSE armd=%.0f farmd=%.0f"%(_armd,_fad))
        from bpy_extras.object_utils import world_to_camera_view
        dgv=bpy.context.evaluated_depsgraph_get()
        for o in dt.objects:
            if o and o.type=='MESH':
                oe=o.evaluated_get(dgv)
                vs=[oe.matrix_world@v.co for v in oe.data.vertices]
                zs=[v.z for v in vs]
                top=[v for v in vs if v.z>max(zs)-0.20]
                cen=Vector((sum(v.x for v in top)/len(top),sum(v.y for v in top)/len(top),sum(v.z for v in top)/len(top)))
                ndc=world_to_camera_view(sc,cam,cen)
                print("HEADNDC",o.name,"z=%.2f"%max(zs),"frame=(%.2f,%.2f)"%(ndc.x,ndc.y),"indepth=%.2f"%ndc.z)
    except Exception as e:
        print("SHOULDERFAIL",e)

# head position for geometry work
for _o in bpy.data.objects:
    if _o.type=='MESH' and 'eric' in _o.name.lower():
        _bb=[_o.matrix_world@Vector(c) for c in _o.bound_box]
        _ctr=sum(_bb,Vector())/8.0
        print("HEADBBOX",_o.name,tuple(round(v,2) for v in _ctr))
        break
if arg("savedeep","0")=="1":
    bpy.ops.wm.save_as_mainfile(filepath="/tmp/sub_v1_full.blend"); print("SAVEDFULL")

_cs_lo=float(arg("chsat","0.0"))
if _cs_lo>0:
    for _mn in [m.name for m in bpy.data.materials if m.name.lower().startswith("rp_")]:
        _m=bpy.data.materials[_mn]
        if not _m.use_nodes: continue
        _nt=_m.node_tree; _b=_nt.nodes.get("Principled BSDF")
        if not _b: continue
        _bc=_b.inputs["Base Color"]
        if not _bc.is_linked: continue
        _src=_bc.links[0].from_socket
        _hsv=_nt.nodes.new("ShaderNodeHueSaturation")
        _rp3=_nt.nodes.new("ShaderNodeValToRGB")
        _rp3.color_ramp.elements[0].position=float(arg("chspos","0.08"))
        _rp3.color_ramp.elements[0].color=(_cs_lo,_cs_lo,_cs_lo,1)
        _rp3.color_ramp.elements[1].position=float(arg("chspos2","0.30"))
        _rp3.color_ramp.elements[1].color=(1,1,1,1)
        _mx3=_nt.nodes.new("ShaderNodeMixRGB"); _mx3.blend_type='MULTIPLY'
        _mx3.inputs["Fac"].default_value=1.0
        _nt.links.new(_src,_hsv.inputs["Color"])
        _nt.links.new(_hsv.outputs["Color"],_mx3.inputs["Color1"])
        _nt.links.new(_hsv.outputs["Color"],_bc)
        print("CHSAT",_mn,_cs_lo)
_cr_hi=float(arg("chroll","0.0"))
if _cr_hi>0:
    for _mn in [m.name for m in bpy.data.materials if m.name.lower().startswith("rp_")]:
        _m=bpy.data.materials[_mn]
        if not _m.use_nodes: continue
        _nt=_m.node_tree; _b=_nt.nodes.get("Principled BSDF")
        if not _b: continue
        _bc=_b.inputs["Base Color"]
        if not _bc.is_linked: continue
        _src=_bc.links[0].from_socket
        _bw=_nt.nodes.new("ShaderNodeRGBToBW")
        _rp2=_nt.nodes.new("ShaderNodeValToRGB")
        _rp2.color_ramp.elements[0].position=float(arg("chrpos","0.55"))
        _rp2.color_ramp.elements[0].color=(1,1,1,1)
        _rp2.color_ramp.elements[1].position=float(arg("chrpos2","0.85"))
        _rp2.color_ramp.elements[1].color=(_cr_hi,_cr_hi,_cr_hi,1)
        _mx2=_nt.nodes.new("ShaderNodeMixRGB"); _mx2.blend_type='MULTIPLY'
        _mx2.inputs["Fac"].default_value=1.0
        _nt.links.new(_src,_bw.inputs[0])
        _nt.links.new(_bw.outputs[0],_rp2.inputs["Fac"])
        _nt.links.new(_src,_mx2.inputs["Color1"])
        _nt.links.new(_rp2.outputs["Color"],_mx2.inputs["Color2"])
        _nt.links.new(_mx2.outputs[0],_bc)
        print("CHROLL",_mn,_cr_hi)
_cm=float(arg("chmul","1.0"))
if _cm!=1.0:
    for _mn in [m.name for m in bpy.data.materials if m.name.lower().startswith("rp_")]:
        _m=bpy.data.materials[_mn]
        if not _m.use_nodes: continue
        _nt=_m.node_tree; _b=_nt.nodes.get("Principled BSDF")
        if not _b: continue
        _bc=_b.inputs["Base Color"]
        if _bc.is_linked:
            _src=_bc.links[0].from_socket
            _mx=_nt.nodes.new("ShaderNodeMixRGB"); _mx.blend_type='MULTIPLY'
            _mx.inputs["Fac"].default_value=1.0
            _mx.inputs["Color2"].default_value=(_cm,_cm,_cm,1)
            _nt.links.new(_src,_mx.inputs["Color1"]); _nt.links.new(_mx.outputs[0],_bc)
        else:
            _c=_bc.default_value; _bc.default_value=(_c[0]*_cm,_c[1]*_cm,_c[2]*_cm,1)
        print("CHMUL",_mn,_cm)
_tz=float(arg("torz","999"))
if _tz<900:
    _tm=float(arg("torm","0.07")); _tfe=float(arg("tfe","0.04"))
    for _mn in [m.name for m in bpy.data.materials if m.name.lower().startswith("rp_")]:
        _m=bpy.data.materials[_mn]
        if not _m.use_nodes: continue
        _nt=_m.node_tree; _b=_nt.nodes.get("Principled BSDF")
        if not _b: continue
        _bc=_b.inputs["Base Color"]
        _src=_bc.links[0].from_socket if _bc.is_linked else None
        _geo=_nt.nodes.new("ShaderNodeNewGeometry")
        _sep=_nt.nodes.new("ShaderNodeSeparateXYZ")
        _mr=_nt.nodes.new("ShaderNodeMapRange"); _mr.clamp=True
        _mr.inputs["From Min"].default_value=_tz
        _mr.inputs["From Max"].default_value=_tz+_tfe
        _mr.inputs["To Min"].default_value=0.0
        _mr.inputs["To Max"].default_value=1.0
        _rp=_nt.nodes.new("ShaderNodeValToRGB")
        _rp.color_ramp.elements[0].position=0.0
        _rp.color_ramp.elements[0].color=(_tm,_tm,_tm,1)
        _rp.color_ramp.elements[1].position=1.0
        _rp.color_ramp.elements[1].color=(1,1,1,1)
        _nt.links.new(_geo.outputs["Position"],_sep.inputs[0])
        _nt.links.new(_sep.outputs["Z"],_mr.inputs["Value"])
        _nt.links.new(_mr.outputs["Result"],_rp.inputs["Fac"])
        _mx=_nt.nodes.new("ShaderNodeMixRGB"); _mx.blend_type='MULTIPLY'; _mx.inputs["Fac"].default_value=1.0
        if _src: _nt.links.new(_src,_mx.inputs["Color1"])
        else: _mx.inputs["Color1"].default_value=_bc.default_value[:]
        _nt.links.new(_rp.outputs["Color"],_mx.inputs["Color2"])
        _nt.links.new(_mx.outputs[0],_bc)
        print("TORSO",_mn,_tz,_tm)
_wfr=float(arg("wfr","-1"))
if _wfr>=0:
    for _o in bpy.data.objects:
        if _o.name.startswith("WinFrame") or _o.name.startswith("Window") or _o.name.startswith("Bulkhead"):
            for _sl in _o.material_slots:
                _m=_sl.material
                if _m and _m.use_nodes and "glass" not in _m.name.lower():
                    _b=_m.node_tree.nodes.get("Principled BSDF")
                    if _b:
                        _b.inputs["Roughness"].default_value=_wfr
                        print("WFR",_o.name,_m.name,_wfr)
if arg("noglass","0")=="1":
    for _o in list(bpy.data.objects):
        if _o.type=='MESH' and any(_sl.material and "glass" in _sl.material.name.lower() for _sl in _o.material_slots):
            _o.hide_render=True; print("NOGLASS",_o.name)
if arg("pov","in")=="out" and arg("facekey","1")=="1":
    _fk=area("FaceKey",float(arg("fksize","0.22")),(float(arg("fkx","-0.55")),float(arg("fky","-1.72")),float(arg("fkz","0.72"))),
             (float(arg("ftx","0.0")),float(arg("fty","-1.12")),float(arg("ftz","0.42"))),float(arg("fkE","40")),(1.0,0.075,0.028))
    print("FACEKEY",arg("fkE","40"))

# ---- exterior: hide things that never belong in this frame
if arg("pov","in")=="out":
    if arg("seat","1")=="0":
        for _o in list(bpy.data.objects):
            if _o.type=='MESH' and _o.name.lower().startswith("seat"):
                _o.hide_render=True; print("HIDESEAT",_o.name)
    if arg("ring2","1")=="0":
        _o=bpy.data.objects.get("WinFrame2")
        if _o: _o.hide_render=True; print("HIDERING2")
    _hu=float(arg("headup","0")); _hy=float(arg("headyaw","0")); _hr=float(arg("headroll","0"))
    if _hu or _hy or _hr:
        for _o in bpy.data.objects:
            if _o.type=='ARMATURE':
                _pb=_o.pose.bones.get("head")
                if _pb:
                    _pb.rotation_mode='XYZ'
                    _pb.rotation_euler=(math.radians(_hu),math.radians(_hy),math.radians(_hr))
                    bpy.context.view_layer.update()
                    print("HEADROT",_hu,_hy,_hr)
if arg("backwall","1")=="1":
    _BW=mat("CabinBackM",(0.010,0.007,0.006),0.9,0.0)
    box("CabinBack",(0.0,float(arg("bwy","2.40")),0.20),(4.0,0.10,4.0),(0,0,0),_BW,0.0)
    print("BACKWALL")
# ---- lit rim of the porthole
if arg("rimring","0")=="1":
    bpy.ops.mesh.primitive_torus_add(major_radius=float(arg("rimr","0.335")),minor_radius=float(arg("rimthick","0.014")),
        location=(0.0,float(arg("rimy","-1.415")),float(arg("rimz","0.12"))),major_segments=64,minor_segments=12,
        rotation=(math.radians(90),0,0))
    _ro=bpy.context.object; _ro.name="RimGlow"
    _RM=mat("RimGlow",(0.02,0.005,0.003),0.6,0.0,emit=(float(arg("rimcr","0.95")),float(arg("rimcg","0.13")),float(arg("rimcb","0.05"))),estr=float(arg("rimE","3.0")))
    _ro.data.materials.append(_RM)
    print("RIMGLOW",arg("rimE","3.0"))
if arg("wlE","0")!="0":
    _wl=bpy.data.lights.new("WaterLamp",'SPOT'); _wl.energy=float(arg("wlE","3000")); _wl.color=(0.55,0.78,1.0)
    _wl.spot_size=math.radians(float(arg("wldeg","55"))); _wl.spot_blend=0.5
    _wo=bpy.data.objects.new("WaterLamp",_wl); sc.collection.objects.link(_wo)
    _wo.location=(float(arg("wlx","-2.2")),float(arg("wly","-3.4")),float(arg("wlz","0.9")))
    _wo.rotation_euler=(Vector((float(arg("wlx2","0.8")),float(arg("wly2","-1.9")),float(arg("wlz2","0.1"))))-_wo.location).to_track_quat('-Z','Y').to_euler()
    _wo.visible_camera=False
    print("WATERLAMP",arg("wlE","3000"))
if arg("spillE","0")!="0":
    _sl=bpy.data.lights.new("Spill",'SPOT'); _sl.energy=float(arg("spillE","150")); _sl.color=(1.0,0.10,0.04)
    _sl.spot_size=math.radians(float(arg("spilldeg","75"))); _sl.spot_blend=0.6
    _so=bpy.data.objects.new("Spill",_sl); sc.collection.objects.link(_so)
    _so.location=(0.0,float(arg("spilly","-1.18")),float(arg("spillz","0.12")))
    _so.rotation_euler=(Vector((0.0,-8.0,float(arg("spillz","0.12"))))-_so.location).to_track_quat('-Z','Y').to_euler()
    _so.visible_camera=False
    print("SPILL",arg("spillE","150"))
if arg("fillE","0")!="0":
    _hf=area("HullFill",float(arg("fillsize","4.0")),(float(arg("fillx","0.0")),float(arg("filly","-3.8")),float(arg("fillz","0.2"))),
             (0.0,-1.90,float(arg("fillz","0.2"))),float(arg("fillE","25")),(0.32,0.55,0.78))
    print("HULLFILL",arg("fillE","25"))
if arg("rimflood","0")=="1":
    _rf=area("RimFlood",float(arg("rfsize","0.55")),(float(arg("rfx","0.0")),float(arg("rfy","-1.98")),float(arg("rfz","0.12"))),
             (0.0,-1.56,0.12),float(arg("rfE","15")),(1.0,0.16,0.06))
    print("RIMFLOOD",arg("rfE","15"))
if arg("rimlight","0")=="1":
    _rl=area("RimLight",float(arg("rlsize","0.30")),(float(arg("rlx","0.0")),float(arg("rly","-1.28")),float(arg("rlz","0.12"))),
             (0.0,-1.50,0.12),float(arg("rlE","40")),(1.0,0.12,0.05))
    print("RIMLIGHT",arg("rlE","40"))
if arg("bandy","")!="":
    _a,_b=arg("bandy","").split("-")
    sc.render.use_border=True; sc.render.use_crop_to_border=True
    sc.render.border_min_x=0.0; sc.render.border_max_x=1.0
    sc.render.border_min_y=float(_a); sc.render.border_max_y=float(_b)
    print("BAND",_a,_b)
if arg("hullsurf","0")=="1":
    _HM=mat("BossSteel",(0.012,0.013,0.015),0.42,0.75)
    _bx=0.0; _bz=float(arg("bossz","0.12")); _by=float(arg("bossy","-1.90"))
    if arg("hullboss","0")=="0":
        _br=0.0; _bd=0.0
    _br=float(arg("bossr","0.56")); _bd=float(arg("bossd","0.13"))
    if _br>0.0:
        _ri=float(arg("bossri","0.44")); _ro=float(arg("bossro","0.58"))
        _y0=float(arg("bossy0","-1.90")); _y1=float(arg("bossy1","-1.62"))
        _NN=64; _vv=[]; _ff=[]
        for _yy in (_y0,_y1):
            for _j in range(_NN):
                _a=2.0*math.pi*_j/_NN
                _vv.append((_ro*math.cos(_a),_yy,_bz+_ro*math.sin(_a)))
            for _j in range(_NN):
                _a=2.0*math.pi*_j/_NN
                _vv.append((_ri*math.cos(_a),_yy,_bz+_ri*math.sin(_a)))
        # index layout: 0..NN-1 outer@y0, NN..2NN-1 outer@y1, 2NN..3NN-1 inner@y0, 3NN..4NN-1 inner@y1
        for _j in range(_NN):
            _k=(_j+1)%_NN
            _ff.append((_j,2*_NN+_j,2*_NN+_k,_k))            # front annulus face
            _ff.append((_NN+_j,_NN+_k,3*_NN+_k,3*_NN+_j))    # inner wall
        _me2=bpy.data.meshes.new("HullSleeve"); _me2.from_pydata(_vv,[],_ff); _me2.update()
        _bo=bpy.data.objects.new("HullSleeve",_me2); sc.collection.objects.link(_bo); _bo.data.materials.append(_HM)
        print("SLEEVE ri=%.2f ro=%.2f y0=%.2f y1=%.2f"%(_ri,_ro,_y0,_y1))
    if False:
        bpy.ops.mesh.primitive_torus_add(major_radius=_br+_bd*0.7,minor_radius=float(arg("bossrim","0.030")),location=(_bx,_by-_bd*1.35,_bz),major_segments=64,minor_segments=10,rotation=(math.radians(90),0,0))
        _br2=bpy.context.object; _br2.name="HullBossRim"; _br2.data.materials.append(_HM)
    # plate seams across the hull face
    _SM=mat("PlateSeam",(0.014,0.015,0.017),0.62,0.30)
    for _i,_zz in enumerate([-0.95,-0.62,0.80,1.10]):
        bpy.ops.mesh.primitive_cube_add(size=1.0,location=(0.0,_by+0.012,_zz))
        _c=bpy.context.object; _c.name="SeamH%d"%_i; _c.scale=(2.4,0.030,0.040); _c.data.materials.append(_SM)
    for _i,_xx in enumerate([-0.86,0.86]):
        bpy.ops.mesh.primitive_cube_add(size=1.0,location=(_xx,_by+0.012,0.12))
        _c=bpy.context.object; _c.name="SeamV%d"%_i; _c.scale=(0.040,0.030,2.4); _c.data.materials.append(_SM)
    # grazing light along the hull face so the boss throws a shadow
    if arg("hglE","0")!="0":
        _hg=bpy.data.lights.new("HullGraze",'SPOT'); _hg.energy=float(arg("hglE","60")); _hg.color=(0.42,0.60,0.75)
        _hg.spot_size=math.radians(float(arg("hglDeg","40"))); _hg.spot_blend=0.7
        _ho=bpy.data.objects.new("HullGraze",_hg); sc.collection.objects.link(_ho)
        _ho.location=(float(arg("hglx","-1.10")),float(arg("hgly","-2.30")),float(arg("hglz","-0.55")))
        _ho.rotation_euler=(Vector((0.0,-1.88,0.10))-_ho.location).to_track_quat('-Z','Y').to_euler()
        _ho.visible_camera=False
    # give the hull plate real surface: noise bump + rough variation
    for _o in bpy.data.objects:
        if _o.type=='MESH' and _o.name in ("Hull","Bulkhead"):
            for _sl in _o.material_slots:
                _m=_sl.material
                if not _m or not _m.use_nodes: continue
                _nt=_m.node_tree; _b=_nt.nodes.get("Principled BSDF")
                if not _b: continue
                _nz=_nt.nodes.new("ShaderNodeTexNoise"); _nz.inputs["Scale"].default_value=float(arg("hscale","34.0"))
                _nz.inputs["Detail"].default_value=6.0
                _bp=_nt.nodes.new("ShaderNodeBump"); _bp.inputs["Strength"].default_value=float(arg("hbump","0.35"))
                _bp.inputs["Distance"].default_value=0.02
                _nt.links.new(_nz.outputs["Fac"],_bp.inputs["Height"])
                _nt.links.new(_bp.outputs["Normal"],_b.inputs["Normal"])
                _b.inputs["Roughness"].default_value=float(arg("hrough","0.60"))
                _bc2=_b.inputs["Base Color"]
                if not _bc2.is_linked: _bc2.default_value=(float(arg("hcr","0.009")),float(arg("hcg","0.010")),float(arg("hcb","0.012")),1.0)
                try: _b.inputs["Metallic"].default_value=float(arg("hmetal","0.65"))
                except Exception: pass
                print("HULLSURF",_o.name,_m.name)
    if arg("hrivets","0")!="0":
        _RMV=mat("Rivet",(0.030,0.032,0.036),0.35,0.85)
        _n=int(arg("hrn","26")); _rr=float(arg("hrr","0.72"))
        for _i in range(_n):
            _a=2.0*math.pi*_i/_n
            bpy.ops.mesh.primitive_uv_sphere_add(segments=10,ring_count=6,radius=float(arg("hrsize","0.018")),
                location=(_rr*math.cos(_a),float(arg("bossy0","-1.90"))-0.012,_bz+_rr*math.sin(_a)))
            _vo=bpy.context.object; _vo.name="Rivet%d"%_i; _vo.data.materials.append(_RMV)
        # raised weld ring just outside the rivets
        bpy.ops.mesh.primitive_torus_add(major_radius=float(arg("hweldr","0.95")),minor_radius=float(arg("hweldt","0.016")),
            location=(0.0,float(arg("bossy0","-1.90"))-0.010,_bz),major_segments=72,minor_segments=8,rotation=(math.radians(90),0,0))
        _wo2=bpy.context.object; _wo2.name="WeldRing"; _wo2.data.materials.append(_RMV)
        print("RIVETS %d r=%.2f" % (_n,_rr))
    print("HULLBOSS r=%.2f d=%.2f" % (_br,_bd))
if arg("exthull","0")=="1":
    _EY=float(arg("ehy","-1.62")); _EZ=0.12; _RH=float(arg("ehr","1.90")); _yc=_EY+_RH
    for _o in list(bpy.data.objects):
        if _o.name.startswith(("Hull","Rib","Bulkhead","WinFrame","Window","RimGlow","Seam","ExtHull","ExtSleeve","ExtBolt","ExtGlow")):
            _o.hide_render=True
    bpy.ops.mesh.primitive_cylinder_add(vertices=160,radius=_RH,depth=3.4,location=(0.0,_yc,_EZ),rotation=(0.0,math.radians(90),0.0))
    _sh=bpy.context.object; _sh.name="ExtHull"
    _sh.data.materials.append(mat("ExtHullPaint",(float(arg("ehcr","0.055")),float(arg("ehcg","0.062")),float(arg("ehcb","0.070"))),float(arg("ehrg","0.75")),float(arg("ehm","0.30"))))
    for _sn in ("Specular IOR Level","Specular"):
        _hb0=_sh.data.materials[0].node_tree.nodes.get("Principled BSDF")
        if _hb0 and _sn in _hb0.inputs: _hb0.inputs[_sn].default_value=float(arg("ehsp","0.10"))
    bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=float(arg("ehr2","0.205")),depth=1.6,location=(0.0,_EY,_EZ),rotation=(math.radians(90),0.0,0.0))
    _cut=bpy.context.object; _cut.name="ExtHullCut"
    _md=_sh.modifiers.new("cut",'BOOLEAN'); _md.operation='DIFFERENCE'; _md.solver='EXACT'; _md.object=_cut
    bpy.context.view_layer.objects.active=_sh; _sh.select_set(True)
    bpy.ops.object.modifier_apply(modifier="cut")
    bpy.data.objects.remove(_cut,do_unlink=True)
    for _p in _sh.data.polygons: _p.use_smooth=True
    print("EXTHULL shell r=%.2f near y=%.2f faces=%d"%(_RH,_EY,len(_sh.data.polygons)))
    _nt=_sh.data.materials[0].node_tree; _b=_nt.nodes.get("Principled BSDF")
    _tc=_nt.nodes.new("ShaderNodeTexCoord")
    _n1=_nt.nodes.new("ShaderNodeTexNoise"); _n1.inputs["Scale"].default_value=float(arg("ehs","55.0"))
    _n1.inputs["Detail"].default_value=12.0; _n1.inputs["Roughness"].default_value=0.75
    _b1=_nt.nodes.new("ShaderNodeBump"); _b1.inputs["Strength"].default_value=float(arg("ehb","0.55")); _b1.inputs["Distance"].default_value=0.008
    _nt.links.new(_tc.outputs["Object"],_n1.inputs["Vector"])
    _nt.links.new(_n1.outputs["Fac"],_b1.inputs["Height"])
    _n2=_nt.nodes.new("ShaderNodeTexNoise"); _n2.inputs["Scale"].default_value=float(arg("ehs2","5.0")); _n2.inputs["Detail"].default_value=6.0
    _b2=_nt.nodes.new("ShaderNodeBump"); _b2.inputs["Strength"].default_value=float(arg("ehb2","0.40")); _b2.inputs["Distance"].default_value=0.05
    _nt.links.new(_tc.outputs["Object"],_n2.inputs["Vector"])
    _nt.links.new(_n2.outputs["Fac"],_b2.inputs["Height"])
    _nt.links.new(_b1.outputs["Normal"],_b2.inputs["Normal"])
    _nt.links.new(_b2.outputs["Normal"],_b.inputs["Normal"])
    _rmp=_nt.nodes.new("ShaderNodeMapRange")
    _rmp.inputs["From Min"].default_value=0.30; _rmp.inputs["From Max"].default_value=0.72
    _rmp.inputs["To Min"].default_value=float(arg("ehrg2","0.30")); _rmp.inputs["To Max"].default_value=float(arg("ehrg3","0.85"))
    _nt.links.new(_n2.outputs["Fac"],_rmp.inputs["Value"])
    _nt.links.new(_rmp.outputs["Result"],_b.inputs["Roughness"])
    _map=_nt.nodes.new("ShaderNodeMapping")
    _map.inputs["Scale"].default_value=(float(arg("ehsx","7.0")),float(arg("ehsy","0.6")),float(arg("ehsz","0.30")))
    _nt.links.new(_tc.outputs["Object"],_map.inputs["Vector"])
    _n3=_nt.nodes.new("ShaderNodeTexNoise"); _n3.inputs["Scale"].default_value=1.0; _n3.inputs["Detail"].default_value=5.0
    _nt.links.new(_map.outputs["Vector"],_n3.inputs["Vector"])
    _cm=_nt.nodes.new("ShaderNodeMixRGB"); _cm.blend_type='MULTIPLY'; _cm.inputs["Fac"].default_value=float(arg("ehstr","0.70"))
    _cm.inputs["Color1"].default_value=(float(arg("ehcr","0.055")),float(arg("ehcg","0.062")),float(arg("ehcb","0.070")),1.0)
    _nt.links.new(_n3.outputs["Fac"],_cm.inputs["Color2"])
    _nt.links.new(_cm.outputs["Color"],_b.inputs["Base Color"])
    _ri=float(arg("esri","0.185")); _ro=float(arg("esro","0.285")); _y0=float(arg("esy0","-1.760")); _y1=float(arg("esy1","-1.480"))
    _NN=72; _vv=[]; _ff=[]
    for _yy in (_y0,_y1):
        for _j in range(_NN):
            _a=2.0*math.pi*_j/_NN; _vv.append((_ro*math.cos(_a),_yy,_EZ+_ro*math.sin(_a)))
        for _j in range(_NN):
            _a=2.0*math.pi*_j/_NN; _vv.append((_ri*math.cos(_a),_yy,_EZ+_ri*math.sin(_a)))
    for _j in range(_NN):
        _k=(_j+1)%_NN
        _ff.append((_j,2*_NN+_j,2*_NN+_k,_k))
        _ff.append((_NN+_j,_NN+_k,3*_NN+_k,3*_NN+_j))
    _me2=bpy.data.meshes.new("ExtSleeve"); _me2.from_pydata(_vv,[],_ff); _me2.update()
    _bo=bpy.data.objects.new("ExtSleeve",_me2); sc.collection.objects.link(_bo)
    _bo.data.materials.append(mat("SleeveSteel",(0.035,0.037,0.042),0.34,0.85))
    for _p in _bo.data.polygons: _p.use_smooth=True
    _BM=mat("BoltSteel",(0.030,0.032,0.036),0.32,0.88)
    _nb=int(arg("ebn","16")); _ebr=float(arg("ebr","0.235")); _eby=float(arg("eby","-1.772"))
    for _i in range(_nb):
        _a=2.0*math.pi*_i/_nb
        bpy.ops.mesh.primitive_cylinder_add(vertices=12,radius=0.017,depth=0.050,location=(_ebr*math.cos(_a),_eby,_EZ+_ebr*math.sin(_a)),rotation=(math.radians(90),0.0,0.0))
        _bb=bpy.context.object; _bb.name="ExtBolt%d"%_i; _bb.data.materials.append(_BM)
    bpy.ops.mesh.primitive_torus_add(major_radius=_ro+0.012,minor_radius=0.016,location=(0.0,_y0+0.010,_EZ),major_segments=72,minor_segments=10,rotation=(math.radians(90),0.0,0.0))
    _wg=bpy.context.object; _wg.name="ExtWeld"; _wg.data.materials.append(_BM)
    bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=0.190,depth=0.022,location=(0.0,float(arg("egy","-1.600")),_EZ),rotation=(math.radians(90),0.0,0.0))
    _gl=bpy.context.object; _gl.name="ExtGlass"; _gl.data.materials.append(GLASS)
    if arg("noglass","0")=="1": _gl.hide_render=True
    bpy.ops.mesh.primitive_torus_add(major_radius=float(arg("egr","0.170")),minor_radius=0.011,location=(0.0,float(arg("egyy","-1.548")),_EZ),major_segments=64,minor_segments=10,rotation=(math.radians(90),0.0,0.0))
    _gg=bpy.context.object; _gg.name="ExtGlow"
    _gg.data.materials.append(mat("ExtGlowM",(0.02,0.005,0.003),0.6,0.0,emit=(0.95,0.13,0.05),estr=float(arg("egE","4.0"))))
    if float(arg("eplE","45"))>0.0:
        _pl=bpy.data.lights.new("ExtSpill",'POINT'); _pl.energy=float(arg("eplE","45")); _pl.color=(1.0,0.10,0.04); _pl.shadow_soft_size=0.03
        _po=bpy.data.objects.new("ExtSpill",_pl); sc.collection.objects.link(_po)
        _po.location=(0.0,float(arg("eplY","-1.700")),_EZ); _po.visible_camera=False
    if float(arg("ehgE","30"))>0.0:
        _go=area("ExtGraze",float(arg("ehgs","1.6")),(float(arg("ehgx","-1.60")),float(arg("ehgy","-3.40")),float(arg("ehgz","-1.60"))),
                 (0.0,_EY-0.02,_EZ),float(arg("ehgE","30")),(float(arg("ehgr","0.35")),float(arg("ehgg","0.55")),float(arg("ehgb","0.80"))))
        _go.visible_camera=False
    if arg("ehseam","1")=="1":
        _SM2=mat("ExtSeam",(0.050,0.055,0.062),0.55,0.60)
        for _sx in (-0.86,-0.42,0.52,0.98):
            bpy.ops.mesh.primitive_torus_add(major_radius=_RH+0.002,minor_radius=float(arg("ehsw","0.013")),location=(_sx,_yc,_EZ),major_segments=160,minor_segments=6,rotation=(0.0,math.radians(90),0.0))
            _so2=bpy.context.object; _so2.name="ExtSeam%d"%int(_sx*100); _so2.data.materials.append(_SM2)
        print("EXTSEAM ok")
    if float(arg("ehg2E","0"))>0.0:
        _g2=area("ExtGraze2",float(arg("ehgs2","2.6")),(float(arg("ehg2x","2.6")),float(arg("ehg2y","-3.0")),float(arg("ehg2z","0.9"))),
                 (0.0,_EY-0.02,_EZ),float(arg("ehg2E","0")),(float(arg("ehg2r","0.45")),float(arg("ehg2g","0.62")),float(arg("ehg2b","0.85"))))
        _g2.visible_camera=False
    print("EXTHULL done")
_ws=float(arg("wscale","1.0"))
if abs(_ws-1.0)>0.001:
    _wy=float(arg("wy","-1.50")); _wz=0.12
    for _nm in ("WinFrame","WinFrame2","RimGlow","HullSleeve","HullBoss","Rivet","WeldRing"):
        for _o in bpy.data.objects:
            if _o.name.startswith(_nm):
                _o.scale=(_ws,_ws,_ws)
                _o.location=(_o.location.x*_ws, _wy+(_o.location.y-_wy)*_ws, _wz+(_o.location.z-_wz)*_ws)
    print("WSCALE",_ws)
if arg("garmat","0")=="1":
    _cands=[o for o in bpy.data.objects if o.type=='MESH' and 'rp_eric' in o.name]
    for _o3 in _cands:
        for _mi,_m in enumerate(_o3.data.materials):
            print("MAT%d"%_mi,_m.name if _m else "None")
            if _m and _m.use_nodes:
                for _nd in _m.node_tree.nodes:
                    if _nd.type=='TEX_IMAGE':
                        _im=_nd.image
                        print("   IMG",_im.name if _im else None,_im.filepath if _im else None,"size",tuple(_im.size) if _im else None,"has",_im.has_data if _im else None)
                    if _nd.type=='BSDF_PRINCIPLED':
                        print("   BSDF base",tuple(round(v,2) for v in _nd.inputs['Base Color'].default_value),"rough",round(_nd.inputs['Roughness'].default_value,2))
        print("GEOX",_o3.name,"par",(_o3.parent.name if _o3.parent else None),"mw",tuple(round(v,3) for v in _o3.matrix_world.translation),"sc",tuple(round(v,3) for v in _o3.matrix_world.to_scale()),"npol",len(_o3.data.polygons))
    print("GARMESH",[(o.name,len(o.data.polygons),tuple(round(v,2) for v in o.matrix_world.translation)) for o in _cands])
    _c=max(_cands,key=lambda o: len(o.data.polygons)) if _cands else None
    if _c:
        _dg=bpy.context.evaluated_depsgraph_get(); _oe=_c.evaluated_get(_dg)
        _vs=[_c.matrix_world@v.co for v in _oe.data.vertices]
        _z0=min(v.z for v in _vs)
        print("GEOBBOX x %.2f..%.2f y %.2f..%.2f z %.2f..%.2f"%(
            min(v.x for v in _vs),max(v.x for v in _vs),min(v.y for v in _vs),max(v.y for v in _vs),min(v.z for v in _vs),max(v.z for v in _vs)))
        _zcut=_z0+float(arg("gcut","1.545"))
        _gcz=float(arg("gcz","-0.01")); _gcb=float(arg("gcb","-0.40"))
        _ys=[v.y for v in _vs]; _yc0=(min(_ys)+max(_ys))*0.5
        _GM=mat("GarmentWool",(float(arg("jcr","0.030")),float(arg("jcg","0.034")),float(arg("jcb","0.040"))),0.93,0.0)
        _c.data.materials.append(_GM)
        _idx=len(_c.data.materials)-1
        _mw=_c.matrix_world
        _ghd=arg("ghead","0")=="1"
        if _ghd:
            _ztop=max(v.z for v in _vs)
            _zbot=min(v.z for v in _vs)
            _slab=float(arg("hslab","0.075"))*(_ztop-_zbot)
            _hv=[v for v in _vs if v.z>_ztop-_slab]
            _hx=sum(v.x for v in _hv)/len(_hv); _hy2=sum(v.y for v in _hv)/len(_hv); _hz=sum(v.z for v in _hv)/len(_hv)
            _hr=float(arg("ghr","0.135"))
            print("GHEAD c=(%.3f,%.3f,%.3f) r=%.3f nv=%d"%(_hx,_hy2,_hz,_hr,len(_hv)))
        _gs=arg("gshade","0")=="1"
        if _gs:
            _cm=_c.data.materials[0]; _nt=_cm.node_tree; _bsdf=None
            for _nd in _nt.nodes:
                if _nd.type=='BSDF_PRINCIPLED': _bsdf=_nd
            _gc=float(arg("gcollar","0.03"))
            if _bsdf:
                _bc=_bsdf.inputs['Base Color']
                _src=_bc.links[0].from_socket if _bc.is_linked else None
                _geo=_nt.nodes.new("ShaderNodeNewGeometry"); _sep=_nt.nodes.new("ShaderNodeSeparateXYZ")
                _nt.links.new(_geo.outputs['Position'],_sep.inputs[0])
                _mr=_nt.nodes.new("ShaderNodeMapRange")
                _mr.inputs['From Min'].default_value=_gc-0.008
                _mr.inputs['From Max'].default_value=_gc+0.008
                _mr.inputs['To Min'].default_value=0.0; _mr.inputs['To Max'].default_value=1.0
                _mr.clamp=True
                _nt.links.new(_sep.outputs['Z'],_mr.inputs['Value'])
                _mx=_nt.nodes.new("ShaderNodeMix"); _mx.data_type='RGBA'
                _mx.inputs[6].default_value=(float(arg("jcr","0.030")),float(arg("jcg","0.034")),float(arg("jcb","0.040")),1.0)
                if _src: _nt.links.new(_src,_mx.inputs[7])
                else: _mx.inputs[7].default_value=(0.8,0.8,0.8,1.0)
                _nt.links.new(_mr.outputs['Result'],_mx.inputs[0])
                _nt.links.new(_mx.outputs[2],_bc)
                print("GSHADE collar=%.3f"%_gc)
        _n=0
        _evp=_oe.data.polygons
        _useev=(len(_evp)==len(_c.data.polygons))
        print("EVALPOLY",len(_evp),len(_c.data.polygons),_useev)
        for _pi,_p in enumerate(_c.data.polygons):
            _pc=_mw@(_evp[_pi].center if _useev else _p.center); _cz=_pc.z
            _lim=_gcz+_gcb*(_pc.y-_yc0) if arg("gcb","-0.40")!="0.0" else _zcut
            _wool=(_cz<_lim)
            if _ghd:
                _dd=((_pc.x-_hx)**2+(_pc.y-_hy2)**2+(_pc.z-_hz)**2)**0.5
                _wool=(_dd>_hr)
                _gzn=float(arg("gzn","0"))
                if _gzn>0.0: _wool=_wool and (_pc.z<(_hz-_gzn))
            if _wool and not _gs:
                _p.material_index=_idx; _n+=1
        print("GARMAT slot=%d faces=%d cut=%.2f" % (_idx,_n,_zcut))
        _bcut=float(arg("bcut","0"))
        if _bcut>0.0 and _ghd:
            _TM=bpy.data.materials.new("CharGhost")
            _TM.use_nodes=True
            _tn=_TM.node_tree
            for _nx in list(_tn.nodes): _tn.nodes.remove(_nx)
            _tr=_tn.nodes.new("ShaderNodeBsdfTransparent")
            _ou2=_tn.nodes.new("ShaderNodeOutputMaterial")
            _tn.links.new(_tr.outputs[0],_ou2.inputs[0])
            _c.data.materials.append(_TM)
            _tid=len(_c.data.materials)-1
            _cn=0
            _xcut=float(arg("xcut","0"))
            for _pi,_p in enumerate(_c.data.polygons):
                _pcb=_mw@(_evp[_pi].center if _useev else _p.center); _pcz=_pcb.z
                _scut=float(arg("scut","0"))
                _sout=False
                _ccut=float(arg("ccut","0"))
                if _ccut>0.0:
                    _sout=(((_pcb.x-_hx)**2+(_pcb.z-_hz)**2)**0.5)>_ccut
                if _scut>0.0:
                    _sout=((( _pcb.x-_hx)**2+(_pcb.y-_hy2)**2+(_pcb.z-_hz)**2)**0.5)>_scut
                if (_hz-_pcz)>_bcut or (_xcut>0.0 and abs(_pcb.x-_hx)>_xcut) or _sout:
                    _p.material_index=_tid; _cn+=1
            print("BODYGHOST faces=%d cutbelow=%.3f zlim=%.3f"%(_cn,_bcut,_hz-_bcut))
        if arg("nrib","0")=="1":
            _hc=Vector((_hx,_hy2,_hz))
            _bnd=[(_mw@v.co) for v in _c.data.vertices if abs(((_mw@v.co)-_hc).length-_hr)<0.0030]
            if _bnd:
                _cx=sum(p.x for p in _bnd)/len(_bnd); _cy3=sum(p.y for p in _bnd)/len(_bnd); _cz3=sum(p.z for p in _bnd)/len(_bnd)
                _rr=[((p.x-_cx)**2+(p.y-_cy3)**2)**0.5 for p in _bnd]
                _mr=sum(_rr)/len(_rr)
                bpy.ops.mesh.primitive_torus_add(major_radius=_mr+0.001,minor_radius=float(arg("nribr","0.014")),location=(_cx,_cy3,_cz3),major_segments=64,minor_segments=10)
                _nr=bpy.context.object; _nr.name="NeckRib"
                _nr.data.materials.append(_GM)
                for _p2 in _nr.data.polygons: _p2.use_smooth=True
                print("NECKRIB c=(%.3f,%.3f,%.3f) r=%.4f n=%d"%(_cx,_cy3,_cz3,_mr,len(_bnd)))
            else:
                print("NECKRIB none")
if arg("jumper5","0")=="1":
    _c=bpy.data.objects.get("rp_eric_rigged_001_geo")
    if _c:
        _dg=bpy.context.evaluated_depsgraph_get(); _oe=_c.evaluated_get(_dg)
        _vs=[_c.matrix_world@v.co for v in _oe.data.vertices]
        _z0=min(v.z for v in _vs)
        _pad=float(arg("jpad","0.022")); _xcap=float(arg("jxcap","0.175"))
        _JM5=mat("JumperWool5",(float(arg("jcr","0.030")),float(arg("jcg","0.034")),float(arg("jcb","0.040"))),0.92,0.0)
        # ---------- torso, no caps, narrowing to the neck ----------
        _bands=[1.00,1.06,1.12,1.18,1.24,1.30,1.36,1.42,1.46,1.49,1.515,1.535,1.55]
        _rings=[]
        for _r in _bands:
            _sel=[v for v in _vs if abs(v.z-(_z0+_r))<0.026 and abs(v.x)<_xcap]
            if len(_sel)<8: continue
            _xa=min(v.x for v in _sel); _xb=max(v.x for v in _sel)
            _ya=min(v.y for v in _sel); _yb=max(v.y for v in _sel)
            _f=1.0-0.48*max(0.0,min(1.0,(_r-1.40)/0.155))**1.3
            _cx=(_xa+_xb)/2.0; _cy=(_ya+_yb)/2.0
            _rx=(_xb-_xa)/2.0*_f+_pad; _ry=(_yb-_ya)/2.0*_f+_pad
            _rings.append((_z0+_r,_cx,_cy,_rx,_ry))
        _N=36; _verts=[]; _faces=[]
        for (_z,_cx,_cy,_rx,_ry) in _rings:
            for _i in range(_N):
                _a=2.0*math.pi*_i/_N
                _verts.append((_cx+_rx*math.cos(_a),_cy+_ry*math.sin(_a),_z))
        for _k in range(len(_rings)-1):
            for _i in range(_N):
                _a=_k*_N+_i; _b=_k*_N+(_i+1)%_N; _c2=(_k+1)*_N+(_i+1)%_N; _d=(_k+1)*_N+_i
                _faces.append((_a,_b,_c2,_d))
        _me7=bpy.data.meshes.new("JumperBody5"); _me7.from_pydata(_verts,[],_faces); _me7.update()
        _jb5=bpy.data.objects.new("JumperBody5",_me7); sc.collection.objects.link(_jb5); _jb5.data.materials.append(_JM5)
        for _p8 in _jb5.data.polygons: _p8.use_smooth=True
        _jb5.modifiers.new("sub",'SUBSURF').levels=int(arg("jsub","2"))
        print("J5BODY rings=%d"%len(_rings))
        # ---------- sleeves along the real arm centre-line ----------
        for _sgn in (-1.0,1.0):
            _path=[]
            _ax=float(arg("jarmx","0.200")); _ay=float(arg("jarmy","-1.055"))
            for _r,_rr4 in [(1.00,0.062),(1.08,0.066),(1.16,0.070),(1.24,0.074),(1.32,0.079),(1.38,0.084),(1.43,0.088)]:
                _path.append((_sgn*(_ax+(_rr4-0.062)*0.9),_ay,_z0+_r,_rr4))
            if len(_path)<3: continue
            _NS=16; _vv5=[]; _ff5=[]
            for (_px,_py,_pz,_pr) in _path:
                _rr3=_pr+float(arg("jsleevepad","0.022"))
                for _j in range(_NS):
                    _a=2.0*math.pi*_j/_NS
                    _vv5.append((_px+_rr3*math.cos(_a),_py+_rr3*math.sin(_a),_pz))
            for _k in range(len(_path)-1):
                for _j in range(_NS):
                    _k2=(_j+1)%_NS
                    _ff5.append((_k*_NS+_j,_k*_NS+_k2,(_k+1)*_NS+_k2,(_k+1)*_NS+_j))
            _me8=bpy.data.meshes.new("Sleeve5"); _me8.from_pydata(_vv5,[],_ff5); _me8.update()
            _so8=bpy.data.objects.new("Sleeve5%s"%("L" if _sgn<0 else "R"),_me8); sc.collection.objects.link(_so8)
            _so8.data.materials.append(_JM5)
            for _p9 in _so8.data.polygons: _p9.use_smooth=True
            _so8.modifiers.new("sub",'SUBSURF').levels=int(arg("jsub","2"))
            print("J5SLEEVE%s n=%d x=%.2f rad=%.3f"%("L" if _sgn<0 else "R",len(_path),_path[0][0],_path[0][3]))
if arg("jumper4","0")=="1":
    _c=bpy.data.objects.get("rp_eric_rigged_001_geo")
    if _c:
        _dg=bpy.context.evaluated_depsgraph_get(); _oe=_c.evaluated_get(_dg)
        _vs=[_c.matrix_world@v.co for v in _oe.data.vertices]
        _z0=min(v.z for v in _vs)
        _cy=float(arg("j4cy","-1.06"))
        _parts=[]
        # torso proxy
        bpy.ops.mesh.primitive_uv_sphere_add(segments=28,ring_count=18,radius=1.0,location=(0.0,_cy,_z0+1.26))
        _t=bpy.context.object; _t.scale=(float(arg("j4rx","0.20")),float(arg("j4ry","0.155")),float(arg("j4rz","0.34")))
        _parts.append(_t)
        # arm proxies
        for _sgn in (-1.0,1.0):
            bpy.ops.mesh.primitive_cylinder_add(vertices=18,radius=float(arg("j4arm","0.062")),depth=float(arg("j4armd","0.46")),
                location=(_sgn*float(arg("j4armx","0.195")),_cy,_z0+1.24),rotation=(0.0,math.radians(_sgn*float(arg("j4armtilt","6.0"))),0.0))
            _a4=bpy.context.object; _parts.append(_a4)
        bpy.ops.object.select_all(action='DESELECT')
        for _pp in _parts: _pp.select_set(True)
        bpy.context.view_layer.objects.active=_parts[0]
        bpy.ops.object.join()
        _gj=bpy.context.object; _gj.name="Jumper4"
        if arg("j4nosh","0")!="1":
            _sw=_gj.modifiers.new("shrink",'SHRINKWRAP')
            _sw.target=_c; _sw.wrap_method='NEAREST_SURFACEPOINT'; _sw.offset=float(arg("j4off","0.024"))
        _gj.modifiers.new("sub",'SUBSURF').levels=int(arg("jsub","1"))
        _JM4=mat("JumperWool4",(float(arg("jcr","0.030")),float(arg("jcg","0.034")),float(arg("jcb","0.040"))),0.92,0.0)
        _gj.data.materials.clear(); _gj.data.materials.append(_JM4)
        for _p7 in _gj.data.polygons: _p7.use_smooth=True
        print("JUMPER4 verts=%d" % len(_gj.data.vertices))
if arg("jumper3","0")=="1":
    _c=bpy.data.objects.get("rp_eric_rigged_001_geo")
    if _c:
        _dg=bpy.context.evaluated_depsgraph_get(); _oe=_c.evaluated_get(_dg)
        _vs=[_c.matrix_world@v.co for v in _oe.data.vertices]
        _z0=min(v.z for v in _vs)
        _xcap=float(arg("jxcap","0.170")); _pad=float(arg("jpad","0.020"))
        _bands=[1.00,1.05,1.10,1.15,1.20,1.25,1.30,1.34,1.38,1.42,1.45,1.48,1.51,1.535,1.555]
        # ---- torso: only the central mass
        _rings=[]
        for _r in _bands:
            _sel=[v for v in _vs if abs(v.z-(_z0+_r))<0.025 and abs(v.x)<_xcap]
            if len(_sel)<8: continue
            _xa=min(v.x for v in _sel); _xb=max(v.x for v in _sel)
            _ya=min(v.y for v in _sel); _yb=max(v.y for v in _sel)
            _rings.append((_z0+_r,_xa-_pad,_xb+_pad,_ya-_pad,_yb+_pad))
        _N=32; _verts=[]; _faces=[]
        for (_z,_xa,_xb,_ya,_yb) in _rings:
            _cx=(_xa+_xb)/2.0; _cy=(_ya+_yb)/2.0; _rx=(_xb-_xa)/2.0; _ry=(_yb-_ya)/2.0
            for _i in range(_N):
                _a=2.0*math.pi*_i/_N
                _verts.append((_cx+_rx*math.cos(_a),_cy+_ry*math.sin(_a),_z))
        for _k in range(len(_rings)-1):
            for _i in range(_N):
                _a=_k*_N+_i; _b=_k*_N+(_i+1)%_N; _c2=(_k+1)*_N+(_i+1)%_N; _d=(_k+1)*_N+_i
                _faces.append((_a,_b,_c2,_d))
        _faces.append(tuple(range(_N-1,-1,-1)))
        _faces.append(tuple((len(_rings)-1)*_N+_i for _i in range(_N)))
        _me5=bpy.data.meshes.new("JumperBody"); _me5.from_pydata(_verts,[],_faces); _me5.update()
        _JM3=mat("JumperWool3",(float(arg("jcr","0.030")),float(arg("jcg","0.034")),float(arg("jcb","0.040"))),0.92,0.0)
        _jb=bpy.data.objects.new("JumperBody",_me5); sc.collection.objects.link(_jb); _jb.data.materials.append(_JM3)
        for _p5 in _jb.data.polygons: _p5.use_smooth=True
        _jb.modifiers.new("sub",'SUBSURF').levels=int(arg("jsub","2"))
        # ---- sleeves: follow the actual arm centre-line
        for _sgn in (-1.0,1.0):
            _path=[]
            for _r in [1.00,1.06,1.12,1.18,1.24,1.30,1.36,1.41,1.45]:
                _sel=[v for v in _vs if abs(v.z-(_z0+_r))<0.028 and (_sgn*v.x)>_xcap*0.85]
                if len(_sel)<6: continue
                _mx=sum(v.x for v in _sel)/len(_sel); _my=sum(v.y for v in _sel)/len(_sel)
                _rad=max(max(v.y for v in _sel)-min(v.y for v in _sel),
                         max(v.x for v in _sel)-min(v.x for v in _sel))/2.0
                _path.append((_mx,_my,_z0+_r,_rad))
            if len(_path)<3: continue
            _NS=14; _vv3=[]; _ff3=[]
            for (_px,_py,_pz,_pr) in _path:
                for _j in range(_NS):
                    _a=2.0*math.pi*_j/_NS
                    _rr2=_pr+float(arg("jsleevepad","0.020"))
                    _vv3.append((_px+_rr2*math.cos(_a),_py+_rr2*math.sin(_a),_pz))
            _nseg=len(_path)
            for _k in range(_nseg-1):
                for _j in range(_NS):
                    _k2=(_j+1)%_NS
                    _ff3.append((_k*_NS+_j,_k*_NS+_k2,(_k+1)*_NS+_k2,(_k+1)*_NS+_j))
            _me6=bpy.data.meshes.new("Sleeve"); _me6.from_pydata(_vv3,[],_ff3); _me6.update()
            _so6=bpy.data.objects.new("Sleeve%s"%("L" if _sgn<0 else "R"),_me6); sc.collection.objects.link(_so6)
            _so6.data.materials.append(_JM3)
            for _p6 in _so6.data.polygons: _p6.use_smooth=True
            _so6.modifiers.new("sub",'SUBSURF').levels=int(arg("jsub","2"))
            print("SLEEVE%s segs=%d top=(%.2f,%.2f,%.2f) r=%.3f"%("L" if _sgn<0 else "R",_nseg,_path[-1][0],_path[-1][1],_path[-1][2],_path[-1][3]))
        print("JUMPER3 rings=%d" % len(_rings))
if arg("jumper2","0")=="1":
    _c=bpy.data.objects.get("rp_eric_rigged_001_geo")
    if _c:
        import bmesh as _bm
        _dg=bpy.context.evaluated_depsgraph_get(); _oe=_c.evaluated_get(_dg)
        _me3=bpy.data.meshes.new_from_object(_oe)
        _me3.transform(_c.matrix_world)
        _z0=min((v.co.z for v in _me3.vertices))
        _lo=_z0+float(arg("j2lo","0.98")); _hi=_z0+float(arg("j2hi","1.545"))
        _b3=_bm.new(); _b3.from_mesh(_me3)
        _kill=[v for v in _b3.verts if v.co.z<_lo or v.co.z>_hi]
        _bm.ops.delete(_b3, geom=_kill, context='VERTS')
        _b3.to_mesh(_me3); _b3.free()
        _jo2=bpy.data.objects.new("Jumper2",_me3); sc.collection.objects.link(_jo2)
        _JM2=mat("JumperWool2",(float(arg("jcr","0.030")),float(arg("jcg","0.034")),float(arg("jcb","0.040"))),0.92,0.0)
        _jo2.data.materials.clear(); _jo2.data.materials.append(_JM2)
        _ds=_jo2.modifiers.new("off",'DISPLACE'); _ds.strength=float(arg("j2off","0.022")); _ds.mid_level=0.0; _ds.direction='NORMAL'
        _so=_jo2.modifiers.new("sol",'SOLIDIFY'); _so.thickness=float(arg("j2thick","0.010"))
        for _p3 in _jo2.data.polygons: _p3.use_smooth=True
        print("JUMPER2 lo=%.2f hi=%.2f verts=%d" % (_lo,_hi,len(_me3.vertices)))
if arg("jumper","0")=="1":
    _c=bpy.data.objects.get("rp_eric_rigged_001_geo")
    if _c:
        _dg=bpy.context.evaluated_depsgraph_get(); _oe=_c.evaluated_get(_dg)
        _vs=[_c.matrix_world@v.co for v in _oe.data.vertices]
        _z0=min(v.z for v in _vs)
        _pad=float(arg("jpad","0.028"))
        _bands=[float(x) for x in arg("jbands","1.00,1.05,1.10,1.15,1.20,1.25,1.30,1.35,1.40,1.44,1.48,1.51,1.54,1.565,1.585,1.60").split(",")]
        _rings=[]
        for _r in _bands:
            _sel=[v for v in _vs if abs(v.z-(_z0+_r))<0.025]
            if len(_sel)<8: continue
            _xa=min(v.x for v in _sel); _xb=max(v.x for v in _sel)
            _ya=min(v.y for v in _sel); _yb=max(v.y for v in _sel)
            _cap=float(arg("jxcap","0.0"))
            if _cap>0.0 and _r<float(arg("jxcapz","1.47")):
                _xa=max(_xa,-_cap); _xb=min(_xb,_cap)
            _rings.append((_z0+_r,_xa-_pad,_xb+_pad,_ya-_pad,_yb+_pad))
        _N=32; _verts=[]; _faces=[]
        for (_z,_xa,_xb,_ya,_yb) in _rings:
            _cx=(_xa+_xb)/2.0; _cy=(_ya+_yb)/2.0; _rx=(_xb-_xa)/2.0; _ry=(_yb-_ya)/2.0
            for _i in range(_N):
                _a=2.0*math.pi*_i/_N
                _verts.append((_cx+_rx*math.cos(_a),_cy+_ry*math.sin(_a),_z))
        for _k in range(len(_rings)-1):
            for _i in range(_N):
                _a=_k*_N+_i; _b=_k*_N+(_i+1)%_N; _c2=(_k+1)*_N+(_i+1)%_N; _d=(_k+1)*_N+_i
                _faces.append((_a,_b,_c2,_d))
        _faces.append(tuple(range(_N-1,-1,-1)))
        _faces.append(tuple((len(_rings)-1)*_N+_i for _i in range(_N)))
        _me=bpy.data.meshes.new("Jumper"); _me.from_pydata(_verts,[],_faces); _me.update()
        _jo=bpy.data.objects.new("Jumper",_me); sc.collection.objects.link(_jo)
        _JM=mat("JumperWool",(float(arg("jcr","0.030")),float(arg("jcg","0.034")),float(arg("jcb","0.040"))),0.92,0.0)
        _jo.data.materials.append(_JM)
        _ss=_jo.modifiers.new("sub",'SUBSURF'); _ss.levels=int(arg("jsub","2"))
        for _p2 in _jo.data.polygons: _p2.use_smooth=True
        print("JUMPERSMOOTH")
        if _rings:
            _tz,_xa,_xb,_ya,_yb=_rings[-1]
            _ncx=(_xa+_xb)/2.0; _ncy=(_ya+_yb)/2.0; _nrx=(_xb-_xa)/2.0; _nry=(_yb-_ya)/2.0
            bpy.ops.mesh.primitive_torus_add(major_radius=(_nrx+_nry)/2.0*1.02,minor_radius=float(arg("jroll","0.013")),
                location=(_ncx,_ncy,_tz-0.012),major_segments=32,minor_segments=10)
            _ro2=bpy.context.object; _ro2.name="JumperRoll"; _ro2.data.materials.append(_JM)
            # arms: tapered tubes from shoulder to wrist, following the hanging arm
            _zc=float(arg("j2lo","0.98")); _zt=1.44
            for _sgn in (-1.0,1.0):
                _vv2=[]; _ff2=[]; _NS=12; _NSEG=8
                for _seg in range(_NSEG+1):
                    _t=_seg/float(_NSEG)
                    _zz=_z0+(_zt-(_zt-1.00)*_t)
                    _xx=(_nrx*0.92*_sgn)*(1.0+0.30*_t)
                    _rr=0.088*(1.0-0.30*_t)
                    for _j in range(_NS):
                        _a=2.0*math.pi*_j/_NS
                        _vv2.append((_ncx+_xx+_rr*math.cos(_a)*0.9,_ncy+_rr*math.sin(_a),_zz))
                for _seg in range(_NSEG):
                    for _j in range(_NS):
                        _k=(_j+1)%_NS
                        _ff2.append((_seg*_NS+_j,_seg*_NS+_k,(_seg+1)*_NS+_k,(_seg+1)*_NS+_j))
                _me4=bpy.data.meshes.new("Sleeve"); _me4.from_pydata(_vv2,[],_ff2); _me4.update()
                _so4=bpy.data.objects.new("Sleeve%s"%("L" if _sgn<0 else "R"),_me4); sc.collection.objects.link(_so4)
                _so4.data.materials.append(_JM)
                for _p4 in _so4.data.polygons: _p4.use_smooth=True
                _ss4=_so4.modifiers.new("sub",'SUBSURF'); _ss4.levels=2
            print("SLEEVES")
            print("JUMPERROLL %.3f %.3f" % (_nrx,_nry))
        print("JUMPER rings=%d verts=%d"%(len(_rings),len(_verts)))
if arg("floor","1")=="0":
    _fo=bpy.data.objects.get("Floor")
    if _fo: _fo.hide_render=True; print("HIDEFLOOR")
if arg("anim","0")!="0":
    import random as _rr
    _n=int(arg("anim")); _rr.seed(int(arg("aseed","11")))
    for _o in bpy.data.objects:
        if _o.name.startswith("Mote"):
            _p=_o.location.copy()
            _v=Vector((_rr.uniform(-0.035,0.035),_rr.uniform(0.015,0.075),_rr.uniform(-0.01,0.045)))
            _o.location=_p; _o.keyframe_insert("location",frame=1)
            _o.location=_p+_v*(_n/24.0); _o.keyframe_insert("location",frame=_n+1)
            if _o.animation_data and _o.animation_data.action:
                for _fc in _o.animation_data.action.fcurves:
                    for _kp in _fc.keyframe_points: _kp.interpolation='LINEAR'
    print("ANIM",_n)
if arg("renderdir",""):
    import os as _os
    _os.makedirs(arg("renderdir"),exist_ok=True)
    _n=int(arg("anim")); _fs=int(arg("fstart","1"))
    for _f in range(_fs,_n+1):
        _fp=arg("renderdir")+"/f%04d.png"%_f
        if _os.path.exists(_fp) and _os.path.getsize(_fp)>10000:
            print("SKIP",_f); continue
        sc.frame_set(_f); sc.render.filepath=_fp
        bpy.ops.render.render(write_still=True); print("FRAME",_f)
    print("ANIMDONE")
if arg("out",""):
    import os as _os2
    _od=arg("out")
    _d=_os2.path.dirname(_od)
    if _d: _os2.makedirs(_d,exist_ok=True)
    _fs=int(arg("first","1")); _fe=int(arg("last",arg("frames","1")))
    print("OUTRANGE",_fs,_fe,_od)
    for _f in range(_fs,_fe+1):
        _fp=_od+"%04d.png"%_f
        sc.frame_set(_f); sc.render.filepath=_fp
        bpy.ops.render.render(write_still=True); print("FRAME",_f)
    print("ANIMDONE")
if arg("render",""):
    sc.render.filepath=arg("render"); bpy.ops.render.render(write_still=True); print("RENDERED")
