import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,PerspectiveCamera} from 'three';
import {murmurField} from '../src/murmur-field.js';
import {passengerTalkField,createPassengerTalkPlan} from '../src/passenger-talk.js';

const mockBank={pairs:Array.from({length:32},(_,i)=>[[i>>3,i,1.07],[i>>3,i+.4,.64]]),
 solos:Array.from({length:8},(_,i)=>[i>>1,52+i,.81])};
function random(seed=32081){
 return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
}
function actor(car,x,z,more={}){
 const root=new Group();root.position.set(x,0,z);return {root,car,...more};
}
function telemetry(){
 const car={},camera=new PerspectiveCamera();camera.position.y=1.5;
 return {car,camera,actors:[actor(car,-1.12,-.225,{pose:'sit'}),actor(car,1.1,-2.2),actor(car,.85,8.35)]};
}
function scene(actors,camera,car,option={}){
 return passengerTalkField({view:'passenger',trainId:12,speed:0,murmur:murmurField(actors,camera,car),...option});
}

test('speech positions come from visible non-busy riders in the selected car',()=>{
 const {car,camera,actors}=telemetry();
 const others=[actor({},.2,1.4),actor(car,0,1.5,{activity:'book'}),
  actor(car,0,1.7,{reader:true}),actor(car,-1,1.3,{claimed:true}),actor(car,1.03,1.5,{circulation:{}})];
 others.push(actor(car,-.7,1.6,{actor:{ready:false,root:new Group()}}));
 const hidden=actor(car,0,-3);hidden.root.visible=false;others.push(hidden);
 const passengers=[...actors,...others];
 const atRest=scene(passengers,camera,car);
 assert.equal(atRest.willing,3);
 assert.equal(atRest.speakers.map(p=>p.id).length,new Set(atRest.speakers.map(p=>p.id)).size);
 assert.ok(atRest.speakers[0].pan<-.7&&atRest.speakers[1].pan>.3);
 assert.ok(atRest.speakers[0].gain>2.4*atRest.speakers[2].gain);
 assert.ok(atRest.speakers[0].cutoff>atRest.speakers[2].cutoff+1100);
 const atSpeed=scene(passengers,camera,car,{speed:16});
 assert.equal(atRest.scene,atSpeed.scene);
 for(let k=0;k<3;k++){
  assert.equal(atRest.speakers[k].id,atSpeed.speakers[k].id);
  assert.equal(atRest.speakers[k].pan,atSpeed.speakers[k].pan);
  assert.ok(atRest.speakers[k].gain>atSpeed.speakers[k].gain);
  assert.ok(atRest.speakers[k].cutoff>atSpeed.speakers[k].cutoff);
 }
 camera.rotation.y=Math.PI;
 const reverse=scene(passengers,camera,car);
 assert.ok(Math.abs(reverse.speakers[0].pan+atRest.speakers[0].pan)<1e-8);
 assert.notEqual(atRest.scene,scene(passengers,camera,car,{trainId:27}).scene);
 for(const view of ['platform','cab','exterior','map','trackside']){
  assert.equal(scene(passengers,camera,car,{view}).scene,null);
 }
 assert.equal(scene(others,camera,car).scene,null);
});

test('listeners hear physically nearby exchanges with varied gaps and no repeated script blocks',()=>{
 const {car,camera,actors}=telemetry();
 const field=scene(actors,camera,car);
 const plan=createPassengerTalkPlan(random(),mockBank);
 const lines=[];
 for(let f=0;f<47000;f++){
  const t=f/24,l=plan.step(t,field,false);
  if(l)lines.push({...l,t});
 }
 assert.ok(lines.length>240);
 for(let i=0;i<lines.length-1;i+=2){
  const a=lines[i],b=lines[i+1],c=lines[i+2];
  assert.ok(!a.answer&&b.answer&&a.speaker!==b.speaker);
  assert.equal(a.bank,b.bank);
  assert.equal(a.offset+.4,b.offset);
  assert.ok(b.t-a.t-a.length>=.20&&b.t-a.t-a.length<.685);
  if(c)assert.ok(c.t-b.t-b.length>8.47&&c.t-b.t-b.length<17.04);
 }
 for(let i=0;i+63<lines.length;i+=64){
  const used=lines.slice(i,i+64).filter(x=>!x.answer).map(x=>x.offset);
  assert.equal(new Set(used).size,32);
  if(lines[i+64])assert.notEqual(used.at(-1),lines[i+64].offset);
 }
});

test('a lone rider may be heard briefly, not in repeated scripted conversation',()=>{
 const {car,camera,actors}=telemetry();
 const field=scene([actors[0]],camera,car);
 const plan=createPassengerTalkPlan(random(),mockBank),out=[];
 for(let f=0;f<20000;f++){
  const t=f/24,l=plan.step(t,field,false);
  if(l)out.push({...l,t});
 }
 assert.ok(out.length>=8&&out.length<30);
 assert.ok(out.every(x=>!x.answer&&x.offset>=52&&x.speaker===field.speakers[0].id));
 for(let i=1;i<out.length;i++){
  assert.ok(out[i].t-out[i-1].t>19);
  assert.notEqual(out[i].offset,out[i-1].offset);
 }
});

test('mute, PA, change of car and departing NPC do not queue stale replies',()=>{
 const {car,camera,actors}=telemetry();
 const field=scene(actors,camera,car);
 for(const interrupt of ['mute','pa','skip','depart','walk']){
  const plan=createPassengerTalkPlan(()=>.4,mockBank);
  assert.equal(plan.step(0,field),null);
  const first=plan.step(4.3,field);
  assert.ok(first&&!first.answer);
  for(let t=4.5;t<10;t+=.1){
   if(interrupt==='pa')plan.interrupt(t);
   const actual=interrupt==='depart'?{...field,speakers:field.speakers.filter(p=>p.id===first.speaker)}:
    interrupt==='walk'?{...field,scene:'different car'}:field;
   if(interrupt==='skip'&&t<8)continue;
   const next=plan.step(t,actual,interrupt==='mute'||interrupt==='pa');
   assert.ok(!next?.answer,interrupt);
  }
 }
});

test('previously heard actors keep their vocal register without reusing the same exchange',()=>{
 const dataset={
  pairs:Array.from({length:32},(_,i)=>[[i>>3,i,1.07,i%2?'af_heart':'am_michael'],
   [i>>3,i+.4,.64,i%4<2?'am_fenrir':'af_nicole']]),
  solos:Array.from({length:8},(_,i)=>[i>>1,52+i,.81,i%2?'af_heart':'am_echo'])
 };
 const labels=new Map(dataset.pairs.flat().map(a=>[a[1],a[3].slice(0,2)]));
 const {car,camera,actors}=telemetry();
 const field=scene(actors,camera,car),plan=createPassengerTalkPlan(random(982),dataset);
 const heard=new Map(),rotation=[];
 for(let f=0;f<15000;f++){
  const line=plan.step(f/24,field);
  if(!line)continue;
  const voice=labels.get(line.offset);
  if(heard.has(line.speaker)) assert.equal(voice,heard.get(line.speaker));
  else heard.set(line.speaker,voice);
  if(!line.answer){assert.notEqual(line.offset,rotation.at(-1));rotation.push(line.offset)}
 }
 assert.equal(heard.size,2);
 assert.ok(new Set(rotation).size>=8&&rotation.length>30);
});

test('the authored banks contain original, isolated two-turn and single lines',async()=>{
 const {readFile,stat}=await import('node:fs/promises');
 const root=new URL('../assets/audio/',import.meta.url);
 const {pairs,solos}=JSON.parse(await readFile(new URL('passenger-talk.json',root),'utf8'));
 assert.equal(pairs.length,32);
 assert.equal(solos.length,8);
 assert.deepEqual([...new Set(pairs.map(p=>p.map(x=>x[3].slice(0,2)).join('/')))].sort(),
  ['af/af','af/am','am/af','am/am']);
 for(const pair of pairs){
  assert.equal(pair.length,2);
  assert.equal(pair[0][0],pair[1][0]);
  assert.notEqual(pair[0][3],pair[1][3]);
 }
 for(let bank=0;bank<4;bank++){
  const cuts=[...pairs.flat(),...solos].filter(x=>x[0]===bank);
  assert.equal(cuts.length,18);
  let cursor=0;
  for(const [id,start,len,voice] of cuts){
   assert.ok(start>=cursor+.14&&len>.42&&len<3.35,JSON.stringify({id,start,len,voice,cursor}));
   assert.match(voice,/^a[fm]_[a-z]+$/);
   cursor=start+len;
  }
  const onDisk=await stat(new URL('passenger-talk-'+bank+'.mp3',root));
  assert.ok(onDisk.size>=100000&&onDisk.size<=220000);
 }
});

test('a near handset rider can be heard quietly, but two handset users do not get scripted as a pair',()=>{
 const {car,camera,actors}=telemetry();
 const butQuiet=actors.slice(0,2).map(p=>({...p,pose:'phone'}));
 const sceneOf=p=>scene(p,camera,car);
 const without=sceneOf(actors.slice(0,2)),withIt=sceneOf(butQuiet);
 assert.equal(withIt.willing,2);
 assert.ok(withIt.speakers.every((p,i)=>p.gain<without.speakers[i].gain));
 assert.ok(withIt.speakers.every(p=>p.handset));
 const plan=createPassengerTalkPlan(random(),mockBank);
 const heard=[];
 for(let f=0;f<4000;f++){
  const line=plan.step(f/24,withIt,false);
  if(line)heard.push(line);
 }
 assert.ok(heard.length>0);
 assert.ok(heard.every(l=>!l.answer&&l.offset>=52&&l.accent<.89));
 const nowFree=createPassengerTalkPlan(random(),mockBank);
 const onePhone=sceneOf([actors[0],butQuiet[1]]);
 const turns=[];
 for(let f=0;f<1440;f++){
  const line=nowFree.step(f/24,onePhone,false);
  if(line)turns.push(line);
 }
 assert.ok(turns.some(l=>l.answer));
});
