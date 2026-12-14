import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {createFrame} from '../src/geometry.js';
import {bridgeTrafficPlan,createBridgeTraffic} from '../src/bridge-traffic.js';

const path=JSON.parse(readFileSync(new URL('../data/network.json',import.meta.url))).paths.find(p=>p.id==='Red-3-0');
const frame=createFrame(path);

test('detailed road glazing retains four distinct panes in one opaque draw per model',()=>{
  for(const quality of ['high','medium']){
    const scene=new T.Scene(),road=createBridgeTraffic({scene,path,frame,quality}),fleet=scene.children[0];
    try {
      const models=new Map(bridgeTrafficPlan(path,quality).plans.map(car=>[car.model.id,car.model]));
      const glazing=fleet.children.filter(m=>m.name.endsWith(' glass'));
      assert.equal(glazing.length,models.size);
      for(const batch of glazing){
        const profile=models.get(batch.name.split(' ')[0]);
        const {position,cabinPane,cabinSize}=batch.geometry.attributes;
        assert.equal(cabinPane.count,position.count);
        assert.equal(cabinSize.count,position.count);
        assert.deepEqual([...new Set(cabinPane.array)],[0,1,2,3]);
        for(let i=0;i<cabinSize.count;i++){
          assert.ok(Math.abs(cabinSize.getX(i)-profile.width)<1e-6);
          assert.ok(Math.abs(cabinSize.getY(i)-(profile.hood+.063))<1e-6);
          assert.ok(Math.abs(cabinSize.getZ(i)-profile.height)<1e-6);
        }
        assert.equal(batch.material.transparent,false);
        assert.equal(batch.material.depthWrite,true);
        assert.ok(batch.material.metalness<.05);
      }
      assert.ok(fleet.children.length<69);
    }finally{road.dispose()}
    assert.equal(scene.children.length,0);
  }
});

test('low-detail proxy keeps updatable fleet contacts without cabin shader attributes',()=>{
  const scene=new T.Scene(),road=createBridgeTraffic({scene,path,frame,quality:'low'});
  try{
    const plan=bridgeTrafficPlan(path,'low');
    road.update({d:(plan.start+plan.end)*.5,time:40,night:1,wet:1});
    const fleet=scene.children[0];
    const glass=fleet.children.filter(m=>m.name.endsWith(' glass'));
    assert.ok(glass.length>1);
    assert.ok(glass.every(x=>x.geometry.attributes.cabinPane===undefined));
    assert.ok(fleet.children.find(m=>m.name==='road contact shadows')?.count>=fleet.userData.visibleCars);
    assert.ok(fleet.userData.visibleCars>15);
  }finally{road.dispose()}
});
