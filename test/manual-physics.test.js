import assert from 'node:assert/strict';
import test from 'node:test';
import {Driver} from '../src/driver.js';
import {MPH,Run} from '../src/service.js';
import {manualMotion} from '../src/physics.js';

const path={id:'manual-physics-fixture',route:'Red',direction:0,length:6000,headsign:'Far berth',
 sections:[{start:0,end:6000,type:'surface'}],stops:[{id:'origin',name:'Origin',d:0,side:1},
 {id:'far',name:'Far berth',d:5998,side:1}]};
function cab(slope=0,speed=0,live=false){
 const vehicle={id:'fixture-train',pathId:path.id,route:'Red',manual:!live,d:400,
  updated:Date.now()/1000,status:'IN_TRANSIT_TO',speed,stopId:'far',crowding:{label:'fixture'}};
 const run=new Run(path,{pitch:()=>Math.atan(slope),curve:()=>0},vehicle,live?'ride':'drive');
 return {run,driver:new Driver(run),vehicle};
}
function play(run,duration,frames=[1/60]){
 let s=0,i=0;
 while(s<duration-1e-10){
  // Drive mode uses no more than .4 s of a single frame's elapsed time;
  // compare the same played time, including natural dropped-frame chunks.
  const dt=Math.min(.4,frames[i++%frames.length],duration-s);
  run.advance(dt);s+=dt;
 }
}

test('coast removes powered acceleration but keeps correctly signed gravity',()=>{
 for(const [slope,coastingAccel] of [[0,-1],[-.04,1],[.04,-1]]){
  const {run,driver}=cab(slope);
  assert.ok(driver.lever(4));
  play(run,6);
  const speed=run.speed;
  assert.ok(speed>3);
  assert.ok(driver.command('coast'));
  play(run,.1);
  assert.equal(run.lever,0);
  assert.equal(Math.sign(run.speed-speed),coastingAccel);
  assert.ok(run.a<.4,'coasting never retains the uphill/downhill motor force');
 }
});

test('manual pull, neutral and emergency stop agree across native frame rates and dropouts',()=>{
 const patterns=[[1/20],[1/30],[1/60],[1/144],[.016,.38,.05,.11,.22,1/30,.016]];
 const readings=patterns.map(pattern=>{
  const {run,driver}=cab();
  assert.ok(driver.lever(4));play(run,6,pattern);
  const peak=run.speed;
  assert.ok(driver.command('coast'));play(run,3,pattern);
  const settled=run.speed,brakeD=run.d;
  assert.ok(driver.command('emergency'));play(run,8,pattern);
  assert.equal(run.speed,0);assert.equal(run.lever,-5);assert.ok(driver.eb);
  return [peak,settled,run.d-brakeD];
 });
 for(const reading of readings.slice(1)){
  for(let i=0;i<3;i++)assert.ok(Math.abs(reading[i]-readings[0][i])<.006,
   'different frame partition moved speed or stopping point: '+reading);
 }
});

test('hard speed cap reports actual zero acceleration, and a brake command can leave the cap',()=>{
 const {run,driver}=cab(-.036);
 assert.ok(driver.lever(4));play(run,68,[1/20]);
 assert.ok(Math.abs(run.speed-55/MPH)<1e-8);
 assert.equal(run.a,0);assert.equal(run.braking,false);
 const n=run.speed;
 assert.ok(driver.command('emergency'));play(run,.4,[.21,.13,1/60]);
 assert.ok(run.speed<n-.15);assert.ok(run.braking);
});

test('a stop partway through a step conserves the stopping point instead of rolling for a whole frame',()=>{
 // Below the drag threshold, a pre-applied B4 is a constant 1.32 m/s².
 const result=manualMotion({speed:.012,effort:-1.32,notch:-4,traction:1,brake:1.32,grade:0,
  jerk:1.07,cap:24,dt:.05});
 assert.equal(result.speed,0);
 assert.ok(Math.abs(result.distance-.012**2/(2*1.32))<1e-8);
});

test('manual hold never rolls a stationary train or interferes with live observations or door interlocks',()=>{
 const {run,driver,vehicle}=cab(-.044,0,true);
 assert.ok(run.live);
 assert.equal(driver.command('emergency'),false);
 const obs=run.observation;
 assert.ok(obs.crowding);
 run.takeControl();
 assert.equal(run.speed,0);assert.equal(run.live,false);
 run.observe({...vehicle,updated:vehicle.updated+3,d:500,speed:10});
 assert.equal(run.observation,obs);
 const before=run.d;
 play(run,3,[.06,.23,1/20]);assert.equal(run.d,before);
 run.commandOpen=true;run.door=.60;
 assert.equal(driver.command('power'),false);
 assert.ok(driver.command('emergency'));play(run,.7);
 assert.equal(run.d,before);assert.equal(run.speed,0);
 assert.equal(run.lever,-5);assert.ok(driver.eb);
 run.handBack();assert.ok(!run.live&&run.automatic);
});
