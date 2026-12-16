"""Measures where each character's body stands in its picture and writes src/assets/BodyX.ts (via the snippet in the
commit that added it): for each frame, the median centre of the widest opaque run of every row through the middle of the
figure (35%-78% of its height), so a hammer, sword or wing held out to one side does not move the result.
Also draws contact sheets (/tmp/cen/sheet*.png: blue = frame centre, red = body centre) to check it by eye.
Dev helper only: needs Python with Pillow, NumPy and SciPy."""
import glob, json, os; from PIL import Image, ImageDraw; import numpy as np
from scipy import ndimage
def body_x(al):
    m=al>100
    lab,n=ndimage.label(m); 
    if n==0: return None
    sz=ndimage.sum(m,lab,range(1,n+1)); main=lab==(np.argmax(sz)+1)
    ys,xs=np.nonzero(main); top,bot=ys.min(),ys.max(); h=bot-top
    cs=[]
    for y in range(int(top+0.35*h),int(top+0.78*h)):
        row=main[y]; 
        if not row.any(): continue
        # runs
        d=np.diff(np.concatenate([[0],row.astype(int),[0]])); st=np.nonzero(d==1)[0]; en=np.nonzero(d==-1)[0]
        k=np.argmax(en-st); cs.append((st[k]+en[k]-1)/2)
    return float(np.median(cs)) if cs else None
res={}
files=sorted(glob.glob('/home/claude/qala-ts/public/assets/units/*/*.webp'))
tiles=[]
for f in files:
    key=os.path.basename(f)[:-5]
    im=Image.open(f).convert('RGBA'); a=np.asarray(im)[...,3]
    W,H=im.size; nf=3 if key.endswith('_act') else 1; FW=W//nf
    xs=[]
    for k in range(nf):
        bx=body_x(a[:,k*FW:(k+1)*FW]); xs.append(None if bx is None else round(bx/FW-0.5,4))
        fr=im.crop((k*FW,0,(k+1)*FW,H)); bg=Image.new('RGBA',(FW,H),(200,210,190,255)); bg.alpha_composite(fr); bg=bg.convert('RGB').resize((160,int(160*H/FW))).crop((0,0,160,160)); d=ImageDraw.Draw(bg)
        d.line([(80,0),(80,160)],fill=(0,0,255)); 
        if bx is not None: X=bx/FW*160; d.line([(X,0),(X,160)],fill=(255,0,0))
        d.text((3,3),key+('#%d'%k if nf>1 else ''),fill='black'); tiles.append(bg)
    res[key]=xs
json.dump(res,open('/tmp/cen/est.json','w'),indent=0)
cols=10; rows=(len(tiles)+cols-1)//cols
for part in range(0,rows,8):
    S=Image.new('RGB',(cols*160,min(8,rows-part)*160),'white')
    for i,t in enumerate(tiles[part*cols:(part+8)*cols]): S.paste(t,((i%cols)*160,(i//cols)*160))
    S.save('/tmp/cen/sheet%d.png'%(part//8))
print(len(tiles),'frames', rows,'rows')
