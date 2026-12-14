import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Scene,PerspectiveCamera,Vector3} from 'three';
import {createTrain} from '../src/train.js';
import {setWorkingEnd} from '../src/reverse-cab.js';
import {reflectionBanks} from '../src/marker-light.js';

function view(route,label=''){
 const stock=createTrain({route,label,variant:{cars:2,detail:'low'}});
 const scene=new Scene(),cam=new PerspectiveCamera(70,1.79,.05,175);
 cam.position.set(0,2,21);
 stock.cars.forEach((car,i)=>{scene.add(car.group);car.group.position.z=(i+1-stock.cars.length)*car.length});
 const field=reflectionBanks(),u=field.uniforms;
 function render(sources={main:stock}){
  scene.updateMatrixWorld(true);cam.updateMatrixWorld(true);
  field.update(scene,cam,sources);
  return [0,1].map(i=>({
   p:u['markerOrigin'+i].value.clone(),axis:u['markerAxis'+i].value.clone(),side:u['markerSide'+i].value.clone()
  })).filter(x=>x.p.w>0).sort((a,b)=>b.p.z-a.p.z);
 }
 return {stock,scene,cam,render};
}

test('the light pool follows the lit Red and Orange upper banks in eye space, not the anchor at the middle of the train',()=>{
 for(const route of ['Red','Orange']){
  const {stock,cam,render}=view(route);
  try{
   const [tail,nose]=render();
   assert(tail.p.w>nose.p.w&&tail.axis.z>.99&&nose.axis.z<-.99);
   assert(tail.axis.w>.89&&tail.axis.w<1.2);
   assert(Math.abs(tail.p.y-(route==='Red'?1.34:1.15))<.02);
   const car=stock.cars.at(-1);car.group.position.z-=3.47;
   const [moved]=render();
   assert(Math.abs(moved.p.z-tail.p.z+3.47)<.00001);
   cam.position.set(3.5,2.6,21);cam.lookAt(car.group.position);
   const [rotated]=render(),world=new Vector3().copy(rotated.p).applyMatrix4(cam.matrixWorld);
   assert(Math.abs(world.x)<.0001);
   assert(Math.abs(world.y-(moved.p.y+2))<.0001);
   assert(Math.abs(world.z-(moved.p.z+21))<.0001);
   assert(Math.abs(new Vector3().copy(rotated.side).dot(rotated.axis))<.00001);
  }finally{stock.dispose()}
 }
});

test('hidden, detached and unloaded trains do not leave a red field on the next wall',()=>{
 for(const route of ['Red','Orange','Blue','Mattapan','Green-B']){
  const {stock,scene,render}=view(route);
  try{
   const expected=route==='Red'||route==='Orange'?2:1;
   assert.equal(render().length,expected);
   assert.equal(render(null).length,0);
   assert.equal(render({other:new Map([['7',{train:stock}]])}).length,expected);
   for(const car of stock.cars)car.group.visible=false;
   assert.equal(render().length,0);
   for(const car of stock.cars){car.group.visible=true;scene.remove(car.group)}
   assert.equal(render().length,0);
  }finally{stock.dispose()}
 }
});

test('a Green Line end change moves the field to the other lit lens of the same set',()=>{
 const {stock,render}=view('Green-B');
 try{
  const [before]=render();
  setWorkingEnd(stock,{travelDirection:-1});
  const [turn]=render();
  assert(before.axis.z>.985&&turn.axis.z<-.985&&turn.p.z<before.p.z-30);
  setWorkingEnd(stock,null);
  assert.deepEqual(render()[0],before);
 }finally{stock.dispose()}
});

test('01700 class lamps and tails follow both real lens heights, independently of the headlights',()=>{
 const {stock,render}=view('Red','01717-01718');
 try{
  const [tail,nose]=render();
  assert(tail.axis.z>.99&&nose.axis.z<-.99&&tail.p.w>nose.p.w);
  for(const bank of [tail,nose]){
   assert(Math.abs(bank.p.y+2-3.396)<.018);
   assert(Math.abs(bank.p.y+2-Math.abs(bank.side.w)-1.663)<.018);
   assert(Math.abs(bank.axis.w-.837)<.011);
   assert(bank.axis.z*bank.side.w>0);
  }
  const m=stock.cars[0].materials;
  m.headlight.emissiveIntensity=0;
  assert.deepEqual(render(),[tail,nose]);
  m.utdcClass.emissiveIntensity=0;
  assert.deepEqual(render(),[tail]);
 }finally{stock.dispose()}
});
