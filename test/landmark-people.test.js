
import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3,PerspectiveCamera} from 'three';
import {sceneWalks,wrapAngle} from '../src/landmark-people-paths.js';
import {streetPeople} from '../src/landmark-people.js';
import {district as common} from '../src/landmark-common.js';
import {district as state} from '../src/landmark-state.js';
import {district as copley} from '../src/landmark-copley.js';
import {district as wharf} from '../src/landmark-wharf.js';

const places=[common,state,copley,wharf];

test('riders round district corners inside each walkable corridor with no looping jumps',()=>{
 for(const district of places){
  const {cast,graph}=sceneWalks(district);
  assert(cast.length<=14);
  for(const {walk,id} of cast){
   if(!walk)continue;
   let old=walk.sample(0),meters=0,idle=0,high=0;
   for(let u=.048;u<walk.cycle*2+.048;u+=.048){
    const x=walk.sample(u);
    const pass=graph.nearest(x.at);
    assert(walk.nav?walk.nav.passable(x.at,.22):pass.d<pass.e.r-.18,district.id+' '+id+' leaves its pavement');
    const motion=Math.hypot(x.at[0]-old.at[0],x.at[1]-old.at[1]);
    assert(motion<.074,district.id+' '+id+' jumps '+motion);
    const turn=Math.abs(wrapAngle(x.yaw-old.yaw));
    assert(turn<.65,district.id+' '+id+' turns abruptly '+turn);
    meters+=motion;high=Math.max(high,x.speed);
    if(x.speed===0&&old.speed===0){assert(motion<1e-7);idle+=.048}
    old=x;
   }
   if(walk.nav){assert.equal(idle,0);assert(meters>walk.length*1.96);}
   else{assert(idle>4.20);assert(meters>walk.length*3.6);}
   assert(high>1.0);
   assert.deepEqual(walk.sample(0).at,walk.sample(walk.cycle).at);
  }
 }
});

function makeFake({lod,style,initialPose}){
 const root=new Group(),tracked={frame:null,disposed:false};
 const actor={root,ready:true,style:{id:style<9?'harper':'jordan'},animate(dt,o){tracked.frame={dt,...o,lod}},
  dispose(){tracked.disposed=true;root.removeFromParent()}};
 return [actor,tracked];
}

test('street actors hold position under reduced motion, offer local traffic points and release cleanly',()=>{
 for(const district of places){
  const group=new Group(),rows=[];
  const crowd=streetPeople({district,group,quality:'low',actorFactory(spec){const row=makeFake(spec);rows.push(row);return row[0]}});
  assert(crowd.pedestrians.length>0);
  const initial=rows.map(([a])=>a.root.position.clone()),cool=new Vector3(...[initial[0].x,initial[0].y+1.61,initial[0].z]);
  for(let i=0;i<90;i++)crowd.update({camera:cool,time:i*.05,dt:.05,reduced:true});
  for(const [j,[p,t]] of rows.entries()){
   assert(p.root.position.distanceTo(initial[j])<1e-8);assert.notEqual(t.frame?.pose,'walk');
  }
  const snaps=rows.map(([a])=>a.root.position.clone());
  for(let i=0;i<144;i++)crowd.update({camera:cool,time:i*.04+5,dt:.04});
  assert(rows.some(([a],i)=>a.root.position.distanceTo(snaps[i])>.1));
  assert(crowd.obstacles.every(x=>x.isVector3));assert(crowd.pedestrians.every(p=>p.id.startsWith(district.id+'/')&&p.point.length===2));
  assert.equal(crowd.nearby,crowd.pedestrians.length);
  crowd.dispose();crowd.dispose();
  assert.equal(crowd.obstacles.length,0);assert.equal(crowd.pedestrians.length,0);
  assert(rows.every(([a,t])=>t.disposed&&a.root.parent===null));
  assert.equal(group.children.length,0);
 }
});

test('pedestrians yield before a stationary viewpoint, keep period after skipped frames, and never obstruct the Old State House portal',()=>{
 const group=new Group(),rows=[],crowd=streetPeople({district:state,group,quality:'medium',actorFactory(o){const r=makeFake(o);rows.push(r);return r[0]}});
 const cam=new PerspectiveCamera(66,1.7,.05,800);
 const n=rows[0][0].root.position;
 cam.position.set(n.x,1.72,n.z+1.1);
 cam.lookAt(n.x,1.72,n.z);
 let minimum=10,total=0,peak=0,move=0;
 for(let i=0;i<1000;i++){
  const take=rows.map(([a])=>a.root.position.clone());
  crowd.update({camera:cam,time:(i+(i>413?30:0))*.04,dt:i===414?1.19:.04});
  for(const [j,[a,r]] of rows.entries()){
   const d=a.root.position.distanceTo(take[j]);
   const from=Math.hypot(a.root.position.x,a.root.position.z);
   assert(d<.195,'no skipped-frame teleport');
   assert(from>2.30,'preserve door and receiving path');
   if(j===0){
    const side=Math.hypot(a.root.position.x-cam.position.x,a.root.position.z-cam.position.z);
    minimum=Math.min(minimum,side);total+=d;
    if(r.frame?.pose==='walk'){move++;peak=Math.max(peak,r.frame.speed);assert(r.frame.speed>.14)}
   }
  }
 }
 assert(total>16);assert(move>150);assert(peak>1.0);assert(minimum>.25);
 crowd.dispose();
});


test('authored street casts keep shoulders clear across six minutes at every landmark',()=>{
 for(const district of places){
  const group=new Group(),rows=[];
  const crowd=streetPeople({district,group,actorFactory(spec){const row=makeFake(spec);rows.push(row);return row[0]}});
  let min=Infinity;
  for(let i=0;i<10800;i++){
   crowd.update({time:i/30,dt:1/30});
   for(let j=1;j<rows.length;j++)for(let k=0;k<j;k++)
    min=Math.min(min,rows[j][0].root.position.distanceTo(rows[k][0].root.position));
  }
  assert(min>.95,district.id+' minimum shoulder spacing: '+min);
  crowd.dispose();
 }
});

test('camera and view tests stay district-local even when a station rotates and translates the street',()=>{
 const group=new Group(),rows=[];
 group.position.set(221,12,-267);group.rotation.y=1.93;group.updateWorldMatrix(true,true);
 const camera=new PerspectiveCamera(67,1.63,.07,400);
 camera.position.set(9,1.60,2.22);camera.lookAt(15.66,1.6,2.87);
 const crowd=streetPeople({district:state,group,actorFactory(o){const p=makeFake(o);rows.push(p);return p[0]}});
 crowd.update({camera,time:1,dt:.05});
 const visitor=rows.find(([p])=>p.root.name.endsWith('· 8'))[0];
 assert.equal(visitor.root.visible,true);
 assert(crowd.pedestrians.some(p=>p.id==='state/8'&&Math.abs(p.point[0]-15.66)<1e-8));
 crowd.dispose();
});

test('the guide never walks through someone standing at a view',()=>{
 for(const district of places){
  const {cast,graph}=sceneWalks(district,'high');
  for(const person of cast){
   if(!person.view)continue;
   const {d}=graph.nearest(person.view.at,true);
   assert(d>1.05,district.id+' visitor '+person.id+' from guide: '+d);
   for(const {at} of district.stops){
    const sep=Math.hypot(at[0]-person.view.at[0],at[1]-person.view.at[1]);
    assert(sep>1.27,district.id+' visitor '+person.id+' from view: '+sep);
   }
  }
 }
});

test('new chat pairs have elbow room along the public walks at every quality tier',()=>{
 for(const district of places)for(const quality of ['low','medium','high']){
  const {cast,graph}=sceneWalks(district,quality),ids=new Set(cast.map(a=>a.id));
  assert.equal(ids.size,cast.length);
  assert(cast.length<=(quality==='low'?9:quality==='high'?18:14));
  const chat=cast.filter(a=>a.view?.chat);
  assert.equal(chat.length,2);
  assert(Math.hypot(chat[0].view.at[0]-chat[1].view.at[0],chat[0].view.at[1]-chat[1].view.at[1])>1.35);
  for(const p of chat){
   const a=graph.nearest(p.view.at);
   assert(a.d<a.e.r+.12,district.id+' chat pair must stay on public walking surface');
  }
 }
});

test('continuous pedestrian circuits stay distinct from the player itinerary at an unchanged cast budget',()=>{
 const expected={common:[8,13,13,2],state:[9,13,13,1],copley:[8,14,18,2],wharf:[8,13,13,2]};
 for(const district of places)for(const [i,quality] of ['low','medium','high'].entries()){
  const {cast,graph}=sceneWalks(district,quality),[low,medium,high,count]=expected[district.id];
  const circling=cast.filter(p=>p.walk?.nav);
  assert.equal(cast.length,[low,medium,high][i]);
  assert.equal(circling.length,count);
  let offGuide=0;
  for(const {walk} of circling){
   let min=Infinity,max=0;
   for(let t=0;t<walk.cycle;t+=.1){
    const x=walk.sample(t);
    min=Math.min(min,x.speed);max=Math.max(max,x.speed);
    assert(walk.nav.passable(x.at,.35));
    if(graph.nearest(x.at).score>1)offGuide++;
   }
   assert(max-min>.32&&min>.6&&max<1.53,'a varied ordinary stride');
  }
  assert(offGuide>12,'show distinct sidewalk and plaza activity');
 }
});
