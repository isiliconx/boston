import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {makeWaterEntryStudy} from '../../src/state-water-study.js';
import {makeCityHallGateStudy} from '../../src/state-cityhall-vestibule.js';
const q=new URLSearchParams(location.search),dark=q.has('closed'),city=q.has('cityhall');
const gl=new T.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:true,preserveDrawingBuffer:true});
gl.setSize(1248,810);gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=dark?.97:1.05;gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFSoftShadowMap;
const s=new T.Scene(),camera=new T.PerspectiveCamera(57,1248/810,.04,80),env=new RoomEnvironment();
const pmrem=new T.PMREMGenerator(gl);s.environment=pmrem.fromScene(env,.016).texture;s.environmentIntensity=city?.32:dark?.44:.65;
env.dispose();pmrem.dispose();
s.background=new T.Color(dark?0x272631:0xb6c3ca);s.fog=new T.Fog(dark?0x332e35:0xadb5b8,22,75);
const scene=city?makeCityHallGateStudy({open:q.has('open')}):makeWaterEntryStudy({variant:dark?'dated-night-reference-closed':'day-reference-open'});
const sun=new T.DirectionalLight(dark?0xf2bcb3:0xffebd2,dark?.43:1.73);
sun.position.set(4.52,7.25,-1.12);sun.castShadow=true;
sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8});sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.018;
s.add(sun,new T.HemisphereLight(dark?0x93a1c6:0xebf1f0,dark?0x575965:0x958d82,dark?.71:1.53),scene.root);
if(dark){
 const l=new T.PointLight(0xeeaab6,9.4,8.4,1.69);l.position.set(3.87,3.89,-3.18);s.add(l);
}
const backdrop=new T.Mesh(new T.PlaneGeometry(64,64),new T.MeshStandardMaterial({color:0x676563}));
backdrop.rotation.x=-Math.PI/2;backdrop.position.set(0,-3.86,1);s.add(backdrop);
const shots={
 left:[[3.43,1.67,-4.03],[.01,1.37,1.06],51],
 head:[[2.76,1.61,-3.57],[.16,1.41,.87],57],
 open:[[-.03,1.61,-.95],[-.08,-.99,5.32],64],
 below:[[.04,-.07,4.03],[.07,1.48,-.27],49],
 side:[[-2.93,1.58,-.91],[-.95,1.55,2.30],48]
};
const cityAngles={face:[[-.30,1.615,-2.18],[.18,1.36,2.86],64], booth:[[1.28,1.63,-1.43],[-.55,1.35,2.75],66], inside:[[.219,1.65,1.86],[.23,1.40,-1.18],60]};
const v=city?cityAngles[q.get('view')||'face']:shots[q.get('view')||'left'];camera.position.set(...v[0]);camera.lookAt(...v[1]);camera.fov=v[2];camera.updateProjectionMatrix();
gl.render(s,camera);window.ready={calls:gl.info.render.calls,triangles:gl.info.render.triangles,closed:city?scene.physical.replaysDocumentedClosedAppearance:scene.closed};
