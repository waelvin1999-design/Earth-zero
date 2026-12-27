# shared helpers for the scene renders
import bpy, math, random, os
from mathutils import Vector
R='/tmp/claude-0/s/820015355886/scratchpad/look/'
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); random.seed(7)
def node_mat(name, base=(.1,.1,.1), rough=.5, metal=0, emit=None, es=0, bump=0, bscale=40, coat=0, var=0, vscale=6, alpha=None):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; b=nt.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value=(*base,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; b.inputs['Coat Weight'].default_value=coat
    if emit: b.inputs['Emission Color'].default_value=(*emit,1); b.inputs['Emission Strength'].default_value=es
    if bump or var:
        tc=nt.nodes.new('ShaderNodeTexCoord'); n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=bscale; n.inputs['Detail'].default_value=6; nt.links.new(tc.outputs['Object'],n.inputs['Vector'])
    if bump:
        bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.02; nt.links.new(n.outputs[0],bp.inputs['Height']); nt.links.new(bp.outputs[0],b.inputs['Normal'])
    if var:
        n2=nt.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=vscale; n2.inputs['Detail'].default_value=8; nt.links.new(tc.outputs['Object'],n2.inputs['Vector'])
        mr=nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=.3; mr.inputs['From Max'].default_value=.7; mr.inputs['To Min'].default_value=max(.05,rough-var); mr.inputs['To Max'].default_value=min(1,rough+var); nt.links.new(n2.outputs[0],mr.inputs['Value']); nt.links.new(mr.outputs[0],b.inputs['Roughness'])
    return m
def emis(name,col,s):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); e=nt.nodes.new('ShaderNodeEmission'); o=nt.nodes.new('ShaderNodeOutputMaterial'); e.inputs[0].default_value=(*col,1); e.inputs[1].default_value=s; nt.links.new(e.outputs[0],o.inputs[0]); return m
def put(o,m,smooth=False,bevel=0):
    if m: o.data.materials.append(m)
    if smooth:
        for p in o.data.polygons: p.use_smooth=True
    if bevel:
        b=o.modifiers.new('b','BEVEL'); b.width=bevel; b.segments=3
    return o
def box(x,y,z,sx,sy,sz,m,rz=0,bevel=0,rx=0,ry=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z),rotation=(rx,ry,rz)); o=bpy.context.object; o.scale=(sx,sy,sz); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); return put(o,m,bevel=bevel)
def cyl(x,y,z,r,h,m,rx=0,ry=0,rz=0,v=40,bevel=0,smooth=True):
    bpy.ops.mesh.primitive_cylinder_add(vertices=v,radius=r,depth=h,location=(x,y,z),rotation=(rx,ry,rz)); o=bpy.context.object; put(o,m,bevel=bevel)
    if smooth:
        for p in o.data.polygons: p.use_smooth=len(p.vertices)<=4
    return o
def ball(x,y,z,r,m,sx=1,sy=1,sz=1,s=24):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=s,ring_count=s//2,radius=r,location=(x,y,z)); o=bpy.context.object; o.scale=(sx,sy,sz); return put(o,m,True)
def rod(a,b,r,m,v=12):
    a,b=Vector(a),Vector(b); d=b-a; bpy.ops.mesh.primitive_cylinder_add(vertices=v,radius=r,depth=d.length,location=(a+b)/2); o=bpy.context.object; o.rotation_mode='QUATERNION'; o.rotation_quaternion=d.to_track_quat('Z','Y'); return put(o,m,True)
def light(kind,loc,to,power,col,size=1,blend=.5,angle=60,sy=None,name='l'):
    d=bpy.data.lights.new(name,kind); d.energy=power; d.color=col; o=bpy.data.objects.new(name,d); o.location=loc; bpy.context.collection.objects.link(o); o.rotation_mode='QUATERNION'; o.rotation_quaternion=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y')
    if kind=='SPOT': d.spot_size=math.radians(angle); d.spot_blend=blend; d.shadow_soft_size=size
    if kind=='AREA':
        d.size=size
        if sy: d.shape='RECTANGLE'; d.size_y=sy
    if kind=='POINT': d.shadow_soft_size=size
    return o
def text(s,loc,rot,size,m,font='anton-400-normal',ext=0,align='CENTER'):
    c=bpy.data.curves.new('t','FONT'); c.body=s; c.size=size; c.align_x=align; c.align_y='CENTER'; c.font=bpy.data.fonts.load(R+'fonts/'+font+'.ttf'); c.extrude=ext; o=bpy.data.objects.new('t',c); o.location=loc; o.rotation_euler=rot; bpy.context.collection.objects.link(o); c.materials.append(m); return o
def image_mat(name,path,alpha=True,rough=.4,metal=1,rep=(1,1),col=None,emit=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; t=nt.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(path); mp=nt.nodes.new('ShaderNodeMapping'); uv=nt.nodes.new('ShaderNodeTexCoord'); mp.inputs['Scale'].default_value=(rep[0],rep[1],1); nt.links.new(uv.outputs['UV'],mp.inputs[0]); nt.links.new(mp.outputs[0],t.inputs[0])
    if col: b.inputs['Base Color'].default_value=(*col,1)
    else: nt.links.new(t.outputs[0],b.inputs['Base Color'])
    if alpha: nt.links.new(t.outputs[1],b.inputs['Alpha'])
    if emit: nt.links.new(t.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=emit
    b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; return m
def quad(p,m,uv=((0,0),(1,0),(1,1),(0,1))):
    me=bpy.data.meshes.new('q'); me.from_pydata(p,[],[(0,1,2,3)]); u=me.uv_layers.new(); 
    for i in range(4): u.data[i].uv=uv[i]
    o=bpy.data.objects.new('q',me); bpy.context.collection.objects.link(o); me.materials.append(m); return o
def fence_png(path=R+'art/fence.png',n=512,cells=8):
    from PIL import Image, ImageDraw, ImageFilter
    if os.path.exists(path): return path
    S=n*2; im=Image.new('L',(S,S),0); d=ImageDraw.Draw(im); c=S/cells
    for i in range(-cells-1,cells*2+2): d.line([(i*c,0),(i*c+S,S)],fill=255,width=int(c*.11)); d.line([(i*c,0),(i*c-S,S)],fill=255,width=int(c*.11))
    im=im.resize((n,n),Image.LANCZOS); rgb=Image.new('RGB',(n,n),(170,174,180)); rgb.putalpha(im); rgb.save(path); return path
def cage(cx,cy,z0,r,h,pad,trim,floor,plat=.7,fw=26,skirt=None,led=None,gate=None):
    F=image_mat('fence',fence_png(),True,.35,1,(fw/8,fw/8*h/(r*.765)),(.42,.44,.47)); P=[]
    for i in range(8): a=math.pi/8+i*math.pi/4; P.append((cx+r*math.cos(a),cy+r*math.sin(a)))
    bpy.ops.mesh.primitive_cylinder_add(vertices=8,radius=r*1.13,depth=plat,location=(cx,cy,z0+plat/2),rotation=(0,0,math.pi/8)); put(bpy.context.object,skirt or pad,bevel=.03)
    bpy.ops.mesh.primitive_cylinder_add(vertices=8,radius=r,depth=.04,location=(cx,cy,z0+plat+.02),rotation=(0,0,math.pi/8)); put(bpy.context.object,floor)
    for i in range(8):
        a,b=P[i],P[(i+1)%8]; z=z0+plat; cyl(*a,z+h/2+.04,.13,h+.14,pad,v=28,bevel=.03); cyl(*a,z+h+.13,.14,.06,trim,v=28); cyl(*a,z+h*.28,.134,.07,trim,v=28)
        if gate is not None and i in gate: continue
        quad([(*a,z),(*b,z),(*b,z+h),(*a,z+h)],F); rod((*a,z+h),(*b,z+h),.075,pad); rod((*a,z+.05),(*b,z+.05),.06,pad)
        if led:
            k=1.135; q=[(cx+(p[0]-cx)*k,cy+(p[1]-cy)*k) for p in (a,b)]; rod((*q[0],z0+plat*.94),(*q[1],z0+plat*.94),.018,led)
    return P
def camera(loc,to,lens=35,f=2.8,focus=None,w=1840,h=828):
    s=bpy.context.scene; c=bpy.data.cameras.new('c'); c.lens=lens; o=bpy.data.objects.new('c',c); o.location=loc; o.rotation_mode='QUATERNION'; o.rotation_quaternion=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y'); s.collection.objects.link(o); s.camera=o
    if f: c.dof.use_dof=True; c.dof.aperture_fstop=f; c.dof.focus_distance=focus or (Vector(to)-Vector(loc)).length
    s.render.resolution_x=w; s.render.resolution_y=h; s.render.resolution_percentage=100; return o
def world(col,s=1):
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; b=w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground'); b.inputs[0].default_value=(*col,1); b.inputs[1].default_value=s
def haze(cx,cy,cz,sx,sy,sz,dens,col=(1,1,1),an=.35):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(cx,cy,cz)); o=bpy.context.object; o.scale=(sx,sy,sz); m=bpy.data.materials.new('haze'); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); v=nt.nodes.new('ShaderNodeVolumeScatter'); u=nt.nodes.new('ShaderNodeOutputMaterial'); v.inputs['Color'].default_value=(*col,1); v.inputs['Density'].default_value=dens; v.inputs['Anisotropy'].default_value=an; nt.links.new(v.outputs[0],u.inputs['Volume']); put(o,m); return o
def render(out,spp=64,pct=100,exp=0,look='AgX - Medium High Contrast',threads=4):
    s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.device='CPU'; c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=.02; c.use_denoising=True
    try: c.denoiser='OPENIMAGEDENOISE'
    except Exception as e: print('denoiser',e)
    c.max_bounces=6; c.volume_bounces=1; c.transparent_max_bounces=24; c.sample_clamp_indirect=4; c.caustics_reflective=False; c.caustics_refractive=False
    s.render.threads_mode='FIXED'; s.render.threads=threads; s.render.resolution_percentage=pct; s.view_settings.exposure=exp
    try: s.view_settings.look=look
    except Exception as e: print('look',str(e)[:120])
    s.render.image_settings.file_format='PNG'; s.render.filepath=out; import time; t=time.time(); bpy.ops.render.render(write_still=True); print(out,'rendered',round(time.time()-t,1),'s')
