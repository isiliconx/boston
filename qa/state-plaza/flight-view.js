import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {makeCityHallFlightScene} from '../../src/state-cityhall-flight-scene.js';
import {moveCityHallStreet,cityHallWorldGround,cityHallStreetWaypoints as W} from '../../src/state-cityhall-street.js';

const run=new URLSearchParams(location.search),qa=run.has('qa'),running=!run.has('stopped');
const {root,update,nav,fare}=makeCityHallFlightScene({running});
const camera=new T.PerspectiveCamera(61,1,.035,80),canvas=document.querySelector('canvas');
const gl=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=.98;gl.setPixelRatio(Math.min(devicePixelRatio,1.5));
const s=new T.Scene(),env=new RoomEnvironment(),pmrem=new T.PMREMGenerator(gl);
s.environment=pmrem.fromScene(env,.017).texture;s.environmentIntensity=.45;
env.dispose();pmrem.dispose();
s.background=new T.Color(0xa5aeb5);s.fog=new T.Fog(0xa9aaac,38,113);
s.add(root,new T.HemisphereLight(0xe3e4e0,0x6b6055,.84));
const views={
 head:[-.095,-6.325,-.014,-.059,55],
 approach:[.91,-2.54,-.11,-.13,61],
 stair:[-1.19,-.49,.05,-.181,61],
 converse:[-1.32,7.35,Math.PI,.091,59],
 toe:[.87,15.70,Math.PI-.052,-.02,61],
 tread:[.829,9.75,Math.PI,-.290,62],
 landing:[.847,12.995,Math.PI+.01,.047,62],
 headLast:[.844,-.81,Math.PI-.04,.018,61],
 fare:[.59,-14.72,0,-.021,57],
 farePaid:[.59,-3.19,Math.PI,-.018,57],
 fareNear:[.59,-9.47,0,-.035,60],
 fareSide:[-1.79,-10.23,.06,-.045,65],
 street:[...W.outside,0,-.156,58,'street'],
 plaza:[...W.plaza,1.06,.119,59,'street'],
 streetRim:[...W.top,.01,-.282,61,'street'],
 streetStair:[W.top[0],-15.05,0,-.142,61,'upper-stair'],
 streetToe:[...W.turning,-Math.PI*.5,-.082,61,'hall'],
 streetBack:[...W.turning,Math.PI,.099,60,'hall']
};
let p={x:views.head[0],z:views.head[1],yaw:views.head[2],pitch:views.head[3]},clock=0,walkMeter=0,frameNo=0;
let ticket=fare.initial(p);
const keys=new Set(),hint=document.querySelector('output');
function draw(){
 const y=cityHallWorldGround(p,nav),c=Math.cos(p.pitch);
 const stir=nav.onBelt(p.x,p.z),breathe=stir?0:Math.sin(walkMeter*8)*.011;
 camera.position.set(p.x,y+1.636+breathe,p.z);
 camera.lookAt(p.x+Math.sin(p.yaw)*c,camera.position.y+Math.sin(p.pitch),p.z+Math.cos(p.yaw)*c);
 update(clock,ticket);gl.render(s,camera);
 if(hint)hint.value=p.storey==='street'?'Washington Mall · street':p.storey==='upper-stair'?'Street stairs':p.z<-8.54?'Unpaid hall · E at reader':stir?'Escalator':p.z<0?'Paid hall / upper landing':p.z>12.5?'Lower landing':'Fixed stairs';
}
function view(id){
 const [x,z,yaw,pitch,fov,storey='hall']=views[id]||views.head;
 p={x,z,yaw,pitch,storey};ticket=fare.initial(p);camera.fov=fov;camera.updateProjectionMatrix();draw();
}
function tick(dt){
 const prev=p,t=1.20;
 let a=+keys.has('KeyW')-+keys.has('KeyS'),b=+keys.has('KeyD')-+keys.has('KeyA');
 const speed=Math.hypot(a,b)>.01?t/Math.hypot(a,b):0;a*=speed;b*=speed;
 const yaw=p.yaw+(+keys.has('ArrowLeft')-+keys.has('ArrowRight'))*1.67*dt;
 const pitch=Math.max(-1.28,Math.min(1.28,p.pitch+(+keys.has('ArrowUp')-+keys.has('ArrowDown'))*.97*dt));
 const v={x:Math.sin(yaw)*a-Math.cos(yaw)*b,z:Math.cos(yaw)*a+Math.sin(yaw)*b};
 ticket=fare.tick(p,ticket,dt,v.z);
 const {x,z,y,belt,storey}=moveCityHallStreet(p,v,dt,nav,fare,ticket);
 const distance=Math.hypot(x-p.x,z-p.z,y-cityHallWorldGround(p,nav));
 walkMeter+=speed?distance:0;clock+=dt;frameNo++;
 p={x,z,yaw,pitch,storey};ticket=fare.tick(p,ticket,0,v.z);
 return {x,z,y,belt,storey,distance,clock,frameNo,paid:ticket.paid,receipt:ticket.receipt,prior:[prev.x,prev.z]};
}
function resize(){gl.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();draw();}
window.addEventListener('resize',resize);
window.addEventListener('keydown',e=>{if(e.code==='KeyE'&&!e.repeat){ticket=fare.tap(p,ticket);draw();e.preventDefault();}if(/^Key[WASD]$|^Arrow/.test(e.code)){e.preventDefault();keys.add(e.code);}});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>keys.clear());
let active=null;
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);active=[e.clientX,e.clientY];});
canvas.addEventListener('pointermove',e=>{
 if(!active)return;
 p.yaw+=(e.clientX-active[0])*.004;p.pitch=Math.max(-1.28,Math.min(1.28,p.pitch-(e.clientY-active[1])*.004));
 active=[e.clientX,e.clientY];draw();
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,()=>{active=null;});
for(const button of document.querySelectorAll('button[data-view]'))button.addEventListener('click',()=>view(button.dataset.view));
resize();view(run.get('view')||'street');
document.documentElement.dataset.sceneReady='yes';
if(qa){
 const go=n=>Array.from({length:n},()=>tick(1/30));
 window.flight={view,go,draw,clock:t=>{clock=t;draw();},get:()=>p,streetWaypoints:W,
  face:([x,z])=>{p.yaw=Math.atan2(x-p.x,z-p.z);},
  metrics:()=>({calls:gl.info.render.calls,triangles:gl.info.render.triangles,scene:root.name,webgl2:gl.getContext() instanceof WebGL2RenderingContext})};
}else{
 let last=performance.now(),wait=0;
 const loop=now=>{const dt=Math.min(.07,(now-last)/1000);last=now;wait+=dt;
  while(wait>=1/60){tick(1/60);wait-=1/60;}
  draw();requestAnimationFrame(loop);
 };requestAnimationFrame(loop);
}
