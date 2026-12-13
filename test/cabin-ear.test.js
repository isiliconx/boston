import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,PerspectiveCamera} from 'three';
import {FLEET} from '../src/trainSpec.js';
import {doorwayField,speakerField} from '../src/cabin-ear.js';

const fixture=(profile=FLEET.red)=>{
 const camera=new PerspectiveCamera(),group=new Group(),sections=[];
 camera.position.set(0,profile.floor+1.34,profile.doors[0]);
 if(profile.articulated)for(const z of [-1,1]){
  const s=new Group();group.add(s);s.rotation.y=z*.08;sections.push(s);
 }
 return {camera,car:{profile,group,sections}};
};
const approx=(a,b,epsilon=1e-6)=>assert.ok(Math.abs(a-b)<epsilon,`${a} differs from ${b}`);

test('platform bleed follows the ear, not a fixed side of the screen',()=>{
 const {camera,car}=fixture();
 const left=doorwayField(car,-1,camera),right=doorwayField(car,1,camera);
 assert.ok(right.doorPan>.95);
 approx(left.doorPan,-right.doorPan);approx(left.doorDistance,right.doorDistance);
 approx(doorwayField(car,0,camera).doorPan,0);
 camera.rotation.y=Math.PI;
 approx(doorwayField(car,1,camera).doorPan,left.doorPan);
 camera.rotation.y=Math.PI/2;
 assert.ok(Math.abs(doorwayField(car,1,camera).doorPan)<.05);
 camera.rotation.y=0;
 const carrier=new Group();carrier.position.set(-736,37,727);carrier.rotation.y=1.427;carrier.add(car.group);
 camera.position.applyQuaternion(carrier.quaternion).add(carrier.position);camera.quaternion.copy(carrier.quaternion);
 approx(doorwayField(car,1,camera).doorPan,right.doorPan);
 approx(doorwayField(car,1,camera).doorDistance,right.doorDistance);
});

test('walking past the midpoint between openings blends their bearings',()=>{
 const {camera,car}=fixture();camera.rotation.y=Math.PI/2;
 let prev=null;
 for(let i=-225;i<=225;i++){
  camera.position.z=i*.01;const {doorPan}=doorwayField(car,-1,camera);
  if(!i)approx(doorPan,0);
  if(prev!=null)assert.ok(Math.abs(doorPan-prev)<.016);
  prev=doorPan;
 }
});

test('articulated doorway bearings follow the rotated half and mirror asymmetric door layouts',()=>{
 const {camera,car}=fixture(FLEET.type8);
 assert.equal(car.sections.length,2);
 const s=car.sections[0],z=car.profile.doors[0];
 camera.position.set(.45,car.profile.floor+.44+1.34,z).applyQuaternion(s.quaternion);
 camera.quaternion.copy(s.quaternion);
 const here=doorwayField(car,1,camera);
 const blank=doorwayField(car,-1,camera);
 assert.ok(here.doorDistance<1&&here.doorPan>.9);
 assert.ok(blank.doorDistance>5);
 camera.position.set(-.45,car.profile.floor+.44+1.34,-z).applyQuaternion(car.sections[1].quaternion);
 camera.quaternion.copy(car.sections[1].quaternion);
 const second=doorwayField(car,-1,camera);
 approx(here.doorDistance,second.doorDistance);
 assert.ok(second.doorPan<-.9);
});

test('no invented openings on the blank side of a Mattapan PCC',()=>{
 const {camera,car}=fixture(FLEET.pcc);
 assert.deepEqual(doorwayField(car,-1,camera),{});
 assert.ok(doorwayField(car,1,camera).doorPan>.9);
 assert.deepEqual(doorwayField(car,undefined,camera,{wet:1}),{wet:1});
});

test('ceiling PA field stays finite over all fleets, mirrors with heading and follows the consist',()=>{
 for(const profile of Object.values(FLEET)){
  const {camera,car}=fixture(profile);
  const carrier=new Group();carrier.add(car.group);
  const front=new Group();front.add(camera); // parent focus remains simulated in world coords
  camera.position.set(.72,profile.floor+1.38,profile.length*.174);
  const a=speakerField(car,camera);
  assert.ok(a.paDistance>.35&&a.paDistance<2,profile.id+': '+a.paDistance);
  assert.ok(a.paPan<-.05,profile.id+': '+a.paPan);
  camera.rotation.y=Math.PI;
  const b=speakerField(car,camera);
  approx(b.paPan,-a.paPan);approx(b.paDistance,a.paDistance);
  camera.rotation.y=0;
  carrier.rotation.y=.326;
  carrier.position.set(15,26,43);
  camera.position.applyQuaternion(carrier.quaternion).add(carrier.position);
  camera.quaternion.copy(carrier.quaternion);
  const c=speakerField(car,camera);
  approx(c.paDistance,a.paDistance);approx(c.paPan,a.paPan);
 }
});
