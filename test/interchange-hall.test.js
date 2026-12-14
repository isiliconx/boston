import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {makeHallProfile,describeHallSide} from '../src/interchange-hall-profile.js';
import {createInterchangeHall} from '../src/interchange-hall.js';

const stop={name:'Park Street',parentId:'place-pktrm'};
const side=(route,direction,headsign,extra={})=>({path:{route,direction,headsign},stop,...extra});
const red=side('Red',0,'Braintree',{levelIndex:-2});
const north=side('Red',1,'Alewife',{levelIndex:-2});
const west=side('Green-E',0,'Heath Street',{levelIndex:-1,fromLevelIndex:-2,pathways:[{stairCount:21}]});
const east=side('Green-B',1,'Government Center',{levelIndex:-1,fromLevelIndex:-2,pathways:[{stairCount:21}]});

test('Park Street Red to Green climbs two flights, with 21 documented risers',()=>{
  const profile=makeHallProfile(red,west);
  assert.equal(profile.park,true);
  assert.equal(profile.n1+profile.n2,21);
  assert.ok(Math.abs(profile.yB-profile.yA-3.654)<1e-6);
  assert.ok(profile.k0<profile.k1&&profile.k1<profile.k2&&profile.k2<profile.k3);
  assert.equal(profile.floor(profile.k1),profile.floor((profile.k1+profile.k2)*.5));
  assert.ok(profile.length>23 && profile.length<30);
  assert.ok(profile.axes(profile.limit).x>0);
  assert.ok(makeHallProfile(red,east).axes(profile.limit).x<0);
});

test('Park Street reverse Green service uses an underpass; Red center-platform crossing stays level',()=>{
  const from={...west,levelIndex:-1};
  const to={...east,fromLevelIndex:-1,access:'passage',pathways:[
    {id:'pktrm-507',mode:2,stairCount:-19,levelIndex:-2},
    {id:'pktrm-504',mode:2,stairCount:20,levelIndex:-1}
  ]};
  const dip=makeHallProfile(from,to);
  assert.equal(dip.dip,true);
  assert.ok(Math.abs(dip.yA-dip.yB)<1e-9);
  assert.equal(dip.flights.map(f=>f.count).reduce((x,y)=>x+y,0),39);
  assert.ok(dip.floor((dip.k1+dip.k2)*.5)<-1.6);
  const cross=makeHallProfile(red,{...north,fromLevelIndex:-2,access:'island'});
  assert.equal(cross.change,false);
  assert.equal(cross.floor(cross.limit*.63),cross.yA);
});

test('Green to Red descends, and provided non-Park GTFS levels take precedence over generic defaults',()=>{
  const descend=makeHallProfile(west,{...north,fromLevelIndex:-1});
  assert.ok(descend.yA>descend.yB);
  const state={name:'State',parentId:'place-state'};
  const other=makeHallProfile({path:{route:'Orange'},stop:state}, {
    path:{route:'Blue',headsign:'Wonderland'},stop:state,fromLevelIndex:-2,levelIndex:-1
  });
  assert.equal(other.park,false);
  assert.ok(other.yB>other.yA);
  assert.equal(other.b.headsign,'Wonderland');
});

test('Park Street sign directions distinguish the Green sides and Red destinations',()=>{
  assert.deepEqual([describeHallSide(west,true).lineName,describeHallSide(west,true).branch,describeHallSide(west,true).direction],['Green Line','E','Copley & West']);
  assert.equal(describeHallSide(east,true).direction,'Government Center & North');
  assert.equal(describeHallSide(red,true).direction,'Ashmont / Braintree');
  assert.equal(describeHallSide(north,true).direction,'Alewife');
});

test('medium or low scene owns a bounded, continuous player pose and disposable geometry',()=>{
  const hall=createInterchangeHall({from:red,option:west,quality:'low'});
  const profile=makeHallProfile(red,west);
  assert.equal(hall.scene.isScene,true);
  assert.equal(hall.length,profile.length);
  assert.ok(hall.scene.children.some(o=>o.name==='For Green Line / Copley & West'));
  assert.ok(hall.scene.children.some(o=>o.name==='Westbound Green Line branch directory'));
  assert.ok(hall.pose(-1).position.distanceTo(hall.pose(0).position)<1e-6);
  assert.ok(hall.pose(2).position.distanceTo(hall.pose(1).position)<1e-6);
  assert.ok(Math.abs(hall.pose(.5,5).position.distanceTo(hall.pose(.5,-5).position)-1.3)<1e-6);
  assert.equal(hall.pose(0).position.y,1.61);
  for(let i=1;i<=160;i++){
    const t=i/160,p=hall.pose(t),prev=hall.pose(t-1/160);
    assert.ok(Math.abs(p.position.y-prev.position.y)<.10, 'no visual step snapping');
    assert.ok(p.position.distanceTo(prev.position)<.18,'near constant speed');
    const f=new Vector3(0,0,-1).applyQuaternion(p.quaternion);
    assert.ok(f.z<-.92&&Math.abs(f.y)<.25,'look ahead along the corridor');
    assert.ok(p.position.distanceTo(hall.pose(t,.65).position)<=.650001,'no lateral clipping');
  }
  const geometry=hall.scene.children.find(o=>o.isMesh).geometry;
  const environment=hall.scene.environment;
  let geometries=0,textures=0;
  geometry.addEventListener('dispose',()=>geometries++);
  environment.addEventListener('dispose',()=>textures++);
  hall.dispose();hall.dispose();
  assert.equal(hall.scene.children.length,0);
  assert.equal(hall.scene.environment,null);
  assert.deepEqual([geometries,textures],[1,1]);
});


test('surface transfer remains open overhead with a sheltered platform approach',()=>{
  const station={name:'Fenway',parentId:'place-fenwy'};
  const from={path:{route:'Green-D',headsign:'Riverside',direction:0},stop:station};
  const option={path:{route:'Green-D',headsign:'Union Square',direction:1},stop:station,access:'surface'};
  const scene=createInterchangeHall({from,option,quality:'low'});
  assert.equal(scene.scene.name,'Fenway surface transfer walkway');
  assert.ok(scene.length>=19&&scene.length<22);
  scene.scene.updateMatrixWorld(true);
  const ray=(t)=>new Raycaster(scene.pose(t).position,new Vector3(0,1,0),0,10)
    .intersectObjects(scene.scene.children,true);
  assert.equal(ray(.31).length,0);
  assert.ok(ray(.93).some(o=>o.distance>1&&o.distance<2.2));
  for(let i=0;i<=20;i++){
    const pose=scene.pose(i/20,.65);
    assert.equal(pose.position.y,1.61);
    assert.ok(pose.position.x>-1&&pose.position.x<2.27);
  }
  scene.dispose();
});
