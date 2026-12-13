import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {calendarAt,eveningHour,sunDirection} from '../src/sky-boston.js';
import {transferOptions} from '../src/interchanges.js';
import {connectingCalls,connectingLabel} from '../src/connection-board.js';

const read=k=>JSON.parse(readFileSync(new URL('../data/'+k+'.json',import.meta.url)));
const network=read('network'),timetable=read('transit-schedule'),paths=new Map(network.paths.map(p=>[p.id,p]));
const now=Date.parse('2026-12-10T21:28:00Z')/1000;
const path=paths.get('Red-3-0'),stop=path.stops.find(s=>s.id==='70075');
const all=transferOptions(network,path,stop,{sourceSide:-1});
const b=all.find(o=>o.destination==='Boston College');
const c=all.find(o=>o.destination==='Cleveland Circle');
const simulated={paths,timetable,live:false,scheduleNow:now,now};
const real={...simulated,live:true};
const report={id:'north',pathId:b.path.id,updated:now-5,stopId:b.stop.id,d:b.stop.d,status:'STOPPED_AT',speed:0};

test('a live connection board never imports the simulated fleet or a conflicting branch',()=>{
 assert.equal(connectingLabel(b,real),'No fresh report');
 const fleet=[{...report,isScheduled:true},{...report,id:'removed',updated:now-45},{...report,manual:true},
  {...report,id:'wrong',pathId:c.path.id,d:c.stop.d,stopId:c.stop.id}];
 assert.deepEqual(connectingCalls(b,{...real,fleet}),[]);
 assert.equal(connectingLabel(c,{...real,fleet}),'At stop');
 const fresh={...real,fleet:[...fleet,report]};
 assert.equal(connectingLabel(b,fresh),'At stop');
 assert.equal(connectingLabel(b,{...fresh,departed:report}),'No fresh report');
 assert.equal(connectingLabel(b,{...fresh,now:now+40}),'No fresh report');
});

test('the departure board offers a second live train when the first arrives during the walk',()=>{
 const following={...report,id:'following',status:'IN_TRANSIT_TO',speed:8,d:b.stop.d-300};
 const approaching={...real,fleet:[following,report]};
 const entries=connectingCalls(b,approaching);
 assert.deepEqual(entries.map(t=>t.id),['north','following']);
 assert.ok(entries[1].seconds>=37);
 assert.match(connectingLabel(b,approaching),/At stop · Then /);
 assert.match(connectingLabel(b,{...approaching,fleet:[following]}),/^Est. /);
});

test('countdowns advance with the timetable and do not revive a closed train',()=>{
 const [first,next]=connectingCalls(b,simulated);
 assert.ok(first.seconds>0&&next.seconds>first.seconds);
 const at={...simulated,scheduleNow:now+first.seconds+1};
 assert.match(connectingLabel(b,at),/^At stop/);
 assert.equal(connectingCalls(b,{...at,scheduleNow:at.scheduleNow+78})[0].id,next.id);
 assert.equal(connectingCalls(b,{...at,departed:{id:first.id}})[0].id,next.id);
});

test('the sunset ride holds the sun at the Boston horizon through DST and both solstices',()=>{
 const hours=[];
 for(const date of ['2026-01-11','2026-03-08','2026-06-21','2026-11-01','2026-12-21']){
  const cal=calendarAt(Date.parse(date+'T19:00:00Z')/1000);
  const hour=eveningHour(cal,-.6365),sun=sunDirection(hour,cal);
  assert.ok(hour>16&&hour<21);
  assert.ok(Math.abs(Math.asin(sun.y)*180/Math.PI+.6365)<.002);
  assert.ok(sun.x<0);
  hours.push(hour);
 }
 assert.ok(hours[2]-hours[4]>3.5);
});
