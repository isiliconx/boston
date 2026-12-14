import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {preparePeople,peopleModels} from '../../src/people-assets.js';
import {createPedestrian} from '../../src/people-rig.js';

const canvas=document.querySelector('canvas'),r=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
r.setSize(innerWidth,innerHeight,false);r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.09;
const scene=new T.Scene();scene.background=new T.Color('#424c53');
const generator=new T.PMREMGenerator(r);
scene.environment=generator.fromScene(new RoomEnvironment(),.071).texture;scene.environmentIntensity=.79;
const hemi=new T.HemisphereLight(0xe3edff,0x53483e,1.52);scene.add(hemi);
const sun=new T.DirectionalLight(0xffefdb,2.21);sun.position.set(-6,8,7);scene.add(sun);
const rim=new T.DirectionalLight(0x9dbdd1,1.18);rim.position.set(8,4,-6);scene.add(rim);
const cam=new T.PerspectiveCamera(31,innerWidth/innerHeight,.05,65);
const floor=new T.Mesh(new T.PlaneGeometry(100,100),new T.MeshStandardMaterial({color:0x707573,roughness:.96}));
floor.rotation.x=-Math.PI*.5;floor.position.y=-.002;scene.add(floor);
const bench=new T.Group();scene.add(bench);
const orange=new T.MeshStandardMaterial({color:0xb26e32,roughness:.52});
for(const x of [-.96,0,.96])for(const [y,z,sx,sy,sz] of [[.39,-.17,.51,.086,.49],[.66,-.381,.51,.48,.080]]){
 const o=new T.Mesh(new T.BoxGeometry(sx,sy,sz),orange);o.position.set(x,y,z);bench.add(o);
}
let actors=[];
window.capture=({styles=[0,1,2],pose='idle',angle='front',time=0,lod='near',cabin=false,dim=false}={})=>{
 for(const a of actors)a.dispose();
 actors=[];
 hemi.intensity=dim?.38:1.52;sun.intensity=dim?.20:2.21;rim.intensity=dim?.11:1.18;scene.environmentIntensity=dim?.21:.79;
 const eye=angle==='rear'?-1:1;
 styles.forEach((style,i)=>{
  const a=createPedestrian({style,lod,phase:i*.31,bag:true});scene.add(a.root);actors.push(a);
  a.root.position.x=(i-(styles.length-1)*.5)*.96;
  for(let j=0;j<9;j++)a.animate((time+.0001)/9,{speed:1.17,pose,cabin});
 });
 if(angle==='face'){
  cam.position.set(-.11,1.60,1.74);cam.lookAt(0,1.53,0);
 }else{
  cam.position.set(angle==='front'?-.45:angle==='rear'?1.55:3.25,1.40,eye*(angle==='quarter'?4.58:5.2));
  cam.lookAt(0,.90,0);
 }
 bench.visible=pose==='sit';
 r.render(scene,cam);
 const Q=new T.Vector3();return actors.map(a=> {
  const h=a.rig?.getObjectByName('head')?.getWorldPosition(new T.Vector3());
  const foot=a.rig?.getObjectByName('foot_l')?.getWorldPosition(new T.Vector3());
  const pelvis=a.rig?.getObjectByName('pelvis')?.getWorldPosition(new T.Vector3());
  return {ready:a.ready,head:h?.toArray(),foot:foot?.toArray(),pelvis:pelvis?.toArray(),hull:a.hull?.getSize(Q).toArray()};
 });
};
window.loaded=preparePeople(await (await fetch('/people.pack')).arrayBuffer()).then(()=>true);
window.poseTrace=()=>{
 const out=[];
 for(const [id,source] of peopleModels()){
  if(!id.endsWith('near'))continue;
  const {scene:rig,clips}=source,mix=new T.AnimationMixer(rig);rig.updateMatrixWorld(true);
  const names=['pelvis','head','spine03','foot_l','foot_r','ball_l','ball_r','hand_l','hand_r'];
  const trim=v=>v?.toArray().map(x=>Number(x.toFixed(3)));
  const bones=names.map(n=>rig.getObjectByName(n));const base=[id,names.map((x,i)=>[x,trim(bones[i]?.getWorldPosition(new T.Vector3()))])];out.push(base);
  rig.traverse(o=>{if(o.isMesh)base.push([o.name,o.material.name,o.material.color?.getHexString()]);});
  for(const c of clips){
   const a=mix.clipAction(c).play();
   const rows=[];const ts=Math.max(1,Math.round(c.duration/.24));
   for(let i=0;i<ts;i++){
    a.time=c.duration*i/ts;mix.update(0);rig.updateMatrixWorld(true);
    rows.push([Number(a.time.toFixed(2)), ...bones.map(b=>trim(b?.getWorldPosition(new T.Vector3())))]);
   }
   a.stop();out.push([id,c.name,c.duration,rows]);
  }
 }
 return out;
};
let motion;
window.startWalk=({style=10,pace=1.21}={})=>{
 for(const a of actors)a.dispose();actors=[];
 const actor=createPedestrian({style,lod:'near',phase:.51,bag:true});
 scene.add(actor.root);actors=[actor];bench.visible=false;
 actor.animate(.02,{pose:'idle'});
 motion={actor,t:0,pace};return actor.ready;
};
window.walkFrame=(time,render=true)=>{
 const m=motion;
 while(m.t<time-1e-6){
  const dt=Math.min(1/120,time-m.t);m.t+=dt;
  const speed=m.pace*T.MathUtils.smoothstep(m.t,0,.59);
  m.actor.root.position.z+=dt*speed;
  m.actor.animate(dt,{pose:speed>.16?'walk':'idle',speed,lookDown:.02});
 }
 const z=m.actor.root.position.z;
 cam.position.set(-2.9,1.41,z+3.71);cam.lookAt(0,.94,z);
 if(render)r.render(scene,cam);
 const bones=['pelvis','foot_l','foot_r'].map(n=>m.actor.rig?.getObjectByName(n)?.getWorldPosition(new T.Vector3()).toArray());
 return {time,z,bones,visible:m.actor.ready,pixels:r.info.render.triangles};
};
window.focusFade=()=>{
 const a=motion.actor, results=[],depthAtRest=new Map();
 const origin=a.root.getWorldPosition(new T.Vector3()),away=origin.clone().sub(a.bones.head.getWorldPosition(new T.Vector3()));
 away.y=0;if(away.length()<1e-4)away.set(0,0,1);else away.normalize();
 for(const dist of [1.40,.64,.47,.37,.20,1.30]){
  a.root.visible=true;
  const eye=origin.clone().addScaledVector(away,dist);eye.y+=1.63;
  a.fadeNear(eye);
  let masked=0,depthChanges=0,coated=0;
  a.rig.traverse(o=>{
   if(!o.isMesh||!o.visible)return;
   const materials=[o.material].flat();
   if(!depthAtRest.has(o))depthAtRest.set(o,materials.map(m=>m.depthWrite));
   materials.forEach((m,i)=>{
    if(m.depthWrite!==depthAtRest.get(o)[i])depthChanges++;
    // Coverage now stays compiled across a close pass. Check the shader's
    // actual uniform and depth flag, not whether the material was swapped.
    const shader={...T.ShaderLib.standard,defines:{...m.defines},uniforms:{}};
    m.onBeforeCompile(shader,r);
    const coverage=shader.uniforms.riderCoverage?.value;
    if(coverage==null)return;
    if(!shader.fragmentShader.includes('riderMask >= riderCoverage'))throw Error('Rider shader lost its fragment mask');
    coated++;
    if(coverage>0&&coverage<1)masked++;
    else if(a.root.visible&&coverage!==1)throw Error('Invalid visible rider coverage: '+coverage);
   });
  });
  results.push({dist,visible:a.root.visible,masked,coated,depthChanges});
 }
 return results;
};
