import test from 'node:test';
import assert from 'node:assert/strict';
import {OLD_HOUSE_VIEWING_POINTS as P, makeStatePublicWalk, STATE_PLAZA_GATE_CENTERS,STATE_FARE_CLOSED_WINGS,STATE_PLAZA_NORTH_CROSS} from '../src/state-plaza-public-plan.js';
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
test('both distinct real threshold cuts connect through the same graded unpaid fare room',()=>{
 const n=makeStatePublicWalk();
 assert.equal(n.playableTrack,false);assert.equal(n.roomAccess,'unpaid');
 for(const [a,b] of [['northOutside','southOutside'],['southOutside','northOutside'],['eastExposed','northInside'],['southInside','southOutside']]){
  const start=P[a],end=P[b],route=n.route(start,end);assert(route.length,a+' '+b);
  let q=start;let ceiling=0;
  for(const goal of route){
   const from=q,ct=Math.ceil(distance(q,goal)/.052);
   for(let j=1;j<=ct;j++){
    const old=q;
    q=n.move(q,from.map((x,k)=>x+(goal[k]-x)*j/ct),.22);
    const dx=distance(old,q),dy=n.ground(...old)-n.ground(...q);
    ceiling=Math.max(ceiling,Math.hypot(dx,dy));assert(Math.abs(dy)<.013,'step '+JSON.stringify({old,q,dy}));
   }
  }
  assert(ceiling<.062);assert(distance(q,end)<.012);
 }
});
test('a museum wall and real cabinet bodies block movement; the outdoor paths remain open',()=>{
 const n=makeStatePublicWalk();
 for(const p of [...STATE_PLAZA_GATE_CENTERS,...STATE_FARE_CLOSED_WINGS])assert(!n.passable(p,.22));
 assert(!n.passable([-10,5],.22));
 assert(n.route(P.northOutside,STATE_PLAZA_NORTH_CROSS[1]).length);
 assert(n.passable(P.eastExposed,.22));
 for(const door of n.thresholds)assert(Math.abs(n.ground(...door.point)-door.level)<.0001);
});
