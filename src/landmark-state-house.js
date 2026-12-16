import * as TH from 'three';
import {dressedStone} from './street-fabric.js';

import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {masonry,print,stateNoise} from './landmark-state-materials.js';
export const angle=Math.asin(.07),east=Math.cos(angle),south=Math.sin(angle);
export const at=(u,v)=>[east*u+south*v,-south*u+east*v];
export const STATE_HOUSE_SOUTH_DOOR=Object.freeze({name:'Devonshire Street',station:'door-state-devonshire',u:.36,v:11.94,width:2.62,height:2.77});
export const STATE_HOUSE_OUTLINE=Object.freeze([at(-31.9,0),at(2.48,0),at(2.48,11.94),at(-31.9,11.94)].map(Object.freeze));
export function buildStateHouse(k,{physicalApproach=false,northLevel=0,southLevel=0}={}){
 const {THREE:T,group,mat}=k;
 const rand=stateNoise(83), Y=9.18, u1=2.48,u0=-31.9, D=11.94;
 const brick=dressedStone('meetinghouse',1.82,1.7)??masonry(T),stone=masonry(T,{muted:true,kind:'stone'}),slate=masonry(T,{kind:'slate'});
 if(physicalApproach){brick.color.multiplyScalar(.76);brick.roughness=.91;}
 const stoneEdge=mat(0xaea496,.91),plinth=mat(0x66605a,.98),ivory=mat(0xddd4b8,.74),chalk=mat(0xe8e2d6,.7),
 blueBlack=mat(0x202826,.5),black=mat(0x1c1a17,.81),lintel=mat(0x85412d,.9),drip=mat(0x43352b,.95),
 gold=mat(0xbd8c35,.36,.57),paleGold=mat(0xe0b95c,.42,.41),bronze=mat(0x514434,.69,.35),
 glass=[0x373c3b,0x464948,0x50564e,0x6d6858,0x33312a].map(c=>mat(c,.31,.18));
 for(const pane of glass)pane.userData.cityGlazing=true;
 const sets=new Map();
 function batch(g,m){
  if(g.index){const copy=g.toNonIndexed();g.dispose();g=copy}
  const arr=sets.get(m)??[];arr.push(g);sets.set(m,arr);
 }
 const P=(x,y,z)=>{const p=at(x,z);return [p[0],y,p[1]]};
 function b(x,y,z,w,h,d,m,a=0){
  if(w<.002||h<.002||d<.001)return;
  const p=at(x,z);
  if(m!==brick&&m!==stone&&m!==slate){k.box(p[0],y,p[1],w,h,d,m,a+angle);return}
  const g=new T.BoxGeometry(w,h,d),uv=g.attributes.uv,pos=g.attributes.position;
  for(let i=0;i<uv.count;i++){
   const n=g.attributes.normal;
   const a0=(Math.abs(n.getX(i))>.5?pos.getZ(i):pos.getX(i))+(Math.abs(n.getX(i))>.5?z:x);
   const b0=(Math.abs(n.getY(i))>.5?pos.getZ(i)+z:pos.getY(i)+y);
   uv.setXY(i,a0/(m===slate?2.4:m===stone?2.7:1.82),b0/(m===slate?2.65:m===stone?2.23:1.7));
  }
  g.rotateY(a+angle).translate(p[0],y,p[1]);batch(g,m);
 }
 function prism(poly,a,b0,m,{axis='u'}={}){
  const shp=new T.Shape(poly.map(([h,v])=>new T.Vector2(h,v)));
  const g=new T.ExtrudeGeometry(shp,{bevelEnabled:false,depth:b0-a,steps:1});
  const pos=g.attributes.position,uv=g.attributes.uv;
  for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
   const [wx,wz]=axis==='u'?at(z+a,x):at(x,z+a);
   if(m===brick||m===slate)uv.setXY(i,x/(m===brick?1.82:2.4),y/(m===brick?1.7:2.65)+z/(m===brick?3.6:3.2));
   pos.setXYZ(i,wx,y,wz);
  }
  if(axis==='u'){
   // Swapping x and z reverses orientation; reverse each triangle.
   for(const h of Object.values(g.attributes)){
    for(let i=0;i<h.count;i+=3)for(let j=0;j<h.itemSize;j++){
     const x=h.array[(i+1)*h.itemSize+j];h.array[(i+1)*h.itemSize+j]=h.array[(i+2)*h.itemSize+j];h.array[(i+2)*h.itemSize+j]=x
    }
   }
  }
  g.computeVertexNormals();batch(g,m);
 }
 const rod=(a,b0,r,m,s=8)=>k.rod(P(...a),P(...b0),r,m,s);
 const c=(u,y,v,t,b0,h,m,n=16)=>{
  const [x,z]=at(u,v);k.cyl(x,y,z,t,b0,h,m,n);
 };
 function ell(u,y,v,sx,sy,sz,m,rz=0){
  const p=P(u,y,v),g=new T.SphereGeometry(1,12,9).scale(sx,sy,sz).rotateZ(rz).rotateY(angle).translate(...p);batch(g,m);
 }
 function split(a,b0,y0,y1,p,axis,holes,m,depth=.33){
  const cuts=[y0,y1,...holes.flatMap(h=>[h.y,h.y+h.h]).filter(v=>v>y0&&v<y1)].sort((x,y)=>x-y);
  for(let i=0;i<cuts.length-1;i++){
   let lo=cuts[i],hi=cuts[i+1],old=a;
   for(const q of holes.filter(q=>q.y<(lo+hi)/2&&q.y+q.h>(lo+hi)/2).sort((l,r)=>l.u-r.u)){
    const left=Math.max(a,q.u-q.w/2),right=Math.min(b0,q.u+q.w/2);
    if(left>old)add(old,left);
    old=Math.max(old,right);
   }
   if(old<b0)add(old,b0);
   function add(l,r){
    if(axis==='u')b((l+r)/2,(lo+hi)/2,p,r-l,hi-lo,depth,m);
    else b(p,(lo+hi)/2,(l+r)/2,depth,hi-lo,r-l,m);
   }
  }
 }
 function sash(q,face){
  const {u,w,y,h,n=3,row=4}=q, a=face==='n'||face==='s',sgn=face==='n'||face==='w'?-1:1;
  const p=face==='n'?0:face==='s'?D:face==='e'?u1:u0;
  const foot=physicalApproach&&q.door==='south-subway'?southLevel:physicalApproach&&q.door==='subway'?northLevel:0;
  const x=(u,y,dep,w,h,t,m)=>a?b(u,y+foot,p+sgn*dep,w,h,t,m):b(p+sgn*dep,y+foot,u,t,h,w,m);
  if(q.door==='south-subway'){
   const steel=mat(0x303538,.72,.37),aged=mat(0x87644b,.77),grip=mat(0x818278,.40,.54);
   const warmLamp=new T.MeshStandardMaterial({color:0xcab486,emissive:0xebbe71,emissiveIntensity:.66,roughness:.55});
   const map=print(T,384,608,(p,w,h)=>{
    p.fillStyle='#c6bf9e';p.fillRect(0,0,w,h);
    p.fillStyle='#202423';p.font='bold 38px Arial';p.fillText('STATE',25,44);
    for(const [i,color] of ['#1d66a4','#b67a39'].entries()){
     p.fillStyle=color;p.fillRect(28,65+i*9,w-56,5);
    }
    for(let i=0;i<12;i++){
     const a=16+Math.floor(rand()*34),b=22+Math.floor(rand()*25),u=w-2*b;
     p.fillStyle=i%3?'#786f57':'#9b6957';p.fillRect(b,116+i*34,u-a,Math.max(1,i%4===0?3:1));
    }
    p.strokeStyle='#827c5b';p.strokeRect(14,14,w-28,h-28);
   });
   for(const side of [-1,1])x(u+side*(w*.5-.021),h*.491,-.43,.075,h*.982,.896,steel);
   x(u,h+.018,-.54,w+.055,.115,1.11,lintel);
   for(let i=0;i<29;i++)x(u-w*.5+(i+.5)*w/29,h+.097,.073,w/29-.005,.230,.161,i%7===2?mat(0x864835,.94):lintel);
   x(u,h+.235,.071,w+.164,.032,.206,lintel);
   if(!physicalApproach)x(u,.016,-.36,w+.085,.036,1.12,stoneEdge);
   if(!physicalApproach)x(u,.020,.717,w+.31,.042,1.03,stoneEdge);
   if(!physicalApproach)x(u,1.41,-1.38,w+.025,2.82,.138,blueBlack);
   for(const side of [-1,1]){
    const q0=u+side*.584;
    if(physicalApproach){
     // Two actual 0.86 m hinged timber leaves, with glazed cutouts,
     // narrow steel stiles and copper kickboards. They slant back into
     // the entrance, preserving a clear lane on the right in the reference.
     const hing=u+side*(side<0?w*.444:.274),v=D-.106;
     const yaw=side<0?1.25:-1.39,ux=Math.cos(yaw),uz=-Math.sin(yaw),len=.86;
     const L=(a,y,d,w0,h,t,m)=>b(hing+ux*a+Math.sin(yaw)*d,foot+y,v+uz*a+Math.cos(yaw)*d,w0,h,t,m,yaw);
     const mid=side<0?.43:-.43,sign=Math.sign(mid);
     for(const d of [-.036,.036]){
      L(mid,.205,d,len,.404,.030,aged);
      L(mid,1.971,d,len,.689,.033,steel);
      L(mid,1.199,d,.339,1.41,.052,steel);
      L(mid+sign*.389,1.195,d,.068,1.47,.077,steel);
      L(mid-sign*.395,1.195,d,.063,1.47,.077,steel);
     }
     L(mid+sign*.232,1.169,0,.278,1.20,.020,new TH.MeshPhysicalMaterial({color:0x564e43,roughness:.27,transparent:true,opacity:.52,depthWrite:false}));
     L(mid-sign*.192,1.035,.064,.064,.319,.100,grip);
     if(side>0){
      const label=print(T,128,128,(g,w,h)=>{g.clearRect(0,0,w,h);g.fillStyle='#dad6cb';g.beginPath();g.arc(w*.5,h*.5,w*.44,0,7);g.fill();g.fillStyle='#232524';g.font='900 90px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText('T',w*.5,h*.54);});
      label.side=T.FrontSide;
      const badge=new T.Mesh(new T.PlaneGeometry(.125,.125),label);
      const a=mid+sign*.23,lp=at(hing+ux*a+Math.sin(yaw)*.027,v+uz*a+Math.cos(yaw)*.027);
      badge.position.set(lp[0],foot+1.641,lp[1]);badge.rotation.y=angle+yaw;group.add(badge);
     }
     continue;
    }
    x(q0,1.165,-.076,.957,2.325,.111,steel);
    x(q0,1.402,.005,.303,1.53,.028,glass[2]);
    x(q0,.193,.008,.925,.349,.040,aged);
    for(const l of [-1,1])x(q0+l*.355,1.188,.016,.026,2.287,.043,aged);
    x(q0+side*.273,1.03,.074,.046,.334,.074,grip);
   }
   x(u+w*.39,2.363,-.49,.097,.083,.624,warmLamp);
   const placard=new T.Mesh(new T.PlaneGeometry(.70,1.16),map);
   const pp=at(u+w*.43,D-.486);placard.position.set(pp[0],foot+1.704,pp[1]);placard.rotation.y=angle-Math.PI/2;group.add(placard);
   if(!physicalApproach){const logo=print(T,128,128,(p,w,h)=>{
    p.clearRect(0,0,w,h);p.fillStyle='#e6e3d8';p.beginPath();p.arc(w/2,h/2,w*.448,0,2*Math.PI);p.fill();
    p.fillStyle='#141717';p.font='900 91px Arial';p.textAlign='center';p.textBaseline='middle';p.fillText('T',w/2,h*.55);
   });
   const seal=new T.Mesh(new T.PlaneGeometry(.134,.134),logo),atSeal=at(u+.602,D+.034);
   seal.position.set(atSeal[0],foot+1.694,atSeal[1]);seal.rotation.y=angle;group.add(seal);}
   const boll=at(u+w*.95,D+1.79);
   k.cyl(boll[0],.51,boll[1],.104,.151,1.03,plinth,12);
   k.cyl(boll[0],1.047,boll[1],.052,.103,.064,stoneEdge,12);
   return;
  }
  if(q.door){
   const main=q.door==='subway',m=main?chalk:ivory;
   if(main&&physicalApproach){
    const metal=mat(0x2a2925,.63,.24);
    for(const side of [-1,1])x(u+side*(w/2-.024),h*.5,-.15,.048,h,.292,metal);
    x(u,h-.033,-.12,w,.066,.29,metal);
    for(let i=0;i<18;i++)x(u-w*.5+(i+.5)*w/18,h+.086,.172,w/18-.006,.238,.125,i%5?lintel:mat(0x714237,.92));
    x(u+w*.44,h*.46,-.32,.096,h*.92,.711,blueBlack);
    x(u+w*.428,h*.095,-.30,.031,.259,.586,mat(0x895c42,.73,.18));
    x(u+w*.432,1.23,-.362,.067,.537,.054,mat(0x84827b,.48,.46));
    x(u+w*.426,1.77,-.346,.016,.625,.263,glass[2]);
    return;
   }
   // The station shell is genuinely open; the public connector renders the tunnel.
   for(const i of [-1,1]){
    x(u+i*(w/2+.086),y+h*.5,.185,.17,h+.12,.17,main?stoneEdge:m);
    x(u+i*(w/2+.21),y+h*.5,.188,.074,h+.22,.09,plinth);
   }
   x(u,y+h+.091,.2,w+.32,.18,.20,main?stoneEdge:m);
   x(u,y+h+.235,.218,w+.48,.081,.26,m);
   if(main){x(u,y+h+.32,.175,w+.22,.105,.14,blueBlack)}
   else {
    x(u,y+h*.47,-.06,w-.04,h-.06,.09,blueBlack);
    x(u,y+h*.81,.012,w-.18,h*.26,.017,glass[2]);
    for(let dx=-.35;dx<=.36;dx+=.35)x(u+dx,y+h*.81,.045,.048,h*.27,.04,m);
    for(const j of [-1,1]){x(u+j*.23,y+.99,.064,.093,.055,.11,gold);x(u+j*.215,y+.47,.023,.4,.61,.041,black)}
    x(u,.055,.27,w+.55,.11,.57,stoneEdge);
   }
   return
  }
  const frame=face==='e'?ivory:chalk,mid=y+h/2;
  x(u,mid,-.081,w-.03,h-.024,.038,black);
  for(let i=0;i<n;i++)for(let j=0;j<row;j++)
   x(u-w*.47+(i+.5)*w*.94/n,y+(j+.5)*h/row,-.053,w*.94/n-.011,h/row-.012,.012,glass[Math.floor(rand()*glass.length)]);
  for(const t of [-1,1]){
   x(u+t*(w*.5-.045),mid,.032,.091,h+.047,.12,frame);
   x(u,y+(t===1?h:0),.036,w+.035,.081,.12,frame);
  }
  for(let i=1;i<n;i++)x(u-w/2+i*w/n,mid,.025,.033,h-.07,.04,frame);
  for(let i=1;i<row;i++)x(u,y+i*h/row,.027,w-.065,i===row/2?.074:.034,.043,frame);
  x(u,y-.083,.092,w+.31,.126,.33,face==='e'&&y<3?stoneEdge:frame);
  x(u,y-.156,.057,w+.12,.048,.20,drip);
  // Slightly arched rowlock course. Individual wedges and understated mortar.
  for(let j=0;j<9;j++){
   const r=(j-4)/4;
   const column=physicalApproach?(j%3?lintel:mat(0x704237,.94)):j%3?lintel:drip;
   x(u+r*w*.515,y+h+.069+(1-r*r)*.049,.132,w*.128,.127,.088,column)
  }
 }
 const ofs=STATE_HOUSE_SOUTH_DOOR;
 const northW=physicalApproach?1.53:2.3;
 const north=[{u:0,w:northW,y:0,h:physicalApproach?2.29:2.57,door:'subway'}],southH=[{u:-26.6,w:1.73,y:.04,h:2.35,door:'museum'},
  {u:ofs.u,w:ofs.width,y:physicalApproach?southLevel:0,h:ofs.height,door:'south-subway'}];
 for(const a of [-28.9,-24.12,-19.45,-14.7,-10.02,-5.33,-.55]){
  if(a< -2)north.push({u:a,w:1.38,h:2.02,y:1.48,row:4});
  if(a!==-28.9){
   const low=a===-5.33;
   if(a===-.55)southH.push({u:.25,w:1.30,h:2.01,y:3.53,row:4});
   else southH.push({u:low?-2.79:a,w:low?1.36:1.37,h:low?.72:2.02,y:low?.51:1.48,row:4});
  }
  north.push({u:a,w:1.43,h:2.38,y:5.52,row:6});southH.push({u:a,w:1.43,h:2.38,y:5.52,row:6});
 }
 if(physicalApproach)north.push({u:-1.76,w:1.11,h:.66,y:.61,n:3,row:2});
 const ends=(phase)=>[1.86,5.94,10.09].flatMap((v,i)=>[
  i===1?{u:v,w:1.31,h:2.71,y:.07,door:'museum'}:{u:v,w:1.40,h:2.32,y:1.17,row:4},
  {u:v,w:i===1?(phase?1.37:1.49):1.41,h:i===1?2.94:2.36,y:i===1?4.28:5.05,row:6}
 ]);
 const faces=[['n',u0,u1,0,'u',north],['s',u0,u1,D,'u',southH],['e',0,D,u1,'v',ends(0)],['w',0,D,u0,'v',ends(1)]];
 for(const [f,a,b0,p,axis,holes] of faces){
  if(physicalApproach&&(f==='n'||f==='s'))split(a,b0,-.78,1.0,p,axis,holes,brick);
  else split(a,b0,-.05,1.0,p,axis,holes,stone);
  split(a,b0,1,Y,p,axis,holes,brick);
  for(const h of holes)sash(h,f);
  const x=(u,y,dep,w,h,t,m)=>axis==='u'?b(u,y,p+dep,w,h,t,m):b(p+dep,y,u,t,h,w,m);
  for(const [ht,cc,th,d] of [[1.017,stoneEdge,.128,.33],[4.51,lintel,.112,.36],[8.91,lintel,.19,.4],[9.08,ivory,.11,.51],[9.22,chalk,.13,.65]]){
   const direction=f==='n'||f==='w'?-1:1;
   if(physicalApproach&&(f==='n'||f==='s')&&ht<1.04)continue;
   if(f==='n'&&ht<2.57){const rim=northW*.5+.12;x((u0-rim)/2,ht,direction*.13,-rim-u0,th,d,cc);x((u1+rim)/2,ht,direction*.13,u1-rim,th,d,cc)}
   else if(f==='s'&&ht<2.39){
    for(const [left,right] of [[u0,-27.55],[-25.65,ofs.u-ofs.width*.5-.05],[ofs.u+ofs.width*.5+.05,u1]])
     x((left+right)*.5,ht,direction*.13,right-left,th,d,cc);
   }
   else if(axis==='v'&&ht<2.78){x(2.55,ht,direction*.13,5.30,th,d,cc);x(9.45,ht,direction*.13,5.3,th,d,cc)}
   else x((a+b0)/2,ht,direction*.13,b0-a+.22,th,d,cc);
  }
 }
 // Roof and near-white curving Dutch parapets. The roof itself is not a block.
 prism([[-.22,9.22],[D/2,13.83],[D+.2,9.22],[D-.13,9.145],[D/2,13.57],[0,9.145]],u0+.1,u1-.1,slate);
 for(const f of [u0-.17,u1-.13]){
  const rail=[[0,9.16],[.52,9.73],[1.04,9.80],[1.78,10.89],[2.38,11.09],[2.87,12.26],[3.73,12.59],[4.16,13.67],[4.82,14.1],[5.97,14.36],[7.12,14.09],[7.78,13.65],[8.21,12.58],[9.07,12.25],[9.56,11.08],[10.16,10.88],[10.9,9.8],[11.42,9.73],[D,9.16]];
  prism([...rail,[D,9.01],[0,9.01]],f,f+.35,brick);
  for(let i=1;i<rail.length;i++){
   const [z,y]=rail[i-1],[z1,y1]=rail[i];rod([f+.16,y,z],[f+.16,y1,z1],.114,chalk,10);
  }
  if(f>0){
   const cY=10.62,nZ=D/2;
   b(f+.40,cY,nZ,.17,2.15,1.52,ivory);
   b(f+.50,cY,nZ,.12,1.958,1.33,blueBlack);
   b(f+.585,cY,nZ,.053,1.90,1.232,glass[0]);
   for(const i of [-1,1])b(f+.62,cY,nZ+i*.204,.053,1.98,.037,chalk);
   for(let j=-2;j<=2;j++)b(f+.62,cY+j*.322,nZ,.05,j===0?.061:.033,1.268,chalk);
   b(f+.57,cY-1.092,nZ,.24,.14,1.69,ivory);
   b(f+.55,cY+1.093,nZ,.20,.112,1.72,chalk);
  }
  // The round windows are recessed into the painted lintels.
  for(const z of [3.64,8.28]){
   ell(f+.37,10.3,z,.07,.47,.43,ivory);ell(f+.46,10.3,z,.064,.32,.30,blueBlack);
   ell(f-.07,10.3,z,.06,.46,.42,ivory);ell(f-.145,10.3,z,.058,.31,.293,blueBlack);
  }
 }
 function chimney(x,v,y){
  b(x,y+.895,v,1.03,1.79,1.12,brick);
  b(x,y+1.71,v,1.13,.118,1.24,lintel);b(x,y+1.84,v,1.23,.14,1.33,stoneEdge);
  for(const i of [-1,1])c(x+i*.233,y+1.94,v,.177,.216,.245,blueBlack,10);
 }
 chimney(-27.5,2.87,11.65);chimney(-4.35,9.03,11.52);
 // Three-stage painted cupola, with a glazed lower lantern, baluster rail,
 // louvered drum under the dark bell roof, and its long weather-vane.
 const tx=-15.06,tz=D/2,base=13.22;
 b(tx,base+.94,tz,4.13,1.88,4.13,ivory);
 for(const y of [base+.09,base+.28,base+1.48,base+1.72,base+1.94])b(tx,y,tz,4.35+(y-base)*.1,.139,4.35+(y-base)*.1,y<base+1.4?ivory:chalk);
 for(const i of [-1,1]){
  for(const j of [-1,1]){b(tx+j*1.9,base+.96,tz+i*1.99,.14,1.69,.105,chalk);b(tx+j*1.99,base+.96,tz+i*1.87,.095,1.69,.13,chalk)}
  b(tx,base+.86,tz+i*2.07,1.20,.85,.08,blueBlack);b(tx+i*2.07,base+.86,tz,.08,.85,1.20,blueBlack);
  b(tx,base+.86,tz+i*2.13,.062,.97,.058,ivory);b(tx+i*2.13,base+.86,tz,.058,.97,.062,ivory);
 }
 const stage=(r,y0,y1,lantern)=>{
  for(let i=0;i<8;i++){
   const a0=(i+.5)*Math.PI/4,ex=Math.cos(a0),ez=Math.sin(a0),reach=r*Math.cos(Math.PI/8);
   b(tx+ex*reach,(y0+y1)/2,tz+ez*reach,2*r*Math.sin(Math.PI/8)+.013,y1-y0,.16,ivory,Math.PI/2-a0);
   const pane=r*.475;
   b(tx+ex*(reach+.084),(y0+y1)/2+.06,tz+ez*(reach+.084),pane,(y1-y0)*.73,.055,blueBlack,Math.PI/2-a0);
   if(lantern){
    b(tx+ex*(reach+.111),(y0+y1)/2+.06,tz+ez*(reach+.111),pane*.84,(y1-y0)*.60,.045,glass[2],Math.PI/2-a0);
    for(let j=-1;j<=1;j++)b(tx+ex*(reach+.145),(y0+y1)/2+.06+j*.21,tz+ez*(reach+.145),pane*.90,.036,.03,chalk,Math.PI/2-a0);
   }else for(let j=0;j<9;j++)b(tx+ex*(reach+.135),y0+(y1-y0)*(.19+j*.079),tz+ez*(reach+.135),pane*.95,.038,.03,stoneEdge,Math.PI/2-a0);
   const e0=i*Math.PI/4;
   c(tx+Math.cos(e0)*r,(y1+y0)/2,tz+Math.sin(e0)*r,.046,.068,y1-y0+.17,chalk,9);
  }
  for(const y of [y0-.035,y0+.061,y1-.012,y1+.091])c(tx,y,tz,r+(y<y0+.06?.07:.15),r+.08,.10,chalk,8);
 };
 stage(1.77,15.3,17.38,true);stage(1.23,17.52,19.27,false);
 for(const [a0,b0,r0,r1] of [[19.3,19.51,1.39,1.24],[19.51,19.87,1.24,.91],[19.87,20.31,.91,.64],[20.31,20.61,.64,.21],[20.61,20.79,.21,.13]])
  c(tx,(a0+b0)/2,tz,r1,r0,b0-a0,blueBlack,16);
 c(tx,21.0,tz,.067,.084,.49,gold,12);ell(tx,21.28,tz,.158,.158,.158,paleGold);
 rod([tx,21.31,tz],[tx,22.37,tz],.025,bronze,8);
 rod([tx-.97,22.04,tz],[tx+.88,22.04,tz],.036,paleGold,10);
 for(const v of [-.60,.60])rod([tx,21.68,tz],[tx,21.68,tz+v],.023,bronze);
 ell(tx+.75,22.06,tz,.13,.086,.047,gold);ell(tx-.63,22.06,tz,.30,.106,.028,gold);
 // East reading balcony. Carved brackets lead back down to the masonry;
 // rail stands off the pale edge so individual balusters silhouette.
 b(u1+.75,4.2,5.97,1.67,.19,4.3,ivory);
 b(u1+.79,4.34,5.97,1.72,.1,4.49,chalk);
 b(u1+1.56,5.03,5.97,.145,.089,4.51,ivory);
 for(const side of [-1,1])b(u1+.74,5.03,5.97+side*2.18,1.63,.089,.142,ivory);
 for(let i=0;i<=23;i++){
  const z=3.82+i*.187; c(u1+1.54,4.706,z,.041,.055,.61,chalk,8);ell(u1+1.54,4.65,z,.067,.144,.067,ivory);
 }
 for(let i=0;i<7;i++)for(const j of [-1,1]){
  const u=u1+.27+i*.202,z=5.97+j*2.18;c(u,4.706,z,.043,.056,.61,ivory,8);
 }
 for(const z of [4.27,5.97,7.67]){
  const q=[[u1+.07,3.28],[u1+.24,3.31],[u1+.33,3.58],[u1+.64,3.78],[u1+1.04,3.87],
   [u1+1.34,4.02],[u1+1.51,4.14],[u1+1.58,4.22],[u1+.06,4.22]];
  prism(q,z-.109,z+.109,ivory,{axis:'v'});
  for(let i=1;i<q.length-1;i++)rod([q[i-1][0],q[i-1][1],z],[q[i][0],q[i][1],z],.032,chalk,8);
  for(const side of [-1,1])for(let i=0;i<17;i++){
   const w=i*.26,r=.133*(1-i/22),aa=(i+1)*.26,rr=.133*(1-(i+1)/22);
   rod([u1+.35+Math.cos(w)*r,3.61+Math.sin(w)*r,z+side*.116],[u1+.35+Math.cos(aa)*rr,3.61+Math.sin(aa)*rr,z+side*.116],.009,stoneEdge,6)
  }
 }
 const start=u1+.38;
 const clock=print(T,512,512,(g,w)=>{
  const c=w/2;g.translate(c,c);g.lineWidth=11;g.fillStyle='#252521';
  g.beginPath();g.arc(0,0,250,0,Math.PI*2);g.fill();
  g.strokeStyle='#c99a41';g.beginPath();g.arc(0,0,236,0,Math.PI*2);g.stroke();
  g.strokeStyle='#9a7234';g.lineWidth=2.5;
  for(let i=0;i<60;i++){
   g.save();g.rotate(i*Math.PI/30);g.beginPath();g.moveTo(0,224);g.lineTo(0,i%5===0?207:217);g.stroke();g.restore();
  }
  g.fillStyle='#d8ac55';g.font='600 44px Georgia';g.textAlign='center';g.textBaseline='middle';
  const ids=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
  for(let i=0;i<ids.length;i++){const a=i*Math.PI/6;g.fillText(ids[i],Math.sin(a)*185,-Math.cos(a)*185)}
  function hand(a,length,w){g.save();g.rotate(a);g.beginPath();g.moveTo(-w,28);g.lineTo(-w*.75,-length*.78);g.lineTo(0,-length);g.lineTo(w*.75,-length*.78);g.lineTo(w,28);g.fill();g.restore()}
  hand(-.92,108,8);hand(1.58,166,6);
  g.beginPath();g.arc(0,0,13,0,Math.PI*2);g.fill();
 });
 const disc=new T.Mesh(new T.PlaneGeometry(2.06,2.06),clock);
 disc.position.set(...P(start+.167,12.46,tz));disc.rotation.y=Math.PI/2+angle;group.add(disc);
 ell(start+.088,12.46,tz,.080,1.111,1.11,ivory);ell(start+.133,12.46,tz,.028,1.066,1.071,gold);
 for(const side of [-1,1]){
  const z0=tz+side*1.93;
  for(let i=0;i<22;i++){
   const a=i/21*Math.PI*1.78,d=.16+(i/21)*.50,dy=Math.sin(a)*d*.80*(1-i/23),dz=Math.cos(a)*d;
   const aa=(i+1)/21*Math.PI*1.78,dd=.16+((i+1)/21)*.50;
   rod([start+.12,12.62+dy,z0+side*dz],[start+.12,12.62+Math.sin(aa)*dd*.8*(1-(i+1)/23),z0+side*Math.cos(aa)*dd],.042,ivory);
  }
 }
 // Individually sculpted simplified heraldry: mane and curled tail on
 // the gold lion, raised silver legs and horn on the white unicorn.
 function heraldry(v,lion){
  const y=10.28,u=u1+.26, coat=lion?paleGold:chalk,side=lion?-1:1;
  b(u,y-.20,v,.51,.19,1.56,ivory);
  ell(u,y+.63,v-side*.08,.171,.453,.282,coat);
  ell(u,y+.89,v+side*.15,.17,.353,.28,coat,.12*side);
  ell(u+.03,y+1.04,v+side*.31,.126,lion?.35:.42,lion?.21:.16,coat,.21*side);
  ell(u+.044,y+1.37,v+side*.44,.144,.19,.208,coat);
  ell(u+.041,y+1.32,v+side*.63,.101,.096,.164,lion?gold:ivory);
  ell(u+.158,y+1.41,v+side*.53,.017,.019,.019,blueBlack);
  for(const p of [-1,1]){
   const xx=u+p*.12;
   rod([xx,y+.72,v-side*.31],[xx,y+.46,v-side*.51],.081,coat);
   rod([xx,y+.46,v-side*.51],[xx,y+.04,v-side*.33],.063,coat);
   rod([xx,y+.90,v+side*.31],[xx,y+.87+p*.14,v+side*.67],.070,coat);
   rod([xx,y+.87+p*.14,v+side*.67],[xx,y+.74+p*.14,v+side*.93],.050,coat);
   ell(xx,y+.74+p*.14,v+side*.94,.057,.061,.068,lion?paleGold:gold);
  }
  const points=[[v-side*.46,y+.78],[v-side*.79,y+.97],[v-side*.97,y+1.27],[v-side*.83,y+1.55],[v-side*.72,y+1.43]];
  for(let i=1;i<points.length;i++)rod([u,points[i-1][1],points[i-1][0]],[u,points[i][1],points[i][0]],.076,coat);
  if(lion){
   for(let i=0;i<17;i++){const a=i*.369;ell(u+.085,y+1.20+Math.sin(a)*.235,v+side*.383+Math.cos(a)*.185,.083,.108,.095,i%3?coat:gold)}
   c(u+.04,y+1.59,v+side*.44,.139,.102,.103,gold,8);
   for(let i=0;i<5;i++)c(u+.043+.102*Math.sin(i*Math.PI*2/5),y+1.681,v+side*.44+.102*Math.cos(i*Math.PI*2/5),.007,.046,.145,gold,6);
  }else{
   rod([u+.04,y+1.49,v+side*.54],[u+.04,y+1.78,v+side*.88],.027,gold);
   rod([u+.037,y+1.34,v+side*.31],[u+.037,y+1.56,v+side*.29],.042,ivory);
   for(let j=0;j<15;j++){
    const a=(j/15)*Math.PI*2,r=.137;
    ell(u+.077+Math.cos(a)*r,y+1.11+Math.sin(a)*r,v+side*.31,.026,.03,.03,gold);
   }
   rod([u+.037,y+1.38,v+side*.47],[u+.037,y+1.623,v+side*.46],.046,ivory);
  }
 }
 heraldry(9.88,true);heraldry(2.06,false);
 for(const [m,gs] of sets){
  const merged=mergeGeometries(gs);
  for(const v of gs)v.dispose();
  if(merged){const o=new T.Mesh(merged,m);o.name='Old State House · masonry and ornament';o.castShadow=true;o.receiveShadow=true;group.add(o)}
 }
 return {brick,stone,slate};
}
