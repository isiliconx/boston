import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {ROAD_CAR_MODELS,roadCarGeometry,roadAlloyGeometry} from '../src/bridge-traffic.js';
import {createRoadVehicleAssets} from '../src/road-vehicle-visuals.js';
const material=new T.MeshBasicMaterial({side:T.DoubleSide});
const probe=new T.Raycaster();
const targets={x:new T.Vector3(),dir:new T.Vector3()};
function shot(body,model,side,z,y){
 probe.set(targets.x.set(side*(model.width*.5+.099),y,z),targets.dir.set(-side,0,0));
 probe.far=.315;
 return probe.intersectObject(body,false);
}
test('painted fenders do not close the wheel wells at the actual axle centres',()=>{
 for(const model of ROAD_CAR_MODELS){
  const parts=roadCarGeometry(model,true);
  const sheet=new T.Mesh(parts.body,material);
  for(const side of [-1,1])for(const end of [-1,1]){
   const d=end*model.length*.286+(end>0?.118:-.036);
   for(const shift of [-.106,0,.106]){
    const y=model.wheel+.136;
    assert.equal(shot(sheet,model,side,d+shift,y).length,0,model.id+' body crosses the tyre aperture');
   }
   assert.ok(shot(sheet,model,side,d,model.wheel*2+.100).length,model.id+' shoulder is still present over the wheel');
  }
  for(const geo of Object.values(parts))geo.dispose();
 }
});
test('near materials distinguish door windows, privacy panels, windscreens and trim without extra city batches',()=>{
 const set=createRoadVehicleAssets();
 for(const model of ROAD_CAR_MODELS){
  const near=set.geometry(model,true),far=set.geometry(model,false);
  const g=near.getAttribute('vehOptics');
  const panes=new Set();for(let i=0;i<g.count;i++)panes.add(g.getX(i));
  assert.deepEqual(panes,new Set([0,1,2,3,4]));
  assert.ok(near.index.count/3<5350,'near-car mesh budget');
  assert.ok(far.index.count/3<170,'far bodies unaffected by near geometry');
 }
 const wheel=roadAlloyGeometry(),a=wheel.getAttribute('color');
 assert.ok(a.array.some(v=>v<.12),'shadowed brake rotor is retained between spokes');
 for(const c of [wheel])c.dispose();
 set.dispose();
});

test('Longfellow keeps one visible glass/trim batch per close model',async()=>{
 const {createBridgeTraffic}=await import('../src/bridge-traffic.js');
 const {createMetricFrame}=await import('../src/geometry.js');
 const {readFileSync}=await import('node:fs');
 const get=id=>JSON.parse(readFileSync(new URL('../data/'+id+'.json',import.meta.url)));
 const real=get('network').paths.find(p=>p.id==='Red-1-0');
 const frame=createMetricFrame(real,get('city-terrain'),get('transit-rail'));
 const scene=new T.Scene(),rig=createBridgeTraffic({scene,frame,path:frame.path,quality:'high'});
 const bridge=frame.path.sections.find(s=>s.type==='bridge'&&s.end-s.start>325);
 rig.update({d:(bridge.start+bridge.end)*.5,night:.73,wet:.4,time:11.2});
 const group=scene.getObjectByName('Longfellow Bridge road traffic');
 assert.ok(group.userData.visibleCars>23);
 assert.ok(group.userData.nearCars>5);
 for(const model of ROAD_CAR_MODELS){
  const parts=group.children.filter(m=>m.name.startsWith(model.id+' '));
  assert.ok(parts.filter(x=>x.name===model.id+' glass').length<=1);
  assert.ok(parts.filter(x=>x.name===model.id+' dark').length<=1);
  assert.ok(parts.every(m=>m.geometry.index.count>0));
 }
 rig.dispose();
 assert.equal(scene.children.length,0);
});
