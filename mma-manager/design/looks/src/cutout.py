# upscale + cut out: python3 -I is not needed, only local files. python3 cutout.py <n...>
import sys,json,os,numpy as np,onnxruntime as o
from PIL import Image, ImageFilter
os.chdir('/tmp/claude-0/s/820015355886/scratchpad/up'); sys.argv=['big.py','onnx/x4plus128.onnx','xp']+sys.argv[1:]
import importlib.util; sp=importlib.util.spec_from_file_location('big','big.py'); big=importlib.util.module_from_spec(sp); sp.loader.exec_module(big)
os.makedirs('cut',exist_ok=True); bi=o.InferenceSession('onnx/birefnet.onnx'); mean=np.array([.485,.456,.406],np.float32); std=np.array([.229,.224,.225],np.float32)
for n in sys.argv[3:]:
    p=f'xp/f{n}.png'
    if not os.path.exists(p):
        f,c,r,_=big.M[n]; im=Image.open(big.U+f).convert('RGB'); x0=c*134.4; big.up(im.crop((round(x0)+2,r*126+1,round(x0)+132,r*126+125))).save(p)
    im=Image.open(p).convert('RGB').crop((0,0,520,494)); a=(np.asarray(im.resize((1024,1024),Image.LANCZOS),np.float32)/255-mean)/std
    q=bi.run(None,{'input_image':a.transpose(2,0,1)[None]})[0][0,0]; q=1/(1+np.exp(-q)) if q.min()<0 or q.max()>1.01 else q
    m=Image.fromarray((np.clip((q-.04)/.92,0,1)*255).astype(np.uint8)).resize(im.size,Image.LANCZOS); 
    # pull the dark background colour out of the soft edge
    A=np.asarray(m,np.float32)[:,:,None]/255; I=np.asarray(im,np.float32); fg=np.asarray(im.filter(ImageFilter.MedianFilter(5)),np.float32); 
    solid=(A>.92).astype(np.float32); num=I*solid; den=solid.copy()
    for k in (3,7,15): 
        b=lambda x:np.asarray(Image.fromarray(np.clip(x,0,255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(k)),np.float32)
        N=np.stack([b(num[:,:,c]) for c in range(3)],2); D=b(den[:,:,0]*255)[:,:,None]/255; fill=N/np.maximum(D,1e-3); I=np.where((A<.92)&(D>.04),I*A+fill*(1-A),I)
    Image.fromarray(np.dstack([np.clip(I,0,255),A*255]).astype(np.uint8),'RGBA').save(f'cut/f{n}.png'); print(n,'ok',round(float(A.mean()),2))
