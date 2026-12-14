#!/usr/bin/env node
import {build} from 'esbuild';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

// Instantiate the real seats and people in Chromium without a WebGL renderer.
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const out=resolve(root,process.env.HEADWAY_AUDIO_QA_DIR||'qa/audio/passenger-casts');
await mkdir(out,{recursive:true});
const checked=await build({stdin:{contents:`
import * as T from 'three';
import {preparePeople} from './src/people-assets.js';
import {createTrain} from './src/train.js';
import {createCommuters} from './src/commuters.js';
import {insideFloor} from './src/trainSpec.js';
import {murmurField} from './src/murmur-field.js';
import {createPassengerTalkPlan,passengerTalkField} from './src/passenger-talk.js';
window.realCasts=async bytes=>{
 await preparePeople(Uint8Array.from(atob(bytes),c=>c.charCodeAt(0)).buffer);
 const proof=[];
 for(const [route,label,variant] of [['Red','1906','red'],['Orange','1417','orange'],['Blue','0748','blue'],['Green-B','3661','type7'],['Mattapan','3260','pcc']]){
  const train=createTrain({route,label,headsign:'Boston',variant:{fleet:variant,cars:2,detail:'low'}});
  const run={vehicle:{id:route},path:{id:route,route,stops:[]},speed:6};
  const crowding={fraction:.74,board:12,alight:2};
  const crowd=createCommuters({train,run,quality:'medium',crowding});
  const poses=[];let sameEars=0;
  const camera=new T.PerspectiveCamera();
  for(const car of train.cars.slice(0,2)){
   for(const z of [-3,0,3]){
    const y=insideFloor(car.profile,z)+1.64;
    camera.position.set(0,y,z);camera.rotation.y=.41;
    crowd.update({view:'passenger',time:12,night:.25,door:0,eye:camera.position});
    const at=murmurField(crowd.people,camera,car);
    camera.rotation.y=.41+Math.PI;
    const flipped=murmurField(crowd.people,camera,car);
    if(!at?.talk||!flipped?.talk)continue;
    if(JSON.stringify(at.talk.candidates.map(x=>x.id))!==JSON.stringify(flipped.talk.candidates.map(x=>x.id)))throw Error('actor IDs not stable');
    if(at.talk.candidates.some((p,i)=>Math.abs(p.pan+flipped.talk.candidates[i].pan)>1e-7))throw Error('pan incorrect');
    sameEars++;
    const state={route,trainId:route,view:'passenger',speed:6,murmur:at};
    let seed=1835885,seen=new Map();
    const plan=createPassengerTalkPlan(()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296));
    for(let f=0;f<40*24;f++){
     const line=plan.step(f/24,passengerTalkField(state));
     if(line)seen.set(line.speaker,line);
    }
    const others=[...seen.keys()].every(id=>at.talk.candidates.some(x=>x.id===id));
    if(!others)throw Error('schedule referenced a nonresident');
    poses.push({car:car.serial,z,candidates:at.talk.candidates.length,heard:seen.size});
   }
  }
  const people=crowd.people.length,ready=crowd.people.filter(p=>p.actor.ready).length;
  crowd.dispose();train.dispose();proof.push({route,people,ready,sameEars,poses});
 }
 return proof;
};
`,resolveDir:root},define:{MATERIAL_ASSETS:'{}'},bundle:true,write:false});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),args:['--no-sandbox','--disable-dev-shm-usage']});
try {
 const page=await browser.newPage({offline:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setContent('<!doctype html><meta charset="utf-8">');
 await page.addScriptTag({content:checked.outputFiles[0].text});
 const raw=await readFile(resolve(root,'assets/people/people.pack'));
 const data=await page.evaluate(b64=>window.realCasts(b64),raw.toString('base64'));
 assert.deepEqual(errors,[]);assert.equal(data.length,5);
 assert.ok(data.every(row=>row.people&&row.ready===row.people&&row.sameEars>0));
 assert.ok(data.every(row=>row.poses.some(p=>p.heard>=2)));
 await writeFile(resolve(out,'real-casts.json'),JSON.stringify(data,null,2)+'\n');
 console.log(JSON.stringify(data));
} finally {await browser.close()}
