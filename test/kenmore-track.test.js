import assert from 'node:assert/strict';
import test from 'node:test';
import {KENMORE_TRACKS_NORTH_TO_SOUTH as ids,KENMORE_SHARED_X as span,kenmoreTrack,atMappedX,projectKenmoreChainage,atKenmoreChainage,kenmoreIslandAtX} from '../src/kenmore-track.js';
test('four separately mapped directional station tracks overlap and stay in their own lane',()=>{
 assert.deepEqual(ids.map(id=>kenmoreTrack(id).way),['641698443','832690599','832690598','641698446']);
 assert.deepEqual(span,[-2971.7766,-2870.0705]);assert.ok(span[1]-span[0]>100);
 for(let x=span[0];x<=span[1];x+=.25){
  const s=ids.map(id=>atMappedX(id,x));
  const d=s.slice(1).map((t,i)=>t.z-s[i].z);
  assert.ok(d[0]>8.31&&d[0]<9.3&&d[1]>4.3&&d[1]<4.5&&d[2]>9.68&&d[2]<11.5);
  for(const q of s)assert.ok(Math.abs(q.x-x)<1e-10);
 }
 const o=kenmoreIslandAtX('outbound',-2906),i=kenmoreIslandAtX('inbound',-2906);
 assert.ok(Math.abs(o.centerZ-777.379)<.001&&Math.abs(i.centerZ-791.998)<.001);
 assert.equal(atMappedX('71151',-2800),null);
});
test('directional chainage increases in train direction and round-trips all station core points',()=>{
 for(const id of ids){
  const way=kenmoreTrack(id);let prev=null;
  for(let x=span[0];x<=span[1];x+=.38){
   const m=atMappedX(id,x),q=projectKenmoreChainage(id,x,m.z,span),p=atKenmoreChainage(id,q.chainage);
   assert.ok(q.distance<1e-8&&Math.hypot(x-p.x,m.z-p.z)<1e-8);
   if(prev!==null)assert.ok(id.endsWith('51')?q.chainage<prev:q.chainage>prev);
   prev=q.chainage;
  }
  assert.ok(atKenmoreChainage(id,0));
  assert.ok(atKenmoreChainage(id,way.length));
  assert.equal(atKenmoreChainage(id,way.length+.001),null);
  assert.equal(projectKenmoreChainage(id,0,0,[0,1]),null);
 }
});
