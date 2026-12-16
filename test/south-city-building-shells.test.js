import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import packet from '../data/south-city-building-shells.json' with {type:'json'};
import context from '../data/south-dewey-context.json' with {type:'json'};
import {SOUTH_TERMINAL} from '../src/south-terminal-motion.js';
import {SOUTH_CITY_REPLACED,SOUTH_FACADE_STYLE} from '../src/south-city-building-shells.js';
import {createSouthDeweySky} from '../src/south-dewey-sky.js';

const values=Object.values(packet.buildings);
const one=packet.buildings['one-financial'],bank=packet.buildings['federal-reserve'];
const hash=/^[\da-f]{64}$/;
function cross(a,b,c){
 const [x,y,z]=b.map((k,i)=>k-a[i]),[u,v,w]=c.map((k,i)=>k-a[i]);
 return [y*w-z*v,z*u-x*w,x*v-y*u];
}
test('six named current public-domain Boston meshes are grounded to the exact terminal coordinate datum',()=>{
 assert.equal(packet.license,'ODC-PDDL-1.0');
 assert.equal(packet.sillProxyNAVD88,SOUTH_TERMINAL.sillProxyNAVD88);
 assert.equal(values.length,6);
 assert.deepEqual(Object.keys(SOUTH_FACADE_STYLE).sort(),Object.keys(packet.buildings).sort());
 assert.equal(new Set(values.map(m=>m.Model_ID)).size,values.length);
 assert.equal(values.reduce((n,m)=>n+m.tri.length,0),2935);
 for(const m of values){
  assert(m.source.startsWith('https://maps.bostonplans.org/3d/Bos3d_BldgModels_20260624_OBJ/'));
  assert(hash.test(m.archiveSHA256)&&hash.test(m.modelSHA256));
  assert(m.Status==='Current'&&+m.Model_LOD===1.5&&new Date(m.Survey_Dt).valueOf()<Date.parse('2018-01-01'));
  assert(m.v.every(v=>v.length===3&&v.every(Number.isFinite)));
  const top=+m.Z_Max_Ft*1200/3937-packet.sillProxyNAVD88;
  assert(Math.abs(m.bounds[1][1]-top)<.002);
  assert.deepEqual(m.bounds,[0,1,2].map(axis=>[Math.min(...m.v.map(p=>p[axis])),Math.max(...m.v.map(p=>p[axis]))]));
  let upwardRoof=0;
  for(const f of m.tri){
   assert(f.length===3&&f.every(i=>Number.isInteger(i)&&i>=0&&i<m.v.length)&&new Set(f).size===3);
   const V=f.map(i=>m.v[i]),vec=cross(...V),l=Math.hypot(...vec);
   assert(l>1e-4);
   if(V.every(p=>p[1]>45)&&vec[1]/l>.9)upwardRoof+=vec[1]*.5;
  }
  assert(upwardRoof>80,'check handedness and roof normals: '+m.Name);
 }
 assert(!values.some(m=>/Air Rights|Station/i.test(m.Name)));
});
test('the Financial Center atrium and Fed tower remain separate, correctly sided, non-overlapping silhouettes',()=>{
 assert.equal(one.Name,'655 ATLANTIC AV');
 assert(one.bounds[0][1]<-45&&one.bounds[1][1]>185&&one.bounds[2][1]>82);
 assert(bank.bounds[0][0]>63&&bank.bounds[1][1]>180&&bank.bounds[2][0]<-44);
 const signed=(p,a)=>p[0]*Math.sin(a)+p[2]*Math.cos(a),theta=79.5*Math.PI/180;
 const atrium=one.v.filter(p=>Math.abs(signed(p,theta)+37.02)<.035);
 assert(atrium.some(p=>p[1]>26.80)&&atrium.some(p=>p[1]<1));
 const gap=bank.v.filter(p=>p[1]>22.61&&p[1]<22.65&&Math.abs(signed(p,-44.8*Math.PI/180)+22.16)<.2);
 assert(gap.length>=2);
 assert([...SOUTH_CITY_REPLACED].every(id=>context.range.some(a=>a[0]===id)));
 assert.equal(SOUTH_CITY_REPLACED.size,25);
});
test('procedural sky preserves a linear fog-facing horizon, ignores malformed inputs, and hides cleanly below grade',()=>{
 const a=createSouthDeweySky(),m=a.root.material;
 const noon=a.horizonColor();assert(m.depthWrite===false&&m.depthTest===false&&m.toneMapped);
 assert.equal(a.root.geometry.attributes.position.count,3);
 for(const t of [.22,.56,.76,1.0]){a.update({blueHour:t,time:33.0*t});assert(a.horizonColor().r<noon.r);}
 assert.equal(m.uniforms.twilight.value,1);
 a.update({blueHour:Number.NaN,cloudCover:42,time:Infinity,sunDirection:new Vector3(0,0,0),visible:false});
 assert.equal(m.uniforms.twilight.value,1);assert.equal(m.uniforms.cover.value,1);assert(!a.root.visible);
 a.dispose();
});
