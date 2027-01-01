# the pictures for the user: a label strip and the screens under it
from PIL import Image, ImageDraw, ImageFont
import sys
L='/tmp/claude-0/s/820015355886/scratchpad/look/'
def sheet(out,letter,name,files):
    ims=[(t,Image.open(L+f).convert('RGB')) for t,f in files]; w=ims[0][1].size[0]; f1=ImageFont.truetype(L+'fonts/anton-400-normal.ttf',74); f2=ImageFont.truetype(L+'fonts/roboto-condensed-600-normal.ttf',40)
    H=118+sum(i.size[1]+70 for _,i in ims)+10; S=Image.new('RGB',(w,H),(10,11,14)); d=ImageDraw.Draw(S); d.text((36,8),f'{letter}   {name}',font=f1,fill=(255,255,255)); y=118
    for t,i in ims: d.text((36,y+6),t,font=f2,fill=(190,198,210)); S.paste(i,(0,y+62)); y+=i.size[1]+70
    S.save(L+out,quality=91,subsampling=0); print(out,S.size)
if __name__=='__main__':
    sheet('Look_A_Iron_Gym.jpg','A','IRON GYM',[('Home','fa_home.png'),('Fight offers','fa_off.png'),('Home at the start of the game, in your garage','fa_start.png')])
    sheet('Look_B_Fight_Night.jpg','B','FIGHT NIGHT',[('Home','fb_home.png'),('Fight offers','fb_off.png')])
    sheet('Look_C_Champion.jpg','C','CHAMPION',[('Home','fc_home.png'),('Fight offers','fc_off.png')])
