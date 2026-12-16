import * as T from 'three';
import {landmarkKit} from './landmark-kit.js';
import {kenmorePalette,kenmoreGraphic} from './kenmore-platform-art.js';
import {kenmoreFloor,kenmorePoint} from './kenmore-floors.js';
import {surface,textureSign} from './station-materials.js';
import {beaconPoint} from './kenmore-beacon-plan.js';
import {KENMORE_DECK,KENMORE_PAID_DECK} from './kenmore-fit.js';

const pos=(c,d,v,y)=>{const [x,z]=kenmorePoint(c,d/c.length,v);return [x,y,z];};
const height=(c,d)=>kenmoreFloor(c,...kenmorePoint(c,d/c.length));
const isFlight=c=>c.kind==='stairs'||c.kind==='escalator';
const BOX=new T.BoxGeometry();
const longTex=(u,v)=>[u/.92,v/.92];
function addSheet(root,mat,quads){
 if(!quads.length)return;
 const p=[],u=[],idx=[];
 for(const {[0]:q,[1]:uv} of quads){const i=p.length/3;p.push(...q.flat());u.push(...uv.flat());idx.push(i,i+1,i+2,i,i+2,i+3);}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(u,2));
 geo.setIndex(idx);geo.computeVertexNormals();const m=new T.Mesh(geo,mat);m.receiveShadow=true;m.castShadow=true;root.add(m);return m;
}
const roomCap=c=>(c.id==='unpaid-lobby'||c.id==='paid-lobby')?2.49:2.43;
const spanAt=(c,d)=>c.width*.5;
function ledSide(name,color){return new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:1.79,roughness:.27,name});}
function fixture(k,m,c,d,y,wide,length){
 const [x,Y,z]=pos(c,d,0,y),yaw=-Math.atan2(c.v,c.u);
 k.box(x,Y+.037,z,length+.10,.071,wide+.104,m.lampshade,yaw);
 k.box(x,Y-.018,z,length,.029,wide,d%2.1<.21?m.warm:m.cool,yaw);
}
function overlap(c,f,position,y,plane=false){
 const [x,z]=position;if(c===f||!f.support(x,z,-.022))return false;
 const low=kenmoreFloor(f,x,z);
 return y>low+(plane?.021:-.098)&&y<low+roomCap(f)-.024;
}

// Build interior walls as the outside of connected walk volumes, not as
// front-facing room shells beside a hidden stair portal.
export function makeKenmoreHalls(plan,{quality='medium',local=false}={}){
 const k=landmarkKit('Kenmore paid lobby and open stairwells',quality),{group:root,box,rod,cyl}=k;
 if(!local)root.position.set(plan.origin.x,0,plan.origin.z);
 const m=kenmorePalette(),rooms=[...plan.cells.values()],sets=new Map(),signMaterials=new Set(),liftRigs=[],belts=[];
 const red=ledSide('Gate red',0xd43525),green=ledSide('Gate green',0x53e171);
 const add=(material,d)=>{if(!sets.has(material))sets.set(material,[]);sets.get(material).push(d);};
 const flat=(a,b,c,d,material,rate=.74)=>add(material,[[a,b,c,d],[a,b,c,d].map(v=>[v[0]*rate,v[2]*rate])]);
 const detail=(x,y,z,w,h,m,ry=0)=>{
  const g=new T.PlaneGeometry(w,h),p=new T.Mesh(g,m);p.position.set(x,y,z);p.rotation.y=ry;
  if(m.side===T.DoubleSide){m.side=T.FrontSide;const rear=new T.Mesh(g,m);rear.position.copy(p.position);rear.position.x-=Math.sin(ry)*.011;rear.position.z-=Math.cos(ry)*.011;rear.rotation.y=ry+Math.PI;root.add(rear);}
  p.castShadow=false;p.receiveShadow=true;root.add(p);signMaterials.add(m);return p;
 };
 const pad=()=>false;
 for(const c of rooms){
  const slope=roomCap(c),width=c.width*.5,wide=c.width>6,pitch=c.kind==='escalator';
  const angle=-Math.atan2(c.v,c.u),flight=isFlight(c);
  const containsOthers=(p,y,planes=false)=>rooms.some(other=>overlap(c,other,p,y,planes));
  const checkWall=(p,y)=>containsOthers(p,y)||c.side&&y<KENMORE_DECK+3.68;
  const isMain=c.id==='paid-lobby'||c.id==='unpaid-lobby';
  // Flat rooms and ramps use proper material UVs in metres. Do not lay the
  // lower hall floor through the top tread or through an elevator cab.
  if(!flight){
   const along=Math.max(1,Math.ceil(c.length/(wide?.49:.29))),across=Math.max(1,Math.ceil(c.width/(wide?.45:.27)));
   for(let i=0;i<along;i++)for(let j=0;j<across;j++){
    const d0=c.length*i/along,d1=c.length*(i+1)/along,v0=-width+c.width*j/across,v1=-width+c.width*(j+1)/across;
    const q=(d,v)=>pos(c,d,v,height(c,d)+(!wide&&c.id.includes('busway')?.0035:0));
    const d=(d0+d1)*.5,v=(v0+v1)*.5,[x,y,z]=q(d,v);
    const under=rooms.some(o=>o!==c&&(isFlight(o)||o.kind==='ramp')&&o.support(x,z,.07)&&kenmoreFloor(o,x,z)<y-.088&&kenmoreFloor(o,x,z)>y-2.29);
    const shaft=plan.lifts.some(l=>Math.abs(x-l.at[0])<l.width*.52&&Math.abs(z-l.at[1])<l.width*.52);
    if(!under&&!shaft)flat(q(d0,v0),q(d1,v0),q(d1,v1),q(d0,v1),m.floor,1.23);
   }
  }else{
   const n=c.risers??Math.max(1,Math.round((c.h1-c.h0)/.207)),step=c.length/n;
   for(let i=0;i<n;i++){
    const d=(i+.5)*step,top=height(c,d),[x,,z]=pos(c,d,0,top);
    if(pitch){
     const v0=-width+.10,v1=width-.10;
     flat(pos(c,i*step,v0,height(c,i*step)-.106),pos(c,(i+1)*step,v0,height(c,(i+1)*step)-.106),
      pos(c,(i+1)*step,v1,height(c,(i+1)*step)-.106),pos(c,i*step,v1,height(c,i*step)-.106),m.black,2.2);
    }else{
     box(x,top-.084,z,step+.018,.166,c.width+.016,m.grit,angle);
     const [a,b,e]=pos(c,i*step+.027,0,top+.004);
     box(a,b,e,.053,.018,c.width-.048,m.black,angle);
     for(const side of [-1,1]){
      const [a,b,z]=pos(c,i*step+.027,side*(width-.112),top+.008);
      if(i===0||i===n-1)box(a,b,z,.058,.014,.19,m.safety,angle);
     }
    }
   }
   if(pitch){
    const count=n+2,stepGeom=new T.BoxGeometry(),beltsM=m.stainless,inst=new T.InstancedMesh(stepGeom,beltsM,count);
    inst.instanceMatrix.setUsage(T.DynamicDrawUsage);inst.frustumCulled=false;inst.receiveShadow=true;root.add(inst);
    const bars=new T.InstancedMesh(new T.BoxGeometry(),m.black,count*4);bars.frustumCulled=false;bars.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(bars);
    belts.push({c,count,step,angle,inst,bars});
   }
  }
  if(flight||c.kind==='ramp')for(const s of [-1,1]){
   const lateral=s*(width+(flight?.032:-.017));
   const wallFace=d=>pos(c,d,lateral,height(c,d));
   const railY=d=>height(c,d)+(pitch?.94:.884);
   const n=Math.ceil(c.length/.27);
   for(let i=0;i<n;i++){
    const a=c.length*i/n,b=c.length*(i+1)/n,d=(a+b)*.5,H=wallFace(d);
    const hand=Math.min(.95,1.1*Math.min(d,c.length-d)+.55);
    if(!containsOthers([H[0],H[2]],railY(d))||pitch){
     rod(pos(c,a,lateral,railY(a)),pos(c,b,lateral,railY(b)),pitch?.047:.026,pitch?m.black:m.stainless,8);
     if(pitch){
      const P=(p,t)=>pos(c,p,lateral,height(c,p)+t);
      add(m.stainless,[[P(a,-.049),P(b,-.049),P(b,hand-.073),P(a,hand-.073)],[longTex(a,0),longTex(b,0),longTex(b,.87),longTex(a,.87)]]);
      rod(P(a,hand-.07),P(b,hand-.07),.033,m.stainless,7);
     }
    }
   }
   if(!pitch)for(let d=.43;d<c.length-.28;d+=.97){
    const a=pos(c,d,lateral,height(c,d)-.03),b=pos(c,d,lateral,height(c,d)+.871);
    if(!containsOthers([a[0],a[2]],b[1]))rod(a,b,.025,m.stainless,8);
   }
   if(pitch){
    const a=pos(c,.34,lateral,railY(.34)+.018),b=pos(c,c.length-.29,lateral,railY(c.length-.29)+.018);
    box(...a,.277,.29,.086,m.stainless,angle);box(...b,.258,.25,.087,m.stainless,angle);
    cyl(a[0]-.034,a[1]+.012,a[2],.034,.034,.035,green,12);
   }
  }
  const segments=Math.ceil(c.length/(isMain?.37:.27));
  for(const side of [-1,1])for(let i=0;i<segments;i++){
   const a=c.length*i/segments,b=c.length*(i+1)/segments,d=(a+b)*.5,l=side*(spanAt(c,d)+.028);
   const wall=(t,p)=>pos(c,t,l,height(c,t)+p);
   const h=height(c,d),middle=wall(d,0);
   if(c.side&&!pitch&&h<KENMORE_DECK+1.04)continue;
   if(c.side&&pitch&&h<KENMORE_DECK+1.17)continue;
   const exposed=c.openTop&&h+slope>plan.outdoorY(middle[0],middle[2])-.13;
   const top=exposed?Math.min(slope,plan.outdoorY(middle[0],middle[2])-h+(pad(c,d)?.83:.135)):slope;
   const steps=Math.ceil(top/.23);
   for(let q=0;q<steps;q++){
    const y0=q*top/steps,y1=(q+1)*top/steps,y=h+(y0+y1)*.5;
    if(c.side&&y<-.05&&y>KENMORE_PAID_DECK+.042)continue;
    if(checkWall([middle[0],middle[2]],y))continue;
    const material=c.id.startsWith('beacon')&&y-h<1.46?m.brick:y-h<.19?m.grit:c.id.startsWith('commonwealth')?m.concrete:m.wall;
    add(material,[[wall(a,y0),wall(b,y0),wall(b,y1),wall(a,y1)],[longTex(a,y0),longTex(b,y0),longTex(b,y1),longTex(a,y1)]]);
   }
  }
  // Only physical outer walls terminate a hall; connected ends remain
  // visible through from the next ramp or platform. Backs of door heads
  // are supplied by separate facade art rather than opaque entry boxes.
  if(c.id==='beacon-stairs'){
   const Y=plan.exterior.beacon.y,a=-.12,b=c.length*.102;
   const [x,,z]=pos(c,(a+b)*.5,0,Y-.105);
   box(x,Y-.097,z,b-a+.014,.194,c.width+.21,m.grit,angle);
  }
  for(const n of [0,c.length]){
   if(c.side||c.door&&n>.1)continue;
   const seg=Math.ceil(c.width/.25);
   for(let j=0;j<seg;j++){
    const l0=-width+c.width*j/seg,l1=-width+c.width*(j+1)/seg,mid=(l0+l1)*.5;
    const u=n===0?n-.022:n+.022,base=height(c,n),[x,,z]=pos(c,u,mid,base);
    const grid=Math.ceil(slope/.27);
    for(let i=0;i<grid;i++){
     const a=i*slope/grid,b=(i+1)*slope/grid,y=base+(a+b)*.5;
     const gate=c.id.endsWith('lobby')&&Math.abs(x-plan.gateAt.x)<.15&&plan.gateAt.opens.some(([a,b])=>z>a-.02&&z<b+.02);
     if(gate||containsOthers([x,z],y)||c.shaft&&n===c.length)continue;
     add(m.wall,[[pos(c,n,l0,base+a),pos(c,n,l1,base+a),pos(c,n,l1,base+b),pos(c,n,l0,base+b)],[[l0,a],[l1,a],[l1,b],[l0,b]]]);
    }
   }
  }
  if(isMain){
   const y=c.h0+slope,wa=c.width*.5;
   box(...pos(c,c.length*.5,0,y+.071),c.length+.08,.14,c.width+.08,m.concrete,angle);
   for(let d=1.24;d<c.length;d+=3.44){
     const [x,,z]=pos(c,d,0,y),l=c.width*.255;
     box(x,y-.125,z,.294,.248,c.width+.065,m.concrete,angle);
     for(const off of [-l,l,0]){const [u,b,w]=pos(c,d+.56,off,y-.151);box(u,b,w,1.91,.086,.287,m.lampshade,angle);box(u,b-.051,w,1.76,.029,.184,m.cool,angle);}
   }
   for(const [x,z] of (c.zone==='paid'?[[4.46,-2.75],[17.2,-6.76],[6.23,-11.87]]:[[-9.73,6.55],[-11.06,1.19]])){
    box(x,c.h0+1.21,z,.447,2.42,.447,m.paint);box(x,c.h0+.124,z,.473,.248,.482,m.grit);
   }
  }else if(c.roof||flight||c.kind==='ramp'){
   const widthCount=Math.ceil(c.width/.31);
   for(let i=0;i<segments;i++)for(let j=0;j<widthCount;j++){
    const a=c.length*i/segments,b=c.length*(i+1)/segments,v0=-width+c.width*j/widthCount,v1=-width+c.width*(j+1)/widthCount;
    const r=(d,v)=>pos(c,d,v,height(c,d)+slope);
    const [x,y,z]=r((a+b)*.5,(v0+v1)*.5);
    if(c.openTop&&c.door!=='commonwealth'&&y>plan.outdoorY(x,z)-.105||c.side&&y<KENMORE_DECK+4.18||containsOthers([x,z],y,true))continue;
    if(plan.lifts.some(l=>Math.abs(x-l.at[0])<l.width*.53&&Math.abs(z-l.at[1])<l.width*.53))continue;
    flat(r(a,v0),r(b,v0),r(b,v1),r(a,v1),m.concrete,.82);
   }
  }
  if(c.roof||flight)for(let d=wide?1.3:1.06;d<c.length-.37;d+=wide?2.31:2.23){
   const [x,,z]=pos(c,d,0,0),y=height(c,d)+slope-.12;
   if(c.side&&y<KENMORE_DECK+4.14||c.openTop&&c.door!=='commonwealth'&&y>plan.outdoorY(x,z)-.18||containsOthers([x,z],y))continue;
   fixture(k,m,c,d,y,.194,Math.min(1.55,c.length*.43));
   for(const off of [-.38,-.46,.39]){
    const end=Math.min(c.length-.11,d+1.48),a=Math.max(.01,d-.99);
    rod(pos(c,a,off,height(c,a)+slope-.119),pos(c,end,off,height(c,end)+slope-.119),.016,m.steel,7);
   }
  }
 }
 const [xg,yg]=[plan.gateAt.x,KENMORE_PAID_DECK];
 const border=[-14.24,5.52],caps=plan.gateAt.opens.flat();
 for(let j=0;j<caps.length+1;j+=2){
  const u=j===0?border[0]:caps[j-1],v=j===caps.length?border[1]:caps[j];
  if(v-u>1.7){
   box(xg,yg+1.30,(u+v)*.5,.104,2.60,v-u,m.wall);
   box(xg,yg+.16,(u+v)*.5,.127,.32,v-u,m.grit);
  }else{
   box(xg,yg+.53,(u+v)*.5,1.31,1.06,v-u,m.stainless);
   box(xg+.54,yg+1.092,(u+v)*.5,.34,.035,Math.min(.238,v-u-.04),m.black);
   box(xg-.31,yg+1.093,(u+v)*.5,.121,.031,Math.min(.181,v-u-.03),green);
   box(xg+.677,yg+.79,(u+v)*.5,.015,.127,Math.min(.14,v-u-.06),red);
   box(xg-.675,yg+.79,(u+v)*.5,.015,.127,Math.min(.14,v-u-.06),green);
  }
 }
 for(const [a,b] of plan.gateAt.opens){
  box(xg,yg+.015,(a+b)*.5,.67,.013,b-a,m.black);
  box(xg-.27,yg+.021,(a+b)*.5,.072,.013,b-a-.06,m.safety);
 }
 const paidLabel=kenmoreGraphic('GREEN LINE • ALL TRAINS','PARK STREET & NORTH   |   WESTBOUND',true,true);
 const unpaidLabel=kenmoreGraphic('↑   EXIT   /   BUSES','BEACON STREET   ·   COMMONWEALTH AVENUE',false,true);
 detail(xg+.98,yg+2.13,-2.95,4.41,.464,unpaidLabel,Math.PI*.5);
 detail(xg-.99,yg+2.12,-3.60,4.31,.474,paidLabel,-Math.PI*.5);
 const up=kenmoreGraphic('↑   ▣   8, 19, 57, 60, 65','BUSWAY',false,true);
 detail(-13.92,yg+2.12,-2.38,2.98,.487,up,-Math.PI*.5);
 const direct=[['Beacon Street',-12.56,-8.61,0],['Commonwealth Avenue',-12.64,8.14,Math.PI],['Park Street & North',7.19,.48,Math.PI*.5],['B C D  ·  West',7.19,-13.0,Math.PI*.5]];
 for(const [txt,x,z,yaw] of direct)detail(x,yg+2.19,z,3.01,.37,kenmoreGraphic(txt,'',txt.startsWith('B')),yaw);
 // Fare lobby material landmarks: brushed glass guards, narrow raised slab,
 // low-painted lintels, visible bins / control kiosks and overhead feeds.
 for(const [a,b] of [[[-14.10,yg+.94,-2.60],[-10.12,yg+1.46,-2.60]],
  [[-15.23,yg+.96,-4.72],[-8.85,yg+1.48,-4.72]]]){
  rod(a,b,.036,m.stainless,9);rod([a[0],a[1]-.61,a[2]],[b[0],b[1]-.61,b[2]],.019,m.stainless,7);
  const n=Math.ceil(Math.abs(b[0]-a[0])/1.41);
  for(let i=0;i<=n;i++){
   const t=i/n,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t,z=a[2];
   box(x,y-.45,z,.073,.96,.061,m.stainless);
   if(i<n)box(x+(b[0]-a[0])/(n*2),y-.40,z,Math.abs(b[0]-a[0])/n-.075,.58,.027,m.glass);
  }
 }
 for(const [i,[x,z]] of [[-13.83,2.81],[-14.45,5.13],[-10.84,5.65],[-10.86,-8.98],[3.31,-13.45]].entries()){
  if(i===0){
   box(x,yg+.95,z,.632,1.90,.552,m.berry);box(x+.32,yg+1.16,z,.014,1.50,.53,m.black);
   for(let j=0;j<12;j++)box(x+.33,yg+.58+j*.104,z+.152*(j%2-.5),.012,.018,.26,j%6===0?m.safety:m.stainless);
  }else if(i===1||i===2){
   box(x,yg+.78,z,.63,1.56,.659,m.stainless);box(x,yg+1.02,z-.335,.412,.591,.029,m.black);
   box(x,yg+1.12,z-.352,.342,.228,.018,m.paint);box(x-.065,yg+.812,z-.354,.167,.054,.023,green);
  }else{
   cyl(x,yg+.422,z,.31,.29,.845,m.soot,16);cyl(x,yg+.872,z,.318,.318,.075,m.black,16);
  }
 }
 // Enclose the descending Commonwealth flight as a physical stairwell
 // inside the hotel structure, like the 2019 view, not a cut into open sky.
 const sf=plan.cells.get('commonwealth-upper-flight'),[sx0,sz0]=sf.b;
 const soffit=k.mat(0x504c43,.87,.035),adshell=k.mat(0x342f2a,.96,0);
 for(const side of [-1,1]){
  const x=sx0+side*(sf.width*.5+.07);
  box(x,1.15,sz0+2.17,.135,4.39,4.52,soffit);
  box(x,2.92,sz0+3.731,.153,1.19,1.38,soffit);
  box(x,1.81,sz0+4.31,.128,2.72,.74,adshell);
  rod([x-side*.153,2.13,sz0+.054],[x-side*.153,.91,sz0+3.78],.027,m.steel,9);
 }
 // Attached beam soffit and the actual back wall, never at the path's mouth.
 box(sx0,3.638,sz0+1.47,sf.width+.31,.136,3.20,soffit);
 box(sx0,3.21,sz0+4.14,sf.width+.31,.155,2.24,soffit);
 box(sx0,1.15,sz0+5.12,sf.width+.31,4.19,.174,adshell);
 const [sbX,sbZ]=sf.a;box(sbX,1.95,sbZ+.26,sf.width+.34,.25,.22,soffit);
 for(const d of [1.09,2.77,4.11]){
  box(sx0,3.13,sz0+d,.51,.047,.14,m.cool);
  box(sx0,3.18,sz0+d,.58,.076,.177,soffit);
 }
 // Blue-grey stone at Beacon: low continuous parapet, coarse brick inside,
 // top T sign and worn rounded coping. The open side is not a glass shed.
 const n=plan.cells.get('beacon-stairs'),gl=plan.exterior.beacon.y,yaw=-Math.atan2(n.v,n.u),face=yaw+Math.PI*.5;
 const geoStone=surface('graniteEdge','#4d565a',0,{name:'Kenmore Beacon · layered weathered carbon-gray granite',roughness:.89,bumpScale:.018});
 const wear=surface('concrete','#75766f',0,{name:'Kenmore Beacon · chipped coping',roughness:.93,bumpScale:.015});
 const darkLoam=k.mat(0x45433d,.94),blackMetal=k.mat(0x2b2c28,.53,.28);
 function fit(a,v,y,l,h,w,p){const [x,z]=beaconPoint(a,v);box(x,gl+y,z,l,h,w,p,yaw);}
 for(const side of [-1,1]){
  const offset=side*(n.width*.5+.134);
  for(let j=0;j<6;j++){
   const a=-5.12+.86*j,joint=(j%3-1)*.019;
   fit(a,offset,.344+joint,.861,.689,.265,geoStone);
   fit(a,offset,.696+joint,.853,.081,.326,geoStone);
   fit(a,offset,.749+joint,.849,.027,.287,j%3===1?wear:geoStone);
   if(j===0||j===5)fit(a-.23,offset,.21,.26,.46,.332,geoStone);
   if(j<5)fit(a+.051,offset-.136*side,.068,.83,.139,.085,m.brick);
  }
  for(const [a,z,h,l,d] of [[-4.85,.12,.216,.26,.026],[-5.24,.068,.360,.17,.019],[-1.12,.09,.669,.15,.022],[-1.68,.08,.354,.213,.022]]){
   fit(a,offset-side*.146,h,l,z,d,wear);
   fit(a+.02,offset-side*.157,h-.11,l*.57,.014,.023,darkLoam);
  }
  const [x,z]=beaconPoint(-5.34,offset);rod([x,gl+.703,z],[x,gl+2.27,z],.030,m.stainless,9);
 }
 for(const [a,y,l,h,w] of [[-5.40,.50,.215,1.00,2.69],[-5.51,.96,.194,.06,2.79],[-5.64,-.065,.225,.127,2.77]])
  fit(a,0,y,l,h,w,geoStone);
 fit(-.006,0,-.014,.114,.025,n.width+.121,m.stainless);
 fit(-.070,0,-.012,.042,.023,n.width-.127,m.safety);
 for(const side of [-1,1]){
  // The rebuilt 2.4m rim is also the support closure for the rotated road cut.
  // Dark cheek masonry runs past the rendered face with no gaps to the sky.
  for(let i=0;i<n.risers;i++){
   const next=(i+1)*n.length/n.risers,span=n.length/n.risers,along=-n.length+next-span*.5,
    top=height(n,next)-gl+.024;
   fit(along,side*(n.width*.5+.025),(top-2.09)*.5,span+.014,2.09+top,.172,m.brick);
  }
 }
 const [lx,lz]=beaconPoint(.79,1.76);k.lamp(lx,plan.outdoorY(lx,lz,'beacon'),lz,5.10);

 const [sx,sz]=beaconPoint(-5.24);
 detail(sx,gl+2.095,sz,2.44,.489,kenmoreGraphic('KENMORE','↓ GREEN LINE – ALL TRAINS',true,true),face);
 const [tx,tz]=beaconPoint(-5.29,-1.86);
 detail(tx,gl+2.015,tz,.583,.583,kenmoreGraphic('T','',false,true),face);
 const screen=textureSign(384,220,(p,w,h)=>{
  p.fillStyle='#10191b';p.fillRect(0,0,w,h);p.fillStyle='#293f3b';p.fillRect(8,8,w-16,h-16);
  const g=p.createLinearGradient(0,h*.29,w,h*.88);g.addColorStop(0,'#405d54');g.addColorStop(1,'#244742');
  p.fillStyle=g;p.fillRect(17,19,w-34,h-38);
  p.fillStyle='#e5e1ce';p.font='bold 29px Arial';p.fillText('Kenmore Square',30,62);
  p.lineWidth=3;p.strokeStyle='#bdd0aa';p.beginPath();p.moveTo(30,82);p.lineTo(w-32,82);p.stroke();
  p.font='17px Arial';p.fillText('Green Line  •  All trains',30,124);p.fillText('B  •  C  •  D',30,153);
 },.14,{double:false});
 fit(-5.405,0,1.394,.106,.84,1.836,blackMetal);
 const [adX,adZ]=beaconPoint(-5.343);
 detail(adX,gl+1.394,adZ,1.67,.716,screen,face);

 for(const l of plan.lifts){
  const [x,z]=l.at,min=l.levels[0].y,max=Math.max(...l.levels.map(q=>q.y));
  const width=l.width,face=width*.5,ridge=max+2.46;
  const roofMat=l.id==='948'?m.soot:m.stainless;
  const exterior=max-min>2.4&&max>0;
  for(const i of [-1,1]){
   if(l.id!=='948'||!exterior){
    box(x+i*(face+.043),(min+ridge)*.5,z,.079,ridge-min,width+.14,m.wall);
    box(x+i*(face+.035),(min+ridge)*.5,z+face,.082,ridge-min,.10,m.stainless);
   }else{
    for(const h of [max+.20,max+.94,max+1.67,max+2.31])box(x+i*(face+.010),h,z,.035,.040,width,m.soot);
    box(x+i*(face+.011),max+1.27,z,.054,2.11,width,m.glass);
    box(x+i*(face+.018),max+.13,z,.127,.26,width+.14,m.grit);
   }
  }
  box(x,ridge,z,width+.09,.10,width+.09,roofMat);
  if(l.id==='948'){
   box(x,max-.026,z,width+.12,.048,width+.14,m.grit);
   box(x,max+1.23,z+face-.087,width-.10,2.26,.107,m.soot);
  }
  for(const level of l.levels){
   const angle=l.angle+(level.doorSign===-1?Math.PI:0),u=Math.sin(angle),v=Math.cos(angle);
   const D=(lateral,h,a)=>[x+lateral*v+u*a,h,z-lateral*u+v*a];
   for(const side of [-1,1]){
    box(...D(side*(face-.09),level.y+1.103,face+.016),.19,2.21,.104,m.stainless,angle);
   }
   box(...D(0,level.y+2.217,face+.020),width,.203,.106,m.stainless,angle);
   box(...D(face-.11,level.y+1.13,face+.081),.084,.21,.034,m.black,angle);
   box(...D(face-.11,level.y+1.154,face+.101),.031,.037,.019,green,angle);
   if(level.area==='street'&&l.id!=='948')detail(...D(0,level.y+2.34,face+.081),1.64,.353,kenmoreGraphic('KENMORE','♿ ALL TRAINS  ↓',true),angle);
  }
  const cab=new T.Group();cab.position.set(x,min,z);cab.rotation.y=l.angle;root.add(cab);
  const attach=(x,y,z,w,h,d,m)=>{const q=new T.Mesh(BOX,m);q.scale.set(w,h,d);q.position.set(x,y,z);q.receiveShadow=true;cab.add(q);return q;};
  attach(0,-.057,0,width,.112,width,m.grit);attach(0,2.21,0,width,.075,width,m.stainless);
  attach(0,2.163,0,1.20,.019,.50,m.cool);
  for(const side of [-1,1])attach(side*(face-.024),1.07,.0,.045,2.17,width,m.stainless);
  if(l.id==='948')attach(0,1.069,-face+.041,width-.06,2.146,.045,m.stainless);
  const doors=[];
  for(const dir of l.id==='948'?[1]:[-1,1])for(const side of [-1,1])doors.push({dir,side,p:attach(side*face*.49,1.085,dir*(face-.02),face+.016,2.148,.031,m.stainless)});
  liftRigs.push({l,cab,doors});
 }
 for(const [ma,set] of sets)addSheet(root,ma,set);
 k.finish();
 const ob=new T.Object3D();
 function update(t=0,s=null){
  for(const {c,count,step,angle,inst,bars} of belts){
   for(let i=0;i<count;i++){
    const cx=i*step+(t*c.speed)%step,d=cx-step;
    const visible=d>=0&&d<c.length-.008,q=visible?1:1e-6;
    ob.rotation.y=angle;ob.scale.set(step+.009,.099,c.width-.212);ob.scale.multiplyScalar(q);
    ob.position.set(...pos(c,d,0,height(c,d)-.035));ob.updateMatrix();inst.setMatrixAt(i,ob.matrix);
    for(let j=0;j<4;j++){
     ob.scale.set(.013,.010,c.width-.252);ob.scale.multiplyScalar(q);
     ob.position.set(...pos(c,d+(j-1.5)*step*.171,0,height(c,d)+.019));ob.updateMatrix();bars.setMatrixAt(i*4+j,ob.matrix);
    }
   }
   inst.instanceMatrix.needsUpdate=true;bars.instanceMatrix.needsUpdate=true;
  }
  for(const {l,cab,doors} of liftRigs){
   const car=s?.lifts.get(l.id),level=l.levels[car?.at??0];cab.position.y=car?.y??level.y;
   for(const {dir,side,p} of doors){
    const open=(car?.open??true)&&dir===(level.doorSign??1);
    p.position.x=side*l.width*(open?.667:.25);p.visible=!open||Math.abs(p.position.x)<l.width*.62;
   }
  }
 }
 update();
 return {root,update,dispose(){
  const seen=new Set([BOX]);root.traverse(o=>{
   if(o.isInstancedMesh)o.dispose();if(o.geometry&&!seen.has(o.geometry)){seen.add(o.geometry);o.geometry.dispose();}
  });for(const a of signMaterials){a.map?.dispose();a.dispose()}red.dispose();green.dispose();m.glass.dispose();root.removeFromParent();
 }};
}
