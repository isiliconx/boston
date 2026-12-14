import {Color} from 'three';
import {addBox,boundsOf,groundPolygon,polygon,polygonArea} from './city-geometry.js';

export const BU_CENTRAL_ROOF_ID=4600193;
const color=h=>new Color(h),up=[0,1,0],mix=(a,b,t)=>a+(b-a)*t;
const plaster=[0xb2ac9f,0xc4baaa,0xbeb4a6,0xc7bfb1],copper=[0x965d3d,0xa96842,0x9f6440,0xb7764c,0xa8724d];
const glass=[0x718582,0x677c7e,0x607277,0x768689],frame=0x353e3d,dark=0x514c47;
const spans=[
 {name:'EPIC',lo:-Infinity,hi:-3918.4,height:10.78},
 {name:'podium',lo:-3918.4,hi:-3877.8,height:5.54},
 {name:'BUild Lab',lo:-3877.8,hi:Infinity,height:12.92},
];
// Split the existing footprint rather than erecting a right-angled block
// across the surveyed St Mary’s opening or relocating the garage ramp.
function clipAt(r,x,sign){
 if(!Number.isFinite(x))return r;
 const p=[];
 for(let i=0;i<r.length;i++){
  const a=r[i],b=r[(i+1)%r.length],u=(a[0]-x)*sign,v=(b[0]-x)*sign;
  if(u<=0)p.push(a);
  if(u*v<0)p.push([x,mix(a[1],b[1],u/(u-v))]);
 }
 return p;
}
export function buCentralSegments(outer){
 return spans.map(s=>({...s,outline:clipAt(clipAt(outer,s.lo,-1),s.hi,1)})).filter(s=>s.outline.length>2);
}
function face(a,b){
 const L=Math.hypot(b[0]-a[0],b[1]-a[1]),u=(b[0]-a[0])/L,v=(b[1]-a[1])/L;
 return{L,point:(s,y,d=0)=>[a[0]+u*s-v*d,y,a[1]+v*s+u*d],n:[-v,0,u],yaw:Math.atan2(v,u)};
}
function panel(b,F,a,z,y0,y1,off,c,kind='trim',uv){
 if(z<=a||y1<=y0)return;
 b[kind].quad(F.point(a,y0,off),F.point(z,y0,off),F.point(z,y1,off),F.point(a,y1,off),F.n,uv??[[0,0],[(z-a)*.27,0],[(z-a)*.27,(y1-y0)*.32],[0,(y1-y0)*.32]],color(c));
}
function railBox(b,F,x,y,z,w,h,d,c,kind='trim'){
 if(w<=.004||h<=.004||d<=.004)return;
 addBox(b[kind],...F.point(x,y-h*.5,z),w,h,d,color(c),F.yaw);
}
// Attached narrow finish pieces share the backing wall. Preserve their
// outward planes and seams without allocating individual closed solids.
// Main window reveals, entrance handles, canopies and furniture keep depth.
function railFace(b,F,x,y,z,w,h,d,c){
 panel(b,F,x-w*.5,x+w*.5,y-h*.5,y+h*.5,z+d*.5,c);
}
const font={A:'011001111110101',B:'110101110101110',C:'011100100100011',D:'110101101101110',E:'111100110100111',F:'111100110100100',G:'011100101101011',H:'101101111101101',I:'111010010010111',J:'001001001101010',K:'101101110101101',L:'100100100100111',M:'101111111101101',N:'101111111111101',O:'010101101101010',P:'110101110100100',R:'110101110101101',S:'011100010001110',T:'111010010010010',U:'101101101101111',V:'101101101101010',W:'101101111111101',X:'101101010101101',Y:'101101010010010',Z:'111001010100111','7':'111001010010010','3':'111001011001111','0':'111101101101111','5':'111100111001111'};
function word(b,F,phrase,mid,y,h,d,c){
 const size=h/5.0,advance=size*4.20,l=mid-(phrase.length-1)*advance*.5;
 for(const [i,ch]of [...phrase].entries()){
  const code=font[ch];
  if(!code)continue;
  const runs=[];
  for(let k=0;k<5;k++)for(let j=0;j<3;){
   if(code[k*3+j]!=='1'){j++;continue;}
   let v=j+1;while(v<3&&code[k*3+v]==='1')v++;
   const previous=runs.find(r=>r.left===j&&r.right===v&&r.last===k-1);
   if(previous)previous.last=k;
   else runs.push({left:j,right:v,first:k,last:k});
   j=v;
  }
  for(const {left,right,first,last} of runs){
   const px=l+i*advance+(left-1.5)*size;
   panel(b,F,px,px+(right-left)*size,y+(4-last)*size,y+(5-first)*size,d,c);
  }
 }
}
function inset(b,F,x0,x1,y0,y1,d,shade){
 const W=x1-x0,H=y1-y0,head=.16,sill=.115;
 // Physical aluminum returns about a quarter meter behind the facade.
 railFace(b,F,x0-.038,(y0+y1)*.5,d+.138,.102,H+.12,.302,frame);
 railFace(b,F,x1+.038,(y0+y1)*.5,d+.138,.102,H+.12,.302,frame);
 railFace(b,F,(x0+x1)*.5,y1+.054,d+.135,W+.19,head,.33,frame);
 railFace(b,F,(x0+x1)*.5,y0-.039,d+.123,W+.19,sill,.31,0x77796f);
 // Retain the visible inner reveals on the Commonwealth-facing windows;
 // they matter when looking obliquely along the platform. Exterior faces
 // of the jambs sit in surrounding masonry and do not need polygons.
 if(d<-.20&&F.n[2]<-.72)for(const side of [-1,1]){
  const s=side<0?x0+.013:x1-.013;
  const tangent=[-side*F.n[2],0,side*F.n[0]];
  b.trim.quad(F.point(s,y0-.06,d-.013),F.point(s,y0-.06,d+.289),F.point(s,y1+.06,d+.289),F.point(s,y1+.06,d-.013),tangent,null,color(frame));
 }
 panel(b,F,x0,x1,y0,y1,d,shade,b.glass?'glass':'trim');
 panel(b,F,x0+.015,x1-.017,y0+.046,y0+H*.19,d+.007,0x525c5a);
 panel(b,F,x0+.025,x1-.025,y0+H*.61,y1-.025,d+.009,0x879895,b.glass?'glass':'trim');
}
function labRoom(b,F,a,z,y0,y1,d,id,entry=false){
 const mid=(a+z)/2,span=z-a,trans=y0+(y1-y0)*.675;
 inset(b,F,a,z,y0,y1,d,glass[id%4]);
 // Circumstantial equipment and diffuse reflections through the opening.
 // The retail atlas is only sampled inside its original OFFICE pane.
 const x1=(4*128+66)/(8*128),x0=(4*128+14)/(8*128);
 panel(b,F,a+.019,z-.02,y0+.15,trans-.018,d+.016,entry?0xc5c1b4:0xe1d3b3,'retail',[[x0,.18],[x1,.18],[x1,.73],[x0,.73]]);
 panel(b,F,a+.04,z-.04,trans+.015,y1-.025,d+.016,0x859692,b.glass?'glass':'trim');
 railFace(b,F,mid,trans,d+.153,span+.025,.069,.114,frame);
 railFace(b,F,mid,(y0+y1)*.5,d+.205,entry?.114:.068,y1-y0+.06,.115,frame);
 if(entry){
  railBox(b,F,mid-.123,y0+1.02,d+.281,.026,.44,.045,0xb5b4a8);
  railBox(b,F,mid+.123,y0+1.02,d+.281,.026,.44,.045,0xb5b4a8);
 }else if(id%3===0){
  for(const t of [.24,.67])panel(b,F,a+span*t,a+span*(t+.13),y0+.28,y0+.42,d+.029,id%2?0x878b6f:0xa19578);
 }
 if(id%3!==1)panel(b,F,a+.19,z-.2,trans-.077,trans-.03,d+.034,0xffdaa1,'bulbs');
}
function apron(b,F,a,z,y0,h,d,c){
 railFace(b,F,(a+z)*.5,y0+h*.5,d,z-a,h,.225,c);
}
function timber(b,F,a,z,y0,y1,d,seed){
 const num=Math.ceil((y1-y0)/.268);
 for(let j=0;j<num;j++){
  const y=y0+j*.268,h=Math.min(.253,y1-y);
  if(h<.015)continue;
  apron(b,F,a,z,y,h,d,copper[(j+seed)%copper.length]);
  panel(b,F,a+.017,z-.017,y+.021,y+.035,d+.117,0x9c6b4c);
 }
}
function studyFront(b,F,Y,element){
 const W=F.L,epic=element.name==='EPIC',lab=element.name==='BUild Lab',pod=!epic&&!lab;
 const N=Math.max(1,Math.round(W/(lab?3.46:3.22))),bay=W/N;
 const soffit=epic?4.32:lab?3.59:3.94,yTop=element.height;
 panel(b,F,.012,W-.012,Y+.003,Y+.29,.034,0x77766e);
 panel(b,F,0,W,Y+.29,Y+soffit,-.43,dark);
 panel(b,F,0,W,Y+soffit,Y+yTop,-.413,pod?0x939083:0xb5b0a3,'bank');
 if(pod)apron(b,F,0,W,Y+5.14,.37,.027,0xa29a89);
 if(epic){
  const boundary=W*.486;
  apron(b,F,.03,boundary,Y+soffit-.07,1.47,.056,0x454b49);
  timber(b,F,boundary,W-.06,Y+soffit-.065,Y+soffit+1.31,.172,0);
  if(W>=17.4)word(b,F,'BOSTON UNIVERSITY',W*.742,Y+soffit+.30,.42,.302,0xf0e8d4);
  panel(b,F,0,W,Y+soffit+1.30,Y+soffit+1.567,.117,0x3d4745);
 }else if(lab){
  panel(b,F,0,W,Y+soffit,Y+soffit+.75,.112,0x4c5755);
  if(W>12)word(b,F,'BUILD LAB',W*.63,Y+soffit+.16,.295,.128,0xe7e5d7);
 }else {
  panel(b,F,0,W,Y+soffit-.10,Y+soffit+.45,.095,0xa29a8a,'bank');
  panel(b,F,0,W,Y+soffit+.44,Y+soffit+.527,.123,0xbab3a3);
  if(W>13)word(b,F,'730 COMM AVE',W*.67,Y+soffit+.13,.266,.102,0x55524a);
 }
 for(let i=0;i<N;i++){
  const a=i*bay,c=(i+1)*bay,s=(a+c)/2,gap=epic?.084:.186;
  if(epic&&i===Math.max(1,Math.round(N*.66))){
   timber(b,F,a,a+bay*.19,Y+.285,Y+soffit,.053,2);
   timber(b,F,c-bay*.19,c,Y+.285,Y+soffit,.053,3);
   timber(b,F,a+bay*.19,c-bay*.19,Y+soffit-.49,Y+soffit,.053,4);
   labRoom(b,F,a+bay*.19,c-bay*.19,Y+.25,Y+soffit-.51,-.253,i,true);
   railBox(b,F,s,Y+soffit-.11,.445,bay+.18,.13,1.23,0x494d47);
  }else if(pod&&i===Math.floor(N*.35)){
   panel(b,F,a+.13,c-.13,Y+.27,Y+soffit-.11,-.341,0x3c403b);
   for(let j=0;j<10;j++){
    const y=Y+.38+j*.267;
    panel(b,F,a+.19,c-.19,y,y+.026,-.317,0x5a6058);
   }
   if(bay>2.1)word(b,F,'PARKING',s,Y+soffit-.405,.204,.007,0xb0ad99);
  }else{
   labRoom(b,F,a+gap,c-gap,Y+.31,Y+soffit-.14,-.214,i+Math.floor(-F.point(s,0)[0]),i%7===2);
   if(pod&&i===Math.floor(N*.72)&&bay>2.28){
    railBox(b,F,s,Y+3.30,.36,bay*.93,.17,1.015,0x38423c);
    word(b,F,'CAFE',s,Y+3.22,.19,.889,0xdbd6c4);
   }
  }
  if(pod){
   const z=Y+4.54;
   panel(b,F,a+.21,c-.21,z,z+.531,-.214,0x6e7168);
   for(let j=0;j<2;j++)panel(b,F,a+.22,c-.22,z+.12+j*.19,z+.165+j*.19,-.181,0x898a7e);
   railFace(b,F,a+.084,z+.19,.08,.201,.77,.32,0xa5a191);
  }else for(let j=0;j<(epic?1:2);j++){
   const base=Y+(epic?5.94:4.65)+j*3.08,hh=epic?3.04:2.06;
   const shade=glass[(i+2*j)%glass.length],pier=epic?.10:.21;
   panel(b,F,a,c,base-.41,base+hh+.38,-.36,plaster[(i+j)%plaster.length],'bank');
   inset(b,F,a+pier,c-pier,base,base+hh,-.29,shade);
   railFace(b,F,s,base+hh*.51,-.113,.055,hh,.073,frame);
   if(!epic){
    railFace(b,F,a+.047,base+hh*.50,.038,.185,hh+.91,.17,plaster[i%4]);
    railFace(b,F,s,base+hh*.82,-.095,bay*.82,.038,.11,frame);
   }else if(i%5===2){
    panel(b,F,a+.18,c-.18,base+hh*.38,base+hh*.49,-.275,0xa49983);
   }
  }
 }
 const last=pod?5.21:epic?9.18:11.35;
 panel(b,F,0,W,Y+last,Y+yTop,.022,pod?0x979286:0xb9b4a7,'bank');
 panel(b,F,0,W,Y+yTop-.20,Y+yTop+.032,.082,0x8c8d82);
}
function walls(b,seg,Y){
 const raw=seg.outline,r=polygonArea(raw)>0?[...raw].reverse():raw;
 for(let i=0;i<r.length;i++){
  const a=r[i],z=r[(i+1)%r.length],F=face(a,z);
  if(F.L<.04)continue;
  // The three survey slices share interior party walls. Only the
  // roof-to-roof height difference is exposed; the buried wall and any
  // glazing that would face the adjacent solid block cannot be seen.
  const split=spans.findIndex((s,j)=>j<spans.length-1&&Math.abs(a[0]-s.hi)<1e-5&&Math.abs(z[0]-s.hi)<1e-5);
  if(split>=0){
   const adjacent=spans[seg.name===spans[split].name?split+1:split];
   if(seg.height>adjacent.height){
    panel(b,F,0,F.L,Y+adjacent.height,Y+seg.height,0,0x9c9386,'bank');
    panel(b,F,0,F.L,Y+seg.height-.42,Y+seg.height+.04,.023,0xada598);
   }
   continue;
  }
  const [x,,p]=F.point(F.L*.5,0);
  const nearNorth=F.n[2]<-.72&&p<694&&F.L>=4.8;
  if(nearNorth)studyFront(b,F,Y,seg);
  else{
   panel(b,F,0,F.L,Y-.03,Y+seg.height,0,0x9c9386,'bank');
   panel(b,F,0,F.L,Y+.28,Y+.61,.02,0x8b847a);
   panel(b,F,0,F.L,Y+seg.height-.42,Y+seg.height+.04,.023,0xada598);
   if(F.L>6&&p<724&&Math.abs(F.n[0])>.71){
    // Return glazing faces the actual cross street and breaks at solid piers.
    const max=Math.min(F.L,13.25),c=Math.floor(max/2.42);
    if(c>0)for(let j=0;j<c;j++){
     const a=(F.n[0]>.3?F.L-max:0)+j*max/c;
     labRoom(b,F,a+.14,a+max/c-.15,Y+.34,Y+(seg.name==='EPIC'?4.18:3.66),.057,j+5,j===c-1&&seg.name==='BUild Lab');
    }
    if(seg.name==='EPIC'&&F.n[0]<-.72&&c>0){
     timber(b,F,.10,max,Y+4.21,Y+5.45,.173,0);
     if(max>=8.8)word(b,F,'BOSTON UNIVERSITY',max*.50,Y+4.58,.35,.303,0xf0e8d4);
    }
   }
  }
 }
 polygon(b.roof,[r],Y+seg.height,color(seg.name==='podium'?0x77786e:0x777775),.18);
}
export function addBUCentralArchitecture(b,roof,terrain){
 const [a,c,z,t]=boundsOf(roof.shape[0]),Y=terrain((a+z)*.5,(c+t)*.5)-.105;
 for(const s of buCentralSegments(roof.shape[0]))walls(b,s,Y);
 // Mechanical bulkheads sit along the rear of the existing 18 m
 // survey envelope; no added building sits over the MBTA median.
 for(const [x,z,w,d,h0,h] of [[-3904,724,11.6,7.2,5.54,3.4],[-3955,700,7.8,6.1,10.78,2.6],[-3862,723,7.7,8.8,12.92,3.6],[-3856,738,9.2,8.3,12.92,4.3]]){
  addBox(b.bank,x,Y+h0,z,w,h,d,color(0x9b9689),-.172);
  addBox(b.roof,x,Y+h0+h,z,w+.16,.13,d+.13,color(0x827f75),-.172);
 }
}
const frontage=[[-3961.62,668.11],[-3931.65,672.73],[-3924.96,673.78],[-3840.27,688.54]];
export function addBUCentralFrontage(b,ground){
 // North side of the southern property: 730–750 front sidewalk
 // only. This pocket is disjoint from stops, travel lanes and curb traffic.
 for(let k=1;k<frontage.length;k++){
  let [a,z]=[frontage[k-1],frontage[k]],F=face(z,a);
  const coords=(s,w)=>{const p=F.point(s,0,w);return[p[0],p[2]]};
  const p=[coords(.18,.37),coords(F.L-.16,.37),coords(F.L-.16,3.28),coords(.18,3.28)];
  groundPolygon(b.paving,[p],(x,z)=>ground(x,z)+.121,color(0xb8ad9a),6.4,.40);
  for(let i=1;i*2.24<F.L-.32;i++){
   const s=i*2.24,c=[coords(s-.009,.504),coords(s+.009,.504),coords(s+.009,3.19),coords(s-.009,3.19)];
   groundPolygon(b.trim,[c],(x,z)=>ground(x,z)+.126,color(0x8b8276),5,.34);
  }
  if(F.L<15)continue;
  for(const [s,d] of [[F.L*.24,2.53],[F.L*.75,2.53]]){
   const [x,,z]=F.point(s,0,d),Y=ground(x,z)+.14;
   // Blue/grey inverted-U bicycle parking hoops and plain utility covers.
   for(const u of [-.69,.04,.76]){
    for(const a of [-.265,.265])railBox(b,F,s+u+a,Y+.385,d,.045,.77,.050,0x535a59);
    railBox(b,F,s+u,Y+.782,d,.54,.046,.05,0x5d6361);
   }
   railBox(b,F,s+1.21,Y+.015,d-.73,.49,.022,.39,0x81796e);
  }
 }
}
