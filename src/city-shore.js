import * as T from 'three';
import {hash} from './city-materials.js';
import {unpack,pointIn,Y} from './city-geometry.js';

const c=x=>new T.Color(x);
const COLORS=[c(0xecc198),c(0xe8d4bd),c(0xd4e0e8),c(0xc2ceed),c(0xeabd89)];
function riverLights(data,ground){
 const lamps=[];
 for(const [key,tile] of Object.entries(data.tiles)){
  if(!tile.w?.length)continue;
  const [ix,iz]=key.split(',').map(Number),baseX=ix*data.tileSize,baseZ=iz*data.tileSize;
  if(baseX< -5200||baseX>2100||baseZ< -1780||baseZ>800)continue;
  const rings=tile.w.map(p=>unpack(p,data.scale));
  const wet=(x,z)=>rings.some(([p,...holes])=>pointIn(x,z,p)&&!holes.some(r=>pointIn(x,z,r)));
  for(const groups of rings)for(const ring of groups)for(let k=0;k<ring.length;k++){
   const a=ring[k],b=ring[(k+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);
   const insideTile=([x,z])=>x>1&&z>1&&x<data.tileSize-1&&z<data.tileSize-1;
   if(L<18||!insideTile([(a[0]+b[0])*.5,(a[1]+b[1])*.5]))continue;
   const n=[-dz/L,dx/L],sx=(a[0]+b[0])*.5,sz=(a[1]+b[1])*.5;
   const land=wet(sx+n[0]*3,sz+n[1]*3)?-1:1;
   const seed=hash(Math.floor(baseX+a[0]),Math.floor(baseZ+a[1]));
   for(let p=9+seed*22;p<L-8;p+=35+seed*31){
    const x=a[0]+dx*p/L+n[0]*land*5.3,z=a[1]+dz*p/L+n[1]*land*5.3;
    if(wet(x,z))continue;
    const X=x+baseX,Z=z+baseZ,Y0=ground(X,Z);
    if(Y0>12||Y0<Y.water-.14)continue;
    if(lamps.some(v=>(v.x-X)**2+(v.z-Z)**2<650))continue;
    const kind=Math.floor(hash(Math.floor(X),Math.floor(Z))*COLORS.length);
    lamps.push({x:X,y:Y0+3.6+seed*.72,z:Z,r:COLORS[kind].r,g:COLORS[kind].g,b:COLORS[kind].b,seed});
   }
  }
 }
 return lamps;
}
function elements(points,mirror){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(points.flatMap(v=>[v.x,v.y,v.z]),3));
 g.setAttribute('shining',new T.Float32BufferAttribute(points.flatMap(v=>[v.r,v.g,v.b,v.seed]),4));
 const op={value:0},m=new T.ShaderMaterial({
  uniforms:{op,mirror:{value:mirror?1:0}},
  vertexShader:`attribute vec4 shining;
  uniform float mirror;
  varying vec4 vShine;
  void main(){
   vShine=shining;
   vec4 v=modelViewMatrix*vec4(position,1.0);
   gl_Position=projectionMatrix*v;
   gl_PointSize=clamp(mix(3.78,2.39,mirror)+(155.+shining.a*42.)/max(-v.z,1.),1.5,8.1);
  }`,
  fragmentShader:`varying vec4 vShine;
  uniform float op,mirror;
  void main(){
   vec2 uv=gl_PointCoord-.5;
   // The reflection target is much smaller than the main framebuffer.
   // Spread the few surviving sources vertically instead of copying
   // identical pinpoints across the whole surface of the water.
   if(mirror>.5)uv*=vec2(1.53,.68);
   float r=length(uv)*2.;
   float bloom=exp(-16.*r*r);
   float soft=exp(-5.3*r*r)*(.13+.17*vShine.a);
   float d=mirror>.5?.49:2.27;
   d*=.36+1.5*smoothstep(.53,.94,vShine.a);
   gl_FragColor=vec4(vShine.rgb*d*(bloom+soft),op*(1.-smoothstep(0.,1.,r)));
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`,
  depthWrite:false,transparent:true,blending:T.AdditiveBlending,toneMapped:!mirror
 });
 const o=new T.Points(g,m);o.renderOrder=12;return {o,op,dispose(){g.dispose();m.dispose();o.removeFromParent()}};
}
export function createShore(data,ground,scene,proxy){
 const lights=riverLights(data,ground);
 const main=elements(lights,false),ref=elements(lights,true);
 scene.add(main.o);proxy.add(ref.o);
 return {update(night,visible){
  main.o.visible=ref.o.visible=night>.09&&visible;
  main.op.value=night*.92;ref.op.value=night*.46;
 },dispose(){main.dispose();ref.dispose();}};
}
