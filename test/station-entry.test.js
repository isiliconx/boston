import {test} from 'node:test';
import assert from 'node:assert/strict';
import network from '../data/network.json' with {type:'json'};
import {stationIndex} from '../src/atlas.js';
import {stationEntries,stationStart} from '../src/station-entry.js';
import {scenario} from '../src/service.js';

test('station picker offers each departure platform once, never a terminal arrival',()=>{
 const stations=stationIndex(network),rows=stations.map(s=>stationEntries(s.variants));
 assert.equal(stations.length,124);
 assert.equal(rows.filter(list=>list.some(o=>o.exits)).length,80);
 assert.equal(rows.flat().length,254);
 for(const [i,list] of rows.entries()){
  assert.ok(list.length,stations[i].name);
  assert.equal(new Set(list.map(o=>o.stop.id)).size,list.length);
  for(const {path,index,stop,exits} of list){
   assert.equal(path.stops[index],stop);assert.ok(index<path.stops.length-1);
   assert.equal(stop.parentId,stations[i].id);assert.ok(exits>=0);
   const v=scenario(path,index);
   assert.equal(v.status,'STOPPED_AT');assert.equal(v.manual,true);
   assert.equal(v.d,stop.d);assert.equal(v.stopId,stop.id);
  }
 }
 const pick=name=>rows[stations.findIndex(s=>s.name===name)];
 assert.ok(pick('Park Street').some(o=>o.path.route==='Red'&&o.exits));
 assert.ok(pick('Park Street').some(o=>o.path.route==='Green-B'&&o.exits));
 assert.ok(pick('Wellington').every(o=>o.paid&&o.exits));
 assert.ok(pick('Coolidge Corner').every(o=>!o.paid&&!o.exits));
});
test('station shortcut respects the actual door window and gives up when the player takes over',()=>{
 const active=Object.freeze({automatic:true,docked:true,commandOpen:true,door:.98});
 assert.equal(stationStart(active,'passenger',false),'alight');
 assert.equal(stationStart({...active,door:.7},'passenger',false),'wait');
 for(const changes of [{live:true},{schedule:true},{automatic:false},{docked:false},{commandOpen:false}]){
  assert.equal(stationStart({...active,...changes},'passenger',false),'cancel');
 }
 assert.equal(stationStart(active,'passenger',true),'cancel');
 assert.equal(stationStart(active,'exterior',false),'cancel');
});
