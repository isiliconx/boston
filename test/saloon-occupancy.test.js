import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cabinSlots,cabinStandingAnchor} from '../src/commuters.js';
import {FLEET,sideDoors} from '../src/trainSpec.js';
import {trainStair} from '../src/train-stairs.js';
import {crowdRandom,hashPeople} from '../src/people-rig.js';

test('A station saloon has real bench assignments, unobstructed aisle and room at each vestibule',()=>{
 for(const [key,p]of Object.entries(FLEET)){
  const car={profile:p},rand=crowdRandom(hashPeople(key));
  const s=1,eye=p.articulated?-2.27:Math.min(3.55,p.length*.20),z=sideDoors(p,s).find(z=>Math.abs(z)<4.6)??sideDoors(p,s)[0];
  const stand=cabinStandingAnchor(car,s,z,.57);
  const seats=cabinSlots(car,{lead:true,eye,count:p.heritage?5:p.articulated?6:8,standing:stand,rand});
  assert.ok(seats.length>=(p.heritage?4:6),key+' saloon unexpectedly sparse');
  assert.equal(stand.stance,'standing');
  assert.ok(Math.abs(stand.x)>.31&&Math.abs(stand.x)<p.width*.5-.32,key+' should leave a route past the pole');
  if(trainStair(p,z,s))assert.ok(stand.x*s<=trainStair(p,z,s).inner-.207,'no standing above an open tread well');
  if(key==='red'||key==='orange'){
   assert.ok(stand.grip,'CRRC uses the modeled grab rail');
   assert.ok(Math.abs(stand.grip.x-s*(p.width*.5-.682))<.001&&
    Math.abs(Math.abs(stand.grip.z-z)-(p.doorW*.5+.161))<.001);
   assert.ok(Math.hypot(stand.x-stand.grip.x,stand.z-stand.grip.z)<.48);
  }
  for(const [i,a]of seats.entries()){
   assert.equal(a.stance,'seated');
   assert.ok(a.s*a.x>.68);
   if(a.s===stand.s)assert.ok(Math.abs(a.z-stand.z)>=.855,'seated rider overlaps grip stance');
   for(const b of seats.slice(i+1))if(a.s===b.s)assert.ok(Math.abs(a.z-b.z)>=.875,'two riders use effectively the same seat');
  }
 }
});
