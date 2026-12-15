import {createTrees} from './city-trees.js';
// Widen the walk onto the two existing platform scenes. The middle section
// contains neither a private sky nor a second pair of imaginary running rails.
import * as T from 'three';

const v=(x,y,s)=>new T.Vector3(x,y,-s);
const pick=(x,s)=>{const n=Math.sin(41.17*x+12.33*s)*46217.912;return n-Math.floor(n)};
const pads=new Set(['place-fenwy','place-bvmnl','place-brkhl','place-bcnfd','place-chhil','place-newto','place-newtn','place-eliot','place-waban','place-river','place-valrd']);
export function apronType(id){
 if(id==='place-matt')return 'busway';
 if(id==='place-unsqu'||id==='place-mdftf')return 'glx';
 if(id==='place-butlr')return 'island';
 if(id==='place-rsmnl')return 'fenced';
 return pads.has(id)?'pad':'path';
}

export function buildApron({scene,kit,path,signs,box,quad,tube,local,p,yaw}){
 const {mat,standard}=kit;
 const {a,b,aId:id,cutStart:A,cutEnd:B,limit}=path;
 const type=apronType(id),glx=type==='glx',bus=type==='busway',island=type==='island',pad=type==='pad';
 const red=a.line==='Mattapan'||bus||id==='place-valrd'||island;
 const color=glx?0x414b4a:bus?0x693c32:red?0x402c25:0x283c34;
 const frame=standard({color,roughness:.63,metalness:.38});
 const rim=standard({color:0xc2c4b6,roughness:.49,metalness:.42});
 const earth=standard({color:0x675440,roughness:1,map:mat.step.map,bumpMap:mat.step.bumpMap,bumpScale:.026});
 const soil=standard({color:id==='place-eliot'?0x909d51:id==='place-waban'?0x8b995e:0x889661,roughness:.97,map:mat.step.map,bumpMap:mat.step.bumpMap,bumpScale:.034});
 const radius=island?1.41:glx?1.87:bus?2.23:pad?1.74:1.57;
 const from=A-.052,to=limit-B+.052,mid=(from+to)*.5;
 const straight=(s,x,y)=>v(x,y,s);
 const h=1.08;
 const daylight=new T.DirectionalLight(0xffeed0,2.40);
 daylight.position.set(-8,14,8);scene.add(daylight);
 scene.name=a.station+' open transfer apron';
 scene.background=null;scene.fog=new T.FogExp2(0xb7c3c7,.011);
 const slab=(m,s,t,x1,x2,y,z=y,shade=1)=>{
  const pts=[p(s,x1,y),p(s,x2,y),p(t,x2,z),p(t,x1,z)];
  quad(m,pts,pts.map(q=>[q.x,-q.z]),[shade*.96,shade*.98,shade,shade*.99]);
 };
 const seam=(s,x1=-radius,x2=radius)=>{
  box(local(s,(x1+x2)*.5,.011),x2-x1,.006,.012,mat.runner,yaw(s));
 };
 const bg=(m,s,t,x1,x2,y,z,shade)=>{
  const pts=[straight(s,x1,y),straight(s,x2,y),straight(t,x2,z),straight(t,x1,z)];
  quad(m,pts,pts.map(q=>[q.x*.487,-q.z*.512]),[shade*.90,shade*.87,shade,shade*.93]);
 };
 // Broad carrier under the gently curving paving. It also catches shallow
 // views back from the far platform so the underside is never sky-colored.
 const planted=!glx&&!bus&&!island;
 // The two platform aprons can stand above a deep railway cutting.
 // Continue under their ends; do not let the sky through the soil.
 bg(planted?soil:mat.soot,-.04,limit+.04,-200,200,-.188,-.188,.77);
 bg(planted?soil:mat.soot,from-.7,to+.7,-200,200,-.126,-.126,.77);
 for(const side of [-1,1]){
  for(let i=0;i<64;i++){
   const x=side*(3.4+i*1.48),left=x-.75,right=x+.75;
   const sy=planted?(.15+Math.sin(i*.28)*.13):0;
   bg(planted?soil:mat.soot,from-.1,mid,left,right,-.087,sy,.79+pick(i,side)*.23);
   bg(planted?soil:mat.soot,mid,to+.1,left,right,sy,-.087,.8+pick(i+.9,side)*.2);
  }
 }
 // Straight joints and staggered panels, railings entirely outside the
 // passenger capsule. Only photographed at-grade routes get yellow margins.
 const count=Math.ceil((to-from)/(pad?1.205:1.51)),span=(to-from)/count;
 for(let i=0;i<count;i++){
  const s=from+i*span,t=s+span;
  const z=(s+t)*.5;
  for(let k=0;k<4;k++){
   const y=s+k*span/4,d=s+(k+1)*span/4;
   slab(pad||island?mat.step:glx?mat.paver:mat.soot,y,d,-radius,radius,.004,.004,.92+pick(i,.1)*.08);
   for(const side of [-1,1]){
    const out=side*radius;
    slab(planted?earth:mat.paver,y,d,Math.min(out,out*1.67),Math.max(out,out*1.67),-.028,-.028,.91);
    if(pad){
     const r=side*(radius-.166);
     slab(mat.tactile,y,d,r-.119,r+.119,.015,.015,.93);
    }
   }
  }
  seam(s);
  for(const side of [-1,1]){
   const edge=side*(radius-.017);
   const upr=side*(radius+.067);
   box(local(z,edge,.048),.071,.111,span+.014,glx?mat.metal:mat.step,yaw(z));
   if(i===0||i===count-1)continue;
   box(local(s,upr,h*.5),.069,h,.069,frame,yaw(s));
   box(local(s,upr,.035),.16,.071,.172,mat.dull,yaw(s));
   if(i===count-2)continue;
   for(const y of [.207,1.045])tube(local(s,upr,y),local(t,upr,y),y>1?.034:.019,frame);
   if(glx||bus||type==='fenced'){
    for(let n=0;n<10;n++){
     const at=s+span*(n+.5)/10;
     tube(local(at,upr,.203),local(at,upr,1.041),.0125,frame);
    }
   }else{
    for(const off of [0,.5]){
     const at=s+span*off,run=span*.5,d=at+run;
     for(let z=0;z<3;z++){
      const y=.21+z*.275;
      tube(local(at,upr,y),local(d,upr,y+.275),.0058,frame);
      tube(local(at,upr,y+.275),local(d,upr,y),.0058,frame);
     }
    }
   }
  }
 }
 for(const s of [from+.54,to-.54]){
  if(pad)slab(mat.tactile,s-.23,s+.23,-radius+.28,radius-.28,.018,.018,.93);
  seam(s-.25);seam(s+.25);
 }
 // Durable posts and pedestrian-height signs with a clear forward view.
 for(const side of [-1,1]){
  const end=side===1,along=end?to-1.67:from+1.67;
  const x=side*(radius+.12);
  const angle=yaw(along)+(end?0:Math.PI);
  const pos=local(along,x,1.92);
  box(local(along,x,1.095),.087,2.31,.077,frame,angle);
  box(local(along,x,.086),.216,.172,.204,mat.step,angle);
  box(local(along,x,2.26),.118,.062,.105,rim,angle);
  // Both faces point to the train ahead, not to the train just left.
  // Rotate the small standoff as well as the face on curved paths.
  for(const rev of [0,1]){
   const theta=angle+rev*Math.PI,toFar=end!==Boolean(rev);
   const center=pos.clone().add(v(.069*Math.sin(theta),0,-.069*Math.cos(theta)));
   signs.direction({side:toFar?b:a,pos:center.toArray(),yaw:theta,compact:true});
  }
 }
 // Platform-end details vary with the local civil works. Short fence
 // sections at the two northern terminals, shallow covered busway at
 // Mattapan, and a road or building soffit over selected D approaches.
 const deck=id==='place-fenwy'||id==='place-bvmnl'||id==='place-brkhl';
 if(deck){
  const school=id==='place-brkhl',y=school?5.63:5.17,z=mid+.54;
  box(v(.45,y,z),37,.765,8.76,mat.step);
  for(const t of [-1,1]){
   box(v(.45,y+.55,z+t*4.16),37,.67,.248,mat.paint);
   box(v(.45,y+.89,z+t*4.16),37,.065,.33,mat.dull);
   for(const off of [-8.46,-3.76,5.21,10.51]){
    box(v(off,y/2-.28,z+t*2.98),.74,y+.2,.98,mat.step);
    box(v(off,y-.72,z+t*2.98),1.13,.67,1.40,mat.soot);
   }
  }
  for(let k=-3;k<=3;k++){
   box(v(.45,y-.67,z+k*1.2),37,.56,.134,frame);
   box(v(.45,y-.92,z+k*1.2),37,.077,.35,frame);
  }
  if(school){
   box(v(.45,y+2.63,z),36.25,4.45,7.47,mat.brick);
   for(let i=-15;i<16;i++)for(const t of [-1,1]){
    box(v(i*1.10,y+2.64,z+t*3.74),1.01,2.89,.047,mat.glass);
    box(v(i*1.10+.53,y+2.64,z+t*3.74),.095,2.91,.093,rim);
   }
  }
 }else if(bus||glx){
  const y=glx?3.53:3.19,z=to-3.64;
  for(const side of [-1,1]){
   for(const t of [-1,1]){
    const at=z+t*2.27,x=1.84*side;
    box(local(at,x,y*.5),.127,y,.127,frame);
    box(local(at,x,.172),.258,.344,.27,mat.step);
   }
   box(local(z,side*2.13,y-.15),.078,.284,6.11,frame);
  }
  box(local(z,0,y),4.32,.144,6.16,frame);
  for(let n=-3;n<=3;n++)box(local(z+n*.89,0,y-.157),4.28,.135,.091,rim);
  for(const k of [-1,1])box(local(z,k*.9,y-.21),.10,.063,4.27,mat.bulb);
 }
 // Low split-rail banks and scrub sit entirely beyond the usable path.
 if(planted){
  const leaves=[0x445c32,0x536635,0x637338,0x485737,0x44593c].map(color=>standard({color,roughness:1,side:T.DoubleSide}));
  for(const side of [-1,1]){
   for(let i=0;i<71;i++){
    const s=from+.36+pick(i,side+.77)*(to-from-.72),x=side*(radius+.41+pick(i,side+1.72)*2.94);
    for(let k=0;k<18;k++){
     const az=pick(i+.47,k)*6.28,d=pick(i+.57,k)*.40,kx=Math.sin(az)*d,ks=Math.cos(az)*d;
     const r=.013+pick(k,i)*.022,height=.10+pick(k+.3,i)*.19;
     const spread=side*(pick(i,k)-.5)*.22;
     const pts=[p(s+ks,x+kx-r,-.05),p(s+ks,x+kx+r,-.05),p(s+ks+.11,x+kx+spread+r*.52,height*.81),p(s+ks+.08,x+kx+spread-r*.34,height)];
     quad(leaves[(i+k)%5],pts,[[0,0],[1,0],[1,1],[0,1]],[.48,.46,.97,.84]);
    }
   }
  }
 }
 if(!planted||typeof document==='undefined')return null;
 const grove=createTrees(),row=[];
 for(const side of [-1,1])for(let i=0;i<9;i++){
  const z=mid+(pick(i,side)-.5)*8.57,x=side*(4.87+i*3.43+pick(i,side*.74)*2.62);
  if(deck&&Math.abs(x)<20)continue;
  const height=4.87+pick(i+.83,side)*7.54;
  row.push([x,-z,height,31036+side*(12+i),-.14,height*.286]);
 }
 grove.add(scene,row,'near');
 return ()=>grove.dispose();
}
