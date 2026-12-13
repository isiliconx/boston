import test from 'node:test';
import assert from 'node:assert/strict';
import {availableSeat,sitNear,rise,stepSeat} from '../src/seating.js';
import {cabinRange,walkingFloor} from '../src/walking.js';
import {FLEET} from '../src/trainSpec.js';

function world(profile,reduced=false){
 const a={active:true,outside:false,x:profile.heritage?.1:0,z:0,car:0,speed:2,pressure:1,since:3.3};
 const w={reduced,pan:Math.PI*7.49,train:{cars:[{profile}]},walker:a,commuters:{people:[]}};
 const range=cabinRange(profile);
 for(a.z=range.minZ+.22;a.z<range.maxZ-.22;a.z+=.164)if(availableSeat(w))return w;
 throw Error('No reachable seat on '+profile.id);
}

function animate(w,monitor=()=>{}){
 for(let frame=0;frame<360;frame++){
  const result=stepSeat(w,[.01,.033,.016,.005,.02][frame%5]);
  monitor(w.walker.rest?.pose);
  if(result)return result;
 }
 throw Error('Seat transition stalled');
}

test('Sitting enters the seat through its approach, rotates by the shorter arc and returns to a walkable point',()=>{
 for(const p of Object.values(FLEET)){
  const w=world(p),a=w.walker,t=availableSeat(w),angle=w.pan;
  assert.ok(sitNear(w));
  assert.equal(a.speed,0);assert.equal(a.pressure,0);
  assert.equal(availableSeat(w),null);assert.equal(sitNear(w),false);
  const y0=walkingFloor(p,a.z)+1.61;
  let previous=a.rest.pose;
  const check=pose=>{
   assert.ok(Math.abs(w.pan-angle)<=Math.PI+1e-6);
   if(!pose)return;
   assert.ok(pose.y>=t.y-.05&&pose.y<=y0+.05);
   assert.ok(Math.hypot(previous.x-pose.x,previous.z-pose.z,previous.y-pose.y)<.11);
   previous=pose;
  };
  assert.equal(animate(w,check),'seated');
  assert.equal(a.rest.phase,'seated');assert.equal(a.rest.pose.id,t.id);
  assert.ok(Math.abs(Math.cos(w.pan-t.yaw)-1)<1e-8);
  assert.equal(stepSeat(w,4),null);
  w.pan=angle;assert.ok(rise(w));assert.equal(animate(w,check),'standing');
  assert.equal(w.pan,angle);assert.equal(a.rest,null);
  assert.equal(a.x,t.stand.x);assert.equal(a.z,t.stand.z);
  assert.equal(a.outside,false);
 }
});

test('An exit requested mid-sit finishes the reverse route before returning control to the door interaction',()=>{
 for(const p of [FLEET.red,FLEET.type7,FLEET.pcc]){
  const w=world(p);
  assert.ok(sitNear(w));assert.equal(stepSeat(w,.04),null);
  assert.ok(rise(w,true));assert.ok(rise(w,false));
  assert.equal(animate(w),'exit');
  assert.equal(w.walker.rest,null);assert.equal(stepSeat(w,.016),null);
 }
});

test('A newly occupied knee waypoint defers a queued exit without placing the traveller inside a rider',()=>{
 const w=world(FLEET.red),a=w.walker;
 assert.ok(sitNear(w));assert.ok(rise(w,true));
 w.commuters.people.push({index:0,seat:{...a.rest.seat.knee,stance:'standing'}});
 assert.equal(animate(w),'blocked');assert.equal(a.rest.phase,'seated');
 assert.equal(rise(w),false);
 w.commuters.people.length=0;
 assert.ok(rise(w));assert.equal(animate(w),'standing');
});

test('Reduced motion snaps to valid seat endpoints; no interaction is available on a platform or in an active crossing',()=>{
 const w=world(FLEET.orange,true),a=w.walker;
 const target=availableSeat(w);
 for(const key of ['outside','cross','target']){
  a[key]=true;assert.equal(availableSeat(w),null);assert.equal(sitNear(w,target),false);a[key]=false;
 }
 assert.equal(sitNear(w,{...target,index:1}),false);
 assert.ok(sitNear(w));assert.equal(stepSeat(w,.01),'seated');
 assert.ok(rise(w));assert.ok(rise(w,true));assert.equal(stepSeat(w,.01),'exit');
});
