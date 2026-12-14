// At Bowdoin eastbound the operator enables local passenger controls.
// The train's existing stop, door interlock, clock and dwell still run the
// service; this only selects which doorway's two leaves follow that envelope.
// Source: MBTA Rules for Operations Employees, August 2023, HR21-D.
export const isBowdoinRelease=stop=>String(stop?.id)==='70038';
export const RELEASE_RATE=.70;
// Fit tolerance for the modeled car marker, not a published MBTA dimension.
export const onBowdoinMarker=(stop,d)=>isBowdoinRelease(stop)&&Math.abs(d-stop.d)<=2.0;

const states=new WeakMap();
const id=(car,side,z)=>car+':'+side+':'+z;
const key=gate=>gate?id(gate.car?.profile?gate.index:gate.car,gate.side,gate.z0??gate.z):null;
const blocked=Object.freeze({accepts:()=>false,request:()=>false,ready:()=>false,amount:()=>0,carAmount:()=>0,enabled:false,door:0,opening:false});
const clamped=n=>Math.max(0,Math.min(1,Number(n)||0));

export function bowdoinDoorState(train,stop){
 return states.get(train)??(isBowdoinRelease(stop)?blocked:null);
}

export function releaseOpeningFits(door,nav){
 const lo=nav?.releaseStart,hi=nav?.releaseEnd,a=door?.d,w=door?.half;
 if(!(Number.isFinite(lo)&&Number.isFinite(hi)&&Number.isFinite(a)&&w>0))return false;
 const edgeA=a-w-.035,edgeB=a+w+.035,s=door.side;
 return lo<=edgeA&&edgeB<=hi&&!!nav.sample(edgeA,s)?.inBounds&&!!nav.sample(edgeB,s)?.inBounds;
}

class Bank{
 constructor(){
  this.enabled=false;this.leaves=new Map();this.asked=new Set();
  this.clock=0;this.allowed=new Set();this.fit=null;this.dwell=Infinity;
 }
 get door(){return Math.max(0,...this.leaves.values())}
 get opening(){return this.enabled&&this.asked.size>0}
 accepts(gate){return this.allowed.has(key(gate))}
 ready(car,side,z){return this.enabled&&this.allowed.has(id(car,side,z))}
 amount(car,side,z){return this.leaves.get(id(car,side,z))??0}
 carAmount(car){let n=0;const start=car+':';for(const [k,v] of this.leaves)if(k.startsWith(start))n=Math.max(n,v);return n;}
 request(gate,minDwell=0){
  const k=key(gate);
  if(!this.enabled||!this.allowed.has(k)||this.dwell<minDwell)return false;
  this.asked.add(k);
  return true;
 }
 update({train,stop,d,side,nav,door,confirmed,remainingDwell},dt,geometry){
  const local=isBowdoinRelease(stop),envelope=clamped(door);
  const ready=!!(local&&onBowdoinMarker(stop,d)&&confirmed&&side&&nav);
  this.dwell=Number.isFinite(remainingDwell)?Math.max(0,remainingDwell):Infinity;
  if(ready&&(!this.fit||nav!==this.fit.nav||side!==this.fit.side||Math.abs(d-this.fit.d)>.004)){
   this.fit={nav,d,side};
   const gates=geometry({train,d,side,nav}).filter(g=>releaseOpeningFits(g,nav));
   this.allowed=new Set(gates.map(key));
  }
  if(!ready)this.asked.clear();
  this.enabled=ready;
  for(const k of new Set([...this.leaves.keys(),...this.asked])){
   const n=this.leaves.get(k)??0;
   const commanded=ready&&this.allowed.has(k)&&this.asked.has(k);
   const next=Math.max(0,Math.min(envelope,n+dt*(commanded?RELEASE_RATE:-.56)));
   if(next>0)this.leaves.set(k,next);else this.leaves.delete(k);
  }
 }
}

export function stepBowdoinDoors(train,context,dt,geometry){
 if(!train?.cars?.length)return null;
 let b=states.get(train);
 if(!isBowdoinRelease(context.stop)&&!b)return null;
 if(!b){b=new Bank();states.set(train,b)}
 b.update({...context,train},Math.max(0,Number(dt)||0),geometry);
 if(!isBowdoinRelease(context.stop)&&context.door<=0&&!b.leaves.size){
  states.delete(train);return null;
 }
 return b;
}
