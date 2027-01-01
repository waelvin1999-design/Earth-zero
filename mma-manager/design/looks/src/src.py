# find every portrait of the game in the user's original sheets (10 x 6 cells of 134 x 126)
from PIL import Image
import numpy as np, os, json
U='/root/.claude/uploads/ac9c4385-0971-5f81-bfcf-cb654afa51f7/'
SH=[f for f in sorted(os.listdir(U)) if f.endswith('.jpg') and Image.open(U+f).size==(1344,756)]
A=[Image.open('/home/user/Earth-zero/mma-manager/img/faces.jpg').convert('RGB'),Image.open('/home/user/Earth-zero/mma-manager/img/faces2.jpg').convert('RGB')]
def atlas(n):
    a,k=(A[0],n) if n<360 else (A[1],n-360); x,y=k%20,k//20; return a.crop((x*112,y*112,x*112+112,y*112+112))
if __name__=='__main__':
    C=[];K=[]
    for s in SH:
        im=Image.open(U+s).convert('RGB')
        for r in range(6):
            for c in range(10):
                x0=c*134.4; b=(round(x0+4.2),0+r*126,round(x0+130.2),r*126+126); C.append(np.asarray(im.crop(b).resize((28,28),Image.BOX),float).ravel()); K.append([s,c,r])
    C=np.array(C); C=(C-C.mean(1,keepdims=True))/C.std(1,keepdims=True); M={}; low=[]
    for n in range(780):
        v=np.asarray(atlas(n).resize((28,28),Image.BOX),float).ravel(); v=(v-v.mean())/v.std(); d=C@v/len(v); j=int(d.argmax()); M[n]=K[j]+[round(float(d[j]),3)]; low.append(d[j])
    json.dump(M,open('src.json','w')); print(len(SH),'sheets; worst match',min(low),'mean',np.mean(low),'distinct',len({tuple(v[:3]) for v in M.values()}))
