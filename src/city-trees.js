import * as T from 'three';
import {rng,clamp} from './city-materials.js';
import {forestLayer,leafCluster} from './forest-appearance.js';

const up=new T.Vector3(0,1,0);
const C=n=>new T.Color(n);
const P=(x,y,z)=>new T.Vector3(x,y,z);
function makeCanopy(){
 const s=768,c=document.createElement('canvas');c.width=c.height=s;
 const ctx=c.getContext('2d'),r=rng(227881);
 const ivy=[0x768165,0x869067,0x939773,0x6a795c,0x7d8a63,0xa5aa7e,0x555e48,0x7a8158];
 for(let io=0;io<23;io++){
  const theta=io*2.39996,reach=(.12+r()*.32)*s;
  const cx=s*.5+Math.cos(theta)*reach,cy=s*.5+Math.sin(theta)*reach;
  const leaves=99+Math.floor(r()*158);
  for(let i=0;i<leaves;i++){
   const a=r()*Math.PI*2,d=Math.sqrt(r())*(41+r()*57),x=cx+Math.cos(a)*d,y=cy+Math.sin(a)*d*.61;
   const stem=r()*Math.PI*2,leaf=3+r()*9,w=leaf*(.55+r()*.49);
   if(x<3+leaf||y<3+leaf||x>s-3-leaf||y>s-3-leaf)continue;
   ctx.save();ctx.translate(x,y);ctx.rotate(stem);
   ctx.fillStyle='#'+ivy[Math.floor(r()*ivy.length)].toString(16).padStart(6,'0');
   ctx.beginPath();
   ctx.moveTo(-leaf,0);ctx.quadraticCurveTo(-leaf*.28,-w,leaf,0);ctx.quadraticCurveTo(leaf*.26,w,-leaf,0);ctx.fill();
   ctx.strokeStyle='rgba(31,43,22,.24)';ctx.lineWidth=.55;ctx.beginPath();ctx.moveTo(-leaf,0);ctx.quadraticCurveTo(0,-.35,leaf*.87,0);ctx.stroke();
   ctx.restore();
  }
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 return tex;
}
function makeBark(){
 const s=256,c=document.createElement('canvas');c.width=c.height=s;
 const ctx=c.getContext('2d'),r=rng(77173);
 ctx.fillStyle='#76736c';ctx.fillRect(0,0,s,s);
 for(let i=0;i<380;i++){
  const x=r()*s,y=r()*s,w=.3+r()*3.2,h=3+r()*78;
  ctx.strokeStyle=r()<.46?'rgba(28,24,19,.35)':'rgba(181,185,171,.25)';
  ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);
  ctx.bezierCurveTo(x+6*r()-3,y+h*.36,x+7*r()-3.5,y+h*.68,x+6*r()-3,y+h);ctx.stroke();
 }
 const tex=new T.CanvasTexture(c);tex.wrapT=tex.wrapS=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;
 return tex;
}
export function createTrees(){
 const leafTexture=makeCanopy(),scan=forestLayer('broadleaf'),wood=forestLayer('bark'),barkTexture=wood??makeBark();
 const barkNormal=forestLayer('bark_normal',{color:false});
 const leaf=new T.MeshStandardMaterial({color:0xffffff,map:leafTexture,roughness:.91,metalness:0,side:T.DoubleSide,alphaTest:.37,alphaToCoverage:true});
 const leafDistance=leaf.clone();
 const bark=new T.MeshStandardMaterial({color:wood?0xb4aca0:0xffffff,map:barkTexture,roughness:.91,normalMap:barkNormal,normalScale:new T.Vector2(.5,.5),bumpMap:barkNormal?null:barkTexture,bumpScale:.047});
 const cone=new T.CylinderGeometry(.42,1,1,7,1),card=new T.PlaneGeometry(2,2);
 const sprig=scan?leafCluster(1,false):null;
 if(sprig)sprig.scale(2,2,1);
 const leafNear=scan?new T.MeshStandardMaterial({color:0xe7edd8,map:scan,roughness:.83,side:T.DoubleSide,alphaTest:.31,alphaToCoverage:true}):null;
 if(leafNear){scan.anisotropy=4;leafNear.shadowSide=T.DoubleSide}

 const year={value:1},greens={value:0};
 function shadeLeaf(material,distant){
  material.name=distant?'City canopy · layered distance':'City canopy · detailed';
  material.customProgramCacheKey=()=>distant?'city-foliage-volume':'city-foliage-near';
  material.onBeforeCompile=shader=>{
   shader.uniforms.leafAmount=year;shader.uniforms.leafAutumn=greens;
   shader.vertexShader=`varying vec3 livingLeaf;
    varying vec3 leafCard;
    ${distant?'varying vec3 leafAcross;':''}
   `+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    mat4 leafTransform=modelMatrix*instanceMatrix;
    livingLeaf=(leafTransform*vec4(position,1.)).xyz;
    vec3 origin=leafTransform[3].xyz;
    leafCard=vec3(position.xy,fract(dot(origin,vec3(.1841,.3473,.1759))));
    ${distant?'leafAcross=normalize(mat3(viewMatrix)*leafTransform[0].xyz);':''}
   `);
   shader.fragmentShader=`varying vec3 livingLeaf;
    varying vec3 leafCard;
    ${distant?'varying vec3 leafAcross;':''}
    uniform float leafAmount; uniform float leafAutumn;
   `+shader.fragmentShader.replace('#include <alphatest_fragment>',`
    float eyeFade=smoothstep(.95,3.1,length(livingLeaf-cameraPosition));
    float keptForWinter=step(.70,vColor.r);
    float retained=mix(leafAmount,1.0,keptForWinter);
    float mask=fract(sin(dot(gl_FragCoord.xy,vec2(81.716,16.355)))*8417.923);
    if(eyeFade<.998&&mask>eyeFade)discard;
    diffuseColor.a *= mix(.26,1.0,retained);
    float colourSeason=leafAutumn*(1.-keptForWinter);
    diffuseColor.rgb *= mix(vec3(1.),vec3(1.35,.92,.51),colourSeason);
    #include <alphatest_fragment>

    // Our atlas reflectance is measured before high sun; the old fill used
    // the un-tinted map here. Shade the smaller branch sprays and preserve
    // the deep greens instead of raising each back face to the same grey.
    float phase=leafCard.z*6.283185;
    float volume=.5+.5*sin(leafCard.x*6.4+leafCard.y*4.3+phase)
        *sin(leafCard.y*6.1-leafCard.x*4.9+phase*.67);
    float edge=smoothstep(-.58,.67,leafCard.y);
    float lightPocket=.67+.18*edge+.15*volume;
    ${distant?`
     diffuseColor.rgb*=lightPocket*mix(vec3(.82,.94,.72),vec3(.97,.98,.96),colourSeason);
    `:`
     diffuseColor.rgb*=(.79+.11*edge+.10*volume)*mix(vec3(.79,.91,.72),vec3(.97,.98,.96),colourSeason);
    `}
    // Limited scattered transmission after material, vertex and per-tree
    // color, not an un-tinted emissive card. Old back-face factor was .12.
    totalEmissiveRadiance+=diffuseColor.rgb*(gl_FrontFacing?.014:.052);
   `);
   if(distant)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    // Use a convex crown-normal field over the same two triangles. The
    // real branch plane still controls the alpha silhouette. Strong sky
    // pickup migrates across the rounded clump with the sun.
    vec3 crownUp=mat3(viewMatrix)*vec3(0.,1.,0.);
    vec2 face=clamp(leafCard.xy,vec2(-1.),vec2(1.));
    vec3 crown=normal*(.94-.26*dot(face,face))+
      leafAcross*(face.x*.66)+crownUp*(.31+face.y*.92);
    normal=normalize(mix(normal,normalize(crown),.76));
   `);
  };
 }
 shadeLeaf(leaf,false);shadeLeaf(leafDistance,true);
 if(leafNear)shadeLeaf(leafNear,false);
 function add(group,trees,lod,withShadows=false){
  const near=lod==='near',mid=lod==='mid';
  const trunks=[],cover=[],twigs=[];
  const o=new T.Object3D();
  const dir=P(0,0,0);
  function branch(from,to,rad,tint){
   dir.copy(to).sub(from);
   o.position.copy(from).lerp(to,.5);o.quaternion.setFromUnitVectors(up,dir.clone().normalize());
   o.scale.set(rad,dir.length(),rad);o.updateMatrix();trunks.push([o.matrix.clone(),tint]);
  }
  function patch(at,yaw,roll,sx,sy,tint,scanned=false){
   o.position.copy(at);o.rotation.set(scanned?Math.sin(yaw*1.27)*1.03:Math.sin(yaw*1.8)*.19,yaw,roll,'YXZ');
   o.scale.set(sx,sy,1);o.updateMatrix();(scanned?twigs:cover).push([o.matrix.clone(),tint]);
  }
  for(const row of trees){
   const [x,z,h,seed,y,radius=0]=row,r=rng(seed+42558),a=r()*Math.PI*2;
   const shape=r(), evergreen=shape>.90;
   const crown=radius>0?clamp(radius,.85,h*.61):h*(evergreen?.19:.24+r()*.15);
   const tiltX=(r()-.5)*h*.19,tiltZ=(r()-.5)*h*.17;
   const stem=C(0xd1c7af).multiplyScalar(.69+r()*.24);
   const crownY=.33+r()*.19;
   const top=P(x+tiltX,y+h*.89,z+tiltZ),fork=P(x+tiltX*.61,y+h*crownY,z+tiltZ*.61);
   if(near||mid){
    branch(P(x,y-.08,z),fork,h*(.012+r()*.009),stem);
    branch(fork,top,h*.0112,stem.clone().multiplyScalar(.94));
   }
   const detailed=near&&!evergreen&&!!sprig,patchCount=detailed?9:near?6:mid?4:2;
   for(let i=0;i<patchCount;i++){
    const arc=a+i*2.399963,reach=i===0?.10:crown*(.29+r()*.54),sx=Math.cos(arc)*reach,sz=Math.sin(arc)*reach;
    const vertical=evergreen?.44+.45*(1-i/patchCount):Math.max(crownY+.13,.49+r()*.46);
    const tip=P(x+sx+tiltX*.6,y+h*vertical,z+sz+tiltZ*.6);
    const reduce=evergreen?1-i*.07:1;
    if(near){
     const prior=fork.clone().lerp(top,clamp((vertical-.57)*1.3,0,.55));
     const split=prior.clone().lerp(tip,.49+r()*.21);
     split.x+=(r()-.5)*crown*.18;split.z+=(r()-.5)*crown*.18;
     if(i%2===0){branch(prior,split,h*(.0047+r()*.004)*reduce,stem);branch(split,tip,h*.0039*reduce,stem);}
     else branch(prior,tip,h*(.0046+r()*.0047)*reduce,stem);
     if(i>0){
      const side=P(tip.x+Math.cos(arc+.79)*crown*.35,tip.y+h*(.065+r()*.13),tip.z+Math.sin(arc+.79)*crown*.35);
      branch(prior.lerp(tip,.6),side,h*.0032,stem);
     }
    }
    const palette=evergreen?0xe1e6d9:[0x9eab7b,0x9ca781,0x96a17d,0xb6b18a,0x93ad89][Math.floor(r()*5)];
    const tint=C(palette).multiplyScalar(evergreen?1:.68+r()*.27);
    const sw=crown*((near?.58:.84)+r()*.36)*reduce,sy=sw*(evergreen?.77:.64+r()*.45);
    if(detailed){
     const col=C([0xd6dab4,0xd3d8ba,0xd7d2a7,0xacc798][i%4]).multiplyScalar(.86+r()*.13);
     patch(tip,arc,r()*.77-.39,sw*.87,sy*.93,col,true);
     const breadth=(r()-.5)*crown*.30;
     const fork=P(tip.x+Math.cos(arc+1.51)*breadth,tip.y+(r()-.51)*h*.156,tip.z+Math.sin(arc+1.51)*breadth);
     patch(fork,arc+1.04,r()*.49-.25,sw*.843,sy*.808,col,true);
     // The canopy tier centre remains fuller, with scanned sprays defining
     // its outer rim and keeping the existing far/evergreen budgets intact.
     if(i%3===1)patch(tip,arc+.39,.19,sw*.93,sy*.88,tint.clone().multiplyScalar(.96),false);
    }else{
     patch(tip,arc,a*.2,sw,sy,tint);
     if(near)patch(tip,arc+1.24,.12,sw*.91,sy*.91,tint.clone().multiplyScalar(evergreen?1:.87));
    }
   }
  }
  for(const [items,mat,geo] of [[trunks,bark,cone],[cover,near?leaf:leafDistance,card],[twigs,leafNear,sprig]]){
   if(!items.length)continue;
   const mesh=new T.InstancedMesh(geo,mat,items.length);mesh.userData.sharedGeometry=true;
   for(let i=0;i<items.length;i++){mesh.setMatrixAt(i,items[i][0]);mesh.setColorAt(i,items[i][1])}
   mesh.castShadow=withShadows;
   mesh.computeBoundingSphere();group.add(mesh);
  }
 }
 return {add,update(ordinal){
  if(!Number.isFinite(ordinal))ordinal=181;
  const smooth=T.MathUtils.smoothstep;
  year.value=smooth(ordinal,100,140)*(1-smooth(ordinal,278,315));
  greens.value=smooth(ordinal,235,284)*(1-smooth(ordinal,303,324));
 },dispose(){leaf.dispose();leafDistance.dispose();leafNear?.dispose();scan?.dispose();sprig?.dispose();barkNormal?.dispose();bark.dispose();leafTexture.dispose();barkTexture.dispose();cone.dispose();card.dispose();}};
}
