"""Rebuild `forest_*.webp` from the CC0 maps named in docs/foliage-daylight.md.
Requires Pillow and the independently obtained source downloads. Writes only
the six vegetation maps in --output; nothing is fetched automatically.
"""
from pathlib import Path
from PIL import Image,ImageDraw,ImageOps,ImageEnhance,ImageFilter
from random import Random
from math import sin,cos,pi,sqrt,atan2,degrees
import argparse,io,zipfile,hashlib
cli=argparse.ArgumentParser(description=__doc__)
cli.add_argument('--input',type=Path,required=True)
cli.add_argument('--output',type=Path,required=True)
cfg=cli.parse_args()
d=cfg.input;out=cfg.output
out.mkdir(parents=True,exist_ok=True)
inputs=['lawn.zip','leaf.jpg','mask.png','bark.jpg','bark-normal.jpg','grass.jpg']
for name in inputs:
 if not (d/name).is_file():cli.error(f'Missing {d/name}. See docs/foliage-daylight.md.')
R=Image.Resampling.LANCZOS
Z=zipfile.ZipFile(d/'lawn.zip')
def save(im,n,q):
 dest=out/('forest_'+n+'.webp')
 temp=dest.with_suffix('.new.webp')
 im.save(temp,quality=q,method=6,alpha_quality=99,exact=True)
 temp.replace(dest)
def lawn(n):
 return Image.open(io.BytesIO(Z.read('Grass001_1K-JPG_'+n+'.jpg')))
save(ImageEnhance.Color(lawn('Color')).enhance(.94).resize((768,768),R),'sod',80)
save(lawn('NormalGL').resize((512,512),R),'sod_normal',79)
save(Image.open(d/'grass.jpg').resize((512,512),R),'floor_litter',78)
save(ImageEnhance.Color(Image.open(d/'bark.jpg')).enhance(.82).resize((768,768),R),'bark',80)
save(Image.open(d/'bark-normal.jpg').resize((512,512),R),'bark_normal',80)
scan=Image.open(d/'leaf.jpg').convert('RGB')
B=Image.open(d/'mask.png').convert('L')
leafBox=[(4,19,161,495),(157,30,333,401),(343,39,483,354),(497,52,648,359),(675,36,820,403),(6,637,168,1006),(220,605,360,977),(428,630,560,972)]
def leaf_texture(seed,kind):
 rng=Random(seed)
 i=seed%len(leafBox)
 crop=Image.merge('RGBA',(*scan.crop(leafBox[i]).split(),B.crop(leafBox[i])))
 # Preserve the inspected scan's photographic veins and scars through a
 # normalized temperate outline. Grayscale padding outside the leaf is
 # extended first so no black pixels survive inside the generated mask.
 opaque=Image.new('RGB',crop.size,(95,113,45));opaque.paste(crop,(0,0),crop.getchannel('A'))
 raw=ImageOps.autocontrast(opaque.resize((120,174),R).convert('L'),cutoff=(4,0))
 raw=ImageEnhance.Sharpness(raw).enhance(.96)
 pix=raw.load();norm=Image.new('RGBA',(120,174));p=norm.load()
 hue=[rng.uniform(69,107),rng.uniform(84,129),rng.uniform(26,53)]
 for y in range(174):
  for x in range(120):
   a=(pix[x,y]-106)*.34-(abs(x-55)/67)**1.5*9.9
   p[x,y]=tuple(max(0,min(255,round(v+a*w))) for v,w in zip(hue,[.75,.79,.40]))+(255,)
 sd=ImageDraw.Draw(norm)
 # Central and lateral tapering veins add detail if the original leaf
 # sample is rotated, compressed or truncated by the mask silhouette.
 sd.line((60,161,59,34,61,9),fill=tuple(int(x*.91+16) for x in hue)+(255,),width=2)
 for side in [-1,1]:
  for j in range(6):
   y=140-j*19
   sd.line((59,y,59+side*(17+j%2*5),y-17,59+side*(36+j%3*3),y-29),fill=tuple(int(x*.87+15) for x in hue)+(255,),width=1)
 mask=Image.new('L',(120,174)); md=ImageDraw.Draw(mask)
 if kind==0:
  # Elm-like: double-serrated asymmetrical broad oval, long point.
  pts=[]
  for yy in range(5,166,2):
   z=(yy-5)/160;w=52*(sin(pi*z)**.81)*(1.1-.46*z)
   serr=1.36*sin(z*pi*64)+.80*cos(z*pi*111)
   pts.append((60+w+serr+5*sin(z*pi),yy))
  for yy in range(165,3,-2):
   z=(yy-5)/160;w=52*(sin(pi*min(1,max(0,z)))**.81)*(1.1-.42*z)
   serr=1.7*sin(z*pi*63-.44)+.69*cos(z*pi*103)
   pts.append((60-w-serr+3*sin(z*pi*1.3),yy))
  md.polygon(pts,fill=255)
 else:
  # Multi-lobed maple leaf. The curved profile is drawn from a radius
  # envelope rather than converting narrow coastal leaves directly.
  ort=[(60,162),(54,145),(44,140),(33,139),(29,134),(18,133),(8,125),(12,120),(4,110),(11,108),(6,93),(20,95),(21,82),(32,87),(36,97),(39,79),(34,67),(41,68),(46,53),(48,56),(58,19),(61,6),(66,29),(72,57),(75,54),(80,69),(87,64),(80,91),(83,97),(90,83),(99,82),(101,91),(113,88),(107,102),(117,109),(109,112),(113,121),(108,130),(92,131),(86,140),(72,143),(65,150)]
  md.polygon(ort,fill=255)
 md.line((60,146,61,172),fill=196,width=2)
 norm.putalpha(mask.filter(ImageFilter.GaussianBlur(.33)))
 return norm
leaves={(k,j):leaf_texture(j+169,k) for k in (0,1) for j in range(8)}
S=768
atlas=Image.new('RGBA',(S*2,S*2),(92,111,48,1))
for idx in range(4):
 k=idx//2
 rng=Random(2009+idx*28)
 t=Image.new('RGBA',(S,S),(99,112,50,1))
 stem=ImageDraw.Draw(t)
 def stroke(points,w):
  stem.line(points,fill=(88,73,45,245),width=max(1,round(w)),joint='curve')
  if w>1.9:stem.line([(a-1,b-1) for a,b in points],fill=(121,100,60,188),width=max(1,round(w*.26)),joint='curve')
 def put(x,y,dx,dy,leaf):
  v=leaves[k,rng.randrange(8)]
  l=leaf*rng.uniform(.98,1.34); w=l*(.66 if k==0 else .95)*rng.uniform(.75,1.1)
  v=v.resize((round(w),round(l)),R)
  phi=degrees(atan2(-dy,dx))-90
  v=v.rotate(phi,resample=Image.Resampling.BICUBIC,expand=True)
  t.alpha_composite(v,(round(x-v.width*.5),round(y-v.height*.5)))
 tips=[]
 for j in range(5 if idx%2==1 else 6):
  a=pi*(1.16+.16*j)+rng.uniform(-.16,.16)
  root=(380+43*sin(j*.69),700-j*11)
  L=rng.uniform(415,561)*(1-.045*abs(j-2))
  ux,uy=cos(a),sin(a)
  tip=(root[0]+L*ux,root[1]+L*uy)
  seg=lambda j:(root[0]+(tip[0]-root[0])*j+29*sin(j*pi)*sin(a*.91),root[1]+(tip[1]-root[1])*j+19*sin(j*pi)*cos(a))
  for u in range(12):stroke([seg(u/12),seg((u+1)/12)],5.4*(1-u/12)+.9)
  for j2 in range(7):
   f=.23+j2*.105
   x,y=seg(f)
   for side in [-1,1]:
    ang=a+side*(.51+rng.uniform(.29,.83))
    dx,dy=cos(ang),sin(ang)
    l=(1-f*.58)*rng.uniform(72,145)
    p1=(x+dx*l*.54,y+dy*l*.54);p2=(x+dx*l,y+dy*l)
    stroke([(x,y),p1,p2],2.3*(1-f)+.5)
    for r in range(2 if j2<4 else 1):
     p=r*.53+.46
     g=ang+(-1 if r%2 else 1)*(.52+rng.uniform(.17,.55))
     bx=x+dx*l*p+cos(g)*19;by=y+dy*l*p+sin(g)*19
     if 35<bx<S-35 and 37<by<S-37:tips.append((bx,by,cos(g),sin(g),rng.uniform(45,73)*(1 if k==0 else .90)))
   if 44<x<S-44 and 41<y<S-41:tips.append((x,y,ux,uy,51+rng.random()*22))
 tips.sort(key=lambda x:x[1],reverse=True)
 for x,y,dx,dy,size in tips:put(x,y,dx,dy,size)
 atlas.alpha_composite(t,(idx%2*S,idx//2*S))
save(atlas,'broadleaf',81)
for p in sorted(out.glob('forest_*.webp')):
 print(p.name,p.stat().st_size,hashlib.sha256(p.read_bytes()).hexdigest())
