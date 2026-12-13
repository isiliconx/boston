import assert from 'node:assert/strict';
import fs from 'node:fs';
import {railAcoustics as mix, announcementCues as pa, createAudio} from '../../src/audio.js';
import {foley,voices} from '../../src/audio-assets.js';
import {listenerSpace,walkingSurface,createStepPlan,acousticAperture} from '../../src/audio-spatial.js';

const ranges=['Red','Orange','Blue','Green-B','Green-C','Green-D','Green-E','Mattapan'];
for(const route of ranges){
 for(const view of ['cab','passenger','exterior','platform']){
  for(const speed of [0,1,6,15,22,31,38]){
   for(const acceleration of [-1.3,0,1.0]){
    for(const curve of [0,1/22,1/120]){
     for(const tunnel of [0,1]){
      for(const wet of [0,1]){
       const state=mix({speed,acceleration,curve,tunnel,wet,view,route});
       for(const [k,v] of Object.entries(state)){if(typeof v==='number')assert.ok(Number.isFinite(v)&&v>=0, `${route}/${view}/${k} ${v}`)}
       if(!speed){assert.equal(state.roadGain,0);assert.equal(state.squeal,0)}
       if(!curve)assert.equal(state.squeal,0);
       if(tunnel)assert.equal(state.windGain,0);
      }
     }
    }
   }
  }
 }
}
assert.equal(mix({route:'Green-C',variant:'Type 7'}).p.motor,'chopper');
assert.equal(mix({route:'Green-E',variant:'type9'}).p.door,'lrv');
assert.equal(mix({route:'Red',variant:1809}).p.door,'legacy');
assert.equal(mix({route:'Red',variant:{fleet:'red16'}}).p.motor,'dc');
assert.equal(mix({route:'Red',variant:'red18'}).p.door,'legacy');
assert.equal(mix({route:'Blue',view:'trackside'}).ext,true);
assert.equal(mix({route:'Red',variant:1900}).p.door,'crrc');
assert.equal(mix({route:'Mattapan'}).p.motor,'dc');
const straight=mix({route:'Green-E',speed:12,curve:0});
const curve=mix({route:'Green-E',speed:12,curve:1/25});
const wet=mix({route:'Green-E',speed:12,curve:1/25,wet:1});
assert.equal(straight.squeal,0);assert.ok(curve.squeal>wet.squeal&&wet.squeal>.4);
assert.ok(mix({speed:14,acceleration:1.3}).driveGain>mix({speed:14,acceleration:0}).driveGain);
assert.ok(mix({speed:3,acceleration:-1}).brake>mix({speed:3,acceleration:.5}).brake);
const pullAway={route:'Red',variant:'red',view:'platform',speed:3,acceleration:1.01,door:0};
assert.ok(mix(pullAway).launch>.7);
for (const excluded of [
  {view:'passenger'},{view:'cab'},{variant:'red18'},{variant:'red17'},{route:'Orange'},{route:'Blue'},
  {route:'Green-C'},{speed:0},{speed:12},{acceleration:0},{acceleration:-1}
])assert.equal(mix({...pullAway,...excluded}).launch,0,JSON.stringify(excluded));
assert.ok(mix({...pullAway,door:1}).launch<.05);

assert.ok(mix({speed:12,tunnel:1,view:'exterior'}).tunnelWet>mix({speed:12,tunnel:1,view:'cab'}).tunnelWet);
assert.deepEqual(pa({route:'Red',kind:'approach',station:'Park Street',side:0}).keys,['approach:Park Street','both','parkElevator','xgreen']);
assert.deepEqual(pa({route:'Green-B',kind:'approach',station:'Park Street',side:0}).keys,['approach:Park Street','both','parkElevatorLight','xred']);
assert.deepEqual(pa({route:'Orange',kind:'depart',station:'Sullivan Square',side:-1}).keys,['next:Sullivan Square','left']);
assert.deepEqual(pa({route:'Blue',kind:'arrive',station:'Wonderland',headsign:'Wonderland'}).keys,['arrive:Wonderland','end']);
assert.deepEqual(pa({route:'Green-E',kind:'arrive',station:'Lechmere',headsign:'Medford/Tufts'}).keys,['arrive:Lechmere','to:Medford/Tufts']);
assert.deepEqual(pa({route:'Mattapan',kind:'approach',station:'Milton'}).keys,[]);
assert.deepEqual(pa({route:'Green-C',kind:'approach',station:'Copley',headsign:'Government Center'}).keys,['approach:Copley']);
assert.deepEqual(pa({route:'Green-C',kind:'approach',station:'Copley',headsign:'Cleveland Circle'}).keys,['approach:Copley','eBranch']);
const far=listenerSpace({view:'platform',trainDistance:72,trainPan:-.8,trainRadialVelocity:-14,tunnel:1});
const near=listenerSpace({view:'platform',trainDistance:7,trainPan:.45,trainRadialVelocity:14,tunnel:1});
assert.ok(near.trackGain>far.trackGain*5);
assert.ok(far.cutoff<near.cutoff&&far.doppler<1&&near.doppler>1);
assert.ok(far.trackPan<0&&near.trackPan>0);
assert.equal(listenerSpace({view:'passenger',trainDistance:100,trainPan:1,trainRadialVelocity:20}).doppler,1);
const aperture=s=>acousticAperture({view:'passenger',tunnel:1,door:1,...s});
const sealed=aperture({door:0,side:-1}),leftOpen=aperture({side:-1}),facingRight=aperture({side:-1,doorPan:1});
assert.equal(sealed.pan,0);
assert.ok(sealed.level<leftOpen.level/30&&sealed.cutoff<leftOpen.cutoff/5);
assert.ok(leftOpen.pan<-.4&&facingRight.pan>.7);
assert.equal(aperture({side:0}).pan,0);
assert.ok(aperture({doorDistance:13}).level<aperture({doorDistance:1}).level/3);
assert.ok(aperture({view:'cab'}).level<leftOpen.level/4);
assert.equal(aperture({view:'platform'}).diffuseGate,1);
assert.ok(aperture({tunnel:.2}).cutoff>aperture({tunnel:.8}).cutoff);

assert.ok(listenerSpace({view:'platform',trainDistance:4,platformObstruction:true}).trackGain<listenerSpace({view:'platform',trainDistance:4}).trackGain);
for(const surface of ['rubber','concrete','tile','gravel','metal'])assert.ok(foley[walkingSurface({view:'platform',surface}).asset]);
for(const view of ['passenger','platform']){
 const plan=createStepPlan(),steps=[];
 for(let i=0;i<144;i++){const step=plan({view,walkSpeed:1.5,tunnel:1},1/48);if(step)steps.push(step)}
 assert.ok(steps.length>=8&&steps.length<=10);
 assert.ok(steps.every((s,i)=>!i||s.pan===-steps[i-1].pan));
 for(let i=0;i<96;i++)assert.equal(plan({view,walkSpeed:1.5,paused:true},1/48),null);
 assert.equal(plan({view,walkSpeed:0},1/48),null);
}
assert.ok(Object.values(foley).every(s=>typeof s==='string'&&s.length>1000));
const ref=new URL('../../data/network.json',import.meta.url);
if(fs.existsSync(ref)&&voices.light&&voices.pcc){
 const network=JSON.parse(fs.readFileSync(ref,'utf8'));let entries=0;
 const fullVariants=new Set();
 for(const path of network.paths){
  const r=path.route, h=path.headsign;
  if(voices.platform){
   for(const trigger of ['platformApproach','platformArrive']){
    const {keys}=pa({kind:trigger,route:r,headsign:h});
    for(const key of keys){assert.ok(voices.platform.cues[key],`${path.id} missing audio:${key}`);entries++;fullVariants.add('platform:'+key);}
   }
  }
  const voice=r==='Mattapan'?'pcc':r.startsWith('Green')?'light':'rapid';
  for(const stop of path.stops){
   const side=['left','both','right'][(stop.side??9)+1];
   if(voice!=='pcc'&&side&&voices.platform){
    for(const trigger of ['approach','next']){
     const key=trigger+':'+stop.name+':'+side;
     assert.ok(voices[voice].cues[key],`${path.id} missing full-phrase audio:${key}`);
     fullVariants.add(voice+':'+key);
    }
   }
   for(const kind of ['approach','arrive','depart']){
    for(const key of pa({route:r,kind,station:stop.name,headsign:h,side:stop.side}).keys){
     assert.ok(voices[voice].cues[key],`${path.id} / ${stop.name} missing audio:${key}`);entries++;
    }
   }
  }
 }
 console.log(`All ${entries} deployed network announcement cue references and ${fullVariants.size} unique full-phrase/platform variants resolve.`);
}
let total=0;
const bankSummary={};
for (const [id,bank] of Object.entries(voices))bankSummary[id]=Object.keys(bank.cues).length;
for (const bank of Object.values(voices)) {
 for(const [chunk,start,duration] of Object.values(bank.cues)){
  assert.ok(bank.chunks[chunk]);assert.ok(start>=.09&&Number.isFinite(start));assert.ok(duration>.25&&duration<12);
  total++;
 }
}
const stub=createAudio();
assert.equal(await stub.resume(),false);
stub.dispose();assert.equal(await stub.announce({kind:'arrive',station:'Bowdoin'}),false);
console.log(`PASS audio profiles (8064 state combinations), announcement rules, ${total} encoded cues (${Object.entries(bankSummary).map(([id,n])=>id+' '+n).join(', ')}).`);
