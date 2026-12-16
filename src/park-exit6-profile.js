// Shared continuous escalator deck/carry metric. No local station state or
// Three dependency. The 42 seconds is MBTA’s published traversal estimate,
// not a manufacturer speed or verified live operation.
export const PARK_EXIT6_TRAVERSE_SECONDS=42;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const LANDING=1.29,ROLL_IN=1.17;
function parts(L){const terminal=Math.min(L*.11,LANDING),a=terminal,b=L-terminal,roll=Math.min((b-a)*.24,ROLL_IN);return {a,b,roll};}
export function parkBeltProfile(length,rise,s){
 const {a,b,roll}=parts(length),p=clamp(s-a,0,b-a),m=Math.min(p,b-a-p);
 const twice=m<roll?m*m/(roll*2):m-roll*.5;
 return -rise+(p>(b-a)*.5?1-twice/(b-a-roll):twice/(b-a-roll))*rise;
}
const cache=new Map();
function sampled(length,rise){
 const key=length+':'+rise;if(cache.has(key))return cache.get(key);
 const n=Math.ceil(length/.021),span=length/n,arc=[0];let last=-rise;
 for(let i=1;i<=n;i++){
  const h=parkBeltProfile(length,rise,i*span);arc.push(arc.at(-1)+Math.hypot(span,h-last));last=h;
 }
 const data={span,arc,end:arc.at(-1)};cache.set(key,data);return data;
}
export function parkBeltDistance(length,rise,s){
 const {span,arc,end}=sampled(length,rise);if(s>=length)return end;
 const a=clamp(s/span,0,arc.length-1),i=Math.floor(a);return arc[i]+(arc[i+1]-arc[i])*(a-i);
}
export function parkBeltPosition(length,rise,arcDistance){
 const {arc,span,end}=sampled(length,rise),a=clamp(arcDistance,0,end);let lo=0,hi=arc.length-1;
 while(hi-lo>1){const m=(lo+hi)>>1;if(arc[m]>a)hi=m;else lo=m;}
 return span*(lo+(a-arc[lo])/(arc[hi]-arc[lo]));
}
export const parkBeltSpeed=(length,rise)=>sampled(length,rise).end/PARK_EXIT6_TRAVERSE_SECONDS;
