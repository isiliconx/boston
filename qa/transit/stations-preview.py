#!/usr/bin/env python3
import sys,json,math
from PIL import Image,ImageDraw,ImageFont
all_p=json.load(open(sys.argv[1]))["paths"]
osm=json.load(open(sys.argv[2]))
routes=sys.argv[4:] or ["Blue","Orange","Red","Green-B","Green-C","Green-D","Green-E","Mattapan"]
stops={}
for p in all_p:
 if not p["primary"] or p["route"] not in routes: continue
 for s in p["stops"]:
  stops.setdefault((p["route"],s["name"]),{})[p["direction"]]=(p,s)
font=ImageFont.truetype("DejaVuSans.ttf",14);sm=ImageFont.truetype("DejaVuSans.ttf",10)
n=7;w=230;h=195
im=Image.new('RGB',(n*w,math.ceil(len(stops)/n)*h),'#131b26');d=ImageDraw.Draw(im)
for i,((r,name),pair) in enumerate(stops.items()):
 x,y=i%n*w,i//n*h
 d.rectangle((x+1,y+1,x+w-1,y+h-1),outline='#344d5a')
 p,s=pair[0]
 lon,lat=s["lon"],s["lat"]
 x0,y0=lon,lat
 scale=.7
 def xy(p):
  return (x+w/2+(p[0]-x0)*82217*scale,y+h*.51-(p[1]-y0)*111195.1*scale)
 def nearby(coords):return any(abs(v[0]-x0)<.002 and abs(v[1]-y0)<.0015 for v in coords)
 def clip(coord):return max(x+2,min(x+w-2,coord[0])),max(y+24,min(y+h-20,coord[1]))
 for q in osm:
  t=q["tags"];k=t["railway"];qcoords=q["coords"] if q["geometry"]=="LineString" else [q["coords"]]
  if k not in ("platform","subway","light_rail","stop") or not nearby(qcoords):continue
  if k in ("subway","light_rail"):
   color="#777e85" if "yard" not in t.get("service","") else '#4e5966'
   d.line([clip(xy(c)) for c in qcoords],fill=color,width=2)    
  elif k=="platform":
   if len(qcoords)>2 and qcoords[0]==qcoords[-1]: d.polygon([clip(xy(c)) for c in qcoords],fill="#225b66")
   if len(qcoords)>1:d.line([clip(xy(c)) for c in qcoords],fill="#50d4cf",width=2)
  elif k=="stop":
   X,Y=clip(xy(qcoords[0]))
   d.ellipse((X-3,Y-3,X+3,Y+3), fill="#b5f4f0")
 # GTFS centerlines are shown in coral and sky blue; yellow anchors are raw GTFS stops.
 for j in sorted(pair):
  pp,ss=pair[j]
  qcoords=pp["points"]
  for a,b in zip(qcoords,qcoords[1:]):
   if nearby([a,b]):d.line([clip(xy(a)),clip(xy(b))],fill='#f59777' if j==0 else '#ffa600',width=1)
  X,Y=clip(xy([ss["lon"],ss["lat"]]))
  d.rectangle((X-3,Y-3,X+3,Y+3),outline="#fff790")
 d.rectangle((x+2,y+2,x+w-2,y+23),fill='#131b26')
 d.text((x+8,y+4),r+" "+name,fill='#eee',font=font)
 d.rectangle((x+2,y+h-19,x+w-2,y+h-2),fill='#131b26')
 d.text((x+8,y+h-17)," | ".join(f"{q}: {ss['side']:+d} {ss['sideSource'].split(' ')[0]}" for q,(pp,ss) in sorted(pair.items())),fill='#eee',font=sm)
im.save(sys.argv[3])
