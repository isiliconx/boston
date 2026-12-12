#!/usr/bin/env python3
"""Compare held-out corrected positions against independent nearest-way error."""
import argparse,collections,importlib.util,json,math,pathlib,statistics
root=pathlib.Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location("transit_align",root/"tools/transit-align.py")
a=importlib.util.module_from_spec(spec);spec.loader.exec_module(a)
b=a.b;p=a.plat

def percentile(seq,f):
    return sorted(seq)[math.ceil(f*len(seq))-1]

def interp(prof,d,L,name):
    s=prof["step"]
    arr=prof[name]
    lo=min(len(arr)-2,int(d/s))
    edge=min((lo+1)*s,L)
    t=a.clamp((d-lo*s)/(edge-lo*s),0,1)
    return a.lerp(arr[lo],arr[lo+1],t)

def error(index,pt,axis):
    cx,cy=a.xycell(pt)
    seen=set();best=1e9
    for x in range(cx-1,cx+2):
        for y in range(cy-1,cy+2):
            for way,seg,s,delta,u,_ in index[x,y]:
                if abs(p.dot(axis,u)) < .60 or (way,seg) in seen: continue
                seen.add((way,seg))
                q=p.sub(pt,s); z=a.clamp(p.dot(q,delta)/p.dot(delta,delta),0,1)
                e=math.hypot(q[0]-z*delta[0],q[1]-z*delta[1]);best=min(e,best)
    return best

def compare(net,osms,rail):
    base_all=[]; fit_all=[]; metric={}
    for path in net["paths"]:
        if not path["primary"]:continue
        prof=rail["profiles"][path["id"]]
        sample=prof["step"]; L=path["length"]
        expect=math.ceil(L/sample)+1
        assert expect==len(prof["offsets"])==len(prof["spacing"])==len(prof["mask"])
        assert abs(prof["mask"].count("1")/expect-prof["coverage"])<.00006
        assert min(prof["spacing"])>2.5
        assert max(abs(u-v) for u,v in zip(prof["offsets"],prof["offsets"][1:])) <=2.26
        assert max(abs(v) for v in prof["offsets"])<a.MAX
        sample_index=a.local_track_index(path,osms); at=p.run(path)
        sub_a=[];sub_b=[]
        for i in range(expect-2):
            d=min(i*sample + sample/2,L)
            pos=at(d); u=p.sub(at(d+8),at(d-8)); k=p.length(u)
            if k<.01:continue
            axis=tuple(v/k for v in u);normal=(axis[1],-axis[0])
            heavy=path["route"] in ("Red","Orange","Blue")
            default=a.expected(path,d)[0] if heavy else 0
            ds=[default,interp(prof,d,L,"offsets")]
            errors=[error(sample_index,[pos[j]+normal[j]*n for j in (0,1)],axis) for n in ds]
            if max(errors)>120:continue
            sub_a.append(errors[0]);sub_b.append(errors[1])
        base_all+=sub_a;fit_all+=sub_b
        metric[path["id"]]=[len(sub_a),*[round(statistics.median(s),3) for s in (sub_a,sub_b)],*[round(percentile(s,.90),3) for s in (sub_a,sub_b)],prof["coverage"]]
    for k,v in metric.items():print(k,str(v))
    base=statistics.median(base_all);fit=statistics.median(fit_all)
    print(f"Held-out midpoint samples: {len(base_all)}. Median nearest-rail error {base:.2f} m → {fit:.2f} m. P90 {percentile(base_all,.9):.2f} m → {percentile(fit_all,.9):.2f} m.")
    # The project uses the correction profile only if its independent geometry
    # aligns noticeably better than the baseline, not just coverage counting.
    assert fit<base*.68

if __name__=="__main__":
    c=argparse.ArgumentParser(description=__doc__);c.add_argument("osm",type=pathlib.Path)
    c.add_argument("--fit",type=pathlib.Path,default=root/"data/transit-rail.json")
    args=c.parse_args()
    compare(json.loads((root/"data/network.json").read_bytes()),json.loads(args.osm.read_bytes()),json.loads(args.fit.read_bytes()))
