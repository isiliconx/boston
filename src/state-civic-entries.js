import * as T from 'three';
import {landmarkKit,disposeDistrict} from './landmark-kit.js';
import {statePathways} from './state-pathways.js';

const source=statePathways();
const steps=id=>[...source.adjacency.values()].flat().find(e=>e.id===id).risers;
const fresh=(id)=>source.nodes.get(id).position;
export const STATE_CIVIC_PORTALS=Object.freeze({
 washingtonMall:Object.freeze({id:'door-state-cityhall',at:fresh('door-state-cityhall'),down:Math.PI,
  reach:6.63,width:1.63,riserCount:Math.abs(steps('state-129')),style:'outdoor brick stair under building overhang'}),
 exchange:Object.freeze({id:'door-state-exchange',at:fresh('door-state-exchange'),down:Math.PI,
  reach:5.36,width:1.56,riserCount:Math.abs(steps('state-221')),lift:'975',style:'glazed recessed building slot'})
});
// Two unrelated as-built details from the Washington Mall and Exchange
// photographs. These are isolated profiles/art, not gameplay access.
export function makeStateCivicEntry(label,{quality='medium',withContext=true}={}){
 const p=STATE_CIVIC_PORTALS[label];
 if(!p)throw Error('Unknown research entry '+label);
 const k=landmarkKit(label==='exchange'?'Exchange Place 53 State':'28 State Washington Mall',quality),{group,box,rod,cyl,slab,mat}=k;

 const brick=[
  mat(0x77574b,.95),mat(0x815e4e,.94),mat(0x876451,.92),mat(0x795646,.96),mat(0x876d60,.95),mat(0x8a6959,.94)
 ];
 const granite=mat(0x9a8b81,.84),gray=mat(0x676b69,.87),stone=mat(0x868384,.87),jamb=mat(0x454c4c,.55,.34);
 const stainless=mat(0xa6adaa,.44,.60),dark=mat(0x252e2c,.68,.23),ink=mat(0x2f3a38,.87);
 const glass=new T.MeshPhysicalMaterial({color:0x90a99b,metalness:.17,roughness:.16,transparent:true,side:T.DoubleSide,
  opacity:.39,depthWrite:false,reflectivity:.37});
 const reflection=new T.MeshPhysicalMaterial({color:0x779886,metalness:.24,roughness:.19,transparent:true,
  opacity:.29,depthWrite:false,side:T.DoubleSide,reflectivity:.42});
 const lampGlow=new T.MeshStandardMaterial({color:0xf4e4b7,emissive:0xe9d7a7,emissiveIntensity:2,roughness:.27});
 const rise=.173,hsl=p.width*.5,run=p.reach/p.riserCount,base=-p.riserCount*rise,cut=p.reach;
 const rnd=i=>{const v=Math.sin(i*19.51+19.14)*19752.31;return v-Math.floor(v);};

 function headingSign(a,b,x,y,z,w,h,yaw=Math.PI){
  if(typeof document==='undefined')return;
  const c=document.createElement('canvas');c.width=640;c.height=256;
  const v=c.getContext('2d');v.fillStyle='#dadbcd';v.fillRect(0,0,640,256);
  v.textAlign='center';v.textBaseline='middle';v.fillStyle='#212421';v.font='bold 71px Arial';v.fillText(a,320,67,590);
  for(const [i,[font,color,name]] of [['36px', '#15366a',b],['35px','#bc6826','OL · ALL TRAINS']].entries()){
   const yy=124+i*56;v.fillStyle=color;v.fillRect(40,yy,560,48);v.fillStyle='#f3f1e7';v.font='bold '+font+' Arial';v.fillText(name,320,yy+25);
  }
  const m=new T.MeshBasicMaterial({map:new T.CanvasTexture(c),side:T.DoubleSide});m.map.colorSpace=T.SRGBColorSpace;
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),m);mesh.rotation.y=yaw;mesh.position.set(x,y,z);group.add(mesh);
 }
 // Pavement and slab are authored around the hole, never clipped in
 // screen space. A bare stairwell remains understandable from behind.
 if(label==='washingtonMall'){
  for(let j=-12;j<39;j++)for(let i=-18;i<19;i++){
   const z=j*.194,x=i*.317+(j%2===0?.0:.1585);
   if(Math.abs(x)<hsl+.18&&z>-.04&&z<cut+.55)continue;
   const m=brick[Math.floor(rnd(i+313*j)*brick.length)];
   box(x,-.051,z,.311,.10,.188,m,rnd(i+47*j)*.013-.006);
  }
 }else{
  for(let i=-8;i<9;i++)for(let j=-5;j<12;j++){
   const x=i*.71,z=j*.86;
   if(Math.abs(x)<hsl+.38&&z>-.104&&z<cut+.46)continue;
   box(x,-.089,z,.702,.168,.851,granite);
  }
 }
 for(let i=0;i<p.riserCount;i++){
  const y=-(i+1)*rise,z=(i+.5)*run;
  box(0,y-.084,z,p.width-.019,.168,run+.013,label==='exchange'?granite:gray);
  box(0,y+.004,z-run*.402,p.width-.034,.016,.055,stainless);
  for(let j=0;j<3;j++)box(0,y+.012,z-run*(.26-j*.12),p.width-.080,.004,.006,dark);
  for(const a of [-1,1]){
   const wallHeight=-y;
   box(a*(hsl+.129),y*.5-.059,z,.241,wallHeight+.118,run+.019,label==='exchange'?granite:brick[(i+3)%brick.length]);
   if(label==='washingtonMall')for(let b=0;b<4;b++){
    const yy=y+b*.067;
    if(yy>-.14)continue;
    box(a*(hsl-.002),yy,z,.005,.007,run/1.02,ink);
   }
  }
 }
 // Level landing at the turn, with a visible side passage rather than a
 // black texture at the flight head. Dimensions are illustrative.
 box(0,base-.089,cut+.66,p.width,.168,1.38,gray);
 box(.76,base-.09,cut+1.27,2.73,.17,1.59,gray);
 box(0,base+1.08,cut+1.54,p.width+.19,2.26,.16,ink);
 box(p.width*.56,base+2.197,cut+1.19,1.35,.06,.16,lampGlow);
 for(const a of [-1,1]){
  const x=a*(hsl-.111);
  rod([x,.90,.13],[x,base+.92,cut-.032],.028,stainless,10);
  rod([x,.901,.13],[x,.844,-.53],.026,stainless,10);
  rod([x,.844,-.53],[x,.703,-.64],.026,stainless,10);
  for(let i=.16;i<cut;i+=1.23){
   const y=-i/cut*(-base);
   rod([a*(hsl+.001),y+.61,i],[x,y+.902,i],.015,stainless,7);
  }
 }
 // Actual east-site outdoor guard and blue/orange entrance. No future
 // City Hall accessibility lift unless MBTA marks it built.
 if(label==='washingtonMall'){
  for(const a of [-1,1]){
   box(a*(hsl+.125),.041,cut*.5,.27,.135,cut+.41,stone);
   if(a>0)for(let i=.13;i<cut;i+=.238){
    rod([a*(hsl+.11),.048,i],[a*(hsl+.11),1.074,i],.018,stainless,7);
   }
   if(a>0)rod([a*(hsl+.11),1.084,0],[a*(hsl+.11),1.084,cut],.023,stainless,8);
  }
  const end=[];
  for(let j=0;j<=25;j++){
   const a=-Math.PI/2+j*Math.PI/25;
   end.push([Math.sin(a)*(hsl+.134),cut+Math.cos(a)*.48]);
   if(j)rod([end[j-1][0],.077,end[j-1][1]],[end[j][0],.077,end[j][1]],.094,stone,8);
  }
  if(withContext){
   for(let i=0;i<8;i++){
    const z=.65+i*1.46;
    box(-1.55,2.09,z,.078,4.18,1.45,reflection);
    box(-1.59,2.03,z-.717,.071,4.12,.071,stainless);
   }
   for(const z of [.7,6.35,12])box(2.81,2.25,z,.94,4.51,.92,stone);
   box(.51,4.52,5.67,8.71,.36,13.66,jamb);
   box(-2.79,.032,5.74,2.55,.07,12.28,granite);
  }
  headingSign('STATE','BLUE / ORANGE',2.0,1.632,.67,.91,.38);
 }else{
  for(const h of [-1,1])for(let i=.109;i<cut;i+=.159){
   const x=-hsl-.005,bulge=-.19*Math.max(0,1-i/1.26)**2;
   if(h<0)continue;
   box(x+bulge,.488,i,.019,.98,.157,glass);
   if(Math.round(i/.159)%6===0)cyl(x+bulge,.502,i,.025,.025,1.011,stainless,7);
   if(i+.159<cut)rod([x+bulge,1.003,i],[x-.19*Math.max(0,1-(i+.159)/1.26)**2,1.003,i+.159],.021,stainless,8);
  }
  for(const y of [.18,.68])box(-.56,y,.141,1.17,.014,.034,stainless);
  headingSign('STATE','BL · WONDERLAND',-.55,1.256,.11,1.13,.449);
  // Lift 975 is left of the stair as viewed from Congress; the lobby
  // curtain wall separates enclosed circulation from the outside walk.
  for(const a of [-1,1])box(2.31+a*.67,1.39,-.49,.239,2.78,.222,stainless);
  box(2.31,1.306,-.521,1.11,2.613,.119,stainless);
  box(2.31,1.307,-.598,.025,2.568,.022,dark);
  box(2.47,1.379,-.601,.098,1.37,.014,reflection);
  box(1.54,.915,-.614,.159,.334,.052,brightSteel());
  box(1.541,1.07,-.643,.048,.045,.021,lampGlow);
  headingSign('ELEVATOR','BL · WONDERLAND',2.31,2.76,-.625,1.12,.447);
  for(let i=0;i<12;i++){
   const a=(i+.5)*Math.PI/6,aa=(i+1.5)*Math.PI/6;
   rod([2.31+Math.cos(a)*.271,3.51+Math.sin(a)*.271,-.617],
      [2.31+Math.cos(aa)*.271,3.51+Math.sin(aa)*.271,-.617],.023,stainless,7);
  }
  for(let i=-3;i<=3;i++)box(2.31,3.51+i*.053,-.618,.50-Math.abs(i)*.061,.016,.026,jamb);
  if(withContext){
   for(let i=0;i<6;i++){
    const z=.71+i*1.33;
    box(1.04,2.92,z,.033,5.82,1.315,reflection);
    box(1.071,2.99,z-.657,.055,5.91,.042,stainless);
    for(const y of [1.30,3.22,4.60])box(1.017,y,z-.652,.069,.074,.109,stainless);
   }
   box(2.31,2.57,-.37,2.71,5.13,.21,jamb);
   for(let j=0;j<7;j++)for(let i=-3;i<3;i++){
    box(i*.89,4.64,j*1.39,.878,.087,1.378,stainless);
    if(i===0&&j%2===0)cyl(.401,4.574,j*1.39,.076,.083,.040,lampGlow,10);
   }
   for(const z of [1.49,4.24,6.99])box(-2.52,2.57,z,.147,5.14,.115,jamb);
  }
 }
 function brightSteel(){return mat(0x929c99,.35,.64)}
 k.finish();
 return {root:group,portal:p,visualOnly:true,dispose(){disposeDistrict(group)}};
}
