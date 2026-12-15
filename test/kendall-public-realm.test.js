import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {kendallTreeSlots,kentrees,outsideKendall} from '../src/kendall-public-realm.js';
import {roofSurvey,solarShelter} from '../src/street-horizon.js';
import {siteWorld,streetPatch} from '../src/kendall-layout.js';
import {streetField,soundBearing} from '../src/landmark-audio.js';

test('Kendall uses only confirmed, unique municipal trees and removes road, volume or stair-root intersections',()=>{
 assert.equal(kentrees.length,27);
 assert.equal(new Set(kentrees.map(r=>r[0])).size,kentrees.length);
 for(const [id,x,z,girth,dbh] of kentrees){
   assert(x>=streetPatch.west&&x<=streetPatch.east,id);
   assert(z>=streetPatch.north&&z<=streetPatch.south,id);
   assert(['honeylocust','pear','linden','elm'].includes(girth),id);
   assert(dbh===null||dbh>=.060&&dbh<=.458,id);
 }
 const hole={x0:-34,x1:-33,z0:7.6,z1:8.2};
 const plan={holes:[hole],streetSolid:(x,z)=>x>40&&z<0,worldY:x=>x*.015+.47,
  roadEdge:(x,side)=>side*6.22,bounds:(x,z,h)=>x>=h.x0&&x<=h.x1&&z>=h.z0&&z<=h.z1};
 const slots=kendallTreeSlots(plan);
 assert.equal(slots.length,21);
 for(const t of slots){
  assert(!plan.streetSolid(t.x,t.z)&&!plan.bounds(t.x,t.z,hole),t.id);
  assert.equal(t.y,plan.worldY(t.x,t.z));
 }
});

test('A real roof footprint shades a nearby 1.6m head, not the adjacent clear street',()=>{
 const group=new T.Group();
 const roof={top:28,rings:[[[3,-2],[15,-2],[15,2],[3,2]]]};
 const s=roofSurvey(group,'kendall',null,[roof]);
 assert(s.count>=2);
 const buf=new Uint8Array(s.n*s.n);
 const rec=(x,z)=>buf[Math.round((x-s.left)/s.step-.5)+s.n*Math.round((z-s.back)/s.step-.5)];
 solarShelter(s,new T.Vector3(.81,.42,0).normalize(),buf);
 assert(rec(-4,0)>20);
 assert.equal(rec(-4,7),0);
 assert.equal(rec(31,0),0);
 solarShelter(s,new T.Vector3(-.81,.42,0).normalize(),buf);
 assert.equal(rec(-4,0),0);
 assert(rec(25,0)>20);
});

test('Moving sound stays in Kendall world coordinates and fades only near a stair opening',()=>{
 const plan={worldY:()=>.51},w=siteWorld(8,3),eye={x:w.x,z:w.z};
 const sample=(mode,y)=>outsideKendall(plan,{x:8,z:3,y,mode,speed:1.48},eye,Math.PI/2,.2,[{id:'4',point:[8,9]}],[{id:'5',point:[18,3],speed:7}]);
 assert.equal(sample('hall',.41).outside,0);
 assert.equal(sample('stairs',-3).outside,0);
 assert(sample('stairs',-.6).outside>.40&&sample('stairs',-.6).outside<.7);
 assert.equal(sample('street',.51).outside,1);
 const a=streetField(sample('street',.51),'rain');
 assert.equal(a.id,'kendall');assert.equal(a.use,1);assert.equal(a.rain,1);
 assert.equal(a.people.length,1);assert(Math.abs(a.position[0]-8)<1e-9);
 assert(soundBearing(a.position,a.pan,a.people[0].point).pan<-.90);
});
