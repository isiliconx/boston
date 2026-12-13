// Site-specific construction details for the approach to fare control.
// Dimensions are illustrative, in metres. Nothing here changes walk limits
// or creates a second entrance beyond the MBTA pathway.
const sides=[-1,1];

function canopy(k,L,R,t,a,b,peak,rise,spacing){
 const {box,m,beam,tube,quad}=k;
 const n=16,count=Math.ceil((b-a)/spacing),base=t+peak-rise;
 // Rolled steel ribs sit *under* every seam in a pale, barrel-vaulted skin.
 const span=i=>[L+(R-L)*i/n,base+rise*(1-((2*i-n)/n)**2)];
 for(let i=0;i<n;i++){
  const [x,y]=span(i),[u,v]=span(i+1);
  const shadow=i<2||i>13?.69:1;
  quad(m.paint,[[x,y,a],[u,v,a],[u,v,b],[x,y,b]],[[x,a],[u,a],[u,b],[x,b]],
   [shadow*.92,shadow,shadow,shadow*.92]);
  if(i%2===0)box(x,y-.024,(a+b)/2,.064,.078,b-a,m.green);
  for(let j=0;j<=count;j++){
   const s=a+j*(b-a)/count;
   beam(x,y-.073,s,u,v-.073,s,.095,.122,m.green);
  }
 }
 for(const [i,x] of [L,R].entries()){
  const d=i?1:-1;
  box(x,base-.097,(a+b)/2,.156,.292,b-a,m.green);
  box(x+d*.096,base-.003,(a+b)/2,.116,.158,b-a,m.dull);
  for(let j=0;j<=count;j++){
   const s=a+j*(b-a)/count;
   tube(x,t,s,x,base,s,.093,m.green);
   box(x,t+.137,s,.321,.274,.321,m.step);
   box(x,base-.272,s,.247,.128,.25,m.green);
   beam(x,base-.651,s,x-d*Math.min(.95,(R-L)*.18),base+.049,s,.079,.083,m.green);
   if(j===count)continue;
   const mid=s+(b-a)/count/2,len=Math.min(1.93,(b-a)/count*.73);
   const px=x-d*(R-L)*.21,py=t+peak-.359*rise;
   box(px,py-.216,mid,.266,.094,len,m.pale);
   for(const q of sides){
    tube(px,py-.241,mid+q*len*.387,px,py+.028,mid+q*len*.387,.016,m.dull);
    box(px+q*.054,py-.284,mid,.057,.052,len-.018,m.bulb);
   }
  }
 }
}

function riverside(k,p){
 const {box,m,tube,shrub,beam}=k;
 const {half,top:t,hall:a,rear:b,room:w,gate:g}=p;
 // The outdoor entrance at Grove Street has an arched green canopy rather
 // than enclosed wall panels. Carry it right back over the approach sign.
 canopy(k,-half+.062,half-.062,t,-2.93,a,3.55,.757,3.84);
 canopy(k,-w+.083,w-.083,t,a,b,p.roomHeight,1.45,3.67);
 for(const d of sides){
  const x=d*(w-.098);
  for(const y of [.147,1.027,1.273])box(x,t+y,(a+b)/2,.061,.042,b-a,m.green);
  for(let s=a;s<=b;s+=.142)tube(x,t+.149,s,x,t+1.28,s,.013,m.green);
  box(x,t+.51,b-.24,.148,1.02,.163,m.metal);
  for(const y of [.75,.993])tube(x-d*.155,t+y,a,x-d*.155,t+y,b,.026,m.silver);
  for(const s of [a+.015,g-4.82,g-2.98,b-.235]){
   box(x,t+1.236,s,.083,2.47,.082,m.green);
   tube(x,t+.89,s,x-d*.16,t+.89,s,.021,m.silver);
  }
  // A line of low shrubs and parking-lot lamps; the adjoining terrain,
  // mapped roadways and buildings are supplied by the entrance outlook.
  const u=d*(w+1.27);
  box(u,t+.143,(a+b)/2,1.12,.289,b-a,m.step);
  for(let j=0;j<=17;j++){
   const s=a+(b-a)*j/17,y=.51+.103*Math.cos(j*3.832);
   shrub(u,t+y,s,.48,y-.089,.658,j%2?m.turf:m.leaf,j*.51);
  }
  const z=b+1.626;
  box(u,t+.333,z,.591,.679,.582,m.step);
  tube(u,t+.6,z,u,t+5.115,z,.068,m.lead);
  for(const q of sides){
   box(u+q*.527,t+5.117,z,1.055,.083,.067,m.lead);
   box(u+q*.85,t+5.101,z,.528,.163,.385,m.ink);
   box(u+q*.85,t+5.006,z,.494,.034,.34,m.tubeCool);
  }
 }
 for(const z of [p.gate-.75,g-3.33])
  beam(-w+.08,t+3.527,z,w-.08,t+3.527,z,.083,.077,m.green);
 // Thin purlin at each end of the suspended departure board.
 for(const x of [-w+1.72-.889,-w+1.72+.889])
  tube(x,t+3.507,g-3.33,x,t+3.623,g-3.33,.017,m.dull);
}

function wellington(k,p){
 const {box,m,tube,wall,horizontal}=k;
 const {top:t,hall:a,rear:b,room:w,roomHeight:h,gate}=p;
 const L=b-a;
 horizontal(m.step,a,b,-w,w,t+h);
 for(let i=0,n=Math.ceil(L/1.857);i<=n;i++){
  const s=a+L*i/n;
  box(0,t+h-.254,s,w*2,.508,.29,m.step);
  box(0,t+h-.49,s,w*2,.048,.335,m.sand);
  if(i===n)continue;
  for(const d of sides){
   box(d*(w-.191),t+(h-.49)*.5,s,.323,h-.49,.263,m.step);
   box(d*(w-.191),t+.17,s,.378,.341,.331,m.sand);
   box(d*(w-.031),t+1.262,s+.68,.061,2.518,.068,m.lead);
   const x=d*(w-.383);
   tube(x,t+.908,s,x+d*.162,t+.891,s,.037,m.dull);
   if(i%2===0){
    const q=d*1.756;
    box(q,t+h-.447,s+.84,.509,.354,1.38,m.ink);
    box(q,t+h-.645,s+.84,.449,.053,1.33,m.tubeCool);
   }
  }
 }
 for(const d of sides){
  const x=d*w;
  wall(m.step,x,a,b,t,t,-.083,.43);
  wall(m.sidelight,x,a,b,t,t,.43,h);
  box(x,t+.43,(a+b)*.5,.163,.109,L,m.ink);
  box(x,t+2.545,(a+b)*.5,.18,.138,L,m.lead);
  box(d*(w-.393),t+.936,(a+gate)*.5,.138,.148,gate-a,m.wood);
  box(d*(w-.394),t+.892,(a+gate)*.5,.139,.017,gate-a,m.dull);
  box(d*2.413,t+.004,(a+b)*.5,.194,.006,L,m.steam);
 }
 box(0,t+.005,gate-2.135,4.963,.007,.172,m.steam);
}
function sullivan(k,p){
 const {m,box,tube,wall}=k;
 const {top:t,room:w,hall:a,rear:b,gate,roomHeight:h}=p;
 const length=b-a;
 // Charcoal floor inlay around the central field, closely spaced fins
 // interrupted by just a few uninterrupted rows of fluorescent light.
 for(const d of sides)box(d*(w-1.43),t+.006,(a+b)*.5,.248,.01,length,m.soot);
 for(const s of [a+1.58,gate-1.59,b-1.37])box(0,t+.006,s,w*2-2.885,.01,.245,m.soot);
 for(let x=-w+.106;x<w;x+=.123){
  if(Math.min(...[-2.971,0,2.971].map(v=>Math.abs(v-x)))<.22)continue;
  box(x,t+h-.135,(a+b)*.5,.052,.269,length,m.lead);
 }
 for(const x of [-2.971,0,2.971]){
  box(x,t+h-.198,(a+b)*.5,.427,.319,length,m.blackSteel);
  for(let j=0,n=Math.ceil(length/1.905);j<n;j++){
   const s=a+(j+.5)*length/n;
   box(x,t+h-.371,s,.211,.048,length/n-.09,m.bulb);
   for(const d of sides)box(x+.162*d,t+h-.365,s,.054,.062,length/n-.036,m.dull);
  }
 }
 const start=a+.053,end=gate-5.3;
 // Part of a glazed elevator enclosure with exposed header and posts;
 // it is a detail on a side wall, not an additional working elevator.
 const x=w-.425,L=end-start;
 wall(m.step,x,start,end,t,t,0,.646);
 wall(m.glass,x,start,end,t,t,.646,h-.333);
 for(const y of [.642,1.894,2.293,h-.325])
  box(x-.026,t+y,(start+end)/2,.133,.086,L,m.dull);
 for(let j=0;j<=5;j++){
  const s=start+j*L/5;
  box(x-.026,t+(h-.322)*.5,s,.124,h-.322,.072,m.steam);
  if(!j||j===5)box(w-.246,t+(h-.322)*.5,s,.474,h-.321,.098,m.steam);
 }
 for(const q of [-.048,.048])tube(x-.059,t+.68,(end+start)*.5+q,x-.059,t+2.29,(end+start)*.5+q,.018,m.silver);
}
function braintree(k,p){
 const {m,box,beam,wall,tube}=k;
 const {top:t,hall:a,rear:b,room:w,roomHeight:h}=p;
 const length=b-a;
 for(let j=0,n=Math.round(length/.586);j<=n;j++){
  box(0,t+h-.069,a+length*j/n,w*2,.128,.083,m.step);
 }
 for(const d of sides){
  const x=d*(w-.193);
  wall(m.brick,x,a,b,t,t,-.119,.649);
  wall(m.glass,x,a,b,t,t,.649,2.233);
  for(const u of [.639,.75,2.257,2.626])box(x,t+u,(a+b)*.5,.154,.106,length,m.red);
  for(let i=0,n=Math.round(length/1.59);i<=n;i++){
   const s=a+length*i/n;
   box(x,t+1.64,s,.105,2.04,.093,m.red);
   if(i%3===0){
    box(x,t+h/2,s,.313,h,.334,m.step);
    box(x,t+h*.5,s,.319,.448,.342,m.red);
    tube(x-d*.204,t+.631,s,x-d*.204,t+h-.279,s,.022,m.metal);
   }
  }
  for(let j=0;j<5;j++){
   const x0=d*(.752+j*.922),x1=d*(.752+(j+1)*.922);
   for(let l=0;l<4;l++)beam(x0,t+h-(j%2?.509:.138),a+(l+.5)*length/4,
    x1,t+h-(j%2?.138:.509),a+(l+.5)*length/4,.066,.061,m.pale);
  }
 }
}

export function terminalDetails(k,p){
 switch(p.style){
  case 'riverside':riverside(k,p);return true;
  case 'wellington':wellington(k,p);return true;
  case 'sullivan':sullivan(k,p);return false;
  case 'braintree':braintree(k,p);return false;
  default:return false;
 }
}
