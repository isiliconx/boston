import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMetricFrame} from '../src/geometry.js';
import {Run,scenario} from '../src/service.js';
import {Driver,cabKeys,notch} from '../src/driver.js';
const data=k=>JSON.parse(readFileSync(new URL('../data/'+k+'.json',import.meta.url)));
const paths=data('network').paths,terrain=data('city-terrain'),alignment=data('transit-rail');
function setup(route='Red',pick=()=>true){
 const path=paths.find(p=>p.primary&&p.route===route&&p.stops.slice(0,-1).some(pick));
 const index=path.stops.findIndex(pick),frame=createMetricFrame(path,terrain,alignment);
 const voices=[],actions=[],warnings=[];
 const r=new Run(path,frame,scenario(path,index),'drive',e=>voices.push(e));
 const d=new Driver(r,{sound:e=>actions.push(e),notice:m=>warnings.push(m),announce:e=>voices.push(e)});
 const tick=(seconds,wet=0)=>{for(let i=0;i<Math.round(seconds*20);i++){r.advance(.05);d.advance(r.clock,wet)}};
 const openAndLeave=()=>{tick(2);assert.ok(d.command('shut'));tick(2);assert.ok(!r.interlock)};
 return {r,d,tick,voices,actions,warnings,openAndLeave};
}
test('A driver cannot apply power while doors move. Only a stopped platform side opens.',()=>{
 for(const side of [-1,1,0]){
  const {r,d,tick,warnings}=setup('Red',s=>s.side===side);
  const at=r.stop;
  assert.ok(!d.command('power'));assert.ok(!d.command('shut'));tick(2);
  assert.ok(d.command('door'));assert.ok(!d.command('power'));
  tick(2);
  assert.equal(r.interlock,false);
  if(side){assert.ok(!d.command(side>0?'left':'right'));assert.ok(warnings.at(-1).includes('No platform'))}
  assert.ok(d.command(side>0?'right':'left'));assert.equal(r.stop,at);
  assert.equal(r.side,side>0?1:-1);assert.equal(r.served,0);
  if(!side){assert.ok(d.command('right'));assert.equal(r.side,0)}
  tick(2);assert.ok(d.command('shut'));tick(2);
  assert.ok(d.command('power'));tick(2);
  assert.ok(r.speed>.25);assert.ok(!d.command('door'));
  d.lever(-4);tick(5);
  assert.equal(r.speed,0);assert.equal(r.lever,-4);
 }
});
test('Actual live observations are not driveable in place. Taking over detaches the simulator.',()=>{
 const {r,d}=setup();r.mode='ride';r.live=true;
 const before=JSON.stringify(r.vehicle);
 for(const key of [...Object.values(cabKeys),'power','door','emergency'])assert.ok(!d.command(key));
 assert.ok(r.live&&r.automatic);r.takeControl();
 assert.ok(!r.live&&!r.automatic);d.command('headlamps');d.command('cabLamp');
 assert.equal(JSON.stringify(r.vehicle),before);
});
test('Neutral prevents power and emergency remains latched until standstill and a deliberate reset',()=>{
 const {r,d,tick,openAndLeave}=setup();openAndLeave();
 assert.ok(d.command('enable'));assert.equal(d.gear,'N');
 assert.ok(!d.lever(4));assert.ok(d.command('enable'));assert.ok(d.lever(4));
 tick(6);assert.ok(!d.command('enable'));assert.ok(r.speed>3);
 for(let i=0;i<20;i++)d.command('brake');
 assert.equal(r.lever,-4);assert.ok(!d.eb);
 assert.ok(d.command('emergency'));assert.equal(notch(r.lever),'EB');assert.ok(!d.command('emergency'));
 assert.ok(!d.command('coast'));tick(1);assert.ok(d.pressure>58);
 tick(7);assert.equal(r.speed,0);assert.ok(!d.command('power'));
 assert.ok(d.command('emergency'));assert.equal(r.lever,0);assert.ok(!d.eb);
 assert.ok(d.command('power'));tick(2);assert.ok(r.speed>.2);
 assert.ok(Number.isFinite(d.reservoir)&&d.reservoir>=80&&d.reservoir<=112);
});
test('Heavy-rail horn releases on blur; trolleys ring once. Repeating the PA emits a route-aware cue.',()=>{
 for(const route of ['Red','Orange','Blue','Green-B','Green-C','Green-D','Green-E','Mattapan']){
  const {d,r,actions,voices}=setup(route);
  d.command('signal');d.release();
  if(r.light)assert.deepEqual(actions.map(e=>e.kind),['bell']);
  else assert.deepEqual(actions.map(e=>[e.kind,e.on]),[['horn',true],['horn',false]]);
  d.command('announce');assert.equal(voices.at(-1).station,r.stop.name);assert.equal(voices.at(-1).route,route);
  assert.equal(voices.at(-1).side,r.stop.side);
  d.command('signal');d.clear();assert.equal(d.held,false);
 }
});
test('Wipers follow rain in Auto, sweep under On and return to rest under Off. Lamps, light and screen cycle.',()=>{
 const {d,tick}=setup();
 tick(1);assert.equal(d.motion,0);tick(.65,1);assert.ok(d.motion>.8);assert.ok(d.swept>.6);
 d.command('wipers');assert.equal(d.wiperMode,'On');tick(.7);assert.ok(d.motion>.01);
 d.command('wipers');tick(3,1);assert.equal(d.wiperMode,'Off');assert.equal(d.motion,0);
 tick(5,1);assert.equal(d.swept,0);
 for(const v of [0,.26,1]){d.command('headlamps');assert.equal(d.lamp,v)}
 for(const k of ['cabLamp','desk','display'])d.command(k);
 assert.ok(d.cabLamp&&d.focus&&d.page);d.resetAuto();assert.ok(!d.focus);
});

test('a rain sweep clears only the path already covered, holds on the return stroke and slowly wets at rest',()=>{
 const {d,tick}=setup();
 tick(.25,1);
 assert(d.motion>0&&d.motion<.5&&d.wipeExtent===d.motion&&d.swept===1);
 tick(.68,1);
 assert(d.motion<1&&d.wipeExtent===1);
 d.command('wipers');d.command('wipers');
 tick(1.2,1);
 assert(d.motion===0&&d.wipeExtent===1&&d.swept>0&&d.swept<1);
 tick(5,1);
 assert(d.wipeExtent===0&&d.swept===0);
 d.command('wipers');tick(.15,1);
 assert(d.wipeExtent>0&&d.wipeExtent<.5);
});
