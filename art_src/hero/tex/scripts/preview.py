# quick ortho point-splat previews of UV-space data on 3D positions
import numpy as np
from PIL import Image
def splat(P,C,view='front',center=(0,7.0,0.8),half=1.2,res=512,N=None,light=True):
    P=np.asarray(P);C=np.asarray(C,np.float32)
    if C.ndim==1: C=np.repeat(C[:,None],3,1)
    if view=='front': u,v,d,ld=P[:,0],P[:,1],P[:,2],np.array([0.3,0.4,0.85])
    elif view=='back': u,v,d,ld=-P[:,0],P[:,1],-P[:,2],np.array([-0.3,0.4,-0.85])
    elif view=='left': u,v,d,ld=-P[:,2],P[:,1],P[:,0],np.array([0.85,0.4,-0.3])
    elif view=='right': u,v,d,ld=P[:,2],P[:,1],-P[:,0],np.array([-0.85,0.4,0.3])
    cu={'front':center[0],'back':-center[0],'left':-center[2],'right':center[2]}[view]
    x=((u-cu)/half*0.5+0.5)*res; y=(0.5-(v-center[1])/half*0.5)*res
    m=(x>=0)&(x<res)&(y>=0)&(y<res)
    x=x[m].astype(int);y=y[m].astype(int);d=d[m];c=C[m]
    if N is not None and light:
        sh=np.clip(N[m]@(ld/np.linalg.norm(ld)),0,1)*0.75+0.25; c=c*sh[:,None]
    o=np.argsort(d); x,y,c=x[o],y[o],c[o]
    img=np.zeros((res,res,3),np.float32); img[y,x]=c
    return img
def save(imgs,path):
    a=np.concatenate(imgs,1); Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)).save(path)
