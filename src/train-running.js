import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {Batch} from './trainGeo.js';
import {bogie,rollingAxle} from './trainBody.js';

const unit=new T.Vector3(1,1,1), axleAxis=new T.Vector3(1,0,0);
const q=new T.Quaternion(), m=new T.Matrix4(), v=new T.Vector3();
const halfTurn=new T.Matrix4().makeRotationY(Math.PI);

function floorMask(mat,p){
  if(p.id!=='type8'&&p.id!=='type9')return mat;
  const step=p.id==='type9'?6.62:6.25,upper=p.id==='type9'?.28:.23;
  mat.customProgramCacheKey=()=>`rolling-floor-${p.id}`;
  mat.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wheelInCar;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nwheelInCar=(instanceMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 wheelInCar;')
      .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
        float deck=${p.floor.toFixed(3)}+(abs(wheelInCar.z)>${step.toFixed(2)}?${upper.toFixed(3)}:0.);
        if(wheelInCar.y>deck-.044)discard;`);
  };
  return mat;
}
function wheelGeometry(p,m,low){
  const wheels=new Batch();rollingAxle(wheels,m,p,low);
  const parts=wheels.finish();
  for(const o of parts.children){
    const n=o.geometry.attributes.position.count,c=new Float32Array(n*3),color=o.material.color;
    for(let i=0;i<n;i++)color.toArray(c,i*3);
    o.geometry.setAttribute('color',new T.BufferAttribute(c,3));
  }
  const merged=mergeGeometries(parts.children.map(o=>o.geometry));
  for(const o of parts.children)o.geometry.dispose();
  return merged;
}
function trucks(root,p,m,low,center=false){
  const n=center?1:2,b=new Batch(),z=center?0:p.wheelbase;
  if(low)b.box(m.primer,0,Math.min(p.sill-.019,p.floor-.179),z,p.width*.77,.27,p.heritage?2.30:3.54);
  else bogie(b,m,p,z,center);
  const group=new T.Group();group.name=center?'running-center':'running-outers';
  b.finish(group,original=>{
    const geo=original.geometry.translate(0,0,-z);
    const I=new T.InstancedMesh(geo,original.material,n);
    I.name=original.name;I.instanceMatrix.setUsage(T.DynamicDrawUsage);
    return I;
  });
  root.add(group);
  return group;
}
export function buildRunningGear(root,p,mats,low){
  const outer=trucks(root,p,mats,low);
  const middle=p.articulated?trucks(root,p,mats,low,true):null;
  const material=floorMask(new T.MeshStandardMaterial({name:'rolling wheelsets',vertexColors:true,
    metalness:.53,roughness:.45,side:T.DoubleSide}),p);
  const depth=floorMask(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide}),p);
  const wheels=new T.InstancedMesh(wheelGeometry(p,mats,low),material,middle?6:4);
  wheels.name='running-wheels';wheels.instanceMatrix.setUsage(T.DynamicDrawUsage);
  wheels.customDepthMaterial=depth;root.add(wheels);
  const gear=bindRunningGear(root,p,depth);
  orientRunningGear(gear,0);
  // Fixed conservative culling envelope covers the suspension travel in
  // ordinary service without rebuilding spheres for each instance per frame.
  for(const part of [...outer.children,...(middle?.children??[]),wheels]){
    part.computeBoundingSphere();part.boundingSphere.radius+=1.20;
  }
  const edge=p.wheelbase+p.bogieAxle*.5+p.wheel*1.019;
  // The box Three.js would derive by rotating a box around each tyre
  // greatly overstates the true wheel's radial envelope.
  wheels.boundingBox=new T.Box3(new T.Vector3(-1.20,-p.wheel*.019,-edge),
    new T.Vector3(1.20,p.wheel*2.019,edge));
  return {material,depth};
}
export function bindRunningGear(root,p,depth){
  const outer=root.getObjectByName('running-outers'),middle=root.getObjectByName('running-center');
  const wheels=root.getObjectByName('running-wheels');
  wheels.customDepthMaterial=depth;
  const rests=[-p.wheelbase,p.wheelbase,...(middle?[0]:[])];
  const supports=rests.map(center=>{
    const name='truck-pivot:'+center;
    let carrier=root.getObjectByName(name);
    if(!carrier){
      carrier=new T.Group();carrier.name=name;carrier.position.z=center;
      root.add(carrier);
    }
    return {center,carrier,span:p.bogieAxle*(center===0?.88:1)};
  });
  return {supports,outer,middle,wheels,radius:p.wheel};
}
export function wheelPhase(travel,radius){return -((travel/radius)%(Math.PI*2));}

export function orientRunningGear(gear,travel){
  for(const [i,{carrier,span,center}] of gear.supports.entries()){
    carrier.updateMatrix();
    const base=carrier.matrix;
    if(center!==0){
      const j=i;
      if(center<0)m.multiplyMatrices(base,halfTurn);
      for(const o of gear.outer.children){
        o.setMatrixAt(j,center<0?m:base);
        o.instanceMatrix.needsUpdate=true;
      }
    }else for(const o of gear.middle.children){
      o.setMatrixAt(0,base);o.instanceMatrix.needsUpdate=true;
    }
    for(let j=0;j<2;j++){
      const shift=(j-.5)*span;
      q.setFromAxisAngle(axleAxis,wheelPhase(travel-center-shift,gear.radius));
      m.compose(v.set(0,gear.radius,shift),q,unit).premultiply(base);
      gear.wheels.setMatrixAt(i*2+j,m);
    }
  }
  gear.wheels.instanceMatrix.needsUpdate=true;
}
