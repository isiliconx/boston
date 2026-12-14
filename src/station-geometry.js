import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RectAreaLightUniformsLib} from 'three/addons/lights/RectAreaLightUniformsLib.js';

const boxGeo=new T.BoxGeometry(), cylGeo=new T.CylinderGeometry(.5,.5,1,10),
  ballGeo=new T.SphereGeometry(.5,10,7), capGeo=new T.CapsuleGeometry(.25,.5,4,10),
  planeGeo=new T.PlaneGeometry();
// Keep the original linear (including over-white) light levels in the
// instance buffer. A tinted status LED can share a draw with a diffuser.
const fixtures=new T.MeshBasicMaterial();
const axisY=new T.Vector3(0,1,0), defaultQuat=new T.Quaternion();
const rotY = y => new T.Quaternion().setFromAxisAngle(axisY,y);
let ltc=false;

export function maker(frame, base) {
  const group=new T.Group();
  const frameCache=new Map();
  const frameAt=d=>{
    const key=Math.round(d*100000)*.00001;
    if(!frameCache.has(key))frameCache.set(key,frame(key));
    return frameCache.get(key);
  };
  const at=(x,y,d)=>new T.Vector3(x,y,0).applyQuaternion(frameAt(d).quaternion).add(frameAt(d).position).sub(base);
  const profile=(d,p)=>typeof p==='function'?p(d,frameAt(d).spacing??4.35):p;
  const acc=new Map(), inst = new Map(), owns = [], signs=new Set();
  const dummy=new T.Object3D();
  function addGeometry(mat,g){
    if(!acc.has(mat))acc.set(mat,[]);
    acc.get(mat).push(g);
  }
  function makeStrip(d0,d1,row,material,opts={}){
    if(d1-d0<.025)return;
    const cols=row.length,seg=Math.max(1,Math.ceil((d1-d0)/(opts.step??1.8)));
    const pos=[],uv=[],color=[],idx=[];
    for(let j=0;j<=seg;j++) {
      const d=d0+(d1-d0)*j/seg;
      const pts=row.map(p=>profile(d,p));
      let u=opts.uOffset??0;
      for(let i=0;i<cols;i++){
        const [x,y,tu]=pts[i];
        if(i)u+=Math.hypot(x-pts[i-1][0],y-pts[i-1][1]);
        const p=at(x,y,d);pos.push(...p);
        const texU=(tu??u)/(opts.tileU??2.06),texD=(d+(opts.texOffset??0))/(opts.tileD??2.06);
        uv.push(...(opts.swapUV?[texD,texU]:[texU,texD]));
        if(material.vertexColors){
          const v=opts.shade?opts.shade(x,y,d):1;
          if(Array.isArray(v))color.push(...v);else color.push(v,v,v);
        }
        if(j<seg&&i<cols-1){
          const i0=j*cols+i;
          idx.push(i0,i0+1,i0+cols,i0+cols,i0+1,i0+cols+1);
        }
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    if(material.vertexColors)g.setAttribute('color',new T.Float32BufferAttribute(color,3));
    g.setIndex(idx);g.computeVertexNormals();addGeometry(material,g);
  }
  function plate(d,pos2,uv2,mat) {
    const g=new T.BufferGeometry(),pos=pos2.flatMap(([x,y])=>at(x,y,d).toArray());
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv2??pos2.flatMap(([x,y])=>[x*.48,y*.48]),2));
    if(mat.vertexColors)g.setAttribute('color',new T.Float32BufferAttribute(pos2.flatMap(()=>[1,1,1]),3));
    if(pos2.length===4)g.setIndex([0,1,2,0,2,3]);
    g.computeVertexNormals();addGeometry(mat,g);
  }
  function addInstance(g,mat) {
    const tint=mat.userData.fixture?mat.color:null;
    const m=tint?fixtures:mat;
    if(!inst.has(m))inst.set(m,new Map());
    const byGeom=inst.get(m);
    if(!byGeom.has(g))byGeom.set(g,[]);
    byGeom.get(g).push({matrix:dummy.matrix.clone(),tint});
  }
  function instance(g,m,x,y,d,sx,sy,sz,yaw=0,rotation=null) {
    dummy.position.copy(at(x,y,d));
    dummy.quaternion.copy(frameAt(d).quaternion).multiply(yaw ? rotY(yaw) : defaultQuat);
    if(rotation)dummy.quaternion.multiply(rotation);
    dummy.scale.set(sx,sy,sz);dummy.updateMatrix();
    addInstance(g,m);
  }
  function box(m,x,y,d,w,h,l,yaw=0){instance(boxGeo,m,x,y,d,w,h,l,yaw)}
  function cyl(m,x,y,d,w,h,len=w,rotation=null){instance(cylGeo,m,x,y,d,w,h,len,0,rotation)}
  function orb(m,x,y,d,w,h,len=w,rotation=null){instance(ballGeo,m,x,y,d,w,h,len,0,rotation)}
  function capsule(m,x,y,d,w,h,len=w,rotation=null){instance(capGeo,m,x,y,d,w,h,len,0,rotation)}
  function rod(m,a,b,w,shape=cylGeo) {
    const p=at(...a),q=at(...b),dir=q.clone().sub(p),len=dir.length();
    if(len<=.01)return;
    dummy.position.copy(p).lerp(q,.5);
    dummy.quaternion.setFromUnitVectors(axisY,dir.divideScalar(len));
    dummy.scale.set(w,len,w);dummy.updateMatrix();
    addInstance(shape,m);
  }
  function sign(mat,x,y,d,width,height,yaw, both=false) {
    signs.add(mat);
    instance(planeGeo,mat,x,y,d,width,height,1,yaw);
    if(both)instance(planeGeo,mat,x,y+.0001,d,width,height,1,yaw+Math.PI);
  }
  function light(color,intensity,dist,x,y,d){
    const l=new T.PointLight(color,intensity,dist,2);
    l.position.copy(at(x,y,d));group.add(l);return l;
  }
  function area(color,intensity,width,length,x,y,d,aim=0){
    if(!ltc){RectAreaLightUniformsLib.init();ltc=true;}
    const l=new T.RectAreaLight(color,intensity,width,length);
    l.position.copy(at(x,y,d));
    l.quaternion.copy(frameAt(d).quaternion).multiply(new T.Quaternion().setFromEuler(new T.Euler(-Math.PI*.5,0,aim)));
    group.add(l);return l;
  }
  let densePlatform=false;
  function compactFixtures() {densePlatform=true;}
  function packSmallBatches(){
    // Most repeated hardware stays instanced. In the visually dense stations,
    // combining tiny same-material batches gives a better draw-call/VRAM
    // tradeoff. Keep the exact vertices, UVs, materials and shadow flags.
    for(const [mat,byShape] of inst){
      if(mat.isMeshBasicMaterial||mat.transparent||mat.vertexColors)continue;
      const baked=acc.get(mat)??[];
      if(Number(baked.length>0)+byShape.size<2)continue;
      if(baked.length&&Boolean(mat.userData?.stationRoofCaster)!==Boolean(mat.userData?.stationHardwareCaster))continue;
      let vertices=baked.reduce((sum,g)=>sum+g.attributes.position.count,0);
      for(const [g,items] of byShape)vertices+=g.attributes.position.count*items.length;
      if(vertices>5000)continue;
      const extras=[];
      for(const [g,items] of byShape)for(const {matrix} of items)extras.push(g.clone().applyMatrix4(matrix));
      const fused=mergeGeometries([...baked,...extras]);
      for(const geom of extras)geom.dispose();
      if(!fused)continue;
      for(const geom of baked)geom.dispose();
      inst.delete(mat);
      acc.set(mat,[fused]);
      if(!baked.length)fused.userData.stationCaster=Boolean(mat.userData?.stationHardwareCaster);
    }
  }
  function finalize() {
    if(densePlatform)packSmallBatches();
    for(const [mat,geos] of acc) {
      const out=geos.length===1?geos[0]:mergeGeometries(geos);
      if(!out)throw new Error('Station geometry format mismatch');
      if(geos.length>1)for(const g of geos)g.dispose();
      const m=new T.Mesh(out,mat);m.receiveShadow=!mat.transparent;
      m.castShadow=!mat.transparent&&Boolean(out.userData?.stationCaster??mat.userData?.stationRoofCaster);
      group.add(m);owns.push(out);
    }
    for(const [mat,bg] of inst)for(const [g,arr] of bg){
      const m=new T.InstancedMesh(g,mat,arr.length);
      arr.forEach(({matrix,tint},i)=>{
        m.setMatrixAt(i,matrix);
        if(tint)m.setColorAt(i,tint);
      });
      m.instanceMatrix.needsUpdate=true;
      if(m.instanceColor)m.instanceColor.needsUpdate=true;
      m.computeBoundingSphere();m.receiveShadow=!mat.transparent&&!mat.isMeshBasicMaterial;
      m.castShadow=!mat.transparent&&Boolean(mat.userData?.stationHardwareCaster);
      group.add(m);
    }
    group.position.copy(base);
    const dispose=()=>{
      group.removeFromParent();
      for(const o of group.children)if(o.isInstancedMesh)o.dispose();
      for(const g of owns)g.dispose();
      for(const m of signs){m.map?.dispose();m.dispose();}
      group.clear();
    };
    return {group,dispose};
  }
  return {group,at,frameAt,profile,strip:makeStrip,plate,box,cyl,orb,capsule,rod,sign,light,area,compactFixtures,finalize};
}
export function archPoints(center, radius, crown) {
  const spring=crown-radius*.80, bottom=-.56;
  return [[center-radius,bottom],[center-radius,spring],
    ...Array.from({length:17},(_,i)=>{const t=Math.PI-(i+1)*Math.PI/18;return [center+Math.cos(t)*radius,spring+Math.sin(t)*(crown-spring)]}),
    [center+radius,spring],[center+radius,bottom]];
}
