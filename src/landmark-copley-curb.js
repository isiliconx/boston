// Street-aligned coordinates. This is the block from Boylston to St James,
// not the north-of-Boylston bicycle project. Furniture belongs to the outer
// curb edge; even the Bluebikes stands leave the library route uninterrupted.
const bearing=Math.atan(9/339);
export const roadAxis=v=>65-(v+104)*9/339;
export const layby=Object.freeze([
 // Waiting/pulled-over vehicles. Stationary; never a live curb/traffic claim.
 [22.18,-5.12,0x394252,.95],[30.38,-5.21,0x303236,1.034],
 [56.85,-5.13,0xabaca9,1.021],[63.64,-5.24,0x253d47,.973],
 [69.87,-5.11,0xe5dfd1,.968],[33.80,5.11,0x742f26,.976],
 [62.70,5.19,0x292928,1.016],[113.43,-5.17,0x9e8d80,.942],
 [125.28,-5.18,0xb8bab9,1.018],[149.18,5.07,0x36414b,.964]
].map(([v,offset,color,scale])=>Object.freeze({
 u:roadAxis(v)+offset,v,color,scale,angle:Math.sign(offset)*Math.PI/2-bearing
})));

export function dartmouthCurb({put,circle,segment,mat,strip,letter,quality}){
 const iron=mat(0x333833,.51,.48),rim=mat(0x7d7869,.48,.58);
 const soot=mat(0x282c27,.74),tar=mat(0x373833,.76);
 const amber=mat(0xa2794b,.48,.24);
 const bulb=mat(0xf5efe0,.42);bulb.emissive.set(0xffdb9a);
 const blue=mat(0x204882,.45,.38),paint=mat(0xddd7c9,.81);
 const sides=quality==='low'?8:16;
 // Pavement utility cuts are shallow patches. The wearing course is a
 // few mm higher than the road; avoid a long near-coplanar strip.
 for(const [u,v,w,d] of [[59.46,29.37,1.27,4.57],[65.57,17.93,.53,7.41],[61.86,69.7,1.45,1.79],[58.04,40.53,.57,1.88],[62.59,118.03,.804,8.72]]){
  const left=u-w*.5,right=u+w*.5,back=v-d*.5,front=v+d*.5;
  for(const a of [left,right])strip([a,back],[a,front],.014,tar,-.137);
  for(const a of [back,front])strip([left,a],[right,a],.013,tar,-.137);
 }
 for(const [u,v] of [[60.69,17.64],[64.84,56.83],[60.28,75.44],[59.39,30.55],[59.6,121.45]]){
  circle(u,-.142,v,.358,.364,.018,iron,20);
  circle(u,-.132,v,.304,.315,.007,rim,20);
  circle(u,-.128,v,.275,.275,.005,soot,18);
  for(let j=-3;j<=3;j++)put(u,-.124,v+j*.067,Math.sqrt(.273**2-(j*.067)**2)*2,.007,.016,iron);
 }
 for(const v of [15.15,32.53,46.87,65.27,75.6]){
  for(const sign of [-1,1]){
   const u=roadAxis(v)+sign*6.32;
   put(u,-.144,v,.492,.024,.677,iron,-bearing);
   for(let j=-3;j<=3;j++)put(u,-.126,v+j*.081,.426,.016,.039,soot,-bearing);
  }
 }
 // The black three-light standards are visibly different from the
 // single-lantern path lights deeper in the square.
 function acorn(u,v,top){
  circle(u,top-.294,v,.096,.044,.179,iron,sides);
  circle(u,top-.182,v,.155,.103,.092,iron,sides);
  circle(u,top-.042,v,.233,.156,.202,bulb,sides);
  circle(u,top+.162,v,.195,.233,.224,bulb,sides);
  circle(u,top+.306,v,.047,.192,.085,iron,sides);
  circle(u,top+.386,v,.015,.045,.118,iron,8);
  for(const [dx,dz]of [[1,0],[0,1],[-1,0],[0,-1]]){
   segment([u+dx*.15,top-.15,v+dz*.15],[u+dx*.235,top+.055,v+dz*.235],.012,iron,5);
   segment([u+dx*.235,top+.055,v+dz*.235],[u+dx*.18,top+.274,v+dz*.18],.012,iron,5);
  }
 }
 for(const [u,v] of [[53.1,15.34],[52.93,34.23],[52.39,55.72],[51.72,73.62],[69.46,21.77],[68.04,66.83]]){
  circle(u,.135,v,.238,.275,.268,iron,12);
  circle(u,.411,v,.126,.181,.363,iron,12);
  circle(u,.724,v,.099,.118,.342,iron,12);
  circle(u,2.422,v,.063,.089,3.242,iron,12);
  for(const [y,r] of [[.311,.203],[.581,.142],[.957,.122],[3.13,.094],[3.796,.134]])
   circle(u,y,v,r,r,.067,y===3.13?amber:iron,12);
  acorn(u,v,4.427);
  for(const sign of [-1,1]){
   segment([u,3.388,v],[u,3.716,v+sign*.646],.05,iron,7);
   segment([u,3.669,v],[u,3.716,v+sign*.635],.032,iron,7);
   segment([u,3.434,v+sign*.12],[u,3.712,v+sign*.336],.022,iron,7);
   acorn(u,v+sign*.655,4.047);
  }
 }
 // Low chrome wheel guides and the blue step-through frames at the curb.
 // Shape the wheels as baked, instanced rim segments; no new per-spoke draws.
 const guide=mat(0x64645f,.48,.41),tire=mat(0x2b2c28,.7);
 const axis=1.798;
 for(let i=0;i<11;i++){
  const v=16.91+i*.635,u=53.01-.027*(v-17);
  put(u,.211,v,.26,.438,.153,guide,-bearing);
  put(u,.442,v,.27,.106,.168,iron,-bearing);
  put(u,.414,v+.086,.14,.021,.019,blue);
  if(i===2||i===5||i===6)continue;
  const p=(t,h,a=0)=>[u+Math.sin(axis)*t+Math.cos(axis)*a,h,v+Math.cos(axis)*t-Math.sin(axis)*a];
  const tube=(a,b,r,m)=>segment(p(...a),p(...b),r,m,6);
  for(const t of [-.518,.526]){
   const n=quality==='low'?10:16;
   for(let j=0;j<n;j++){
    const spoke=k=>[t+.305*Math.cos(Math.PI*2*k/n),.322+.305*Math.sin(Math.PI*2*k/n)];
    tube(spoke(j),spoke(j+1),.024,tire);
    if(quality!=='low'&&j%2===0)tube([t,.322],spoke(j),.005,guide);
   }
  }
  tube([-.518,.322],[-.192,.676],.022,blue);
  tube([-.518,.322],[-.024,.297],.026,blue);
  tube([-.024,.297],[-.192,.843],.029,guide);
  tube([-.192,.614],[.335,.722],.031,blue);
  tube([-.024,.297],[.336,.688],.047,blue);
  tube([.526,.322],[.28,.946],.024,blue);
  tube([.29,.967,-.205],[.29,.967,.205],.022,tire);
  put(...p(-.2,.851),.209,.063,.148,tire,.23);
  put(...p(.476,.733),.237,.194,.307,iron,.23);
  put(...p(.476,.797),.257,.045,.315,blue,.23);
 }
 // Keep sign faces small enough that the lettering never invents a
 // larger sign than the street in the reference.
 for(const [u,v]of [[52.4,27.67],[51.67,61.18],[68.92,31.91]]){
  circle(u,1.48,v,.026,.03,2.96,guide,8);
  put(u,2.531,v,.346,.563,.038,paint);
  put(u,2.531,v,.379,.591,.024,guide);
  letter('NO STOPPING',u,2.731,v+.023,.333,.088,0,{bg:'#922e24',color:'#f5eee0',font:'bold 101px Arial'});
  put(u,2.521,v+.026,.219,.04,.009,soot);
  put(u,2.414,v+.026,.191,.014,.009,iron);
 }
 return function updateLamps(night){bulb.emissiveIntensity=.035+2.31*night};
}
