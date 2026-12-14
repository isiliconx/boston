import * as T from 'three';
import {mirrorRadiance} from './mirror-radiance.js';
import {clamp} from './geometry.js';
import {windshieldWipers,bladePose} from './trainFace.js';

// The side windows reflect the *other side of this car*, not the sky probe.
// Relative to the observer and the direction of the vestibule, project a
// camera through the actual pane. The reflection pass draws the one car,
// people included. Clip at the pane so that we don't reflect its outside skin.
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const bias=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
const reflectionState=()=>({
  matrix:{value:new T.Matrix4()},frame:{value:null},strength:{value:0},side:{value:1},exterior:{value:0}
});
// Solve for the two endpoint arcs of the blade, in its own normalized
// coordinates. The near tip traces the inner curve, the far tip the outer.
// The limits come from the actual desk linkage. Negative arm heights and
// mirrored hinges are handled by the signed local coordinates.
export function bladeField(){
 const unit={x:0,y:0,w:1,h:1,s:1};
 const {from:a,to:b}=bladePose(unit,0),mid=bladePose(unit,.5);
 const lift=mid.from[1]-a[1];
 return `
 float sweptBand(vec2 q,float extent){
  const vec2 tips=vec2(${a[0].toFixed(6)},${b[0].toFixed(6)});
  const vec2 apex=vec2(${mid.from[1].toFixed(6)},${mid.to[1].toFixed(6)});
  const float lift=${lift.toFixed(6)};
  vec2 track=apex-lift*q.x*q.x/(tips*tips);
  float hi=1.,lo=1.-2.*extent;
  vec2 base=apex.x-lift*vec2(lo*lo,hi*hi);
  vec2 t=clamp((q.y-base)/(apex.y-apex.x),0.,1.);
  vec2 edge=vec2(lo,hi)*mix(tips.xx,tips.yy,t);
  float gap=min(min(q.y-track.x,track.y-q.y),min(q.x-edge.x,edge.y-q.x));
  return smoothstep(-.017,.010,gap);
 }
 `;
}
export function fitGlazing(m,p){
 const state=reflectionState(),cabTint={value:0},wet={value:0},time={value:0},sweep={value:0},extent={value:0};
 const anchors=windshieldWipers(p).map(a=>new T.Vector4(a.x,a.y,a.s*a.w,a.h));
 while(anchors.length<4)anchors.push(new T.Vector4(16,16,1,1));
 Object.assign(m.userData,{wet,time,sweep,extent,cabTint,reflection:state});
 m.customProgramCacheKey=()=>'laminated-glazing-v12';
 m.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{cabinProject:state.matrix,cabinImage:state.frame,cabinReflect:state.strength,
   cabinSide:state.side,outerPane:state.exterior,cabTint,trainWet:wet,trainSeconds:time,swept:sweep,wipeEdge:extent,arms:{value:anchors}});
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
    uniform mat4 cabinProject;
    varying vec4 vCarReflection;
    varying vec3 vCarPane;
  `).replace('#include <begin_vertex>',`#include <begin_vertex>
    vCarReflection=cabinProject*modelMatrix*vec4(transformed,1.);
    vCarPane=position;`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
   varying vec4 vCarReflection;
   varying vec3 vCarPane;
   ${mirrorRadiance}
   uniform sampler2D cabinImage;
   uniform float cabinReflect,cabinSide,outerPane,cabTint,trainWet,trainSeconds,swept,wipeEdge;
   ${bladeField()}
   uniform vec4 arms[4];
   float paneRand(vec2 p){
    vec3 t=fract(p.xyx*vec3(.1031,.1030,.0973));
    t+=dot(t,t.yzx+33.33);return fract((t.x+t.y)*t.z);
   }
   float paneHaze(vec2 p){
    vec2 f=fract(p);f=f*f*(3.-2.*f);vec2 i=floor(p);
    return mix(mix(paneRand(i),paneRand(i+vec2(1.,0.)),f.x),
     mix(paneRand(i+vec2(0.,1.)),paneRand(i+vec2(1.,1.)),f.x),f.y);
   }
   float paneBeads(vec2 p,float seed){
    vec2 cell=floor(p),f=fract(p)-.5;
    vec2 d=vec2(paneRand(cell+seed),paneRand(cell+seed*1.6));
    f+=(d-.5)*.53;
    float q=length(f*vec2(1.15,.83+sin(d.y)*.42));
    return (1.-smoothstep(.025,.14,q))*step(.56,d.x);
   }
  `).replace('#include <opaque_fragment>',`
    vec3 point=vCarPane;
    bool sidePane=abs(point.x)>1.14 && abs(point.z)<9.83;
    vec2 coords=sidePane?point.zy:point.xy;
    float faceAngle=clamp(abs(dot(normalize(vNormal),normalize(vViewPosition))),0.,1.);
    float skim=pow(1.-faceAngle,3.);
    float wipe=1.;
    if(!sidePane && point.z<0. && swept>0.){
      for(int k=0;k<4;k++){
       vec2 q=(point.xy-arms[k].xy)/arms[k].zw;
       float windowArc=sweptBand(q,wipeEdge);
       wipe=min(wipe,1.-windowArc*swept*.94);
      }
    }
    float cloud=paneHaze(coords*vec2(3.4,2.6));
    float scuff=paneHaze(coords*vec2(58.,6.5)+cloud*.9);
    float smudge=max(0.,cloud-.42)*(.36+.64*scuff)*wipe;
    float drops=0.,trail=0.;
    if(trainWet>.002){
     vec2 grid=coords*vec2(35.,23.);
     grid.y+=trainSeconds*(.41+paneRand(vec2(floor(grid.x),1.))*.74);
     drops=(paneBeads(grid,.63)+.65*paneBeads(coords*vec2(82.,76.),.13))*trainWet*wipe;
     trail=trainWet*wipe*pow(paneHaze(coords*vec2(155.,2.5)+vec2(cloud,trainSeconds*.42)),7.);
    }
    float cabFace=step(5.,abs(point.z))*step(abs(point.x),1.18);
    float alpha=.159+.11*cabFace+.31*skim+smudge*.145+drops*.38+trail*.095;
    vec3 coating=outgoingLight*.59+vec3(.036,.043,.042)*(.53+cloud)
      +vec3(.40,.47,.49)*(smudge*.32+drops*.44+trail*.13);
    // Outside in daylight, the bright sky reflected in the cab glass
    // masks the white inner partitions. Never obscure a driver's own view.
    float screenTone = cabTint*cabFace;
    alpha += .41*screenTone;
    coating = mix(coating,coating*.43+vec3(.007,.017,.023),screenTone);
    vec3 reflected=vec3(0.);
    if(cabinReflect>.001 && sidePane && point.x*cabinSide>0. && vCarReflection.w>0.){
      vec2 uv=vCarReflection.xy/vCarReflection.w;
      float feather=smoothstep(.0,.016,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
      vec2 warped=uv+vec2(scuff-.5,cloud-.5)*(.0015+smudge*.003+drops*.018);
      vec3 rc=mirrorSample(cabinImage,warped).rgb;
      vec3 ghost=mirrorSample(cabinImage,warped+vec2(.0027,-.0021)).rgb;
      float fresnel=(.106+.246*skim)*cabinReflect*feather;
      if(outerPane<.001){
       // Looking nearly square-on, a face close to the glass screens out
       // most of the image of the far wall. At a grazing angle both plies
       // still reflect the full aisle. Keep the small bright light images.
       float distanceToPane=length(vViewPosition)*faceAngle;
       float close=1.-smoothstep(.47,1.48,distanceToPane);
       float across=smoothstep(.57,.978,faceAngle);
       float shield=close*across;
       float highlights=smoothstep(.32,2.1,max(max(rc.r,rc.g),rc.b));
       float darkening=mix(.58+.30*skim,.009+.113*(1.-across),shield);
       fresnel*=darkening+highlights*(.44-.316*shield);
       alpha*=1.-.64*shield;
       coating*=1.-.78*shield;
       // Light caught between the two panes travels farther off-axis.
       vec2 separation=vec2(.0021,-.0008)+vViewPosition.xy/max(.26,vViewPosition.z)*.0068;
       ghost=mix(ghost,mirrorSample(cabinImage,warped+separation),.69);
       coating+=vec3(.041,.047,.054)*smudge*(.64+3.*highlights);
      }
      reflected=(rc*.78+ghost*.22)*fresnel;
      alpha+=fresnel*.37;
    }
    diffuseColor.a=clamp(alpha,.05,.88);
    outgoingLight=coating+reflected/max(diffuseColor.a,.05);
    #include <opaque_fragment>
  `);
 };
}
// The carriage mirror still sees neither the platform nor the contribution
// of its lamps. On a linear target keep the station's unshadowed light
// slots, with zero power, so the reflected car and the direct car can use
// the very same GPU program. A change in lamp *count* otherwise compiles a
// second variant of every passenger, rail, seat and trim material.
function hideForInterior(scene,car,hidden,muted){
 const g=car.group;
 for(const child of scene.children){
  if(child===g||!child.visible||child.isLight)continue;
  if(muted&&child.userData.station){
   for(const piece of child.children){
    if(!piece.visible)continue;
    if((piece.isPointLight||piece.isRectAreaLight)&&!piece.castShadow){
     muted.push(piece,piece.intensity);piece.intensity=0;
    }else{hidden.push(piece);piece.visible=false}
   }
   continue;
  }
  hidden.push(child);child.visible=false;
 }
 g.traverseVisible(o=>{if(o.isMesh&&(o.material===car.glass||o.isInstancedMesh&&o.material?.name==='glass')){hidden.push(o);o.visible=false}});
}
function restoreInterior(hidden,muted){
 for(const child of hidden)child.visible=true;
 if(muted)for(let i=0;i<muted.length;i+=2)muted[i].intensity=muted[i+1];
}
const incidence=quality=>quality==='low'?.68:.30;

export class WindowReflection{
 constructor(renderer){
  this.renderer=renderer;
  this.camera=new T.PerspectiveCamera();
  this.rt=null;this.active=null;this.frames=0;
  this.matrix=new T.Matrix4();
 }
 allocate(quality){
  const type=this.renderer.getContext().getExtension('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType;
  if(!this.rt)this.rt=new T.WebGLRenderTarget(8,8,{type,format:T.RGBAFormat,depthBuffer:true,stencilBuffer:false});
  const size=this.renderer.getDrawingBufferSize(new T.Vector2());
  const r=Math.min(.66,(quality==='high'?850:quality==='medium'?548:358)/Math.max(size.x,size.y));
  this.rt.setSize(Math.max(96,Math.ceil(size.x*r)),Math.max(82,Math.ceil(size.y*r)));
 }
 reset(clear=true){
  for(const s of this.shown||[]){
   s.strength.value=s.exterior.value=0;
   s.frame.value=null;
  }
  this.active=null;this.shown=[];
  if(clear)this.cached=null;
 }
 queueOpening(scene,camera,car,quality,queue,walking=false){
  const g=car?.group;
  if(!g?.visible||!car.glass?.userData.reflection)return [];
  // A walking passenger turns through the reflection cone to face the
  // doors. Prepare that variant even if the opening camera looks straight
  // down the aisle. Other views need only the visible opening reflection.
  camera.updateMatrixWorld(true);
  g.updateWorldMatrix(true,false);
  const local=g.worldToLocal(camera.position.clone());
  if(Math.abs(local.x)>car.profile.width*.5-.04)return [];
  const half=car.sections[Number(local.z>0)]||g;
  half.updateWorldMatrix(true,false);
  const angle=V(1,0,0).transformDirection(half.matrixWorld).dot(camera.getWorldDirection(V()));
  if(!walking&&Math.abs(angle)<incidence(quality))return [];
  this.allocate(quality);
  const hidden=[],muted=quality==='low'?null:[];
  try{
   hideForInterior(scene,car,hidden,muted);
   return queue(this.rt);
  }finally{restoreInterior(hidden,muted)}
 }
 drawOutside(scene,camera,train,quality,ambient,time){
  if(quality!=='high'||!train?.cars?.length){this.reset();return}
  let best=null,d=Infinity;
  for(const car of train.cars){
   const next=car.group.position.distanceToSquared(camera.position);
   if(next<d&&car.group.visible){best=car;d=next}
  }
  if(!best||d>43*43){this.reset();return}
  this.draw(scene,camera,best,quality,ambient,{train,time});
 }
 draw(scene,camera,car,quality,ambient,outer=null){
  this.reset(!outer);
  if(!car?.glass?.userData.reflection)return;
  const state=car.glass.userData.reflection;
  camera.updateMatrixWorld(true);
  const look=camera.getWorldDirection(V()),g=car.group;
  g.updateWorldMatrix(true,false);
  const local=g.worldToLocal(camera.position.clone());
  const half=car.sections[Number(local.z>0)]||g;
  half.updateWorldMatrix(true,false);
  const axis=V(1,0,0).transformDirection(half.matrixWorld);
  const angle=axis.dot(look),side=outer?Math.sign(local.x):angle<0?-1:1;
  if(outer){
   if(Math.abs(local.x)<car.profile.width*.5+.038||angle*side>-.067)return;
  }else{
   if(Math.abs(angle)<incidence(quality))return;
   if(Math.abs(local.x)>car.profile.width*.5-.04)return;
  }
  this.allocate(quality);
  const point=V(side*(car.profile.width*.5-.018),0,0).applyMatrix4(half.matrixWorld);
  const normal=axis.multiplyScalar((outer?1:-1)*side);
  const plane=new T.Plane().setFromNormalAndCoplanarPoint(normal,point);
  const cam=this.camera;
  const bind=(s,amount)=>{
   if(!s||this.shown.includes(s))return;
   this.shown.push(s);
   s.matrix.value.copy(this.matrix);s.side.value=side;
   s.frame.value=this.rt.texture;s.strength.value=amount;
   s.exterior.value=outer?amount:0;
  };
  const outside=()=>{
   const exposure=.82-.14*ambient;
   const fade=clamp((-angle*side-.067)/.28,0,1);
   for(const c of outer.train.cars){
    const mid=c.group.position;
    const offset=Math.abs(plane.distanceToPoint(mid)+c.profile.width*.5);
    const alignment=1-clamp((offset-.08)/1.86,0,1);
    if(alignment>0)bind(c.glass?.userData.reflection,exposure*alignment*fade);
   }
   this.active=state;
  };
  const cache=this.cached;
  if(outer&&cache&&cache.train===outer.train&&cache.side===side&&
    Math.abs(outer.time-cache.time)<.129&&camera.position.distanceToSquared(cache.eye)<1.44&&
    camera.quaternion.angleTo(cache.aim)<.025&&cache.normal.dot(normal)>.9992&&cache.width===this.rt.width&&cache.height===this.rt.height&&
    Math.abs(cache.fov-camera.fov)<.65){
   outside();return;
  }
  cam.position.copy(camera.position).addScaledVector(normal,-2*plane.distanceToPoint(camera.position));
  cam.up.set(0,1,0).applyQuaternion(camera.quaternion).reflect(normal);
  cam.lookAt(cam.position.clone().add(look.reflect(normal)));
  cam.near=camera.near;cam.far=camera.far;cam.updateMatrixWorld(true);
  cam.projectionMatrix.copy(camera.projectionMatrix);
  if(outer){
   cam.projectionMatrix.elements[0]*=.905;
   cam.projectionMatrix.elements[5]*=.905;
  }
  this.matrix.copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  // Oblique clipping plane in the mirrored eye frame.
  const clip=plane.clone();clip.constant-=.028;clip.applyMatrix4(cam.matrixWorldInverse);
  const coeff=new T.Vector4(clip.normal.x,clip.normal.y,clip.normal.z,clip.constant);
  const e=cam.projectionMatrix.elements;
  const far=new T.Vector4((Math.sign(coeff.x)+e[8])/e[0],(Math.sign(coeff.y)+e[9])/e[5],-1,(1+e[10])/e[14]);
  const denom=coeff.dot(far);if(Math.abs(denom)<.0001)return;
  coeff.multiplyScalar(2/denom);
  e[2]=coeff.x;e[6]=coeff.y;e[10]=coeff.z+1;e[14]=coeff.w;
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  const {renderer,rt}=this,hidden=[],muted=outer||quality==='low'?null:[],prev=renderer.getRenderTarget(),clearColor=renderer.getClearColor(new T.Color()),clearAlpha=renderer.getClearAlpha();
  const shadowUpdate=renderer.shadowMap.autoUpdate,shadowOnce=renderer.shadowMap.needsUpdate;
  const background=scene.background;
  try{
   if(outer){
    for(const {group} of outer.train.cars)if(group.visible){hidden.push(group);group.visible=false}
   }else{
    hideForInterior(scene,car,hidden,muted);
    scene.background=null;renderer.setClearColor(0x020406,1);
   }
   renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;
   renderer.setRenderTarget(rt);renderer.clear();renderer.render(scene,cam);this.frames++;
  }finally{
   renderer.setRenderTarget(prev);renderer.setClearColor(clearColor,clearAlpha);
   renderer.shadowMap.autoUpdate=shadowUpdate;renderer.shadowMap.needsUpdate=shadowOnce;
   scene.background=background;restoreInterior(hidden,muted);
  }
  const fade=clamp((Math.abs(angle)-incidence(quality))/.26,0,1);
  if(outer){
   this.cached={train:outer.train,side,time:outer.time,eye:camera.position.clone(),
    aim:camera.quaternion.clone(),fov:camera.fov,normal,width:rt.width,height:rt.height};
   outside();
  }else{
   this.active=state;bind(state,fade*(.75+ambient*.60));
  }
 }
 dispose(){this.reset();this.rt?.dispose();this.rt=null}
}
