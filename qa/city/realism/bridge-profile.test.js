import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {createMetricFrame} from '../../../src/geometry.js';
import {longfellowPiers,BRIDGE_MEDIAN_EDGE,BRIDGE_BIKE_EDGE,BRIDGE_DECK_Y,inboundLaneSplit} from '../../../src/bridge-profile.js';
import {bridgeTrafficPlan,bridgeTrafficSample,createBridgeTraffic} from '../../../src/bridge-traffic.js';
const json=n=>JSON.parse(readFileSync(new URL('../../../data/'+n+'.json',import.meta.url)));
const [network,rail,terrain]=['network','transit-rail','city-terrain'].map(json);
const red=network.paths.filter(p=>p.route==='Red');

test('orthophoto measured tower and pier axes are invariant across the real four Red patterns',()=>{
 for(const path of red){
  const frame=createMetricFrame(path,terrain,rail),s=frame.path.sections.find(a=>a.type==='bridge'&&a.end-a.start>325);
  const piers=longfellowPiers(s,frame);
  assert.equal(piers.length,11,path.id);
  assert.equal(piers.filter(a=>a.kind==='tower').length,2);
  for(const p of piers)assert.ok(Math.abs(frame.point(p.d,-frame.spacing(p.d)*.5).x-p.east)<.001,path.id+' projected pier');
  const paired=piers.filter(a=>a.kind==='tower');
  assert.ok(Math.abs(paired[0].d-paired[1].d)>71&&Math.abs(paired[0].d-paired[1].d)<75);
 }
});
test('road scenery shares rail datum, keeps cars outside the bike buffer, and caps near geometry',()=>{
 for(const path of red){
  const frame=createMetricFrame(path,terrain,rail), metric=frame.path;
  const plan=bridgeTrafficPlan(metric),scene=new T.Scene();
  const b=createBridgeTraffic({scene,path:metric,frame,quality:'high'}),root=scene.children[0];
  const count=n=>root.children.filter(o=>o.name.endsWith(n)).reduce((a,o)=>a+o.count,0);
  for(let i=0;i<44;i++){
   const d=plan.start+i*(plan.end-plan.start)/44,t=13.37*i;
   b.update({d,time:t,night:1,wet:1});
   assert.ok(root.userData.visibleCars>30);
   assert.ok(root.userData.nearCars<root.userData.visibleCars*.5);
   assert.equal(count(' body'),root.userData.nearCars);
   assert.equal(count(' distant proxy'),root.userData.visibleCars-root.userData.nearCars);
   assert.ok(root.children.find(o=>o.name==='wet tail lamp reflections').visible);
   const inbound=[];
   for(const c of plan.plans){
    const pose=bridgeTrafficSample(plan,c,frame,t,1),h=c.model.width*.5;
    if(!pose.live)continue;
    assert.ok(pose.laneOffset-h>BRIDGE_MEDIAN_EDGE&&pose.laneOffset+h<BRIDGE_BIKE_EDGE);
    const p=frame(pose.d),y=pose.position.clone().sub(p.position).applyQuaternion(p.quaternion.clone().invert()).y;
    const offset=frame.point(pose.d,-p.spacing*.5).x;
    const buffer=c.lane===2?7.8:7.8+(BRIDGE_BIKE_EDGE-.12-7.8)*inboundLaneSplit(offset);
    assert.ok(pose.laneOffset+h<buffer);
    if(c.lane<2)inbound.push([pose.d,c.model.length*.5]);
    assert.ok(Math.abs(y-BRIDGE_DECK_Y)<1e-9);
   }
   inbound.sort((a,b)=>a[0]-b[0]);
   for(let j=1;j<inbound.length;j++)assert.ok(inbound[j][0]-inbound[j-1][0]-inbound[j][1]-inbound[j-1][1]>15);
  }
  b.dispose();assert.equal(scene.children.length,0);
 }
});
