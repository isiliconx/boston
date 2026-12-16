import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {PARK_GREEN_WALK as W,PARK_GREEN_RAIL as R} from '../../src/park-green-layout.js';
import {makeParkGreenStationArt} from '../../src/park-green-station-art.js';
import {makeParkGreenMotion,parkGreenWalkHeight as height,parkGreenWhere} from '../../src/park-green-motion.js';
import {createTrain} from '../../src/train.js';
import {orientRunningGear} from '../../src/train-running.js';
const q=new URLSearchParams(location.search),test=q.has('qa'),touch=matchMedia('(pointer:coarse)').matches;
const canvas=document.querySelector('canvas'),render=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:test});
render.setPixelRatio(Math.min(devicePixelRatio,1.4));render.toneMapping=T.ACESFilmicToneMapping;render.outputColorSpace=T.SRGBColorSpace;
const world=new T.Scene(),camera=new T.PerspectiveCamera(63,1,.023,158),kit=new T.PMREMGenerator(render),env=new RoomEnvironment();
world.environment=kit.fromScene(env,.035).texture;env.dispose();kit.dispose();
world.background=new T.Color(0x141913);world.fog=new T.FogExp2(0x141913,.0085);
const hemi=new T.HemisphereLight(0xe7f1e9,0x655c50,.54);world.add(hemi);
const scene=makeParkGreenStationArt({quality:touch?'low':'medium'});world.add(scene.root);
const timetables=[
 [4,'Union Square','3676 3826',45,-8,-77,1.4,'Green-D'],
 [2,'Riverside','3915 3917',-68,-2,63,6.5,'Green-D'],
 [1,'Heath Street','3666 3806',-68,1,67,54.3,'Green-E']
];
const train=timetables.map(([track,headsign,label,a,b,c,start,route])=>{
 const set=createTrain({route,headsign,label,variant:{detail:'low',cars:2}});
 for(const car of set.cars)world.add(car.group);
 return {track,a,b,c,start,set};
});
const clip=(x,a,b)=>Math.min(b,Math.max(a,x)),smooth=(a,b,x)=>{const u=clip((x-a)/(b-a),0,1);return u*u*(3-2*u)};
let time=0;
function rolling(){
 const status=[];
 for(const {track,a,b,c,start,set} of train){
  const t=time-start,show=t>=0&&t<=52,dir=Math.sign(c-a),u=clip(t/16,0,1),v=clip((t-32)/20,0,1);
  const s=a+(b-a)*(2*u-u*u)+(c-b)*v*v,door=smooth(17.1,18.4,t)*(1-smooth(28.3,30.1,t));let gap=0;
  set.update({door,speed:0,side:track===1?-1:1,time,overhead:true});
  for(const [i,car]of set.cars.entries()){
   if(i)gap+=(car.length+set.cars[i-1].length)*.5+.31;
   const z=s-dir*gap,x=R.x(track,z);car.group.visible=show&&z>R.rails[track].first-8&&z<R.rails[track].last+9;
   car.group.position.set(x,R.head,z);car.group.rotation.y=Math.atan2(R.x(track,z+.2)-R.x(track,z-.2),.4)+(dir>0?Math.PI:0);
   const collector=car.group.getObjectByName('collector');if(collector)collector.scale.y=Math.max(.08,(3.31-R.head-car.profile.H)/1.075);
   if(car.group.visible){orientRunningGear(car.running,dir*(s-a)-gap);status.push({track,s:z,x,door});}
  }
 }
 return status;
}
const motion=makeParkGreenMotion(),keys=new Set(),drags=new Map(),where=document.querySelector('output'),hint=document.querySelector('[data-hint]');
let p=motion.initial(q.get('from')==='west'),yaw=.06,pitch=-.19,travel=0,traffic=[];
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
const face=(x,s,a)=>{yaw=Math.atan2(x-p.x,s-p.s);if(Number.isFinite(a))pitch=a};
const toe=p.zone.startsWith('west')?W.westToe:W.eastToe;face(...toe,-.14);
function draw(){
 const y=height(p),u=p.zone==='lower'?0:clip((y+1.9)/1.9,0,1);
 hemi.intensity=.37+u*.16;world.environmentIntensity=.24+u*.10;render.toneMappingExposure=1.12;
 const eye=y+1.625+(reduced?0:Math.sin(travel*8.2)*.008);
 camera.position.set(p.x,eye,p.s);camera.lookAt(p.x+Math.sin(yaw)*Math.cos(pitch),eye+Math.sin(pitch),p.s+Math.cos(yaw)*Math.cos(pitch));
 traffic=rolling();render.render(world,camera);
 if(where.value!==parkGreenWhere(p))where.value=parkGreenWhere(p);
 hint.textContent=p.zone==='lower'?'Turn at either end to reach the stairs.':'Follow the signed stairs to switch directions.';
}
function move(dt){
 const w=+keys.has('KeyW')-+keys.has('KeyS'),r=+keys.has('KeyD')-+keys.has('KeyA'),v=1.21/Math.max(1,Math.hypot(w,r));
 yaw+=(+keys.has('ArrowRight')-+keys.has('ArrowLeft'))*1.46*dt;pitch=clip(pitch+(+keys.has('ArrowUp')-+keys.has('ArrowDown'))*.99*dt,-1.24,1.24);
 const before=p,y=height(p),c=Math.cos(yaw),s=Math.sin(yaw);
 p=motion.update(p,{x:(s*w-c*r)*v,s:(c*w+s*r)*v},dt);time+=dt;
 const d=Math.hypot(p.x-before.x,p.s-before.s,height(p)-y);travel+=d;return {...p,y:height(p),d};
}
function resize(){render.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();draw()}
for(const e of ['keydown','keyup'])addEventListener(e,a=>{if(!/^Key[WASD]$|^Arrow/.test(a.code))return;a.preventDefault();if(e==='keydown')keys.add(a.code);else keys.delete(a.code)});
addEventListener('blur',()=>keys.clear());addEventListener('resize',resize);
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drags.set(e.pointerId,[e.clientX,e.clientY])};
canvas.onpointermove=e=>{const a=drags.get(e.pointerId);if(!a)return;yaw-=(e.clientX-a[0])*.0045;pitch=clip(pitch-(e.clientY-a[1])*.0042,-1.24,1.24);drags.set(e.pointerId,[e.clientX,e.clientY]);draw()};
for(const e of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(e,e=>drags.delete(e.pointerId));
for(const b of document.querySelectorAll('[data-key]')){
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(b.dataset.key)};
 for(const e of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(e,()=>keys.delete(b.dataset.key));
}
resize();document.documentElement.dataset.ready='yes';
if(test)window.parkGreen={draw,face,read:()=>({...p,y:height(p),time,traffic:traffic.map(a=>({...a}))}),
 go:n=>Array.from({length:n},()=>move(1/30)),seek:t=>{time=t;draw()},metrics:()=>({webgl:render.getContext() instanceof WebGL2RenderingContext,draws:render.info.render.calls}),
 ray:(o,d)=>new T.Raycaster(new T.Vector3(...o),new T.Vector3(...d).normalize(),.01,15).intersectObject(scene.root,true).filter(h=>h.object.visible).slice(0,4).map(h=>[h.object.name,h.distance])};
else{let last=performance.now(),lag=0;function pulse(t){lag+=Math.min(.08,(t-last)/1000);last=t;while(lag>=1/60){move(1/60);lag-=1/60}draw();requestAnimationFrame(pulse)}requestAnimationFrame(pulse)}
