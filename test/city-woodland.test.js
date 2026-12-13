import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import network from '../data/network.json' with {type:'json'};
import {canopyCells} from '../assets/city/woodland-data.js';
import {woodlandCells,groundWoodlands,portalWoodlands} from '../src/city-woodland.js';
import {fareOutlookLayout} from '../src/farehall-outlook.js';
import {stationVisits} from '../src/station-visits.js';
import {visitProfile} from '../src/visit-profile.js';
import {roadDist2} from '../src/city-geometry.js';

test('C-CAP cell decoding is bounded, deterministic and aligned to eight-metre centres',t=>{
 const keys=Object.keys(canopyCells);
 assert.equal(keys.length,922);
 let count=0;
 for(const key of keys){
  const bin=Buffer.from(canopyCells[key],'base64');
  assert.equal(bin.length,288);
  const rows=woodlandCells(key);
  assert.equal(woodlandCells(key),rows);
  let n=0;
  for(const byte of bin)for(let mask=1;mask<256;mask*=2)if(byte&mask)n++;
  assert.equal(rows.length,n);count+=n;
  for(const {x,z,height,width,density}of rows){
   assert.ok(x>0&&x<384&&z>0&&z<384);
   const i=Math.floor(x/8),j=Math.floor(z/8);
   assert.ok(bin[j*6+(i>>3)]&(1<<(i&7)));
   assert.ok(density>=0&&density<=8&&height>=7&&height<20.1&&width>=3&&width<9);
  }
 }
 assert.equal(woodlandCells('0,900'),null);
 t.diagnostic(count+' occupied projected canopy cells, no source tiles needed at runtime');
});

test('the active ground excludes road beds, masked clearances and non-terrain points at both distances',()=>{
 const sample={key:'-42,5',raw:{r:[[1,40,0,[0,192*5,384*5,192*5]]]},scale:5,
  roomAt:(x,z,r)=>x>66+r&&z<330-r,groundAt:(x,z)=>x*.01+z*.002,budget:2000};
 const far=groundWoodlands({...sample,detail:false}),near=groundWoodlands({...sample,detail:true});
 for(const a of near){
  assert.equal(a.y,sample.groundAt(a.x,a.z));
  assert.ok(Math.abs(a.z-192)>=6);
  assert.ok(sample.roomAt(a.x,a.z,Math.max(2.11,a.width*.56)));
 }
 assert.ok(far.length>12&&near.length>far.length);
 assert.deepEqual(near.slice(0,far.length),far);
 assert.deepEqual(groundWoodlands({...sample,detail:true,budget:19}),near.slice(0,19));
 assert.deepEqual(groundWoodlands({...sample,roomAt:()=>false}),[]);
});

test('gates keep the train, concourse, public approach, buildings and parking free of inferred crowns',t=>{
 const read=k=>JSON.parse(readFileSync(new URL('../data/'+k+'.json',import.meta.url)));
 const data={...read('city-world'),terrain:read('city-terrain')};
 let n=0;
 for(const station of ['Riverside','Waban','Wellington']){
  const path=network.paths.find(p=>p.primary&&p.stops.some(s=>s.name===station));
  const option=stationVisits(path,path.stops.find(s=>s.name===station))[0];
  const profile=visitProfile(option);
  const layout=fareOutlookLayout({option,profile,data,quality:'low'});
  const rows=portalWoodlands(layout,option,profile,layout.grade);
  t.diagnostic(station+': '+rows.length+' background crowns, small-device budget');
  assert.ok(rows.length>8&&rows.length<=260);
  for(const {x,y,z,width}of rows){
   const ds=z+profile.gate,r=width*.62;
   assert.ok(x*x+ds*ds>=29**2&&ds<=76&&Math.abs(y-layout.grade(x,z))<1e-6);
   assert.ok(Math.abs(x)>=profile.room+9||z<=-profile.rear-9);
   assert.ok(!layout.roads.some(a=>roadDist2(x,z,a.a,a.b)<(a.width*.5+1.49)**2));
   assert.ok(!layout.houses.some(({b})=>x>=b[0]-r&&x<=b[2]+r&&z>=b[1]-r&&z<=b[3]+r));
   if(station==='Wellington')assert.ok(x<=-28||x>=96||ds<=-97);
   if(station==='Riverside')assert.ok(x<=-8||x>=93||ds<=-57);
   n++;
  }
 }
 assert.ok(n>45);
});
