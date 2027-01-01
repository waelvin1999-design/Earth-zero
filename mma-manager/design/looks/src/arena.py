import sys; sys.path.insert(0,'/tmp/claude-0/s/820015355886/scratchpad/look')
from bl import *
from PIL import Image, ImageDraw, ImageFont
out=sys.argv[1]; pct=int(sys.argv[2]); spp=int(sys.argv[3]); thr=int(sys.argv[4]) if len(sys.argv)>4 else 4
reset(); world((.004,.005,.012),1)
def screen(p,a,b,c1,c2):
    W,H=1200,420; im=Image.new('RGBA',(W,H)); d=ImageDraw.Draw(im)
    for x in range(W): t=x/W; d.line([(x,0),(x,H)],fill=tuple(int(c1[i]*(1-t)+c2[i]*t) for i in range(3))+(255,))
    f=ImageFont.truetype(R+'fonts/kanit-900-italic.ttf',190); f2=ImageFont.truetype(R+'fonts/kanit-800-italic.ttf',92)
    w=d.textlength(a,font=f); d.text(((W-w)/2,18),a,font=f,fill=(255,255,255,255)); w=d.textlength(b,font=f2); d.text(((W-w)/2,252),b,font=f2,fill=(255,225,90,255)); im.save(p); return p
s1=screen(R+'art/s1.png','FIGHT NIGHT','MAIN EVENT',(190,8,20),(20,50,190))
vin=node_mat('vinyl',(.012,.012,.015),.36,0,bump=.1,bscale=30,var=.1); red=node_mat('red',(.45,.006,.01),.35); steel=node_mat('steel',(.4,.41,.43),.35,1); dark=node_mat('dark',(.02,.02,.026),.6,.3); canvas=node_mat('canvas',(.55,.55,.57),.7,0,bump=.1,bscale=60)
box(0,4,-.05,60,60,.1,node_mat('fl',(.01,.01,.014),.28,0,var=.15,vscale=1))
CX,CY=-2.6,2.6; led=emis('led',(1,.05,.08),14); ledb=emis('ledb',(.05,.25,1),14)
cage(CX,CY,0,3.7,1.95,vin,red,canvas,1.05,32,led=led)
text('IRON WILL',(CX,CY-.5,1.1),(0,0,0),1.5,node_mat('ink',(.4,.01,.02),.7),font='kanit-900-italic',ext=.001)
# stands with a crowd: small head and shoulder bumps, seen only as shapes
import bmesh
bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=10,v_segments=8,radius=.12)
for v in bm.verts: v.co.z=v.co.z*1.2+.42
g=bmesh.ops.create_uvsphere(bm,u_segments=10,v_segments=8,radius=.24)
for v in g['verts']: v.co.y*=.6; v.co.z=v.co.z*1.0+.12
me=bpy.data.meshes.new('p'); bm.to_mesh(me); bm.free()
for p in me.polygons: p.use_smooth=True
crowd=[node_mat(f'c{i}',c,.8) for i,c in enumerate(((.03,.03,.035),(.07,.06,.06),(.02,.025,.05),(.08,.02,.02),(.12,.11,.1)))]; meshes=[]
for m in crowd: q=me.copy(); q.materials.append(m); meshes.append(q)
phone=emis('ph',(.8,.9,1),26); n=0
for k in range(15):
    r=11.2+k*.92; z=.2+k*.55; a=-.15; 
    for i in range(48):
        b0=-.35+i*(math.pi+.7)/48; b1=b0+(math.pi+.7)/48+.004; o=quad([(CX+1.4+r*math.cos(b0),CY+r*math.sin(b0),z-.02),(CX+1.4+r*math.cos(b1),CY+r*math.sin(b1),z-.02),(CX+1.4+(r+.95)*math.cos(b1),CY+(r+.95)*math.sin(b1),z-.02),(CX+1.4+(r+.95)*math.cos(b0),CY+(r+.95)*math.sin(b0),z-.02)],dark)
    a=-.35
    while a<math.pi+.35:
        a+=.56/r*random.uniform(.85,1.25)
        if random.random()<.06 or abs(a-1.05)<.045 or abs(a-2.2)<.045: continue
        o=bpy.data.objects.new('p',random.choice(meshes)); x,y=CX+1.4+r*math.cos(a),CY+r*math.sin(a); o.location=(x,y,z+random.uniform(0,.12)); s=random.uniform(.9,1.1); o.scale=(s,s,s*random.choice((1,1,1.45))); o.rotation_euler=(0,0,a+math.pi/2+random.uniform(-.3,.3)); bpy.context.collection.objects.link(o); n+=1
        if random.random()<.075: ball(x+.1,y-.25,z+.72+random.uniform(0,.2),.022,phone,s=8)
print('crowd',n)
# lighting rig
for y in (-1.0,2.6,6.2): rod((-11,y,7.6),(9,y,7.6),.05,steel); rod((-11,y,8.0),(9,y,8.0),.05,steel)
for x in (-9,-5.8,-2.6,.6,3.8,7): rod((x,-1,7.6),(x,6.2,7.6),.05,steel)
hot=emis('hot',(1,.97,.92),130); hr=emis('hr',(1,.05,.08),90); hb=emis('hb',(.08,.3,1),90)
for x in (-5.4,-3.5,-1.7,.2):
    for y in (.6,4.6): ball(x,y,7.35,.11,hot,s=12); light('SPOT',(x,y,7.1),(CX+(x-CX)*.55,CY+(y-CY)*.55,1),2600,(1,.96,.9),.08,.55,30)
for i,(x,y,tx,ty,tz) in enumerate(((-10,5.8,-1.5,1.5,1),(-9.2,3.2,-3,5,1.4),(-8,7.6,2,3,.4),(-6.6,8.6,-6.5,-1,0))): ball(x,y,7.3,.12,hr,s=12); light('SPOT',(x,y,7.05),(tx,ty,tz),9000,(1,.02,.05),.05,.3,11)
for i,(x,y,tx,ty,tz) in enumerate(((6.4,5.8,-1.5,1.2,1),(5.4,3.2,-1.5,5,1.4),(4.2,7.6,-6,3,.4),(2.2,8.6,3.2,-1,0),(7.6,2,2.5,4.5,0))): ball(x,y,7.3,.12,hb,s=12); light('SPOT',(x,y,7.05),(tx,ty,tz),11000,(.04,.17,1),.05,.3,11)
# hanging screens
sm=image_mat('s1',s1,False,.5,0,(1,1),None,1.7)
def scr(x,y,z,w,h,rz):
    dx,dy=math.cos(rz)*w/2,math.sin(rz)*w/2; box(x,y+.12,z,w+.2,.14,h+.2,dark,rz=rz); quad([(x-dx,y-dy,z-h/2),(x+dx,y+dy,z-h/2),(x+dx,y+dy,z+h/2),(x-dx,y-dy,z+h/2)],sm)
scr(1.6,8.6,5.9,5.0,1.75,-.12); scr(-9.6,8.4,5.6,4.4,1.54,.5)
light('AREA',(-12,4,4),(-2,3,2),190,(1,.04,.07),6); light('AREA',(9,4,4),(-1,3,2),240,(.05,.22,1),6); light('AREA',(-1,16,9),(-1,8,2),150,(.5,.55,.9),14,sy=3)
haze(-1,5,4.2,26,24,8.6,.02,(.95,.96,1),.55)
camera((3.0,-7.4,2.05),(-.35,4.2,2.75),24,1.5,10.2)
render(out,spp,pct,.38,threads=thr)
