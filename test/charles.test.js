import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createFrame,sectionAt} from '../src/geometry.js';
import {charlesLayout,CANOPY_HALF,CHARLES_MASTS,charlesLux} from '../src/charles-layout.js';
import {platformNavigation} from '../src/station-navigation.js';

const {paths}=JSON.parse(readFileSync(new URL('../data/network.json',import.meta.url)));

test('Charles/MGH keeps both Esplanade help bays open; no bench, column or poster in front',()=>{
 const ids=new Set();
 for(const path of paths.filter(p=>p.route==='Red')){
  const stop=path.stops.find(s=>s.name==='Charles/MGH');
  if(!stop)continue;
  const frame=createFrame(path),type=sectionAt(path,stop.d).type;
  const nav=platformNavigation({route:path.route,stop,frame,type});
  ids.add(path.id);
  for(const side of [1,-1]){
   const {bays}=charlesLayout(stop.d,side),obs=nav.obstructions.filter(v=>v.side===side);
   const exits=bays.filter(q=>q.exit);
   assert.equal(exits.length,2);
   assert.equal(obs.filter(v=>v.kind==='assistance cabinet').length,2);
   assert.equal(obs.filter(v=>v.kind==='canopy column').length,0);
   for(const e of exits){
    assert.ok(!e.seat&&!e.display&&!e.bin);
    assert.equal(Math.sign(e.ic-e.d),e.exit);
    assert.ok(obs.filter(v=>['bench','bin'].includes(v.kind)).every(v=>v.maxD<e.d-2.55||v.minD>e.d+2.55));
    const which=side===1?1:'opposite';
    const a=nav.sample(e.ic,which),face=a.back-side*.62;
    assert.equal(nav.canStand(e.ic,face,{side:which}),false);
    assert.ok(nav.canStand(e.ic,a.back-side*1.18,{side:which}));
   }
  }
  const center=nav.sample(stop.d);
  assert.ok(center.width>nav.sample(stop.d+CANOPY_HALF+7).width+.9);
  for(let d=nav.start+.39;d<nav.end-.39;d+=.35){
   const {edge,width}=nav.sample(d);
   assert.ok(width>2.36&&width<3.66);
   for(const t of [.50,1.17,1.64])assert.ok(nav.canStand(d,edge+t,{radius:.26}),path.id+' lane '+t+' at '+d);
  }
 }
 assert.ok(ids.size>=4);
});

test('Charles platform light is continuous at both exits and follows the actual masts',()=>{
 const layout=charlesLayout(0,1);
 for(const d of layout.rails){
  assert.ok(CHARLES_MASTS.some(m=>Math.abs(Math.abs(d)-m-CANOPY_HALF)<1e-7));
  const here=charlesLux(d,1.54),between=charlesLux(d-Math.sign(d)*4.4,1.54);
  assert.ok(here[1]>between[1]*1.55);
  assert.deepEqual(here,charlesLux(-d,1.54));
 }
 const mid=charlesLux(0,1.5);
 assert.ok(mid[0]>mid[2]*1.18);
 for(const x of [.29,1.5,2.4]){
  let last=charlesLux(-67,x);
  for(let d=-66.95;d<67;d+=.05){
   const sample=charlesLux(d,x);
   sample.forEach((channel,i)=>{
    assert.ok(channel>.20&&channel<1.28);
    assert.ok(Math.abs(channel-last[i])<.023);
   });
   last=sample;
  }
 }
});
