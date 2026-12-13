import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import network from '../data/network.json' with {type:'json'};
import alignment from '../data/transit-rail.json' with {type:'json'};
import terrain from '../data/city-terrain.json' with {type:'json'};
import world from '../data/city-world.json' with {type:'json'};
import {createMetricFrame} from '../src/geometry.js';
import {getTerrain} from '../src/city-terrain.js';
import {railTrafficGuard,roadVehicleOverlaps} from '../src/road-traffic-clearance.js';
import {stationRoadside} from '../src/city-parking.js';
import {groveWorldDrop} from '../src/riverside-bridge.js';

test('parked cars use the same projected bays, tyre plane and fixed clearance in both views',t=>{
 const data={...world,terrain};
 const count=[];
 for(const path of network.paths.filter(p=>p.stops.some(s=>['place-river','place-welln'].includes(s.parentId)))){
  const f=createMetricFrame(path,terrain,alignment);
  const guard=railTrafficGuard(f.path,f);
  const ground=(x,z)=>getTerrain(terrain,x,z)-(path.route==='Green-D'?groveWorldDrop(x,z):0);
  const lot=stationRoadside(f.path,data,ground,guard);
  assert.ok(lot,path.id);
  assert.ok(lot.cars.length>=12,path.id+' '+lot.cars.length);
  for(const [i,c]of lot.cars.entries()){
   const p=c.position;
   assert.equal(guard.intersects(c.position,c.orientation,c.model),false);
   assert.ok(lot.occupied(p.x,p.z,0));
   const [x,z]=lot.toLocal(p.x,p.z);
   assert.ok(lot.plan.cars.some(q=>Math.hypot(x-q.ride.position.x,z-q.ride.position.z)<.001));
   for(const a of [-.94,.94])for(const b of [-1.4,1.4]){
    const q=new Vector3(a,0,b).applyQuaternion(c.orientation).add(p);
    assert.ok(Math.abs(q.y-ground(q.x,q.z)-.098)<.034);
   }
   for(const other of lot.cars.slice(0,i))
    assert.equal(roadVehicleOverlaps(c,c.model,other,other.model,.05),false);
  }
  assert.equal(stationRoadside(f.path,data,ground,{intersects(){return true}}).cars.length,0);
  count.push(path.id+' '+lot.cars.length);
 }
 t.diagnostic(count.join(' / '));
 assert.ok(count.length>=6);
});
