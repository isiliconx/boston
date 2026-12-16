import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {PARK_GREEN_WALK as W,PARK_GREEN_RAIL as R,PARK_GREEN as P,parkGreenIntersections} from '../src/park-green-layout.js';
const folder=resolve(process.argv[2]),file=pathToFileURL(folder+'/Headway-Boston-Park-Street-Green-Underpass.html').href;
const touch=process.env.TOUCH==='1',reverse=process.env.WEST==='1';
const b=await chromium.launch({executablePath:process.env.CHROME||'/tmp/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
 const p=await b.newPage({offline:true,reducedMotion:'reduce',viewport:touch?{width:390,height:844}:{width:990,height:708},hasTouch:touch,isMobile:touch});
 const errors=[];p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});p.on('console',e=>{if(e.type()==='error'){console.log(e.text());errors.push(e.text());}});
 await p.goto(file+'?qa=1&from='+(reverse?'west':'east'),{timeout:120000});await p.waitForFunction(()=>!!window.parkGreen,{},{timeout:120000});
 const cdp=touch?await p.context().newCDPSession(p):null,bb=touch?await p.locator('[data-key=KeyW]').boundingBox():null;
 const trace=[];
 const go=async (key,ang)=>{
  const [x,s]=W[key];const a=await p.evaluate(()=>window.parkGreen.read());const d=Math.hypot(a.x-x,a.s-s);
  await p.evaluate(([x,s,a])=>window.parkGreen.face(x,s,a),[x,s,ang]);
  if(touch)await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:bb.x+bb.width*.5,y:bb.y+bb.height*.5}]});
  else await p.keyboard.down('w');
  const seg=await p.evaluate(n=>window.parkGreen.go(n),Math.round(d/(1.21/30)));
  if(touch)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.keyboard.up('w');
  trace.push(...seg);const last=seg.at(-1);assert(Math.hypot(last.x-x,last.s-s)<.12,JSON.stringify({key,last,goal:[x,s]}));
 };
 const shot=async(name,target,angle=.03)=>{
  if(touch)return;
  if(target)await p.evaluate(([x,s,a])=>window.parkGreen.face(x,s,a),[...W[target],angle]);
  const c=await p.evaluate(()=>{parkGreen.draw();return document.querySelector('canvas').toDataURL('image/jpeg',.9)});
  writeFileSync(folder+'/'+name+'.jpg',Buffer.from(c.split(',')[1],'base64'));
 };
 const e=['eastSill','eastUpper','eastStairsMid','eastToe','eastTurn'],w=['westSill','westUpper','westStairsMid','westToe','westTurn'];
 const begin=reverse?w:e,end=(reverse?e:w).slice().reverse().slice(1);
 await shot('01-platform'+(reverse?'-west':''),begin[2],-.12);
 for(const [i,k] of begin.entries()){await go(k,i<2?-.3:0);if(i===1)await shot('02-open-stair'+(reverse?'-west':''),begin[3],-.44);if(i===4)await shot('03-passage'+(reverse?'-west':''),'lowerMid',.01)}
 const ray=await p.evaluate(([x,s])=>parkGreen.ray([x,-1.5,s],[0,1,0]),W.lowerMid);
 assert(ray.length&&ray[0][1]<1.1,'no clear demarcation of top from lower passage');
 await go('lowerMid',.01);
 await go(reverse?'eastTurn':'westTurn',.01);
 for(const k of end){await go(k,.10);if(k.endsWith('StairsMid'))await shot('04-up-stair'+(reverse?'-east':''),end.at(-1),.27);}
 await go(reverse?'eastStart':'westAisle',.02);
 if(reverse)await go('track4View',0);else{await go('track1View',0);await go('track2View',0);}
 const labels=trace.map(x=>x.zone).filter((x,i,a)=>!i||x!==a[i-1]);
 assert.deepEqual(labels,reverse?['west-deck','west-stairs','lower','east-stairs','east-deck']:['east-deck','east-stairs','lower','west-stairs','west-deck']);
 assert(Math.max(...trace.map(x=>x.d))<.068);
 for(const t of [8,17,25,40,63,76]){
  await p.evaluate(x=>parkGreen.seek(x),t);
  const {traffic}=await p.evaluate(()=>parkGreen.read());assert(traffic.length>=2);
  for(const v of traffic){assert(Math.abs(R.x(v.track,v.s)-v.x)<1e-9);if(v.door)assert(t>=18&&t<=84);}
 }
 assert.deepEqual(parkGreenIntersections().map(a=>a.id),[2,3,4]);assert.deepEqual(errors,[]);
 const receipt={touch,reverse,ray,samples:trace.length,max:Math.max(...trace.map(a=>a.d)),labels,metrics:await p.evaluate(()=>parkGreen.metrics()),errors};
 writeFileSync(folder+'/checks-'+(reverse?'west':'east')+(touch?'-touch':'')+'.json',JSON.stringify(receipt,null,2));console.log(receipt);
}finally{await b.close()}
