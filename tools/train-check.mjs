import assert from 'node:assert/strict';
import * as T from 'three';
import {createTrain,FLEET} from '../src/train.js';
import {sideDoors} from '../src/trainSpec.js';
const cases=[
  ['Red','1904-1905','red',['red'],6,4,4,'1904'],
  ['Red','01866-01867','red18',['red18'],6,4,4,'01866'],
  ['Red','01746-01642-01519','red17',['red17','red16','red15'],6,4,4,'01746'],
  ['Red','01519','red15',['red15'],6,4,4,'01519'],
  ['Red','01607','red16',['red16'],6,4,4,'01607'],
  ['Orange','1436','orange',['orange'],6,3,3,'1436'],
  ['Blue','0759','blue',['blue'],6,2,2,'0759'],
  ['Green-B','3675','type7',['type7','type8'],2,3,3,'3675'],
  ['Green-C','3828','type8',['type8','type7'],2,3,3,'3828'],
  ['Green-E','3914','type9',['type9','type9'],2,2,2,'3914'],
  ['Mattapan','3260','pcc',['pcc'],1,0,2,'3260'],
];
for(const [route,label,id,classes,count,L,R,serial] of cases) {
 const train=createTrain({route,label,headsign:'TEST TRAIN'});
 assert.equal(train.fleet,id);assert.equal(train.cars.length,count);
 assert.equal(train.cars[0].serial,serial);
 for(const [i,k] of classes.entries())assert.equal(train.cars[i].profile.id,k);
 const lead=train.cars[0], p=lead.profile;
 assert.equal(sideDoors(p,-1).length,L);
 assert.equal(sideDoors(p,1).length,R);
 assert.ok(train.cab.z<0&&train.cab.y<p.H&&Math.abs(train.cab.x)<p.width/2);
 const group=lead.group, rest=group.children[0].children.filter(x=>x.name.startsWith('door:'));
 assert.ok(rest.every(g=>g.visible && g.position.z===0));
 train.update({door:.5,side:1,articulation:.30,overhead:true,wet:.7,throttle:1,speed:14});
 assert.ok(rest.some(d=>p.heritage?Math.abs(d.getObjectByName('fold-outer').rotation.y)>.7:d.position.x<-.035));
 assert.ok(rest.every(d=>d.position.x<=0));
 if(p.articulated){
   assert.equal(lead.sections[0].rotation.y,.15);
   assert.equal(lead.sections[1].rotation.y,-.15);
 }
 if(p.id==='blue')assert.equal(group.getObjectByName('collector').scale.y,1);
 train.update({door:1,side:1});
 assert.ok(rest.some(d=>p.heritage?Math.abs(d.getObjectByName('fold-outer').rotation.y)>1.4:!d.visible), 'the active leaf clears the doorway');
 if(p.id==='blue')assert.ok(group.getObjectByName('collector').scale.y<.25);
 train.update();assert.ok(rest.every(g=>g.visible && g.position.z===0));
 const box=new T.Box3().setFromObject(group);
 assert.ok(box.getSize(new T.Vector3()).z<lead.length+.75);
 assert.ok(box.min.y>-.02);
 assert.ok(box.min.z<-.43*lead.length);
 const scene=new T.Scene();train.cars.forEach(c=>scene.add(c.group));
 let tris=0,byte=0;
 scene.traverse(o=>{if(!o.isMesh)return;tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;byte+=o.geometry.attributes.position.array.byteLength;});
 console.log(id,count,'cars;',tris.toLocaleString('en-US'),'triangles;',Math.round(byte/1048576*10)/10,'MiB position data');
 train.dispose();assert.equal(scene.children.length,0);
 train.dispose();
}
assert.equal(Object.keys(FLEET).length,11);
const low=createTrain({route:'Green-C',label:'3675',variant:{fleet:'type9',detail:'low',cars:1}});
assert.equal(low.fleet,'type9');
assert.equal(low.cars.length,1);
assert.equal(low.cars[0].group.getObjectByName('speed-needle'),undefined);
low.dispose();
console.log('PASS: 11 fleet envelopes, source labels, sided doors, Green articulation, Blue overhead, detail modes and cleanup');
