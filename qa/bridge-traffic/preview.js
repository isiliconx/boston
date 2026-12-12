import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {createFrame} from '../../src/geometry.js';
import {bridgeTrafficPlan,createBridgeTraffic} from '../../src/bridge-traffic.js';

const path=(await fetch('../../data/network.json').then(r=>r.json())).paths.find(x=>x.id==='Red-3-0');
const frame=createFrame(path), plan=bridgeTrafficPlan(path), d0=(plan.start+plan.end)*.5;
const scene=new T.Scene(),renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(1200,704,false);renderer.toneMapping=T.ACESFilmicToneMapping;
document.body.append(renderer.domElement);
const camera=new T.PerspectiveCamera(59,1200/704,.08,1800);
const hemi=new T.HemisphereLight('#e0edff','#9b9583',1.62);scene.add(hemi);
const sun=new T.DirectionalLight('#ffecca',2.8);sun.position.set(1,8,4);scene.add(sun);
const pm=new T.PMREMGenerator(renderer);scene.environment=pm.fromScene(new RoomEnvironment(),.026).texture;
const at=(d,x,y)=>{
 const m=frame(d),u=new T.Vector3(x-(m.spacing*.5),y,0);return u.applyQuaternion(m.quaternion).add(m.position)
}
function slab(x0,x1,y,mat){
 const v=[],na=[];
 for(let d=plan.start;d<plan.end;d+=4){
  const n=Math.min(plan.end,d+4);
  for(const a of [[d,x0],[d,x1],[n,x1],[d,x0],[n,x1],[n,x0]]){
   const p=at(...a,y);v.push(...p);
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));
 g.computeVertexNormals();scene.add(new T.Mesh(g,mat));
}
const road=new T.MeshStandardMaterial({color:0x383a39,roughness:.90,side:T.DoubleSide});
const paint=new T.MeshStandardMaterial({color:0xc6ccc8,roughness:.78,side:T.DoubleSide});
const yellow=new T.MeshStandardMaterial({color:0xb9aa66,roughness:.78,side:T.DoubleSide});
const shoulder=new T.MeshStandardMaterial({color:0x616553,roughness:.86,side:T.DoubleSide});
slab(-16,16,-.443,road);slab(-3.8,3.8,-.39,shoulder);
for(const [w,mat] of [[4.21,yellow],[7.88,paint],[11.48,paint]]){
 slab(w,w+.10,-.432,mat);slab(-w-.10,-w,-.432,mat);
}
const water=new T.Mesh(new T.PlaneGeometry(4200,4500),new T.MeshStandardMaterial({color:0x485f64,roughness:.31}));
water.rotation.x=-Math.PI*.5;water.position.copy(frame(d0).position);water.position.y=-.48;scene.add(water);
const flow=createBridgeTraffic({scene,path,frame,quality:'high'});
window.show=(t=7.8,n=0,view='near')=>{
 scene.environmentIntensity=n?.21:.75;
 hemi.intensity=n?.28:1.62;sun.intensity=n?.54:2.8;
 const sky=n?'#182445':'#a9c8d6';scene.background=new T.Color(sky);scene.fog=new T.Fog(sky,180,1300);
 if(view==='hero'){
  camera.position.copy(at(d0-13,-4.75,12.6));camera.lookAt(at(d0+43,0,.27));
 }else{
  camera.position.copy(at(d0-11,2.9,2.6));camera.lookAt(at(d0+50,7.81,.57));
 }
 flow.update({d:d0,night:n,wet:n?.83:0,time:t});
 renderer.render(scene,camera);
 return {draws:renderer.info.render.calls,triangles:renderer.info.render.triangles,view};
};
window.qa=window.show();
