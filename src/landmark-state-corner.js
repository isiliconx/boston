import {congressTraffic} from './landmark-state-traffic.js';
import {stateNoise} from './landmark-state-materials.js';

// Looking away from the gable on the last crossing, the player sees the
// *other* side of Congress. City of Boston existing-condition approach,
// not the proposed rebuild: three lanes and a flexpost-separated bike lane.
export function congressCorner(k,{streetlamp,sign,text}){
 const {THREE:T,box,cyl,rod,slab,mat}=k,random=stateNoise(1927);
 const chalk=0xc5bfb2,graphite=0x222828,steel=0x8e928e,dust=0xa19c91;
 const turn=Math.atan(.197),north=(x,d)=>1.70-.197*(x-44)-d;
 function lane(x,d,l,w,p=chalk,h=-.116){
  box(x,h,north(x,d),l,.005,w,p,turn);
 }
 for(let j=0;j<16;j++)box(40.75-j*.055,-.116,-13.75+j*.88,3.18,.004,.48,j%7?chalk:dust,-.062);
 for(let j=0;j<14;j++)box(24.46+j*.893,-.116,-19.21-j*.054,.47,.005,3.41,j%4?chalk:dust,.062);
 for(let j=0;j<17;j++){
  const z=-25.8-j*5.3;
  box(30.11+(z+19)*.043,-.116,z,.102,.005,2.62,j%5===4?dust:chalk,.043);
  box(27.14+(z+19)*.056,-.116,z,.074,.005,3.12,dust,.056);
  box(31.32+(z+19)*.041,-.117,z,.038,.003,4.06,0x343333,.041);
 }
 // Stop bars, the right-turn arrow and the pair of delineator bars.
 for(let j=0;j<9;j++){
  const x=46+j*4.86;
  for(const d of [3.55,6.99])lane(x,d,j<4?4.96:2.82,.107);
 }
 for(let j=0;j<13;j++){
  const x=45.65+j*3.11;
  for(const d of [10.32,11.17])lane(x,d,3.19,.129);
  box(x,-.115,north(x,10.77),.11,.005,1.04,chalk,-.43);
  const z=north(x,10.69);
  cyl(x,-.084,z,.087,.117,.072,graphite,8);
  cyl(x,.308,z,.037,.042,.751,chalk,8);
  for(const h of [.48,.59])cyl(x,h,z,.041,.043,.041,steel,8);
  if(j<5)lane(x,12.38,3.18,1.97,0x538662,-.117);
 }
 for(let j=0;j<3;j++){
  const x=44-.611*j;
  box(x,-.114,north(x,1.88+j*3.3),.355,.004,3.3,chalk,turn);
 }
 lane(51.75,8.6,2.2,.194);
 for(const j of [-1,1])box(50.85,-.112,north(50.85,8.6)+j*.176,.78,.007,.196,chalk,turn-j*.57);
 // Outline joints, gutter and granite curb along the west side of Congress.
 const west=z=>24.01+(z+13.1)*.067;
 for(let i=0;i<42;i++){
  const z=-14.17-i*2.044,x=west(z);
  box(x-.119,-.068,z,.216,.121,2.033,i%3?0x938c81:0x877e75,.067);
  box(x+.096,-.118,z,.215,.006,2.04,i%5?0x4b4b45:0x353933,.067);
  if(i%9===1)for(let j=0;j<8;j++)box(x+.173,-.108,z+j*.046-.165,.289,.015,.025,0x262728,.067);
 }
 const redBrick=[0x925e49,0x835849,0x956854,0x855b4f,0x9a6c5b];
 // Sidewalk east of the intersection is brick. Per-bay variation is more
 // legible across a 14 m road than hundreds of tiny mortar lines.
 for(let i=0;i<29;i++)for(let j=0;j<5;j++){
  const x=44.6+i*1.53-j*.19,z=north(x,14.1+j*.927);
  box(x,-.009,z,1.550,.011,.913,redBrick[Math.floor(random()*redBrick.length)],turn);
 }
 for(let i=0;i<35;i++){
  const x=44.33+i*1.56;
  box(x,-.055,north(x,13.55),1.578,.116,.238,i%2?0x9d9689:dust,turn);
 }
 // The projecting entrance canopy is on State Street. A stepped plinth
 // follows the tower's angled west return rather than a freestanding cube.
 const stone=mat(0x926953,.81),darkGlass=mat(0x28343b,.26,.39),bright=mat(0x766e63,.39,.26);
 const shop=new T.MeshStandardMaterial({color:0x70523a,roughness:.41,metalness:.12,emissive:0xb7834c,emissiveIntensity:.08});
 const ceiling=new T.MeshStandardMaterial({color:0xd4cabb,emissive:0xffce96,emissiveIntensity:.31});
 const polygon=[[42.02,-23.47],[47.68,-19.72],[60.08,-22.20],[62.27,-20.76],[75.83,-23.38],[81.84,-29.89],[79.40,-46.33],[42.52,-45.13],[40.47,-32.08]];
 slab(polygon,10.25,10.3,stone);slab(polygon,10.39,.15,0x745645);
 const front=(a,b,canopy=false)=>{
  const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),yaw=-Math.atan2(dz,dx),c=dx/len,s=dz/len;
  const B=(u,v,f,w,h,d,m)=>box(a[0]+c*u-s*f,v,a[1]+s*u+c*f,w,h,d,m,yaw);
  const n=Math.max(1,Math.round(len/2.72)),step=len/n;
  for(let j=0;j<n;j++){
   const mid=(j+.5)*step;
   B(mid,2.20,.061,step*.735,3.90,.107,j===0||j===4?shop:darkGlass);
   B(mid,2.16,.144,.065,3.96,.066,graphite);
   B(mid,3.09,.158,step*.753,.073,.067,0x49403b);
   B(mid,7.78,.079,step*.684,2.51,.115,darkGlass);
   B(mid,7.78,.161,.061,2.53,.062,0x3c3430);
   B(j*step,5.11,.14,step*.256,10.206,.275,0x956d5c);
   B(j*step,5.1,.283,.042,10.2,.016,0x72544a);
  }
  for(const y of [.423,2.42,4.36,5.48,6.29,9.29])B(len/2,y,.28,len,.026,.024,0x695043);
  if(canopy){
   B(len*.5,4.772,1.94,len+.19,.141,3.68,bright);
   B(len*.5,4.763,3.77,len+.20,.257,.156,0x8a827a);
   for(let j=0;j<=n;j++){
    B(j*step,4.64,2.05,.108,.18,4.33,steel);
    B(j*step,4.549,1.75,.08,.021,1.84,ceiling);
   }
   sign(a[0]+c*len*.5-s*3.87,5.087,a[1]+s*len*.5+c*3.87,yaw,5.65,.66,(g,w,h)=>text(g,w,h,'60 STATE STREET',.68,'#e4dfd6'), '#524b45');
  }
 };
 for(let i=0;i<polygon.length;i++)if(i<=4||i>=7)front(polygon[i],polygon[(i+1)%polygon.length],i===3);
 // The hedge and railing frame the split-level plaza from the west.
 for(let j=0;j<6;j++){
  const x=37.48-j*.42,z=-25.74-j*10.24;
  box(x+1.65,.165,z,3.29,.38,9.81,0x9a887d,.044);
  box(x+.15,.392,z,.382,.098,9.84,0xafa291,.044);
  box(x+1.58,.455,z,2.38,.222,9.16,0x414531,.044);
  for(let i=0;i<16;i++){
   const yy=.45+random()*.29;
   cyl(x+1.09+random()*.92,yy,z-4.13+i*.539,.22+random()*.21,.552,.58,i%3?0x566040:0x434d34,6);
  }
  for(let i=0;i<30;i++){
   const u=z+i*.319-4.645;
   cyl(x+.17+(u-z)*.044,.93,u,.018,.018,1.013,graphite,6);
  }
  for(const h of [.62,1.463])box(x+.171,h,z,.047,.053,9.79,graphite,.044);
  k.tree(x+1.81,.45,z,6.15+random()*2.45,415+j);
 }
 // Black acorn globes and cross-street signal heads.
 const globe=(x,z)=>{
  const y=4.26;
  cyl(x,.31,z,.12,.206,.76,graphite,13);cyl(x,2.22,z,.046,.079,3.78,graphite,11);
  cyl(x,y-.266,z,.106,.086,.255,graphite,14);cyl(x,y-.113,z,.17,.078,.167,graphite,14);
  cyl(x,y+.067,z,.23,.113,.294,ceiling,14);cyl(x,y+.31,z,.123,.23,.203,ceiling,14);
  cyl(x,y+.444,z,.038,.122,.093,graphite,12);cyl(x,y+.552,z,.018,.03,.147,graphite,9);
 };
 for(const [x,z]of [[36.94,-18.88],[45.27,-13.89],[56.20,-15.68],[82.72,-20.41],[43.73,4.97],[22.72,-26.37],[21.48,-43.02],[20.21,-61.62],[19.30,-78.88]])globe(x,z);
 for(let j=0;j<7;j++){
  const z=-32.49-j*10.44;
  k.tree(west(z)-3,-.01,z,7.75+random()*2.3,982+j);
  if(!(j%2))k.bench(west(z)-2.16,-.01,z-3.76,Math.PI*.48);
 }
 for(let j=0;j<7;j++)k.tree(8.91+7.197*j,-.02,-107-9*Math.sin(j*.7),8.67+random()*2.2,1941+j);
 for(let j=0;j<4;j++)k.tree(45.61+7.29*j,-.012,-84-j*.55,7.08+random()*2.16,731+j);
 const green=new T.MeshStandardMaterial({color:0x1a7455,emissive:0x50f990,emissiveIntensity:1.04,roughness:.6});
 for(const [x,z,yaw]of [[23.44,-22.42,-.098],[38.54,-17.21,-Math.PI/2],[36.75,3.67,.18]]){
  cyl(x,2.79,z,.065,.091,5.83,graphite,10);
  cyl(x,.259,z,.167,.193,.543,graphite,13);
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const B=(dx,y,dz,w,h,d,m)=>box(x+dx*c+dz*s,y,z-dx*s+dz*c,w,h,d,m,yaw);
  const direction=x<25?1:-1;
  B(direction*2.26,5.573,0,4.61,.081,.091,graphite);
  rod([x,5.094,z],[x+1.95*c*direction,5.58,z-1.95*s*direction],.034,graphite,8);
  for(const u of [1.51,4.14]){
   B(u*direction,5.02,0,.371,1.004,.295,graphite);
   for(let i=0;i<3;i++){
    const y=5.321-i*.31;B(u*direction,y,.173,.238,.226,.066,i===2?green:i?0x49391e:0x521f17);
    B(u*direction,y+.141,.238,.296,.036,.209,graphite);
   }
  }
  sign(x+s*.104,3.69,z+c*.104,yaw,2.13,.248,(g,w,h)=>text(g,w,h,x===38.54?'STATE ST':'CONGRESS ST',.62),'#285647',true);
 }
 // Bronze-patinated lanterns beneath the granite bays on the south side.
 for(let i=0;i<9;i++){
  const x=62.1+i*4.588,z=.54-(x-60.11)*.2627-1.08;
  cyl(x,1.26,z,.109,.145,2.612,0x36605b,9);
  cyl(x,2.596,z,.37,.096,.283,0x467166,8);
  cyl(x,3.064,z,.366,.289,.769,ceiling,8);
  cyl(x,3.548,z,.079,.442,.321,0x3a655e,8);
  for(let j=0;j<6;j++){
   const a=Math.PI*j/3;rod([x+.276*Math.sin(a),2.69,z+.276*Math.cos(a)],[x+.355*Math.sin(a),3.443,z+.355*Math.cos(a)],.021,0x325f56,6);
  }
 }
 for(let j=0;j<5;j++){
  const x=52.7+j*10.6;
  globe(x,north(x,-.43));
 }
 for(const z of [-59,-72,-90])streetlamp(35.82+(z+16)*.047,z);
 const fleet=congressTraffic(k);
 return {
  update(o){ceiling.emissiveIntensity=.32+.68*(o.night||0);shop.emissiveIntensity=.08+.86*(o.night||0);fleet.update(o)},
  traffic:fleet.traffic,dispose:fleet.dispose
 };
}
