// The twin paid-side slopes at Harvard Square. Positive s leads toward the
// fare gates. Each lane has its own walking surface, but both look into the
// same room. Ramps stay open at both ends for the player's continuous route.
import {PointLight} from 'three';

const mix=(a,b,t)=>a+(b-a)*t;
const smooth=(u)=>{const t=Math.max(0,Math.min(1,u));return t*t*(3-2*t)};
export function harvardRampBounds(r,lane,s){
 const u=(s-r.lanes[0].a)/(r.hall-r.lanes[0].a);
 const curve=.365*Math.sin(Math.PI*u)**2;
 const inner=curve+(lane.upper?-r.divider:r.divider);
 return lane.upper?[r.left,inner]:[inner,r.right];
}

// A lower portal is generally behind the central tiled divider when
// viewed from the upper ramp. Skip a second complete railway draw only
// when even the top edge of that opening is below the blocking surface.
// Check both bounds of the divider's bow and all corners of the aperture.
export function rampSightline(r,lane,eye,q){
 if(!r||!lane||eye.x*lane.x>=0||Math.abs(eye.x)<.52)return true;
 for(const dx of [-.5,0,.5]){
  const dst=lane.x+dx*q.width;
  if(dst*eye.x>=0||Math.abs(dst)<.39)return true;
  for(const x of [0,.365]){
   const t=(x-eye.x)/(dst-eye.x),s=-eye.z*(1-t)+lane.a*t;
   if(t<=0||t>=1||s<.1||s>r.hall-.7)return true;
   const top=eye.y*(1-t)+(lane.y+q.height+.026)*t;
   if(top>r.lanes[0].floor(s)+.91)return true;
  }
 }
 return false;
}

export function harvardRamps(k,r){
 const {m,quad,box,plate,decal,beam,tube}=k;
 const [upper,lower]=r.lanes;
 const upperAt=s=>upper.floor(Math.max(upper.a,Math.min(s,upper.b)));
 const roofAt=s=>mix(Math.max(upperAt(s)+3.19,3.55),3.54,smooth((s-r.hall+10)/10));
 const steps=(a,b,step,draw)=>{
  const units=Math.max(1,Math.ceil((b-a)/step));
  for(let i=0;i<units;i++)draw(mix(a,b,i/units),mix(a,b,(i+1)/units),i);
 };
 const bounds=(lane,s)=>harvardRampBounds(r,lane,s);
 const inner=(lane,s)=>bounds(lane,s)[lane.upper?1:0];
 const trend=(s,t)=>.89+.11*Math.cos((s+t)*1.51);
 const wall=(lane,s,t,lateral,y0,y1,mat,tones)=>{
  const f=lane.floor(s),g=lane.floor(t),x=lateral(s),z=lateral(t);
  quad(mat,[[x,f+y0,s],[z,g+y0,t],[z,g+y1(t),t],[x,f+y1(s),s]],
   [[s,y0],[t,y0],[t,y1(t)],[s,y1(s)]],tones);
 };
 const ribbon=(lane,s,t,lo,hi,mat,level=0,tones)=>{
  const ys=lane.floor(s)+level,yt=lane.floor(t)+level;
  const [l,u]=bounds(lane,s),[ll,uu]=bounds(lane,t);
  const a=lo(l,u),b=hi(l,u),c=hi(ll,uu),d=lo(ll,uu);
  quad(mat,[[a,ys,s],[b,ys,s],[c,yt,t],[d,yt,t]],[[a,s],[b,s],[c,t],[d,t]],tones);
 };
 const mm=m.pewter,mortar=m.sand,wallTile=m.ivory,red=m.redDark,cap=m.silver;
 for(const lane of [upper,lower]){
  const middle=lane.x,side=lane.upper?-1:1;
  const out=lane.upper?r.left:r.right;
  const wallOuter=()=>out,wallInner=s=>inner(lane,s);
  const wallStrokes=(a,b,wallX,isMedian)=>{
   const top=s=>isMedian?upperAt(s)+.985-lane.floor(s):roofAt(s)-lane.floor(s)+.028;
   wall(lane,a,b,wallX,0,()=>.126,m.blackTile,[.65,.64,.80,.81]);
   wall(lane,a,b,wallX,.126,()=>.264,red,[.76,.77,.93,.92]);
   wall(lane,a,b,wallX,.264,top,isMedian?lane.upper?m.ivory:m.redDark:wallTile,
     isMedian&&!lane.upper?[.51,.50,.63,.64]:[.86,.85,.98,.99]);
   if(!isMedian){
    // The belt high on the cream square tile spans multiple bays.
    const height=s=>roofAt(s)-lane.floor(s)-.5;
    const h0=height(a),h1=height(b);
    const lateral=out-side*.008;
    quad(red,[[lateral,lane.floor(a)+h0-.129,a],[lateral,lane.floor(b)+h1-.129,b],
     [lateral,lane.floor(b)+h1+.126,b],[lateral,lane.floor(a)+h0+.126,a]],
     [[a,h0-.129],[b,h1-.129],[b,h1+.126],[a,h0+.126]]);
   }
   const offset=isMedian?side*.082:-side*.102;
   for(const y of [.51,.887])tube(wallX(a)+offset,lane.floor(a)+y,a,wallX(b)+offset,lane.floor(b)+y,b,.021,cap);
   if(isMedian){
    beam(wallX(a)-side*.015,upperAt(a)+.992,a,wallX(b)-side*.015,upperAt(b)+.992,b,.097,.038,cap);
   }
  };
  steps(lane.a,lane.b,1.12,(a,b)=>{
   const u=trend(a,b);
   ribbon(lane,a,b,(l)=>l,(l)=>l+.105,mm,0,[.63,.82*u,.82*u,.63]);
   ribbon(lane,a,b,l=>l+.105,l=>l+.345,mortar,0,[.86*u,1,1,.86*u]);
   ribbon(lane,a,b,l=>l+.345,(l,h)=>h-.345,mm,0,[.96,1,.97,1]);
   ribbon(lane,a,b,(l,h)=>h-.345,(l,h)=>h-.105,mortar,0,[1,.86*u,.86*u,1]);
   ribbon(lane,a,b,(l,h)=>h-.105,(l,h)=>h,mm,0,[.83*u,.63,.63,.83*u]);
   wallStrokes(a,b,wallOuter,false);wallStrokes(a,b,wallInner,true);
  });
  // Put handrail brackets underneath the tube. They don't intrude in the
  // continuous 2.6 m wide accessible walk envelope.
  for(let s=lane.a+.58;s<lane.b-.36;s+=1.41){
   for(const [x,isMedian,d] of [[out,false,-side],[inner(lane,s),true,side]]){
    const y=lane.floor(s);
    for(const h of [.51,.887]){
     tube(x+d*.007,y+h-.083,s,x+d*.117,y+h-.021,s,.013,m.metal);
     box(x+d*.008,y+h-.086,s,.029,.051,.072,m.dull);
    }
   }
  }
  for(let s=lane.a+4.4;s<lane.b-1.18;s+=7.2)
   ribbon(lane,s-.054,s+.054,l=>l+.338,(l,h)=>h-.339,mortar,.003,[.9,.97,.98,.9]);
  // Locally authored station graphics. Real wayfinding hierarchy, but no
  // screen photograph or campus advertisement is copied.
  if(typeof decal==='function'){
   const dest=lane.upper?'OUTBOUND TO ALEWIFE':'INBOUND TO ASHMONT / BRAINTREE';
   const tag=lane.upper?'RED LINE →':'← RED LINE';
   const sign=decal('harvard-ramp-'+(lane.upper?'north':'south'),1040,224,({fill,label})=>{
    fill('#922f37',0,0,1040,83);fill('#e8ded1',0,83,1040,141);
    label(tag,520,43,60,'#fff8ed',1016,750);
    label(dest,520,153,59,'#202222',1016,770);
   });
   const s=lane.b-1.21,y=roofAt(s)-.542;
   box(middle,y,s,2.67,.464,.064,m.ink);
   plate(middle,y,s+.035,2.61,.415,sign,Math.PI);
   for(const a of [-1,1])tube(middle+a*.98,y+.229,s,middle+a*.98,roofAt(s)+.018,s,.024,m.dull);
   const exit=decal('harvard-ramp-exits',986,182,({fill,label})=>{
    fill('#262928',0,0,986,182);fill('#f4cb42',17,17,103,148);label('↑',69,85,122,'#202323',92,720);
    label('Elevators  ·  Harvard Square  ·  Busways',553,89,49,'#f0eee7',840,690);
   });
   plate(middle,y,s-.035,2.61,.415,exit,0);
   const notices=decal('harvard-ramp-guide',552,708,({fill,label,ctx})=>{
    fill('#d3d0c4',0,0,552,708);fill('#a7313d',16,16,520,107);
    label('HARVARD',276,69,69,'#fff8eb',489,725);
    fill('#ece5d2',16,126,520,449);fill('#cec9b6',16,579,520,111);
    ctx.strokeStyle='#99927f';ctx.lineWidth=8;
    for(const [x,y,z,t]of [[42,414,493,242],[191,191,352,559],[18,505,513,330],[421,140,495,501]]){
     ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(z,t);ctx.stroke();
    }
    ctx.strokeStyle='#9f3945';ctx.lineWidth=17;ctx.beginPath();
    ctx.moveTo(66,548);ctx.bezierCurveTo(245,474,395,351,486,211);ctx.stroke();
    ctx.fillStyle='#f6eddc';ctx.beginPath();ctx.arc(311,404,22,0,Math.PI*2);ctx.fill();
    label('HARVARD SQUARE',276,621,45,'#333735',470,740);
    label('CAMBRIDGE COMMON  ·  BUSWAYS',276,662,26,'#514c43',495);
   });
   const caution=decal('harvard-ramp-handrail',442,344,({fill,label})=>{
    fill('#e7e1d1',0,0,442,344);fill('#caa345',9,9,424,111);
    label('CAUTION',221,66,63,'#22231e',399,750);
    label('USE HANDRAIL',221,209,58,'#292a27',403,730);
    label('Keep the walkway clear',221,273,27,'#5b513e',397,530);
   });
   for(const [s,w,h,mt]of [[lane.a+6.27,.352,.274,caution],[lane.a+16.70,.616,.800,notices],[lane.b-10.29,.352,.270,caution]]){
    const y=lane.floor(s)+1.65;
    box(out-side*.022,y,s,.061,h+.026,w+.028,m.dull);
    plate(out-side*.054,y,s,w,h,mt,-side*Math.PI*.5);
   }
   const from=lane.a+1.23;
   const h=lane.floor(from)+2.621;
   box(middle,h,from,2.42,.427,.064,m.ink);
   plate(middle,h,from-.035,2.37,.379,exit,0);
   plate(middle,h,from+.035,2.37,.379,sign,Math.PI);
   for(const side of [-1,1])tube(middle+side*.921,h+.21,from,middle+side*.921,roofAt(from),from,.017,m.dull);
  }
 }
 const close=r.hall;
 // Local pools of color in addition to the white diffuser faces themselves.
 // Four lights at high detail, two in balanced and none in low detail.
 // The ramps still retain the shared scene's hemisphere light.
 if(k.scene&&k.quality!=='low'){
  for(const [lane,s]of k.quality==='high'?[[upper,8.3],[lower,14.7],[upper,30.5],[lower,34.9]]:[[upper,12.7],[lower,29.9]]){
   const light=new PointLight(lane.upper?0xfff2d8:0xe9f3ff,27,12.2,2);
   light.position.set(lane.x,Math.min(roofAt(s)-.18,lane.floor(s)+3.42),-s);
   k.scene.add(light);
  }
 }
 // Shared ceiling: denser coffers than the hall. Cross-pieces, linings
 // and a diffuser face are distinct despite batched hardware.
 steps(upper.a,close,.69,(a,b,i)=>{
  const s=(a+b)*.5,Y=roofAt(s),cast=m.ceiling;
  quad(cast,[[r.left-.02,roofAt(a),a],[r.right+.02,roofAt(a),a],
   [r.right+.02,roofAt(b),b],[r.left-.02,roofAt(b),b]],
   [[r.left,a],[r.right,a],[r.right,b],[r.left,b]],[.71,.71,.83,.85]);
  box(0,Y-.033,s,r.right-r.left-.275,.031,b-a-.102,m.lead);
  box(0,Y-.045,a,r.right-r.left+.045,.124,.118,cast);
  for(const x of [-2.72,-.83,.83,2.72]){
   box(x,Y-.062,s,.59,.046,.369,m.lead);
   box(x,Y-.088,s,.537,.017,.317,m.tubeCool);
   if(k.quality!=='low')for(let f=-1;f<=1;f++)
    box(x+f*.147,Y-.100,s,.008,.004,.317,m.silver);
  }
  if(i%7===2){
   for(const x of [-3.34,3.36])box(x,Y-.128,s,.352,.058,.49,m.dull);
  }
 });
 const endTop=upperAt(close);
 box(0,endTop+.496,close-.09,r.divider*2+.319,1.008,.189,red);
 box(0,endTop+1.008,close-.095,r.divider*2+.361,.031,.198,cap);
 return {upper:upper.b-upper.a,lower:lower.b-lower.a,width:2*r.half};
}
