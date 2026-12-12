import assert from 'node:assert/strict';
import * as T from 'three';
import { readFile } from 'node:fs/promises';
import { createFrame } from '../../src/geometry.js';
import { bridgeTrafficPlan,bridgeTrafficSample,createBridgeTraffic } from '../../src/bridge-traffic.js';

const network=JSON.parse(await readFile(new URL('../../data/network.json',import.meta.url)));
const records=[];
for(const path of network.paths){
 const plan=bridgeTrafficPlan(path);
 if(path.route!=='Red'){assert.equal(plan,null,path.id);continue}
 assert.ok(plan,path.id);
 const frame=createFrame(path), lanes=[[],[],[]];
 let minGap=Infinity,minActive=Infinity,maxActive=0;
 const fwd=new T.Vector3(0,0,-1);
 for(let tick=0;tick<=600;tick++){
  const t=tick*.1;
  let active=0;
  lanes.forEach(a=>a.length=0);
  for(const car of plan.plans){
   const p=bridgeTrafficSample(plan,car,frame,t,.75);
   const next=bridgeTrafficSample(plan,car,frame,t+.01,.75);
   if(!p.live)continue;
   active++;
   const f=frame(p.d), local=p.position.clone().sub(f.position).applyQuaternion(f.quaternion.clone().invert());
   assert.ok(Math.abs(local.y+.443)<1e-8,path.id+' contact plane');
   assert.ok(p.laneOffset-car.model.width*.5>4.21);
   assert.ok(p.laneOffset+car.model.width*.5<11.48);
   assert.ok(p.d-car.model.length*.5>=plan.start&&p.d+car.model.length*.5<=plan.end);
   assert.ok(fwd.clone().applyQuaternion(p.orientation).dot(fwd.clone().applyQuaternion(f.quaternion))*car.dir>.999999);
   if(next.live)assert.ok((next.d-p.d)*car.dir>0);
   const toBoston=car.lane<2;
   assert.equal(car.dir, (path.direction===0?1:-1)*(toBoston?1:-1));
   lanes[car.lane].push([p.d,car.model.length*.5]);
  }
  minActive=Math.min(minActive,active);maxActive=Math.max(maxActive,active);
  for(const lane of lanes){
   lane.sort((a,b)=>a[0]-b[0]);
   for(let i=1;i<lane.length;i++){
    const gap=lane[i][0]-lane[i-1][0]-lane[i][1]-lane[i-1][1];
    minGap=Math.min(minGap,gap);
    assert.ok(gap>16,path.id+' following gap '+gap);
   }
  }
 }
 assert.ok(minActive>15,path.id);
 const scene=new T.Scene();
 const road=createBridgeTraffic({scene,path,frame,quality:'high'});
 const group=scene.children[0], calls=group.children.length;
 const triangles=group.children.reduce((n,x)=>n+x.geometry.index.count/3*x.count,0);
 assert.ok(calls<69);
 road.update({d:plan.start+100,night:.9,wet:1,time:60});
 assert.ok(group.userData.visibleCars>=minActive);
 assert.ok(group.children.find(o=>o.name==='near-field headlamp pools').visible);
 road.update({d:plan.end+1500});
 assert.equal(group.visible,false);
 road.dispose();road.dispose();assert.equal(scene.children.length,0);
 records.push({id:path.id,lanes:3,minActive,maxActive,minGap:+minGap.toFixed(3),triangles,calls});
}
console.log(JSON.stringify({ticksPerPath:601	,records},null,2));
