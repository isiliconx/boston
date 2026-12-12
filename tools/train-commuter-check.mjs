import assert from 'node:assert/strict';
import * as T from 'three';
import {createTrain, FLEET} from '../src/train.js';
import {createCommuters} from '../src/commuters.js';
import {sideDoors,insideFloor} from '../src/trainSpec.js';

const cases=[
 ['Red','1906'],['Red','01825'],['Red','01746'],['Red','01607'],['Red','01519'],
 ['Orange','1475'],['Blue','0731'],['Green-B','3677'],['Green-C','3855'],['Green-D','3906'],['Mattapan','3260']
];
assert.equal(cases.length,Object.keys(FLEET).length);
for(const [route,label] of cases) {
 const train=createTrain({route,label,variant:{cars:2}});
 const run={vehicle:{id:route},path:{id:route},speed:15};
 const group=createCommuters({train,run,quality:'high'});
 assert.ok(group.people.length>=2,'at least two riders on the lead car');
 const bb=new T.Box3(), all=new Set();
 let tris=0;
 for(const p of group.people){
   const car=train.cars[p.index],f=car.profile;
   assert.ok(p.root.parent===car.group||car.sections.includes(p.root.parent));
   assert.ok(Math.abs(p.seat.x)>.53);
   assert.ok(p.root.position.y>=insideFloor(f,p.root.position.z));
   assert.ok(!sideDoors(f,p.seat.s).some(z=>Math.abs(z-p.seat.z)<f.doorW*.5-.005),'rider anchor avoids door opening');
   bb.setFromObject(p.root);
   assert.ok(bb.max.y<f.shoulder-.20,'rider below ceiling');
   assert.ok(bb.max.x<f.width*.5-.015 && bb.min.x>-f.width*.5+.015,'rider does not pass through side shell');
   assert.ok(Math.abs(bb.min.z)<f.length*.5 && Math.abs(bb.max.z)<f.length*.5,'rider stays within car');
   p.root.traverse(o=>{if(o.isMesh){tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;all.add(o.geometry);}});
 }
 const p=group.people[0], original=p.upper.rotation.z;
 group.update({view:'cab',time:1.89,night:.75,door:1});
 assert.ok(group.people.filter(p=>p.index>0).every(p=>p.root.visible===false));
 assert.notEqual(p.upper.rotation.z,original);
 group.update({view:'exterior',time:2.19,night:0,door:0});
 assert.ok(group.people.every(p=>p.root.visible));
 const refs=group.people.slice();
 group.dispose();
 assert.ok(refs.every(p=>p.root.parent===null));
 train.dispose();
 console.log(train.fleet, refs.length, 'riders', all.size,'meshes',tris,'triangles');
}
console.log('PASS: all 11 profiles, shell bounds, door clearances, animation, view LOD and disposal');
