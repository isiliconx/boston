import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,PerspectiveCamera,Vector4} from 'three';
import {railShutter} from '../src/optics.js';

test('a moving window exposes only scenery beyond the occupied coach',()=>{
 const car={group:new Group(),profile:{width:3.16}};
 car.group.position.set(43,8,-27);car.group.rotation.y=1.245;
 const eye=new PerspectiveCamera(),travel=new Vector4(),side=new Vector4();
 eye.position.set(.96,1.65,-2.1).applyQuaternion(car.group.quaternion).add(car.group.position);
 eye.quaternion.copy(car.group.quaternion);eye.rotateY(-Math.PI/2);eye.updateMatrixWorld();
 railShutter(eye,{car,speed:15},1,0,travel,side);
 const close=(v,t)=>assert.ok(Math.abs(v-t)<1e-6,v+' vs '+t);
 close(side.z,-1);close(side.w,.96);close(side.x,0);
 close(travel.w,1.64);close(Math.abs(travel.x),15*.011*.5);close(travel.z,0);
 assert.ok(-.47*side.z+side.w<travel.w,'rail on the near side');
 assert.ok(-.98*side.z+side.w>travel.w,'station foreground outside');
 railShutter(eye,{car,speed:15},0,0,travel,side);
 close(Math.abs(travel.x),15*.003*.5);
 railShutter(eye,{car,speed:0},1,0,travel,side);
 close(travel.w,0);close(travel.x,0);
 railShutter(eye,null,1,1,travel,side);close(travel.w,0);
});
