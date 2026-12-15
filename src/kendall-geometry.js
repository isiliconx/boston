import {createKendallWalkers} from './kendall-people.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {canvas,surface} from './station-materials.js';
import {kw,ke,XY,streetPatch} from './kendall-layout.js';
import {bankLanes} from './kendall-motion.js';
import {addKendallHeadhouses} from './kendall-headhouses.js';
import {kendallPublicRealm,outsideKendall} from './kendall-public-realm.js';
import {addKendallStreetFurniture} from './kendall-fixtures.js';
import {addKendallFrontages} from './kendall-frontages.js';

import {kendallGroundFinish} from './kendall-ground.js';

export function makeKendallGeometry(plan,quality='medium',atmosphere=null){
 const root=new T.Group();root.name='Kendall/MIT • one physical station world';
 root.position.set(XY.x,0,XY.z);root.rotation.y=-XY.angle;
 const bag=new Map(),mats=new Map(),texs=new Set(),halls=new Map(),lifts=[],moving=[];
 const unit=new T.BoxGeometry(),a=new T.Vector3(),b=new T.Vector3(),m4=new T.Matrix4(),q=new T.Quaternion(),up=new T.Vector3(0,1,0);
 function mat(name,color,roughness=.65,opts={}){
  if(!mats.has(name))mats.set(name,new T.MeshStandardMaterial({name,color,roughness,metalness:0,side:T.DoubleSide,...opts}));
  return mats.get(name);
 }
 function obj(name,g,m){
  if(!m.transparent){if(!bag.has(m))bag.set(m,[]);bag.get(m).push(g);}
  else {const o=new T.Mesh(g,m);o.name=name;root.add(o)}
 }
 function box(name,x,y,z,w,h,d,m,yaw=0){
  if(Math.min(w,h,d)<=0)return;
  m4.compose(a.set(x,y,z),q.setFromAxisAngle(up,yaw),b.set(w,h,d));
  obj(name,unit.clone().applyMatrix4(m4),m);
 }
 function rod(name,x,y,z,u,v,t,r,m){
   const d=a.set(u-x,v-y,t-z),l=d.length();if(l<.02)return;
   const g=new T.CylinderGeometry(r,r,l,quality==='low'?6:9);
   obj(name,g.applyQuaternion(q.setFromUnitVectors(up,d.divideScalar(l))).translate((x+u)/2,(y+v)/2,(z+t)/2),m);
 }
 function label(text,{bgcolor='#262723',color='#f9f4e9',subtitle='',redBand=false}={}){
  const key='Kendall enamel '+text+subtitle;
  if(mats.has(key))return mats.get(key);
  const [cv,g]=canvas(1024,224);g.fillStyle=bgcolor;g.fillRect(0,0,1024,224);
  if(redBand){g.fillStyle='#ac232e';g.fillRect(0,0,1024,31);}
  g.fillStyle=color;g.font='600 94px Arial, sans-serif';g.textBaseline='middle';g.fillText(text,43,subtitle?103:119,935);
  if(subtitle){g.font='400 41px Arial, sans-serif';g.fillText(subtitle,46,177,933);}
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;texs.add(map);
  return mat(key,0xffffff,.53,{map,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.35});
 }
 function plate(name,x,y,z,w,h,m,yaw=0){
  obj(name,new T.PlaneGeometry(w,h).rotateY(yaw).translate(x,y,z),m);
 }
 function quad(name,p,r,s,t,m,scale=2.55,reverse=false,uv=null){
  const xyz=[p,r,s,t],g=new T.BufferGeometry(),vertical=[p,r,s,t].every(v=>Math.abs(p[0]-v[0])<.006),wall=[p,r,s,t].every(v=>Math.abs(p[2]-v[2])<.006);
  g.setAttribute('position',new T.Float32BufferAttribute(xyz.flat(),3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv??xyz.flatMap(([x,y,z])=>vertical?[z/scale,y/scale]:wall?[x/scale,y/scale]:[x/scale,z/scale]),2));
  g.setIndex(reverse?[0,1,2,0,2,3]:[0,2,1,0,3,2]);g.computeVertexNormals();obj(name,g,m);
 }
 const slab=(id,x0,x1,z0,z1,h,m,k=2.14,reverse=false)=>{
  const v=(x,z)=>[x,h(x,z),z];
  quad(id,v(x0,z0),v(x1,z0),v(x1,z1),v(x0,z1),m,k,reverse);
 };
  const surfaceLocal=(type,color,light,opts)=>{
  const src=surface(type,color,light,opts);
  if(!halls.has(src)){
   const m=src.clone(),hook=src.onBeforeCompile,key=src.customProgramCacheKey.call(src);
   m.onBeforeCompile=function(sh,renderer){hook.call(this,sh,renderer)};
   m.customProgramCacheKey=()=>key;
   halls.set(src,m);
  }
  return halls.get(src);
 };
 const baked=(n,type,color,lamp)=>surfaceLocal(type,color,lamp,{name:'Kendall passenger spaces · '+n});
 const wall=baked('beige glazed block','glaze','#c7bcae',.32),
 floor=baked('grey brown floor tile','kendallTile','#beb0a0',.22),
 soffit=baked('painted concrete ceiling','concrete','#bdb7aa',.28),
 base=baked('worn granite skirting','graniteEdge','#736c59',.15),
 silver=mat('stainless finish',0x9d9c92,.49,{metalness:.59,emissive:0x635649,emissiveIntensity:.25}),
 dark=mat('charcoal anti slip',0x292a27,.88),
 tread=mat('cast stair tread',0x756e63,.81,{emissive:0x6b5f4d,emissiveIntensity:.34}),
 white=mat('warm LED strip',0xfffae9,.38,{emissive:0xffe9c6,emissiveIntensity:1.42}),
 green=mat('gate LED',0x21bd72,.35,{emissive:0x27ff75,emissiveIntensity:1.04}),
 accent=mat('burgundy enamel band',0x883332,.52,{emissive:0x63191a,emissiveIntensity:.48}),
 gloss=mat('gate ABS',0x414343,.48,{metalness:.16,emissive:0x3d362c,emissiveIntensity:.41}),
 glass=mat('clear shaft glazing',0xb9d7da,.19,{transparent:true,opacity:.18,depthWrite:false,metalness:.16});
 for(const m of [wall,floor,soffit,base]){
   m.side=T.DoubleSide;m.needsUpdate=true;
 }
 const yOf=(p,x,z)=>typeof p.h==='function'?p.h(x,z):p.h;
 const wallRun=(id,x,z,u,v,ya,yb,ha,hb,m)=>
   quad(id,[x,ya,z],[u,yb,v],[u,hb,v],[x,ha,z],m,1.68);
 for(const p of plan.rooms){
   if(p.flight||p.lift)continue;
   const {x0,x1,z0,z1,h,id}=p,mid=(x0+x1)/2;
   if(p.kind!=='toe'){
    slab(id+' floor',x0,x1,z0,z1,()=>h,floor,1.62);
    // The trough of the actual stair cuts an opening in the geometry
    // above the room instead of drawing the station ceiling through it.
    const flights=plan.rooms.filter(f=>f.flight&&f.h0-.04<=h&&f.h1>=h+1.48&&f.x0<x1&&f.x1>x0&&f.z0<z1&&f.z1>z0);
    if(!flights.length)slab(id+' ceiling',x0,x1,z0,z1,()=>h+2.71,soffit,2.14,true);
    else{
     const cuts=(a,b,xs)=>[a,...xs.filter(p=>p>a+.002&&p<b-.002),b].sort((a,b)=>a-b);
     const X=cuts(x0,x1,flights.flatMap(f=>[f.x0-.12,f.x1+.12])),Z=cuts(z0,z1,flights.flatMap(f=>[f.z0-.21,f.z1+.21]));
     for(let i=0;i<X.length-1;i++)for(let j=0;j<Z.length-1;j++){
      const x=(X[i]+X[i+1])*.5,z=(Z[j]+Z[j+1])*.5;
      if(!flights.some(f=>x>f.x0-.12&&x<f.x1+.12&&z>f.z0-.21&&z<f.z1+.21))
        slab(id+' cut ceiling',X[i],X[i+1],Z[j],Z[j+1],()=>h+2.71,soffit,2.14,true);
     }
    }
   }
   if(p.kind!=='toe'){
    for(let z=Math.floor(z0/2.93)*2.93+1.44;z<z1-.44;z+=2.93){
     if(z<z0+.38)continue;
     const active=plan.rooms.filter(f=>f.flight&&z>=f.z0-.23&&z<=f.z1+.23&&f.x0<x1&&f.x1>x0&&f.h1>h+1.48);
     const ends=[x0,...active.flatMap(f=>[Math.max(x0,f.x0-.14),Math.min(x1,f.x1+.14)]),x1].sort((a,b)=>a-b);
     for(let k=0;k<ends.length-1;k++){
      const a=ends[k],b=ends[k+1],x=(a+b)*.5,W=b-a;
      if(W<.18||active.some(f=>x>f.x0-.14&&x<f.x1+.14))continue;
      box('paired concrete ceiling rib',x,h+2.67,z,W,.13,.271,soffit);
      if(W>.95)box('field of warm recessed light',x,h+2.581,z+.064,Math.min(4.25,W-.30),.055,.105,white);
     }
    }
   }
   if(p.kind==='toe')continue;
   for(const [x,z,u,v,dx,dz]of [[x0,z0,x1,z0,0,-1],[x1,z0,x1,z1,1,0],[x1,z1,x0,z1,0,1],[x0,z1,x0,z0,-1,0]]){
     const count=Math.max(1,Math.ceil(Math.hypot(u-x,v-z)/.21));
     let start=-1;
     for(let i=0;i<=count;i++){
       const f=(i+.5)/count,cx=x+(u-x)*f+dx*.09,cz=z+(v-z)*f+dz*.09;
       const open=i===count||plan.rooms.some(o=>o!==p&&plan.bounds(cx,cz,o)&&Math.abs(yOf(o,cx,cz)-h)<.33);
       if(!open&&start<0){start=i;continue}
       if(!open||start<0)continue;
       const ka=start/count,kb=i/count,X=x+(u-x)*ka,Z=z+(v-z)*ka,U=x+(u-x)*kb,V=z+(v-z)*kb;start=-1;
       wallRun('glazed room wall',X,Z,U,V,h+.103,h+.103,h+2.71,h+2.71,wall);
       wallRun('shadowed stone skirting',X,Z,U,V,h,h,h+.125,h+.125,base);
       wallRun('Kendall burgundy accent',X-dx*.004,Z-dz*.004,U-dx*.004,V-dz*.004,h+2.05,h+2.05,h+2.16,h+2.16,accent);
     }
   }
 }
 const brickRed=mat('manual alarm red enamel',0x84373a,.63),
   perforated=mat('vent and flush maintenance surround',0x676862,.66,{metalness:.29}),
   glassPoster=mat('face of large backlit panel',0x918a7b,.43),
   warmLamp=mat('door cap ambient',0xd8c9ad,.46,{emissive:0xd0b583,emissiveIntensity:.64});
 // Equipment and life-size wayfinding belong to the room, not the
 // player's camera. Keep the entire open central walking apron clear.
 for(const id of ['sm-paid','nm-paid','se-outer','ne-outer']){
   const p=plan.rooms.find(r=>r.id===id);
   if(!p)continue;
   const {x0,x1,z0,z1,h:y}=p,span=z1-z0,wide=x1-x0;
   for(const side of [1,-1]){
     const z=z0+span*(side<0?.47:.62),x=side<0?x0+.015:x1-.015;
     const dir=side<0?1:-1,yaw=dir*Math.PI/2;
     const P=z0+span*(side<0?.80:.16);
     for(const zz of [z-2.17,z+2.20]){
       box('two capped conduits behind the wall',x+dir*.13,y+2.440,zz,.214,.117,span*.10,perforated);
       rod('surface kicker electrical conduit',x+dir*.084,y+2.295,zz-1.15,x+dir*.084,y+2.295,zz+1.13,.029,accent);
     }
     box('fitted brushed enclosure',x+dir*.088,y+1.16,P,.161,2.23,.94,perforated);
     box('brushed soft reveal',x+dir*.177,y+1.16,P,.044,2.10,.84,gloss);
     box('door frame piano hinge',x+dir*.208,y+1.16,P+.383,.032,1.96,.034,silver);
     box('door flush lever',x+dir*.212,y+1.099,P-.268,.092,.044,.09,silver);
     plate('emergency compartment marker',x+dir*.218,y+1.62,P,.43,.173,label('STAFF ONLY',{color:'#fff8e8',bgcolor:'#4d514a'}),yaw);
     box('floor level brass drain',x+dir*.130,y+.004,z+.3,.39,.008,.28,dark);
     for(let k=-.117;k<=.119;k+=.043)
       box('cast drain grille groove',x+dir*.139,y+.009,z+.3+k,.292,.004,.011,perforated);
     const sign=id.startsWith('s')?'MAIN ST / CARLETON ST':'MAIN ST / THIRD ST';
     box('map case profile',x+dir*.121,y+1.63,z,.194,1.14,1.62,glassPoster);
     plate('route map case legend',x+dir*.226,y+1.72,z,1.56,.83,
       label(id.endsWith('outer')?'BROADWAY EXIT':sign,{redBand:true,subtitle:'KENDALL / MIT  •  RED LINE'}),yaw);
     box('map case warmth',x+dir*.174,y+2.224,z,.193,.034,1.66,warmLamp);
     if(span>10){
       box('small mounted fire cabinet',x+dir*.110,y+1.09,P+1.29,.231,.598,.32,brickRed);
       box('flush pull tab',x+dir*.240,y+1.19,P+1.32,.08,.028,.19,chromeFace());
     }
   }
   if(wide>9&&span>11){
     const q=z0+2.05;
     const m=label(id.startsWith('s')?'MAIN ST   •   CARLETON ST':'MAIN ST   •   ELEVATORS',
       {redBand:true,subtitle:'USE STAIRS OR ELEVATOR TO STREET'});
     box('enamel hanging direction blade',(x0+x1)*.5,y+2.401,q,Math.min(5.55,wide*.61),.31,.077,gloss);
     plate('large concourse directions',(x0+x1)*.5,y+2.401,q-.043,Math.min(5.47,wide*.60),.294,m,Math.PI);
   }
 }
 function chromeFace(){return silver}
 for(const f of plan.rooms.filter(v=>v.flight)){
  const {x0,x1,from,to,h0,h1,id,risers}=f,mid=(x0+x1)*.5,width=x1-x0,sgn=Math.sign(to-from),run=Math.abs(to-from),dz=run/risers;
  for(let i=0;i<risers;i++){
   const u=(i+.5)/risers,z=from+(to-from)*u,y=h0+(h1-h0)*(i+.77)/risers;
   box(id+' tread',mid,y-.106,z,width,.212,dz+.003,tread);
   if(!f.escalator)box('inset rubber tread strip',mid,y+.002,z-sgn*(dz*.5-.034),width-.067,.0035,.052,dark);
  }
  quad('continuous grounded stair underside',[x0,h0-.218,from],[x1,h0-.218,from],[x1,h1-.218,to],[x0,h1-.218,to],soffit);
  for(const side of [x0,x1])wallRun('storey stair nosing stringer',side,from,side,to,h0-.225,h1-.225,h0+.07,h1+.07,base);
  const cut=plan.holes.find(h=>h.name===id);
  if(cut){
   const opening=sgn>0?cut.z0:cut.z1;
   slab('rising cut soffit',x0,x1,Math.min(from,opening),Math.max(from,opening),(x,z)=>yOf(f,x,z)+2.68,soffit,2.14,true);
  }
  for(const x of [x0,x1]){
    if(cut){
      const inner=sgn>0?cut.z0:cut.z1,hc=yOf(f,x,inner),gl=Math.max(hc+.08,plan.worldY(x,inner)+.09);
      wallRun('stair solid flank',x,from,x,inner,h0-.26,hc-.22,h0+2.70,gl,wall);
      wallRun('stair granite retaining edge',x,inner,x,to,hc-.22,h1-.17,gl,h1+.077,base);
      wallRun('satin glass upper stair side',x,inner,x,to,gl,h1+.077,Math.max(gl+.95,hc+2.02),h1+1.09,glass);
    }else wallRun('internal stair return',x,from,x,to,h0-.24,h1-.19,h0+2.68,h1+2.68,wall);
    const w=x+(x===x0?.043:-.043);
    rod('stainless stair handrail',w,h0+.91,from,w,h1+.91,to,.031,silver);
    for(let k=0;k<=4;k++){
      const z=from+(to-from)*k/4,y=yOf(f,w,z);
      rod('stair rail stand',w,y+.25,z,w,y+.92,z,.019,silver);
    }
   }
   if(f.escalator){
     for(const x of [x0+.098,x1-.098])rod('black rubber handrail',x,h0+1.01,from,x,h1+1.01,to,.048,dark);
     const g=new T.BoxGeometry(width-.042,.049,dz*.71),mesh=new T.InstancedMesh(g,silver,risers);
     mesh.name='Moving escalator '+f.escalator;mesh.frustumCulled=false;root.add(mesh);moving.push({f,mesh,mid,dz,sgn});
   }
 }
 for(const g of plan.gates){
   const lanes=bankLanes(g),xs=[g.x-g.w*.5,...lanes.flatMap(l=>[l.x-l.width*.5,l.x+l.width*.5]),g.x+g.w*.5];
   for(let i=0;i+1<xs.length;i+=2){
     const a=xs[i],b=xs[i+1],x=(a+b)/2;
     box('satin-steel fare gate tower',x,g.y+.468,g.z,b-a,.936,1.27,silver);
     box('graphite fare reader top',x,g.y+.957,g.z,b-a+.028,.062,1.22,gloss);
     box('illuminated contactless pad',x,g.y+.998,g.z-g.side*.28,.112,.018,.185,green);
     box('gate status strip',x,g.y+.824,g.z+g.side*.641,Math.min(.12,b-a-.025),.095,.018,accent);
   }
   const t=label(g.name.toUpperCase(),{redBand:true,subtitle:'EXIT • FARE REQUIRED TO RE-ENTER'}),
     b=label('RED LINE '+(g.from==='70071'?'ASHMONT / BRAINTREE':'ALEWIFE'),{redBand:true,subtitle:'TAP AT ANY GREEN GATE'});
   box('double-face wayfinding',g.x,g.y+2.38,g.z,g.w-.083,.37,.081,gloss);
   plate('exit direction',g.x,g.y+2.38,g.z-g.side*.05,g.w-.16,.318,t,g.side===1?Math.PI:0);
   plate('train direction',g.x,g.y+2.38,g.z+g.side*.05,g.w-.16,.318,b,g.side===1?0:Math.PI);
   const z=g.threshold+g.side*1.01;
   box('platform opening beam',g.mouthX,g.y+2.66,z,g.w+.03,.123,.36,soffit);
   plate('street exit name',g.mouthX,g.y+2.56,z-g.side*.21,g.w-.14,.282,t,g.side===1?Math.PI:0);
 }
 for(const l of plan.lifts){
   const {x,z,width:w,depth:d,lo,hi}=l,H=2.43;
   for(const y of [lo,hi]){
    for(const s of [-1,1]){
     box('stainless elevator door frame',x+s*w*.50,y+H*.48,z+d*.50,.077,H,.081,silver);
     box('raised call panel',x+s*w*.56,y+1.19,z+d*.50+.043,.098,.159,.028,gloss);
     box('lit elevator call',x+s*w*.56,y+1.216,z+d*.50+.061,.028,.055,.009,green);
    }
    box('number stanchion',x,y+H,z+d*.5,w+.18,.217,.121,gloss);
    plate('elevator number',x,y+H,z+d*.5+.065,w-.19,.18,label('ELEVATOR '+l.id,{color:'#ffd371'}));
   }
   for(const s of [-1,1]){
     box('fixed shaft glazing',x+s*w*.508,(hi+lo+H)*.5,z,.021,hi-lo+H,d,glass);
     for(const u of [-1,1])rod('shaft post',x+s*w*.49,lo,z+u*d*.50,x+s*w*.49,hi+H,z+u*d*.50,.041,silver);
   }
   box('fixed rear shaft glazing',x,(hi+lo+H)*.5,z-.515*d,w,hi-lo+H,.024,glass);
   const car=new T.Group();car.name='Working elevator '+l.id;root.add(car);
   const part=(x,y,z,w,h,d,m)=>{
     const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);car.add(o);return o;
   };
   part(0,-.054,0,w-.034,.108,d-.04,tread);part(0,H-.06,0,w-.034,.072,d-.032,silver);
   part(0,H-.102,0,w-.36,.028,d-.31,white);part(0,H*.47,-d*.48,w-.074,H-.16,.036,glass);
   part(w*.42,1.29,d*.42,.107,.232,.069,gloss);part(w*.42,1.30,d*.45,.031,.091,.024,green);
   const leaves=[-1,1].map(s=>part(s*w*.22,H*.49,d*.475,w*.467,H-.06,.045,glass));
   lifts.push({l,car,leaves});
 }
 const groundFinish=kendallGroundFinish(mat),stripe=groundFinish.stripe;
 const whiteGranite=mat('salt worn grey granite curb',0x83837d,.86);
 const blackened=mat('cast utility covers',0x44413a,.82,{metalness:.23});
 const yellow=mat('ochre tactile warning polymer',0xad773b,.88);
 const gutter=mat('old curb seam',0x373833,.96);
 const yy=(x,z)=>plan.worldY(x,z)+.007,{west,east,north,south}=streetPatch;
 const rows=(a,b,n)=>new Set(Array.from({length:n+1},(_,i)=>a+(b-a)*i/n)),xs=rows(west,east,78),zs=rows(north,south,58);
 for(const h of plan.holes){xs.add(h.x0);xs.add(h.x1);zs.add(h.z0);zs.add(h.z1);}
 const x=[...xs].sort((a,b)=>a-b),z=[...zs].sort((a,b)=>a-b);
 for(let i=0;i<x.length-1;i++)for(let j=0;j<z.length-1;j++){
   const X=(x[i]+x[i+1])/2,Z=(z[j]+z[j+1])/2;
   if(plan.holes.some(h=>plan.bounds(X,Z,h)))continue;
   slab('fitted street surface',x[i],x[i+1],z[j],z[j+1],yy,groundFinish.surface,3.10);
 }
 const taper=(x,c)=>T.MathUtils.smoothstep(Math.abs(x-center(c)),1.81,3.26);
 const center=c=>(c.w.x+c.n.x)*.5;
 let ci=0;
 for(let a=west+.30;a<east-.55;){
   const len=.96+.21*Math.sin(ci*2.17)+.11*Math.cos(ci*4.81),b=Math.min(east-.55,a+len),x=(a+b)*.5;
   for(const side of [-1,1]){
     const B=(u,n)=>plan.roadEdge(u,side)+side*n;
     const h=u=>.071*Math.min(taper(u,kw),taper(u,ke));
     const sample=(u,n,y)=>[u,yy(u,B(u,n))+y,B(u,n)];
     const aa=a+.006,bb=b-.006,ha=h(aa),hb=h(bb);
     quad('curb set feathered crown',sample(aa,.005,ha),sample(bb,.005,hb),
          sample(bb,.139,hb-.008),sample(aa,.139,ha-.008),whiteGranite);
     quad('curb radius clips at marked opening',sample(aa,-.025,ha-.025),sample(bb,-.025,hb-.025),
          sample(bb,.005,hb),sample(aa,.005,ha),whiteGranite);
     quad('granite curb exposed road face',sample(aa,-.025,-.015),sample(bb,-.025,-.015),
          sample(bb,-.025,hb-.025),sample(aa,-.025,ha-.025),whiteGranite);
     if(h(x)>.04){
      const y=yy(x,B(x,-.04));box('gutter bedding',x,y+.003,B(x,-.042),Math.max(.002,b-a),.004,.024,gutter);
     }
   }
   a=b;ci++;
 }
 // Existing stripe footprint and curb ramp coords stay tied to the survey.
 // Short paint ribbons follow the grade rather than floating as cuboids.
 for(const {w:a,n:b}of [kw,ke]){
   const dx=b.x-a.x,dz=b.z-a.z;
   for(let i=1;i<=9;i++){
    const x=a.x+dx*i/10,z=a.z+dz*i/10;
    const angle=-Math.atan2(dx,dz),sin=Math.sin(angle),cos=Math.cos(angle);
    const at=(u,v)=>{const a=x+u*cos+v*sin,b=z+v*cos-u*sin;return [a,yy(a,b)+.0053,b]};
    quad('Cambridge raised crossing stripe',at(-1.555,-.1775),at(1.555,-.1775),at(1.555,.1775),at(-1.555,.1775),stripe);
   }
   for(const {x,z}of [a,b]){
     slab('detectable warning tile',x-1.325,x+1.325,z-.30,z+.30,(x,z)=>yy(x,z)+.006,yellow);
     const dome=new T.CylinderGeometry(.013,.020,.008,quality==='high'?8:6);
     for(let i=-1.25;i<=1.251;i+=.058)for(let j=-.252;j<=.252;j+=.058){
      const a=x+i,b=z+j;
      obj('truncated tactile dome',dome.clone().translate(a,yy(a,b)+.01,b),yellow);
     }
     dome.dispose();
   }
 }
 // Cast metal grate openings sit beside the gutter, not under every lamp.
 for(const [x,side] of [[-26,1],[4,1],[29,-1],[50,1],[76,-1],[111,1],[-24,-1]]){
   const z=plan.roadEdge(x,side)-side*.34,y=yy(x,z);
   box('cast iron drainage grate perimeter',x,y+.005,z,.445,.014,.362,blackened);
   for(let j=-.147;j<=.152;j+=.044)
    box('cast drainage slot',x+j,y+.014,z,.018,.004,.276,dark);
 }
 for(const [x,z,diam] of [[-20,-.91,.61],[4.6,3.4,.67],[17.11,-3.1,.48],[42.6,12.8,.62],[65.8,-2.2,.61],[98.8,4.2,.59],[-11.42,10.25,.54]]){
   const y=yy(x,z),r=diam*.5;
   obj('iron utility access lid',new T.CylinderGeometry(r,r,.012,20).translate(x,y+.005,z),blackened);
   for(let j=-3;j<=3;j++)for(let k=-3;k<=3;k++){
    if(j*j+k*k>11)continue;
    box('raised cast utility grip',x+j*diam*.106,y+.014,z+k*diam*.108,.032,.004,.016,blackened,.36);
   }
 }
 // Faded double yellow leading away from the raised crossing fields.
 // Lines are cosmetic and their gaps keep the crosswalk footprints intact.
 for(let x=west+5;x<east-5;x+=.73){
   if([kw,ke].some(c=>Math.abs(x-center(c))<4.68))continue;
   for(const off of [-.118,.118]){
    const at=(a,v)=>{const z=plan.roadZ(a)+v;return [a,yy(a,z)+.004,z]};
    quad('weathered double yellow grade marks',at(x,off-.032),at(x+.719,off-.032),
      at(x+.719,off+.032),at(x,off+.032),groundFinish.stripeGold);
   }
 }
 for(const [x,z]of [[-26,8.5],[5,8.37],[25,-7.01],[56,6.8],[93,-8.05],[116,10.28],[-24,-7.7]]){
   const y=yy(x,z);
   rod('grey LED post',x,y,z,x,y+6.0,z,.056,blackened);
   rod('luminaire bracket',x,y+5.91,z,x+.01,y+6.02,z+(z>0?-.83:.83),.034,blackened);
   box('thin LED head',x,y+6.035,z+(z>0?-.95:.95),.28,.088,.63,silver);
   box('downward warm LED glass',x,y+5.987,z+(z>0?-.95:.95),.174,.027,.41,white);
   plan.fixtures.push({x0:x-.06,x1:x+.06,z0:z-.06,z1:z+.06,y,h:6,name:'lamp standard'});
 }
 addKendallFrontages({plan,kit:{box,plate,label,mat,quad,surfaceLocal},quality});
 const fixtures=addKendallHeadhouses({root,plan,kit:{box,rod,plate,label,mat,quad},quality});
 if(fixtures?.length)plan.fixtures.push(...fixtures);
 addKendallStreetFurniture(plan,{box,rod,plate,label,mat});
 for(const [m,group]of bag){
  for(let j=0;j<group.length;j+=1850){
   const part=group.slice(j,j+1850),g=part.length===1?part[0]:mergeGeometries(part,false);
   const o=new T.Mesh(g,m);o.name=m.name;o.receiveShadow=true;root.add(o);
   if(part.length>1)part.forEach(a=>a.dispose());
  }
 }
 unit.dispose();
 const street=kendallPublicRealm(root,plan,quality,atmosphere);
 const walkers=createKendallWalkers(root,plan,quality);
 const work=new T.PointLight(0xffebd4,0,17,2),wash=new T.PointLight(0xe5eafa,0,14,2);
 root.add(work,wash);
 return {root,street,get actors(){return walkers.ambient},outside(state,eye,pan,night,traffic){
   return outsideKendall(plan,state,eye,pan,night,walkers.ambient,traffic);
 },update(time,night,state,eye,wet,reduced,{calendar,solar,weather}={}){
   const active=!!state&&state.y>-2.34;
   street.update({calendar,solar,night,weather,time,active});
   walkers.update(eye,time,night,reduced,active,street.light.directLight);
   for(const {f,mesh,mid,dz,sgn}of moving){
     for(let i=0;i<f.risers;i++){
      const t=((i+time*.53/dz)%f.risers)/f.risers;
      m4.makeTranslation(mid,f.h0+(f.h1-f.h0)*t+.032,f.from+(f.to-f.from)*t);
      mesh.setMatrixAt(i,m4);
     }
     mesh.instanceMatrix.needsUpdate=true;
   }
   for(const {l,car,leaves}of lifts){
     car.position.set(l.x,l.floor,l.z);
     for(let i=0;i<2;i++)leaves[i].position.x=(i*2-1)*l.width*(.227+.44*l.door);
   }
   groundFinish.update(wet);
   if(state&&state.mode!=='street'){
     work.position.set(state.x+1.73,state.y+2.41,state.z+1.82);wash.position.set(state.x-1.22,state.y+2.27,state.z-1.8);
     work.intensity=14;wash.intensity=12;
   }else work.intensity=wash.intensity=0;
 },dispose(){
   walkers.dispose();groundFinish.dispose();
   root.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose()});
   texs.forEach(o=>o.dispose());mats.forEach(o=>o.dispose());halls.forEach(o=>o.dispose());root.removeFromParent();
 }};
}
