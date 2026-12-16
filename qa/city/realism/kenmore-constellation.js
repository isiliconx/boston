import * as T from 'three';
import {prepareLayers} from '../../../src/materials.js';
import {beaconPoint} from '../../../src/kenmore-beacon-plan.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {makeKenmoreFloors,kenmorePoint} from '../../../src/kenmore-floors.js';
import {makeKenmoreHalls} from '../../../src/kenmore-hall-art.js';
import {makeKenmorePlatforms} from '../../../src/kenmore-platform-art.js';
import {makeKenmoreNeighborhood} from '../../../src/kenmore-neighborhood.js';
import {KENMORE_DECK,KENMORE_PAID_DECK} from '../../../src/kenmore-fit.js';
import {createTrain} from '../../../src/train.js';
import {kenmoreConnectedAtX} from '../../../src/kenmore-track.js';
const canvas=document.querySelector('canvas'),g=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
g.setSize(1380,900);g.toneMapping=T.ACESFilmicToneMapping;g.toneMappingExposure=1.03;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(63,1380/900,.035,1300);
const pm=new T.PMREMGenerator(g),room=new RoomEnvironment();scene.environment=pm.fromScene(room,.036).texture;room.dispose();
scene.background=new T.Color(0x6c99b8);
const ambient=new T.HemisphereLight(0xfff4e1,0x414a41,.36);scene.add(ambient);
const sun=new T.DirectionalLight(0xffedcc,2.45);sun.position.set(-45,42,-39);scene.add(sun);
let plan,halls,blocks,street;
async function init(){await prepareLayers();
 plan=makeKenmoreFloors();halls=makeKenmoreHalls(plan,{local:true});blocks=makeKenmorePlatforms(plan,{local:true,previewTracks:true});
street=makeKenmoreNeighborhood(plan,{local:true});street.update({ordinal:214,time:3600});
scene.add(halls.root,blocks.group,street.root);
const points=[];
for(const z of [-16.5,7.45])for(const x of [-31,-12,8,27]){const l=new T.PointLight(z>0?0xf1e5d4:0xe6f0ff,11.6,17.1,2);l.position.set(x,KENMORE_DECK+3.20,z);points.push(l);scene.add(l);}
for(const [x,z] of [[-12,-5],[1,-11],[9,-3],[5,3],[-11,12]]){const l=new T.PointLight(0xffedda,9.25,9.5,2);l.position.set(x,KENMORE_PAID_DECK+1.92,z);points.push(l);scene.add(l);}
const train=createTrain({route:'Green-D',label:'3914',headsign:'GOVERNMENT CENTER',variant:{fleet:'type9',cars:1,detail:'low'}}),car=train.cars[0];
scene.add(car.group);car.group.position.set(24,KENMORE_DECK-.34,kenmoreConnectedAtX('70150',plan.origin.x+24).z-plan.origin.z);car.group.rotation.y=-Math.PI*.5+.081;
train.update({door:0,speed:0,time:2,night:.25,overhead:true});
const eye=(d,n,up=1.61)=>{const [x,z]=beaconPoint(d,n);return [x,plan.outdoorY(x,z,'beacon')+up,z];};
const shots={
 'mint-escalator':{a:[-8.08,KENMORE_DECK+1.61,7.03],b:[7.7,KENMORE_DECK+2.44,2.16],f:62},
 'outbound-island':{a:[-30.5,KENMORE_DECK+1.62,-10.51],b:[9,KENMORE_DECK+2.18,-12.82],f:58},
 'inbound-arrival':{a:[-9.9,KENMORE_DECK+1.62,.14],b:[23.2,KENMORE_DECK+1.73,6.82],f:53},
 'paid-hall':{a:[-6.74,KENMORE_PAID_DECK+1.63,-1.65],b:[13.47,KENMORE_PAID_DECK+1.66,-8.62],f:68},
 'busway-landing':{a:[-14.7,KENMORE_PAID_DECK+1.63,1.96],b:[-7.73,KENMORE_PAID_DECK+1.54,-2.2],f:64},
 'sun-at-beacon':{a:[-2.57,1.90,-42.36],b:[8.5,2.22,-46.50],f:66},
 'beacon-pavement':{a:eye(2.9,.30),b:eye(-4,0,.80),f:58},
 'beacon-forward':{a:eye(.72,0),b:eye(23,.3,1.81),f:64},
 'west-crosswalk-attached':{a:[-116.91,3.61,-17.6],b:[-117.24,2.37,10.9],f:57},
 'west-refuge':{a:[-117.06,3.71,4.21],b:[-85.69,3.34,5.4],f:61},
 'beacon-across':{a:eye(.72,.1),b:[-14.2,4.2,15.35],f:56},
 'commonwealth-mouth':{a:[.25,3.00,25.42],b:[-1.60,2.88,31.48],f:56},
 'commonwealth-over-step':{a:[.3288,2.95,29.05],b:[.3288,.10,34.10],f:56},
 'commonwealth-from-flight':{a:[.3288,2.24,31.87],b:[.3288,2.45,23.98],f:57} ,
 'kenmore-wide':{a:[34.45,2.51,-8.95],b:[-4.82,4.93,19.41],f:59}
};
function shot(id,t){
 const f=shots[id];camera.position.set(...f.a);camera.lookAt(...f.b);camera.fov=f.f;camera.updateProjectionMatrix();
 const ext=f.a[1]>.95;
 scene.environmentIntensity=ext?.69:.33;ambient.intensity=ext?1.60:.42;sun.intensity=ext?2.65:0;
 for(const l of points)l.visible=!ext;
 scene.fog=ext?new T.FogExp2(0x9cb4c1,.0031):new T.FogExp2(0x161b18,.0178);
 scene.background.set(ext?0x87acc3:0x161b18);halls.update(t);
 street.update({time:t,camera,night:0,rain:id==='beacon-pavement'?.51:0,ordinal:218});g.render(scene,camera);return {triangles:g.info.render.triangles,calls:g.info.render.calls};
}
window.proof=shot;window.cases=Object.keys(shots);window.ready=true;
}
init().catch(e=>{console.error(e);throw e});
