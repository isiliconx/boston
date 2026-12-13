import * as T from 'three';
import {localRoadShapes} from './bridge-traffic.js';
import {rng} from './city-materials.js';

const up=new T.Vector3(0,1,0),reverse=new T.Quaternion().setFromAxisAngle(up,Math.PI);
const rubberQ=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),Math.PI*.5);
const colors=[0x303d4b,0xc6c6c2,0x514945,0x714640,0x292f36,0x6f797d,0x626353,0x4d5d59,0xb9c1be];
const smooth=T.MathUtils.smoothstep;
const mod=(r,n)=>(r%n+n)%n;

export function createStreetTraffic(path,frame,world){
 if(path.route!=='Green-E')return {update(){},dispose(){}};
 const s=path.sections.find(x=>x.type==='street'&&x.grade===3&&x.end-x.start>260);
 if(!s)return {update(){},dispose(){}};
 const start=s.start+12,end=s.end-14,span=end-start;
 const curbStops=path.stops.filter(s=>s.name==='Fenwood Road'||s.name==='Riverway');
 const localMid=frame((start+end)*.5).position,group=new T.Group();world.add(group);group.position.copy(localMid);
 group.name='Green E · Huntington curbside road traffic';
 const paint=new T.MeshStandardMaterial({color:0xffffff,roughness:.27,metalness:.34,side:T.DoubleSide});
 const windows=new T.MeshPhysicalMaterial({color:0x31414a,metalness:.32,roughness:.17,clearcoat:.5,clearcoatRoughness:.20,side:T.DoubleSide});
 const wheel=new T.MeshStandardMaterial({color:0x272721,roughness:.96});
 const glass=new T.MeshStandardMaterial({color:0xffffff,roughness:.25,emissive:0xffffff,emissiveIntensity:.05});
 const metal=new T.MeshStandardMaterial({color:0xb0b0a2,roughness:.62,metalness:.49});
 const shade=new T.MeshBasicMaterial({color:0x102025,transparent:true,opacity:.28,depthWrite:false});
 const paintbox=new T.BoxGeometry(),tire=new T.CylinderGeometry(.5,.5,1,10),o=new T.Object3D();
 const R=rng(630241),instances=[],cars=[],geometries=new Set([paintbox,tire]),materials=[paint,windows,wheel,glass,metal,shade];
 const boundingRadius=Math.max(100,span*.67);
 const batch=(geo,mat,n)=>{
  const mesh=new T.InstancedMesh(geo,mat,n);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,4.7,0),boundingRadius);
  mesh.receiveShadow=mat===paint;
  group.add(mesh);instances.push(mesh);return mesh;
 };
 const shell=localRoadShapes();
 for(let i=0;i<3;i++){
  const {profile,body,glass:panes}=shell[i],count=[7,5,2][i];
  geometries.add(body);geometries.add(panes);
  const mb=batch(body,paint,count),mp=batch(panes,windows,count),mw=batch(tire,wheel,count*4),mh=batch(tire,metal,count*4),ml=batch(paintbox,glass,count*4),ms=batch(paintbox,shade,count);
  for(let j=0;j<count;j++){
   const k=cars.length,dir=k%3===1?-1:1,first=k<2;
   const phase=first?0:R()*span,speed=7.0+R()*5.1;
   const color=new T.Color(colors[Math.floor(R()*colors.length)]);
   mb.setColorAt(j,color);
   for(let n=0;n<4;n++)ml.setColorAt(j*4+n,new T.Color(n<2?0xfff5e6:0xac201c));
   cars.push({profile,phase,speed,dir,i:j,parts:{mb,mp,mw,mh,ml,ms},first,rank:k});
  }
 }
 const point=new T.Vector3(),center=new T.Vector3(),quaternion=new T.Quaternion(),scale=new T.Vector3();
 const mat=new T.Matrix4();
 function transform(part,index,x,y,z,sx,sy,sz,wq=null){
  o.position.set(x,y,z).applyQuaternion(quaternion).add(center);
  o.quaternion.copy(quaternion);if(wq)o.quaternion.multiply(wq);
  o.scale.set(sx*scale.x,sy*scale.x,sz*scale.x);
  o.updateMatrix();part.setMatrixAt(index,o.matrix);
 }
 function update(time,night,wet,trainD,eyeD,roadHold=false){
  group.visible=eyeD>start-410&&eyeD<end+410;
  if(!group.visible)return;
  const streetCrossing=curbStops.find(stop=>Math.abs(trainD-stop.d)<41)
    ??(roadHold?curbStops.find(stop=>Math.abs(eyeD-stop.d)<45):null);
  paint.roughness=.32-.17*wet;windows.roughness=.22-.087*wet;glass.emissiveIntensity=.029+night*.32;
  for(const car of cars){
   const {profile,dir,phase,speed,first,i,rank,parts}=car;
   const scalar=mod(phase+speed*time,span),travel=dir>0?start+scalar:end-scalar;
   const trail=streetCrossing?Math.min(trainD-65,streetCrossing.d-64):trainD-65;
   const d=first?trail-rank*13.0-3.1*Math.sin(time*.68+rank):travel;
   const approach=Math.min(d-start,end-d);
   let f=smooth(approach,3.1,13);
   if(!first&&dir>0)f*=smooth(Math.abs(d-trainD-2),51,85);
   if(dir<0)f*=.78+.22*smooth(Math.abs(d-trainD),11,160);
   if(streetCrossing)f*=smooth(Math.abs(d-streetCrossing.d),34,49);
   const frameAt=frame(T.MathUtils.clamp(d,start,end));
   const lateral=dir>0?.04:-frameAt.spacing+.035;
   const localX=lateral+.12*Math.sin(time*.32+rank*.8);
   center.copy(point.set(localX,-.095,0).applyQuaternion(frameAt.quaternion).add(frameAt.position).sub(localMid));
   quaternion.copy(frameAt.quaternion);if(dir<0)quaternion.multiply(reverse);
   scale.setScalar(Math.max(.0001,f));mat.compose(center,quaternion,scale);
   parts.mb.setMatrixAt(i,mat);parts.mp.setMatrixAt(i,mat);
   const L=profile.length,W=profile.width,hi=profile.hood-.149;
   transform(parts.ms,i,0,.004,0,W*1.021,.013,L*.94);
   for(let n=0;n<4;n++){
    const side=n%2?1:-1,front=n<2?-1:1,Y=profile.wheel;
    transform(parts.mw,i*4+n,side*(W*.49-.074),Y,L*.309*front,Y*2,.175,Y*2,rubberQ);
    transform(parts.mh,i*4+n,side*(W*.49+.018),Y,L*.309*front,profile.hub*2,.02,profile.hub*2,rubberQ);
    transform(parts.ml,i*4+n,side*W*.34,hi,L*.5*front,W*.17,.071,.027);
   }
  }
  for(const item of instances)item.instanceMatrix.needsUpdate=true;
 }
 return {update,dispose(){
  group.removeFromParent();instances.forEach(m=>m.dispose());geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());group.clear();
 }};
}
