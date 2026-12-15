import * as T from 'three';
import {cutStationGeometry} from './station-voids.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RectAreaLightUniformsLib} from 'three/addons/lights/RectAreaLightUniformsLib.js';

const boxGeo=new T.BoxGeometry(), cylGeo=new T.CylinderGeometry(.5,.5,1,10),
  ballGeo=new T.SphereGeometry(.5,10,7), capGeo=new T.CapsuleGeometry(.25,.5,4,10),
  planeGeo=new T.PlaneGeometry();
// Keep the original linear (including over-white) light levels in the
// instance buffer. A tinted status LED can share a draw with a diffuser.
const fixtures=new T.MeshBasicMaterial();
const axisX=new T.Vector3(1,0,0), axisY=new T.Vector3(0,1,0), defaultQuat=new T.Quaternion();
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
  const dummy=new T.Object3D(), inverse=new T.Quaternion(), vertex=new T.Vector3();
  let cuts=[];
  const cutHardware=new Map();
  const setVoids=items=>{cuts=items};
  function stripCut(mat,g,coords){
    const result=coords?cutStationGeometry(g,coords,cuts):g;
    if(result!==g)g.dispose();
    if(result)addGeometry(mat,result);
  }
  function addGeometry(mat,g){
    if(!acc.has(mat))acc.set(mat,[]);
    acc.get(mat).push(g);
  }
  function makeStrip(d0,d1,row,material,opts={}){
    if(d1-d0<.025)return;
    const cols=row.length,seg=Math.max(1,Math.ceil((d1-d0)/(opts.step??1.8)));
    const pos=[],uv=[],color=[],idx=[],coords=cuts.length?[]:null;
    for(let j=0;j<=seg;j++) {
      const d=d0+(d1-d0)*j/seg;
      const pts=row.map(p=>profile(d,p));
      let u=opts.uOffset??0;
      for(let i=0;i<cols;i++){
        const [x,y,tu]=pts[i];
        if(i)u+=Math.hypot(x-pts[i-1][0],y-pts[i-1][1]);
        const p=at(x,y,d);pos.push(...p);
        if(coords)coords.push(x,y,d);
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
    g.setIndex(idx);g.computeVertexNormals();stripCut(material,g,coords);
  }
  function plate(d,pos2,uv2,mat) {
    const g=new T.BufferGeometry(),pos=pos2.flatMap(([x,y])=>at(x,y,d).toArray());
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv2??pos2.flatMap(([x,y])=>[x*.48,y*.48]),2));
    if(mat.vertexColors)g.setAttribute('color',new T.Float32BufferAttribute(pos2.flatMap(()=>[1,1,1]),3));
    if(pos2.length===4)g.setIndex([0,1,2,0,2,3]);
    g.computeVertexNormals();stripCut(mat,g,cuts.length?pos2.flatMap(([x,y])=>[x,y,d]):null);
  }
  function addInstance(g,mat,d,reach) {
    if(cuts.length&&cuts.some(c=>d+reach>c.low[2]&&d-reach<c.high[2])){
      const f=frameAt(d);
      inverse.copy(f.quaternion).invert();
      const origin=f.position.clone().sub(base);
      const arr=g.attributes.position,coords=[];
      for(let i=0;i<arr.count;i++){
        vertex.fromBufferAttribute(arr,i).applyMatrix4(dummy.matrix).sub(origin).applyQuaternion(inverse);
        coords.push(vertex.x,vertex.y,d-vertex.z);
      }
      const bounds=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
      for(let i=0;i<coords.length;i++){
        const k=i%3,v=coords[i];
        bounds[k]=Math.min(bounds[k],v);bounds[3+k]=Math.max(bounds[3+k],v);
      }
      const near=cuts.filter(c=>c.low.every((v,k)=>bounds[k+3]>v&&bounds[k]<c.high[k]));
      if(near.length){
        const baked=g.clone().applyMatrix4(dummy.matrix);
        const result=cutStationGeometry(baked,coords,near);
        baked.dispose();
        if(result!==baked){
          if(result){
            // Hardware and shell can have separate shadow semantics even
            // when they share the same palette material.
            if(!cutHardware.has(mat))cutHardware.set(mat,[]);
            cutHardware.get(mat).push(result);
          }
          return;
        }
      }
    }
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
    addInstance(g,m,d,Math.hypot(sx,sy,sz)*.51+.035);
  }
  function box(m,x,y,d,w,h,l,yaw=0,pitch=0){
    instance(boxGeo,m,x,y,d,w,h,l,yaw,pitch?new T.Quaternion().setFromAxisAngle(axisX,pitch):null);
  }
  function cyl(m,x,y,d,w,h,len=w,rotation=null){instance(cylGeo,m,x,y,d,w,h,len,0,rotation)}
  function orb(m,x,y,d,w,h,len=w,rotation=null){instance(ballGeo,m,x,y,d,w,h,len,0,rotation)}
  function capsule(m,x,y,d,w,h,len=w,rotation=null){instance(capGeo,m,x,y,d,w,h,len,0,rotation)}
  function rod(m,a,b,w,shape=cylGeo) {
    const p=at(...a),q=at(...b),dir=q.clone().sub(p),len=dir.length();
    if(len<=.01)return;
    dummy.position.copy(p).lerp(q,.5);
    dummy.quaternion.setFromUnitVectors(axisY,dir.divideScalar(len));
    dummy.scale.set(w,len,w);dummy.updateMatrix();
    addInstance(shape,m,(a[2]+b[2])*.5,Math.abs(a[2]-b[2])*.5+w*.51+.035);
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
      const baked=acc.get(mat)??[],clipped=cutHardware.get(mat)??[];
      const collect=clipped.length>0&&(!baked.length||Boolean(mat.userData?.stationRoofCaster)===Boolean(mat.userData?.stationHardwareCaster));
      const originals=collect?[...baked,...clipped]:baked;
      if(Number(originals.length>0)+byShape.size<2)continue;
      if(baked.length&&Boolean(mat.userData?.stationRoofCaster)!==Boolean(mat.userData?.stationHardwareCaster))continue;
      let vertices=originals.reduce((sum,g)=>sum+g.attributes.position.count,0);
      for(const [g,items] of byShape)vertices+=g.attributes.position.count*items.length;
      if(vertices>16400)continue;
      const extras=[];
      for(const [g,items] of byShape)for(const {matrix} of items)extras.push(g.clone().applyMatrix4(matrix));
      const fused=mergeGeometries([...originals,...extras]);
      for(const geom of extras)geom.dispose();
      if(!fused)continue;
      for(const geom of originals)geom.dispose();
      if(collect)cutHardware.delete(mat);
      inst.delete(mat);
      acc.set(mat,[fused]);
      if(!baked.length)fused.userData.stationCaster=Boolean(mat.userData?.stationHardwareCaster);
    }
  }
  // Bake only static paper-and-enamel inserts with identical finishes.
  // Printed forward direction panels remain separate for tactile/ray
  // selection. Never bake mutable departures, emissive clocks, or
  // image-mapped heritage panels. Keep the actual pixel dimensions; the
  // padded edges keep mip filtering out of the next sign.
  function packSignSheets(){
    if(typeof document==='undefined')return;
    const sheets=new Map();
    for(const mat of signs){
      const patch=mat.userData?.stationSheet;
      const list=inst.get(mat)?.get(planeGeo);
      if(!patch||!list?.length||inst.get(mat).size!==1||cutHardware.has(mat)||acc.has(mat))continue;
      const {width:w,height:h}=mat.map.image;
      const key=[patch,w,mat.emissiveIntensity,mat.roughness,mat.metalness].join('/');
      if(!sheets.has(key))sheets.set(key,[]);
      const pool=sheets.get(key);
      let q=pool.at(-1);
      if(!q||q.height+h+16>2048){q={rows:[],height:0};pool.push(q)}
      q.rows.push({mat,w,h,y:q.height+8,list});q.height+=h+16;
    }
    for(const pool of sheets.values())for(const {height,rows} of pool){
      if(rows.length<2)continue;
      const bitmap=document.createElement('canvas'),ctx=bitmap.getContext('2d'),geo=[];
      bitmap.width=rows[0].w;bitmap.height=height;
      for(const {mat,w,h,y,list} of rows){
        const image=mat.map.image;
        ctx.drawImage(image,0,y);
        ctx.drawImage(image,0,0,w,1,0,y-8,w,8);
        ctx.drawImage(image,0,h-1,w,1,0,y+h,w,8);
        for(const {matrix}of list){
          const baked=planeGeo.clone().applyMatrix4(matrix),uv=baked.attributes.uv;
          for(let i=0;i<uv.count;i++)uv.setY(i,1-(y+h*(1-uv.getY(i)))/height);
          geo.push(baked);
        }
        inst.delete(mat);signs.delete(mat);mat.map.dispose();mat.dispose();
      }
      const sheet=rows[0].mat.clone(),map=new T.CanvasTexture(bitmap);
      map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;sheet.map=sheet.emissiveMap=map;
      signs.add(sheet);acc.set(sheet,geo);
    }
  }
  function finalize() {
    if(densePlatform){packSignSheets();packSmallBatches()}
    for(const [mat,geos] of acc) {
      const out=geos.length===1?geos[0]:mergeGeometries(geos);
      if(!out)throw new Error('Station geometry format mismatch');
      if(geos.length>1)for(const g of geos)g.dispose();
      const m=new T.Mesh(out,mat);m.receiveShadow=!mat.transparent;
      m.castShadow=!mat.transparent&&Boolean(out.userData?.stationCaster??mat.userData?.stationRoofCaster);
      group.add(m);owns.push(out);
    }
    for(const [mat,geos] of cutHardware){
      const out=geos.length===1?geos[0]:mergeGeometries(geos);
      if(!out)throw new Error('Clipped station hardware geometry mismatch');
      if(geos.length>1)for(const g of geos)g.dispose();
      const mesh=new T.Mesh(out,mat);
      mesh.receiveShadow=!mat.transparent&&!mat.isMeshBasicMaterial;
      mesh.castShadow=!mat.transparent&&Boolean(mat.userData?.stationHardwareCaster);
      group.add(mesh);owns.push(out);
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
  return {group,at,frameAt,profile,strip:makeStrip,plate,box,cyl,orb,capsule,rod,sign,light,area,compactFixtures,setVoids,finalize};
}
export function archPoints(center, radius, crown) {
  const spring=crown-radius*.80, bottom=-.56;
  return [[center-radius,bottom],[center-radius,spring],
    ...Array.from({length:17},(_,i)=>{const t=Math.PI-(i+1)*Math.PI/18;return [center+Math.cos(t)*radius,spring+Math.sin(t)*(crown-spring)]}),
    [center+radius,spring],[center+radius,bottom]];
}
