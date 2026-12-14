import {carSideX,insideFloor,sideDoors} from './trainSpec.js';
import {trainStair,trainAisleStair} from './train-stairs.js';
import {rrect,silk} from './trainGeo.js';

const crrc=p=>p.id==='red'||p.id==='orange';
const on=(p,s,y,off=.106)=>s*(carSideX(p,y)-off);

export function trimWindow(b,m,p,s,a,c,detail){
 const y=p.windowBottom;
 const rail=p.id==='type7'||p.id==='type8'?m.vent:p.id==='type9'?m.rubber:m.silver;
 const x=on(p,s,y,.102),z=(a+c)*.5,w=c-a;
 // Sill extrusion and its shadow gap line. Interior facing only;
 // nothing changes the hull, glazing or safe passenger envelope.
 b.box(rail,x,y-.033,z,.044,.025,w+.068);
 b.box(m.rubber,x-s*.002,y-.051,z,.035,.008,w+.082);
 if(!detail)return;
 for(const e of [-1,1]){
  const at=z+e*(w*.44);
  b.rod(m.chrome,[x-s*.016,y-.025,at],[x-s*.023,y-.025,at],.0048,6);
 }
 if(p.articulated){
  // Stop request strip and the small instruction card beside the window.
  const wt=p.windowTop;
  const requestX=on(p,s,wt-.492,.110);
  b.box(m.rubber,requestX,wt-.372,z + .493*w,.013,.638,.043);
  b.box(p.id==='type8'?m.vent:m.threshold,requestX-s*.009,wt-.372,z+.493*w,.010,.613,.030);
 }
}

// CRRC information display: a glazed cassette projecting from the molded
// side liner beside the big sash. It is not printed onto the carriage glass.
export function sideDisplay(b,m,p,atlas,s,lo,hi,windows){
 if(p.id!=='red'||hi-lo<2.32||!windows.length)return;
 const inner=windows.find(([a,c])=>c-a>.77);
 if(!inner)return;
 const [a,c]=inner,turn=(((lo+hi)*.5)>0?1:-1);
 const z=turn>0?a+.198:c-.198;
 const y=Math.min(p.windowTop-.232,p.windowBottom+.405);
 const W=.418,H=.271,loZ=z-W*.5,hiZ=z+W*.5,top=y+H*.5,low=y-H*.5;
 const point=(u,v,t)=>[on(p,s,v,.089)-s*t,v,u];
 // Molded return lands on the solid pier, filling a small part of the
 // sash edge. Keep the waist of the cassette close to the liner rather
 // than hanging a separate black monitor in the passenger aisle.
 const ear=side=>side===turn?.047:.089;
 for(const side of [-1,1]){
  const e=side<0?loZ:hiZ,d=ear(side);
  b.quad(m.ivory,point(e+side*d,p.windowBottom+.026,-.004),
   point(e+side*.008,low+.001,.054),point(e+side*.008,top,.046),point(e+side*d,top+.051,-.004));
 }
 b.quad(m.ivory,point(loZ-ear(-1),top+.048,-.004),point(hiZ+ear(1),top+.048,-.004),
  point(hiZ+.004,top,.049),point(loZ-.004,top,.049));
 b.quad(m.ivory,point(loZ-ear(-1),p.windowBottom+.023,-.004),point(hiZ+ear(1),p.windowBottom+.023,-.004),
  point(hiZ+.005,low,.055),point(loZ-.005,low,.055));
 const x=on(p,s,y,.089),center=x-s*.036;
 b.round(m.ivory,center,y,z,.026,H+.011,W+.015,.010);
 b.round(m.rubber,center-s*.013,y+.002,z,.008,H-.014,W-.013,.0038);
 b.round(m.lcdFace,center-s*.0173,y+.002,z,.003,H-.024,W-.028,.0014);
 silk(b,atlas,'sideLCD',[center-s*.0195,y+.002,z],W-.038,H-.037,[0,0,s]);
 b.rod(m.doorInset,[center-s*.008,top+.002,z-.178],[center-s*.008,top+.002,z+.178],.0026,6);
 b.box(m.wallSeam,x-s*.014,p.windowBottom+.020,z,.011,.005,W+.061);
}

export function printedWindowCards(b,m,p,atlas,s,lo,hi,windows){
 if(p.heritage||hi-lo<1.58)return;
 const cells=[];
 let a=lo;
 for(const [from,to] of windows){
  if(from-a>.144)cells.push([a,from]);
  a=to;
 }
 if(hi-a>.144)cells.push([a,hi]);
 if(!cells.length)return;
 const ordinal=Math.round((lo+hi)*.77)+s;
 if(Math.abs(ordinal)%3===0)return;
 const [from,to]=cells.reduce((max,g)=>g[1]-g[0]>max[1]-max[0]?g:max);
 const w=Math.min(.168,to-from-.082),z=(from+to)*.5,atY=p.windowBottom+.333;
 const x=on(p,s,atY,.110);
 b.round(m.interpanel,x,atY,z,.024,.299,w+.014,.009);
 silk(b,atlas,Math.abs(ordinal)%2?'bayArts':'bayCourtesy',[x-s*.013,atY,z],w,.269,[0,0,s]);
}

function screw(b,m,x,y,z,s){
 b.rod(m.vent,[x,y,z],[x-s*.008,y,z],.0064,6);
 b.box(m.rubber,x-s*.009,y,z,.002,.0018,.006);
}

function panel(b,m,p,s,z,f,w,h,opts={}){
 const X=on(p,s,f+h*.5,opts.inset??.105);
 const finish=opts.finish??m.interpanel;
 const lip=Math.min(w,h)*.056;
 b.round(m.panelShadow,X,f+h*.5,z,.016,h+.006,w+.010,lip);
 b.round(finish,X-s*.012,f+h*.5,z,.018,h-.012,w-.009,lip);
 if(!opts.detail)return;
 for(const e of [-1,1])for(const a of [-1,1])screw(b,m,X-s*.022,f+h*(.5+e*.432),z+a*w*.443,s);
}

export function dressSeatBay(b,m,p,atlas,s,a,c,detail){
 const z=(a+c)*.5,len=c-a, F=insideFloor(p,z);
 if(len<.62)return;
 const steel=p.id==='type8'||p.id==='red18',old=p.heavyOld||p.id==='type7';
 // Transit kick strip doesn't intrude beyond the outboard face of the
 // molded base. Reflects the real cove where the floor turns up the wall.
 const y=F+.120, x=on(p,s,y,.107);
 b.box(m.panelShadow,x,y,z,.024,.104,len-.021);
 b.box(steel?m.vent:m.inskirt,x-s*.009,y+.024,z,.022,.098,len-.032);
 b.box(m.rubber,x-s*.018,y-.050,z,.017,.013,len-.032);
 if(len<1.1)return;
 if(p.id==='type8'){
  // The accessible Breda bay carries a broad ribbed heater beneath the
  // window. Heavy duct is entirely outboard of the passenger aisle.
  const at=on(p,s,F+.38,.134),span=Math.min(1.68,len-.22);
  b.round(m.vent,at,F+.306,z,.108,.248,span,.037);
  b.box(m.rubber,at-s*.04,F+.392,z,.034,.047,span-.021);
  if(detail)for(let k=1;k<Math.floor(span/.027);k++)
   b.box(m.chrome,at-s*.038,F+.392,z-span*.5+k*.027,.040,.046,.005);
 }else if(p.id==='blue'||p.id==='type9'){
  b.box(m.vent,x-s*.013,F+.197,z,.027,.118,Math.min(len-.025,1.98));
  b.box(m.rubber,x-s*.027,F+.238,z,.010,.016,Math.min(len-.035,1.94));
 }else if(old&&len>2.1){
  panel(b,m,p,s,z+.108,F+.24,Math.min(1.36,len-.20),.362,{detail});
  if(detail&&p.id==='type7'){
   const hx=on(p,s,F+.602,.135);
   b.box(m.vent,hx,F+.602,z,.012,.038,Math.min(1.191,len-.27));
   for(let k=0;k<21;k++)b.box(m.panelShadow,hx-s*.007,F+.603,z+(k-10)*.049,.005,.02,.026);
  }
 }
 if(crrc(p)){
  // Molded liners split at removable upper panels; near the floor the
  // vertical join is visible alongside the trim and small captive screws.
  for(const sign of [-1,1]){
   if(len<1.68)break;
   const J=z+sign*(len*.448), y0=p.windowBottom-.234, x0=on(p,s,y0,.096);
   b.box(m.panelShadow,x0,y0,J,.007,.413,.006);
   b.box(m.ivory,x0-s*.003,y0,J+.008,.005,.408,.005);
   if(detail){
    screw(b,m,x0-s*.006,y0-.167,J-.027,s);
    screw(b,m,x0-s*.006,y0+.171,J-.027,s);
   }
  }
 }
 if(!detail||len<1.67)return;
 // A single small filed panel or arts card, not a route map pasted onto
 // every blank part of the car.
 const subject=((Math.round(z*1.2)+s+11)%4+4)%4;
 const y0=p.windowTop+.165;
 if(!crrc(p)&&!p.articulated&&subject<=1&&len>2.05){
  const ww=Math.min(.738,len*.36),h=.166;
  const x=on(p,s,y0,.185),base=z+len*.17;
  b.round(m.vent,x,y0,base,.024,h+.037,ww+.035,.009);
  silk(b,atlas,subject===1?'harbor':'music',[x-s*.013,y0,base],ww,h,[0,0,s]);
 }
}

function farebox(b,m,p,atlas,s,x,z,F,detail){
 const y=F+1.068;
 if(detail)b.rod(m.silver,[x,y-.327,z],[x,y+.050,z],.018,8);
 b.round(m.rubber,x,y,z,.102,.229,.124,.018,0,0,s*.12);
 b.round(m.interpanel,x-s*.044,y+.045,z,.034,.170,.105,.014,0,0,s*.12);
 silk(b,atlas,'tapHere',[x-s*.068,y+.051,z],.085,.118,[0,0,s]);
 b.box(m.readerLED,x-s*.062,y-.058,z,.008,.010,.065);
 if(detail){
  // Contactless terminal power conduit, back to the jamb cover.
  b.tube(m.rubber,[[x,y-.093,z],[x,y-.169,z-.014],[x+s*.031,y-.207,z-.035]],.006,5);
  screw(b,m,x-s*.063,y+.113,z-.033,s);
  screw(b,m,x-s*.063,y-.019,z+.033,s);
 }
}

export function vestibuleDressing(b,m,p,atlas,s,z,H,detail){
 if(p.heritage)return;
 const F=insideFloor(p,z),w=p.doorW*.5,W=p.width*.5,top=Math.min(p.shoulder-.12,F+p.doorH);
 const type8=p.id==='type8',type9=p.id==='type9',blue=p.id==='blue';
 if(p.articulated){
  // Onboard tap reader on the mezzanine edge of each boarding bay.
  // Never attached to a moving door leaf or inside its swept opening.
  const sign=z<0?1:-1;
  const Z=z+sign*(w+.119), S=trainStair(p,z,s);
  const x=s*(W-(S?.230:.280));
  farebox(b,m,p,atlas,s,x,Z,F,detail);
  const face=on(p,s,F+1.137,.123),tf=F+.376;
  if(type8||type9){
   const alarmZ=z-sign*(w+.109);
   panel(b,m,p,s,alarmZ,tf+.536,.146,.370,{detail,inset:.122,finish:m.vent});
   b.round(m.rubber,face-s*.025,F+1.133,alarmZ,.018,.180,.113,.011);
   b.round(m.readerLED,face-s*.036,F+1.136,alarmZ,.017,.071,.059,.008);
   silk(b,atlas,'priority',[face-s*.032,F+.982,alarmZ],.103,.030,[0,0,s]);
  }
  const y=top+.120, signX=on(p,s,y,.236);
  silk(b,atlas,'doorExit',[signX,y,z],.510,.088,[0,0,s]);
  if(type9){
   // Sealed bolted guard where the side glazing terminates at the opening.
   // The gold guard curves out of the moving doorway, not across its path.
   const G=z-sign*(w+.129),x0=s*(W-.347),x1=s*(W-.133);
   b.tube(m.rail,[[x1,F+.724,G],[x0+s*.057,F+.724,G],[x0,F+.815,G],
    [x0,F+1.30,G],[x1,F+1.409,G]],.0185,detail?8:5);
  }
 }else if(blue||p.id==='red18'){
  const y=F+.831;
  for(const sign of [-1,1]){
   const a=z+sign*(w+.174),x=on(p,s,y,.166);
   b.round(m.interpanel,x,F+.509,a,.113,.691,.138,.014);
   b.rod(m.chrome,[x-s*.036,F+.764,a],[x-s*.036,F+.804,a],.023,7);
  }
 }
 if(crrc(p)){
  const y=H-.408;
  const x=on(p,s,y,.301);
  // A separate exit flag hangs at the vestibule and not on the LED.
  if(Math.abs(z)<Math.abs(p.doors[0])-.11||p.doors.length===3&&z===0)
   silk(b,atlas,'doorExit',[x,y,z-.357],.307,.063,[0,0,s]);
 }
}

export function aisleRise(b,m,p,atlas,lo,hi,detail){
 if(!p.articulated||p.id==='type7')return;
 const end=Math.sign(lo+hi)||1,S=trainAisleStair(p,end);
 if(!S)return;
 const W=p.width*.5- .150, z=S.lowerEnd*end;
 if(z<lo||z>hi)return;
 const stairWidth=p.id==='type9'?1.05:1.16;
 const stripe=p.id==='type9'?m.silver:m.threshold;
 b.box(stripe,0,S.lower+.006,z-end*.035,stairWidth,.010,.064);
 b.box(m.rubber,0,S.lower+.012,z-end*.044,stairWidth,.006,.010);
 if(S.treads.length)for(const t of S.treads){
  const d=end*t.minZ;
  b.box(stripe,0,t.y+.013,d+end*.033,stairWidth,.017,.064);
  if(detail)for(const e of [-1,1])b.rod(m.silver,[e*.501,t.y+.019,d+end*.035],[e*.501,t.y+.029,d+end*.035],.006,6);
 }
 const endZ=end*S.upperStart;
 b.box(stripe,0,S.upper+.008,endZ+end*.048,stairWidth,.012,.081);
 b.box(m.rubber,0,S.upper+.015,endZ+end*.042,stairWidth,.004,.014);
 for(const s of [-1,1]){
  const X=s*(W-.035);
  // Rails are recessed beyond the existing walking envelope; they and
  // their mounts can be reached neither through a door sweep nor a seat.
  b.tube(p.id==='type9'?m.rail:m.chrome,[[X+s*.080,S.upper+1.024,endZ+end*.54],
     [X,S.upper+1.029,endZ+end*.27],[X,S.lower+1.093,z-end*.551],
     [X+s*.09,S.lower+1.076,z-end*.663]],.016,detail?7:5);
 }
}

export function greenBulkhead(b,m,p,atlas,B,H,w,panelZ,q,detail){
 // Thin laminate/reinforced kick plate overlays face the cabin. Leave the
 // driver's existing model envelope and all opened boarding wells unchanged.
 const is7=p.id==='type7',is8=p.id==='type8',e=Math.sign(panelZ),z=panelZ-e*.005;
 const x=q*.454;
 if(is7){
  // Kinki-Sharyo cab panels visibly retain faux wood grain on rebuilt 3600.
  const map=(X,y)=>[X*q,y,z];
  b.shape(m.woodLaminate,rrect(-.068,B+.064,w-.009,H-.033,.009),
   [rrect(.065,B+.942,w-.079,H-.114,.075)],map);
  b.box(m.vent,x,B+.111,z-e*.004,Math.max(.34,w-.291),.204,.014);
 }else if(is8){
  b.box(m.vent,x,B+.377,z-e*.006,.605,.447,.013);
  b.box(m.inskirt,x,B+.376,z-e*.013,.554,.390,.014);
  if(detail)for(let i=0;i<12;i++)b.box(m.chrome,x-.213+i*.038,B+.373,z-e*.022,.011,.299,.006);
 }else {
  b.box(m.interpanel,x,B+.474,z-e*.009,.518,.656,.012);
  b.box(m.vent,x+q*.183,B+.518,z-e*.015,.073,.104,.011);
 }
 silk(b,atlas,'cabOnly',[x,B+.814,z-e*.016],.377,.063,[q,0,0]);
}
