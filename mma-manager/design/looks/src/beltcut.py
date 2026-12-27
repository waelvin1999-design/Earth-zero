import os,numpy as np,onnxruntime as o
from PIL import Image
os.chdir('/tmp/claude-0/s/820015355886/scratchpad/up'); s=o.SessionOptions(); s.intra_op_num_threads=2; bi=o.InferenceSession('onnx/birefnet.onnx',s); mean=np.array([.485,.456,.406],np.float32); std=np.array([.229,.224,.225],np.float32)
B=Image.open('../look/art/belts4.png').convert('RGB')
for i,(x0,x1) in enumerate(((60,1170),(1130,2190),(2130,3240),(3190,4250),(4190,5320))):
    im=B.crop((x0,190,x1,960)); W,H=im.size; a=(np.asarray(im.resize((1024,1024),Image.LANCZOS),np.float32)/255-mean)/std; q=bi.run(None,{'input_image':a.transpose(2,0,1)[None]})[0][0,0]; q=1/(1+np.exp(-q)) if q.min()<0 or q.max()>1.01 else q
    m=Image.fromarray((np.clip((q-.05)/.9,0,1)*255).astype(np.uint8)).resize((W,H),Image.LANCZOS); im.putalpha(m); im.save(f'../look/art/belt{i+1}.png'); print(i+1,im.getbbox(),m.getbbox())
