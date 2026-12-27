# 4x portraits from the original sheets. python3 -I big.py <model> <out> <n...>
import sys,json,os,time,numpy as np,onnxruntime as o
from PIL import Image
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from src import U
M=json.load(open('src.json')); s=o.InferenceSession(sys.argv[1]); out=sys.argv[2]; os.makedirs(out,exist_ok=True)
def up(im): # any size: 128 tiles, blended
    w,h=im.size; W,H=max(w,128),max(h,128); P=Image.new('RGB',(W,H)); P.paste(im.resize((W,H),Image.LANCZOS) if (W-w)<4 and (H-h)<4 else im,(0,0)); a=np.asarray(P,np.float32)/255; acc=np.zeros((H*4,W*4,3)); wt=np.zeros((H*4,W*4,1))
    r=np.minimum(np.arange(512),511-np.arange(512))+1; w1=np.minimum(r,48)/48.; k=(w1[:,None]*w1[None,:])[:,:,None]
    xs=sorted({min(x,W-128) for x in range(0,W,104)}|{W-128}); ys=sorted({min(y,H-128) for y in range(0,H,104)}|{H-128})
    for y in ys:
        for x in xs:
            t=a[y:y+128,x:x+128].transpose(2,0,1)[None]; q=s.run(None,{s.get_inputs()[0].name:t})[0][0].transpose(1,2,0); acc[y*4:y*4+512,x*4:x*4+512]+=q*k; wt[y*4:y*4+512,x*4:x*4+512]+=k
    return Image.fromarray((np.clip(acc/wt,0,1)*255).astype(np.uint8))
if __name__=='__main__':
    for n in sys.argv[3:]:
        t=time.time(); f,c,r,_=M[n]; im=Image.open(U+f).convert('RGB'); x0=c*134.4; im=im.crop((round(x0)+2,r*126+1,round(x0)+132,r*126+125)); g=up(im); g.save(f'{out}/f{n}.png'); print(n,im.size,g.size,round(time.time()-t,1),'s')
