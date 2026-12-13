import assert from 'node:assert/strict';
import {test} from 'node:test';
import network from '../data/network.json' with {type:'json'};
import {stationVisits} from '../src/station-visits.js';
import {visitProfile} from '../src/visit-profile.js';
import {passengerPath} from '../src/farehall-people.js';

const layouts=new Map();
for(const path of network.paths)for(const s of path.stops)for(const o of stationVisits(path,s)){
 const p=visitProfile(o);
 layouts.set([p.paid,p.room,p.wide,p.glx].join('/'),p);
}

test('ticket hall pedestrians walk to actual fixtures, come to rest and turn without wrapping through walls',t=>{
 let steps=0,min=Infinity,max=0;
 for(const p of layouts.values()){
  const paths=Array.from({length:p.wide?3:2},(_,i)=>passengerPath(p,i));
  const envelopes=[];
  for(const [j,path] of paths.entries()){
   let previous=path.at(0),stop=false,walk=false,atKiosk=false,atMap=false;
   const lane=[];
   for(let i=1;i<=810;i++){
    const dt=path.period/810,now=path.at(i*dt);
    const {x,s,yaw,speed}=now;
    const v=Math.hypot(x-previous.x,s-previous.s)/dt;
    const spin=Math.abs(Math.atan2(Math.sin(yaw-previous.yaw),Math.cos(yaw-previous.yaw)))/dt;
    assert.ok(v<=1.33&&spin<5.28,[p.id,j,i,v,spin]);
    assert.ok(Math.abs(speed-v)<.13);
    assert.ok(Math.abs(x)<p.room-.61&&s>p.gate+2.15&&s<p.rear-.8);
    if(p.paid){
     const post=Math.hypot(Math.abs(x)-(p.room-1.212),s-(p.gate+2.47));
     assert.ok(post>.70);
     if(x<-p.room+2.56)assert.ok(s<p.rear-1.75);
     if(Math.abs(x+p.room-2.034)<.001&&s>p.rear-1.8&&speed===0)atKiosk=true;
     if(Math.abs(x-p.room+1.584)<.02&&s>p.rear-1.11&&speed===0)atMap=true;
    }
    if(v<.002)stop=true;if(v>.90)walk=true;
    if(i%14===0)lane.push(now);
    previous=now;max=Math.max(max,v);steps++;
   }
   assert.ok(stop&&walk);
   if(p.paid&&j===0)assert.ok(atKiosk);
   if(p.paid&&j===1)assert.ok(atMap);
   // Compare every sampled phase with every other phase, not merely a
   // simultaneous lap at one fixed start time.
   for(const other of envelopes)for(const a of lane)for(const b of other)
    min=Math.min(min,Math.hypot(a.x-b.x,a.s-b.s));
   envelopes.push(lane);
  }
 }
 t.diagnostic(steps+' samples; minimum centre gap '+min.toFixed(2)+' m; peak '+max.toFixed(2)+' m/s');
 assert.ok(min>.90);
});
