import test from 'node:test';
import assert from 'node:assert/strict';
import network from '../data/network.json' with {type:'json'};
import timetable from '../data/transit-schedule.json' with {type:'json'};
import {scenicServiceTime} from '../src/traffic.js';
import {scheduledFleet} from '../src/transit.js';

// The browser supplies the thumbnail catalogue at build time. No DOM or
// rendering is needed to sample the journey clock itself.
globalThis.PREVIEW_ASSETS={};
const {Journey}=await import('../src/journey.js');
delete globalThis.PREVIEW_ASSETS;

test('clock in a scenic ride stays on the same dispatch even across pause, alight, skip or map refresh',()=>{
 const base=scenicServiceTime(16)+26*60;
 const t={g:{run:{live:false},network,timetable,
  getFleet(){throw Error('A simulated ride consulted the wall clock')},
  platformInputs(){throw Error('A simulated ride consulted live observations')}},
  live:false,outside:false,elapsed:0,scheduleNow:base};
 const now=()=>Journey.prototype.environment.call(t);
 const initial=now();
 assert.equal(initial.source,'schedule');assert.ok(initial.fleet.length>0);
 assert.ok(initial.fleet.every(v=>v.isScheduled&&v.sampledAt===base));
 const next=now();assert.equal(initial.fleet,next.fleet);
 t.outside=true;t.elapsed=.47;t.scheduleNow+=t.elapsed;
 assert.equal(initial.fleet,now().fleet);
 assert.equal(now().scheduleNow,t.scheduleNow);
 t.scheduleNow+=722.5;
 const end=now();assert.notEqual(initial.fleet,end.fleet);
 assert.deepEqual(end.fleet,scheduledFleet(network,timetable,t.scheduleNow).vehicles);
 t.outside=false;t.g.run.schedule={day:'20261210'};
 assert.equal(now().fleet,end.fleet);
});
test('the journey clock does not substitute a schedule for missing live trains',()=>{
 const data=[{id:'live-1'}],atStop=[];
 const t={live:true,outside:false,elapsed:2,scheduleNow:10000,
  g:{run:{live:true},getFleet:()=>data,platformInputs:()=>({fleet:atStop})}};
 const env=()=>Journey.prototype.environment.call(t);
 assert.equal(env().source,'live');assert.equal(env().scheduleNow,null);assert.equal(env().fleet,data);
 t.outside=true;assert.equal(env().fleet,atStop);
});
