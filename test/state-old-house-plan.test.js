import test from 'node:test';
import assert from 'node:assert/strict';
import {oldStateUnpaidWalk,OLD_HOUSE_PORTALS,STATE_OLD_HOUSE_CELLS as C} from '../src/state-old-house-plan.js';

test('the two level street openings attach to one physical unpaid room but its museum wall remains solid',()=>{
 const nav=oldStateUnpaidWalk();
 for(const p of Object.values(OLD_HOUSE_PORTALS))assert(nav.passable(p.position,.22),p.id);
 assert(!nav.passable([-5,5.21],.22));
 assert(!nav.clear([-3.32,4.68],[-4.81,4.68],.22));
 for(const [a,b] of [[[-.01,-.62],[-3.01,4.28]],[[1.16,11.81],[-3.01,4.28]],[[-3.01,4.28],[-.01,-.62]],[[-3.01,4.28],[1.16,11.81]]]){
  const path=nav.route(a,b);
  assert(path.length>0,JSON.stringify({a,b}));
  let q=a;
  for(const target of path){
   const N=Math.ceil(Math.hypot(target[0]-q[0],target[1]-q[1])/.05),from=q;
   for(let i=1;i<=N;i++){
    const f=i/N,old=q; q=nav.move(q,from.map((x,j)=>x+(target[j]-x)*f),.22);
    assert(Math.hypot(q[0]-old[0],q[1]-old[1])<.056);
   }
  }
  assert(Math.hypot(q[0]-b[0],q[1]-b[1])<.025);
 }
});
test('old State House keeps two 17-riser branches, not one shared stair',()=>{
 const steps=C.filter(x=>x.stairs);
 assert.equal(steps.filter(x=>x.stairs===17).length,2);
 assert.equal(steps.filter(x=>x.stairs===14).length,3);
 assert.equal(steps.filter(x=>x.stairs===24).length,1);
 assert(steps.every(x=>Math.abs((x.y1-x.y0)/x.stairs-.174)<.00001));
 assert.notDeepEqual(steps[0].a,steps[1].a);
});
