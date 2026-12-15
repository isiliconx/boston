import {centerSign} from './platform-span.js';
// The station platforms meet edge-to-edge. They are complete 3-D rail
// scenes at their own railway chainages, not photographs, single planes,
// mirrors or a projection onto the back of a sign. A slender public strip
// bridges the two cuts; it never changes the live trains on either rail.
import * as T from 'three';

export function openPlatform({path,kit,signs,box,tube,quad,p,connection}){
 const {mat,standard}=kit,{span,cutStart,cutEnd,limit}=path;
 const {style,ceiling}=span;
 const north=style==='north',ken=style==='kenmore',park=style==='park',
  hay=style==='haymarket',civic=style==='government'||style==='blue',
  mav=style==='maverick',outside=style==='ruggles'||style==='lechmere';
 const a=cutStart,b=limit-cutEnd,m=(a+b)*.5,d=b-a;
 const width=outside?51:83,h=ceiling;
 const tile=park?mat.parkPaver:north||civic?mat.terrazzo:hay||mav?mat.darkPaver:mat.floor;
 const wall=hay?mat.buffBrick:civic?mat.whiteBrick:park?mat.greenTile:north?mat.northSlab:mav?mat.ivoryGrid:mat.cladding;
 const color=standard({color:ken?0x5f9490:park?0x295347:hay?0x69645b:mav||style==='blue'?0x1a6db5:outside?0x80352b:0xb9c0bc,
   roughness:ken?.33:.46,metalness:north?.41:.15});
 const white=standard({color:0xcecdc2,roughness:.55});
 const steel=mat.polish,beam=north||civic?white:mat.blackSteel;
 function panel(x0,x1,s0,s1,y,material,sh=1,uvOff=0){
  const points=[p(s0,x0,y),p(s0,x1,y),p(s1,x1,y),p(s1,x0,y)];
  quad(material,points,points.map(v=>[v.x+uvOff,-v.z]),[sh,sh,sh,sh]);
 }
 function stone(x,u,z,sh=1){
  const left=x-u*.5,right=x+u*.5;
  const points=[p(m-.014,left,0),p(m-.014,right,0),p(m-.014,right,h),p(m-.014,left,h)];
  if(z>0)for(const t of points)t.z-=z;
  quad(wall,points,points.map(v=>[v.x,v.y]),[.69*sh,.72*sh,sh,sh]);
 }
 // Two quiet saw-joints where the repaired central paving meets the old
 // floor. Entire strip is walkable; never paint a tactile warning across it.
 const bay=ken?4.85:park?4.34:hay?5.28:north?7.4:civic?6.6:5.48;
 const pairs=Math.ceil(width/bay);
 for(let i=-pairs;i<pairs;i++){
   const x=i*bay;
   panel(x,x+bay,a-.08,b+.08,-.003,tile,(i%2?.935:.90),i*.01);
   box(p(m,x,.001),.012,.004,d+.05,mat.dull);
   if(!outside){
    box(p(m,x+bay*.5,h+.15),bay+.02,.32,d+.28,beam);
    for(const j of [-1,1]){
      const edge=m+j*(d*.5-.064);
      box(p(edge,x+bay*.5,.003),bay+.006,.009,.037,mat.metal);
      box(p(edge,x+bay*.5,h-.19),bay+.02,.38,.18,beam);
      box(p(edge,x+bay*.5,h-.37),bay+.014,.043,.22,steel);
    }
   }
 }
 const cap=outside?3.33:Math.min(h-.38,park?3.04:ken?3.37:civic?3.81:3.42);
 const n=outside?6:pairs;
 for(let j=-n;j<n;j++){
  const x=(j+.5)*bay;
  if(outside){
    box(p(m,x,h-.036),bay+.016,.156,d+.57,white);
    box(p(m,x,h-.162),.092,.14,d+.61,mat.blackSteel);
  }
  if(hay){
    // The two train sides are separated by the dividing wall photographed
    // at Haymarket; walk around the end, never through its tiles.
    const edge=Math.sign(x)*Math.max(Math.abs(x),1.85+bay*.5);
    if(Math.abs(j+.5)>.5){
      box(p(m,x,h*.48),bay+.02,h*.96,.28,white);
      stone(x,bay+.02,.165);
      for(const u of [-.15,.15]){
       box(p(m+u,x,.112),bay+.02,.221,.046,mat.blackSteel);
       box(p(m+u,x,h*.63),bay+.02,.18,.045,color);
      }
    }else{
      box(p(m,edge,h*.5),bay,h,.28,mat.pale);
      stone(edge,bay,.166);
      box(p(m,Math.sign(x)*1.824,h*.5),.077,h,.33,steel);
    }
  }
  if(Math.abs(j+.5)<6.9){
    const s=north?m+.42:m;
    const w=ken?.494:park?.286:outside?.343:north?.46:.356;
    const y=outside?h-.16:h;
    if(north||civic){
      tube(p(s,x,0),p(s,x,y),w*.70,north?steel:white);
      for(const l of [.11,1.02,1.91,2.78,y-.23])tube(p(s,x,l),p(s,x,l+.024),w*.709,mat.dull);
      tube(p(s,x,.002),p(s,x,.149),w*.758,mat.blackSteel);
    }else if(!hay){
      box(p(s,x,y*.5),w,y,w,color);
      box(p(s,x,.16),w+.066,.319,w+.055,mat.blackSteel);
      box(p(s,x,y-.235),w+.19,.337,w+.208,beam);
      for(const f of [-1,1]){
        box(p(s+f*(w*.5+.004),x+f*(w*.5-.011),y*.5),.024,y-.07,.023,steel);
        box(p(s+f*(w*.5+.005),x,y-.472),w+.014,.059,.021,mat.nosing);
      }
      if(ken)for(let l=.36;l<y-.54;l+=.232)box(p(s,x,l),w+.005,.006,w+.005,mat.dull);
    }
    box(p(m,x,h-.295),.20,.293,d+.11,beam);
    box(p(m,x,h-.443),.242,.039,d+.18,mat.metal);
  }
  if(Math.abs(j+.5)<6.9)for(const f of [-1,1]){
    const s=m+f*(d*.5-.392);
    const len=bay-.27;
    // Fluorescent trays below the suspended ceiling. Steel end caps,
    // warm ceramic sockets, twin tubes and a dark recess between them.
    for(const t of [x-bay*.354,x+bay*.354])tube(p(s,t,cap),p(s,t,h-.18),.016,mat.cable);
    box(p(s,x,cap+.082),len,.161,.272,beam);
    box(p(s,x,cap-.01),len-.083,.026,.24,mat.dull);
    for(const t of [-1,1]){
      box(p(s+t*.056,x,cap-.035),len-.138,.042,.048,park?mat.bulb:mat.tubeCool);
      box(p(s,x+len*.487*t,cap-.017),.077,.069,.25,mat.pale);
    }
  }
 }
 // North Station has an open, guard-railed mezzanine facing the central
 // space. Keep the steel work exposed. A low flat wall there would read
 // as a disconnected third passage, not a lower-level exchange.
 if(north){
   box(p(m,0,h-.79),42,.225,2.02,mat.northSlab);
   for(const f of [-1,1]){
    const s=m+f*1.011;
    for(const y of [h-.8,h-.49,h-.19,h+.11])tube(p(s,-21,y),p(s,21,y),.037,steel);
    for(let i=-20;i<=20;i++)tube(p(s,i,h-.81),p(s,i,h+.135),.039,steel);
   }
 }
 if(park||ken||mav||outside){
  for(const [j,r,mate] of [[0,.054,mat.pipe],[1,.031,mat.metal],[2,.023,mat.cable]]){
   const s=m+(j-1)*.151;
   const yy=h-.61-j*.077;
   tube(p(s,-32,yy),p(s,32,yy),r,mate);
   for(let t=-30;t<=30;t+=3.02){
    box(p(s,t,yy-.055),.035,.026,.169,mat.metal);
    tube(p(s,t,yy-.05),p(s,t,h-.18),.014,mat.dull);
   }
  }
 }
 for(const [s,side,turn] of [[m-.22,centerSign(path.b,connection.start),0],[m+.22,centerSign(path.a,connection.end),Math.PI]]){
  signs.direction({side,pos:p(s,0,2.57).toArray(),yaw:turn,compact:false});
  for(const x of [-.891,.891])tube(p(s,x,2.75),p(s,x,cap-.12),.018,mat.metal);
 }
}

// World, middle and destination cameras use the same near/far and FOV.
// View transforms change only the coordinate origin. Shared linear depth
// means a traveller, handrail or train can never be overpainted by a quad.
const plane=(matrix)=>new T.Plane(new T.Vector3(0,0,1),0).applyMatrix4(matrix);
function shiftEye(eye,matrix){
 const result=eye.clone(false);
 result.position.applyMatrix4(matrix);
 result.quaternion.premultiply(new T.Quaternion().setFromRotationMatrix(matrix));
 result.updateMatrixWorld(true);return result;
}
export function spanCameras(eye,pair,atPlatform){
 const hall=atPlatform?shiftEye(eye,pair.start.into):eye;
 const main=atPlatform?eye:shiftEye(hall,pair.start.out);
 const target=shiftEye(hall,pair.end.out);
 return {main,hall,target,
  cuts:[plane(pair.start.rail),plane(pair.end.rail)],
  span:[plane(pair.start.inside).negate(),plane(pair.end.inside).negate()]};
}
// Until the destination blocks are ready, borrow the nearby city in the
// *destination's* coordinates. Keep the running bed and trains separate.
// Restore visibility even on WebGL loss.
export function drawApronHorizon(renderer,scene,camera,plane){
 const root=scene.children.find(o=>o.userData.cityGround);
 if(!root?.visible)return;
 const hidden=[],bg=scene.background;
 try{
  for(const child of scene.children)if(child!==root&&!child.isLight&&child.visible){
   child.visible=false;hidden.push(child);
  }
  scene.background=null;
  renderer.clippingPlanes=[plane];
  renderer.render(scene,camera);
 }finally{
  for(const child of hidden)child.visible=true;
  scene.background=bg;
 }
}

export function drawPaidPlatform(renderer,frames,main,hall,target){
 const old={auto:renderer.autoClear,planes:renderer.clippingPlanes,shadow:renderer.shadowMap.autoUpdate,
   needs:renderer.shadowMap.needsUpdate,back:target.background,hall:hall.background};
 try{
  renderer.autoClear=true;renderer.clippingPlanes=[frames.cuts[0]];
  renderer.render(main,frames.main);
  renderer.autoClear=false;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;
  target.background=null;hall.background=null;
  if(frames.horizon)drawApronHorizon(renderer,main,frames.target,frames.horizon);
  renderer.clippingPlanes=[frames.cuts[1]];
  renderer.render(target,frames.target);
  renderer.clippingPlanes=frames.span;
  renderer.render(hall,frames.hall);
 }finally{
  renderer.clippingPlanes=old.planes;renderer.autoClear=old.auto;
  renderer.shadowMap.autoUpdate=old.shadow;renderer.shadowMap.needsUpdate=old.needs;
  hall.background=old.hall;target.background=old.back;
 }
}
