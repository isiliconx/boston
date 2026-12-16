import test from 'node:test';
import assert from 'node:assert/strict';
import {makeKenmoreFloors} from '../src/kenmore-floors.js';
import {BEACON_HEADING,beaconPoint,BEACON_NORTH_CROSSING} from '../src/kenmore-beacon-plan.js';
import {kenmoreSurfaceRegion,kenmoreRoadHeight} from '../src/kenmore-street-grade.js';
import {initKenmoreTraffic,KENMORE_ROAD_LANES,stepKenmoreTraffic} from '../src/kenmore-road-traffic.js';
import {startKenmoreWalk,walkKenmore} from '../src/kenmore-move.js';
test('Beacon stair emerges ENE along the red/gray sidewalk and exposes finite landings',()=>{
 const p=makeKenmoreFloors(),f=p.cells.get('beacon-stairs'),m=p.exterior.beacon;
 assert.equal(BEACON_HEADING,69);
 assert(f.u>.9&&f.v<-.30&&f.v>-.45);
 assert.notDeepEqual(m.point,m.gtfs);
 assert.equal(kenmoreSurfaceRegion(...m.point),'beacon');
 assert(p.street.passable(beaconPoint(.45)));
 assert(!p.street.passable(beaconPoint(-2.5)));
 assert.equal(p.outdoorY(...m.point),m.y);
 for(const t of [0,1])assert(p.street.passable(BEACON_NORTH_CROSSING[t],.15));
 const q=startKenmoreWalk(p,'street',beaconPoint(3.7));assert(q);
 let max=0;
 for(let k=0;k<231;k++){
  const h=q.y;walkKenmore(p,q,-f.u*.047,-f.v*.047,1/30);max=Math.max(max,Math.abs(q.y-h));
 }
 assert(q.y<.40,'stair descent y='+q.y+' '+q.cell);assert(max<.043,max);
});
test('state lidar surfaces distinguish both pavement grade and the real raised island',()=>{
 const p=makeKenmoreFloors();
 const xs=p.exterior;assert(Math.abs(xs.beacon.y-1.055)<1e-6&&xs['bus-stair'].y>xs.beacon.y+.6);
 for(const [id,e] of Object.entries(xs))assert(Math.abs(p.outdoorY(...e.point)-e.y)<.027,id);
 assert(kenmoreRoadHeight(-60,-17)>kenmoreRoadHeight(40,-17)+.30);
 for(const [x,z] of [[-21,-30],[10,-25],[18,8],[32,-49]]){
  const near=kenmoreRoadHeight(x,z),far=kenmoreRoadHeight(x+.25,z+.25);
  assert(Math.abs(near-far)<.06);
 }
});
test('car center and all four tire envelopes stay on asphalt; player has priority',()=>{
 for(const route of KENMORE_ROAD_LANES){
  for(let d=0;d<route.length;d+=.19){
   const p=route.sample(d);
   for(const sx of [-1,0,1])for(const axle of [-1.32,0,1.32]){
    const at=route.sample(d+axle);
    assert.equal(kenmoreSurfaceRegion(at.x+Math.sin(p.yaw)*.90*sx,at.z+Math.cos(p.yaw)*.90*sx),'road',JSON.stringify({d,p,sx,axle}));
   }
  }
 }
 const cars=initKenmoreTraffic(),c=cars[1],start=c.d,q=KENMORE_ROAD_LANES[c.lane].sample(start+13.7);
 for(let i=0;i<180;i++)stepKenmoreTraffic(cars,1/30,i/30,[{x:q.x,z:q.z}]);
 assert(c.d<start+11.3&&c.d>start+7,c.d);assert(c.speed<.14,c.speed);
 const d=c.d;
 for(let i=0;i<180;i++)stepKenmoreTraffic(cars,1/30,8+i/30,[]);
 assert(c.d>d+3 || c.d<0);
 const distances=new Set();for(let i=0;i<600;i++){
  stepKenmoreTraffic(cars,1/30,30+i/30,[]);
  for(const a of cars)for(const b of cars)if(a!==b&&a.lane===b.lane&&a.d>=0&&b.d>=0)assert(Math.abs(a.d-b.d)>5.85);
  distances.add(cars.map(v=>v.d.toFixed(4)).join());
 }
 assert(distances.size>550);
});

test('western crosswalk waits obey the simulated red and resume after the green',()=>{
 const cars=initKenmoreTraffic(),route=KENMORE_ROAD_LANES[0],c=cars.find(v=>v.id===3),mark=route.offset(c.d,-113.52,-9.68).u+c.d;
 for(let i=0;i<480;i++)stepKenmoreTraffic(cars,1/30,32+i/30,[]);
 assert(c.d>mark-2.3&&c.d<mark-1.95,c.d);assert.equal(c.speed,0);
 for(let i=0;i<240;i++)stepKenmoreTraffic(cars,1/30,52+i/30,[]);
 assert(c.d>mark+3||c.d<0,c.d);
});
