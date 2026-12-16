#!/usr/bin/env python3
"""Extract the published directed Park Street station graph, not a surveyed plan."""
from argparse import ArgumentParser
from csv import DictReader
from hashlib import file_digest
from io import TextIOWrapper
import json
from pathlib import Path
from zipfile import ZipFile


def export(archive):
    root='place-pktrm'
    def vals(row,*keys):
        return [row[k] or None for k in keys]
    def num(x,kind=float):
        return kind(x) if x else None
    with ZipFile(archive) as z:
        def rows(title):
            with TextIOWrapper(z.open(title+'.txt'), encoding='utf-8-sig') as f:
                return list(DictReader(f))
        f=rows('feed_info')[0]
        nodes={v['stop_id']:[num(v['stop_lon']),num(v['stop_lat']),v['level_id'] or None,int(v['location_type'] or 0),v['stop_desc'] or v['stop_name']]
               for v in rows('stops') if v['parent_station']==root}
        physical=[[v['pathway_id'],v['from_stop_id'],v['to_stop_id'],int(v['pathway_mode']),v['is_bidirectional']=='1',
                   num(v['length']),num(v['stair_count'],int),num(v['traversal_time'],int), *vals(v,'facility_id','signposted_as')]
                 for v in rows('pathways') if v['from_stop_id'] in nodes and v['to_stop_id'] in nodes]
        levels={v['level_id']:[float(v['level_index']),v['level_name'],num(v['level_elevation'])]
                for v in rows('levels') if v['level_id'] in {n[2] for n in nodes.values()}}
    assert len(physical)==len({e[0] for e in physical})
    assert {e[0] for e in physical} >= {'pktrm-000','pktrm-020','pktrm-021','pktrm-091','pktrm-187','pktrm-439'}
    with archive.open('rb') as h:
        digest=file_digest(h,'sha256').hexdigest()
    return {'source':'https://cdn.mbta.com/MBTA_GTFS.zip','station':root,'version':f['feed_version'],'hash':digest,
            'range':[f['feed_start_date'],f['feed_end_date']],
            'nodeColumns':['longitude','latitude','level','locationType','description'],
            'edgeColumns':['pathwayId','from','to','mode','bidirectional','walkM','risers','timeS','facility','sign'],
            'nodes':dict(sorted(nodes.items())), 'edges':sorted(physical), 'levels':dict(sorted(levels.items()))}


if __name__=='__main__':
    cli=ArgumentParser(description=__doc__)
    cli.add_argument('agency_gtfs',type=Path)
    cli.add_argument('out',type=Path)
    args=cli.parse_args()
    d=export(args.agency_gtfs)
    args.out.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
    print(d['version'],d['hash'],len(d['nodes']),len(d['edges']))
