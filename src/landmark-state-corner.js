import {congressTraffic} from './landmark-state-traffic.js';
import {stateStreetFinish,stateRoadGlyph,stateSignal} from './landmark-state-street-detail.js';
import {stateNoise} from './landmark-state-materials.js';

// Looking away from the gable on the last crossing, the player sees the
// *other* side of Congress. City of Boston existing-condition approach,
// not the proposed rebuild: three lanes and a flexpost-separated bike lane.
export function congressCorner(k,{streetlamp,sign,text}){
 const {THREE:T,box,cyl,rod,slab,mat}=k,random=stateNoise(1927);
 const chalk=stateStreetFinish(mat(0xc1bbad,.87),'paint'),graphite=0x222828,steel=0x8e928e,dust=stateStreetFinish(mat(0x9a9584,.92),'paint');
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
 // Small running-bond clay units have one continuous mortar grid
 // along this real brick sidewalk, rather than painted per-bay squares.
 const brick=stateStreetFinish(mat(0x8d5542,.91),'brick');
 slab([[43.79,north(43.79,13.63)],[88.42,north(88.42,13.63)],
       [87.47,north(87.47,18.29)],[42.91,north(42.91,18.29)]],-.005,.010,brick);
 for(let i=0;i<35;i++){
  const x=44.33+i*1.56;
  box(x,-.055,north(x,13.55),1.578,.116,.238,i%2?0x9d9689:dust,turn);
 }
 // The inward approach has the ONLY legend and patched gutter visible
 // in the city engineering photograph. Keep all paint in the old lanes.
 stateRoadGlyph(k,60.57,north(60.57,8.62),2.01,.96,turn-Math.PI/2,'ONLY');
 for(const [x,z,phi] of [[36.53,-19.04,.067],[25.12,-32.86,.06],[55.16,north(55.16,13.31),turn]]){
  box(x,-.114,z,.725,.011,.375,0x343536,phi);
  for(let j=-4;j<=4;j++)box(x+j*.069,-.105,z,.020,.008,.317,0x65615b,phi);
  box(x,-.105,z-.164,.676,.008,.023,0x454743,phi);
 }
 // The projecting entrance canopy is on State Street. A stepped plinth
 // follows the tower's angled west return rather than a freestanding cube.
 const stone=stateStreetFinish(mat(0x806655,.84),'stone'),
  plinth=stateStreetFinish(mat(0x766a60,.86),'stone'),
  bright=mat(0x776f65,.42,.24),chalkEdge=mat(0x9e8270,.84),
  graphiteBlue=mat(0x242e32,.64,.21),seal=mat(0x493d36,.91);
 const darkGlass=new T.MeshStandardMaterial({color:0x28383b,roughness:.27,metalness:.16});
 darkGlass.userData.cityGlazing=true;
 const lighterGlass=darkGlass.clone();lighterGlass.color.setHex(0x354044);
 const deepGlass=darkGlass.clone();deepGlass.color.setHex(0x212e32);
 const canopyGlass=new T.MeshStandardMaterial({color:0x96a4a0,roughness:.22,metalness:.09,transparent:true,
  opacity:.52,depthWrite:false,envMapIntensity:.76});
 const shop=new T.MeshStandardMaterial({color:0x604f3a,roughness:.53,metalness:.10,emissive:0xc38d54,emissiveIntensity:.035});
 const shopGlass=darkGlass.clone();shopGlass.color.setHex(0x493e32);
 const ceiling=new T.MeshStandardMaterial({color:0xd1c4aa,emissive:0xffd5a4,emissiveIntensity:.21});
 const polygon=[[42.02,-23.47],[47.68,-19.72],[60.08,-22.20],[62.27,-20.76],[75.83,-23.38],[81.84,-29.89],[79.40,-46.33],[42.52,-45.13],[40.47,-32.08]];
 slab(polygon,10.25,10.3,stone);slab(polygon,10.39,.15,plinth);
 const front=(a,b,kind)=>{
  const canopy=kind===3;
  const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),yaw=-Math.atan2(dz,dx),c=dx/len,s=dz/len;
  const P=(u,v,f)=>[a[0]+c*u-s*f,v,a[1]+s*u+c*f];
  const B=(u,v,f,w,h,d,m)=>box(...P(u,v,f),w,h,d,m,yaw);
  const n=Math.max(1,Math.round(len/2.72)),step=len/n;
  for(let j=0;j<n;j++){
   const mid=(j+.5)*step,wp=step*.256;
   const special=canopy&&j>0&&j<n-1;
   const pane=special?shopGlass:[darkGlass,deepGlass,lighterGlass,deepGlass][(j+(a[0]|0))&3];
   B(mid,2.20,.068,step*.735,3.76,.110,pane);
   B(mid,2.22,.135,step*.753,3.80,.04,graphiteBlue);
   // Cut actual light pockets in each lower window: the second set of
   // panes stands proud by just a gaskets' width, rather than painted lines.
   for(const m of [-1,1]){
    const u=mid+m*step*.174;
    B(u,2.16,.179,step*.335,3.67,.041,special?shopGlass:pane);
    B(u,3.08,.205,step*.342,.044,.043,bright);
   }
   B(mid,2.24,.234,.039,3.67,.056,seal);
   B(mid,3.715,.214,step*.709,.062,.052,seal);
   B(mid,7.78,.092,step*.684,2.51,.123,[deepGlass,darkGlass,lighterGlass][j%3]);
   B(mid,7.78,.174,.046,2.526,.079,graphiteBlue);
   B(mid,9.079,.163,step*.702,.12,.205,plinth);
   B(mid,.315,.248,step*.771,.51,.23,plinth);
   B(mid,.584,.255,step*.755,.075,.275,chalkEdge);
   B(mid,4.342,.17,step*.77,.206,.218,stone);
   // Rounded joint edge along the piers, stacked on a thicker splash strip.
   B(j*step,5.11,.122,wp,10.206,.270,stone);
   for(const y of [.28,.67,1.42,2.16,3.08,4.40,5.41,6.36,7.33,8.37,9.40]){
    B(j*step,y,.259,wp,.016,.021,seal);
    B(j*step,y+.017,.260,wp,.012,.023,chalkEdge);
   }
   B(j*step,.246,.191,wp+.061,.511,.333,plinth);
   B(j*step,.524,.289,wp+.071,.051,.086,bright);
   if(special){
    const ee=step*.342;
    B(mid,1.317,.221,ee*.83,.043,.037,bright);
    B(mid+ee*.21,1.44,.252,.045,.351,.077,bright);
    B(mid-ee*.21,1.44,.252,.045,.351,.077,bright);
    if(j===1||j===n-2){
     B(mid+ee*.77,2.44,.219,.289,.56,.018,shop);
     B(mid+ee*.77,2.47,.232,.237,.017,.014,ceiling);
    }
   }else if(j%4===1){
    // Slats behind selected upper office panes, not repeated across the bay.
    for(let i=0;i<9;i++)B(mid-.29,8.03+i*.082,.156,step*.281,.017,.018,0x676c65);
   }
  }
  for(const y of [4.51,5.48,6.29,9.34]){
   B(len/2,y,.14,len,.067,.167,plinth);
   B(len/2,y+.035,.22,len,.022,.055,chalkEdge);
  }
  if(canopy){
   const d=3.55;
   B(len*.50,4.762,d,len+.23,.16,.106,bright);
   B(len*.50,4.802,1.98,len+.32,.034,3.18,canopyGlass);
   B(len*.50,4.798,.23,len+.21,.107,.161,bright);
   for(let j=0;j<=n*2;j++){
    const u=(j/(n*2))*len;
    B(u,4.731,1.88,.058,.129,3.37,steel);
    if(!(j%2)){
     B(u,4.656,1.38,.112,.040,.156,ceiling);
     rod(P(u,4.10,.28),P(u,4.664,1.88),.036,bright,7);
    }
   }
   for(const q of [.50,1.42,2.47,3.43])B(len*.5,4.789,q,len+.06,.052,.052,bright);
   sign(a[0]+c*len*.5-s*3.60,4.951,a[1]+s*len*.5+c*3.60,yaw,5.65,.37,
    (g,w,h)=>text(g,w,h,'60 STATE STREET',.71,'#e4ded0'),'#00000000');
   for(const q of [len*.20,len*.82]){
    const u=a[0]+c*q-s*2.44,v=a[1]+s*q+c*2.44;
    cyl(u,.30,v,.282,.205,.63,graphite,15);
    cyl(u,.623,v,.278,.28,.047,plinth,15);
    for(let i=0;i<11;i++){
     const phi=i*2.399,l=.12+.115*random(),h=.52+random()*.42;
     rod([u,.628,v],[u+Math.sin(phi)*l,h+.36,v+Math.cos(phi)*l],.022,i%3?0x536047:0x61624a,6);
    }
   }
  }
  // Property gallery street photograph: the pale bank blade at the
  // Congress bend and the separate dark signband after the main canopy.
  // The lettering is drawn locally rather than shipping either photograph.
  if(kind===1){
   B(len*.65,3.73,.367,4.62,.358,.142,0xbeb9aa);
   sign(...P(len*.65,3.73,.447),yaw,4.50,.316,
    (g,w,h)=>text(g,w,h,'Bank of America',.65,'#21486d'),'#c2beb2');
  }
  if(kind===4){
   B(len*.49,3.596,.48,len*.92,.308,.45,graphiteBlue);
   sign(...P(len*.49,3.592,.721),yaw,len*.88,.265,
    (g,w,h)=>text(g,w,h,'sweetgreen',.65,'#dadbd1'),'#292c29');
  }
 };
 for(let i=0;i<polygon.length;i++)if(i<=4||i>=7)front(polygon[i],polygon[(i+1)%polygon.length],i);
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
 for(const [x,z,yaw]of [[23.44,-22.42,-.098],[38.54,-17.21,-Math.PI/2],[36.75,3.67,.18]]){
  cyl(x,2.79,z,.065,.091,5.83,graphite,10);
  cyl(x,.259,z,.167,.193,.543,graphite,13);
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const B=(dx,y,dz,w,h,d,m)=>box(x+dx*c+dz*s,y,z-dx*s+dz*c,w,h,d,m,yaw);
  const direction=x<25?1:-1;
  B(direction*2.26,5.573,0,4.61,.081,.091,graphite);
  rod([x,5.094,z],[x+1.95*c*direction,5.58,z-1.95*s*direction],.034,graphite,8);
  for(const u of [1.51,4.14])
   stateSignal(k,{x:x+c*u*direction,y:5.02,z:z-s*u*direction,yaw,live:2});
  sign(x+s*.104,3.69,z+c*.104,yaw,2.13,.248,(g,w,h)=>text(g,w,h,x===38.54?'STATE ST':'CONGRESS ST',.62),'#285647',true);
 }
 // Exchange Place across the street: two turquoise cast-bronze wall
 // lanterns. Their scrolled brackets actually arise from the survey wall.
 const verdigris=mat(0x4e7871,.65,.27),darkCopper=mat(0x315853,.74,.31),
  aged=mat(0x708b79,.60,.32),sconceGlass=mat(0x829584,.33,.18);
 for(const u of [4.66,9.29]){
  const a=[60.11+.967*u,.54-.254*u], W=(y,d)=>[a[0]-.254*d,y,a[1]-.967*d],
   R=(y,d,y1,d1,r,m)=>rod(W(y,d),W(y1,d1),r,m,8);
  box(...W(2.56,.215),.214,.693,.192,darkCopper,.257);
  R(2.38,.290,2.41,.486,.059,darkCopper);
  R(2.41,.486,2.563,.681,.054,verdigris);
  R(2.563,.681,2.70,.739,.047,aged);
  R(2.64,.676,2.64,.37,.024,darkCopper);
  R(2.64,.37,2.74,.346,.035,verdigris);
  R(2.74,.346,2.83,.467,.028,darkCopper);
  const [x,,z]=W(0,.74);
  cyl(x,2.75,z,.148,.076,.239,verdigris,8);
  cyl(x,2.876,z,.133,.156,.083,aged,8);
  cyl(x,3.148,z,.169,.122,.499,sconceGlass,8);
  for(let j=0;j<8;j++){
   const q=j*Math.PI/4;
   rod([x+.120*Math.cos(q),2.907,z+.120*Math.sin(q)],
       [x+.167*Math.cos(q),3.399,z+.167*Math.sin(q)],.014,verdigris,6);
  }
  cyl(x,3.414,z,.183,.179,.076,verdigris,8);
  cyl(x,3.522,z,.094,.195,.143,aged,8);
  cyl(x,3.631,z,.018,.093,.108,darkCopper,7);
 }
 for(let j=0;j<5;j++){
  const x=52.7+j*10.6;
  globe(x,north(x,-.43));
 }
 for(const z of [-59,-72,-90])streetlamp(35.82+(z+16)*.047,z);
 const fleet=congressTraffic(k);
 return {
  update(o){ceiling.emissiveIntensity=.16+.72*(o.night||0);shop.emissiveIntensity=.035+.51*(o.night||0);fleet.update(o)},
  traffic:fleet.traffic,dispose:fleet.dispose
 };
}
