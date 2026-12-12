import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {tours} from '../src/tours.js';
import {trainLabel,scenario} from '../src/service.js';
import {chooseFleet,FLEET} from '../src/trainSpec.js';

const {paths}=JSON.parse(readFileSync(new URL('../data/network.json',import.meta.url)));
test('each scenic ride resolves to a real itinerary and an individual in-engine thumbnail',()=>{
 const names=new Set(),images=new Set(),routes=new Set(),views=new Set();
 for(const t of tours){
  const path=paths.find(p=>p.id===t.id);
  assert.ok(path,t.id);
  assert.ok(Boolean(t.at)!==Number.isFinite(t.d));
  const stop=t.at?path.stops.findIndex(s=>s.name===t.at):0;
  assert.ok(stop>=0&&stop<path.stops.length-1,t.name);
  if(!t.at)assert.ok(t.d>=0&&t.d<path.stops.at(-1).d&&t.speed>0);
  if(t.mode==='drive')assert.equal(t.view,'cab');
  const v=scenario(path,stop),variant=chooseFleet(path.route,trainLabel(v),t.fleet);
  assert.ok(FLEET[variant]);
  if(t.fleet)assert.equal(variant,t.fleet);
  assert.ok(t.hour>=0&&t.hour<24&&['clear','clouds','rain','snow'].includes(t.weather));
  const bytes=readFileSync(new URL('../assets/previews/'+t.poster+'.webp',import.meta.url));
  assert.ok(bytes.length>12000&&bytes.length<180000);
  assert.equal(bytes.toString('ascii',0,4),'RIFF');
  assert.equal(bytes.toString('ascii',8,12),'WEBP');
  images.add(createHash('sha256').update(bytes).digest('hex'));
  routes.add(path.route);views.add(t.view);names.add(t.name);
 }
 assert.equal(images.size,tours.length);assert.equal(names.size,tours.length);
 assert.deepEqual([...views].sort(),['cab','exterior','passenger']);
 assert.deepEqual([...routes].sort(),['Blue','Green-B','Green-C','Green-D','Green-E','Mattapan','Orange','Red']);
});
