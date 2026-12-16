import {PARK_GREEN as P,parkGreenDeck,parkGreenCorner,PARK_GREEN_WALK as W} from './park-green-layout.js';

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),legs=[P.east,P.west],south=-47,north=34;
const roomWidth=l=>l.width*.5+.037,railClear=l=>l.width*.5-.11;
const RAY=Array.from({length:12},(_,i)=>[Math.cos(i*Math.PI/6),Math.sin(i*Math.PI/6)]);
const corners=legs.map(l=>parkGreenCorner(l));
const fixtureBoxes={
 east:[[-2.12,-1.47,3.21,4.74],[-3.11,-1.38,6.11,6.86]],
 west:[[1.49,2.04,.55,1.07],[-2.06,-1.54,5.32,5.98]]
};
function nearBox(x,s,[a,b,c,d],r){return x>=a-r&&x<=b+r&&s>=c-r&&s<=d+r;}
function deckPoint(leg,x,s,margin=0){
 const [a,b]=parkGreenDeck(leg.kind,s);
 if(x<a+margin||x>b-margin||s<south+margin||s>north-margin)return false;
 const [ax,as]=leg.transform([x,s]);
 if(as>.12-margin&&as<leg.length+.055+margin&&Math.abs(ax)<leg.width*.5+.18+margin)return false;
 if(fixtureBoxes[leg.kind].some(row=>nearBox(ax,as,row,margin)))return false;
 return true;
}
function lowerFloorPoint(p){
 if(corners.some(c=>c.inside(p,0)))return true;
 if(legs.some(l=>{const [x,s]=l.transform(p);return Math.abs(x)<=roomWidth(l)&&s>=l.length-.31&&s<=l.length+2.12;}))return true;
 const [x,s]=P.hall.transform(p);
 return Math.abs(x)<=P.hall.width*.5+.014&&s>=-P.hall.overlaps&&s<=P.hall.length+P.hall.overlaps;
}
function canLower(x,s,r){
 return lowerFloorPoint([x,s])&&RAY.every(([a,b])=>lowerFloorPoint([x+a*r,s+b*r]));
}
const zone=(kind,part)=>kind+'-'+part;
function upperEntry(leg,x,s,r){
 const [a,b]=leg.transform([x,s]);
 return b>=-.38&&b<=.56&&Math.abs(a)+r<=railClear(leg);
}
function enterLower(leg,x,s,r){
 const [xa,sa]=leg.transform([x,s]);
 return sa>=leg.length-.012&&sa<=leg.length+.445&&Math.abs(xa)+r<=railClear(leg)+.065;
}
export function parkGreenWalkHeight(p){
 if(p.zone==='lower')return P.hall.y;
 const leg=p.zone.startsWith('east')?P.east:P.west;
 return p.zone.endsWith('-stairs')?leg.y(leg.transform([p.x,p.s])[1]):0;
}
export const parkGreenWhere=p=>({
 'east-deck':'Track 4 · Government Center & North','east-stairs':'18 rises · stairs to the Green underpass',
 lower:'Paid Green Line passage · below tracks 2, 3 and 4',
 'west-stairs':'19 rises · stairs to Copley & West','west-deck':'Copley & West · Tracks 1 and 2'
})[p.zone];
export function makeParkGreenMotion(){
 const initial=(west=false)=>{const kind=west?'west':'east',a=W[kind+'Start'];return {x:a[0],s:a[1],zone:zone(kind,'deck'),t:0};};
 function attempt(q,x,s,r){
  if(q.zone==='lower'){
   for(const l of legs){
    const a=l.transform([q.x,q.s])[1],b=l.transform([x,s])[1];
    if(a>=l.length&&b<l.length&&enterLower(l,q.x,q.s,r)&&Math.abs(l.transform([x,s])[0])+r<=railClear(l)){
     q.zone=zone(l.kind,'stairs');return true;
    }
   }
   return canLower(x,s,r);
  }
  const l=q.zone.startsWith('east')?P.east:P.west;
  if(q.zone.endsWith('-deck')){
   if(upperEntry(l,x,s,r)){q.zone=zone(l.kind,'stairs');return true;}
   return deckPoint(l,x,s,r);
  }
  const [a,b]=l.transform([x,s]);
  if(b<-.38&&deckPoint(l,x,s,r)){q.zone=zone(l.kind,'deck');return true;}
  if(b>=l.length&&canLower(x,s,r)){q.zone='lower';return true;}
  return b>=-.42&&b<=l.length+.065&&Math.abs(a)+r<=railClear(l);
 }
 function update(p,v,dt,r=P.footingRadius){
  const delta=clamp(Number.isFinite(dt)?dt:0,0,.120),q={...p,t:p.t+delta},
   n=Math.max(1,Math.ceil(delta*Math.max(1,Math.hypot(v.x,v.s))/.025));
  for(let i=0;i<n;i++){
   const x=q.x+v.x*delta/n,s=q.s+v.s*delta/n;
   if(!Number.isFinite(x+s)||(x===q.x&&s===q.s))continue;
   if(attempt(q,x,s,r)){q.x=x;q.s=s;continue;}
   if(x!==q.x&&attempt(q,x,q.s,r))q.x=x;
   if(s!==q.s&&attempt(q,q.x,s,r))q.s=s;
  }
  return q;
 }
 return {initial,update};
}
export function parkGreenCanStand(kind,x,s,r=P.footingRadius){
 const leg=legs.find(l=>l.kind===kind);
 return kind==='lower'?canLower(x,s,r):!!leg&&deckPoint(leg,x,s,r);
}
