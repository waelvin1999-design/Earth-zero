import sys; sys.path.insert(0,'/tmp/claude-0/s/820015355886/scratchpad/look')
from bl import *
out=sys.argv[1]; pct=int(sys.argv[2]); spp=int(sys.argv[3]); thr=int(sys.argv[4]) if len(sys.argv)>4 else 4
reset(); world((.01,.012,.02),1)
con=node_mat('con',(.12,.115,.11),.8,0,bump=.5,bscale=9,var=.15,vscale=2); wall=node_mat('wall',(.2,.19,.175),.85,0,bump=.35,bscale=14,var=.1); shut=node_mat('shut',(.26,.27,.28),.45,.75,bump=.08,bscale=3,var=.15); vin=node_mat('vin',(.02,.02,.022),.4,0,bump=.15,bscale=30,var=.12); red=node_mat('red',(.42,.012,.008),.4,0,bump=.12,bscale=30,var=.12); wood=node_mat('wood',(.2,.105,.045),.6,0,bump=.3,bscale=7,var=.1); steel=node_mat('steel',(.5,.5,.52),.35,1,var=.15); dark=node_mat('dark',(.03,.03,.033),.5,.5); blue=node_mat('blue',(.03,.07,.16),.6,0,bump=.1,var=.1); card=node_mat('card',(.3,.19,.1),.85,0,bump=.15)
box(0,3,-.05,9,10,.1,con); box(0,6.6,1.6,9,.2,3.4,wall); box(-3.6,3,1.6,.2,10,3.4,wall); box(3.6,3,1.6,.2,10,3.4,wall); box(0,3,3.15,9,10,.12,node_mat('ceil',(.07,.055,.045),.9,0,bump=.3))
for y in (1,2.4,3.8,5.2): box(0,y,2.98,7.2,.12,.22,wood)
for i in range(26): cyl(-1.35,6.44,.06+i*.098,.052,3.1,shut,ry=math.pi/2,v=14)     # roller door
box(-2.98,6.42,1.35,.14,.16,2.75,dark); box(.28,6.42,1.35,.14,.16,2.75,dark); box(-1.35,6.38,2.72,3.4,.3,.34,dark)
for i,(x,y,m) in enumerate(((-1.7,2.1,blue),(-.65,2.1,vin),(-1.7,3.15,vin),(-.65,3.15,blue),(-1.7,4.2,blue),(-.65,4.2,vin))): box(x,y,.03,1.03,1.03,.05,m,bevel=.012)
def bag(x,y,m,r=.2,h=1.25,z=1.5):
    cyl(x,y,z,r,h,m,v=48,bevel=.05); 
    for dz in (.18,-.22): cyl(x,y,z+dz,r+.004,.09,node_mat('tape',(.5,.5,.48),.6,bump=.2),v=48)
    for k in range(4): a=k*math.pi/2+.4; rod((x+r*.85*math.cos(a),y+r*.85*math.sin(a),z+h/2),(x,y,z+h/2+.45),.011,steel)
    rod((x,y,z+h/2+.45),(x,y,2.9),.01,steel)
bag(-1.15,3.6,red)
box(1.95,6.2,1.15,2.3,.5,.07,wood); box(1.95,6.2,1.95,2.3,.34,.05,wood)
for x in (.95,2.95): box(x,6.2,.58,.09,.42,1.15,wood)
for x,z,sx,sz,m in ((1.2,1.32,.34,.28,card),(1.62,1.36,.3,.36,card),(2.4,1.3,.42,.24,vin),(1.15,2.1,.3,.26,card),(2.0,2.08,.5,.22,blue),(2.75,2.14,.24,.32,red)): box(x,6.15,z,sx,.3,sz,m,rz=random.uniform(-.1,.1),bevel=.008)
box(1.75,3.2,.44,.32,1.25,.08,red,bevel=.03); 
for y in (2.72,3.68): box(1.75,y,.2,.4,.06,.4,steel)
rod((.95,3.85,.98),(2.55,3.85,.98),.016,steel)
for x in (1.02,1.1,2.4,2.48): cyl(x,3.85,.98,.21,.05,dark,ry=math.pi/2,v=36)
for x in (1.35,2.15): box(x,3.85,.5,.05,.05,1,steel)
for x,y in ((2.75,4.7),(2.95,4.4),(3.05,4.85)): 
    ball(x,y,.13,.13,dark)
    bpy.ops.mesh.primitive_torus_add(major_radius=.075,minor_radius=.018,location=(x,y,.29),rotation=(math.pi/2,0,.3)); put(bpy.context.object,dark,True)
bpy.ops.mesh.primitive_torus_add(major_radius=.36,minor_radius=.13,major_segments=48,location=(-3.15,4.9,.5),rotation=(0,math.pi/2-.2,0)); put(bpy.context.object,node_mat('tyre',(.012,.012,.012),.8,bump=.5),True)
pp=node_mat('pp',(.55,.5,.42),.8,bump=.05); box(-3.47,3.4,1.95,.01,.62,.9,pp); box(-3.47,2.3,1.9,.01,.5,.72,node_mat('pp2',(.4,.03,.02),.8))
text('FIGHT NIGHT',(-3.455,3.4,2.2),(math.pi/2,0,math.pi/2),.13,node_mat('i1',(.4,.02,.02),.8)); 
bulb=emis('bulb',(1,.66,.32),120); ball(-.2,2.9,2.42,.045,bulb); rod((-.2,2.9,2.46),(-.2,2.9,3.0),.008,dark); cyl(-.2,2.9,2.5,.03,.07,dark)
light('POINT',(-.2,2.9,2.38),(0,0,0),190,(1,.68,.38),.05); tube=emis('tube',(.75,.88,1),9); box(1.9,5.4,2.98,1.2,.05,.05,tube); light('AREA',(1.9,5.3,2.9),(1.9,5.6,0),42,(.72,.86,1),1.1)
light('AREA',(-1.35,6.2,.1),(-1.2,2,.3),26,(.35,.5,1),2.8,sy=.08)
haze(0,3,1.55,7,7,3.05,.03,(1,.96,.9),.4)
camera((2.05,-1.75,1.42),(-.28,4.4,1.36),24,3.2,5.6)
render(out,spp,pct,.55,threads=thr)
