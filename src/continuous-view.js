import * as T from 'three';
import {laneFor,signFace} from './landing-plan.js';
import {openingAxis} from './station-openings.js';

// The neutral downward eye angle follows the rider's head, not the room.
// Only the grade component changes sign on a 180-degree turn. Applying the
// floor quaternion before pan would tip the horizon sideways at 90 degrees
// and jump twice the neutral angle when walking out facing the other way.
export const WALK_PITCH=-.052;
const gaze=new T.Euler(0,0,0,'YXZ');
export function passageLook(floor,pan,tilt,roll,out){
 gaze.setFromQuaternion(floor,'YXZ');
 const elevation=WALK_PITCH+(gaze.x-WALK_PITCH)*Math.cos(pan);
 return out.setFromEuler(gaze.set(elevation+tilt,gaze.y+pan,roll,'YXZ'));
}

// Doors are bidirectional off-axis viewports, not videos or room images.
// A point on either side is expressed in the same metre-scale doorway
// basis: +X to the right, +Y up, −Z from platform into the circulation space.
// Applying an isometry rather than resetting a camera preserves parallax,
// lateral displacement, tilt and zoom, even while walking backwards.
const axis=new T.Vector3(0,1,0);
const basis=(p,yaw)=>new T.Matrix4().makeRotationY(yaw).setPosition(p);
export function platformBasis(frame,q){
 return basis(frame.point(q.d,q.x,q.y),frame.yaw(q.d)+openingAxis(q).yaw);
}
export function hallBasis(hall,end=false){
 const r=hall.profile?.ramps;
 if(r){
  const lane=end?r.opposite:r.source;
  return basis(new T.Vector3(lane.x,lane.y,-lane.a),0);
 }
 const path=hall.path;
 if(path){
  const s=end?path.limit:0;
  return basis(new T.Vector3(path.axes(s).x,path.floor(s),-s),end?Math.PI:0);
 }
 return new T.Matrix4();
}
export function framePair(frame,hall,q,end=false){
 const rail=platformBasis(frame,q),inside=hallBasis(hall,end);
 const into=inside.clone().multiply(rail.clone().invert());
 // The logical start is the first footfall on the platform. The optical
 // join is at the far end of the station's open run. Shift *both* bases by
 // the same displacement so neither the walk nor its inverse can jump.
 const path=hall.path,p=hall.profile,r=p?.ramps;
 const cut=r?q.run?.length||0:end?path?.cutEnd??0:(path?.cutStart??p?.cutStart??0);
 let height=0;
 if(cut){
  if(r){
   const lane=end?r.opposite:r.source;
   height=lane.floor(lane.a+cut)-lane.y;
  }else if(path)height=path.floor(end?path.limit-cut:cut)-path.floor(end?path.limit:0);
  else height=p.floor(cut);
  const delta=new T.Matrix4().makeTranslation(0,height,-cut);
  rail.multiply(delta);inside.multiply(delta);
 }
 return {rail,inside,into,out:into.clone().invert(),cut,height};
}

const c=new T.Vector3(),view=new T.Vector3();
const p=new T.Plane(),clip=new T.Vector4(),probe=new T.Vector4();
const facing=new T.Vector3(),lookNormal=new T.Vector3(),vp=new T.Matrix4();
export function inSight(camera,origin,q,into,bounds=null){
 c.setFromMatrixPosition(origin);
 facing.set(0,0,into?1:-1).transformDirection(origin);
 const gap=view.copy(camera.position).sub(c).dot(facing);
 if(gap<-.021)return false;
 // The four aperture corners can straddle the eye while the ENTIRE
 // viewing cone points away from it. Reject that case before drawing a
 // second station or compiling the first person in an invisible view.
 lookNormal.copy(facing).transformDirection(camera.matrixWorldInverse);
 const pr=camera.projectionMatrix.elements;
 if(-lookNormal.z>=Math.abs(lookNormal.x/pr[0])+Math.abs(lookNormal.y/pr[5])+.0001)return false;
 // A sphere on the threshold wraps several metres behind the player's
 // head. Test the actual four edges in homogeneous clip space instead.
 // Also bound the shaded pixels without altering the off-axis projection.
 const m=vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(origin).elements;
 const skin=(into?1:-1)*Math.min(.004,gap-.016);
 m[12]+=m[8]*skin;m[13]+=m[9]*skin;m[15]+=m[11]*skin;
 let l=1,b=1,r=-1,t=-1,front=0,mask=15;
 for(let j=0;j<4;j++){
  const x=(j&1?1:-1)*(q.width*.5+.033),y=j&2?q.height+.033:-.033;
  const u=m[0]*x+m[4]*y+m[12],v=m[1]*x+m[5]*y+m[13],w=m[3]*x+m[7]*y+m[15];
  mask&=(u<-w?1:0)|(u>w?2:0)|(v<-w?4:0)|(v>w?8:0);
  if(w<=.002)continue;
  front++;
  l=Math.min(l,u/w);r=Math.max(r,u/w);
  b=Math.min(b,v/w);t=Math.max(t,v/w);
 }
 if(!front||mask)return false;
 if(bounds){
  if(front===4)bounds.set(.5+.5*Math.max(-1,l),.5+.5*Math.max(-1,b),.5+.5*Math.min(1,r),.5+.5*Math.min(1,t));
  else bounds.set(0,0,1,1);
 }
 return true;
}

// Oblique near plane rejects parts of the preview scene behind the
// threshold. Only the near-clip row changes, so the same projected point
// maintains exactly the same screen coordinates in both views.
export function doorCamera(cam,projection,frame,bound,into){
 projection.position.copy(cam.position).applyMatrix4(frame);
 projection.quaternion.setFromRotationMatrix(frame).multiply(cam.quaternion);
 projection.near=cam.near;projection.far=cam.far;projection.fov=cam.fov;projection.aspect=cam.aspect;
 projection.updateMatrixWorld(true);
 projection.projectionMatrix.copy(cam.projectionMatrix);
 // The short, open flights can see through to the second platform. A
 // nested sightline inherits the first camera's off-axis *frustum*, not
 // its oblique depth row. Rebuild that row before applying the next cut.
 const depth=projection.projectionMatrix.elements;
 if(depth[2]||depth[6]){
  const n=projection.near,f=projection.far;
  depth[2]=depth[6]=0;depth[10]=-(f+n)/(f-n);depth[14]=-2*f*n/(f-n);
 }
 c.setFromMatrixPosition(bound);
 facing.set(0,0,into?-1:1).transformDirection(bound);
 p.setFromNormalAndCoplanarPoint(facing,c);
 const gap=-p.distanceToPoint(projection.position);
 if(gap>.041){
  p.constant-=.004;
  p.applyMatrix4(projection.matrixWorldInverse);
  clip.set(p.normal.x,p.normal.y,p.normal.z,p.constant);
  const e=projection.projectionMatrix.elements;
  probe.set((Math.sign(clip.x)+e[8])/e[0],(Math.sign(clip.y)+e[9])/e[5],-1,(1+e[10])/e[14]);
  if(clip.dot(probe)>.001){
   clip.multiplyScalar(2/clip.dot(probe));
   e[2]=clip.x;e[6]=clip.y;e[10]=clip.z+1;e[14]=clip.w;
  }
 }
 projection.projectionMatrixInverse.copy(projection.projectionMatrix).invert();
 return projection;
}
// Rendering the right pixels is not enough: a scissor alone still transforms
// a platform full of trains and riders. Remap the clip rectangle to NDC and
// give it the identical viewport. This narrows the culling frustum without
// changing the position or depth of a single point in the target texture.
export function cropSightline(camera,width,height,rect){
 const e=camera.projectionMatrix.elements,sx=width/rect.z,sy=height/rect.w;
 const dx=(width-2*rect.x-rect.z)/rect.z,dy=(height-2*rect.y-rect.w)/rect.w;
 for(let i=0;i<16;i+=4){
  e[i]=e[i]*sx+e[i+3]*dx;
  e[i+1]=e[i+1]*sy+e[i+3]*dy;
 }
 camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}

const vshader=`
varying vec4 ap;
uniform float walkingThrough;
void main(){
 ap=projectionMatrix*(modelViewMatrix*vec4(position,1.0));
 gl_Position=ap;
 // At a crossing one pair of corners can be BEHIND the eye. Clamping
 // their depth individually skews the whole plane beyond the far plane
 // when the rasterizer interpolates, revealing the proxy for one frame.
 // Keep a common z/w over the whole near doorway; clip with x and y.
 if(walkingThrough>.5)gl_Position.z=-.995*gl_Position.w;
}`;
const fshader=`
varying vec4 ap;
uniform sampler2D passage;
uniform float gain;
void main(){
 vec2 uv=ap.xy/ap.w*.5+.5;
 gl_FragColor=vec4(texture2D(passage,uv).rgb*gain,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const size=new T.Vector2();
class ThroughDoor{
 constructor(renderer,q){
  this.q=q;
  this.camera=new T.PerspectiveCamera();
  this.target=new T.WebGLRenderTarget(1,1,{
   type:renderer.getContext().getExtension('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,
   format:T.RGBAFormat,depthBuffer:true,generateMipmaps:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  this.target.texture.name='Sightline · '+q.key;
  this.face=new T.Mesh(new T.PlaneGeometry(q.width+.017,q.height+.017),new T.ShaderMaterial({
   uniforms:{passage:{value:this.target.texture},gain:{value:1},walkingThrough:{value:0}},vertexShader:vshader,fragmentShader:fshader,side:T.DoubleSide}));
  this.face.name='Passage · '+q.key;this.face.frustumCulled=false;this.face.renderOrder=7;
  this.renders=0;this.bounds=new T.Vector4();
 }
 draw(renderer,eye,at,scene,pair,into,gain=1,onShow=null){
  this.hide();
  const origin=into?pair.rail:pair.inside,dest=into?pair.inside:pair.rail;
  eye.updateMatrixWorld(true);
  if(!inSight(eye,origin,this.q,into,this.bounds))return false;
  const gap=view.dot(facing);
  const camera=doorCamera(eye,this.camera,into?pair.into:pair.out,dest,into);
  const distance=eye.position.distanceTo(c.setFromMatrixPosition(origin));
  const factor=distance>11?.49:distance>6?.67:distance>3.4?.78:1;
  renderer.getDrawingBufferSize(size);
  this.target.setSize(Math.max(1,Math.ceil(size.x*factor)),Math.max(1,Math.ceil(size.y*factor)));
  const {width,height,scissor}=this.target,rect=this.bounds;
  const x0=Math.max(0,Math.floor(rect.x*width)-5),y0=Math.max(0,Math.floor(rect.y*height)-5);
  const x1=Math.min(width,Math.ceil(rect.z*width)+5),y1=Math.min(height,Math.ceil(rect.w*height)+5);
  this.target.scissorTest=true;
  scissor.set(x0,y0,Math.max(1,x1-x0),Math.max(1,y1-y0));
  this.target.viewport.copy(scissor);
  cropSightline(camera,width,height,scissor);
  const after=onShow?.(camera);
  const save=renderer.getRenderTarget(),shadow=renderer.shadowMap,previous=shadow.autoUpdate;
  const needs=shadow.needsUpdate;
  try{
   shadow.autoUpdate=false;shadow.needsUpdate=false;
   renderer.setRenderTarget(this.target);renderer.render(scene,camera);
  }finally{
   renderer.setRenderTarget(save);shadow.autoUpdate=previous;shadow.needsUpdate=needs;
   if(typeof after==='function')after();
  }
  this.renders++;
  const mesh=this.face;
  // The camera may lead the avatar's centre by 11 mm during a stride.
  // Keep the projection just forward of it through the final millimetres.
  const skin=Math.min(.004,gap-.016);
  mesh.position.set(0,this.q.height*.5,into?skin:-skin).applyMatrix4(origin);
  mesh.material.uniforms.walkingThrough.value=gap<.143?1:0;
  mesh.quaternion.setFromRotationMatrix(origin);
  mesh.material.uniforms.gain.value=gain;
  at.add(mesh);return true;
 }
 hide(){this.face.removeFromParent()}
 dispose(){this.hide();this.face.geometry.dispose();this.face.material.dispose();this.target.dispose()}
}

export class ConnectedView{
 constructor(renderer,frame,s){
  this.walk=s;
  const {start,end}=s.connection;
  this.start=framePair(frame,s.hall,start);
  this.a=new ThroughDoor(renderer,start);
  if(end&&s.target){
   this.end=framePair(s.target.frame,s.hall,end,true);
   this.b=new ThroughDoor(renderer,end);
  }
 }
 hide(){this.a.hide();this.b?.hide()}
 dispose(){this.a.dispose();this.b?.dispose()}
}
// Test aid as well as input. A tap is accepted within the physical sign or
// a visible opening only, never at world-map level or through a rear wall.
export function pickOpening(camera,frame,a,x,y){
 if(!a.outside||a.cross||!a.nav?.portals)return;
 const ray=new T.Raycaster();
 camera.updateMatrixWorld(true);ray.setFromCamera({x,y},camera);
 let best=null,bestDistance=26;
 for(const q of a.nav.portals){
  if(q.side!==a.side||Math.abs(q.d-a.d)>27)continue;
  const r=ray.ray.clone().applyMatrix4(platformBasis(frame,q).invert());
  const hit=(dist,ok)=>{
   if(dist<0||dist>=bestDistance||!Number.isFinite(dist))return;
   const point=r.at(dist,view);
   if(!ok(point))return;
   bestDistance=dist;best=q;
  };
  if(r.direction.z>=0)continue;
  // Resolve the actual printed row, including the two-column boards, in
  // preference to the physical opening behind it. The opaque backs of
  // signage are not directions and aren't clickable.
  if(q.lanes){
   const tag=signFace(q);
   hit((-tag.s-r.origin.z)/r.direction.z,v=>
    Math.abs(v.x-tag.x)<tag.w*.5&&Math.abs(v.y-tag.y)<tag.h*.5);
  }
  if(r.origin.z>.01)hit(-r.origin.z/r.direction.z,
   v=>Math.abs(v.x)<=q.width*.5+.053&&v.y>=-.06&&v.y<2.33&&(!q.lanes||laneFor(q,v.x)===q.key));
 }
 return best;
}
