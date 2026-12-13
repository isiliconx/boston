import * as T from 'three';
import {beltHeight} from './porter-flight.js';

// New, hand-plotted illustration. Porter's stepped ceiling has a railroad
// graphic: let one locomotive, its tender and a passenger carriage read
// across the two faces of successive folds, not as flat wallpaper.
// A downward gaze sees the metal edges; look up from the belt for the train.
function locomotive(k){
 const w=k.quality==='low'?1536:3072;
 const mural=k.decal('porter-locomotive',w,w/6,({ctx:g})=>{
  g.scale(w/3072,w/3072);g.lineJoin='round';g.lineCap='round';
  const blue='#4e8194',cream='#e1ceaa',dark='#426c7b';
  const sky=g.createLinearGradient(0,0,0,512);
  sky.addColorStop(0,'#396976');sky.addColorStop(.53,'#57899a');sky.addColorStop(1,'#527e91');
  g.fillStyle=sky;g.fillRect(0,0,3072,512);
  const path=(fill,d)=>{g.fillStyle=fill;g.fill(new Path2D(d))};
  const line=(stroke,width,d)=>{g.strokeStyle=stroke;g.lineWidth=width;g.stroke(new Path2D(d))};
  const dot=(x,y,r,c=cream)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fill()};
  const rect=(x,y,a,b,c=cream)=>{g.fillStyle=c;g.fillRect(x,y,a,b)};
  function wheel(x,y,r){
   dot(x,y,r);dot(x,y,.834*r,dark);
   for(let j=0;j<6;j++){
    const u=Math.cos(j*Math.PI/6)*r*.864,v=Math.sin(j*Math.PI/6)*r*.864;
    line(cream,Math.max(r*.089,6),'M'+(x-u)+' '+(y-v)+'L'+(x+u)+' '+(y+v));
   }
   dot(x,y,r*.265);dot(x,y,r*.12,blue);
  }
  rect(0,453,3072,10);rect(0,480,3072,4);
  for(let j=0;j<45;j++)rect(j*70,474,39,17);
  // A short coach and tender.
  path(cream,'M-35 147H886L943 186H-35ZM30 193H904V346H30Z');
  for(let j=0;j<11;j++)rect(56+76*j,205,51,85,dark);
  rect(0,315,929,8,dark);rect(0,350,2166,19);
  for(const x of [126,231,683,788,1096,1194,1397,1495])wheel(x,407,41);
  path(cream,'M996 198H1260L1312 236H1566V341H996ZM1021 185V163L1077 148L1102 154L1147 125L1207 163L1225 185Z');
  rect(1023,262,506,61,dark);rect(1093,288,364,9);
  // Cab, domes, boiler, stack and pilot. Negative space opens into the
  // outboard face of the next fold as the camera moves along the slope.
  path(cream,'M1605 102H1974L2002 131H1586ZM1641 140H1948V340H1641Z');
  rect(1662,156,102,102,dark);rect(1791,156,121,102,dark);
  path(cream,'M1945 214H2657L2680 228V319L2654 333H1945ZM1981 213V152Q2016 112 2054 152V213ZM2179 213V145H2262V213ZM2454 211V158L2408 88H2574L2524 158V211ZM2396 73H2587V89H2396Z');
  line(dark,13,'M1994 250H2593M2040 283H2533');
  for(const x of [2130,2332,2555,2630])rect(x,214,15,115,dark);
  rect(1942,341,820,24);rect(2670,251,88,54);dot(2772,275,33);dot(2772,275,20,dark);
  path(cream,'M2763 351L2937 440H2783Z');
  for(let j=0;j<4;j++)rect(2790+j*26,395+j*12,9,56-j*12,dark);
  for(const x of [1713,1913,2113,2313])wheel(x,354,94);
  for(const x of [2524,2641])wheel(x,399,49);
  line(cream,18,'M1680 378L2323 378L2478 342');
  // Strands of steam drift back above the boiler.
  line(cream,12,'M2498 41C2321 92 2243 -29 1927 45S1638 19 1528 43');
  line(cream,6,'M2448 27C2250 64 2196 -4 2069 16');
  for(let i=0;i<32;i++){
   const u=i*96;
   g.fillStyle='rgba(24,30,33,.061)';g.fillRect(u,0,3,512);
   dot(u+13,18,2.4,'#a1a69c');dot(u+13,494,2.4,'#a1a69c');
  }
 });
 if(mural!==k.m.ink)mural.side=T.DoubleSide;
 return mural;
}

export function foldedCeiling(k,p){
 const {shaft:sh,half:w,ceiling:h}=p,{s0:a,s1:b,wall:x,y0,y1}=sh;
 const {box,m,quad,horizontal,beam}=k,graphic=locomotive(k),n=Math.ceil((b-a)/.535);
 const rise=(y1-y0)/n,ds=(b-a)/n,L=x+.214,R=-w-.082;
 const angle=Math.atan2(y1-y0,b-a);
 for(let j=0;j<n;j++){
  const s=a+j*ds,t=s+ds,y=y0+j*rise+h-.302,z=y+rise;
  const u=j/n,v=u+.69/n,end=(j+1)/n;
  quad(graphic,[[L,y,s],[R,y,s],[R,y,t],[L,y,t]],[[u,0],[u,1],[v,1],[v,0]]);
  quad(graphic,[[L,y,t],[R,y,t],[R,z,t],[L,z,t]],[[v,0],[v,1],[end,1],[end,0]]);
  box((L+R)*.5,y-.003,t,R-L,.015,.016,m.blackSteel);
  box(R,y+rise*.5,t,.018,rise,.02,m.steam);
  box(R,y,s+ds*.5,.018,.017,ds,m.dull);
  if(j%6===2)box(L+.027,y+.06,t-.15,.085,.17,.227,m.dull);
 }
 // The adjacent ceiling runs straight above the stair landings. A reflected
 // strip and thin expansion joints give one unbroken vanishing point.
 const C=y0+h-.105,D=y1+h-.105;
 horizontal(m.lid,a,b,R,w,C,D);
 for(const x of [R+.061,w-.089]){
  beam(x,C-.05,a,x,D-.05,b,.083,.082,m.blackSteel);
  beam(x,C-.091,a,x,D-.091,b,.043,.035,m.tubeCool);
 }
 for(let j=1;j<n;j++){
  const s=a+j*ds,y=C+j*rise;
  box((R+w)*.5,y-.002,s,w-R,.009,.011,m.dull,k.tilt(angle,0,0));
 }
 // Provide a visible ceiling behind the folded panels at the ends only.
 horizontal(m.ceiling,a,b,x,R,C+.06,D+.06);
}

// A few original, palm-sized bronze lost-and-found gloves on fixed
// metalwork. Each is built on the local incline. No image, scan or traced
// outline. Cuff, seams and folded fingertips are separate from the handrail.
export function castGloves(k,p){
 const {dot,box,tube,m,tilt}=k,sh=p.shaft;
 const slope=Math.atan((sh.y1-sh.y0)/(sh.s1-sh.s0-.695));
 const C=Math.cos(slope),S=Math.sin(slope);
 for(const [t,d,side,roll] of [[.13,1,1,.028],[.332,2,-1,-.176],[.594,1,-1,.146],[.834,2,1,-.084]]){
  const s=sh.s0+t*(sh.s1-sh.s0),x=sh.curb-1.26*d,y=beltHeight(sh,s)+.847;
  const yaw=Math.cos(roll),sway=Math.sin(roll);
  const point=(u,v,h)=>{
   const along=(v*yaw-u*sway)*side;
   return [x+u*yaw+v*sway,y+along*S+h*C,s+along*C-h*S];
  };
  const rod=(a,b,r,mat)=>tube(...point(...a),...point(...b),r,mat);
  const blob=(a,rx,ry,rz,mat)=>dot(...point(...a),rx,ry,rz,mat);
  const bronze=m.cast,edge=m.patina;
  box(...point(0,-.063,.016),.108,.027,.057,bronze,tilt(slope,roll*side,0));
  rod([-.051,-.086,.03],[.051,-.086,.03],.005,edge);
  rod([-.048,-.075,.03],[.048,-.075,.03],.002,edge);
  for(let j=0;j<5;j++)
   blob([0,-.04+j*.018,.023],.057,.023,.022,bronze);
  for(let j=0;j<4;j++){
   const u=(j-1.5)*.025,v=[.109,.118,.112,.088][j];
   const bend=[u,.064,.027],end=[u*1.22,v,.018];
   rod([u,.026,.024],bend,.014,bronze);
   rod(bend,end,.012,bronze);blob(end,.012,.013,.012,edge);
   rod([u-.002,.046,.038],[u-.002,.06,.039],.0016,edge);
  }
  rod([-.034,-.02,.028],[-.065,.006,.043],.016,bronze);
  rod([-.065,.006,.043],[-.068,.05,.029],.014,bronze);
  blob([-.068,.05,.029],.014,.012,.014,edge);
  rod([-.039,-.05,.039],[.037,-.043,.044],.0026,edge);
 }
}
