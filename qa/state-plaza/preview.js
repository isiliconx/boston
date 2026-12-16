import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {prepareLayers} from '../../src/materials.js';
import {makeStatePublicPlaza} from '../../src/state-plaza-public-view.js';
import {makeStatePublicWalk,OLD_HOUSE_VIEWING_POINTS as P,houseLocal,STATE_PLAZA_NORTH_CROSS} from '../../src/state-plaza-public-plan.js';

const params=new URLSearchParams(location.search),night=params.get('light')==='night';
const canvas=document.querySelector('canvas'),renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,canvas});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=night?.91:1.10;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
prepareLayers().then(launch);
function launch(){
const branch=makeStatePublicPlaza(),nav=makeStatePublicWalk(),scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.035,900);
scene.add(branch.root);
const pmrem=new T.PMREMGenerator(renderer),env=new RoomEnvironment();
scene.environment=pmrem.fromScene(env,.015).texture;scene.environmentIntensity=night?.41:.65;
env.dispose();pmrem.dispose();
scene.background=new T.Color(night?0x273446:0x95b7ce);
scene.fog=new T.Fog(night?0x475169:0x98a7ac,56,480);
const ambient=new T.HemisphereLight(night?0x93a5c6:0xd9e8f5,night?0x5b5860:0x8c8171,night?1.10:2.07);scene.add(ambient);
const sky=new T.DirectionalLight(night?0xb2c8e0:0xffead3,night?.30:2.7);
sky.position.set(night?19:39,55,night?-49:28);
sky.castShadow=true;sky.shadow.mapSize.set(1024,1024);
Object.assign(sky.shadow.camera,{left:-34,right:34,top:34,bottom:-34});sky.shadow.camera.updateProjectionMatrix();
sky.shadow.bias=-.00045;sky.shadow.normalBias=.036;scene.add(sky);
const entrance=new T.PointLight(0xffd4a0,night?9.3:.4,6.8,1.55);entrance.position.set(1.52,2.47,12.86);scene.add(entrance);

const views={
 north:[P.northOutside,[.11,3.6],40],
 northWide:[[.36,-4.16],[-.01,2.15],54],
 south:[P.southOutside,[.39,10.09],57],
 southWide:[[2.98,17.02],[-1.1,10.05],58],
 hall:[P.turnRoom,[-1.52,3.7],62],
 exit:[P.southInside,[1.29,14.82],63],
 plaza:[P.eastExposed,[-3.45,10.8],58],
 canyon:[[20.20,5.65],[-8.8,6.08],54],
 northCurb:[STATE_PLAZA_NORTH_CROSS[1],[-29.96,5.14],56]
};
let player={x:P.northOutside[0],z:P.northOutside[1],yaw:0,pitch:0};
let aspect=1,tick=0;
const keys=new Set(),pi=Math.PI,toRad=Math.PI/180;
const hints=document.querySelector('[data-hint]');
const display=()=>{if(hints){const [u,v]=houseLocal([player.x,player.z]);const name=u>-6&&u<2.3&&v>0&&v<11.94?'Shared fare room':v<0?'State Street':'Devonshire Street';hints.textContent=name;}};
function draw(){
 camera.position.set(player.x,nav.ground(player.x,player.z)+1.635,player.z);
 const c=Math.cos(player.pitch);
 camera.lookAt(camera.position.x+Math.sin(player.yaw)*c,camera.position.y+Math.sin(player.pitch),camera.position.z+Math.cos(player.yaw)*c);
 branch.update({time:tick,night:night?1:0,rain:params.has('rain')?1:0,ordinal:260});
 renderer.render(scene,camera);display();
}
function useView(id){
 const v=views[id];if(!v)throw Error('unknown view '+id);
 const [a,b,fov]=v;
 player={x:a[0],z:a[1],yaw:Math.atan2(b[0]-a[0],b[1]-a[1]),pitch:id==='canyon'?.34:id==='northCurb'?.11:0};
 camera.fov=fov;camera.aspect=aspect;camera.updateProjectionMatrix();draw();
}
function frame(dt){
 const forward=+keys.has('KeyW')-+keys.has('KeyS'),side=+keys.has('KeyD')-+keys.has('KeyA');
 const prev=[player.x,player.z],oy=nav.ground(...prev);
 if(keys.has('ArrowLeft'))player.yaw+=dt*1.59;
 if(keys.has('ArrowRight'))player.yaw-=dt*1.59;
 if(keys.has('ArrowUp'))player.pitch=Math.min(1.29,player.pitch+dt*.98);
 if(keys.has('ArrowDown'))player.pitch=Math.max(-1.29,player.pitch-dt*.98);
 if(forward||side){
  const p=dt*1.56/Math.max(1,Math.hypot(forward,side)),c=Math.cos(player.yaw),s=Math.sin(player.yaw);
  const next=nav.move(prev,[prev[0]+p*(s*forward-c*side),prev[1]+p*(c*forward+s*side)],.22);
  [player.x,player.z]=next;
 }
 const now=nav.ground(player.x,player.z);
 tick+=dt;return {point:[player.x,player.z],height:now,delta:Math.hypot(player.x-prev[0],now-oy,player.z-prev[1])};
}
const resize=()=>{
 aspect=innerWidth/innerHeight;camera.aspect=aspect;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);draw();
};
window.addEventListener('resize',resize);
window.addEventListener('keydown',e=>{if(/Key[WASD]|Arrow/.test(e.code)){keys.add(e.code);e.preventDefault();}});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',()=>keys.clear());
let drag=null;
canvas.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointermove',e=>{if(!drag)return;
 player.yaw+=(e.clientX-drag[0])*.0039;player.pitch=Math.max(-1.29,Math.min(1.29,player.pitch-(e.clientY-drag[1])*.0039));drag=[e.clientX,e.clientY];draw();
});
canvas.addEventListener('pointerup',()=>drag=null);
canvas.addEventListener('pointercancel',()=>drag=null);
document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>useView(b.dataset.view)));
if(params.has('qa')){
 window.__statePlaza={views:Object.keys(views),useView,traceStart:()=>({point:[player.x,player.z],height:nav.ground(player.x,player.z)}),
  route:([x,z])=>nav.route([player.x,player.z],[x,z]),lookAt:([x,z])=>{player.yaw=Math.atan2(x-player.x,z-player.z);},
  step(n=1){return Array.from({length:n},()=>frame(1/30));},draw,
  targets:P,
  geometry:()=>({calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,webgl2:renderer.getContext() instanceof WebGL2RenderingContext,scene:branch.root.name})};
}else{
 let prev=performance.now();
 function loop(now){const d=Math.min(.054,(now-prev)/1000);prev=now;if(keys.size){frame(d);draw();}requestAnimationFrame(loop);}
 requestAnimationFrame(loop);
}
resize();useView(params.get('view')||'northWide');
document.documentElement.dataset.sceneReady='yes';
window.dispatchEvent(new Event('statePreviewReady'));
}
