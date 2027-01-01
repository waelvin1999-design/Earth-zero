import sys; sys.path.insert(0,'/tmp/claude-0/s/820015355886/scratchpad/look')
from bl import *
out=sys.argv[1]; pct=int(sys.argv[2]); spp=int(sys.argv[3]); thr=int(sys.argv[4]) if len(sys.argv)>4 else 4
reset(); world((.012,.018,.035),1)
vin=node_mat('vinyl',(.012,.012,.014),.38,0,bump=.12,bscale=30,var=.12); red=node_mat('red',(.42,.008,.006),.36,0,bump=.1,bscale=30,var=.1); steel=node_mat('steel',(.55,.56,.58),.32,1,var=.15); dark=node_mat('dark',(.03,.03,.034),.55,.6); tan=node_mat('tan',(.16,.075,.03),.45,0,bump=.25,bscale=26,var=.12); canvas=node_mat('canvas',(.34,.33,.32),.75,0,bump=.15,bscale=60,var=.1)
# floor: dark rubber with a wet look, a red walkway
fl=node_mat('floor',(.018,.018,.02),.34,0,bump=.12,bscale=18,var=.2,vscale=1.3); box(0,4,-.05,26,24,.1,fl); box(3.3,2,.004,1.1,16,.012,node_mat('mat',(.2,.006,.006),.5,0,bump=.1,var=.12),bevel=0)
# brick wall
bm=bpy.data.materials.new('brick'); bm.use_nodes=True; nt=bm.node_tree; B=nt.nodes['Principled BSDF']; tc=nt.nodes.new('ShaderNodeTexCoord'); mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value=(math.pi/2,0,0); br=nt.nodes.new('ShaderNodeTexBrick'); br.inputs['Color1'].default_value=(.075,.058,.05,1); br.inputs['Color2'].default_value=(.04,.034,.033,1); br.inputs['Mortar'].default_value=(.018,.017,.017,1); br.inputs['Scale'].default_value=2.1; br.inputs['Mortar Size'].default_value=.014; nt.links.new(tc.outputs['Object'],mp.inputs[0]); nt.links.new(mp.outputs[0],br.inputs[0]); nt.links.new(br.outputs[0],B.inputs['Base Color']); B.inputs['Roughness'].default_value=.86; bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.7; bp.invert=True; nt.links.new(br.outputs[1],bp.inputs['Height']); nt.links.new(bp.outputs[0],B.inputs['Normal'])
box(0,11,3,26,.3,6.4,bm); box(-9.5,4,3,.3,24,6.4,bm); box(9.5,4,3,.3,24,6.4,bm); box(0,4,6.1,26,24,.2,dark)
for x in range(-8,9,2): box(x,4,5.75,.14,24,.34,dark)       # roof beams
for y in (1.5,5,8.5): box(0,y,5.45,20,.12,.24,dark)
# painted slogan on the wall
pm=bpy.data.materials.new('paint'); pm.use_nodes=True; nt=pm.node_tree; B=nt.nodes['Principled BSDF']; B.inputs['Base Color'].default_value=(.62,.6,.57,1); B.inputs['Roughness'].default_value=.8; n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=5; n.inputs['Detail'].default_value=12; n.inputs['Roughness'].default_value=.75; cr=nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position=.43; cr.color_ramp.elements[1].position=.56; tc=nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(tc.outputs['Object'],n.inputs[0]); nt.links.new(n.outputs[0],cr.inputs[0]); nt.links.new(cr.outputs[0],B.inputs['Alpha'])
for i,t in enumerate(('TRAIN','FIGHT','WIN')): text(t,(3.3,10.83,4.6-i*1.12),(math.pi/2,0,0),1.42,pm,align='LEFT')
# high windows with cold light
wm=emis('win',(.2,.42,1),2.6)
for x in (-7.2,-4.5,-1.8):
    box(x,10.82,4.55,2,.05,1.1,wm); 
    for k in (-1,-.33,.33,1): box(x+k,10.78,4.55,.05,.06,1.14,dark)
    box(x,10.78,4.55,2.05,.06,.05,dark)
# the cage
led=emis('led',(1,.06,.03),16); cage(-3.0,5.2,0,3.5,1.95,vin,red,canvas,.75,30,led=led)
text('IRON WILL',(-3.0,4.6,.8),(0,0,0),1.35,node_mat('ink',(.32,.01,.01),.7),ext=.001)
# bags on a rail
rod((6.6,3.6,4.9),(6.6,10,4.9),.06,steel); rod((2.2,6.2,4.9),(2.2,10,4.9),.06,steel)
def bag(x,y,m,r=.21,h=1.35,z=1.75):
    cyl(x,y,z,r,h,m,v=48,bevel=.05); cyl(x,y,z+h*.42,r+.004,.07,dark,v=48); cyl(x,y,z-h*.4,r+.004,.07,dark,v=48)
    for k in range(4): a=k*math.pi/2+.4; rod((x+r*.85*math.cos(a),y+r*.85*math.sin(a),z+h/2),(x,y,z+h/2+.55),.011,steel)
    for k in range(14): 
        bpy.ops.mesh.primitive_torus_add(major_radius=.034,minor_radius=.009,major_segments=14,minor_segments=6,location=(x,y,z+h/2+.58+k*.05),rotation=(math.pi/2,0,(k%2)*math.pi/2)); put(bpy.context.object,steel,True)
        if z+h/2+.58+k*.05>4.86: break
    rod((x,y,z+h/2+.55),(x,y,4.9),.008,steel)
for i,(x,y,m) in enumerate(((5.5,3.6,red),(6.6,5.9,vin),(6.6,7.5,tan),(6.6,9.1,vin),(2.2,7.2,vin),(2.2,9.0,red))): bag(x,y,m)
# weights along the wall
rk=node_mat('rk',(.05,.05,.055),.4,.8)
for z in (.35,.85): box(3.9,10.35,z,3.4,.5,.06,rk)
for x in (2.3,5.5): box(x,10.35,.6,.08,.5,1.2,rk)
for z in (.52,1.02):
    for i in range(9): 
        x=2.5+i*.36; r=.075+.007*(8-i); cyl(x,10.2,z,r,.12,dark,rx=math.pi/2,v=6,smooth=False); cyl(x,10.5,z,r,.12,dark,rx=math.pi/2,v=6,smooth=False); cyl(x,10.35,z,.022,.3,steel,rx=math.pi/2)
for x,y,r,m in ((1.75,3.4,.2,tan),(1.35,3.9,.17,red),(2.1,3.95,.18,vin)): ball(x,y,r,r,m)
bpy.ops.mesh.primitive_torus_add(major_radius=.55,minor_radius=.2,major_segments=60,minor_segments=20,location=(8.4,5.6,.6),rotation=(0,math.pi/2-.22,0)); put(bpy.context.object,node_mat('tyre',(.012,.012,.012),.8,0,bump=.6,bscale=22),True)
# banners from the roof
ban=node_mat('ban',(.36,.008,.008),.8)
for x in (.55,1.95): box(x,10.6,4.35,.95,.02,1.7,ban); text('★',(x,10.5,4.4),(math.pi/2,0,0),.0001,pm)
# pendant lamps
shade=node_mat('shade',(.02,.02,.022),.35,.7); bulb=emis('bulb',(1,.62,.28),70); wh=emis('wh',(1,.9,.76),60)
def lamp(x,y,z,m,p,c,ang=95,r=.34):
    bpy.ops.mesh.primitive_cone_add(vertices=40,radius1=r,radius2=.07,depth=.26,location=(x,y,z+.13),end_fill_type='NOTHING'); put(bpy.context.object,shade,True); cyl(x,y,z+.05,r*.42,.03,m); rod((x,y,z+.25),(x,y,6),.012,dark); light('SPOT',(x,y,z-.02),(x,y,0),p,c,.12,.7,ang)
for x,y in ((5.6,2.9),(6.0,7.0),(3.0,8.6)): lamp(x,y,3.75,bulb,520,(1,.62,.3))
for x,y in ((-1.4,3.9),(-4.6,3.9),(-1.4,6.7),(-4.6,6.7)): lamp(x,y,4.15,wh,620,(1,.88,.72),88,.42)
light('AREA',(-4.2,10.3,4.6),(-1,2,.5),260,(.22,.42,1),6,sy=1); light('AREA',(9,1,3.4),(3,6,1),90,(.25,.4,1),3); light('AREA',(-9,2,2.6),(-3,5,1.4),150,(1,.12,.05),2.4)
haze(0,4.4,2.95,18.6,12.4,5.9,.017,(.9,.94,1),.45)
for x in (3.6,5.4,7.4): light('SPOT',(x,9.0,5.6),(x,10.9,3.2),260,(1,.74,.46),.1,.8,70)
camera((2.9,-3.9,1.55),(-.1,6.2,2.05),27,2.8,9.2)
render(out,spp,pct,.55,threads=thr)
