import * as T from 'three';
import {makeKenmoreCanopy} from '../../../src/kenmore-canopy.js';
import {makeKenmoreSurface} from '../../../src/kenmore-street.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
const canvas=document.querySelector('canvas'),g=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
g.setSize(1440,880);g.toneMapping=T.ACESFilmicToneMapping;g.toneMappingExposure=1.08;
const scene=new T.Scene();scene.background=new T.Color(0x8adafb);
const env=new T.PMREMGenerator(g),rim=new RoomEnvironment();
scene.environment=env.fromScene(rim,.034).texture;scene.environmentIntensity=.86;
const camera=new T.PerspectiveCamera(45,1440/880,.04,1000);
scene.add(new T.HemisphereLight(0xe7f5ff,0x706a5a,1.70));const sun=new T.DirectionalLight(0xffedc6,3.1);sun.position.set(13,36,-28);scene.add(sun);
const district=makeKenmoreSurface();district.update({ordinal:219});scene.add(district.root);
const form=makeKenmoreCanopy();form.root.position.y=.172;scene.add(form.root);
function shot(x,y,z,ax,ay,az,fov){
 camera.position.set(x,y,z);camera.lookAt(ax,ay,az);camera.fov=fov;camera.updateProjectionMatrix();g.render(scene,camera);
 return {triangles:g.info.render.triangles,calls:g.info.render.calls};
}
window.proof=shot;window.ready=true;
