import fs from 'node:fs';
import {createMetricFrame} from '../../../src/geometry.js';
import {readGroundPack} from '../../../src/city-ground.js';

const json=n=>JSON.parse(fs.readFileSync(new URL('../../../data/'+n+'.json',import.meta.url),'utf8'));
const [network,rail,terrain,world]=['network','transit-rail','city-terrain','city-world'].map(json);
const file=process.argv[2]||'assets/city/ground.pack';
const g=readGroundPack(new Uint8Array(fs.readFileSync(file)).buffer);
if(!g)throw Error('Invalid HWO1 aerial pack');
const stations=new Map(),samples=[],keys=(x,z)=>Math.floor(x/g.size)+','+Math.floor(z/g.size);
for(const p of network.paths){
 const frame=createMetricFrame(p,terrain,rail);
 for(const s of frame.path.stops){
  const section=frame.path.sections.find(q=>s.d>=q.start-.0001&&s.d<=q.end+.0001);
  if(!section||section.type==='tunnel')continue;
  const {x,z}=frame(s.d).position;
  const tile=keys(x,z),ortho=g.tiles.has(tile);
  const all=[tile],dx=125;
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4;
   all.push(keys(x+Math.cos(a)*dx,z+Math.sin(a)*dx));
  }
  const neighbors=[...new Set(all)],o=stations.get(s.parentId)||{name:s.name,route:new Set(),center:new Set(),patch:new Set()};
  stations.set(s.parentId,o);o.route.add(p.route);o.center.add(tile);neighbors.forEach(k=>o.patch.add(k));
  samples.push({name:s.name,line:p.route,pattern:p.id,type:section.type,x,z,tile,ortho,neighbors,nFeats:world.tiles[tile]?.b?.length||0});
 }
}
const m=new Set(samples.map(x=>x.tile)),patch=new Set(samples.flatMap(x=>x.neighbors));
const out={
 pack:file,bytes:fs.statSync(file).size,aerial:g.tiles.size,canopy:g.canopy.size,
 physical:stations.size,physicalAllCenters:[...stations.values()].filter(s=>[...s.center].every(k=>g.tiles.has(k))).length,
 physicalAnyCenter:[...stations.values()].filter(s=>[...s.center].some(k=>g.tiles.has(k))).length,
 physicalNeighborhoods:[...stations.values()].filter(s=>[...s.patch].every(k=>g.tiles.has(k))).length,
 patternStopSamples:samples.length,withCoveredCenter:samples.filter(x=>x.ortho).length,
 stationTiles:m.size,withStationTiles:[...m].filter(k=>g.tiles.has(k)).length,
 localTiles:patch.size,withLocalTiles:[...patch].filter(k=>g.tiles.has(k)).length,
 sites:[...stations.values()].map(o=>({
  name:o.name,route:[...o.route],center:[...o.center],centerMissing:[...o.center].filter(k=>!g.tiles.has(k)),localMissing:[...o.patch].filter(k=>!g.tiles.has(k))
 })),
 samples
};
console.log(JSON.stringify(out,null,2));
