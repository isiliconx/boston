import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {createPedestrian} from '../../src/people-rig.js';
import {preparePeople} from '../../src/people-assets.js';
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
document.body.style.margin='0';document.body.append(r.domElement);
r.setSize(960,632);r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.02;
const scene=new T.Scene();
const pmrem=new T.PMREMGenerator(r),roomkit=new RoomEnvironment();
scene.environment=pmrem.fromScene(roomkit,.071).texture;scene.environmentIntensity=.32;
const sky=new T.HemisphereLight(0xd7e4f4,0x8c8273,1.44);scene.add(sky);
const key=new T.DirectionalLight(0xfff1d9,2.35);key.position.set(-4.32,5.92,3.41);scene.add(key);
const fill=new T.DirectionalLight(0xadc4e3,.21);fill.position.set(4,5,-3);scene.add(fill);
const cam=new T.PerspectiveCamera(45,960/632,.023,75);
const makeMat=(color,roughness)=>new T.MeshStandardMaterial({color,roughness});
const place=(w,h,d,x,y,z,m)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.receiveShadow=true;scene.add(o);return o};
place(24,.06,16,0,-.03,0,makeMat(0x9c9284,.9));
for(let j=-9;j<=9;j++)for(let i=-3;i<=4;i++){place(.455,.006,.31,j*.465+(i%2)*.23,.001,i*.317,makeMat([0xa49b8b,0x9f9587,0x9a8f82,0xaa9e8b][Math.abs(7*j+11*i)%4],.91));}
scene.background=new T.Color(0xbcc2c1);
const bench=place(.96,.075,.60,0,.45,-.26,makeMat(0x773d31,.61));
const back=place(.96,.39,.037,0,.684,-.57,bench.material);
const canopy=place(4.1,.22,3.4,-1.36,2.2,1.2,makeMat(0x777067,.62));
canopy.castShadow=true;
let actor;
window.prep=async txt=>{
 const a=atob(txt),p=new Uint8Array(a.length);for(let i=0;i<a.length;i++)p[i]=a.charCodeAt(i);
 await preparePeople(p.buffer);
};
window.study=({eye='mid',style=8,lod='near',pose='walk',room=0,phase=2.138,steps=32,shelter=false}={})=>{
 actor?.dispose();actor=createPedestrian({style,lod,phase,bag:room===1?false:'tote',initialPose:pose,activity:null});
 scene.add(actor.root);
 bench.visible=back.visible=pose==='sit';
 canopy.visible=shelter; r.shadowMap.enabled=key.castShadow=shelter;
 key.shadow.mapSize.setScalar(512);
 const cabin=room===1;
 key.intensity=room===0?2.35:room===1?.51:.32;fill.intensity=room===0?.2:.10;
 sky.intensity=room===0?1.44:room===1?.85:.69;
 sky.color.setHex(room===1?0xffd6ad:room===2?0xb0c6ce:0xd7e4f4);
 scene.environmentIntensity=room===0?.32:room===1?.42:.19;
 scene.background.setHex(room===0?0xbcc2c1:0x423e39);
 const groundOn=v=>{v.y=.0025;return v;};
 for(let i=0;i<=steps;i++){
  actor.root.position.set(0,0,pose==='walk'?(i-steps)*1.22/24:0);
  actor.root.rotation.y=.253;
  actor.animate(1/24,{pose,speed:pose==='walk'?1.22:0,quality:lod,cabin,ground:groundOn,lighting:cabin?'cabin-tunnel':room===2?'platform-tunnel':'outdoor',lookYaw:.12,lookDown:pose==='phone'?.27:.018,
   sun:shelter?undefined:key.position,sunAmount:room===0?1:0,contactGround:groundOn});
 }
 if(eye==='face'){cam.position.set(.295,1.55,1.28);cam.lookAt(.017,1.55,.013);}
 else if(eye==='sole'){cam.position.set(.46,.65,2.1);cam.lookAt(.06,.107,0);}
 else if(eye==='phone'){cam.position.set(.95,1.31,2.39);cam.lookAt(.02,1.12,0);}
 else if(eye==='hand'){cam.position.set(.14,1.28,2.4);cam.lookAt(.015,1.16,0);}
 else if(eye==='cabin'){cam.position.set(.217,1.71,2.76);cam.lookAt(.04,.84,0);}
 else{cam.position.set(1.1,1.61,4.12);cam.lookAt(.015,.84,-.01);}
 r.render(scene,cam);
 const gl=r.getContext(),ge=gl.getError();if(ge||gl.isContextLost())throw Error('WebGL error '+ge);
 const p=new T.Vector3();
 return {tri:r.info.render.triangles,calls:r.info.render.calls,head:actor.bones.head?.getWorldPosition(p.clone()).toArray(),left:actor.rig.getObjectByName('foot_l').getWorldPosition(p.clone()).toArray(),images:actor.rig.children.length,hands:['hand_l','hand_r'].map(n=>actor.rig.getObjectByName(n).getWorldPosition(p).toArray()),jpg:r.domElement.toDataURL('image/jpeg',.94).split(',')[1]};
};
