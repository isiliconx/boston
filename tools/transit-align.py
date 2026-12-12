#!/usr/bin/env python3
"""Fit OSM rail lanes to MBTA trip chainage without editing the original GTFS geometry."""
import argparse,collections,json,math,statistics
from pathlib import Path
import importlib.util
spec=importlib.util.spec_from_file_location("transit_platform",Path(__file__).with_name("transit-platforms.py"))
plat=importlib.util.module_from_spec(spec);spec.loader.exec_module(plat)
b=plat.b
ROOT=Path(__file__).resolve().parents[1]
STEP=8
CELL=64
MAX=54
MIN_PROJECTION=.74

def lerp(a,b,t):return a+(b-a)*t
def clamp(v,lo,hi):return min(hi,max(lo,v))
def smooth(a,b,v):
    t=clamp((v-a)/(b-a),0,1)
    return t*t*(3-2*t)
def xycell(v):return (math.floor(v[0]/CELL),math.floor(v[1]/CELL))

def local_track_index(path,osm):
    index=collections.defaultdict(list)
    for q in osm:
        if q["tags"].get("railway") not in ("subway","light_rail","tram") or not plat.rail_ok(path,q["tags"]):continue
        pts=[b.xy(p) for p in q["coords"]]
        for i,(a,z) in enumerate(zip(pts,pts[1:])):
            delta=plat.sub(z,a)
            lng=plat.length(delta)
            if lng<.05: continue
            u=tuple(x/lng for x in delta)
            xs=tuple(sorted((a[0],z[0]))); ys=tuple(sorted((a[1],z[1])))
            for x in range(math.floor(xs[0]/CELL),math.floor(xs[1]/CELL)+1):
                for y in range(math.floor(ys[0]/CELL),math.floor(ys[1]/CELL)+1):
                    index[x,y].append((q["id"],i,a,delta,u,q["tags"]))
    return index

def expected(path,d):
    light=path["route"].startswith("Green") or path["route"]=="Mattapan"
    near=[s for s in path["stops"] if s.get("layout") in ("island","dual") and abs(d-s["d"])<220]
    stage=max((1-smooth(30 if light else 70,120 if light else 220,abs(d-s["d"])) for s in near),default=0)
    sep=4.35+3.35*stage
    # Heavy rail shapes are predominantly the common center at trunk points.
    # Green GTFS curves often follow one rail; stay nearer the published side.
    offs=sep/2 if not light else .7+1.05*stage
    return offs,sep

def at_each(path,index):
    segs,total=b.geom(path["points"])
    total=path["length"]
    at=plat.run(path)
    layers=[]; expected_at=[]
    n=math.ceil(total/STEP)+1
    sections=path["sections"]
    section_i=0
    for i in range(n):
        d=min(i*STEP,total)
        while section_i+1 < len(sections) and sections[section_i]["end"] <= d:
            section_i+=1
        s=sections[section_i]
        pos=at(d)
        ax=plat.sub(at(d+8),at(d-8))
        if plat.length(ax)<.05: ax=(0.,1.)
        ux,uy=(x/plat.length(ax) for x in ax)
        ais=(ux,uy)
        normal=(uy,-ux)
        cx,cy=xycell(pos)
        elig=set()
        ideal,sep=expected(path,d)
        expected_at.append((ideal,sep))
        found=[]
        for x in range(cx-1,cx+2):
            for y in range(cy-1,cy+2):
                for way,j,a,delta,u,tags in index[x,y]:
                    uid=(way,j)
                    if uid in elig:continue
                    elig.add(uid)
                    aligned=abs(plat.dot(u,ais))
                    if aligned<MIN_PROJECTION:continue
                    p = plat.dot(plat.sub(pos,a),ais)/plat.dot(delta,ais)
                    if p<0 or p>1:continue
                    foot=(a[0]+p*delta[0],a[1]+p*delta[1])
                    offset=plat.dot(plat.sub(foot,pos),normal)
                    if abs(offset)>MAX:continue
                    underground=(tags.get("tunnel") not in (None,"no","building_passage"))
                    source_tunnel=s["type"]=="tunnel"
                    grade_penalty=3.8 if underground != source_tunnel else 0
                    # Suppress selecting lanes on the opposite platform unless supported by
                    # continuity. GTFS centerline error can itself be greater than lane spacing.
                    cost=.43*abs(offset-ideal)+(1-aligned)*7.5+grade_penalty
                    if offset < -1.8:cost+=.65
                    found.append((offset,cost,foot,way,True,tags.get("electrified")))
        found.sort(key=lambda c:c[0])
        candidates=[]
        for r in found:
            if candidates and r[0]-candidates[-1][0]<.7:
                if r[1]<candidates[-1][1]:candidates[-1]=r
            else:candidates.append(r)
        # Each compatible track pair is stronger evidence than a single closest
        # way when the published centerline is far off both track centerlines.
        # Flip physical pairs across opposite directions even when the data is
        # shifted laterally by an entire train-width.
        adjusted=[]
        heavy=path["route"] in ("Red","Orange","Blue")
        for k,c in enumerate(candidates):
            if heavy and k and 2.7<c[0]-candidates[k-1][0]<13:
                right,left=c,candidates[k-1]
                center=(right[0]+left[0])/2
                pair=abs(center)*.24+abs(right[0]-left[0]-sep)*.8 + max(0,right[1]-abs(right[0]-ideal)*.43)
                c=(c[0],min(c[1]+.7,pair),*c[2:])
            elif heavy and k+1<len(candidates) and 2.7<candidates[k+1][0]-c[0]<13:
                c=(c[0],c[1]+3.8,*c[2:])
            adjusted.append(c)
        candidates=[c for c in adjusted if c[1]<25.0]
        # Keep the track pair, and permit gaps to blend into the native model.
        candidates.sort(key=lambda c:c[1])
        candidates=candidates[:8]
        candidates.append((ideal,13.9,(pos[0]+normal[0]*ideal,pos[1]+normal[1]*ideal),0,False,None))
        layers.append(candidates)
    return layers,expected_at

def track_choice(layers):
    log=[]; prev=[0.]
    for i,L in enumerate(layers):
        value=[]; link=[]
        for q in L:
            if i==0:
                value.append(q[1]);link.append(0);continue
            prior=layers[i-1]
            def score(j):
                a=prior[j]
                change=abs(a[0]-q[0])
                jump=plat.length(plat.sub(a[2],q[2]))
                # Viterbi penalizes lane hopping and abrupt handoffs at station mouths.
                # Different OSM way IDs are normal under roads and over bridges.
                switch=0 if not (a[4] and q[4]) or a[3]==q[3] else .14
                return prev[j]+q[1]+change*.52+max(0,change-2.1)*3.8+max(0,jump-STEP-3)*2+switch
            j=min(range(len(prior)),key=score)
            value.append(score(j));link.append(j)
        prev=value;log.append(link)
    j=min(range(len(prev)),key=lambda i:prev[i])
    chosen=[]
    for L,row in reversed(list(zip(layers,log))):
        chosen.append(L[j]);j=row[j]
    return list(reversed(chosen))

def gaussian(v,n=2,sigma=1.25):
    if len(v)<2:return v[:]
    w=[math.exp(-.5*(j/sigma)**2) for j in range(-n,n+1)]
    z=sum(w)
    return [sum(w[j+n]*v[clamp(i+j,0,len(v)-1)] for j in range(-n,n+1))/z for i in range(len(v))]

def fit(p,osm):
    raw=local_track_index(p,osm)
    layers,expect=at_each(p,raw)
    chosen=track_choice(layers)
    mask=[c[4] for c in chosen]
    ideal,sep=list(zip(*expect))
    offsets=[c[0] for c in chosen]
    spacing=[]
    for L,own,e in zip(layers,chosen,sep):
        # The opposite running lane is left of this vehicle in the normal right-running case.
        sides=[own[0]-r[0] for r in L if r[4] and 2.75 < own[0]-r[0] < 13]
        spacing.append(min(sides,key=lambda s:abs(s-e)) if sides else e)
    # Fill a short unmatched gap from its OSM endpoints before applying the
    # blending envelope. Preserve separation at tight curves by smoothing
    # about 16 m, not whole station intervals.
    i=0
    while i<len(mask):
        if mask[i]:i+=1;continue
        j=i
        while j<len(mask) and not mask[j]:j+=1
        if i>0 and j<len(mask) and j-i<=3 and abs(offsets[i-1]-offsets[j])<8:
            for k in range(i,j):
                t=(k-i+1)/(j-i+1)
                offsets[k]=lerp(offsets[i-1],offsets[j],t)
                spacing[k]=lerp(spacing[i-1],spacing[j],t)
        i=j
    offsets=gaussian(offsets,3)
    spacing=gaussian(spacing,3)
    # OSM is not survey-grade. Reject implausibly rapid lateral offsets.
    for seq,base,limit in ((offsets,ideal,2.25),(spacing,sep,1.45)):
        for i in range(1,len(seq)):
            seq[i]=clamp(seq[i],seq[i-1]-limit,seq[i-1]+limit)
        for i in range(len(seq)-2,-1,-1):
            seq[i]=clamp(seq[i],seq[i+1]-limit,seq[i+1]+limit)
    return dict(step=STEP, offsets=[round(v,2) for v in offsets],spacing=[round(v,2) for v in spacing],
       mask="".join("1" if v else "0" for v in mask),coverage=round(sum(mask)/len(mask),4),
       power="".join("R" if c[5]=="rail" else "O" if c[5]=="contact_line" else "?" for c in chosen))

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("network",type=Path);p.add_argument("osm",type=Path);p.add_argument("output",type=Path)
    args=p.parse_args()
    n=json.loads(args.network.read_bytes());osm=json.loads(args.osm.read_bytes())
    profiles={}
    for path in n["paths"]:
        profile=fit(path,osm)
        profiles[path["id"]]=profile
        print(path["id"],"coverage",profile["coverage"],"max offset",max(map(abs,profile["offsets"])),flush=True)
    b.write(args.output,dict(source=dict(name="© OpenStreetMap contributors",license="ODbL 1.0",url=plat.ODBL,snapshot="2026-12-12",match="locally aligned running rail lanes constrained to GTFS chainage"),profiles=profiles))
if __name__=="__main__":main()
