import * as T from 'three';
import {landmarkKit} from './landmark-kit.js';
import {mapped,print,stateNoise} from './landmark-state-materials.js';

// Cathedral Church of Saint Paul, Tremont Street exterior context only.
// Natural stone and column treatment reference: Episcopal Diocese of
// Massachusetts; front composition: Wikimedia photo dated May 18, 2026.
// Modern artwork and banners intentionally not reproduced. Original scale
// inference; not a survey. Local +z faces Tremont, y=0 at sidewalk.
export const PARK_SAINT_PAUL=Object.freeze({width:19.3,roofY:13.40,front:1.10,back:-9.32,columns:6,surveyed:false});
function rock(rgb,kind){
 const material=new T.MeshStandardMaterial({roughness:kind==='sand'?.84:.90,bumpScale:kind==='sand'?.018:.024});
 if(typeof document==='undefined'){material.color.setRGB(...rgb.map(v=>v/255),T.SRGBColorSpace);return material;}
 const W=512,H=512,can=document.createElement('canvas'),bum=document.createElement('canvas');
 can.width=bum.width=W;can.height=bum.height=H;
 const c=can.getContext('2d'),b=bum.getContext('2d'),a=c.createImageData(W,H),n=b.createImageData(W,H),r=stateNoise(11+rgb[0]*.417);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const i=4*(W*y+x),sand=kind==='sand',u=x/W,v=y/H;
  const swarm=Math.sin(x*.045-y*.014)*Math.cos(y*.038+x*.013);
  const layers=sand?2.83*Math.sin(y*.205+.77*Math.sin(x*.028))+3.51*Math.sin(y*.067+.92*Math.cos(x*.016)):2.1*swarm;
  const jitter=(r()-.5)*(sand?24:42)+(r()<.035?-13:0);
  for(let j=0;j<3;j++){a.data[i+j]=rgb[j]+layers+jitter;n.data[i+j]=135+jitter*.51+layers*.20;}
  a.data[i+3]=n.data[i+3]=255;
 }
 c.putImageData(a,0,0);b.putImageData(n,0,0);material.map=mapped(T,can);material.bumpMap=mapped(T,bum,{color:false});return material;
}
export function makeParkSaintPaul({quality='medium'}={}){
 const k=landmarkKit('Cathedral Church of Saint Paul · Tremont frontage',quality),{group,mat,box,rod,cyl}=k;
 const sand=rock([146,128,109],'sand'),trim=rock([150,135,118],'sand'),cap=rock([164,151,131],'sand');
 const gray=rock([151,147,134],'granite'),gray2=rock([131,129,121],'granite'),greyTrim=rock([164,157,144],'granite');
 const mortar=mat(0x5f5d55,.94),roof=mat(0x656762,.83,.13),deep=mat(0x51575a,.85,.03),
  recess=mat(0x35362f,.89),darkwood=mat(0x32261c,.68),wood=mat(0x4d3b2d,.65,.04),rail=mat(0x383d38,.56,.50),brass=mat(0x957b55,.43,.49),
  glass=mat(0x384445,.28,.31);
 const glow=new T.MeshStandardMaterial({color:0xedddaa,emissive:0xe7ca90,emissiveIntensity:.11,roughness:.51});
 // Stair courses, with monolithic pilaster returns instead of floating
 // frontage. Steps rise into a real concave porch and end at closed doors.
 for(const [y,z,d,w]of [[.053,.408,1.385,19.18],[.167,.058,1.316,18.93],[.278,-.283,1.376,18.66],[.393,-.665,1.359,18.26]]){
  box(0,y,z,w,.108,d,gray2);box(0,y+.054,z+d*.5-.023,w-.13,.022,.053,greyTrim);
  for(let i=-8;i<=8;i++)box(i*1.011,y+.055,z+d*.5-.197,.008,.008,.202,mortar);
 }
 box(0,.434,-2.365,18.25,.119,3.03,gray);
 for(const s of [-1,1]){
  box(s*9.20,.31,-.010,.54,.62,1.83,gray2);
  box(s*9.21,.56,-.282,.57,.14,1.36,greyTrim);
  for(const z of [.229,-.15,-.53])box(s*8.55,.44,z,.063,.016,.24,mortar);
  const xs=s*7.96;
  for(let i=0;i<3;i++){
   const z=.94-i*.54,y=.14+i*.12;
   rod([xs,y,z],[xs,y+.85,z],.023,rail,8);
  }
  rod([xs,1.00,.96],[xs,1.30,-.68],.030,rail,9);
  rod([xs,1.30,-.68],[xs,1.30,-1.10],.030,rail,9);
 }
 box(0,4.26,-7.19,19.15,8.52,4.24,gray2);
 for(const s of [-1,1]){
  box(s*9.33,4.53,-2.47,.718,8.28,4.18,gray);
  for(let j=0;j<17;j++)box(s*9.31,.52+j*.431,-.34,.73,.010,.022,mortar);
 }
 const entrance=[[-5.44,1.21,2.78],[0,2.74,3.65],[5.44,1.21,2.78]];
 for(let row=0;row<19;row++){
  const y=.625+row*.416;
  for(let i=-7;i<7;i++){
   const w=1.327,x=i*w+w*(row%2?.51:.99);
   if(x<-8.92||x>8.92)continue;
   if(entrance.some(([a,b,c])=>Math.abs(x-a)<b/2+.57&&y<.49+c))continue;
   box(x,y,-3.88,w-.017,.401,.39,(row+i+20)%8===0?greyTrim:gray);
  }
 }
 for(const [x,w,h]of entrance){
  box(x,.474+h/2,-3.856,w+.39,h+.015,.27,recess);
  box(x,.476+h/2,-3.707,w,h,.095,darkwood);
  for(const s of [-1,1]){
   box(x+s*(w*.50+.14),.484+h*.5,-3.59,.224,h+.278,.202,greyTrim);
   const off=x+s*w*.245;
   box(off,.62+h*.411,-3.652,w*.419,h*.710,.049,wood);
   for(const q of [.91,h*.59]){
    box(off,.529+q,-3.619,w*.314,h*.26,.041,darkwood);
    box(off,.529+q,-3.596,w*.255,h*.219,.023,wood);
   }
   rod([x+s*.103,1.46,-3.546],[x+s*.103,1.71,-3.546],.022,brass,8);
  }
  box(x,.643+h,-3.59,w+.32,.213,.26,greyTrim);
  box(x,.788+h,-3.63,w+.18,.096,.171,gray2);
  if(x===0){
   box(x,.88+h,-3.69,w*.69,.264,.109,glass);
   for(const d of [-.55,-.27,0,.27,.55])box(x+d,.88+h,-3.616,.019,.291,.082,rail);
  }
 }
 // Parris' six smooth, weathered Ionic shafts. No flutes. The few
 // raised horizontal breaks are only stone joints, not decorative rings.
 const cols=[-8.09,-4.85,-1.61,1.61,4.85,8.09],z=-.42,segments=quality==='low'?16:28;
 for(const x of cols){
  box(x,.542,z,1.34,.127,1.34,cap);
  for(const [y,a,b,h]of [[.641,.579,.610,.112],[.736,.534,.572,.073],[.800,.568,.523,.064],[.889,.534,.575,.117]])
   cyl(x,y,z,a,b,h,trim,segments);
  const levels=[.942,2.02,3.17,4.43,5.66,6.86,7.70,8.035],rad=[.534,.535,.527,.515,.503,.482,.458,.444];
  for(let i=1;i<levels.length;i++){
   const a=levels[i-1],B=levels[i];
   cyl(x,(a+B)*.5,z,rad[i],rad[i-1],B-a-.006,sand,segments);
   if(i<levels.length-1)cyl(x,B,z,rad[i]-.007,rad[i]-.008,.007,mortar,segments);
  }
  for(const [y,a,b,h]of [[8.069,.504,.445,.077],[8.135,.541,.484,.066],[8.223,.604,.533,.112]])
   cyl(x,y,z,a,b,h,trim,segments);
  box(x,8.318,z,1.45,.145,1.037,sand);box(x,8.431,z,1.58,.101,1.135,cap);
  for(const s of [-1,1]){
   const baseX=x+s*.548,cy=8.292,cz=z+.526;
   let prev=null;
   for(let j=0;j<=22;j++){
    const q=j/22,a=q*Math.PI*3.92,r=.178*(1-q*.852);
    const c=[baseX+s*Math.cos(a)*r,cy+Math.sin(a)*r,cz+.054*q];
    if(prev)rod(prev,c,.023,trim,8);prev=c;
   }
  }
  box(x,8.397,z+.544,.753,.076,.061,trim);
 }
 // Deep shadowed porch ceiling with small coffers and recessed lamps.
 box(0,8.56,-2.321,18.61,.149,3.77,gray2);
 for(let x=-8.53;x<9;x+=1.407){
  box(x,8.473,-2.377,.075,.072,3.94,trim);
  for(const z of [-1.09,-2.20,-3.27])box(x+.715,8.482,z,1.43,.069,.081,trim);
  if(Math.floor(x*10)%3===0){cyl(x+.54,8.427,-2.07,.076,.103,.041,brass,12);cyl(x+.54,8.401,-2.07,.054,.072,.024,glow,12);}
 }
 for(const [y,h,z,p]of [[8.61,.181,-.415,cap],[8.898,.414,-.452,trim],[9.144,.083,-.406,cap],[9.548,.714,-.479,sand],
  [9.984,.125,-.34,cap],[10.095,.098,-.278,trim],[10.219,.162,-.256,cap],[10.336,.074,-.188,gray2]]){
  box(0,y,z,19.18+(y>9.95?.10:0),h,1.54,p);
 }
 for(let i=-8;i<=8;i++){
  const x=i*1.04;box(x,9.56,.304,.010,.705,.009,mortar);
 }
 const tri=new T.Shape();tri.moveTo(-9.48,10.35);tri.lineTo(9.48,10.35);tri.lineTo(0,13.02);tri.closePath();
 const plate=new T.Mesh(new T.ShapeGeometry(tri),deep);plate.position.z=.163;group.add(plate);
 for(const s of [-1,1]){
  for(const [dy,dz,r,P]of [[.110,.272,.104,gray2],[.020,.207,.092,cap],[-.109,.315,.062,trim]]){
   const a=[s*9.594,10.382+dy,dz],b=[0,13.190+dy,dz];rod(a,b,r,P,8);
  }
 }
 box(0,10.356,.174,19.24,.101,.312,gray2);
 const roofSh=new T.BufferGeometry();
 roofSh.setAttribute('position',new T.Float32BufferAttribute([-9.61,10.345,.277,0,13.31,.277,0,13.31,-9.32,
  -9.61,10.345,.277,0,13.31,-9.32,-9.61,10.345,-9.32,0,13.31,.277,9.61,10.345,.277,9.61,10.345,-9.32,
  0,13.31,.277,9.61,10.345,-9.32,0,13.31,-9.32],3));
 roofSh.computeVertexNormals();const top=new T.Mesh(roofSh,roof);top.castShadow=true;group.add(top);
 if(typeof document!=='undefined'){
  const name=print(T,1320,156,(g,w,h)=>{
   g.clearRect(0,0,w,h);g.textAlign='center';g.textBaseline='middle';g.font='70px Georgia';g.fillStyle='#373531';
   g.fillText('CATHEDRAL CHURCH OF ST. PAUL',w/2,h*.55,w*.97);
  });
  const a=new T.Mesh(new T.PlaneGeometry(11.45,.49),name);a.position.set(0,5.952,-3.674);group.add(a);
 }
 k.finish();
 return {root:group};
}
