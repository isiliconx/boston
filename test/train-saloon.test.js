import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {FLEET,createTrain} from '../src/train.js';
import {seatAnchors} from '../src/commuters.js';
import {printedWindowCards} from '../src/train-saloon-details.js';
import {seatBank,seatPadding,mobilityBay} from '../src/train-seat-plan.js';
import {nearestSeat} from '../src/passenger-seat.js';
import {insideFloor,sideDoors} from '../src/trainSpec.js';
import {cabinRange} from '../src/walking.js';

test('Blue and Bombardier longitudinal banks are aligned with the player and NPC seats',()=>{
 for(const [route,id] of [['Blue','blue'],['Red','red18']]){
  const p=FLEET[id];
  const train=createTrain({route,variant:{fleet:id,cars:2}});
  try{
   assert(seatBank(p,4.4,3.24));
   for(const car of train.cars){
    const i=train.cars.indexOf(car),doors=p.doors,range=cabinRange(p);
    const rs=seatAnchors(car,i===0).seated;
    assert(rs.length>=14);
    assert(rs.every(r=>Math.abs(r.angle)===Math.PI*.5));
    for(const side of [-1,1]){
     const central=rs.filter(r=>r.s===side&&r.z>doors[0]&&r.z<doors[1]);
     assert(central.length>=4,id+':'+i+':'+side);
     assert(central.every(r=>sideDoors(p,r.s).every(z=>Math.abs(r.z-z)>=p.doorW*.5+seatPadding(p))));
     const chair=central.reduce((a,b)=>Math.abs(a.z)<Math.abs(b.z)?a:b);
     assert(chair.z>range.minZ && chair.z<range.maxZ);
     const available=rs.filter(r=>r.s===side).flatMap(({z})=>[z-.13,z,z+.13]).map(z=>
       nearestSeat({train,index:i,x:side*.14,z,pan:-side*Math.PI*.5,people:[]})
     ).find(seat=>seat?.side===side);
     assert(available,id+':'+i+':'+side);
     assert.equal(available.side,side);
     assert(rs.some(r=>r.s===side&&Math.abs(r.z-available.cushion.z)<.01));
     assert.equal(available.cushion.floor,insideFloor(p,available.cushion.z));
    }
   }
  }finally{train.dispose()}
 }
 assert.equal(seatBank(FLEET.pcc,5,2),false);
 assert.equal(seatBank(FLEET.type7,3.1,4.1),false);
 assert.equal(mobilityBay(FLEET.blue,4.8,0,-1),false);
});

test('light-rail tap readers are fixed to the car outside step and door sweep',()=>{
 for(const id of ['type7','type8','type9']){
  const train=createTrain({route:'Green-C',variant:{fleet:id,cars:1}});
  try{
   const car=train.cars[0],p=car.profile,readers=[];
   car.group.updateMatrixWorld(true);
   car.group.traverse(o=>{
    if(!o.isMesh||o.material!==car.materials.readerLED)return;
    assert.match(o.parent.name,/body-segment/);
    const points=o.geometry.attributes.position;
    for(let k=0;k<points.count;k++){
     const x=points.getX(k),z=points.getZ(k),y=points.getY(k);
     assert(Math.abs(x)>.94&&Math.abs(x)<p.width*.5-.03);
     assert(y>=insideFloor(p,z)+.82);
     assert(sideDoors(p,Math.sign(x)).every(d=>Math.abs(d-z)>p.doorW*.5+.02));
    }
    const box=new T.Box3().setFromObject(o);
    assert(box.min.y>.9 && box.max.y<p.shoulder-.5);
    readers.push(o);
   });
   assert(readers.length===2);
  }finally{train.dispose()}
 }
});

test('platform scale does not add train-interior fixtures to low-detail stock',()=>{
 for(const [route,id] of [['Blue','blue'],['Green-D','type9'],['Red','red']]){
  const small=createTrain({route,variant:{fleet:id,cars:1,detail:'low'}});
  try{
   const ignored=['service panel powdercoat','contactless reader and request signal','dark interior kick panels','glazed saloon information panel','brushed steel perforated heater'];
   small.cars[0].group.traverse(o=>{if(o.isMesh) assert(!ignored.includes(o.material.name))});
  }finally{small.dispose()}
 }
});


test('printed notices mount on solid pillars, not across saloon glass',()=>{
 const cards=[],frames=[];
 const m={interpanel:1},b={quad(_m,...verts){cards.push(verts.slice(0,4));},round(...args){frames.push(args);}};
 const at={rects:{bayArts:[0,0,1,1],bayCourtesy:[0,0,1,1]}};
 const lights=[[1.734,2.809],[3.239,4.931]];
 for(const id of ['red','orange','blue','red18','type7','type8','type9']){
   cards.length=frames.length=0;
   printedWindowCards(b,m,FLEET[id],at,-1,1.44,5.1,lights);
   assert.equal(cards.length,1);
   assert.equal(frames.length,1);
   const [,,Y,Z,dx,dy,w]=frames[0];
   assert(Y-dy/2>FLEET[id].windowBottom);
   assert(lights.every(([lo,hi])=>Z+w/2<lo||Z-w/2>hi));
   assert(cards[0].every(v=>lights.every(([a,b])=>v[2]<a||v[2]>b)));
   printedWindowCards(b,m,FLEET[id],at,-1,1.44,5.1,[[1.45,5.09]]);
   assert.equal(cards.length,1,'a continuous pane does not receive raised paper/card holders');
 }
});

test('CRRC cassette and CAF heater dressing stay clear of the door and aisle envelopes',()=>{
 for(const [route,id,fixture] of [
  ['Red','red','lcdFace'],['Green-D','type9','perforated']
 ]){
  const train=createTrain({route,variant:{fleet:id,cars:1}});
  try{
   const car=train.cars[0],p=car.profile,units=[];
   car.group.traverse(o=>{
    if(!o.isMesh||o.material!==car.materials[fixture])return;
    units.push(o);
    const v=o.geometry.attributes.position;
    for(let i=0;i<v.count;i++){
     const x=v.getX(i),y=v.getY(i),z=v.getZ(i);
     assert(Math.abs(x)>(id==='type9'?.53:p.width*.5-.32));
     assert(Math.abs(x)<p.width*.5);
     assert(sideDoors(p,Math.sign(x)).every(d=>Math.abs(d-z)>=p.doorW*.5),id+' fixture in swept door opening');
     if(fixture==='perforated')assert(y-insideFloor(p,z)<.37);
     else assert(y>p.windowBottom&&y<p.windowTop);
    }
   });
   assert(units.length>0,id+' must have the fixture');
  }finally{train.dispose()}
 }
});
