import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {nearestSeat,seatStandingPoint} from '../src/passenger-seat.js';
import {createTrain} from '../src/train.js';
import {seatAnchors} from '../src/commuters.js';
import {FLEET,sideDoors,carSideX} from '../src/trainSpec.js';
import {cabinRange,walkingFloor} from '../src/walking.js';
import {trainStair} from '../src/train-stairs.js';

const simple=(p,cars=1)=>({cars:Array.from({length:cars},()=>({profile:p}))});
const options=(train,x,z,pan=0,index=0)=>({train,index,x,z,pan,people:[]});
const pans=[0,Math.PI/2,Math.PI,-Math.PI/2];
const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);
function discover(train,index=0){
  const p=train.cars[index].profile,range=cabinRange(p),found=new Map(),x=p.heritage?.1:0;
  for(let z=range.minZ+.19;z<range.maxZ-.18;z+=.23)for(const pan of pans){
    const s=nearestSeat(options(train,x,z,pan,index));
    if(s&&!found.has(s.id))found.set(s.id,{s,origin:{x,z,pan}});
  }
  return [...found.values()];
}

test('Every rendered fleet offers actual cushions and a clear first-person eye',()=>{
  const cases=[
    ['Red','red','1900'],['Red','red15','1500'],['Red','red16','1600'],['Red','red17','1700'],['Red','red18','1800'],
    ['Orange','orange','1400'],['Blue','blue','0700'],['Green-C','type7','3675'],
    ['Green-C','type8','3828'],['Green-D','type9','3914'],['Mattapan','pcc','3087'],
  ];
  let checked=0,narrowPcc=0;
  const ray=new T.Raycaster();
  const axes=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]].map(a=>new T.Vector3(...a));
  for(const [route,fleet,label] of cases){
    // Both high-detail lead and real rear cab geometry for each heavy fleet.
    const p=FLEET[fleet],train=createTrain({route,label,variant:{fleet,cars:p.articulated||p.heritage?1:2,detail:'high'}});
    try{
      for(const [index,car] of train.cars.entries()){
        assert.equal(car.profile.id,fleet);
        const hits=discover(train,index),meshes=[],cushions=[];
        assert.ok(hits.length>=6,`${fleet}:${index} lacks reachable cushions`);
        car.group.updateMatrixWorld(true);
        car.group.traverse(o=>{
          if(!o.isMesh)return;
          meshes.push(o);o.material.side=T.DoubleSide;
          if(o.material===car.materials.seat||o.material===car.materials.pccInsert)cushions.push(o);
        });
        for(const {s,origin} of hits){
          checked++;
          if(fleet==='pcc'&&s.id.endsWith('i'))narrowPcc++;
          const c=s.cushion;
          ray.set(new T.Vector3(c.x,c.floor+.66,c.z),new T.Vector3(0,-1,0));
          ray.near=0;ray.far=.39;
          assert.ok(ray.intersectObjects(cushions,false).some(m=>m.point.y-c.floor>.34),`${fleet}:${index} phantom cushion ${s.id}`);
          for(const axis of axes){
            ray.set(new T.Vector3(s.x,s.y,s.z),axis);ray.far=.125;
            assert.equal(ray.intersectObjects(meshes,false).length,0,`${fleet}:${index} eye obstruction ${s.id}`);
          }
          assert.ok(Math.hypot(s.x-origin.x,s.z-origin.z)<=1.55+1e-6&&s.length<1.72+1e-6);
          const {left,right}=cabinRange(p);
          assert.ok(s.stand.x>left&&s.stand.x<right);
          near(s.stand.y,walkingFloor(p,s.stand.z));
          assert.ok(Math.abs(s.x)+.23<carSideX(p,s.y)+1e-6);
          near(-Math.sin(s.yaw),s.facing.x);near(-Math.cos(s.yaw),s.facing.z);
          near(s.y,c.floor+1.20);
          const back=seatStandingPoint({train,index,seat:s,people:[]});
          assert.ok(back,'valid stand return');near(back.x,s.stand.x);near(back.z,s.stand.z);
        }
      }
    }finally{train.dispose()}
  }
  assert.ok(checked>240);
  assert.ok(narrowPcc>=3,'paired narrow PCC cushions are represented, not guessed by the commuter slot list');
});

test('Camera direction helps select reachable seats without requiring a particular aim',()=>{
  const train=simple(FLEET.red),range=cabinRange(FLEET.red);
  let pair=null;
  for(let z=range.minZ+.5;z<range.maxZ-.5;z+=.15){
    const viewLeft=nearestSeat(options(train,0,z,Math.PI/2)),viewRight=nearestSeat(options(train,0,z,-Math.PI/2));
    if(viewLeft?.side===-1&&viewRight?.side===1){pair=[viewLeft,viewRight];break}
  }
  assert.ok(pair);
  assert.notEqual(pair[0].id,pair[1].id);
  assert.ok(discover(train).length>0);
});

test('Reserved commuter anchors and newly arrived standing riders block seat or return path',()=>{
  const train=simple(FLEET.red),car=train.cars[0];
  const [{s,origin}]=discover(train);
  const o={train,index:0,...origin};
  const anchors=seatAnchors(car,true).seated;
  const target=anchors.filter(p=>p.s===s.side).sort((a,b)=>Math.abs(a.z-s.z)-Math.abs(b.z-s.z))[0];
  assert.ok(Math.abs(target.z-s.z)<.13);
  const occupied={car,index:0,seat:target,claimed:true,root:{visible:false}};
  assert.notEqual(nearestSeat({...o,people:{people:[occupied]}})?.id,s.id,'an off-camera reserved seat is still occupied');
  assert.equal(seatStandingPoint({train,index:0,seat:s,people:[occupied]}),null);
  assert.equal(nearestSeat({...o,people:[{...occupied,car:{},index:1}]}).id,s.id,'another car does not reserve this seat');
  const standing={index:0,seat:{...s.knee,stance:'standing'},root:{position:s.knee}};
  assert.equal(seatStandingPoint({train,index:0,seat:s,people:[standing]}),null);
  assert.notEqual(nearestSeat({...o,people:[standing]})?.id,s.id,'the standing crowd must not be passed through');
  const originBlocked={index:0,seat:{x:origin.x,z:origin.z,stance:'standing'}};
  assert.equal(nearestSeat({...o,people:[originBlocked]}),null);
});

test('Door wells, gangways, roof and cab positions never offer a shortcut to a seat',()=>{
  for(const id of ['type7','type8','type9','pcc','red','orange','blue']){
    const p=FLEET[id],train=simple(p,p.cars>1?2:1),span=cabinRange(p);
    assert.equal(nearestSeat(options(train,0,span.minZ-1)),null);
    assert.equal(nearestSeat(options(train,0,span.maxZ+1,0,train.cars.length-1)),null);
    assert.equal(nearestSeat(options(train,p.width,0)),null);
    if(p.articulated)assert.equal(nearestSeat(options(train,0,0)),null);
    for(const side of [-1,1])for(const z of sideDoors(p,side)){
      const stair=trainStair(p,z,side);
      if(stair)assert.equal(nearestSeat(options(train,side*(stair.inner+.14),z)),null,`${id} step opening is not a usable seat access point`);
    }
  }
  assert.equal(nearestSeat({x:0,z:0}),null);
  assert.equal(nearestSeat(options(simple(FLEET.orange),0,NaN)),null);
});
