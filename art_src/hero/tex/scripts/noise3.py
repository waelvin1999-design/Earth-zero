import numpy as np
M32=np.uint64(0xFFFFFFFF)
def _hash(ix,iy,iz,seed):
    h=(ix.astype(np.int64)*np.int64(73856093))^(iy.astype(np.int64)*np.int64(19349663))^(iz.astype(np.int64)*np.int64(83492791))^np.int64(seed*2654435761)
    h=h.astype(np.uint64)&M32
    h^=h>>np.uint64(16); h=(h*np.uint64(0x7feb352d))&M32
    h^=h>>np.uint64(15); h=(h*np.uint64(0x846ca68b))&M32
    h^=h>>np.uint64(16)
    return h
def _u(h,k):  # k-th float in [0,1) from hash
    h=(h*np.uint64(2654435761+k*40503)+np.uint64(k*97))&M32
    h^=h>>np.uint64(13); h=(h*np.uint64(0x5bd1e995))&M32; h^=h>>np.uint64(15)
    return (h&np.uint64(0xFFFFFF)).astype(np.float64)/16777216.0
G12=np.array([[1,1,0],[-1,1,0],[1,-1,0],[-1,-1,0],[1,0,1],[-1,0,1],[1,0,-1],[-1,0,-1],[0,1,1],[0,-1,1],[0,1,-1],[0,-1,-1],[1,1,0],[-1,1,0],[0,-1,1],[0,-1,-1]],np.float64)
_PT={}
def _perm(seed):
    if seed not in _PT:
        r=np.random.RandomState(seed%(2**31)); pt=r.permutation(4096).astype(np.int32); _PT[seed]=np.concatenate([pt,pt])
    return _PT[seed]
def _h3(pt,ix,iy,iz):
    return pt[(pt[(pt[ix&4095]+iy)&4095]+iz)&4095]
def perlin(p,seed=0):
    pt=_perm(seed); p=np.asarray(p,np.float32)
    pi=np.floor(p); f=p-pi; pi=pi.astype(np.int32)
    w=f*f*f*(f*(f*6-15)+10)
    res=0
    for dx in (0,1):
        for dy in (0,1):
            for dz in (0,1):
                h=_h3(pt,pi[:,0]+dx,pi[:,1]+dy,pi[:,2]+dz)
                g=G12f[h&15]
                d=(f[:,0]-dx)*g[:,0]+(f[:,1]-dy)*g[:,1]+(f[:,2]-dz)*g[:,2]
                wx=w[:,0] if dx else 1-w[:,0]; wy=w[:,1] if dy else 1-w[:,1]; wz=w[:,2] if dz else 1-w[:,2]
                res=res+d*wx*wy*wz
    return res
def perlin_old(p,seed=0):
    """p: (n,3). returns approx [-1,1]"""
    pi=np.floor(p); f=p-pi; pi=pi.astype(np.int64)
    w=f*f*f*(f*(f*6-15)+10)
    res=0
    for dx in (0,1):
        for dy in (0,1):
            for dz in (0,1):
                h=_hash(pi[:,0]+dx,pi[:,1]+dy,pi[:,2]+dz,seed)
                g=G12[(h&np.uint64(15)).astype(np.int64)]
                d=(f[:,0]-dx)*g[:,0]+(f[:,1]-dy)*g[:,1]+(f[:,2]-dz)*g[:,2]
                wx=w[:,0] if dx else 1-w[:,0]; wy=w[:,1] if dy else 1-w[:,1]; wz=w[:,2] if dz else 1-w[:,2]
                res=res+d*wx*wy*wz
    return res
G12f=G12.astype(np.float32)
def fbm(p,freq,octaves=4,lac=2.0,gain=0.5,seed=0,texel=None,minfeat=2.5):
    """fractal noise; if texel (world size per texel, (n,)) given, octaves finer than minfeat texels are faded (band-limit)."""
    s=0;a=1;norm=0
    for o in range(octaves):
        f=freq*lac**o
        wgt=a
        if texel is not None:
            feat=1.0/f; r=feat/(texel*minfeat)  # >1 resolvable
            wgt=a*np.clip((r-0.5)/0.5,0,1)
        s=s+wgt*perlin(p*f+o*17.31,seed+o*101)
        norm+=a; a*=gain
    return s/norm*1.6
_RT={}
def _rnd(seed):
    if seed not in _RT: _RT[seed]=np.random.RandomState((seed+7)%(2**31)).rand(4096,4).astype(np.float32)
    return _RT[seed]
def worley(p,freq,seed=0,jitter=0.9):
    pt=_perm(seed); R=_rnd(seed)
    q=(np.asarray(p,np.float64)*freq); pi=np.floor(q).astype(np.int32); f=(q-pi).astype(np.float32)
    F1=np.full(len(p),9.0,np.float32);F2=np.full(len(p),9.0,np.float32);ID=np.zeros(len(p),np.float32)
    for dx in (-1,0,1):
        for dy in (-1,0,1):
            for dz in (-1,0,1):
                r=R[_h3(pt,pi[:,0]+dx,pi[:,1]+dy,pi[:,2]+dz)]
                fx=dx+0.5+jitter*(r[:,0]-0.5)-f[:,0]
                fy=dy+0.5+jitter*(r[:,1]-0.5)-f[:,1]
                fz=dz+0.5+jitter*(r[:,2]-0.5)-f[:,2]
                d=np.sqrt(fx*fx+fy*fy+fz*fz)
                c=d<F1
                F2=np.where(c,F1,np.minimum(F2,d))
                ID=np.where(c,r[:,3],ID)
                F1=np.where(c,d,F1)
    return F1,F2,ID
def worley_old(p,freq,seed=0,jitter=0.9):
    """returns F1, F2 (in cell units), and random [0,1) id of nearest feature"""
    q=p*freq; pi=np.floor(q).astype(np.int64); f=q-pi
    F1=np.full(len(p),9.0);F2=np.full(len(p),9.0);ID=np.zeros(len(p))
    for dx in (-1,0,1):
        for dy in (-1,0,1):
            for dz in (-1,0,1):
                h=_hash(pi[:,0]+dx,pi[:,1]+dy,pi[:,2]+dz,seed)
                fx=dx+0.5+jitter*(_u(h,1)-0.5)-f[:,0]
                fy=dy+0.5+jitter*(_u(h,2)-0.5)-f[:,1]
                fz=dz+0.5+jitter*(_u(h,3)-0.5)-f[:,2]
                d=np.sqrt(fx*fx+fy*fy+fz*fz)
                c=d<F1
                F2=np.where(c,F1,np.minimum(F2,d))
                ID=np.where(c,_u(h,4),ID)
                F1=np.where(c,d,F1)
    return F1,F2,ID
def smooth(e0,e1,x):
    t=np.clip((x-e0)/(e1-e0),0,1); return t*t*(3-2*t)
