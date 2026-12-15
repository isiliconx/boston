import * as T from 'three';
import {fareKit,V} from './farehall-kit.js';
import {footprintPoint} from './public-footpath.js';
import {stationMaterials} from './public-footpath-materials.js';
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
const A=new T.Vector3(0,1,0);
export function createPublicFootpathHall({option,route,quality}){
 const scene=new T.Scene();
 const root=new T.Group();
 const k=fareKit(scene,quality,null,option),m=stationMaterials(k.m);
 const roomW=route.half,floorWidth=roomW*2;
 function vertex(d,x,dy=0){
  const {x:h,s,y}=footprintPoint(route,d,x);
  return [h,y+dy,s];
 }
 function face(mat,d0,d1,x0,x1,y0=0,y1=y0){
  const a=vertex(d0,x0,y0),b=vertex(d0,x1,y0),c=vertex(d1,x1,y1),d=vertex(d1,x0,y1);
  k.quad(mat,[a,b,c,d],[[x0,d0],[x1,d0],[x1,d1],[x0,d1]]);
 }
 function strip(mat,a,b,x,y,z){
  const p=vertex(a,x,y),q=vertex(a,x,z),r=vertex(b,x,z),s=vertex(b,x,y);
  k.quad(mat,[p,s,r,q],[[a,y],[b,y],[b,z],[a,z]]);
 }
 const beam=(mat,a,b,x,y,w,h)=>k.beam(...vertex(a,x,y),...vertex(b,x,y),w,h,mat);
 const rail=(mat,a,b,x,y,w)=>k.tube(...vertex(a,x,y),...vertex(b,x,y),w,mat);
 const mark=(d,dy)=>{
  const p=footprintPoint(route,d);
  k.box(p.x,p.y+dy+.007,p.s,floorWidth-.03,.012,.105,m.nosing,p.angle);
 };
 const cut=route.cut+.002, first=route.pieces.find(x=>x.risers), last=route.pieces.findLast(x=>x.risers);
 // Slab nose is a dark folded steel channel below the nosing. Close the
 // underside only where visible; the open mesh fence remains transparent.
 for(let a=first?.d0??0;first&&a<last.d1-.01;a+=.55){
  const b=Math.min(a+.55,last.d1);
  face(m.steel,a,b,roomW,-roomW,-.24);
 }
 for(const segment of route.pieces){
  const a=Math.max(segment.d0,cut),end=segment.d1,L=end-a;
  if(L<.003)continue;
  const stair=segment.risers;
  // Entire stairs stay on the island axis; handle unit-by-unit so that
  // reaching the second flight doesn't visually skip a tread.
  if(stair){
   const delta=L/stair,rise=(segment.b.y-segment.a.y)/stair;
   for(let i=0;i<stair;i++){
    const s=a+i*delta,t=s+delta,p=footprintPoint(route,s);
    // A complete precast tread with a solid riser and beveled nosing.
    // A single top-facing quad disappears when seen from below on ascent.
    const base=footprintPoint(route,(s+t)*.5),plan=(t-s)*Math.cos(Math.atan2(segment.b.y-segment.a.y,Math.hypot(segment.b.x-segment.a.x,segment.b.s-segment.a.s)));
    k.box(base.x,p.y+rise*.43,base.s,floorWidth,rise*1.14,plan+.014,m.step,base.angle);
    k.box(base.x,p.y+rise-.042,base.s,floorWidth+.027,.082,plan+.018,m.back,base.angle);
    mark(s+.026,rise);
   }
  }else{
   for(let d=a;d<end-.002;d+=.72){
    const b=Math.min(end,d+.72);
    face(route.material==='asphalt'?m.road:m.step,d,b,-roomW,roomW,.016);
    if(route.site!=='lake'&&b<end-.05)face(m.seal,b-.009,b,-roomW+.06,+roomW-.06,.014);
   }
  }
  for(const s of [-1,1]){
   const x=roomW*s;
   if(route.site==='lake'){
    for(let d=a;d<end-.015;d+=.49){
     const b=Math.min(d+.49,end);
     rail(m.steel,d,b,x,.92,.032);
     strip(m.back,d,b,x,-.19,.028);
     strip(m.steel,d,b,x,-.10,.047);
    }
    for(let d=a+.21;d<end-.03;d+=1.44){
     const [x0,y,z]=vertex(d,x);
     k.box(x0,y+.48,z,.044,.97,.055,m.steel,route.heading(d));
    }
    continue;
   }
   for(let d=a;d<end-.022;d+=.68){
    const b=Math.min(end,d+.68);
    strip(m.back,d,b,x,-.29,.08);
    beam(m.steel,d,b,x,.094,.123,.106);
    rail(m.steel,d,b,x,1.18,.024);
    rail(m.steel,d,b,x,1.06,.047);
    rail(m.steel,d,b,x,.187,.029);
    if(stair)rail(m.silver,d,b,x-s*.125,.94,.036);
   }
   for(let d=a;d<end+.005;d+=1.38){
    const [x0,y,z]=vertex(d,x);
    k.box(x0,y+.613,z,.070,1.218,.075,m.steel,route.heading(d));
    k.box(x0,y+.036,z,.125,.061,.133,m.silver,route.heading(d));
   }
   for(let d=a+.117;d<end-.03;d+=.143){
    const [x0,y,z]=vertex(d,x);
    k.tube(x0,y+.196,z,x0,y+1.072,z,.016,m.steel);
   }
  }
 }
 if(route.apron){
  const u=footprintPoint(route,route.total),f=route.apron.localNorth;
  const apronY=u.y-.126;
  // Short, static bridge surface attaches to the signed sidewalk. Traffic
  // remains on the game's existing road paths: this scene never spawns it.
  const ax=.38*(f[0].x-u.x),az=.38*(f[0].s-u.s),wx=f[1].x-f[0].x,wz=f[1].s-f[0].s;
  const A=[u.x-wx*.55,apronY,u.s-wz*.55],B=[u.x+wx*.55,apronY,u.s+wz*.55];
  const C=[B[0]+ax*2.55,apronY,B[2]+az*2.55],D=[A[0]+ax*2.55,apronY,A[2]+az*2.55];
  const uv=[[0,0],[15,0],[15,7],[0,7]];
  k.quad(m.road,[A,B,C,D],uv);k.quad(m.road,[D,C,B,A],uv);
  // Pale aged parapet extends the bridge's horizontal datum in the view.
  for(const [a,b] of [[A,B],[D,C]]){
   const q=[a[0],a[1]+.084,a[2]],r=[b[0],b[1]+.084,b[2]];
   k.beam(...q,...r,.19,.253,m.back);
  }
  const p0=[(A[0]+B[0])*.5,A[1]+.018,(A[2]+B[2])*.5];
  for(let i=-5;i<=5;i++){
   const u=i/10;
   for(const shift of [.45,.49]){
    const dx=p0[0]+wx*u+ax*shift,dz=p0[2]+wz*u+az*shift;
    const L=Math.hypot(wx,wz);
    k.box(dx,p0[1],dz,L*.056,.011,.026,m.mark,Math.atan2(wz,-wx));
   }
  }
 }
 // Habitable overhead deck, not a flat freestanding sign in the rail gauge.
 // The actual roadway spans across the tracks, whereas a player stays on
 // its cantilevered sidewalk. Until City carries the elevated centerline,
 // the apron models the bridge-edge parapet but no moving vehicles here.
 const sign=k.decal('broadway-station-wayfinding',840,134,({w,h,fill,label})=>{
  fill('#182926',0,0,w,h);fill('#f1efe0',3,3,w-6,h-6);
  fill('#176050',6,6,306,h-12);label('EXIT',158,71,65,'#faf9ee');
  label(route.label,569,71,route.site==='lake'?51:66,'#222c27',466);
 });
 for(const d of route.site==='lake'?[4.65]:[cut+1.8,route.total-2.15]){
  const f=footprintPoint(route,d);
  const dir=route.heading(d);
  for(const side of [-1,1]){
   const [x,y,s]=vertex(d,side*(roomW+.062));
   k.box(x,y+1.38,s,.081,2.76,.09,m.steel,dir);
  }
  k.box(f.x,f.y+2.59,f.s,2.49,.406,.098,m.steel,dir);
  k.plate(f.x+.052*Math.sin(dir),f.y+2.59,f.s-.052*Math.cos(dir),2.41,.344,sign,dir);
  const back=k.decal('broadway-platform-direction',840,134,({w,h,fill,label})=>{
   fill('#182926',0,0,w,h);fill('#efece1',3,3,w-6,h-6);
   fill('#165840',6,6,308,h-12);label('GREEN LINE',158,70,36,'#f7f7ee');
   label('Trains to platform',567,70,55,'#262f29');
  });
  k.plate(f.x-.052*Math.sin(dir),f.y+2.59,f.s+.052*Math.cos(dir),2.41,.344,back,dir+Math.PI);
 }
 k.finish();
 root.name=route.route;
 for(const obj of [...scene.children])if(obj.isMesh||obj.isGroup){obj.receiveShadow=true;root.add(obj)}
 scene.add(root);
 const p={surface:true,paid:false,sourceGround:true,at:d=>d,pieceAt:d=>route.at(d),
  get end(){return route.total},floor:d=>route.at(d).y,lateral:route.lane,publicFootpath:route};
 function pose(progress,x){
  const d=progress*route.total,f=footprintPoint(route,d,x),y=route.at(d);
  const slope=(route.at(d+.8).y-route.at(d-.8).y)/1.6;
  const pitch=-.052+Math.atan(slope)*.48*smooth(d/1.4);
  return {position:V(f.x,y.y+1.61,f.s),axis:f.angle,quaternion:new T.Quaternion().setFromAxisAngle(A,f.angle)
    .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),pitch))};
 }
 let done=false;
 return {scene,profile:p,sourceGround:true,worldRoot:root,pose,people:[],length:route.total,
  dispose(){if(!done){done=true;scene.add(root);k.dispose()}}};
}
