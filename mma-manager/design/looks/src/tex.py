# textures: brush strokes, grunge, steel, leather, brushed gold, halftone (all generated here)
import numpy as np
from PIL import Image, ImageFilter
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, zoom
O='/tmp/claude-0/s/820015355886/scratchpad/look/art/'; rng=np.random.default_rng(5)
def noise(h,w,s,oct=5,p=.55,wrap=True):
    o=np.zeros((h,w)); a=1; t=0
    for i in range(oct):
        n=gaussian_filter(rng.standard_normal((h,w)),max(.6,s/2**i),mode='wrap' if wrap else 'reflect'); n/=n.std(); o+=n*a; t+=a; a*=p
    return o/o.std()
def norm(x): return (x-x.min())/(x.max()-x.min())
# 1 grunge: light scratches and dark stains, tile 768
n=noise(768,768,46); f=noise(768,768,5,4); al=np.clip((n*.55+f*.75-.55)*.42,0,1); Image.fromarray(np.dstack([np.full((768,768,3),0,np.uint8),(al*255).astype(np.uint8)]),'RGBA').save(O+'stain.png')
S=np.zeros((768,768)); yy,xx=np.mgrid[0:768,0:768]
for i in range(150):
    x0,y0=rng.uniform(0,768,2); an=rng.normal(.35,.5); L=rng.uniform(20,240); w=rng.uniform(.4,1.1); dx,dy=np.cos(an),np.sin(an); u=(xx-x0)*dx+(yy-y0)*dy; v=-(xx-x0)*dy+(yy-y0)*dx; S=np.maximum(S,np.exp(-(v/w)**2)*((u>0)&(u<L))*rng.uniform(.15,.8)*np.clip(1-u/L,0,1))
S*=np.clip(.6+noise(768,768,9,3)*.5,0,1); Image.fromarray(np.dstack([np.full((768,768,3),255,np.uint8),(np.clip(S,0,1)*255).astype(np.uint8)]),'RGBA').save(O+'scratch.png')
# 2 brush strokes as masks
def brush(w,h,seed,rag=.07,dry=.35):
    r=np.random.default_rng(seed); y=np.arange(h); b=gaussian_filter(r.standard_normal(h),1.1); b/=b.std(); c=gaussian_filter(r.standard_normal(h),h/14); c/=c.std()
    st=(.035+rag*np.clip(.5+b*.35+c*.35,0,1.6))*w; en=w-(.02+rag*1.7*np.clip(.5+gaussian_filter(r.standard_normal(h),1.2)*1.1+c[::-1]*.3,0,2))*w; X=np.arange(w)[None,:]
    a=np.clip((X-st[:,None])/3,0,1)*np.clip((en[:,None]-X)/3,0,1); str_=gaussian_filter(r.standard_normal((h,w)),(.7,46)); str_/=str_.std(); g=gaussian_filter(r.standard_normal((h,w)),(1.4,16)); g/=g.std(); fade=np.clip((X/w-.55)/.45,0,1)**1.4+np.clip((.1-X/w)/.1,0,1)*.5
    a*=np.clip(1.25-dry*fade*2.4*np.clip(str_*.7+g*.4+.35,0,3),0,1); e=np.minimum(y,h-1-y)[:,None]/h; wob=gaussian_filter(r.standard_normal((h,w)),(.1,30)); wob/=wob.std(); a*=np.clip((e-.035-.03*np.clip(wob,-1,1.6))/.02,0,1)
    return np.clip(a,0,1)
for i,(w,h,rg,dr) in enumerate(((1100,190,.05,.42),(760,170,.06,.38),(420,130,.07,.4),(900,300,.05,.34))): a=brush(w,h,11+i,rg,dr); Image.fromarray(np.dstack([np.full((h,w,3),255,np.uint8),(a*255).astype(np.uint8)]),'RGBA').save(O+f'brush{i+1}.png')
# 3 steel for lettering: light plate with wear
h,w=300,1400; st=gaussian_filter(rng.standard_normal((h,w)),(.6,24),mode='wrap'); st/=st.std(); n=noise(h,w,20); f=noise(h,w,3,3); base=.86+st*.035+n*.05; hole=np.clip((n*.5+f*.8-1.0)*.9,0,1); base=base*(1-hole*.72); gr=np.linspace(1.07,.72,h)[:,None]; v=np.clip(base*gr,0,1); Image.fromarray((np.dstack([v*.985,v*.995,v*1.0])*255).clip(0,255).astype(np.uint8)).save(O+'steel.png')
# 4 leather, tile 640
N=640; pts=rng.uniform(0,N,(2600,2)); P=np.concatenate([pts+np.array([i*N,j*N]) for i in(-1,0,1) for j in(-1,0,1)]); wx=noise(N,N,14,3)*2.2; wy=noise(N,N,14,3)*2.2; yy,xx=np.mgrid[0:N,0:N]; d,_=cKDTree(P).query(np.stack([xx+wx,yy+wy],-1).reshape(-1,2),k=2); e=(d[:,1]-d[:,0]).reshape(N,N); H=np.clip(e/5.5,0,1)**.6; H=gaussian_filter(H,.8,mode='wrap')+noise(N,N,2,2)*.03+noise(N,N,60,3)*.05; gy,gx=np.gradient(H); L=np.clip(.5+(-gx*.8-gy*1.1)*1.9,0,1); v=.052+.115*L**1.7*(.6+.4*H); C=np.dstack([v*1.12,v*1.0,v*.9]); Image.fromarray((np.clip(C,0,1)*255).astype(np.uint8)).save(O+'leather.png')
# 5 brushed gold, tile 900 x 300
h,w=300,900; s=gaussian_filter(rng.standard_normal((h,w)),(.55,60),mode='wrap'); s/=s.std(); t=np.linspace(0,1,h)[:,None]; g=.72+.24*np.cos((t-.2)*np.pi*1.25)+s*.035+noise(h,w,80,2)*.02; g=np.clip(g,0,1); C=np.dstack([np.interp(g,[0,.35,.7,1],[70,176,238,255]),np.interp(g,[0,.35,.7,1],[42,122,190,244]),np.interp(g,[0,.35,.7,1],[12,44,98,196])]); Image.fromarray(C.astype(np.uint8)).save(O+'gold.png')
print('textures ok')
