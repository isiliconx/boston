import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import * as T from 'three';
import {createMetricFrame} from '../src/geometry.js';
import {FLEET} from '../src/trainSpec.js';
import {animateTrain} from '../src/consists.js';
import {startStreetDatum} from '../src/city-streets.js';
import {bridgeTrafficPlan,bridgeTrafficSample,ROAD_CAR_MODELS,roadCarGeometry} from '../src/bridge-traffic.js';
import {cityRoadPlans,curbRoadEdges,huntingtonTrafficPlan,huntingtonPavementY,huntingtonTrafficSample,stepHuntingtonTraffic,seekHuntingtonTraffic,addParkedRoadCars} from '../src/city-road-traffic.js';
import {railTrafficGuard,roadVehicleOverlaps,sweptCarHalfWidth,sweptCarHalfLength} from '../src/road-traffic-clearance.js';
import {createRoadVehicleAssets} from '../src/road-vehicle-visuals.js';
const data=n=>JSON.parse(readFileSync(new URL('../data/'+n+'.json',import.meta.url)));
const network=data('network'),surface=data('city-terrain'),rail=data('transit-rail'),city=data('city-world');
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const ax=V(1,0,0),az=V(0,0,1);
function footprint(p,q,a,b){
 const X=ax.clone().applyQuaternion(q).setY(0).normalize(),Z=az.clone().applyQuaternion(q).setY(0).normalize();
 return {p,X,Z,a,b};
}
function gap(a,b){
 const delta=a.p.clone().sub(b.p);
 return Math.max(...[a.X,a.Z,b.X,b.Z].map(axis=>
   Math.abs(delta.dot(axis))-a.a*Math.abs(a.X.dot(axis))-a.b*Math.abs(a.Z.dot(axis))-b.a*Math.abs(b.X.dot(axis))-b.b*Math.abs(b.Z.dot(axis))));
}
function railHull(frame,d,direction,profile){
 // Drive the actual consist pose implementation, including the hinge
 // rotations. Use full-width rectangles for each body half.
 const g=new T.Group(),sections=[new T.Group(),new T.Group()];
 sections.forEach(s=>g.add(s));
 const car={group:g,sections,profile,length:profile.length};
 const train={total:profile.length,cars:[car],update({articulation}){
  sections[0].rotation.y=articulation[0]*.5;sections[1].rotation.y=-articulation[0]*.5;
 }};
 animateTrain(train,frame,direction,d,{view:'exterior',time:0,speed:0});
 const roadChecks=[];
 for(const [i,section]of sections.entries()){
  const halfLen=profile.length*.251,center=V(0,0,(i?1:-1)*halfLen).applyQuaternion(section.quaternion).applyQuaternion(g.quaternion).add(g.position);
  roadChecks.push(footprint(center,g.quaternion.clone().multiply(section.quaternion),profile.width*.5,halfLen));
 }
 return roadChecks;
}

test('configured car footprint covers real meshes, including the mirror housings',()=>{
 for(const model of ROAD_CAR_MODELS)for(const detail of [true,false]){
  const shapes=roadCarGeometry(model,detail);
  for(const geo of Object.values(shapes)){
   if(!geo?.computeBoundingBox)continue;
   geo.computeBoundingBox();
   const {min,max}=geo.boundingBox;
   assert.ok(Math.max(-min.x,max.x)<=sweptCarHalfWidth(model)+1e-5,model.id+' mirror width');
   assert.ok(Math.max(-min.z,max.z)<=sweptCarHalfLength(model)+1e-5,model.id+' bumper length');
   geo.dispose();
  }
 }
});

test('full-size Huntington cars clear curbs and articulated Green E trains in every path variant',()=>{
 let observations=0,minTrack=Infinity,minCurb=Infinity;
 for(const native of network.paths.filter(p=>p.route==='Green-E')){
  const frame=createMetricFrame(native,surface,rail),plan=huntingtonTrafficPlan(frame.path,frame);
  if(!plan)continue;
  assert.ok(plan.cars.length>=14);
  for(const lane of plan.lanes){
   const models=ROAD_CAR_MODELS.slice(0,3);
   for(let u=lane.entry+1.5;u<=lane.exit-1.5;u+=2.10){
    const d=lane.toD(u),train=[];
    for(const delta of [-8,0,8])if(d+delta>plan.start-16&&d+delta<plan.end+16)
     train.push(...railHull(frame,d+delta,lane.dir,FLEET.type8));
    for(const model of models){
     const {position,orientation}=lane.pose(d,model),f=frame(d),inv=f.quaternion.clone().invert();
     const dims=footprint(position,orientation,sweptCarHalfWidth(model),sweptCarHalfLength(model));
     assert.equal(plan.guard.intersects(position,orientation,model),false,native.id+' '+d);
     const separation=Math.min(...train.map(t=>gap(dims,t)));
     assert.ok(separation>.14,native.id+' train gap '+separation+' at '+d);
     minTrack=Math.min(minTrack,separation);
     const {curb,center}=curbRoadEdges(plan.path,d,lane.dir);
     const axle=model.width*.5-.186*.371;
     for(const side of [-1,1]){
      const wheelFloor=V(side*axle,0,0).applyQuaternion(orientation).add(position).sub(f.position).applyQuaternion(inv);
      const expected=huntingtonPavementY(center+side*axle);
      assert.ok(Math.abs(wheelFloor.y-expected)<.027,'both sides track the pavement crown');
     }
     for(const s of [-1,1])for(const t of [-1,1]){
      const pos=V(s*sweptCarHalfWidth(model),0,t*sweptCarHalfLength(model)).applyQuaternion(orientation).add(position).sub(f.position).applyQuaternion(inv);
      const out=lane.dir===1?pos.x:-f.spacing-pos.x;
      assert.ok(out>1.76,native.id+' track residual '+out);
      assert.ok(out<curb,native.id+' vehicle exceeded curb '+(out-curb));
      minCurb=Math.min(minCurb,curb-out);
     }
     observations++;
    }
   }
  }
 }
 assert.ok(observations>12000);
 console.log({HuntingtonSweptFootprints:observations,minimumArticulatedTrainSeparation:+minTrack.toFixed(3),minimumCurbClearance:+minCurb.toFixed(3)});
});

test('dwell reservations stop an upstream queue, clear the doors, and release moving traffic',()=>{
 const primary=network.paths.find(p=>p.id==='Green-E-886-0'),frame=createMetricFrame(primary,surface,rail),plan=huntingtonTrafficPlan(frame.path,frame);
 const stop=plan.curbStops.find(s=>s.name==='Fenwood Road'),dt=.09;
 const lane=plan.lanes.find(l=>l.dir>0&&l.entry<stop.d-plan.start&&l.exit>stop.d-plan.start);
 let stopped=0,moves=0;
 for(let tick=0;tick<560;tick++){
  const active=tick<385;
  stepHuntingtonTraffic(plan,dt,{trainD:active?stop.d:Infinity,eyeD:stop.d,roadHold:active});
  for(const row of plan.lanes){
   const c=row.cars.slice().sort((a,b)=>a.u-b.u);
   for(let i=1;i<c.length;i++)assert.ok(c[i].u-c[i-1].u>=sweptCarHalfLength(c[i].model)+sweptCarHalfLength(c[i-1].model)+3.70);
   for(const car of c)assert.ok(huntingtonTrafficSample(plan,row,car).live);
  }
  if(tick>180&&active){
   assert.ok(plan.cars.every(car=>{
    const l=plan.lanes.find(q=>q.cars.includes(car));
    return Math.abs(l.toD(car.u)-stop.d)>32.6;
   }),'no road actor enters boarding corridor after reservation clears');
   stopped+=lane.cars.filter(c=>c.v<.04).length;
  }
  if(!active&&tick>412)moves+=lane.cars.filter(c=>c.v>2.3).length;
 }
 assert.ok(stopped>155&&moves>280);
});

test('seeking forward during boarding cannot recreate cars between the doors and curb',()=>{
 const raw=network.paths.find(p=>p.id==='Green-E-886-0'),f=createMetricFrame(raw,surface,rail),plan=huntingtonTrafficPlan(f.path,f);
 for(const stop of plan.curbStops)for(let time=3;time<900;time+=17.7){
  seekHuntingtonTraffic(plan,time,{trainD:stop.d,roadHold:true});
  for(const lane of plan.lanes){
   const sorted=lane.cars.slice().sort((a,b)=>a.u-b.u);
   for(const car of sorted)assert.ok(Math.abs(lane.toD(car.u)-stop.d)>35.0+sweptCarHalfLength(car.model));
   for(let i=1;i<sorted.length;i++)assert.ok(sorted[i].u-sorted[i-1].u>sweptCarHalfLength(sorted[i].model)+sweptCarHalfLength(sorted[i-1].model)+3.70);
  }
 }
});

test('local road collision check distinguishes a crossing car from an adjacent lane',()=>{
 const item=ROAD_CAR_MODELS[0],I=new T.Quaternion(),T90=new T.Quaternion().setFromAxisAngle(V(0,1,0),Math.PI/2);
 const pose=(x,z,q=I)=>({position:V(x,0,z),orientation:q});
 assert.ok(roadVehicleOverlaps(pose(0,0),item,pose(2.8,1.2,T90),item));
 assert.equal(roadVehicleOverlaps(pose(0,0),item,pose(3.1,0),item),false);
 assert.equal(roadVehicleOverlaps(pose(0,0),item,pose(0,5.75),item,.25),false);
});

test('Longfellow mirror and bumper sweeps stay on the documented roadway outside the railway',()=>{
 let active=0;
 for(const route of network.paths.filter(p=>p.route==='Red')){
  const f=createMetricFrame(route,surface,rail),plan=bridgeTrafficPlan(f.path),guard=railTrafficGuard(f.path,f);
  for(let k=0;k<420;k++){
   for(const car of plan.plans){
    const t=bridgeTrafficSample(plan,car,f,k*.67,1);
    if(!t.live)continue;
    assert.ok(t.laneOffset-sweptCarHalfWidth(car.model)>plan.wallStart);
    assert.ok(t.laneOffset+sweptCarHalfWidth(car.model)<plan.bikeBoundary);
    assert.equal(guard.intersects(t.position,t.orientation,car.model),false);
    active++;
   }
  }
 }
 assert.ok(active>19000);
});

function tileRows(tile){
 const rows=[];
 for(const [cls,w,bridge,raw] of tile?.r??[]){
  const pts=[];
  for(let i=0;i<raw.length-1;i+=2)pts.push([raw[i]/city.scale,raw[i+1]/city.scale]);
  if(pts.length<2)continue;
  let len=0;
  for(let i=1;i<pts.length;i++)len+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);
  rows.push({cls,width:w/city.scale,bridge,len,pts,heights:pts.map(()=>0)});
 }
 return rows;
}
test('MassGIS local road routes remain nonempty and no same-grade track conflict is sampled',()=>{
 let swept=0,active=0;
 const fronts=[['Green-E-886-0','Fenwood Road'],['Green-B-812-0','Boston University Central'],
  ['Green-C-0-0','Coolidge Corner'],['Mattapan-_-0','Milton'],['Red-3-0','JFK/UMass']];
 for(const [id,station] of fronts){
  const source=network.paths.find(p=>p.id===id)??network.paths.find(p=>p.route===id.split('-').slice(0,2).join('-'));
  if(!source)continue;
  const frame=createMetricFrame(source,surface,rail),path=frame.path,guard=railTrafficGuard(path,frame),streetDatum=startStreetDatum(path,frame);
  const stop=path.stops.find(s=>s.name===station)??path.stops[Math.floor(path.stops.length*.66)];
  const anchor=frame(stop.d).position;let named=0;
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   const ix=Math.floor(anchor.x/city.tileSize)+i,iz=Math.floor(anchor.z/city.tileSize)+j;
   const ox=ix*city.tileSize,oz=iz*city.tileSize,rows=tileRows(city.tiles[ix+','+iz]);
   for(const row of rows)row.heights=row.pts.map(([u,v])=>anchor.y-.14);
   const paths=cityRoadPlans(rows,{ox,oz,seed:91267+i*7+j,guard,streetDatum,quality:'high'});
   named+=paths.length;active+=paths.length;
   for(const car of paths)for(let d=car.lo+.17;d<car.hi-.17;d+=.72){
    const p=car.pose(d);
    // The runtime itself rejects isolated footprint/curve conflicts;
    // verify that precisely what it draws is on its roadway and outside rail.
    if(!car.clear(p))continue;
    assert.equal(guard.intersects(p.world,p.orientation,car.model),false);
    swept++;
   }
  }
  assert.ok(named>=3,source.id+' retains traffic');
 }
 assert.ok(active>72&&swept>5500);
 console.log({MassGISActiveLaneVehicles:active,MassGISSweptFootprints:swept});
});

test('parked car protection rejects a track slot but retains a nearby road slot',()=>{
 const raw=network.paths.find(p=>p.id==='Green-E-886-0'),frame=createMetricFrame(raw,surface,rail),path=frame.path;
 const f=frame(path.stops.find(s=>s.name==='Fenwood Road').d),v=f.position;
 const near=V(18,0,0).applyQuaternion(f.quaternion).add(v);
 const group=new T.Group(),assets=createRoadVehicleAssets();
 const batch=addParkedRoadCars(group,[[v.x,v.z,f.yaw,0],[near.x,near.z,f.yaw,1]],assets,()=>v.y-.17,railTrafficGuard(path,frame));
 assert.equal(batch.root.children.filter(m=>m.name.includes('body and glazing')).reduce((n,m)=>n+m.count,0),1);
 batch.dispose();assets.dispose();assert.equal(group.children.length,0);
});
