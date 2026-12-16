#!/usr/bin/env python3
"""Reduce bounded, public Park Street OSM XML to four Green rail alignments."""
import argparse
import hashlib
import json
from pathlib import Path
import xml.etree.ElementTree as ET

origin = (-71.06289, 42.35584)
frame = (0.843, 0.537)
n = (frame[0]**2 + frame[1]**2)**0.5
c,s = (v/n for v in frame)
tracks = {1:'340038953',2:'1451890224',3:'698837583',4:'1451890223'}
platforms = ['236579334','236579333','376449322']
connections = {
  1: ['1451890222','698837582','340038953'],
  2: ['1451890222','461994692','698837581','461994693','1451890224','698837584'],
  4: ['236579260','1451890223','236579261'],
}
relation = {'2887650':4,'2887651':4,'2887652':4,'2887653':1,'9709937':4,'10099593':2,'11359933':2,'11359934':1}
bounds = '-71.06375,42.35531,-71.06195,42.35671'

def project(lon,lat):
    e=(lon-origin[0])*82200
    south=(origin[1]-lat)*111100
    return [round(c*e+s*south,6),round(c*south-s*e,6)]

def read(source):
    xml=ET.parse(source)
    nodes={n.get('id'):project(float(n.get('lon')),float(n.get('lat'))) for n in xml.findall('node')}
    ways={w.get('id'):w for w in xml.findall('way')}
    out={'source':'https://api.openstreetmap.org/api/0.6/map?bbox='+bounds,
         'credit':'© OpenStreetMap contributors','license':'ODbL 1.0','licenseUrl':'https://www.openstreetmap.org/copyright',
         'historicalGeometry':True,'sourceSha256':hashlib.sha256(source.read_bytes()).hexdigest(),
         'origin':origin,'sineCosine':[s,c],'relationTrack':relation,'lines':{},'areas':{}}
    for target,ids in [('lines',list(tracks.values())),('areas',platforms)]:
        for ident in ids:
            w=ways[ident]
            group={'id':ident,'version':int(w.get('version')),'modified':w.get('timestamp'),
                   'vertices':[nodes[a.get('ref')] for a in w.findall('nd')]}
            tags={t.get('k'):t.get('v') for t in w.findall('tag')}
            assert tags.get('layer')=='-1'
            if target=='lines':
                idx=next(q for q,v in tracks.items() if v==ident)
                assert tags.get('railway')=='light_rail' and tags.get('gauge')=='1435'
                if idx<=2:
                    assert tags.get('railway:track_ref')==str(idx)
                group['vertices'].sort(key=lambda q:q[1])
                out[target][idx]=group
            else:
                assert tags['railway']=='platform'
                out[target][ident]=group
    out['running']={}
    for track,ids in connections.items():
        pairs=[]
        for i in ids:
            w=ways[i]
            pairs.append((i,[a.get('ref') for a in w.findall('nd')]))
        chain=pairs[0][1]
        if chain[0] in (pairs[1][1][0],pairs[1][1][-1]):
            chain=chain[::-1]
        for ident,v in pairs[1:]:
            if v[-1]==chain[-1]:
                v=v[::-1]
            assert v[0]==chain[-1], (ident,v[0],chain[-1])
            chain=chain+v[1:]
        mapped=[nodes[i] for i in chain]
        if mapped[0][1]>mapped[-1][1]:
            mapped.reverse()
        assert all(a[1]<b[1] for a,b in zip(mapped,mapped[1:]))
        out['running'][track]={'ids':ids,'vertices':mapped}
    for r in xml.findall('relation'):
        ident=r.get('id')
        if ident in relation:
            assert tracks[relation[ident]] in {a.get('ref') for a in r.findall('member')}
    return out

if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('xml',type=Path);parser.add_argument('out',type=Path)
    a=parser.parse_args()
    packet=read(a.xml)
    a.out.write_text(json.dumps(packet,separators=(',',':'),ensure_ascii=False)+'\n')
    print(packet['sourceSha256'],[(i,r['id'],r['modified']) for i,r in packet['lines'].items()])
