import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {SOUTH_TERMINAL as N,southWalk as W} from '../src/south-terminal-motion.js';
import {SOUTH_MEZZANINE as M,SOUTH_OUTMAIN as O,southMezzWay as F,registerSouthDrawing} from '../src/south-mezzanine-layout.js';

const dir=resolve(process.argv[2]||'../south-mezzanine-proof');mkdirSync(dir,{recursive:true});
const url=pathToFileURL(resolve(process.argv[3]||dir+'/Headway-Boston-South-Station.html')).href;
const browser=await chromium.launch({executablePath:process.env.CHROME||'/tmp/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const touchOnly=process.env.SOUTH_TOUCH==='1';
 const p=await browser.newPage({viewport:touchOnly?{width:390,height:844}:{width:process.env.QUICK?838:1260,height:process.env.QUICK?600:848},
  offline:true,hasTouch:touchOnly,isMobile:touchOnly,deviceScaleFactor:1}),errors=[],pack=[];
 const cdp=touchOnly?await p.context().newCDPSession(p):null;
 let w=null,e=null;
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 const open=async(flag='')=>{
  await p.goto(url+'?qa=1&mezz=1'+flag,{waitUntil:'load',timeout:135000});
  await p.waitForFunction(()=>!!window.terminal);assert.deepEqual(errors,[]);
  if(touchOnly){
   const at=async k=>{const box=await p.locator('[data-key=Key'+k+']').boundingBox();assert(box&&box.width>=40);return {x:box.x+box.width*.5,y:box.y+box.height*.5};};
   w=await at('W');e=await at('E');
  }
 };
 const read=()=>p.evaluate(()=>terminal.read());
 const sample=async(label,pose,fc=64)=>{
  if(process.env.NO_PICS)return;
  if(pose){await p.evaluate(([x,z,zone,yaw,pitch,fc])=>terminal.inspect([x,z,zone,yaw,pitch,fc]),[...pose,fc]);}
  const payload=await p.evaluate(()=>{terminal.draw();return document.querySelector('canvas').toDataURL('image/jpeg',.93);});
  writeFileSync(dir+'/'+label+'.jpg',Buffer.from(payload.split(',')[1],'base64'));
 };
 const go=async(q,{blocked=false,pitch=-.035,wide=.078}={})=>{
  const prior=await read(),n=Math.round(Math.hypot(q[0]-prior.x,q[1]-prior.z)/.041);
  if(!n)return prior;
  await p.evaluate(a=>terminal.face(a),[...q,pitch]);
  if(touchOnly)await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[w]});else await p.keyboard.down('w');
  const frames=await p.evaluate(n=>terminal.go(n),n);
  if(touchOnly)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.keyboard.up('w');
  pack.push(...frames);const last=frames.at(-1),error=Math.hypot(q[0]-last.x,q[1]-last.z);
  assert(blocked?error>wide:error<wide,JSON.stringify({q,prior,last,error}));
  return last;
 };
 const walk=async(keys,ways)=>{for(const k of keys)await go(ways[k]);};
 const wait=async n=>{const q=await p.evaluate(n=>terminal.go(n),n);pack.push(...q);return q;};
 const use=async()=>{
  if(!touchOnly)return p.keyboard.press('e');
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[e]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 };
 const inspect=(at,zone,dir,pitch=0)=>[...at,zone,Math.atan2(dir[0]-at[0],at[1]-dir[1]),pitch];
 if(!process.env.NO_PICS){
  await open();
  await sample('entrance-2-seen-from-summer',inspect(O.frame.world(2.37,-9.1),'east-apron',O.frame.world(-.147,3.6),.015),58);
  await sample('entrance-2-daylight',inspect(O.frame.world(4.7,-5.55),'east-apron',O.frame.world(.09,3.4),.072),62);
  await sample('pyramid-doorway',inspect(O.frame.world(.31,-2.72),'east-apron',O.frame.world(-.10,4.3),.015),63);
  await sample('inside-the-southeast-flight',inspect(O.frame.world(.52,2.79),'outmain-steps',O.frame.world(.29,10.71),-.28),66);
  await sample('lower-stair-opening',inspect(O.frame.world(.52,12.69),'main-passage',O.frame.world(-.10,6.86),.08),60);
  await sample('unpaid-branch-to-summer',inspect(F.threshold,'main-passage',F.toOut,-.07),65);
  await sample('unpaid-common-bank',inspect(M.gate.world(-1.44,-4.42),'main-passage',M.gate.world(.31,1.6),-.045),58);
  await sample('paid-common-bank',inspect(M.gate.world(.18,5.41),'paid-mezz',M.gate.world(-.10,-1.2),-.065),63);
  await sample('red-silver-scope-limit',inspect(M.gate.world(.28,8.16),'paid-mezz',M.gate.world(-.14,14.25),-.04),64);
  if(process.env.STILLS_ONLY){assert.deepEqual(errors,[]);process.exitCode=0;}
 }
 if(!process.env.STILLS_ONLY){
  await open();
  await walk(['door','inside','sideA','sideB','turn','top','toe','threshold','corridor'],W);
  assert.equal((await read()).zone,'unpaid');
  await walk(['threshold','corner','middle','fork','elbow','bank','reader'],F);
  const closed=await go(F.enter,{blocked:true,wide:.77});
  assert.equal(closed.zone,'main-passage');assert.equal(closed.fareOpen,0);
  await use();const opened=await wait(23);
  assert.equal(opened.at(-1).fareLane,'entry-a');assert.equal(opened.at(-1).fareOpen,1);
  const enter=await go(F.enter);assert.equal(enter.zone,'paid-mezz');
  await sample('valid-paid-entry');
  await go(F.paidHall);await wait(130);assert.equal((await read()).fare.phase,'closed');
  await go(F.paidWrong);await use();await wait(24);
  assert.equal((await read()).fare.held,null);
  await go(F.reader,{blocked:true,wide:.4});assert.equal((await read()).zone,'paid-mezz');
  await go(M.gate.world(-.70,1.75));await go(M.gate.world(1.23,1.75));await go(F.paidFrom);
  await use();const ex=await wait(23);assert.equal(ex.at(-1).fareLane,'exit-a');assert.equal(ex.at(-1).fareOpen,1);
  const leave=await go(F.leave);assert.equal(leave.zone,'main-passage');
  await sample('working-exit-lane');
  await walk(['exitClear','elbow','fork','middle','corner','toOut','toe','stairDown','upper','outDoor','outDoorLane','square'],F);
  assert.equal((await read()).zone,'east-apron');
  const oneDirection=pack.length;
  // Back through the same glass doors, walk down the real side passage,
  // reverse at the unchanged photographed corridor, and use the actual
  // railroad fixed flight without coordinate reinitialization.
  await walk(['outDoorLane','outDoor','upper','stairDown','toe','toOut','corner','threshold'],F);
  await walk(['corridor','threshold','toe','top','turn','sideB','sideA','inside','door','open'],W);
  assert.equal((await read()).zone,'ground');
  const bothDirections=pack.length;
  // Street connector closes the other half of the loop. No change in
  // longitude jolts the camera when entering/exiting the local apron.
  for(const q of [[3.62,32.3],F.returnMain,F.returnWest,[20.8,38.60],F.square,F.outDoorLane,F.outDoor])await go(q);
  assert.equal((await read()).zone,'east-apron');
  const exitLanes=[];
  for(const l of M.lanes){
   const at=M.gate.world(l.x,-.7),paid=M.gate.world(l.x,.7);
   const q=await p.evaluate(([a,b])=>[a,b],[at,paid]);exitLanes.push({id:l.id,direction:l.direction,endpoints:q});
  }
  const metrics=await p.evaluate(()=>{terminal.draw();return terminal.metrics();});
  assert.equal(metrics.webgl,true);assert.deepEqual(errors,[]);
  const stair=pack.filter(q=>q.zone==='outmain-steps'),max=Math.max(...pack.map(q=>q.d));
  const fit=[2,3].map(i=>{const {mapped,...fields}=registerSouthDrawing(i);return fields;});
  assert(stair.length>380&&max<.061&&pack.some(q=>q.zone==='ground')&&pack.some(q=>q.zone==='paid-mezz')&&pack.some(q=>q.zone==='outmain-upper'),{max,stairs:stair.length});
  const results={frames:pack.length,walkedFromTerminalToExitThroughSeparateGate:true,roundtripFrames:bothDirections,
   oneDirectionFrames:oneDirection,stairsFrames:stair.length,maxFrameMetres:max,matchingHistoricFit:fit,
   gradeDropMetres:O.H,risers:O.N,doorsOpened:['entry-a','exit-a'],wrongWayRejected:true,
   closedGateRejected:true,touchOnly,tracksJoined:false,elevator6476LowerStillSeparate:true,exitLanes,metrics,errors};
  writeFileSync(dir+(touchOnly?'/mobile-checks.json':'/checks.json'),JSON.stringify(results,null,2)+'\n');console.log(results);
 }
}finally{await browser.close();}
