# Rasterize base.obj body (and helpers) into UV space: per-texel 3D position, normal, dP/du, dP/dv, group id.
import numpy as np, objparse, sys
N=int(sys.argv[1]) if len(sys.argv)>1 else 2048
V,VT,G=objparse.load()
# vertex normals from body
def tris_of(faces):
    T=[];TT=[]
    for vi,ti in faces:
        for k in range(1,len(vi)-1):
            T.append([vi[0],vi[k],vi[k+1]]);TT.append([ti[0],ti[k],ti[k+1]])
    return np.array(T),np.array(TT)
names=[g for g in G if not g.startswith('joint')]
VN=np.zeros_like(V)
Tb,_=tris_of(G['body'])
fn=np.cross(V[Tb[:,1]]-V[Tb[:,0]],V[Tb[:,2]]-V[Tb[:,0]])
for k in range(3): np.add.at(VN,Tb[:,k],fn)
for g in names:
    if g=='body':continue
    T,_=tris_of(G[g]); f=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]])
    for k in range(3): np.add.at(VN,T[:,k],f)
VN/=np.linalg.norm(VN,axis=1,keepdims=True)+1e-12
P=np.zeros((N,N,3),np.float32);NR=np.zeros((N,N,3),np.float32)
DU=np.zeros((N,N,3),np.float32);DV=np.zeros((N,N,3),np.float32)
GID=np.full((N,N),-1,np.int16); CNT=np.zeros((N,N),np.uint8)
for gi,g in enumerate(names):
    T,TT=tris_of(G[g])
    for t,tt in zip(T,TT):
        uv=VT[tt]*N; uv[:,1]=N-uv[:,1]  # image coords (x right, y down)
        x0=int(np.floor(uv[:,0].min()));x1=int(np.ceil(uv[:,0].max()))
        y0=int(np.floor(uv[:,1].min()));y1=int(np.ceil(uv[:,1].max()))
        x0=max(x0,0);y0=max(y0,0);x1=min(x1,N-1);y1=min(y1,N-1)
        if x1<x0 or y1<y0: continue
        xs,ys=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5)
        a,b,c=uv
        d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if abs(d)<1e-12: continue
        w0=((b[1]-c[1])*(xs-c[0])+(c[0]-b[0])*(ys-c[1]))/d
        w1=((c[1]-a[1])*(xs-c[0])+(a[0]-c[0])*(ys-c[1]))/d
        w2=1-w0-w1
        m=(w0>=-1e-4)&(w1>=-1e-4)&(w2>=-1e-4)
        if not m.any(): continue
        yy=(ys[m]-.5).astype(int);xx=(xs[m]-.5).astype(int)
        W=np.stack([w0[m],w1[m],w2[m]],1)
        P[yy,xx]=W@V[t]; n=W@VN[t]; NR[yy,xx]=n/np.linalg.norm(n,axis=1,keepdims=True)
        # dP/du, dP/dv (u right, v up) per triangle
        e1=V[t[1]]-V[t[0]];e2=V[t[2]]-V[t[0]]
        q1=VT[tt[1]]-VT[tt[0]];q2=VT[tt[2]]-VT[tt[0]]
        det=q1[0]*q2[1]-q2[0]*q1[1]
        if abs(det)>1e-14:
            DU[yy,xx]=(e1*q2[1]-e2*q1[1])/det; DV[yy,xx]=(e2*q1[0]-e1*q2[0])/det
        GID[yy,xx]=gi; CNT[yy,xx]+=1
print('overlap texels',(CNT>1).sum(),'covered',(GID>=0).sum())
np.savez_compressed('/home/user/Earth-zero/art_src/hero/tex/raster_%d.npz'%N,P=P,N=NR,DU=DU,DV=DV,GID=GID,CNT=CNT,names=np.array(names))
# joints
J={g:V[np.unique([x for f in G[g] for x in f[0]])].mean(0) for g in G if g.startswith('joint')}
np.save('/home/user/Earth-zero/art_src/hero/tex/joints.npy',J,allow_pickle=True)
