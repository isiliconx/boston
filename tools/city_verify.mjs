import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {getTerrain} from '../src/city-terrain.js';
import {project} from '../src/geometry.js';
const raws=await Promise.all(['city-map.json','city-world.json','city-terrain.json','network.json'].map(name=>readFile(new URL('../data/'+name,import.meta.url))));
const [map,world,terrain,network]=raws.map(JSON.parse);
assert.equal(world.version,1);assert.equal(world.tileSize,384);assert.equal(world.scale,5);
assert(world.counts.boston>=55000);assert(world.counts.mass>=30000);assert(world.counts.height_measured>=40000);
assert(world.counts.cambridge>=6000);assert(world.counts.cambridge_measured>=5500);
assert(world.counts.roads>=18000);assert(map.roads.length>=13000);assert(map.water.length>=140);assert(map.parks.length>=350);
function hit(x,z,flat){
 let yes=false;
 for(let i=0,j=flat.length-2;i<flat.length;j=i,i+=2){
  const a=flat[i],b=flat[i+1],c=flat[j],d=flat[j+1];
  if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)yes=!yes;
 }
 return yes;
}
function inLayer(x,z,layer){return map[layer].some(p=>hit(x,z,p[0])&&!p.slice(1).some(r=>hit(x,z,r)))}
assert(inLayer(-71.0796,42.3594,'water'),'The Charles River has water at Back Bay.');
assert(inLayer(-71.0195,42.347,'water'),'Inner Boston Harbor is connected water.');
assert(inLayer(-71.0656,42.3551,'parks'),'Boston Common is a park.');
assert(!inLayer(-71.0656,42.3551,'water'),'Boston Common is not water.');
assert(!inLayer(-71.11825,42.3734,'water'),'Harvard Square is dry.');
const h=(lon,lat)=>{const p=project(lon,lat);return getTerrain(terrain,p.x,p.z)};
assert(h(-71.0638,42.3588)>17,'State House is on Beacon Hill.');
assert(h(-71.0796,42.3594)<2.8,'The Charles River basin floor is low.');
const report=[];
for(const p of network.paths.filter(p=>p.primary)){
 let seen=0,hit=0;
 for(const s of p.stops){
  const {x,z}=project(s.lon,s.lat),ix=Math.floor(x/world.tileSize),iz=Math.floor(z/world.tileSize);
  let ok=false;for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)if(world.tiles[(ix+i)+','+(iz+j)]?.b?.length)ok=true;
  seen++;hit+=Number(ok);
 }
 assert(hit>=seen*.95,'GIS coverage along '+p.name+': '+hit+'/'+seen);
 report.push([p.route,p.direction,hit,seen]);
}
const vals=Object.values(world.tiles), count=(k)=>vals.reduce((n,t)=>n+(t[k]?.length??0),0);
assert.equal(count('b'),world.counts.boston+world.counts.mass+(world.counts.cambridge??0));
assert(count('l')>100);
const measuredTowers=vals.flatMap(t=>t.b??[]).filter(x=>x[2]&&x[0]>200*world.scale);
assert(measuredTowers.length>=3, 'Boston skyline retains actual measured towers.');
console.log(JSON.stringify({derived:world.counts,vectorLayers:{maproads:map.roads.length,water:map.water.length,parks:map.parks.length,worldTiles:vals.length,roadSections:count('r'),coastlineTiles:vals.filter(t=>t.w?.length).length,measuredTowersAbove200m:measuredTowers.length},rawBytes:raws.slice(0,3).map(x=>x.length),gzipBytes:raws.slice(0,3).map(x=>gzipSync(x).length),stopCoverage:report},null,2));
