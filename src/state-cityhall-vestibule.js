import * as T from 'three';
import {landmarkKit,disposeDistrict} from './landmark-kit.js';
import {masonry,print,stateNoise} from './landmark-state-materials.js';
import {statePathways} from './state-pathways.js';

const feed=statePathways(),directions=[...feed.adjacency.values()].flat(),e=id=>directions.find(q=>q.id===id);
export const STATE_CITY_HALL_FACILITIES=Object.freeze({
  street:'door-state-cityhall',line:'Orange',direction:'Oak Grove',upperRisers:Math.abs(e('state-130').risers),
  paidRisers:e('state-100').risers,escalator:e('state-102').facility,
  fare:Object.freeze({enter:e('state-131').id,exit:e('state-132').id}),
  picturedAfterHours:'2024-12-12',parallelStairEscalatorHeadObserved:'2015-08',
  separateStreetAndPlatformFlights:true,exactLandingsSurveyed:false,
  confirmedBuiltElevator:null,openingHours:null
});
const widths=Object.freeze([[-2.26,2.27],[-1.71,2.91]]);
const GATE_Z=0.015;
export function cityHallObservation({open=false}={}){
 return {
  replaysDocumentedClosedAppearance:!open,visualOnly:true,guessesHours:false,confirmedTrainRoute:false,
  passable(x,z,r=.22){
   if(x-r<widths[0][0]||(open&&Math.abs(z-.502)<.57+r?x+r>2.139||x-r<-2.139:x+r>widths[0][1])||z-r<widths[1][0]||z+r>widths[1][1])return false;
   if(z+r>=2.19&&x>=.84-r)return false;
   return open||Math.abs(z-GATE_Z)>r+.029;
  }
 };
}
function graphic(T,label,sub){
 const map=print(T,768,318,(g,w,h)=>{
  const r=stateNoise(2863);g.fillStyle='#dbdbd0';g.fillRect(0,0,w,h);
  g.fillStyle='#262c2d';g.font='600 59px Arial';g.fillText(label,21,60);
  g.font='500 33px Arial';g.fillText(sub,24,104);
  g.lineWidth=.85;g.strokeStyle='#69767a';
  for(let k=0;k<20;k++){
   const x=w*.02+r()*w*.60,y=h*.49+r()*h*.40;
   g.beginPath();g.moveTo(x,y);g.lineTo(x+r()*w*.17,y-9+r()*27);g.lineTo(x+r()*w*.17,y-28+r()*35);g.stroke();
  }
  for(const [y,c] of [[h*.38,'#c55e2c'],[h*.69,'#2b637d']]){
   g.strokeStyle=c;g.lineWidth=4.4;g.beginPath();g.moveTo(28,y+27);g.lineTo(w*.22,y+3);g.lineTo(w*.45,y+11);g.lineTo(w*.63,y-42);g.stroke();
  }
  for(let j=0;j<18;j++){
   const x=w*.73+r()*w*.16,y=h*.39+r()*h*.47;
   g.fillStyle=j%3?'#b5a58e':'#638071';g.fillRect(x,y,3+r()*39,2+r()*7);
  }
 });map.side=T.FrontSide;return map;
}
export function makeCityHallGateStudy({open=false,quality='medium'}={}){
 const a=cityHallObservation({open}),k=landmarkKit('28 State · Washington Mall gated landing',quality),{group,box,rod,cyl,mat}=k;
 const stain=masonry(T,{kind:'concrete',muted:true}),tile=masonry(T,{kind:'pave',w:512,h:512}),rand=stateNoise(4440);
 const ceiling=mat(0x414348,.76,.12),steel=mat(0x8c8b83,.51,.74),rail=mat(0x9c9786,.33,.65);
 const iron=mat(0x353739,.69,.32),panel=mat(0x45484b,.84,.07);
 const blues=[0x32383b,0x373c40,0x30363b,0x353b40,0x31383d].map(c=>mat(c,.61,.08));
 const terra=[0xb24924,0xa74722,0xad4620,0xb84e28,0xae4924].map(c=>mat(c,.52));
 const grout=mat(0x92999c,.87),signal=mat(0x913f31,.72),light=new T.MeshStandardMaterial({color:0xe1eff3,emissive:0xe0f6ff,emissiveIntensity:1.34});
 box(0,-.068,-.79,5.07,.143,2.19,tile);
 box(0,-.089,1.58,4.65,.168,3.19,stain);
 box(0,-.003,.021,4.604,.017,.174,steel);
 box(0,2.47,1.37,4.72,.169,3.09,ceiling);
 box(0,2.47,-.91,4.72,.164,1.91,panel);
 // Close, vertically oriented ceramic; two adjacent faces have visibly
 // different tile fields. The platform bricks stop outside the grille.
 for(const side of [-1,1]){
  const x=side*2.24;
  box(x,1.184,1.20,.119,2.46,3.47,grout);
  for(let p=0;p<78;p++)for(let r=0;r<13;r++){
   const z=-.52+(p+.5)*.044,y=.076+(r+.5)*.174;
   box(x-side*.064,y,z,.010,.171,.041,blues[(rand()*blues.length)|0]);
  }
 }
 box(0,1.178,2.984,4.47,2.362,.118,grout);
 for(let j=0;j<103;j++)for(let r=0;r<13;r++){
  const x=-2.232+j*.044,y=.094+r*.172;
  box(x,y,2.916,.040,.169,.018,blues[(rand()*blues.length)|0]);
 }
 // One broad orange-tiled stair cheek projects left in the documented
 // closed view. The archway regions beyond belong to later route frames.
 const cheek=(bottom,left,top,right)=>new T.Shape([new T.Vector2(bottom,0),new T.Vector2(left,0),new T.Vector2(top,1.144),new T.Vector2(right,1.144)]);
 const wedge=new T.Mesh(new T.ExtrudeGeometry(cheek(.84,2.23,2.23,1.14),{depth:.159,bevelEnabled:false}),grout);
 wedge.position.z=2.23;group.add(wedge);
 for(let i=0;i<8;i++)for(let j=0;j<32;j++){
  const y=(i+.5)*.143,x=.842+j*.044;
  if(x<.875+y*.29)continue;
  box(x,y,2.218,.040,.138,.018,terra[(j+i*2)%terra.length]);
 }
 rod([1.97,.929,2.185],[1.54,.784,2.185],.021,iron,8);
 rod([1.64,.779,2.185],[1.37,.779,2.185],.022,iron,8);
 for(const x of [1.48,1.83])rod([x,.799,2.219],[x,.799,2.185],.012,iron,6);
 for(const [x,z]of [[-.62,.54],[.74,1.12],[1.69,1.43]]){
  box(x,2.286,z,.074,.040,1.546,light);
  box(x,2.336,z,.226,.064,1.509,steel);
  const l=new T.PointLight(0xf1f1df,7.75,3.6,1.78);l.position.set(x,2.12,z);group.add(l);
 }
 for(const x of [-2.03,-1.96,1.21,1.37])rod([x,2.277,-1.49],[x,2.277,2.91],.019,steel,8);
 for(const z of [-1.16,.11,1.32,2.41]){
  box(0,2.366,z,4.504,.082,.133,ceiling);
  for(const x of [-1.37,.49,1.405])box(x,2.306,z,.073,.145,.086,iron);
 }
 box(2.13,1.53,1.70,.158,.203,.194,signal);
 box(2.12,1.49,1.72,.187,.065,.125,iron);
 for(let j=0;j<5;j++)box(2.13,1.49+j*.047,1.736,.192,.014,.038,terra[1]);
 if(typeof document!=='undefined'){
  for(const [x,y,z,w,h,yaw,label,sub]of [[-.97,1.466,2.886,1.13,.93,Math.PI,'STATE','CITY HALL'],[-2.165,1.417,1.362,1.82,1.29,Math.PI/2,'STATE','ORANGE LINE  •  BLUE LINE']]){
   const m=new T.Mesh(new T.PlaneGeometry(w,h),graphic(T,label,sub));m.position.set(x,y,z);m.rotation.y=yaw;group.add(m);
   box(x-.012*Math.sin(yaw),y,z-.012*Math.cos(yaw),w+.027,h+.029,.026,panel,yaw);
  }
 }
 const sw=4.44,n=33;
 const cross=GATE_Z;
 for(const x of [-sw*.5,sw*.5]){
  box(x,1.169,cross,.074,2.32,.103,rail);
  box(x,1.176,cross+.076,.099,2.34,.031,iron);
 }
 if(!open){
  for(let j=0;j<=n;j++){
   const x=(j/n-.5)*sw;
   box(x,1.199,cross,.022,2.366,.031,rail);
   if(j%8===0)box(x,1.193,cross-.010,.044,2.369,.053,steel);
  }
  for(const y of [.043,.794,2.372])box(0,y,cross,sw+.033,y===.794?.187:.061,.062,rail);
 }else for(const x of [-2.137,2.137]){
  for(let j=0;j<14;j++){
   const z=(j-.05)*.071;
   box(x,1.176,z,.026,2.335,.025,steel);
  }
  for(const y of [.043,.794,2.334])box(x,y,cross+.49,.042,y===.794?.187:.061,1.004,rail);
 }
 k.finish();return {root:group,about:STATE_CITY_HALL_FACILITIES,physical:a,visualOnly:true,dispose(){disposeDistrict(group)}};
}
