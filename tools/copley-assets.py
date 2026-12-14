#!/usr/bin/env python3
"""Repeat Headway's three Copley microtexture conversions, entirely offline.

Input: Poly Haven 1K diffuse/disp JPEGs with original download names
(e.g. pavement_02_diff_1k.jpg) or the short local pavement_02-diff.jpg form.
Reference encoder: Pillow 13.0.0 / NumPy 2.3.5 / libwebp 1.6.0.
"""
from argparse import ArgumentParser
from pathlib import Path
from PIL import Image, ImageFilter, ImageOps
import numpy as np

F=Image.Resampling.LANCZOS
# Interior-image samples avoid importing pavement joints or foreign masonry.
# Different authored rectangle patterns are generated separately in engine.
sources={
 'parkgrain':('pavement_02',[(9,36,268,312),(665,243,929,403),(662,492,870,788),(87,428,312,662)]),
 'granite':('stone_tile_wall',[(113,11,297,95),(323,113,501,195),(426,323,593,396),(227,825,401,906)]),
 'sandstone':('sandstone_blocks_04',[(53,251,264,400),(544,248,758,399),(66,430,251,569),(541,627,780,796)])
}
def sample(directory,source,a,bbs):
 file=directory/f'{source}_{a}_1k.jpg'
 if not file.is_file():
  file=directory/f'{source}-{a}.jpg'
 with Image.open(file) as image:
  if image.size != (1024,1024):
   raise ValueError(f'{file}: expected 1024×1024 1K map, got {image.size}')
  raw=image.convert('L')
 parts=[]
 for idx,bb in enumerate(bbs):
  t=raw.crop(bb).resize((256,256),F)
  if idx%2:t=ImageOps.mirror(t)
  if idx==2:t=ImageOps.flip(t)
  y=np.asarray(t,dtype=np.float32)
  # Normalize each sampled stone but retain its real short- to mid-scale
  # contrast. Shape profiles and diffuse fades still vary in metres.
  lo,hi=np.percentile(y,[3,97])
  n=np.clip((y-np.mean(y))/(hi-lo+1),-.53,.53)
  # Blend the overlapping strips of four samples into a seamless tile.
  parts.append(n)
 data=np.zeros((512,512),np.float32); w=np.zeros_like(data)
 xx,yy=np.meshgrid(np.arange(280),np.arange(280))
 taper=np.sin(np.pi*(xx+.5)/280)*np.sin(np.pi*(yy+.5)/280)
 for n,(cx,cy) in zip(parts,[(0,0),(256,0),(0,256),(256,256)]):
  a=np.pad(n,12,mode='reflect')
  X=(np.arange(280)+cx-12)%512;Y=(np.arange(280)+cy-12)%512
  data[np.ix_(Y,X)]+=a*taper;w[np.ix_(Y,X)]+=taper
 data/=w
 # Tiny camera-visible edge seams from this splice would be false texture.
 # Mix border-normalized values so adjacent integer repeats match.
 for j in range(7):
  t=.5*(1-j/7)
  for axis in [data,data.T]:
   a,b=axis[j].copy(),axis[-1-j].copy()
   axis[j]=(1-t)*a+t*b;axis[-1-j]=(1-t)*b+t*a
 return data
def main():
 parser=ArgumentParser(description=__doc__)
 parser.add_argument('source',type=Path,help='Directory of the six 1K JPEGs')
 parser.add_argument('output',type=Path,help='Write copley_*.webp in this directory')
 args=parser.parse_args()
 args.output.mkdir(parents=True,exist_ok=True)
 for name,(source,crops) in sources.items():
  a=sample(args.source,source,'diff',crops);b=sample(args.source,source,'disp',crops)
  lo=np.asarray(Image.fromarray(np.uint8(np.clip(128+(a*141),0,255))).filter(ImageFilter.GaussianBlur(1.17)),np.float32)
  # R = albedo detail centred at 177; G = actual scanning height centred
  # at mid-grey; B = material roughness estimate using local porosity.
  r=177.+(a*.85+(lo-128.)*.0012)*193.
  g=127.+b*121.
  h=203.-a*43.+(b*b)*22.
  out=np.dstack([r,g,h]).clip(0,255).astype(np.uint8)
  file=args.output/f'copley_{name}.webp'
  Image.fromarray(out).save(file,format='WEBP',quality=91,method=6)
  print(file,file.stat().st_size)

if __name__=='__main__':
 main()
