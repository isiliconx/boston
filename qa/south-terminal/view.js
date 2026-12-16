import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {makeSouthTerminalScene} from '../../src/south-terminal-scene.js';
import {SOUTH_TERMINAL as N,southWalk as W} from '../../src/south-terminal-motion.js';
import {southLiftWay as E,southTerminalPlayerHeight as terminalHeight} from '../../src/south-terminal-lift-motion.js';

import {preparePeople} from '../../src/people-assets.js';
import {makeSouthStationSound} from '../../src/south-station-spatial-audio.js';
import {createSouthDeweySky} from '../../src/south-dewey-sky.js';
import {SOUTH_MEZZANINE as M,SOUTH_OUTMAIN as O,southMezzWay as F} from '../../src/south-mezzanine-layout.js';
import {newSouthFare,openSouthFare,southFareAction,southExtensionY,southExtensionLight,stepSouthExtension} from '../../src/south-mezzanine-motion.js';
import {southDeweyGrade,southDeweyRegion,stepSouthDewey,southDeweyWay as Y} from '../../src/south-dewey-walk.js';
const heightAt=(p,l)=>p.zone==='dewey-surface'?southDeweyGrade(p.x,p.z):southExtensionY(p)??terminalHeight(p,l);

const flags=new URLSearchParams(location.search),test=flags.has('qa'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
const canvas=document.querySelector('canvas'),gl=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:test});
gl.setPixelRatio(Math.min(devicePixelRatio,1.5));
gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=.88;gl.outputColorSpace=T.SRGBColorSpace;
const lens=new T.PerspectiveCamera(64,1,.027,374),scene=new T.Scene();
const env=new RoomEnvironment(),pmrem=new T.PMREMGenerator(gl);scene.environment=pmrem.fromScene(env,.048).texture;env.dispose();pmrem.dispose();
scene.background=new T.Color(0xa3bacb);scene.fog=new T.Fog(0xa6b6be,55,220);
const sun=new T.DirectionalLight(0xffebcf,2.1),ambient=new T.HemisphereLight(0xe9eff4,0x70604e,.96);
sun.position.set(-12,28,21);scene.add(sun,ambient);
const dewey=flags.has('dewey'),extend=flags.has('mezz')||dewey,quality=flags.has('sceneryLow')||matchMedia('(pointer: coarse)').matches?'low':'medium';
const sky=dewey&&!flags.has('flatSky')?createSouthDeweySky({cloudCover:.56,visible:false}):null;
if(sky)scene.add(sky.root);const sunriseHint=new T.Vector3(-.68,.22,-.70).normalize();
const {root,update,traveler}=makeSouthTerminalScene({extend,dewey,quality,upRunning:!flags.has('stopUp'),downRunning:!flags.has('stopDown'),liftRunning:!flags.has('stopLift')});scene.add(root);
let lift=traveler.initial(),fare=newSouthFare(),walkers=null;
const pack=document.querySelector('#headway-south-people');
const walkersReady=dewey&&pack&&!flags.has('staticCity')?(async()=>{
 // Yield through the first scene render and set up the original templates
 // lazily on local-only bytes. A failure never blocks entering the game.
 await new Promise(requestAnimationFrame);
 const {makeSouthDeweyWalkers}=await import('../../src/south-dewey-walkers.js');
 const p=atob(pack.textContent.trim()),bytes=new Uint8Array(p.length);
 for(let i=0;i<bytes.length;i++)bytes[i]=p.charCodeAt(i);
 pack.remove();await preparePeople(bytes);
 walkers=makeSouthDeweyWalkers(root,quality);
 return true;
})().catch(e=>{console.warn('Pedestrian detail could not load:',e.message);return false}):Promise.resolve(false);
const night=flags.has('night')?.73:0;
let p={x:W.open[0],z:W.open[1],zone:'ground',yaw:0,pitch:.057},t=0,seq=0,distance=0,lastFoot=-1;
const keys=new Set(),active=new Map(),where=document.querySelector('output'),act=document.querySelector('[data-act]');
let audio=null,roomSound=null,sound=false,lastAudiotime=-1;
function toggle(button){
 sound=!sound;
 button.setAttribute('aria-pressed',String(sound));button.textContent=sound?'Sound on':'Sound off';
 if(!sound){audio?.suspend().catch(()=>{});return;}
 if(!audio){
  const C=window.AudioContext||window.webkitAudioContext;
  if(!C){button.textContent='Audio unavailable';sound=false;return;}
  audio=new C({latencyHint:'interactive'});
  try{roomSound=makeSouthStationSound(audio);}
  catch(e){audio.close().catch(()=>{});audio=null;sound=false;
   button.setAttribute('aria-pressed','false');button.textContent='Audio unavailable';
   console.warn('Could not initialize station sound:',e.message);return;}
 }
 audio.resume().catch(()=>{});
}
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
function draw(){
 const y=heightAt(p,lift),C=Math.cos(p.pitch),b=reduced.matches||p.zone==='up'||p.zone==='down'||p.zone==='lift6476'?0:Math.sin(distance*8.32)*.010;
 lens.position.set(p.x,y+1.631+b,p.z);
 lens.lookAt(p.x+Math.sin(p.yaw)*C,lens.position.y+Math.sin(p.pitch),p.z-Math.cos(p.yaw)*C);
 const day=clamp((p.z-N.streetEntry+.75)/4.10,0,1),outside=p.zone==='dewey-surface'?1:(southExtensionLight(p)??(p.zone==='ground'?day:0));
 sun.intensity=(.095+outside*1.21)*(1-night*.89);ambient.intensity=(.31+.69*outside)*(1-night*(.30+.71*outside));
 scene.environmentIntensity=(.39+.57*outside)*(1-night*(.21+.67*outside));
 scene.background.set(night?0x283149:0xa7c2d5);
 gl.toneMappingExposure=.88-night*(.035+.115*outside);
 const exteriorSky=Boolean(sky&&(p.zone==='dewey-surface'||p.zone==='east-apron'||p.zone==='ground'&&p.z>=N.streetEntry-.25));
 sky?.update({time:t,blueHour:Math.min(1,night*1.28),sunDirection:sunriseHint,visible:exteriorSky});
 if(exteriorSky)sky.horizonColor(scene.fog.color);else scene.fog.color.copy(scene.background);
 scene.fog.near=dewey?105:55;scene.fog.far=dewey?365:220;
 update(t,night,lift,fare);
 walkers?.update({time:t,camera:lens,reduced:reduced.matches,outside,night});
 gl.render(scene,lens);
 if(act)act.textContent=(extend?southFareAction(p,fare):null)||traveler.action(p,lift)||'';
 if(where){
  where.value=southDeweyRegion(p)??(p.zone==='lift6476'?'Elevator 6476 · '+(lift.phase==='moving'?'moving':lift.at==='ground'?'railroad concourse':'subway lobby'):p.zone==='lift6476-lobby'?'Unpaid elevator passage':p.zone==='down'?'Down escalator · subway lobby':p.zone==='up'?'Up escalator · railroad terminal':
   p.zone==='steps'?'South Station · central stair':p.zone==='unpaid'?p.z>N.corridor.z?'Unpaid subway corridor':'Unpaid lower landing':
   p.zone==='main-passage'?'Subway concourse · unpaid':p.zone==='paid-mezz'?'Red / Silver · paid mezzanine':
   p.zone==='outmain-steps'?'Entrance 2 · fixed stairs':p.zone==='outmain-upper'?'Entrance 2 · Summer / Atlantic':p.zone==='east-apron'?'Summer Street · sidewalk':
   p.z>=N.streetEntry?'Dewey Square · railroad entrance':'South Station · railroad terminal');
 }
}
function tick(dt){
 const dx=+keys.has('KeyD')-+keys.has('KeyA'),dz=+keys.has('KeyW')-+keys.has('KeyS');
 const v=1.23/Math.max(1,Math.hypot(dx,dz));
 p.yaw+=(+keys.has('ArrowRight')-+keys.has('ArrowLeft'))*1.49*dt;
 p.pitch=clamp(p.pitch+(+keys.has('ArrowUp')-+keys.has('ArrowDown'))*1.05*dt,-1.33,1.32);
 const s=Math.sin(p.yaw),c=Math.cos(p.yaw),y=heightAt(p,lift);
 const velocity={x:(s*dz+c*dx)*v,z:(-c*dz+s*dx)*v};
 const street=dewey?stepSouthDewey(p,velocity,dt):null;
 const next=extend?stepSouthExtension(p,street?{x:0,z:0}:velocity,dt,fare,.22,(x,z,r)=>p.zone==='ground'||p.zone==='east-apron'?traveler.station.above(x,z,r):y===N.heights.concourse&&traveler.station.below(x,z,r)):null;
 if(next)fare=next.fare;
 const q=street?{...street,y:heightAt(street,lift),lift}:next?.result?{...next.result,y:next.result.y??heightAt(next.result,lift),lift,carried:false}:traveler.step(p,velocity,dt,lift);lift=q.lift;
 const d=Math.hypot(p.x-q.x,p.z-q.z,y-q.y);t+=dt;seq++;
 if(dz||dx)distance+=d;
 if(sound&&roomSound&&audio.state==='running'){
  if(t-lastAudiotime>.065){roomSound.update({...p,x:q.x,z:q.z,zone:q.zone},{belt:q.belt,lift,fare,street:dewey});lastAudiotime=t;}
  const k=Math.floor(distance/.665);if(k!==lastFoot&&d>.001&&!(q.belt&&!dz&&!dx)){roomSound.foot();lastFoot=k;}
 }
 p={...p,x:q.x,z:q.z,zone:q.zone};
 return {x:p.x,z:p.z,y:q.y,zone:p.zone,belt:q.belt,liftY:lift.y,liftOpen:lift.open,liftAt:lift.at,liftPhase:lift.phase,carried:q.carried,fareOpen:fare.open,farePhase:fare.phase,fareLane:fare.held,d,seq,t};
}
function resize(){gl.setSize(innerWidth,innerHeight);lens.aspect=innerWidth/innerHeight;lens.updateProjectionMatrix();draw();}
const navigation=/^Key[WASD]$|^Arrow/;
function use(){
 if(extend&&southFareAction(p,fare))fare=openSouthFare(p,fare);
 else lift=traveler.tap(p,lift);
 if(sound&&audio?.state==='running')roomSound?.update(p,{lift,fare,street:dewey});
 draw();
}
function eventKey(e){if(e.type==='keydown'&&e.code==='KeyE'&&!e.repeat){use();e.preventDefault();}
 if(navigation.test(e.code)){e.preventDefault();if(e.type==='keydown')keys.add(e.code);else keys.delete(e.code);}}
window.addEventListener('keydown',eventKey);window.addEventListener('keyup',eventKey);window.addEventListener('blur',()=>keys.clear());
window.addEventListener('resize',resize);
canvas.addEventListener('pointerdown',e=>{if(active.size)return;canvas.setPointerCapture(e.pointerId);active.set(e.pointerId,[e.clientX,e.clientY]);});
canvas.addEventListener('pointermove',e=>{const a=active.get(e.pointerId);if(!a)return;p.yaw+=(e.clientX-a[0])*.0042;p.pitch=clamp(p.pitch-(e.clientY-a[1])*.0037,-1.32,1.32);
 active.set(e.pointerId,[e.clientX,e.clientY]);draw();});
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>active.delete(e.pointerId));
for(const b of document.querySelectorAll('[data-key]')){
 b.addEventListener('pointerdown',e=>{e.preventDefault();if(b.dataset.key==='KeyE'){use();return;}b.setPointerCapture(e.pointerId);keys.add(b.dataset.key);});
 for(const kind of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(kind,()=>keys.delete(b.dataset.key));
}
document.querySelector('[data-sound]')?.addEventListener('click',e=>toggle(e.currentTarget));
resize();document.documentElement.dataset.ready='yes';
if(test){
 window.terminal={go:N=>Array.from({length:N},()=>tick(1/30)),read:()=>({...p,y:heightAt(p,lift),lift,fare}),draw,way:W,liftWay:E,mezzWay:F,deweyWay:Y,walkersReady,pedestrians:()=>walkers?.at()??[],audioState:()=>({on:sound,context:audio?.state??null,room:roomSound?.state()??null}),hatch:O.foot,bank:(x,z)=>M.gate.world(x,z),
  face:([x,z,pl])=>{p.yaw=Math.atan2(x-p.x,p.z-z);if(pl!==undefined)p.pitch=pl;},
  inspect:([x,z,zone,yaw,pitch,fov=64])=>{p={x,z,zone,yaw,pitch};lens.fov=fov;lens.updateProjectionMatrix();draw();},
  metrics:()=>({draws:gl.info.render.calls,triangles:gl.info.render.triangles,webgl:gl.getContext() instanceof WebGL2RenderingContext})};
}else{
 let last=performance.now(),due=0;
 function loop(now){due+=Math.min(.083,(now-last)*.001);last=now;while(due>1/60){due-=1/60;tick(1/60);}
  draw();requestAnimationFrame(loop);}
 requestAnimationFrame(loop);
}
