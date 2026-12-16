import {chromium} from 'playwright';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {southDeweyWay as D,southDeweySurface,southDeweyWalkable} from '../src/south-dewey-walk.js';
import {SOUTH_OUTMAIN as O,SOUTH_MEZZANINE as M} from '../src/south-mezzanine-layout.js';
import {southWalk as W} from '../src/south-terminal-motion.js';

const out=resolve(process.argv[2]||'../south-dewey-proof');mkdirSync(out,{recursive:true});
const src=pathToFileURL(resolve(process.argv[3]||out+'/Headway-Boston-South-Station.html')).href;
const chrome=process.env.CHROME||'/tmp/chromium';
const b=await chromium.launch({executablePath:chrome,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const mobile=process.env.SOUTH_TOUCH==='1',small=process.env.QUICK==='1';
 const p=await b.newPage({viewport:mobile?{width:390,height:844}:small?{width:858,height:625}:{width:1280,height:910},
  offline:true,hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce',deviceScaleFactor:1}),errors=[],all=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 const cdp=mobile?await p.context().newCDPSession(p):null;
 let Wbutton=null;
 const open=async(g='')=>{
  await p.goto(src+'?qa=1&mezz=1&dewey=1'+g,{waitUntil:'load',timeout:135000});
  await p.waitForFunction(()=>!!window.terminal,{},{timeout:115000});assert.deepEqual(errors,[]);
  if(mobile){const q=await p.locator('[data-key=KeyW]').boundingBox();assert(q);Wbutton={x:q.x+q.width*.5,y:q.y+q.height*.5};}
 };
 const read=()=>p.evaluate(()=>terminal.read());
 const image=async(name,pos)=>{
  if(process.env.NO_PICS)return;
  if(pos)await p.evaluate(a=>terminal.inspect(a),pos);const q=await p.evaluate(()=>{terminal.draw();return document.querySelector('canvas').toDataURL('image/jpeg',.93);});
  writeFileSync(out+'/'+name+'.jpg',Buffer.from(q.split(',')[1],'base64'));
 };
 const view=(at,zone,look,pitch=0,fc=60)=>[...at,zone,Math.atan2(look[0]-at[0],at[1]-look[1]),pitch,fc];
 await open();
 if(!process.env.NO_PICS){
  const door=[...W.open],fed=D.fed;
  const at1=[D.terminalSummer[2][0],D.terminalSummer[2][1]];
  await image('01-entrance-2-morning',view(O.frame.world(5.43,-5.33),'east-apron',O.frame.world(-.097,3.27),.059,60));
  await image('02-terminal-approach',view(D.terminalApron,'dewey-surface',D.terminalSummer[2],-.018,58));
  await image('03-summer-crossing-refuge',view(at1,'dewey-surface',D.fed,.029,62));
  await image('04-reserve-looking-back',view(fed,'dewey-surface',door,.085,61));
  await image('05-second-crossing',view(D.northAtlantic[0],'dewey-surface',D.dewey,-.015,61));
  await image('06-dewey-look-back',view(D.turnDewey,'dewey-surface',door,.083,56));
  await image('07-dewey-plaza-walk',view(D.parkView,'dewey-surface',[15.22,120.59],.021,59));
  await image('08-open-grove',view(D.grove,'dewey-surface',[38.83,123.21],.018,63));
  await open('&night=1');await image('09-dewey-dusk',view(D.turnDewey,'dewey-surface',door,.052,57));
  await open();
 }
 if(!process.env.STILLS_ONLY){
  const streetPoints=[[4.5,37.81],[6.1,38.50],D.terminalApron,D.terminalReady],
        route1=[...D.terminalSummer,D.fed,D.reserveOverlook,D.northReady,...D.northAtlantic,D.dewey,D.turnDewey,D.parkView,D.grove,D.groveLink,D.parkWalk,D.groveLook],
        west=[D.southBranch,...D.terminalAtlantic,D.financialTurn,D.financialFill,...D.financialSummer,D.greenwayRamp,D.dewey,D.turnDewey];
  const active=process.env.DEWEY_WEST?west:route1,corner=process.env.DEWEY_WEST?'financial':'reserve';
  async function go(a,{blocked=false,limit=.076}={}){
   const prior=await read(),d=Math.hypot(prior.x-a[0],prior.z-a[1]),frames=Math.round(d/.041);if(!frames)return prior;
   await p.evaluate(a=>terminal.face(a),[...a,-.025]);
   if(mobile)await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[Wbutton]});else await p.keyboard.down('w');
   const trace=await p.evaluate(n=>terminal.go(n),frames);all.push(...trace);
   if(mobile)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.keyboard.up('w');
   const x=trace.at(-1);assert(x);assert(blocked?Math.hypot(x.x-a[0],x.z-a[1])>limit:Math.hypot(x.x-a[0],x.z-a[1])<limit,JSON.stringify({a,x,prior}));
   return x;
  }
  for(const it of [...streetPoints,...active])await go(it);
  const labels=all.map(x=>x.zone==='dewey-surface'?southDeweySurface(x.x,x.z):x.zone)
   .filter((v,i,a)=>i===0||v!==a[i-1]);
  assert(labels.indexOf(corner)>labels.indexOf('crosswalk')&&labels.lastIndexOf('crosswalk')>labels.indexOf(corner)&&labels.indexOf('dewey')>labels.lastIndexOf('crosswalk'),labels.join(','));
  const first=all.length,snap=await read();assert.equal(snap.zone,'dewey-surface');
  const reversed=[...active.slice(0,-1)].reverse();
  for(const it of reversed){
   await go(it);
   if(it===D.dewey&&!process.env.DEWEY_WEST){
    await go([.2,66.35],{blocked:true,limit:3.0});
    await go(D.dewey);
   }
  }
  for(const it of [...streetPoints].reverse())await go(it);
  await go(W.open);await go(W.door);await go(W.inside);
  assert.equal((await read()).zone,'ground');
  const max=Math.max(...all.map(q=>q.d)),framesByZone=Object.fromEntries([...new Set(all.map(p=>p.zone))].map(z=>[z,all.filter(p=>p.zone===z).length]));
  assert(max<.061&&framesByZone['dewey-surface']>3000&&errors.length===0,{max,framesByZone,errors});
  assert(all.every(p=>p.zone!=='dewey-surface'||southDeweyWalkable(p.x,p.z,.217)));
  const detail=await p.evaluate(()=>{terminal.draw();return terminal.metrics();});
  const o={first,frames:all.length,corner,labels,framesByZone,max,nightVisual:!process.env.NO_PICS,touch:mobile,detail,errors};
  writeFileSync(out+(process.env.DEWEY_WEST?'/west-checks.json':mobile?'/mobile-checks.json':'/checks.json'),JSON.stringify(o,null,2));console.log(o);
 }
}finally{await b.close();}
