import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {scenicServiceTime} from '../src/traffic.js';
import {readOccupancy} from '../src/crowding.js';
import {loadSummary,loadDetails,rideLoadContext,drawLoad} from '../src/load-display.js';

const network=JSON.parse(readFileSync(new URL('../data/network.json',import.meta.url)));
const path=network.paths.find(p=>p.id==='Red-3-0'),stop=path.stops.find(s=>s.name==='Park Street');
const now=scenicServiceTime(17),vehicle={id:'test',crowding:readOccupancy({carriages:[
 {label:'1903',occupancy_percentage:0},{label:'1904',occupancy_status:'FEW_SEATS_AVAILABLE'},
 {label:'1905',occupancy_percentage:58},{label:'1906',occupancy_status:'NO_DATA_AVAILABLE'},
]},now)};
const run={path,stop,vehicle,live:true};
const read=(at=now,journey=null)=>loadSummary(rideLoadContext(run,journey,at));

test('a train can have a live position without a current load and can lose that load before its position',()=>{
 const some=read(),a=loadDetails(some);
 assert.equal(some.observed,3);assert.match(a,/3 of 4/);assert.match(a,/No report/);
 assert.match(a,/Few seats/);assert.match(a,/>0%/);assert.match(a,/>58%/);
 assert.equal(read(now+44.99).tag,'Partly live');
 const stale=read(now+45);assert.equal(stale.tag,'Typical · MBTA');
 assert.doesNotMatch(loadDetails(stale),/190[3-6]|58%|reporting/);
 const detached=loadSummary(rideLoadContext({...run,live:false,crowdTime:now},null,now));
 assert.equal(detached.demand.source,'history');assert.equal(detached.sample,null);
 const lost=loadSummary(rideLoadContext({...run,observation:{crowding:null}},null,now));
 assert.equal(lost.observed,0);assert.equal(lost.sample,null);
});
test('the player sees the chosen side of an island, not the train they left',()=>{
 const far={live:true,mode:'live',path,stop,vehicle:{id:'far',crowding:readOccupancy({occupancy_percentage:97},now)}};
 const journey={outside:true,original:true,current:far,island:{selected:false}};
 assert.equal(read(now,journey).tag,'Partly live');
 journey.island.selected=true;
 const picked=read(now,journey);
 assert.equal(picked.context.vehicle.id,'far');assert.equal(picked.word,'Crowded');
 assert.match(loadDetails(picked),/Whole train: 97%/);assert.doesNotMatch(loadDetails(picked),/Car 1903/);
 journey.current={...far,phase:'departing'};assert.equal(read(now,journey),null);
 journey.current=far;journey.transfers={active:true};assert.equal(read(now,journey),null);
 journey.current=null;journey.transfers.active=false;assert.equal(read(now,journey),null);
});
test('the clock follows Boston time in an offline scenic ride',()=>{
 assert.equal(new Date(now*1000).toISOString(),'2026-12-10T22:00:00.000Z');
 const day=loadSummary({...run,vehicle:{manual:true},serviceTime:now,live:false});
 const late=loadSummary({...run,vehicle:{manual:true},serviceTime:scenicServiceTime(23),live:false});
 assert.equal(day.demand.historical.hour,17);assert.equal(late.demand.historical.hour,23);
 assert.ok(day.demand.historical.board>late.demand.historical.board);
});
test('a live train label cannot write markup into the carriage list or route label',()=>{
 const x={...run,path:{...path,headsign:'<a>unsafe'},vehicle:{crowding:readOccupancy({carriages:[{label:'<img onerror=a>',occupancy_percentage:25}]},now)},now};
 const html=loadDetails(loadSummary(x));
 assert.doesNotMatch(html,/<img|<a>/);assert.match(html,/&lt;img/);assert.match(html,/&lt;a&gt;/);
});
test('load strip is labeled, updates its source, and disappears while no train is selected',()=>{
 const el={attrs:{},setAttribute(k,v){this.attrs[k]=v}};
 drawLoad(el,read());assert.equal(el.hidden,false);assert.match(el.attrs['aria-label'],/Partly live/);
 drawLoad(el,read(now+50));assert.doesNotMatch(el.innerHTML,/live/);
 assert.match(el.attrs['aria-label'],/Typical/);drawLoad(el,null);assert.equal(el.hidden,true);
});
