// Church exterior reconstructed from the visitor guide, public pictures,
// and Boston roof-break records 27556, 31298, 31299. Coordinates in the
// Boylston-aligned district grid, in metres.
export function oldSouthChurch(h){
 const {K,facade,finish,mat,materialBrick,medallion,gableFace,roofShape,quality}=h;
 const P=Math.PI;
 const d=quality!=='low';
 const e=finish(0xa38f75,'ashlar',2.23,{base:233,bump:.027}),
  field=[
   finish(0x83715c,'stone',.87,{base:221,bump:.024}),
   finish(0x716858,'stone',.82,{base:229,bump:.019}),
   finish(0x8a7662,'stone',.76,{base:228,bump:.022})
  ],
  rose=finish(0xa37b65,'stone',.79,{base:229,bump:.020}),
  pale=finish(0xc0aa86,'stone',1.01,{base:233,bump:.017}),
  brown=finish(0x765b47,'stone',.83,{base:224,bump:.023}),
  slate=finish(0x555555,'brick',1.08,{base:217,bump:.018}),
  redSlate=finish(0x663f3a,'brick',.94,{base:221,bump:.017}),
  copper=finish(0x538477,'stone',.81,{base:210,bump:.016,roughness:.59}),
  oxide=finish(0x5c634d,'stone',.71,{base:224,bump:.015,roughness:.66}),
  oak=mat(0x312520,.69,.12),iron=mat(0x342d27,.54,.38),
  ledge=finish(0x756347,'stone',.96,{base:229,bump:.014}),
  glass=[0x263b39,0x38464b,0x4a4033,0x35463c,0x415052].map(c=>mat(c,.37,.24));
 const point=(q,r,sp,ht)=>{
  q.moveTo(-r,0);q.lineTo(r,0);q.lineTo(r,sp);
  q.quadraticCurveTo(r*.96,sp+ht*.535,0,sp+ht);
  q.quadraticCurveTo(-r*.96,sp+ht*.535,-r,sp);q.closePath();
 };
 function gothic(A,x,y,z,w,sp,ht,m,depth=.29,feature=0){
  const r=w*.5,frame=.16+.06*feature,p=new K.Shape(),empty=new K.Path();
  point(p,r+frame,sp+.035,ht+frame*1.15);point(empty,r,sp,ht);
  const foot=.034;
  for(const curve of empty.curves){for(const key of ['v0','v1','v2','v3'])if(curve[key])curve[key].y+=foot;}
  // Step the surround outside the actual glazing plane, not over it.
  p.holes.push(empty);
  A.shape(new K.ExtrudeGeometry(p,{depth,bevelEnabled:false,curveSegments:7}),rose,x,y-.028,z);
  const cavity=new K.Shape();point(cavity,r,sp,ht);
  A.shape(new K.ExtrudeGeometry(cavity,{depth:.052,bevelEnabled:false,curveSegments:7}),m,x,y,z+.031);
  // Segmented pale/russet voussoirs follow the twin pointed curves.
  if(d||y<12)for(const s of [-1,1]){
   const bands=feature?7:5;
   for(let j=0;j<bands;j++){
    const t0=j/bands,t1=(j+1)/bands;
    const at=(t,rr,extra)=>[x+s*rr*(1-t*t),y+sp+(ht+extra)*t,z+depth];
    const a=at(t0,r+.117,.105),b=at(t1,r+.117,.105);
    A.r(a,b,feature?.081:.055,j%2?pale:brown,7);
   }
   A.b(x+s*(r+.103),y+sp*.50,z+.16,.154,sp,.232,brown);
  }
  A.b(x,y-.075,z+.166,w+.471,.163,.48,ledge);
  if(feature===2){
   for(const s of [-1,1]){
    const a=x+s*r*.50;
    A.b(a,y+sp*.48,z+.227,r*.86,sp*.88,.091,iron);
    A.b(a,y+sp*.49,z+.278,r*.73,sp*.79,.035,oak);
    A.b(a,y+sp*.51,z+.31,r*.65,.06,.04,ledge);
    A.r([x+s*.112,y+1.12,z+.36],[x+s*.112,y+1.32,z+.36],.023,pale,7);
   }
  }else{
   const bars=feature?2:1;
   for(let j=1;j<=bars;j++){
    const q=-r+j*w/(bars+1),h2=sp+ht*Math.sqrt(1-Math.abs(q/r))*.74;
    A.b(x+q,y+h2*.5,z+.254,.068,h2,.068,iron);
   }
   for(const a of [.29,.59,.816])A.b(x,y+sp*a,z+.239,w-.02,.057,.06,iron);
   if(feature)medallion(A,x,y+sp+ht*.38,z+.212,r*.356,pale,m,6);
   for(const s of [-1,1])if(feature){
    A.r([x,y+sp+ht*.17,z+.264],[x+s*r*.76,y+sp*.87,z+.264],.037,pale,6);
   }
  }
 }
 // Faceted sheets and repeating black-red slate courses. Runs are low
 // polygons; the panel profiles and ridge remain real 3D.
 function slateRoof(A,w,d,y,rise,x=0,z=0){
  roofShape(A,w,d,y,rise,slate,x,z);
  const half=w*.5,run=Math.hypot(half,rise),ny=half/run,nx=rise/run;
  let m=0;
  for(const s of [-1,1])for(const [at,wide]of [[.15,.055],[.33,.069],[.562,.035],[.739,.081],[.9,.035]]){
   const t=at+wide*.5,ox=x+s*(half*(1-t)+nx*.016),oy=y+rise*t+ny*.016;
   A.shape(new K.PlaneGeometry(run*wide,d+.056,1,1).rotateX(-P/2).rotateZ(-s*Math.atan2(rise,half)),m++%5===0?rose:redSlate,ox,oy,z);
  }
 }
 function decoratedWall(A,w,H,kind,showX=null,baseZ=0){
  const side=kind===1,limit=w*.495;
  A.b(0,.33,baseZ+.087,w+.18,.66,.356,ledge);
  A.b(0,.714,baseZ+.164,w+.22,.101,.498,brown);
  materialBrick(A,-limit,limit,0,Math.min(H,15.4),baseZ+.024,field,35+kind,.487);
  for(const [y,T] of [[1.27,.129],[5.92,.192],[6.17,.082],[8.16,.095],[12.94,.129],[15.17,.128],[17.39,.276],[18.61,.104]]){
   if(y>=H)continue;
   A.b(0,y,baseZ+.103,w+.013,T,.267,y===8.16||y===17.39?rose:pale);
   if(y===6.17||y===17.39)A.b(0,y+.11,baseZ+.088,w,.083,.32,brown);
  }
  for(let j=-(side?2:4);j<=(side?2:4);j++){
   const x=j*(side?4.76:5.19);if(Math.abs(x)>limit-.4||showX!==null&&Math.abs(x-showX)<6.2)continue;
   A.b(x+2.12,H*.5,baseZ+.116,.379,H,.349,rose);
   A.b(x+2.12,7.718,baseZ+.274,.533,.315,.434,brown);
   if(side&&j===0){
    A.b(x,2.83,baseZ+.34,5.28,5.63,.687,e);
    A.b(x,.82,baseZ+.6,5.57,.202,.83,pale);
    gothic(A,x,1.05,baseZ+.617,3.55,3.33,1.47,oak,.43,2);
    for(let n=0;n<3;n++)A.b(x,.107+n*.15,baseZ+1.13-n*.17,4.093,.142,1.37-n*.20,ledge);
   }else gothic(A,x,1.43,baseZ+.193,side?2.63:2.34,2.11,1.13,glass[(j+8)%5],.284,1);
   gothic(A,x,8.41,baseZ+.173,side?2.98:2.75,3.32,1.56,glass[(j+10)%5],.28,1);
  }
  for(let i=-limit+.19;i<limit;i+=1.36){
   A.b(i,H-.235,baseZ+.233,.283,.246,.388,pale);
   A.b(i,H-.267,baseZ+.358,.129,.313,.279,brown);
  }
 }
 const nave=facade(12.31,0,-28.87,.045),back=facade(13.36,0,-55.33,P+.043),
  east=facade(46.64,0,-43.47,P/2+.047),west=facade(-13.11,0,-43.41,-P/2+.045);
 nave.b(0,9.24,-13.41,51.21,18.48,26.80,e);
 nave.b(28.12,7.98,-14.1,12.37,16.05,26.41,e);
 decoratedWall(nave,50.90,18.52,0,12.1);decoratedWall(back,51.05,18.45,2,8.3);
 decoratedWall(east,25.32,16.07,1,1.1);decoratedWall(west,26.78,18.48,1);
 const main=facade(11.1,0,-43.65,P/2+.046);
 slateRoof(main,29.08,50.46,18.15,10.47,0,-1.22);
 // Lower cross-gables break both ends of the roof, including the visible
 // Dartmouth end; gable ends are stone, not exposed solid slate triangles.
 const cross=facade(24.05,0,-42.59,.047);
 slateRoof(cross,22.85,30.37,15.56,12.39,0,-.11);
 const largeRose=(A,x,y,z,r)=>{
  A.shape(new K.CircleGeometry(r,26),glass[0],x,y,z-.058);
  for(const [rr,dn]of [[r,1],[r*.879,.64],[r*.196,.53]]){
   for(let i=0;i<32;i++){
    const a=i*P/16,b=(i+1)*P/16;
    A.r([x+rr*Math.cos(a),y+rr*Math.sin(a),z],[x+rr*Math.cos(b),y+rr*Math.sin(b),z],r*.042*dn,pale,6);
   }
  }
  for(let j=0;j<8;j++){
   const t=j*P/4,r0=r*.295,X=x+Math.sin(t)*r*.546,Y=y+Math.cos(t)*r*.546;
   A.shape(new K.CircleGeometry(r0,14),glass[j%glass.length],X,Y,z+.017);
   for(let i=0;i<13;i++){
    const a=i*2*P/13,b=(i+1)*2*P/13;
    A.r([X+r0*Math.cos(a),Y+r0*Math.sin(a),z+.032],[X+r0*Math.cos(b),Y+r0*Math.sin(b),z+.032],r*.026,rose,6);
   }
  }
 };
 for(const [F,x,y,z,w,H,glassY] of [
  [nave,11.71,15.56,2.41,22.82,12.39,7.22],
  [east,.81,15.6,.365,22.19,10.21,5.63],
  [west,0,18.37,.12,26.73,9.25,9.13],
  [back,9.1,15.49,.11,22.55,11.81,7.4]
 ]){
  if(F===nave){
   F.b(x,y*.50,z*.5,w,y,z+0.035,e);
   materialBrick(F,x-w*.495,x+w*.495,0,y,z+.025,field,59,.485);
   for(const [by,t] of [[.83,.141],[5.31,.175],[6.99,.179],[11.7,.091],[15.41,.183]])F.b(x,by,z+.153,w+.062,t,.284,by>5.4?pale:rose);
  }
  gableFace(F,x,y,z-.104,w,H,e,.239);
  // Tall pointed recess collects the lower lancets and upper wheel.
  const rWide=w*.25;
  gothic(F,x,glassY,z+.105,2*rWide,6.12,6.91,e,.268,0);
  for(let j=-2;j<=2;j++){
   const height=4.87+(.8-Math.abs(j)*.43),q=x+j*rWide*.358;
   gothic(F,q,glassY+.17,z+.41,rWide*.31,height,1.24,glass[(j+8)%glass.length],.195,0);
   F.b(q+rWide*.177,glassY+2.63,z+.522,.126,5.15,.24,pale);
  }
  largeRose(F,x,glassY+8.45,z+.58,rWide*.576);
  const tierY=.34+y;
  for(const q of [-1,1]){
   F.r([x+q*w*.50,y,z+.22],[x,y+H,z+.22],.141,pale,8);
   F.r([x+q*w*.489,tierY,z+.315],[x,y+H+.338,z+.315],.101,ledge,8);
   const bx=x+q*w*.466;
   F.b(bx,y-2.01,z+.359,.611,4.26,.711,rose);
   F.b(bx,y-.501,z+.439,.742,.171,.832,pale);
   F.cyl(bx,y+.615,z+.413,.216,.374,1.23,brown,7);
   F.cyl(bx,y+1.83,z+.413,.035,.229,1.26,rose,7);
   if(d)for(let j=1;j<13;j++){
    const f=j/13,X=x+q*w*.48*(1.-f),Y=y+H*f+.20;
    const rr=.242;
    F.r([X-rr,Y-.309,z+.255],[X+rr,Y+.306,z+.255],.061,pale,6);
    F.r([X+rr,Y-.116,z+.261],[X-rr,Y+.119,z+.261],.051,rose,6);
   }
  }
  F.r([x,y+H,z+.135],[x,y+H+.69,z+.135],.064,iron,8);
  F.r([x-.23,y+H+.43,z+.135],[x+.23,y+H+.43,z+.135],.048,iron,8);
 }
 // Photo-matched small porch gables at the corner, in front of the high
 // sanctuary walls. The opening darkens further back against oak doors.
 const Access=facade(...nave.p(0,0,1.64),.045);
 for(const [x,w] of [[22.40,4.82],[27.57,4.45]]){
  const sy=5.68;
  gableFace(Access,x,sy,1.25,w,2.60,rose,.41);
  gableFace(Access,x,sy+.11,-.49,w,2.57,e,1.68);
  for(const q of [-1,1]){
   Access.r([x+q*w*.50,sy,1.654],[x,sy+2.6,1.654],.095,pale,8);
   Access.b(x+q*w*.441,2.818,1.42,.492,5.64,.62,rose);
   Access.b(x+q*w*.441,2.701,1.755,.607,.20,.73,pale);
  }
  Access.b(x,2.78,.516,w,5.56,.24,e);
  gothic(Access,x,.424,.802,w*.84,3.56,1.53,oak,.895,2);
  medallion(Access,x,sy+.87,1.718,.398,pale,glass[1],8);
 }
 const lantern=facade(24.05,0,-42.59,.045);
 const baseY=25.95;
 lantern.cyl(0,baseY+.26,0,5.09,4.83,.71,oxide,8);
 lantern.cyl(0,baseY+2.31,0,4.72,5.05,3.54,copper,8);
 for(let j=0;j<8;j++){
  const theta=P/8+j*P/4,
   F=facade(...lantern.p(Math.sin(theta)*4.504,0,Math.cos(theta)*4.504),theta+.045);
  F.b(0,baseY+2.41,.165,3.46,2.76,.39,rose);
  gothic(F,0,baseY+.82,.354,2.17,2.02,1.94,glass[3],.176,1);
  for(const x of [-1.45,1.45]){
   F.cyl(x,baseY+3.36,.353,.104,.174,5.9,copper,8);
   F.cyl(x,baseY+6.6,.353,.012,.135,.74,oxide,8);
  }
  F.b(0,baseY+3.745,.261,3.64,.151,.47,rose);
 }
 const profile=[[4.87,0],[5.29,.24],[5.43,.73],[5.16,1.39],[4.58,2.05],[3.58,2.83],[2.34,3.79],[1.51,4.77],[1.18,5.62],[1.20,6.32],[.89,6.93],[.33,7.50],[.11,7.92]];
 lantern.shape(new K.LatheGeometry(profile.map(([r,y])=>new K.Vector2(r,y)),d?32:16),copper,0,baseY+4.10,0);
 for(let n=0;n<12;n++){
  const angle=n*P/6,c=Math.cos(angle),s=Math.sin(angle);
  for(let i=1;i<profile.length;i++){
   const [r,y]=profile[i],p=profile[i-1];
   lantern.r([s*p[0],baseY+4.10+p[1],c*p[0]],[s*r,baseY+4.10+y,c*r],.039,n%3?oxide:rose,6);
  }
 }
 lantern.cyl(0,baseY+12.13,0,.13,.23,.24,iron,9);
 lantern.r([0,baseY+12.21,0],[0,baseY+13.13,0],.057,iron,8);
 lantern.r([-.24,baseY+12.84,0],[.24,baseY+12.84,0],.041,iron,7);
 // Campanile rebuilt in 1937; 221 ft per church's docent guide.
 const towerU=-8.21,towerV=-36.19,T=facade(towerU,0,towerV,.044);
 T.b(0,24.97,0,10.59,49.95,10.54,e);
 for(const angle of [.044,P/2+.044,P+.044,-P/2+.044]){
  const F=facade(towerU+Math.sin(angle)*5.273,0,towerV+Math.cos(angle)*5.273,angle);
  materialBrick(F,-5.21,5.21,0,49.6,0,field,97,.59);
  for(const [y,t] of [[1.09,.138],[6.47,.18],[10.98,.21],[16.63,.31],[22.33,.22],[27.64,.19],[31.73,.24],[37.77,.24],[39.56,.17],[45.91,.19],[48.23,.341],[49.67,.579]]){
   F.b(0,y,.148,10.65,t,.34,y>47?pale:rose);
   F.b(0,y+t*.62,.194,10.69,.087,.415,brown);
  }
  for(const x of [-4.75,4.75]){
   F.b(x,25.36,.091,.389,49.87,.231,brown);
   F.b(x,25.36,.202,.082,49.87,.167,pale);
  }
  for(const [y,hr] of [[2.1,2.62],[11.42,2.24],[17.45,2.51],[23.52,2.45],[40.13,4.21]]){
   for(const x of [-2.625,0,2.625])gothic(F,x,y,.205,y>39?1.71:1.18,hr,y>39?1.28:.642,glass[0],.256,y>39?1:0);
  }
  if(Math.abs(angle-.044)<.02)gothic(F,0,.61,.232,3.58,3.261,1.65,oak,.388,2);
  const clock=mat(0x2f302b,.53,.16);
  medallion(F,0,34.655,.24,1.396,pale,clock,12);
  F.r([0,34.655,.48],[.19,35.52,.48],.040,pale,7);
  F.r([0,34.655,.48],[-.695,34.91,.48],.036,pale,7);
  for(let j=-5;j<=5;j++){
   const x=j*.862;
   F.b(x,47.912,.281,.35,.59,.480,brown);
   F.b(x,48.137,.446,.24,.18,.323,pale);
  }
 }
 const top=[[5.586,49.68],[5.82,50.13],[5.83,50.91],[5.12,51.05],[5.00,52.54],[4.39,53.6],[3.75,55.39],[3.10,57.21],[2.46,59.28],[1.77,61.36],[1.19,63.21],[.57,65.28],[.21,66.56]];
 const cap=new K.LatheGeometry(top.map(([r,y])=>new K.Vector2(r,y)),8);
 cap.rotateY(P/8);T.shape(cap,copper,0,0,0);
 for(let j=0;j<8;j++){
  const a=P/8+j*P/4,c=Math.cos(a),s=Math.sin(a);
  for(let k=1;k<top.length;k++){
   const [r,y]=top[k],p=top[k-1];
   T.r([p[0]*c,p[1],p[0]*s],[r*c,y,r*s],.059,j%3?oxide:rose,6);
  }
 }
 T.r([0,66.58,0],[0,67.38,0],.06,iron,9);
 T.r([-.291,67.12,0],[.291,67.12,0],.042,iron,8);
}
