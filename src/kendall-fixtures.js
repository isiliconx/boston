import plaza from '../data/kendall-plaza.json' with {type:'json'};
import {pointIn} from './city-geometry.js';

// Confirmed built fixtures: see docs/main-street-realism.md. McGrath-style
// black posts are not substituted for the two nearby headhouse types.
export const northBenches=[
 {x:-.63,z:-15.64,width:1.62,height:.88,depth:.57,yaw:0},
 {x:2.71,z:-20.01,width:1.62,height:.88,depth:.57,yaw:Math.PI/2}
];
export function plazaFixtures(plan){
 return plaza.benches.filter(([_id,x,z])=>pointIn(x,z,plaza.outline)&&!plan.streetSolid(x,z,.23));
}
export function addKendallStreetFurniture(plan,{box,rod,plate,label,mat}){
 const dark=mat('Cambridge street · rubbed black cast metal',0x30302c,.72,{metalness:.27});
 const base=mat('Cambridge street · textured charcoal painted steel',0x282b29,.66,{metalness:.27});
 const slats=[0x83674f,0x8f7459,0x9a7858,0x77604d].map((c,i)=>mat('Kendall bench · timber tone '+i,c,.74));
 const chalk=mat('Cambridge street · soft lit ceramic',0xbac2b5,.61);
 const lamp=mat('Cambridge street · frosted utility lens',0xcad2c2,.32,{emissive:0xdadaba,emissiveIntensity:.16});
 function protect(name,x,z,w,h,d){
  plan.fixtures.push({name,x0:x-w*.5,x1:x+w*.5,z0:z-d*.5,z1:z+d*.5,y:plan.worldY(x,z),h});
 }
 for(const {x,z,width,depth,height,yaw} of northBenches){
  const y=plan.worldY(x,z),co=Math.cos(yaw),si=Math.sin(yaw);
  // Seats face public pavement; the rear frame backs onto the northern
  // glazing. Opposite-direction passage remains outside the seat outline.
  const b=(name,u,h,v,w,t,d,m)=>box(name,x+co*u+si*v,y+h,z-si*u+co*v,w,t,d,m,yaw);
  for(let n=0;n<5;n++)b('Rounded wood seat strip',0,.47,-.194+n*.082,width,.037,.075,slats[n%4]);
  for(let n=0;n<4;n++)b('Dark backed timber slat',0,.563+n*.087,-.233-n*.009,width,.074,.028,slats[(n+1)%4]);
  for(const u of [-.61,.61]){
   for(const v of [-.19,.152]){
    b('Dark pedestal',u,.207,v,.061,.411,.064,dark);b('Bench foot plate',u,.012,v,.112,.024,.12,base);
   }
   b('Dark bench frame',u,.429,0,.057,.081,.51,dark);
   b('Dark back support',u,.635,-.245,.058,.46,.051,dark);
  }
  protect('fixed north timber bench',x,z,Math.abs(co)*width+Math.abs(si)*depth,height,Math.abs(co)*depth+Math.abs(si)*width);
 }
 const stone=mat('Kendall Plaza · light squared granite',0xa19a8b,.86);
 for(const [id,x,z,len,yaw] of plazaFixtures(plan)){
  const H=plan.worldY(x,z),depth=.55,w=Math.min(3.75,len);
  const bx=(name,u,h,v,a,b,c,m)=>{const co=Math.cos(yaw),si=Math.sin(yaw);
   box(name,x+co*u+si*v,H+h,z-si*u+co*v,a,b,c,m,yaw)};
  for(const n of [-1,1])bx('Kendall Plaza granite-sleeper end',n*w*.40,.189,0,.27,.378,depth+.04,stone);
  for(let i=0;i<5;i++)bx('Plaza seat slatted band',0,.438,(i-2)*.096,w,.071,.078,slats[(i+Number(id))%4]);
  // Use the City's measured long edge but keep a conservative matching
  // rectangular radius even when the bench is not axis-aligned.
  protect('City plaza bench '+id,x,z,Math.abs(w*Math.cos(yaw))+Math.abs(depth*Math.sin(yaw)),.50,Math.abs(w*Math.sin(yaw))+Math.abs(depth*Math.cos(yaw)));
 }
 // Small flush planting grates break up the concrete without a polygon
 // colliding across the plaza. Existing surveyed tree silhouettes provide height.
 for(const [x,z] of [[8.573,-20.846],[10.011,-16.411],[12.118,-22.794],[13.946,-18.328],[18.395,-18.412],[19.019,-24.373],[20.821,-23.25],[20.889,-21.685]]){
  if(!pointIn(x,z,plaza.outline)||plan.streetSolid(x,z,.21))continue;
  const H=plan.worldY(x,z);
  if(plan.plazaGreen?.(x,z)>.055)continue;
  box('Plaza curb between concrete and trunk bed',x,H+.010,z,1.31,.025,1.27,stone);
  box('Fine dark planter mulch',x,H+.027,z,1.16,.010,1.11,base);
  const f=mat('Kendall bed · charcoal bark',0x5e4c38,.95);
  for(let a=0;a<16;a++){
    const u=x+Math.sin(a*67.83+x)*.535,v=z+Math.sin(a*32.81+z)*.523;
    box('Chip-scale rough bed',u,H+.033+(a%3)*.003,v,.073+(a%4)*.022,.009,.025+(a%5)*.012,f,a*1.39);
  }
 }
 // Relative photo fit; the carved plate and back edge are solid. The game
 // is not claiming these pieces are accurately geo-surveyed to the cm.
 {
  const x=1.48,z=-10.69,y=plan.worldY(x,z);
  rod('Slim urban disk post',x,y,z,x,y+4.01,z,.057,dark);
  rod('Disk post reinforced lower shaft',x,y+.027,z,x,y+.75,z,.078,base);
  rod('Disk cap outer skirt',x,y+3.947,z,x,y+3.998,z,.349,dark);
  rod('Disk opal lens',x,y+3.936,z,x,y+3.953,z,.319,lamp);
  rod('Utility post flange',x,y+.017,z,x,y+.065,z,.131,base);
  protect('north pavement disk lamp',x,z,.245,4.08,.245);
 }
 {
  const x=5.77,z=-9.72,y=plan.worldY(x,z);
  const h=6.17,cap=(t,side)=>[x,y+h+t*.42*(1-t),z+side*t*1.55];
  rod('North paired fixture street post',x,y,z,x,y+h+.22,z,.074,dark);
  rod('North paired fixture fluted base housing',x,y+.031,z,x,y+.92,z,.112,base);
  rod('Street post foot',x,y+.015,z,x,y+.057,z,.18,base);
  for(const side of [-1,1]){
   for(let i=0;i<7;i++)rod('Curved bracket section',...cap(i/7,side),...cap((i+1)/7,side),.027,dark);
   rod('Drop to downward street lens',x,y+h,z+side*1.55,x,y+h-.47,z+side*1.55,.029,dark);
   rod('Curved-arm fixture shell',x,y+h-.51,z+side*1.55,x,y+h-.445,z+side*1.55,.182,base);
   rod('Frosted enclosed fixture lens',x,y+h-.55,z+side*1.55,x,y+h-.51,z+side*1.55,.138,lamp);
  }
  protect('north paired streetlight',x,z,.35,h,.35);
  const w=.47,X=x+.57,Z=z+.19,Y=plan.worldY(X,Z);
  box('Low square streetside metal dispenser',X,Y+.49,Z,w,.98,.417,dark);
  box('Aged green panel inset',X,Y+.63,Z+.217,w-.077,.365,.029,
    mat('Kendall public notice soft green',0x46675b,.86));
  plate('Pavement-size public information face',X,Y+.67,Z+.237,w-.127,.132,label('KENDALL',{color:'#e5e7db',bgcolor:'#46675b'}));
  box('Dispenser quartz kickplate',X,Y+.07,Z+.219,w-.041,.10,.016,chalk);
  protect('small dispenser',X,Z,w+.045,1.02,.46);
 }
}
