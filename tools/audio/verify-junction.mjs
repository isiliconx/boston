// Sample-locked browser check for position-aware train announcements.
// JSON and PCM artifacts stay under the requested local QA folder.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../',import.meta.url));
const out=resolve(root,process.env.HEADWAY_AUDIO_QA_DIR||'qa/audio/junction');
mkdirSync(out,{recursive:true});
const calls=[
  [1,'Red','red','Park Street','Braintree',0,'approach',-.78,1.25],
  [12,'Red','red','Park Street','Ashmont',0,'approach',.78,1.25],
  [23,'Green-E','type8','North Station','Medford/Tufts',-1,'approach',.64,1.6],
  [32,'Blue','blue','Airport','Wonderland',1,'approach',-.52,2.2],
  [39,'Mattapan','pcc','Milton','Mattapan',1,'arrive',.63,1.5]
];
const fps=24,frames=Array.from({length:46*fps},(_,i)=>{
 const time=i/fps,k=Math.max(0,calls.findLastIndex(a=>a[0]<=time));
 const [at,route,variant,station,headsign,side,kind,paPan,paDistance]=calls[k];
 const state={time,route,variant,station,side,view:'passenger',trainId:'qa-'+route,
              speed:0,door:0,section:'tunnel',tunnel:Number(route!=='Mattapan'),paPan,paDistance};
 if(i===at*fps)state.events=[{kind,route,station,headsign,side}];
 return state;
});
const json=join(out,'junction-trace.json'),wave=join(out,'junction-mix.wav');
writeFileSync(json,JSON.stringify({fps,frames}));
const engine=JSON.parse(execFileSync(process.execPath,[join(root,'tools/audio/from-trace.mjs'),json,wave],{cwd:root,encoding:'utf8'}));
assert.equal(engine.networkCalls,0);
assert.equal(engine.events.length,calls.length);
assert.ok(engine.events.every(e=>e.accepted));
assert.ok(engine.peakDbFS<-1.0&&engine.exportGain===1);
const b=readFileSync(wave),db=v=>20*Math.log10(Math.max(1e-12,v)),sr=b.readUInt32LE(24);
const bands={};
for(let k=0;k<calls.length;k++){
 const [t,route]=calls[k],p=44+Math.round((t+.45)*sr)*6;
 const e=p+Math.round(1.5*sr)*6;let l=0,r=0;
 for(let n=p;n<e;n+=6){l+=(b.readIntLE(n,3)/2**23)**2;r+=(b.readIntLE(n+3,3)/2**23)**2}
 const d=db(Math.sqrt(r/l));
 const pan=calls[k][7];
 bands[route+'-'+t]={side:pan<0?'left':'right',dB:d};
 // In a quiet cabin the near ceiling speaker must remain the louder ear.
 assert.ok(d*Math.sign(pan)>1.40,JSON.stringify(bands));
}
writeFileSync(join(out,'junction-report.json'),JSON.stringify({engine,bands},null,2)+'\n');
console.log('PASS',JSON.stringify(bands));
