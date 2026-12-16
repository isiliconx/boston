import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {makeStateExchangeScene} from '../../src/state-exchange-scene.js';
import {preparePeople} from '../../src/people-assets.js';
import {makeExchangeWalkers} from '../../src/state-exchange-walkers.js';
import {STATE_EXCHANGE as S,exchangeWay as W,exchangeGround,makeExchangeMotion} from '../../src/state-exchange-motion.js';

const opts=new URLSearchParams(location.search),qa=opts.has('qa'),running=!opts.has('out');
const camera=new T.PerspectiveCamera(60,1,.032,120),canvas=document.querySelector('canvas');
const gl=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:qa});
gl.outputColorSpace=T.SRGBColorSpace;gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=.94;
gl.setPixelRatio(Math.min(devicePixelRatio,1.55));
const scene=new T.Scene(),room=new RoomEnvironment(),pmrem=new T.PMREMGenerator(gl);
scene.environment=pmrem.fromScene(room,.041).texture;scene.environmentIntensity=.395;
room.dispose();pmrem.dispose();
scene.background=new T.Color(0x94b2c9);scene.fog=new T.Fog(0xb3c0c4,42,116);
const ambient=new T.HemisphereLight(0xe9f1f9,0x79716a,1.09);
const sun=new T.DirectionalLight(0xffedd5,1.83);sun.position.set(15,21,11);scene.add(sun,ambient);
const m=makeExchangeMotion({running}),{root,update}=makeStateExchangeScene({running});
scene.add(root);
let walkers=null;
const riderSource=document.querySelector('#headway-exchange-people');
const pedestriansReady=riderSource?(async()=>{
 const bytes=Uint8Array.from(atob(riderSource.textContent.trim()),c=>c.charCodeAt(0));
 riderSource.remove();
 await preparePeople(bytes);
 walkers=makeExchangeWalkers(root);
 return true;
})():Promise.resolve(false);
pedestriansReady.catch(e=>console.error('Could not decode bundled Exchange pedestrians:',e));

const player={x:W.start[0],z:W.start[1],zone:'street',yaw:.007,pitch:-.044};
let q=m.initial(),t=0,number=0,walk=0,prevLift=q.lift;
const fewerMotion=matchMedia('(prefers-reduced-motion: reduce)');
const keys=new Set(),touches=new Map(),port=document.querySelector('output'),sub=document.querySelector('[data-context]');
const f=(n,a,b)=>Math.min(b,Math.max(a,n));
const chairs=new AudioContext({latencyHint:'interactive'});
let sound=false,audio={},lastFoot=-1;
if(chairs.state==='running')chairs.suspend();
function startAudio(){
 if(!sound)return;
 if(chairs.state==='suspended')chairs.resume().catch(()=>{});
 if(audio.root)return;
 const root=chairs.createGain(),fan=chairs.createOscillator(),filt=chairs.createBiquadFilter(),gain=chairs.createGain();
 root.gain.value=.38;root.connect(chairs.destination);
 fan.type='triangle';fan.frequency.value=54;filt.type='lowpass';filt.frequency.value=210;gain.gain.value=.0001;
 fan.connect(filt).connect(gain).connect(root);fan.start();
 const count=Math.ceil(chairs.sampleRate*.23),noise=chairs.createBuffer(1,count,chairs.sampleRate),out=noise.getChannelData(0);
 let v=0,r=673218;
 for(let i=0;i<count;i++){r=(Math.imul(1664525,r)+1013904223)|0;v=v*.15+((r>>>0)/4294967296-.5)*1.7;out[i]=v;}
 audio={root,fan,gain,noise};
}
function impact({hz=340,q=.70,peak=.15,decay=.15}={}){
 if(!sound||!audio.root||chairs.state!=='running')return;
 const s=chairs.createBufferSource(),f=chairs.createBiquadFilter(),g=chairs.createGain(),now=chairs.currentTime;
 s.buffer=audio.noise;f.frequency.value=hz;f.type='bandpass';f.Q.value=q;
 g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(peak,now+.012);
 g.gain.exponentialRampToValueAtTime(.0001,now+decay);
 s.connect(f).connect(g).connect(audio.root);s.start(now);s.stop(now+decay+.015);
}
function bell(){
 if(!sound||!audio.root||chairs.state!=='running')return;
 for(const [i,hz]of [512,660].entries()){
  const o=chairs.createOscillator(),g=chairs.createGain(),now=chairs.currentTime+i*.097;
  o.frequency.value=hz;o.type='sine';g.gain.setValueAtTime(.0001,now);
  g.gain.exponentialRampToValueAtTime(.032,now+.022);g.gain.exponentialRampToValueAtTime(.0001,now+.235);
  o.connect(g).connect(audio.root);o.start(now);o.stop(now+.24);
 }
}
const status=()=>{
 if(player.zone==='street')return 'Congress Street · 53 State';
 if(player.zone==='stairs')return 'Exchange Place · fixed stair';
 if(player.zone==='cab'){
  if(q.lift.phase==='moving')return q.lift.to==='street'?'Elevator 975 · up to Congress Street':'Elevator 975 · down to concourse';
  return 'Elevator 975 · '+(q.lift.at==='street'?'street':'concourse');
 }
 return q.fare.paid?'Exchange Place · paid lobby':'Exchange Place · unpaid concourse';
};
function draw(){
 const y=exchangeGround(player,q.lift),c=Math.cos(player.pitch),step=fewerMotion.matches?0:Math.sin(walk*9.05)*.0125;
 camera.position.set(player.x,y+1.642+(player.zone==='cab'?0:step),player.z);
 camera.lookAt(player.x-Math.sin(player.yaw)*c,camera.position.y+Math.sin(player.pitch),player.z+Math.cos(player.yaw)*c);
 // Exterior sky supplies the arcade and stair mouth. Below grade, use
 // the authored concourse sources rather than noon sun through concrete.
 const day=player.zone==='street'?1:player.zone==='stairs'?f(1-player.z/S.steps.foot,0,1):0;
 sun.intensity=day*.99+.028;ambient.intensity=.42+.63*day;
 scene.environmentIntensity=.43+.52*day;
 update(q,t,camera);walkers?.update({time:t,camera,reduced:fewerMotion.matches});gl.render(scene,camera);
 if(port)port.value=status();
 if(sub)sub.textContent=m.liftLabel(player,q.lift)||(m.gateNear(player)&&!q.fare.paid?'E · Tap simulated fare reader':'');
}
function dtick(dt){
 const a=+keys.has('KeyW')-+keys.has('KeyS'),b=+keys.has('KeyD')-+keys.has('KeyA'),normal=Math.max(1,Math.hypot(a,b));
 player.yaw+=(+keys.has('ArrowLeft')-+keys.has('ArrowRight'))*1.42*dt;
 player.pitch=f(player.pitch+(+keys.has('ArrowUp')-+keys.has('ArrowDown'))*.99*dt,-1.21,1.21);
 const c=Math.cos(player.yaw),s=Math.sin(player.yaw),h=1.20/normal;
 const v={x:(-s*a-c*b)*h,z:(c*a-s*b)*h},prior=exchangeGround(player,q.lift);
 const p=m.step(player,v,dt,q),distance=Math.hypot(player.x-p.p.x,player.z-p.p.z,prior-p.y),horiz=Math.hypot(player.x-p.p.x,player.z-p.p.z);
 walk+=horiz;t+=dt;number++;
 Object.assign(player,p.p);q=p;
 if(sound&&audio.root){
  audio.gain.gain.setTargetAtTime(q.lift.phase==='moving'?(player.zone==='cab'?.034:.009):.0001,chairs.currentTime,.21);
  if(Math.abs(q.lift.y-prevLift.y)>.0001)audio.fan.frequency.setTargetAtTime(50+420*Math.abs(q.lift.y-prevLift.y),chairs.currentTime,.125);
  if(q.lift.phase==='opening'&&prevLift.phase==='settle'&&(player.zone==='cab'||Math.abs(player.x-S.lifts.x)<1.4))bell();
  if(q.lift.phase==='closing'&&prevLift.phase!=='closing'&&Math.hypot(player.x-S.lifts.x,player.z-1.3)<2.8)impact({hz:790,peak:.11,decay:.19});
  const foot=Math.floor(walk/.64);
  if(horiz>.002&&foot!==lastFoot){lastFoot=foot;impact({hz:390+(foot%5)*31,peak:.12,decay:player.zone==='street'?.104:.147});}
 }
 prevLift=q.lift;
 return {x:player.x,z:player.z,zone:player.zone,y:p.y,phase:q.lift.phase,location:q.lift.at,
  open:q.lift.open,liftY:q.lift.y,clock:t,number,distance,carried:p.carried,paid:q.fare.paid,receipt:q.fare.receipt};
}
function action(){startAudio();q=m.tap(player,q);draw();}
const movement=/^Key[WASD]$|^Arrow/;
window.addEventListener('keydown',e=>{if(e.code==='KeyE'&&!e.repeat){action();e.preventDefault();}
 if(movement.test(e.code)){keys.add(e.code);e.preventDefault();}});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',()=>keys.clear());
function resize(){
 gl.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();draw();
}
window.addEventListener('resize',resize);
canvas.addEventListener('pointerdown',e=>{
 if(touches.size)return;
 canvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,[e.clientX,e.clientY]);
});
canvas.addEventListener('pointermove',e=>{
 const a=touches.get(e.pointerId);if(!a)return;
 player.yaw+=(e.clientX-a[0])*.00435;player.pitch=f(player.pitch-(e.clientY-a[1])*.0037,-1.21,1.21);
 touches.set(e.pointerId,[e.clientX,e.clientY]);draw();
});
for(const kind of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(kind,e=>touches.delete(e.pointerId));
for(const touch of document.querySelectorAll('button[data-key]')){
 const k=touch.dataset.key;
 touch.addEventListener('pointerdown',e=>{
  e.preventDefault();
  if(k==='KeyE'){action();return;}
  touch.setPointerCapture(e.pointerId);keys.add(k);
 });
 for(const kind of ['pointerup','pointercancel','lostpointercapture'])touch.addEventListener(kind,()=>keys.delete(k));
}
const tog=document.querySelector('[data-sound]');
tog?.addEventListener('click',()=>{
 sound=!sound;tog.setAttribute('aria-pressed',String(sound));tog.textContent=sound?'Sound on':'Sound off';
 if(sound)startAudio();else chairs.suspend().catch(()=>{});
});
resize();
document.documentElement.dataset.sceneReady='yes';
if(qa){
 window.exchangeWalk={
  go:n=>Array.from({length:n},()=>dtick(1/30)),draw,read:()=>({...player,...q,y:exchangeGround(player,q.lift)}),way:W,
  face:((to,pitch=undefined)=>{player.yaw=Math.atan2(player.x-to[0],to[1]-player.z);if(pitch!==undefined)player.pitch=pitch;}),
  inspection:((v)=>{if(!Array.isArray(v))return;Object.assign(player,{x:v[0],z:v[1],zone:v[2],yaw:v[3],pitch:v[4]});draw();}),
  peopleReady:pedestriansReady,
  pedestrians:()=>root.children.filter(o=>o.name.startsWith('Exchange Place · ')&&o.isGroup).map(o=>({at:o.position.toArray(),shown:o.visible})),
  metric:()=>({walkers:walkers?3:0,calls:gl.info.render.calls,triangles:gl.info.render.triangles,webgl2:gl.getContext() instanceof WebGL2RenderingContext}),
 };
}else{
 let last=performance.now(),d=0;
 const run=now=>{d+=Math.min((now-last)*.001,.091);last=now;while(d>1/60){dtick(1/60);d-=1/60;}
  draw();requestAnimationFrame(run);};
 requestAnimationFrame(run);
}
