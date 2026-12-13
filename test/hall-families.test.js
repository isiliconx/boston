import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import network from '../data/network.json' with {type:'json'};
import {stationVisits} from '../src/station-visits.js';
import {visitProfile} from '../src/visit-profile.js';
import {hallSection} from '../src/hall-families.js';
import {visitPavement} from '../src/hall-pavement.js';
import {createStationVisit} from '../src/station-farehall.js';

const visits=new Map();
for(const path of network.paths)for(const stop of path.stops)
 for(const o of stationVisits(path,stop))visits.set(o.id,o);
const all=[...visits.values()].map(o=>{
 const p=visitProfile(o);
 return {o,p,s:hallSection(p.id,p.paid),floor:p.paid&&visitPavement(p.id,o)};
});
const rebuilt=all.filter(r=>r.s);
const names=new Set(rebuilt.map(r=>r.p.id));
test('the 34 added stations cover 139 reversible walks, not the public trolley door at Ashmont',()=>{
 assert.equal(all.length,348);
 assert.equal(names.size,34);
 assert.equal(rebuilt.length,139);
 assert.equal(new Set(rebuilt.map(r=>r.o.threshold.gateId)).size,71);
 assert.equal(all.filter(r=>r.floor).length,101);
 assert.equal(all.filter(r=>r.p.glass||r.p.surface).length,136);
 for(const {s,p,floor}of all){
  if(!p.paid)assert.equal(s,null);
  if(s){assert.ok(p.room>=p.half+2);assert.ok(p.roomHeight>=2.85)}
  if(floor)assert.ok(floor.x>.08&&floor.y>.08&&floor.n>=3);
  if(p.paid&&['wlsta','prmnl'].includes(p.id))assert.equal(p.glass,false);
 }
 assert.ok(hallSection('asmnl',true));
 assert.equal(hallSection('asmnl',false),null);
});
test('all new threshold variants: sampled headroom, side clearances and footing, real scene geometry disposed',t=>{
 const cases=new Map(rebuilt.map(r=>[r.o.threshold.gateId,r]));
 const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0),up=new T.Vector3(0,1,0);
 let num=0,minHead=Infinity,minFloor=Infinity,maximum=0;
 for(const {o} of cases.values()){
  const hall=createStationVisit({option:o,quality:'low',reduced:true});
  const {scene,profile:p}=hall;
  scene.updateMatrixWorld(true);
  const cells=new Set([0,p.length*.47,p.length-p.depth-.08,p.length-p.depth+.04]);
  for(let i=0;i<=10;i++)cells.add(p.length-p.depth*(1-i/10));
  for(const d of cells){
   if(d<0)continue;
   for(const dir of [-1,0,1]){
    const x=p.lateral(d)*dir,eye=hall.pose(d/hall.length,x).position;
    const msg=o.id+' step '+d+' x '+x;
    ray.set(eye,down);
    const floor=ray.intersectObjects(scene.children,false)[0]?.distance;
    assert.ok(floor>=1.356&&floor<1.84,msg+' floor '+floor);
    ray.set(eye,up);
    const head=ray.intersectObjects(scene.children,false)[0]?.distance??Infinity;
    assert.ok(head>=.306,msg+' head '+head);
    num++;minHead=Math.min(minHead,head);minFloor=Math.min(minFloor,floor);
   }
  }
  maximum=Math.max(maximum,scene.children.length);
  hall.dispose();hall.dispose();assert.equal(scene.children.length,0);
  assert.equal(scene.environment,null);
 }
 t.diagnostic(num+' samples, '+minHead.toFixed(3)+' m minimum clearance above eye, '+minFloor.toFixed(3)+' m minimum eye height, peak '+maximum+' batches and lights');
});
