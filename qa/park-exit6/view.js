import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {makeParkExit6Scene} from '../../src/park-exit6-scene.js';
import {PARK_EXIT6 as P} from '../../src/park-exit6-layout.js';
import {makeParkExit6Motion,parkExit6Y,parkExit6Where,parkExit6Walk} from '../../src/park-exit6-motion.js';
import {createSouthDeweySky} from '../../src/south-dewey-sky.js';
import {makeParkExit6Audio} from '../../src/park-exit6-audio.js';

const flags=new URLSearchParams(location.search),test=flags.has('qa'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
const dark=flags.has('dusk')?.72:0,running=!flags.has('stopped');
const mobile=matchMedia('(pointer: coarse)').matches,quality=mobile||flags.has('low')?'low':'medium';
const canvas=document.querySelector('canvas'),renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:test});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.toneMapping=T.ACESFilmicToneMapping;renderer.outputColorSpace=T.SRGBColorSpace;
const camera=new T.PerspectiveCamera(62,1,.025,665),world=new T.Scene();
const room=new RoomEnvironment(),generator=new T.PMREMGenerator(renderer);world.environment=generator.fromScene(room,.047).texture;room.dispose();generator.dispose();
const sun=new T.DirectionalLight(0xffeed5,1.4),hemi=new T.HemisphereLight(0xeaf1ff,0x736756,.94);
sun.position.set(-20,38,17);world.add(sun,hemi);world.background=new T.Color(0x6f7679);world.fog=new T.FogExp2(0xa4bbc9,.00262);
const sky=createSouthDeweySky({blueHour:dark?Math.min(1,dark*1.3):0,cloudCover:.44});world.add(sky.root);
const motion=makeParkExit6Motion({running}),station=makeParkExit6Scene(quality);world.add(station.root);
let p=motion.initial(flags.has('street')),yaw=flags.has('street')?Math.PI*.89:.17,pitch=0;
const keys=new Set(),grabs=new Map(),clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),out=document.querySelector('output');
const hint=document.querySelector('#hint');
let frames=0,walked=0,activeSound=false,audio=null,sound=null,audioLast=-1;
const soundButton=document.querySelector('[data-sound]');
function toggle(){
 activeSound=!activeSound;soundButton.setAttribute('aria-pressed',String(activeSound));soundButton.textContent=activeSound?'Sound on':'Sound off';
 if(!activeSound){audio?.suspend().catch(()=>{});return;}
 if(!audio){const A=window.AudioContext||window.webkitAudioContext;
  if(!A){activeSound=false;soundButton.setAttribute('aria-pressed','false');soundButton.textContent='Unavailable';return;}
  try{audio=new A({latencyHint:'interactive'});sound=makeParkExit6Audio(audio);}catch(e){audio?.close().catch(()=>{});audio=null;activeSound=false;soundButton.setAttribute('aria-pressed','false');soundButton.textContent='Unavailable';console.warn(e.message);return;}
 }
 audio.resume().catch(()=>{});
}
soundButton.addEventListener('click',toggle);
function update(){
 const y=parkExit6Y(p),eye=y+1.625+(p.zone==='belt'||reduced.matches?0:Math.sin(walked*8.13)*.010);
 camera.position.set(p.x,eye,p.s);camera.lookAt(p.x+Math.sin(yaw)*Math.cos(pitch),eye+Math.sin(pitch),p.s+Math.cos(yaw)*Math.cos(pitch));
 const outdoor=p.zone==='street',glow=outdoor?1:p.zone==='belt'?clamp((p.s-P.length+5.25)/5.25,0,1):0;
 sun.intensity=.14+glow*(1.43-dark*1.18);hemi.intensity=(.49+glow*.67)*(1-dark*.67*glow);
 world.environmentIntensity=(.53+glow*.47)*(1-dark*.66*glow);renderer.toneMappingExposure=.91-dark*.16*glow;
 world.background.set(outdoor?0xadc1ca:0x717873);
 sky.update({visible:outdoor||glow>.53,time:reduced.matches?0:p.t,sunDirection:new T.Vector3(-.61,.31,-.69)});
 // Keep distant building detail (One Beacon is still legible) rather than
 // flattening the whole facade to a patch of horizon-colored fog.
 sky.horizonColor(world.fog.color);
 station.update(p,{night:dark,running});renderer.render(world,camera);
 const location=parkExit6Where(p);if(out.value!==location)out.value=location;
 const msg=p.zone==='belt'?'Stand still and the escalator carries you.':p.zone==='street'?'This is an exit only. The kiosk does not lead back in.':
  p.zone==='unpaid'&&!running?'Escalator stopped in this demonstration.':p.zone==='paid'?'Walk toward the Tremont Street Exit 6 sign.':null;
 if(hint.textContent!==(msg??''))hint.textContent=msg??'';
}
function tick(dt){
 const fw=+keys.has('KeyW')-+keys.has('KeyS'),rt=+keys.has('KeyD')-+keys.has('KeyA'),speed=1.235/Math.max(1,Math.hypot(fw,rt));
 yaw+=(+keys.has('ArrowRight')-+keys.has('ArrowLeft'))*1.49*dt;pitch=clamp(pitch+(+keys.has('ArrowUp')-+keys.has('ArrowDown'))*1.08*dt,-1.28,1.28);
 const c=Math.cos(yaw),s=Math.sin(yaw),y=parkExit6Y(p),last=p;
 p=motion.update(p,{x:speed*(s*fw+c*rt),s:speed*(c*fw-s*rt)},dt);
 const dis=Math.hypot(p.x-last.x,parkExit6Y(p)-y,p.s-last.s),solid=(fw||rt)&&p.zone!=='belt';
 if(solid)walked+=dis;
 if(activeSound&&audio?.state==='running'){
  if(p.t-audioLast>.034){sound.update({...p,yaw,y:parkExit6Y(p)},{running});audioLast=p.t;}
  if(solid)sound.foot(dis);
 }
 frames++;return {...p,y:parkExit6Y(p),d:dis,frame:frames};
}
function size(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();update();}
const nav=/^Key[WASD]$|^Arrow/;
function k(e){if(!nav.test(e.code))return;e.preventDefault();if(e.type==='keydown')keys.add(e.code);else keys.delete(e.code);}
window.addEventListener('keydown',k);window.addEventListener('keyup',k);window.addEventListener('blur',()=>keys.clear());window.addEventListener('resize',size);
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);grabs.set(e.pointerId,[e.clientX,e.clientY]);});
canvas.addEventListener('pointermove',e=>{const a=grabs.get(e.pointerId);if(!a)return;yaw+=(e.clientX-a[0])*.0042;pitch=clamp(pitch-(e.clientY-a[1])*.0037,-1.29,1.29);grabs.set(e.pointerId,[e.clientX,e.clientY]);update();});
for(const n of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(n,e=>grabs.delete(e.pointerId));
for(const b of document.querySelectorAll('[data-key]')){
 b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(b.dataset.key);});
 for(const n of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(n,()=>keys.delete(b.dataset.key));
}
size();document.documentElement.dataset.ready='yes';
if(test)window.park={draw:update,way:parkExit6Walk,audio:()=>({running:audio?.state??null,enabled:activeSound,mix:sound?.state()??null}),read:()=>({...p,y:parkExit6Y(p)}),go:n=>Array.from({length:n},()=>tick(1/30)),
 face:([x,z,pp])=>{yaw=Math.atan2(x-p.x,z-p.s);if(Number.isFinite(pp))pitch=pp;},
 scan:(q)=>{p={...p,x:q[0],s:q[1],zone:q[2],door:q[5]??p.door};yaw=q[3];pitch=q[4];camera.fov=q[6]??62;camera.updateProjectionMatrix();update();},
 ray:(a)=>{
  const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(...a),camera);
  return ray.intersectObject(station.root,true).filter(j=>j.object.visible&&j.object.parent?.visible).slice(0,3).map(j=>{
   const q=j.object,m=q.material,g=q.geometry,u=new T.Matrix4();if(q.isInstancedMesh)q.getMatrixAt(j.instanceId,u);
   if(!g.boundingBox)g.computeBoundingBox();
   return {d:j.distance,at:j.point.toArray(),parent:q.parent?.name,type:q.type,material:m.name||m.color?.getHexString(),name:q.name,
    ge:g.type,instance:j.instanceId,geometryBounds:[g.boundingBox.min.toArray(),g.boundingBox.max.toArray()],matrix:u.toArray()};
  });
 },
 metrics:()=>({draws:renderer.info.render.calls,triangles:renderer.info.render.triangles,webgl:renderer.getContext() instanceof WebGL2RenderingContext})};
else{
 let last=performance.now(),lag=0;function loop(now){lag+=Math.min(.085,(now-last)/1000);last=now;while(lag>=1/60){tick(1/60);lag-=1/60;}
  update();requestAnimationFrame(loop);}requestAnimationFrame(loop);
}
