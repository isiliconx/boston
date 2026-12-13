import assert from 'node:assert/strict';
import test from 'node:test';
import {passageAcoustics} from '../src/passage-acoustics.js';
import {acousticAperture,createStepPlan,listenerSpace,walkingSurface} from '../src/audio-spatial.js';

const path={route:'Red'};
const stop={d:100};
const train={fleet:'red19',total:120};
const run={vehicle:{id:'actual-1902'},speed:8,path,d:126};
const passage=(step,rest={})=>({hall:{length:36,pose:t=>({position:{y:t<.6?t*17:10.2}})},step,
 approach:{landing:{d:105,x:3.6}},...rest});
const fixture=(step,rest={})=>({passage:passage(step),run,train,stop,...rest});

test('the rail pickup follows the actual consist envelope through one opening',()=>{
 const near=passageAcoustics(fixture(1));
 const far=passageAcoustics(fixture(18));
 const back=passageAcoustics(fixture(3));
 assert.deepEqual(near.nearby.map(x=>x.id),['actual-1902']);
 assert.equal(near.nearby[0].speed,8);
 assert.equal(near.surface,'stair');
 assert.equal(passageAcoustics(fixture(28)).surface,'tile');
 assert.ok(far.nearby[0].distance>near.nearby[0].distance+16);
 assert.ok(far.nearby[0].apertureGain<near.nearby[0].apertureGain*.5);
 assert.ok(far.nearby[0].apertureCutoff<1400);
 assert.ok(back.nearby[0].apertureGain>far.nearby[0].apertureGain);
 assert.equal(passageAcoustics(fixture(1,{run:{...run,d:230}})).nearby.length,0);
 assert.equal(passageAcoustics(fixture(1,{run:{...run,speed:0}})).nearby.length,0);
 assert.equal(passageAcoustics(fixture(1,{run:{...run,d:171}})).nearby[0].radialVelocity>0,true);
 assert.equal(passageAcoustics(fixture(1,{run:{...run,d:38}})).nearby[0].radialVelocity<0,true);
});

test('stale, discarded and duplicate reports do not create phantom trains',()=>{
 const v={...run.vehicle,updated:502};
 const incoming={info:{...run,vehicle:v,visible:true,mode:'live',phase:'departing'},train};
 const returning={info:{...incoming.info,vehicle:{id:'other-edge',updated:502}},source:{stop:{d:138}},train};
 const fresh=passageAcoustics(fixture(2,{incoming,returning,now:530}));
 assert.deepEqual(fresh.nearby.map(x=>x.id),['actual-1902','other-edge']);
 assert.equal(passageAcoustics(fixture(2,{run:{...run,live:true,liveReportAge:45},incoming,returning,now:547})).nearby.length,0);
 assert.equal(passageAcoustics(fixture(2,{departedHidden:true,incoming,returning,now:460})).nearby.length,0);
 assert.equal(passageAcoustics(fixture(2,{departedHidden:true,incoming:{...incoming,info:{...incoming.info,phase:'untracked'}},now:525})).nearby.length,0);
 assert.deepEqual(passageAcoustics(fixture(2,{departedHidden:true,incoming:{...incoming,info:{...incoming.info,mode:'schedule'}},now:917})).nearby.map(x=>x.id),['actual-1902']);
});

test('open concourses screen less, camera turns move the opening, and stairs retain measured cadence',()=>{
 const open=passage(8,{option:{access:'surface'},hall:{length:36,profile:{surface:true,pieceAt:()=>({risers:0}),at:d=>d}}});
 const a=passageAcoustics(fixture(8,{passage:open,pan:Math.PI*.5}));
 const b=passageAcoustics(fixture(8,{pan:-Math.PI*.5}));
 assert.equal(a.surface,'concrete'); assert.equal(b.surface,'stair');
 assert.ok(a.nearby[0].pan<-.8&&b.nearby[0].pan>.8);
 assert.ok(a.nearby[0].apertureCutoff>b.nearby[0].apertureCutoff);
 const interior={view:'platform',passage:true,passageDepth:1,tunnel:1};
 assert.equal(listenerSpace(interior).trackGain,0);
 const quiet=acousticAperture(interior),platform=acousticAperture({...interior,passage:false});
 assert.ok(quiet.level<platform.level*.5&&quiet.cutoff<platform.cutoff*.5);
 const mkStep=surface=>{
  const next=createStepPlan(), list=[];
  for(let i=0;i<80;i++){
   const tick=next({...interior,surface,walkSpeed:1.25,stepDistance:i*1.25/20},.05);
   if(tick)list.push(tick);
  }
  return list;
 };
 assert.equal(walkingSurface({surface:'stair'}).asset,'steps-stone');
 assert.equal(mkStep('stair').length,mkStep('tile').length);
 assert.ok(mkStep('stair')[0].brightness<mkStep('tile')[0].brightness);
 assert.equal(mkStep('stair')[0].pan,mkStep('tile')[0].pan);
});
