import * as T from 'three';
import {createTrain} from '../src/train.js';
import {trainStair,trainAisleStair} from '../src/train-stairs.js';
import {sideDoors} from '../src/trainSpec.js';
import {bodyHalf,cabOffset} from '../src/trainBody.js';
import assert from 'node:assert/strict';
import test from 'node:test';
test('modeled stair wells follow shared walking surfaces on every step and landing',()=>{
const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),.0001,2);
let bad=[],checks=0;
const usable=h=>{
 for(let o=h.object;o;o=o.parent)if(!o.visible)return false;
 return h.object.material.name!=='glass'&&h.object.material.name!=='silkscreen';
};
const hit=(group,x,y,z)=>{
 ray.ray.origin.set(x,y,z);
 return ray.intersectObject(group,true).find(usable);
};
let frontEntryChecks=0;
for(const [route,fleet] of [['Green-B','type7'],['Green-C','type8'],['Green-D','type9'],['Mattapan','pcc']]){
 const t=createTrain({route,variant:{fleet,cars:1,detail:'high'}}), car=t.cars[0], p=car.profile;
 for(const side of [-1,1]){
  t.update({door:1,side});car.group.updateMatrixWorld(true);
  for(const z of sideDoors(p,side)){
   const stair=trainStair(p,z,side); if(!stair)continue;
   for(const [i,s] of stair.treads.entries()) for(const za of [-.43,-.28,0,.28,.43]) for(const a of [.166,.50,.837]){
    const x=side*T.MathUtils.lerp(s.minX,s.maxX,a), z0=z+za*s.width;
    const h=hit(car.group,x,stair.floor+.025,z0);
    checks++;
    if(!h||Math.abs(h.point.y-s.y)>.012){bad.push({fleet,side,z,i,x,z0,hit:h?.point.y,mat:h?.object.name,expected:s.y});}
   }
   const h=hit(car.group,side*(stair.inner-.025),stair.floor+.024,z);
   checks++;
   if(!h||Math.abs(h.point.y-stair.floor)>.018)bad.push({fleet,side,z,hit:h?.point.y,mat:h?.object.name,expected:stair.floor,landing:true});
   if(p.articulated){
    const bulkheadZ=Math.sign(z)*(bodyHalf(p)-cabOffset(p)-.005);
    if(Math.abs(bulkheadZ-z)<stair.width*.4){
      const passage=new T.Raycaster(new T.Vector3(side*(stair.outer+.05),stair.floor+.26,bulkheadZ),
        new T.Vector3(-side,0,0),0,stair.outer-stair.inner+.28);
      const obstructed=passage.intersectObject(car.group,true).find(usable);
      if(obstructed)bad.push({fleet,side,z,layer:obstructed.object.name,oldCabBulkhead:true});
      frontEntryChecks++;
    }
   }
  }
 }
 for(const end of [-1,1]){
   const aisle=trainAisleStair(p,end);if(!aisle)continue;
   for(const [zz,y] of [[aisle.lowerEnd-.15,aisle.lower],...aisle.treads.map(s=>[(s.minZ+s.maxZ)*.5,s.y]),[aisle.upperStart+.11,aisle.upper]]){
     const h=hit(car.group,0,aisle.upper+.025,end*zz);
     checks++;
     if(!h||Math.abs(h.point.y-y)>.018)bad.push({fleet,end,zz,hit:h?.point.y,mat:h?.object.name,expected:y,aisle:true});
   }
 }
 t.dispose();
}
assert.equal(checks,410);
assert.equal(frontEntryChecks,4);
assert.deepEqual(bad,[]);
});
