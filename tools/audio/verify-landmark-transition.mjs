// Test the real train + outdoor mix, not only the isolated new city bus.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
process.chdir(fileURLToPath(new URL('../../',import.meta.url)));
const out=resolve(process.env.OUT||'.tmp/landmark-audio');await mkdir(out,{recursive:true});
const fps=24,seconds=18,sr=48000;
const frames=Array.from({length:seconds*fps},(_,i)=>{
 const t=i/fps,open=t<3?0:t<8?(t-3)/5:t<13.3?1:Math.max(0,1-(t-13.3)/3.0);
 const stage=t<3?'stair':t<8?'entry':t<13.3?'outside':'return';
 const street={id:'wharf',outside:open,point:[18+9*open,-.8],pan:stage==='return'?Math.PI:0,
   stairs:open<.7,moving:1.1,gate:t>2.1&&t<2.9?1:0,
   surface:open<.6?'stair':'brick',night:0,listeners:0,pedestrians:[]};
 return{passage:true,passageDepth:.86,tunnel:1-open,weather:'rain',wet:open,trainId:'passage',
  route:'Blue',view:'platform',section:'tunnel',speed:0,door:0,acceleration:0,curve:0,trainDistance:16,
  walkSpeed:1.6,stepDistance:t*1.6,surface:'stair',nearby:[{id:'opposite',route:'Blue',speed:11,pan:-.55,
  distance:13,apertureGain:.61,apertureCutoff:2800}],street};
});
async function render(tag,frames){
 const j=resolve(out,tag+'.json'),w=resolve(out,tag+'.wav');
 await writeFile(j,JSON.stringify({fps,frames}));
 const r=JSON.parse(execFileSync(process.execPath,['tools/audio/from-trace.mjs',j,w],{timeout:150000}));
 assert.deepEqual(r.warnings,[]);assert.equal(r.networkCalls,0);assert.equal(r.exportGain,1);
 return await readFile(w);
}
const train=await render('train-to-wharf',frames);
const control=await render('wharf-no-trains',frames.map(f=>({...f,nearby:[]})));
function rms(a,b,difference){
 const i0=Math.round(sr*a),i1=Math.round(sr*b);
 let energy=0;
 for(let i=i0;i<i1;i++)for(let ch=0;ch<2;ch++){
  const ix=44+i*6+ch*3,x=(train.readIntLE(ix,3)-(difference?control.readIntLE(ix,3):0))/8388608;
  energy+=x*x;
 }
 return 10*Math.log10(energy/(i1-i0)/2);
}
const db={
 stair:rms(1,2,true),ascending:rms(6.4,7.3,true),outdoors:rms(11,12,true),
 outdoorMix:rms(11,12,false),returning:rms(16.7,17.8,true)
};
assert.ok(db.stair>-49,JSON.stringify(db));
assert.ok(db.ascending<db.stair-7,JSON.stringify(db));
assert.ok(db.outdoors<db.stair-22,JSON.stringify(db));
assert.ok(db.returning>db.outdoors+20,JSON.stringify(db));
assert.ok(db.outdoorMix>-49,JSON.stringify(db));
console.log(JSON.stringify(db));
