import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import network from '../data/network.json' with {type:'json'};
import terrain from '../data/city-terrain.json' with {type:'json'};
import alignment from '../data/transit-rail.json' with {type:'json'};
import {createMetricFrame,sectionAt} from '../src/geometry.js';
import {createStation,platformNavigation} from '../src/station.js';
import {Traveler,doorways,pathToDoor} from '../src/walking.js';
import {FLEET} from '../src/trainSpec.js';

const cars=[{profile:FLEET.pcc,length:FLEET.pcc.length}];
const train={cars,total:cars[0].length,passenger:{x:0,z:0}};
const deck=(nav,d)=>{
 const s=nav.sample(d);
 return {d,x:s.edge+(s.boardingRamp?s.width*.5:.847),y:s.floor};
};
function *stops(){
 for(const p of network.paths.filter(p=>p.route==='Mattapan')){
  const frame=createMetricFrame(p,terrain,alignment);
  for(const stop of frame.path.stops){
   const o={route:p.route,frame,stop,type:sectionAt(frame.path,stop.d).type,direction:p.direction,headsign:p.headsign};
   yield {...o,nav:platformNavigation(o)};
  }
 }
}

test('a PCC always keeps its ordinary doors on the low deck, even when a separate high landing exists',()=>{
 let checked=0;
 for(const {stop,nav} of stops()){
  const doors=d=>doorways({train,d,nav,side:1});
  const list=doors(stop.d);
  assert.equal(list.length,2,stop.name);
  for(const door of list)assert.equal(door.landing.y,.22,stop.name);
  if(nav.mini){
   // An overshot train cannot pretend to have a deployed bridge plate.
   const center=nav.mini.high;
   assert.deepEqual(doors(center),[],stop.name);
   const pos=deck(nav,nav.walkEnd-.494);
   for(const gate of list){
    const path=pathToDoor(nav,pos,gate.landing,1);
    assert(path?.length,stop.id+' reach both doors from the top of the ramp');
   }
  }
  checked++;
 }
 assert.equal(checked,16);
});

test('walk up, stop at the end guard, then walk all the way back on every sloping trolley annex',()=>{
 let ramps=0,positions=0;
 for(const {stop,nav} of stops()){
  if(!nav.mini)continue;
  ramps++;
  const person=new Traveler();
  Object.assign(person,{location:'platform',nav,side:1,active:true},deck(nav,nav.end-.53));
  for(const sign of [1,-1]){
   const start=person.d;
   for(let i=0;i<297;i++){
    const before=person.y,next=deck(nav,person.d+sign*.033);
    person.move(next.x-person.x,next.d-person.d,false);
    assert(Math.abs(before-person.y)<.003,stop.name+' smooth rise');
    assert(nav.canStand(person.d,person.x,{radius:.205}),stop.name+' within the rails');
    positions++;
   }
   assert((person.d-start)*sign>9,stop.id+' not stuck at the toe');
   assert.equal(person.y,sign===1?.78:.22,stop.name);
   if(sign===1){
    assert(person.d<=nav.walkEnd-.205);
    person.move(2,0,false);
    assert(person.x<nav.sample(person.d).back);
   }
  }
 }
 assert.deepEqual([ramps,positions],[12,7128]);
});

test('the walk surface meets the actual steel ramp and the head clears its railings',t=>{
 const old=globalThis.document,noop=()=>{};
 const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  createRadialGradient:()=>({addColorStop:noop}),createLinearGradient:()=>({addColorStop:noop}),
  measureText:()=>({width:135})},{get:(o,k)=>o[k]??noop});
 globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>ctx})};
 t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document});
 let rays=0,worst=0;
 for(const o of stops()){
  const {nav,stop,frame}=o;
  if(!nav.mini)continue;
  const station=createStation({...o,quality:'medium'}),{group}=station;
  group.updateMatrixWorld(true);
  try{
   for(let d=nav.end+.03;d<nav.walkEnd-.217;d+=.43){
    const f=frame(d),v=deck(nav,d),start=new T.Vector3(v.x,v.y+1.57,0).applyQuaternion(f.quaternion).add(f.position);
    const down=new T.Vector3(0,-1,0).applyQuaternion(f.quaternion);
    const hit=new T.Raycaster(start,down,.002,1.723).intersectObject(group,true)[0];
    assert(hit,stop.id+' steel deck missing '+(d-nav.end).toFixed(2));
    const gap=Math.abs(hit.distance-1.57);
    assert(gap<.023,[stop.id,d-nav.end,gap,hit.object.name].join(' '));
    worst=Math.max(worst,gap);rays++;
   }
  }finally{station.dispose()}
 }
 assert(rays>235);
 t.diagnostic(rays+' head-to-deck rays, worst error '+(worst*1e3).toFixed(2)+' mm');
});
