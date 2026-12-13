import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createTrain,FLEET} from '../src/train.js';
import {crrcFaceLayout,crrcFront,crrcLampState} from '../src/train-lamps.js';

const byName=(root,mat)=>root.children[0].children.find(o=>o.material?.name===mat);
const bank='CRRC red triple LED module';
const head='leading head lamps';
const standby='CRRC sealed headlight lens, standby';
const amber='CRRC amber rooftop cab-active lamp';

test('CRRC reference layouts preserve fleet-specific horizontal/vertical ordering',()=>{
  const red=crrcFaceLayout(FLEET.red),orange=crrcFaceLayout(FLEET.orange);
  for(const line of [red,orange]){
    for(let i=0;i<3;i++){
      assert.equal(line.left[i][0],-line.right[i][0]);
      assert.equal(line.left[i][1],line.right[i][1]);
    }
    const [[hx,hy],[ux,uy],[lx,ly]]=line.right;
    assert.ok(uy>ly&&ux>hx&&lx>hx);
    assert.ok(line.amber.y>line.sign.y+line.sign.h*.5);
    assert.ok(line.serial.w>=.45);
  }
  assert.ok(Math.abs(red.right[0][0]/(FLEET.red.width*.5)-.5)<.02);
  assert.ok(Math.abs(red.right[2][1]-red.right[0][1])<.04);
  assert.ok(orange.right[2][1]-orange.right[0][1]>.38);
  assert.equal(crrcFront(FLEET.blue),undefined);
});

test('operating CRRC ends use forward white, red marker banks on both ends, and a leading amber only',()=>{
  assert.deepEqual(crrcLampState('lead'),{head:true,markers:true,amber:true});
  assert.deepEqual(crrcLampState('tail'),{head:false,markers:true,amber:false});
  assert.deepEqual(crrcLampState('off'),{head:false,markers:false,amber:false});
  for(const route of ['Red','Orange']){
    const t=createTrain({route,variant:{cars:3,detail:'low'}});
    try{
      const [first,middle,last]=t.cars.map(c=>c.group);
      for(const [group,lit] of [[first,true],[middle,false],[last,true]]){
        const red=byName(group,bank);
        assert.equal(!!red,lit);
        if(lit){
          assert.equal(red.geometry.getAttribute('position').count,16);
          assert.equal(red.material.transparent,false);
          assert.equal(red.material.depthTest,true);
          assert.equal(red.material.depthWrite,true);
        }
      }
      assert.ok(byName(first,head));
      assert.ok(byName(first,amber));
      assert.ok(byName(last,standby));
      assert.equal(byName(last,head),undefined);
      assert.equal(byName(last,amber),undefined);
    }finally{t.dispose()}
  }
});

test('lens brightness responds to night without changing the operator headlight setting',()=>{
  const t=createTrain({route:'Red',variant:{cars:1,detail:'low'}});
  try{
    const h=t.cars[0].materials.headlight;
    const state=h.userData.crrcNight;
    assert.equal(state.value,0);
    assert.ok(h.emissiveIntensity>3);
    h.emissiveIntensity=0; // same property the existing cab controller drives
    t.update({night:.75});
    assert.equal(state.value,.75);
    assert.equal(h.emissiveIntensity,0);
    t.update({night:2});assert.equal(state.value,1);
    t.update({night:-1});assert.equal(state.value,0);
    t.update({night:NaN});assert.equal(state.value,0);
  }finally{t.dispose()}
});

test('legacy trains neither get CRRC material overrides nor lose their leading headlights',()=>{
  const t=createTrain({route:'Blue',variant:{cars:1,detail:'low'}});
  try{
    const {group,materials}=t.cars[0];
    assert.ok(byName(group,head));
    assert.equal(materials.headlight.emissiveIntensity,2);
    assert.equal(materials.headlight.userData.crrcNight,undefined);
    assert.equal(byName(group,bank),undefined);
  }finally{t.dispose()}
});
