import assert from 'node:assert/strict';
import fs from 'node:fs';
import {railAcoustics as mix, announcementCues as pa, createAudio} from '../../src/audio.js';
import {foley,voices} from '../../src/audio-assets.js';

const ranges=['Red','Orange','Blue','Green-B','Green-C','Green-D','Green-E','Mattapan'];
for(const route of ranges){
 for(const view of ['cab','passenger','exterior']){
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
assert.ok(mix({speed:12,tunnel:1,view:'exterior'}).tunnelWet>mix({speed:12,tunnel:1,view:'cab'}).tunnelWet);
assert.deepEqual(pa({route:'Red',kind:'approach',station:'Park Street',side:0}).keys,['approach:Park Street','both','parkElevator','xgreen']);
assert.deepEqual(pa({route:'Green-B',kind:'approach',station:'Park Street',side:0}).keys,['approach:Park Street','both','parkElevatorLight','xred']);
assert.deepEqual(pa({route:'Orange',kind:'depart',station:'Sullivan Square',side:-1}).keys,['next:Sullivan Square','left']);
assert.deepEqual(pa({route:'Blue',kind:'arrive',station:'Wonderland',headsign:'Wonderland'}).keys,['arrive:Wonderland','end']);
assert.deepEqual(pa({route:'Green-E',kind:'arrive',station:'Lechmere',headsign:'Medford/Tufts'}).keys,['arrive:Lechmere','to:Medford/Tufts']);
assert.deepEqual(pa({route:'Mattapan',kind:'approach',station:'Milton'}).keys,[]);
assert.deepEqual(pa({route:'Green-C',kind:'approach',station:'Copley',headsign:'Government Center'}).keys,['approach:Copley']);
assert.deepEqual(pa({route:'Green-C',kind:'approach',station:'Copley',headsign:'Cleveland Circle'}).keys,['approach:Copley','eBranch']);
assert.ok(Object.values(foley).every(s=>typeof s==='string'&&s.length>1000));
const ref=new URL('../../data/network.json',import.meta.url);
if(fs.existsSync(ref)&&voices.light&&voices.pcc){
 const network=JSON.parse(fs.readFileSync(ref,'utf8'));let entries=0;
 for(const path of network.paths){
  const r=path.route, h=path.headsign;
  const voice=r==='Mattapan'?'pcc':r.startsWith('Green')?'light':'rapid';
  for(const stop of path.stops){
   for(const kind of ['approach','arrive','depart']){
    for(const key of pa({route:r,kind,station:stop.name,headsign:h,side:stop.side}).keys){
     assert.ok(voices[voice].cues[key],`${path.id} / ${stop.name} missing audio:${key}`);entries++;
    }
   }
  }
 }
 console.log(`All ${entries} deployed network announcement cue references resolve.`);
}
let total=0;
for (const bank of Object.values(voices)) {
 for(const [chunk,start,duration] of Object.values(bank.cues)){
  assert.ok(bank.chunks[chunk]);assert.ok(start>=.10&&Number.isFinite(start));assert.ok(duration>.25&&duration<12);
  total++;
 }
}
const stub=createAudio();
assert.equal(await stub.resume(),false);
stub.dispose();assert.equal(await stub.announce({kind:'arrive',station:'Bowdoin'}),false);
console.log(`PASS audio profiles (6048 state combinations), announcement rules, ${total} encoded cues.`);
