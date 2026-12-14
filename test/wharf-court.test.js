import test from 'node:test';
import assert from 'node:assert/strict';
import {wharfParking} from '../src/landmark-wharf-court.js';
import {district} from '../src/landmark-wharf.js';

function pointToBody(x,z,{turn,point:[cx,cz]}){
 const u=(x-cx)*Math.cos(turn)-(z-cz)*Math.sin(turn);
 const v=(x-cx)*Math.sin(turn)+(z-cz)*Math.cos(turn);
 return Math.hypot(Math.max(0,Math.abs(u)-2.32),Math.max(0,Math.abs(v)-1.1));
}
test('Wharf service bays leave the full playable width and separate vehicle envelopes',()=>{
 for(const {points,width} of [{points:district.route,width:district.width},...district.paths]){
  for(let n=1;n<points.length;n++){
   const [x,z]=points[n-1],[a,b]=points[n];
   const ticks=Math.ceil(Math.hypot(x-a,z-b)*4);
   for(let i=0;i<=ticks;i++)for(const car of wharfParking){
    const t=i/ticks;
    assert(pointToBody(x+(a-x)*t,z+(b-z)*t,car)>width+1.6);
   }
  }
 }
 for(const a of wharfParking)for(const b of wharfParking){
  if(a===b)continue;
  for(const u of [-2.32,0,2.32])for(const v of [-1.1,1.1]){
   const x=a.point[0]+Math.cos(a.turn)*u+Math.sin(a.turn)*v;
   const z=a.point[1]-Math.sin(a.turn)*u+Math.cos(a.turn)*v;
   assert(pointToBody(x,z,b)>.21,'two parked cars overlap');
  }
 }
});
