"""Read-only public OSM extracts to bounded profile candidate; data changes only in scratch."""
import argparse,json,math
from pathlib import Path
import importlib.util
HERE=Path(__file__).resolve().parent
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--baseline',type=Path,default=HERE.parent/'data')
parser.add_argument('--output',type=Path,required=True)
options=parser.parse_args()
ROOT=HERE.parent
options.output.mkdir(parents=True,exist_ok=True)
spec=importlib.util.spec_from_file_location("align",ROOT/'tools'/'transit-align.py')
a=importlib.util.module_from_spec(spec);spec.loader.exec_module(a);p=a.plat;b=a.b
STATIONS={"place-esomr":("esom",724472694,(688009189,709619900)),"place-gilmn":("gilm",724648329,(709620303,709620306)),"place-mgngl":("mago",725227433,(709620303,709620306)),"place-balsq":("ball",725229678,(709620303,709620306))}
NORTH=[ [822621504,1451890207,1451890208,709619902,1041809882,688009189,688009192,709620303,709620304,1425101465,688009188,1121973448],
 [808229777,1451890203,1451890204,709619903,1041809770,709619900,709619901,709620306,709620305,1425101464,688009193,1121973449]]
source=json.loads((HERE/'medford-osm-ways.json').read_bytes())
ways={int(w):[tuple(n[1:]) for n in d['nodes']] for w,d in source['ways'].items()}
centers={parent:p.midpoint(ways[record[1]][:-1]) for parent,record in STATIONS.items()}
def join(ids):
 out=[]
 for i in ids:
  nodes=ways[i]
  if out and out[-1]!=nodes[0] and out[-1]!=nodes[-1]:
   # First OSM way may be listed in the direction facing away from join.
   assert len(out)==len(ways[ids[0]]) and (out[0]==nodes[0] or out[0]==nodes[-1]),i
   out.reverse()
  if out and out[-1]!=nodes[0]:nodes=nodes[::-1]
  assert not out or out[-1]==nodes[0],i
  out.extend(nodes if not out else nodes[1:])
 return list(map(b.xy,out))
polys=list(map(join,NORTH))

net=json.loads((options.baseline/'network.json').read_bytes())
rail=json.loads((options.baseline/'transit-rail.json').read_bytes())
candidate=[]
for q in net['paths']:
 stops=[s for s in q['stops'] if s['parentId'] in STATIONS]
 if not stops:continue
 prof=rail['profiles'][q['id']];seg,_=b.geom(q['points']);position=p.run(q)
 for s in stops:
  ident=s['parentId'];island=centers[ident];way_ids=STATIONS[ident][2]
  _,mid,_=b.snap(seg,island)
  assert abs(mid-s['d'])<40
  candidate.append((q['id'],s['id'],s['d'],round(mid,3)))
  s['d']=round(mid,3)
 # +d is south/west in direction 0. Use the mapped southeast rail as
 # viewed northbound, and the mapped northwest rail going southbound.
 own=1-q['direction']
 pole=next(s for s in q['stops'] if s['parentId']=='place-lech') if any(s['parentId']=='place-lech' for s in q['stops']) else None
 ch=b.snap(seg,(-71.07493,42.37035))[1] if pole else (q['length'] if q['direction']==0 else 0)
 reject=[];good=0;valid={}
 k0,k1=(0,min(ch,q['length'])) if q['direction']==0 else (max(0,ch),q['length'])
 for i in range(len(prof['offsets'])):
  d=min(i*prof['step'],q['length'])
  if not k0<=d<=k1:continue
  pos=position(d);axis=p.sub(position(d+8),position(d-8));L=p.length(axis)
  axis=tuple(v/L for v in axis)
  offsets=[p.points_in_section(v,pos,axis,0) for v in polys]
  if any(not v for v in offsets):
   reject.append(d)
   continue
  u,v=[min(w,key=abs) for w in offsets]
  new=(u,v)[own];other=(u,v)[1-own]
  if abs(new)>26 or new-other<2.70 or new-other>13:
   reject.append(d)
   continue
  good+=1
  # Smoothly tie into unchanged trunk immediately south of mapped Lechmere.
  dist=abs(d-ch);strength=a.smooth(0,60,dist) if pole else 1
  valid[i]=(new,new-other,strength)
 # Baseline angles lag the rail through the southern diverging curves.
 # Fill only short interior misses bounded by two real opposite way hits;
 # never extend the fit through a longer legacy trunk gap or endpoint.
 indices=sorted(valid)
 for j,k in zip(indices,indices[1:]):
  if not 1<k-j<=4:continue
  for i in range(j+1,k):
   valid[i]=tuple(a.lerp(x,y,(i-j)/(k-j)) for x,y in zip(valid[j],valid[k]))
 for i,(new,sep,strength) in valid.items():
  prof['offsets'][i]=round(a.lerp(prof['offsets'][i],new,strength),3)
  prof['spacing'][i]=round(a.lerp(prof['spacing'][i],sep,strength),3)
 print(q['id'],'valid',good,'rejected',len(reject),reject[:50])
for x in candidate:print(*x)
(options.output/'network.json').write_text(json.dumps(net,separators=(',',':')));(options.output/'transit-rail.json').write_text(json.dumps(rail,separators=(',',':')))
