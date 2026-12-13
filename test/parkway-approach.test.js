import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {addParkwayApproach,parkwayApproachPlan} from '../src/farehall-parkway.js';
import {stationVisits} from '../src/station-visits.js';
import {visitProfile} from '../src/visit-profile.js';
const network=JSON.parse(readFileSync(new URL('../data/network.json',import.meta.url)));
test('every charted public D and Mattapan approach has scenery strictly outside the player envelope',t=>{
 const seen=new Set(),kinds=new Set();
 let count=0;
 for(const path of network.paths)for(const stop of path.stops)for(const option of stationVisits(path,stop)){
  if(seen.has(option.id))continue;seen.add(option.id);
  const p=visitProfile(option),name=option.id;
  const expected=!p.paid&&!p.glx&&['Green-D','Mattapan'].includes(option.route);
  const plan=parkwayApproachPlan(option,p);
  assert.equal(!!plan,expected,name);
  if(!plan)continue;
  kinds.add(plan.kind);
  const actors=[],floor=[],signs=new Set(),distinctive=[];
  const pts=(x,s,u,t,r=.0,bottom=null)=>actors.push([Math.min(x,u)-r,Math.max(x,u)+r,Math.min(s,t)-r,Math.max(s,t)+r,bottom]);
  const k={m:new Proxy({},{get:(_,key)=>key}),quality:'high',
   wall:(_m,x,a,b)=>pts(x,a,x,b),
   horizontal:(material,a,b,l,r,y,z=y)=>{
    if(l>=-p.room&&r<=p.room&&a>=p.hall&&y>=p.top+.004){
     floor.push({lo:l,hi:r,a,b,y,z,material});return;
    }
    pts(l,a,r,b);
   },
   quad:(_m,points)=>pts(Math.min(...points.map(x=>x[0])),Math.min(...points.map(x=>x[2])),
    Math.max(...points.map(x=>x[0])),Math.max(...points.map(x=>x[2]))),
   beam:(x,_y,s,u,_v,t,w,d)=>pts(x,s,u,t,Math.hypot(w,d)/2),
   tube:(x,_y,s,u,_v,t,r,mat)=>{pts(x,s,u,t,r);if(mat==='blue')distinctive.push('barrelBody')},
   box:(x,y,s,w,h,d,mat)=>{pts(x-w*.5,s-d*.5,x+w*.5,s+d*.5,0,y-h*.5);if(mat==='yellow')distinctive.push('barrelStand')},

   shrub:(x,_y,s,w,_h,d)=>pts(x-w,s-d,x+w,s+d),
   plate:(x,y,s,w,h,_m,rotation=0)=>{
    const q=typeof rotation==='number'?rotation:0,dx=w*.5*Math.abs(Math.cos(q)),ds=w*.5*Math.abs(Math.sin(q));
    pts(x-dx,s-ds,x+dx,s+ds,0,y-h*.5);
   },
   decal:key=>{signs.add(key);return key}};
  assert.equal(addParkwayApproach(k,p,option),plan.kind);
  assert.ok(actors.length>18,name);
  if(plan.kind==='waban'){
   assert.ok(signs.has('waban-uphill')&&signs.has('waban-downhill')&&signs.has('waban-wire'));
   assert.ok(distinctive.includes('barrelBody')&&distinctive.includes('barrelStand'));
  }
  for(const row of floor){
   assert.ok(['step','dull'].includes(row.material),name);
   assert.ok(row.y===row.z&&row.y-p.top<=.006&&row.b<=p.rear,name+' flush topcoat only');
  }
  if(['waban','gully','greenway','trail'].includes(plan.kind))assert.ok(floor.length>15);
  for(const [lo,hi,front,rear,bottom] of actors){
   const limit=rear<=p.hall?p.half-.20:p.room-.55;
   const header=plan.kind==='waban'&&Math.abs((front+rear)*.5-(p.hall-.21))<.09&&
    Number.isFinite(bottom)&&bottom>p.top+2.39;
   assert.ok(header||front>p.gate+.34||hi< -limit||lo>limit,
    `${name}: scenery occupies walking footprint x=[${lo},${hi}] at s=[${front},${rear}]`);
  }
  count++;
 }
 assert.equal(kinds.size,14);
 assert.ok(count>=28,count);
 t.diagnostic(`${count} distinct directional/portal options, ${kinds.size} station treatments`);
});
