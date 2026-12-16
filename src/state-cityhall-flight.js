import {statePathways} from './state-pathways.js';

const all=new Map([...statePathways().adjacency.values()].flat().map(x=>[x.id,x]));
const stair=all.get('state-100'),esc=all.get('state-102');
const freeze=Object.freeze,clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const wrap=(x,m)=>((x%m)+m)%m;
const H=stair.risers*.164,RUN=12.5,ENDS=1.13,HEAD=-.82,TOE=RUN+.82;
const BOX=freeze([-2.243,2.159,-17.4,17.62]);
const STAIR_X=freeze([-2.209,-.408]),STEP_X=freeze([.304,1.352]),COMB_X=freeze([.223,1.428]);
const E_X=(STEP_X[0]+STEP_X[1])*.5,SPEED=.5,STEP=.398;
const materialZ=freeze([[STAIR_X[1],.230,-.02,RUN+.032],[1.425,2.153,-.025,RUN+.042],
 [.168,STEP_X[0],HEAD+.001,TOE-.001],[STEP_X[1],1.50,HEAD+.001,TOE-.001]].map(freeze));
const closureZ=freeze([-.64,TOE-.123]);
export const STATE_CITYHALL_FLIGHT=freeze({
  lower:freeze({stair:stair.id,from:stair.from,to:stair.to,risers:stair.risers,escalator:esc.facility,direction:'up',pairedHeadPhotographed:true}),
  upperIsSeparate:true,exactLandingsSurveyed:false,joinsGame:false,
  fromY:0,toY:-H,run:RUN,stairTread:RUN/stair.risers,stairRise:H/stair.risers,
  beltNominal:SPEED,beltPitch:STEP,beltHead:HEAD,beltToe:TOE,stairX:STAIR_X,beltX:STEP_X,combX:COMB_X,
  beltsBarredWhenStoppedInDemo:true,box:BOX,skirtSolid:materialZ
});
// Slope changes gradually at either end of the mechanical run.
export const cityHallBeltHeight=z=>{
 const q=clamp(z,0,RUN),u=Math.min(q,RUN-q);
 const a=u<ENDS?u*u/(2*ENDS):u-ENDS*.5;
 return -H*(q>RUN*.5?1-a/(RUN-ENDS):a/(RUN-ENDS));
};
const profileStep=.015;
const segZ=[HEAD],segS=[0];
for(let z=HEAD;z<TOE-1e-10;){
 const n=Math.min(TOE,z+profileStep);
 segS.push(segS.at(-1)+Math.hypot(n-z,cityHallBeltHeight(n)-cityHallBeltHeight(z)));segZ.push(n);z=n;
}
const segment=(x,ys)=>{
 let a=0,b=ys.length-1;
 while(b-a>1){const m=(a+b)>>1;if(ys[m]>x)b=m;else a=m;}
 const t=(clamp(x,ys[a],ys[b])-ys[a])/(ys[b]-ys[a]);return [a,t];
};
export const cityHallBeltMetres=segS.at(-1);
export function cityHallBeltZ(s){
 const [a,t]=segment(s,segS);return segZ[a]+t*(segZ[a+1]-segZ[a]);
}
export function cityHallBeltArc(z){
 const [a,t]=segment(z,segZ);return segS[a]+t*(segS[a+1]-segS[a]);
}
export function cityHallEscalatorStep(s){
 // Forming treads fit between both stationary comb plates.
 const a=Math.max(0,s-STEP*.5),b=Math.min(cityHallBeltMetres,s+STEP*.5);
 if(b-a<=.00001)return null;
 const z0=cityHallBeltZ(a),z1=cityHallBeltZ(b);
 return {z0,z1,top:cityHallBeltHeight(cityHallBeltZ(clamp(s,0,cityHallBeltMetres))),h:.065+cityHallBeltHeight(z0)-cityHallBeltHeight(z1)};
}
export const cityHallBeltPhase=(t,on=true)=>wrap((on?t:0)*SPEED,STEP);
export const cityHallStepCount=Math.ceil(cityHallBeltMetres/STEP)+2;
export function cityHallStairSurface(z){
 if(z<=0)return 0;
 return -H*clamp(Math.ceil(z/(RUN/stair.risers))/stair.risers,0,1);
}
export function makeCityHallFlightMotion({running=true}={}){
 function passable(x,z,r=.22){
  if(x-r<BOX[0]||x+r>BOX[1]||z-r<BOX[2]||z+r>BOX[3])return false;
  if(materialZ.some(([a,b,c,d])=>x+r>a&&x-r<b&&z+r>c&&z-r<d))return false;
  if(!running&&x+r>COMB_X[0]&&x-r<COMB_X[1]&&closureZ.some(p=>Math.abs(z-p)<r+.032))return false;
  return true;
 }
 const onBelt=(x,z)=>x>STEP_X[0]&&x<STEP_X[1]&&z>HEAD&&z<TOE;
 const ground=(x,z)=>z<0?0:z>RUN?-H:(x>0?cityHallBeltHeight(z):-H*z/RUN);
 function move(p,v,dt,r=.22,extra=()=>true){
  let {x,z}=p,dx=v.x*dt,dz=v.z*dt;
  if(passable(x+dx,z,r)&&extra(x+dx,z,r))x+=dx;
  if(passable(x,z+dz,r)&&extra(x,z+dz,r))z+=dz;
  const carried=running&&onBelt(x,z);
  if(carried){
   const so=cityHallBeltArc(z),previous=z,sn=so-SPEED*dt;
   z=sn>=0?cityHallBeltZ(sn):HEAD+sn;
   if(!passable(x,z,r))z=previous;
  }
  return {x,z,y:ground(x,z),belt:carried};
 }
 return {running,passable,onBelt,ground,move,closureZ,beltCenter:E_X};
}
