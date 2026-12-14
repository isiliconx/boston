import * as T from 'three';
import {Batch,silk} from './trainGeo.js';

export const pocketDoor=p=>p.id==='red'||p.id==='orange';

function mask(material,previous){
  const key=previous?.customProgramCacheKey()??'depth';
  material.customProgramCacheKey=()=>key+'/CRRC door pocket';
  material.onBeforeCompile=(shader,renderer)=>{
    previous?.onBeforeCompile(shader,renderer);
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
      attribute float pocketLimit;
      varying float insidePocket;
    `).replace('#include <begin_vertex>',`#include <begin_vertex>
      insidePocket=sign(instanceColor.x)*(position.z+instanceColor.x-pocketLimit);
    `).replace('#include <color_vertex>',T.ShaderChunk.color_vertex.replace('vColor.xyz *= instanceColor.xyz;', ''));
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float insidePocket;')
      .replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(insidePocket>.007) discard;');
  };
  return material;
}

export function pocketMaterials(){
  const surfaces=new Map();
  const depth=mask(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide}));
  return {
    mesh(original){
      let material=surfaces.get(original.material);
      if(!material){
        material=mask(original.material.clone(),original.material);
        surfaces.set(original.material,material);
      }
      // The only instance's red channel carries the signed leaf translation.
      // The shader uses it for clipping, not tint. Each cloned car owns its
      // own attribute while all window/profile vertices remain shared.
      const leaf=new T.InstancedMesh(original.geometry,material,1);
      leaf.instanceColor=new T.InstancedBufferAttribute(new Float32Array(3),3).setUsage(T.DynamicDrawUsage);
      leaf.name=original.name;leaf.renderOrder=original.renderOrder;
      leaf.customDepthMaterial=depth;
      return leaf;
    },
    depth,
    dispose(){for(const m of surfaces.values())m.dispose();depth.dispose();}
  };
}

export function movePocket(d,travel){
  for(const mesh of d.group.children){
    const attribute=mesh.instanceColor;
    if(attribute.array[0]===Math.fround(travel))continue;
    attribute.setX(0,travel);
    attribute.needsUpdate=true;
  }
}

export function doorSill(b,m,{s,z,w,y,x,crrc,detail}){
  const W=w-.020,X=d=>s*(x+d);
  // Floor datum stays unchanged. The two polished edges are the tops of
  // a horizontal extrusion; the dark middle is a recessed guide channel.
  b.box(m.vent,X(-.056),y-.017,z,.231,.046,W);
  b.box(m.exteriorDark,X(-.014),y-.001,z,.094,.016,W-.019);
  b.box(crrc?m.threshold:m.vent,X(-.014),y+.004,z,.070,.010,W-.045);
  for(const d of [-.044,-.019,.007,.029]){
    b.box(m.rubber,X(d),y+.008,z,.004,.004,W-.053);
  }
  b.box(m.silver,X(-.147),y+.005,z,.049,.014,W);
  b.box(m.chrome,X(+.059),y-.003,z,.018,.020,W+.015);
  b.box(m.exteriorGrey,X(+.066),y-.017,z,.010,.016,W+.017);
  if(crrc)b.box(m.exteriorDark,X(+.044),y-.032,z,.074,.034,W+.038);
  if(crrc&&detail)for(const u of [-.25,0,.25]){
    const ez=z+u*W;
    b.box(m.doorInset,X(+.065),y-.010,ez,.011,.014,.066);
    b.box(m.exteriorDark,X(+.0708),y-.015,ez,.002,.008,.042);
  }
  for(const d of [-1,1]){
    const zz=z+d*(W*.5-.033);
    b.box(m.vent,X(-.014),y+.007,zz,.084,.010,.026);
    if(detail)for(const k of [-.117,.045])
      b.rod(m.wheel,[X(k),y+.009,zz],[X(k),y+.012,zz],.0052,6);
  }
  // The fasteners between the jambs are flush and very sparse.
  if(detail)for(const d of [-.32,0,.32])
    b.rod(m.exteriorGrey,[X(-.151),y+.011,z+d*W],[X(-.151),y+.013,z+d*W],.0045,6);
}

export function doorPortal(b,m,atlas,{s,z,lo,hi,w,sideX,doorOrdinal,detail}){
  const btm=lo+.017,cap=hi-.032,r=s>0?m.starDoor:m.portDoor;
  const ys=[btm,lo+.126,lo+.55,lo+1.15,cap];
  const drawStrip=(mat,A,B,dir)=>{
    const edge=z+dir*w*.5;
    const pt=(p,y)=>[s*(sideX(y)+p[0]),y,edge+dir*p[1]];
    for(let i=1;i<ys.length;i++){
      const u=ys[i-1],v=ys[i];b.quad(mat,pt(A,u),pt(B,u),pt(B,v),pt(A,v));
    }
  };
  for(const d of [-1,1]){
    const a=z+d*w*.5,f=(y,dx,dz)=>[s*(sideX(y)+dx),y,a+d*dz];
    // Stations see the bright rolled hem and deep black rubber. From the
    // aisle, only the fixed guide cheek and contact/wear strips are visible.
    drawStrip(m.exteriorGrey,[+.011,.037],[+.023,.014],d);
    drawStrip(m.exteriorDark,[+.023,.014],[-.039,.006],d);
    drawStrip(m.rubber,[-.039,.006],[-.065,.018],d);
    drawStrip(m.exteriorDark,[-.065,.018],[-.080,.006],d);
    drawStrip(m.vent,[-.080,.006],[-.130,.024],d);
    drawStrip(m.doorInset,[-.130,.024],[-.135,.092],d);
    drawStrip(m.wallSeam,[-.136,.092],[-.137,.101],d);
    drawStrip(m.chrome,[-.132,.021],[-.134,.026],d);
    drawStrip(m.vent,[-.135,.092],[-.118,.113],d);
    drawStrip(m.rubber,[-.118,.113],[-.104,.121],d);
    // The liner and rolled lip turn back at the head and at the drip stop.
    if(detail)for(const y of [btm+.016,cap-.015]){
      b.quad(m.vent,f(y,-.113,.024),f(y,-.134,.033),f(y,-.134,.091),f(y,-.112,.099));
      for(const off of [.059]){
        b.rod(m.wheel,f(y,-.133,off),f(y,-.139,off),.0044,6);
      }
    }
    const labelY=hi-.365;
    silk(b,atlas,'verticalCaution',f(labelY,-.144,.066),.047,.454,[0,0,s]);
    const id=String.fromCharCode(65+doorOrdinal)+(d===1?'1':'2');
    silk(b,atlas,'jamb'+id,f(labelY+.270,-.146,.066),.042,.028,[0,0,s]);
    if(d===1){
      const lightY=hi-.127;
      b.box(m.vent,...f(lightY,-.141,.067),.020,.086,.054);
      b.rod(m.exteriorDark,f(lightY,-.153,.067),f(lightY,-.163,.067),.017,8);
      b.rod(r,f(lightY,-.164,.067),f(lightY,-.170,.067),.0135,8);
      if(detail)for(const q of [-.031,.031])b.rod(m.wheel,f(lightY+q,-.149,.067),f(lightY+q,-.154,.067),.0037,6);
      // Small outer pilot and a recessed rectangular staff panel; no user
      // controls are implied by these visible fixtures.
      const y=hi-.115;
      b.box(m.exteriorGrey,...f(y,.017,.094),.013,.074,.046);
      b.rod(m.exteriorDark,f(y,.023,.094),f(y,.029,.094),.014,8);
      b.rod(r,f(y,.029,.094),f(y,.036,.094),.0105,8);
      if(doorOrdinal===0&&detail){
        const k=lo+.956;
        b.box(m.exteriorDark,...f(k,.012,.114),.014,.109,.051);
        b.box(m.silver,...f(k,.020,.114),.009,.088,.038);
        b.rod(m.rubber,f(k-.017,.026,.114),f(k-.017,.031,.114),.009,7);
      }
    }
  }
  const X=sideX(hi);
  b.box(m.exteriorDark,s*(X-.052),hi-.023,z,.072,.036,w-.008);
  b.box(m.vent,s*(X-.092),hi-.012,z,.060,.021,w-.021);
  b.box(m.chrome,s*(X-.091),hi-.023,z,.012,.008,w-.037);
  b.box(m.rubber,s*(X-.068),hi-.025,z,.009,.006,w-.052);
  if(detail)for(const dir of [-1,1]){
    const zz=z+dir*(w*.5-.074);
    b.rod(m.wheel,[s*(X-.071),hi-.030,zz],[s*(X-.071),hi-.035,zz],.005,7);
  }
}

export function helpPoint(b,m,atlas,s,z,y,sideX){
  const x=sideX(y),P=(d,h,j)=>[s*(x-d),y+h,z+j];
  b.round(m.ivory,...P(.126,.00,0),.084,.308,.142,.029);
  b.round(m.vent,...P(.174,.00,0),.015,.243,.102,.009);
  b.round(m.exteriorDark,...P(.183,.061,0),.008,.050,.052,.008);
  for(let j=-1;j<=1;j++)b.box(m.rubber,...P(.189,.061+j*.013,0),.006,.004,.040);
  b.rod(m.exteriorDark,P(.184,-.032,0),P(.195,-.032,0),.016,10);
  b.rod(m.exteriorGrey,P(.196,-.032,0),P(.202,-.032,0),.011,10);
  silk(b,atlas,'helpPoint',P(.185,-.079,0),.085,.041,[0,0,s]);
  for(const d of [-1,1])b.rod(m.wheel,P(.180,d*.109,0),P(.185,d*.109,0),.0042,6);
}


// Photographic reference: Door Open button at Bowdoin, February 2016
// (Wikimedia Commons). No photograph or decal pixels are used.
export function bowdoinButton(batch,m,atlas,{p,s,z,sideX,detail}){
 const y=p.floor+.96,there=z+s*(p.doorW*.5+.109),x=sideX(y),glow=new Batch();
 for(const out of [-1,1]){
  const face=s*(out>0?x+.011:x-.094),look=out*s,base=face+look*.009;
  const rod=(b,material,rx,ry,rz,r,n)=>b.rod(material,
    [rx,ry,rz],[rx+look*.006,ry,rz],r,n);
  rod(batch,m.releaseBezel,base,y,there,.062,detail?16:11);
  rod(batch,m.rubber,base+look*.007,y,there,.038,detail?18:12);
  rod(batch,m.releaseLens,base+look*.013,y,there,.027,detail?16:11);
  silk(batch,atlas,'bowdoinGlyph',[base+look*.020,y,there],.046,.040,[0,0,-look]);
  for(let n=0;n<8;n++){
   const a=n*Math.PI/4,Y=y+Math.sin(a)*.032,Z=there+Math.cos(a)*.032;
   rod(glow,m.releaseGlow,base+look*.019,Y,Z,.0032,5);
  }
  if(detail)for(const a of [-1.57,.52,2.62]){
   const Y=y+Math.sin(a)*.051,Z=there+Math.cos(a)*.051;
   rod(batch,m.silver,base+look*.005,Y,Z,.005,7);
   rod(batch,m.rubber,base+look*.010,Y,Z,.0018,5);
  }
 }
 const group=glow.finish();
 group.visible=false;return group;
}
