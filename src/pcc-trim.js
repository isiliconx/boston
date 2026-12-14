// Mattapan PCC restoration details studied from the FTA's 3263 photo and
// Jeremiah Cox's Ashmont platform photographs. Drawn here, not traced;
// the dial is a new Mattapan route medallion, not the MBTA/MTA mark.
import {carSideX} from './trainSpec.js';
import {mix,silk} from './trainGeo.js';
import {faceStitch} from './trainExterior.js';

export const PCC_BELT=Object.freeze({seam:1.713,low:1.709,high:1.751,redLow:1.720});
export const PCC_BADGE=Object.freeze({z:-.80,y:1.260,diameter:.626});

export function pccMedallion(c,w,h){
 const X=w/2,Y=h/2;
 const ring=(r,color)=>{
  c.fillStyle=color;c.beginPath();c.arc(X,Y,w*r,0,Math.PI*2);c.fill();
 };
 ring(.490,'#483334');ring(.472,'#d5bd86');ring(.451,'#513c43');
 ring(.377,'#a2875d');ring(.365,'#e2d9ad');ring(.337,'#eac67a');
 const text=(line,y,size,color)=>{
  c.font='700 '+(w*size)+'px Georgia';c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;
  c.fillText(line,X,h*y);
 };
 c.save();c.beginPath();c.arc(X,Y,w*.335,0,Math.PI*2);c.clip();
 const trace=(points,color,width)=>{
  c.strokeStyle=color;c.lineCap='round';c.lineJoin='round';c.lineWidth=width*w;c.beginPath();
  for(const [i,[x,y]] of points.entries()){if(i)c.lineTo(w*x,h*y);else c.moveTo(w*x,h*y);}
  c.stroke();
 };
 trace([[.23,.25],[.34,.31],[.38,.40],[.32,.49],[.38,.56],[.51,.57],[.57,.64],[.70,.72],[.82,.72]],'#849da0',.074);
 trace([[.19,.64],[.31,.59],[.43,.54],[.54,.51],[.60,.47],[.71,.44],[.81,.37]],'#eadfba',.035);
 const route=[[.199,.624],[.286,.580],[.382,.575],[.450,.518],[.520,.494],[.599,.499],[.689,.444],[.802,.397]];
 trace(route,'#93452e',.025);
 for(const [i,[x,y]] of route.entries()){
  c.fillStyle=i===0||i===7?'#51422d':'#9c5a36';c.beginPath();c.arc(w*x,h*y,w*(i===0||i===7?.029:.017),0,Math.PI*2);c.fill();
  c.fillStyle='#f9ecbe';c.beginPath();c.arc(w*x,h*y,w*(i===0||i===7?.019:.010),0,Math.PI*2);c.fill();
 }
 text('BOSTON',.344,.083,'#665133');
 text('1929',.680,.060,'#665133');
 c.restore();
 text('ASHMONT',.106,.082,'#f4dfaa');
 text('MATTAPAN',.897,.082,'#f4dfaa');
}

export function pccSideMarkings(b,m,p,at,s,lo,hi,detail){
 if(hi-lo<.38)return;
 const mark=PCC_BADGE, half=mark.diameter*.5;
 const ins=(z,y,off=.010)=>[s*(carSideX(p,y)+off),y,z];
 if(lo<=mark.z-half-.065&&hi>=mark.z+half+.065){
  const [u0,v0,u1,v1]=at.rects.pccMedallion;
  for(let i=0;i<4;i++){
   const q=i/4,r=(i+1)/4;
   const a=mark.z+s*half*(1-2*q),z=mark.z+s*half*(1-2*r),y0=mark.y-half,y1=mark.y+half;
   b.quad(at.material,ins(a,y0),ins(z,y0),ins(z,y1),ins(a,y1),
    [[mix(u0,u1,q),v0],[mix(u0,u1,r),v0],[mix(u0,u1,r),v1],[mix(u0,u1,q),v1]]);
  }
 }
 const number=s===1?.12:.23,numberY=1.31;
 if(number-.21>=lo&&number+.21<=hi)silk(b,at,'sideSerial',ins(number,numberY,.013),.374,.136,[0,0,-s]);
 if(!detail)return;
 // Fasteners and low seams align to the painted panel breaks; the skirt
 // and stop clearance are still the original dynamic body envelope.
 for(let z=lo+.18;z<hi-.09;z+=1.18){
  for(const y of [p.sill+.255,p.shoulder-.039]){
   const P=ins(z,y,.010),Q=ins(z,y,.014);
   b.rod(m.exteriorGrey,P,Q,.0025,5);
  }
 }
}

export function pccNoseTrim(b,m,p,Z,sign,roofY,front,detail){
 const proj=off=>Object.assign((x,y)=>[x,y,Z(x,y,off)],{resolution:[.16,.29]});
 const sw=carSideX(p,p.shoulder);
 const seam=Array.from({length:21},(_,i)=>{
  const u=-1+i/10;
  return [u*sw,p.shoulder-(p.shoulder-2.682)*(1-Math.abs(u)**2.72)];
 });
 const crown=Array.from({length:19},(_,i)=>{const u=1-i/9;return [sw*u,roofY(p,u)];});
 b.shape(m.roof,[...seam,...crown.slice(1,-1)],[],proj(.019));
 faceStitch(b,m.exteriorDark,proj(.023),seam,.021);
 const belt=PCC_BELT;
 const upper=y=>[[ -carSideX(p,y)*.996,y ],[ carSideX(p,y)*.996,y ]];
 for(const [mat,a,z]of [[m.pccMaroon,belt.low,belt.high],[m.pccMaroonShadow,belt.low,belt.redLow]]){
  const floor=upper(a),ceil=upper(z);
  b.shape(mat,[floor[0],floor[1],ceil[1],ceil[0]],[],proj(mat===m.pccMaroon?.026:.029));
 }
 const bumper=(x,y,r)=>[x,y,Z(x,y,r)];
 for(let j=0;j<24;j++){
  const a=j/24,z=(j+1)/24;
  const half=y=>carSideX(p,y)*.991;
  const point=(u,y,off)=>bumper(mix(-half(y),half(y),u),y,off);
  for(const [y0,y1,offset,mat]of [
   [.556,.708,.067,m.exteriorDark],[.542,.562,.043,m.pccMaroonShadow],
   [.574,.586,.077,m.exteriorGrey],[.615,.627,.081,m.exteriorGrey],[.679,.690,.077,m.exteriorGrey],
  ])b.quad(mat,point(a,y0,offset),point(z,y0,offset),point(z,y1,offset),point(a,y1,offset));
 }
 if(detail){
  for(const x of [-.66,-.49,.49,.66]){
   const y=.63,z=Z(x,y,.084);
   b.rod(m.exteriorGrey,[x,y,z],[x,y,z+sign*.007],.009,7);
  }
  b.round(m.exteriorDark,0,.411,Z(0,.411,.032),.472,.157,.198,.028);
  b.round(m.exteriorOxide,0,.399,Z(0,.399,.115),.213,.101,.075,.02);
  b.box(m.primer,0,.405,Z(0,.405,.155),.116,.052,.017);
  for(const x of [-.218,.218]){
   b.tube(m.exteriorOxide,[[x,.441,Z(x,.441)], [x*.9,.291,Z(x*.9,.291,.055)],[x*.82,.294,Z(x*.82,.294,.118)]],.020,7);
  }
 }
 if(!front)return;
 const y=1.216;
 const wing=[[-.366,y+.115],[.366,y+.115],[.171,y-.051],[.113,y-.090],[-.113,y-.090],[-.171,y-.051]];
 b.shape(m.exteriorDark,wing,[],proj(.039));
 const inside=wing.map(([x,h])=>[x*.97,y+(h-y)*.91+.006]);
 b.shape(m.chrome,inside,[],proj(.045));
 for(const side of [-1,1])for(let i=0;i<3;i++){
  const yy=y+.093-i*.026;
  const xa=side*.117,xb=side*(.318-i*.042);
  faceStitch(b,m.exteriorGrey,proj(.051),[[xa,yy],[xb,yy]],.012);
 }
}

export function pccRoofHardware(b,m,p,Z,front,detail){
 if(!front)return;
 const y=p.H+.012,z=Z(0,p.shoulder-.096)-.110;
 b.round(m.exteriorDark,0,y-.105,z+.095,.236,.137,.258,.045);
 b.tube(m.exteriorDark,[[0,y-.110,z+.113],[0,y-.040,z+.065],[0,y+.041,z+.039]],.051,10);
 b.rod(m.exteriorDark,[0,y+.076,z+.063],[0,y+.089,z-.132],.107,detail?20:13,.103);
 b.rod(m.exteriorGrey,[0,y+.088,z-.127],[0,y+.089,z-.145],.099,detail?18:12);
 b.rod(m.exteriorLens,[0,y+.089,z-.144],[0,y+.091,z-.155],.085,detail?18:12,.081);
 if(detail){
  for(const x of [-.041,0,.043]){
   const r=.065*Math.sqrt(1-(x/.079)**2);
   b.rod(m.silver,[x,y+.090-r,z-.156],[x,y+.090+r,z-.156],.0019,4);
  }
  b.tube(m.rubber,[[.083,y-.005,z+.11],[.115,y-.091,z+.15],[.166,y-.153,z+.22]],.012,6);
 }
}

export function pccRoofVent(b,m,p,detail){
 // Pressed cap tapered in both directions; the pole base and its cable
 // behind the cap retain their independent moving assembly.
 const span=[[-4.72,.15,.036],[-4.51,.42,.136],[-4.15,.59,.194],[-1.12,.59,.194],[-.73,.53,.143],[-.49,.22,.051]];
 const cut=detail?12:8;
 for(let i=0;i<span.length-1;i++){
  const P=(k,q)=>{
   const [z,w,h]=span[k],t=q*Math.PI;
   return [Math.cos(t)*w,p.H-.030+Math.sin(t)*h,z];
  };
  for(let j=0;j<cut;j++){
   const u=j/cut,v=(j+1)/cut;
   b.quad(m.roof,P(i,u),P(i+1,u),P(i+1,v),P(i,v));
  }
 }
 for(const s of [-1,1]){
  b.rod(m.exteriorGrey,[s*.49,p.H-.037,-4.31],[s*.49,p.H-.037,-.91],.024,8);
  if(detail)for(const z of [-3.96,-1.47]){
   b.round(m.exteriorDark,s*.433,p.H+.095,z,.040,.058,.244,.015,0,0,-s*.47);
   for(let i=-3;i<=3;i++)b.box(m.exteriorGrey,s*.45,p.H+.095,z+i*.027,.013,.032,.007,0,0,-s*.44);
  }
 }
 b.tube(m.primer,[[.275,p.H-.061,-.58],[.29,p.H-.037,-.29],[.25,p.H-.029,.59],[.046,p.H+.008,1.14]],.017,7);
}

// The stepwell projects past the PCC's tapered lower skirt. A folding
// door needs a square hinge post, not a frame that thins back into
// the curved sidewall. Close all four returns to the vertical hinge.
export function pccPortal(b,m,p,z,low,top,plane,detail){
 const belt=PCC_BELT;
 for(const side of [-1,1]){
  const at=z+side*p.doorW*.5;
  const skin=y=>[carSideX(p,y)+.004,y,at+side*.054];
  const front=y=>[plane+.014,y,at+side*.013];
  const lip=y=>[plane+.012,y,at-side*.014];
  const inside=y=>[Math.min(plane-.026,carSideX(p,y)-.033),y,at-side*.014];
  const cap=(y,mat)=>b.quad(mat,skin(y),front(y),lip(y),inside(y));
  const heights=[low,p.sill,p.threshold,1.26,1.495,belt.low,belt.redLow,belt.high,p.windowBottom,top];
  for(let i=1;i<heights.length;i++){
   const y0=heights[i-1],y1=heights[i];
   const mat=y1<=belt.low?m.pccOrange:y1<=belt.redLow?m.pccMaroonShadow:y1<=belt.high?m.pccMaroon:m.shell;
   b.quad(mat,skin(y0),skin(y1),front(y1),front(y0));
   b.quad(m.rubber,front(y0),front(y1),lip(y1),lip(y0));
   b.quad(m.exteriorGrey,lip(y0),lip(y1),inside(y1),inside(y0));
  }
  cap(low,m.exteriorDark);cap(top,m.exteriorGrey);
  if(!detail)continue;
  for(const y of [low+.156,1.29,2.49]){
   b.rod(m.exteriorGrey,[plane+.013,y-.04,at],[plane+.013,y+.04,at],.009,6);
   b.rod(m.exteriorDark,[plane+.013,y-.011,at],[plane+.013,y+.011,at],.0105,6);
  }
 }
}
