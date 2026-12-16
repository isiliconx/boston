import {stateRailRegistration,STATE_RENDERED_RAIL_HEIGHTS as R} from './state-rail-registration.js';
import {OLD_HOUSE_PORTALS,STATE_OLD_HOUSE_CELLS} from './state-old-house-plan.js';
import {statePathways} from './state-pathways.js';
import {insideStreetPolygon} from './street-navigation.js';

// Preliminary capture clearance; not an invitation to treat the 1907
// cross-section as modern survey. Layout legs follow different elevation
// strata and their real long north-south approach, especially 70022.
const source=statePathways(),O=source.origin;
const edge=new Map([...source.adjacency.values()].flat().map(e=>[e.id,e]));
const world=p=>[p[0]+O.x,p[1]+O.z];
// Raw lateral polygons remain as contextual evidence only. The modern
// Blue photo puts the boardable sides outside the paired running tracks
// (north for Bowdoin, south for Wonderland). Candidate platform mouths
// are fit to a rail clearance envelope, then the source mismatch is
// reported separately. A mouth never "works" just by landing in bad data.
const away={'70041':-1,'70042':1,'70022':1,'70023':1};
function platformNode(id,axisStation){
 const f=stateRailRegistration(id),j=f.axis,a=axisStation+(j===0?O.x:O.z);
 const center=f.lateral(a)-(j===0?O.z:O.x),med=center+away[id]*3.05;
 return Object.freeze({p:j===0?[axisStation,med]:[med,axisStation],y:f.platformY});
}
const inBlue=platformNode('70041',8.35),outBlue=platformNode('70042',8.85),northOrange=platformNode('70023',4.40),southOrange=platformNode('70022',166.55);
const floor=R.street,solid={
 '70041':{minus:2.48,plus:1.46},'70042':{minus:1.46,plus:2.48},
 '70022':{minus:1.47,plus:2.36},'70023':{minus:1.47,plus:2.36}
};
const H=(P,y)=>[P[0],y,P[1]];
const foot=(name)=>{const c=STATE_OLD_HOUSE_CELLS.find(r=>r.id===name);return [c.a[0],floor+c.y0,c.a[1]];};
const path=(id,platform,ids,natural,points,gradeProps={})=>Object.freeze({id,platform,edges:Object.freeze(ids),
 points:points.map(Object.freeze),radius:1.22,length:natural,mode:'stairs and linked corridor',...gradeProps});
const connectors=[
 path('old-house-to-bowdoin','70041',['state-234','state-231'],16.4592,
   [foot('bowdoin-branch'),[-8.1,inBlue.y,-3.52],[.06,inBlue.y,-2.84],H(inBlue.p,inBlue.y)],
   {role:'separate north Blue approach',stairsAuthored:'bowdoin-branch',expected:'east beneath street'}),
 path('old-house-to-wonderland','70042',['state-238','state-235'],17.6784,
   [foot('wonderland-stairs'),[-5.61,outBlue.y,12.42],[.76,outBlue.y,10.84],H(outBlue.p,outBlue.y)],
   {role:'separate south Blue approach',stairsAuthored:'wonderland-stairs',expected:'east beneath street'}),
 path('old-house-to-oak-grove','70023',['state-094','state-060'],8.8392,
   [foot('oak-grove-branch'),[-28.07,floor+STATE_OLD_HOUSE_CELLS.find(c=>c.id==='oak-grove-branch').y0,2.27],[-31.26,northOrange.y,3.78],H(northOrange.p,northOrange.y)],
   {role:'lower Orange approach',stairsAuthored:'oak-grove-branch',expected:'below upper Orange passage'}),
 path('old-house-to-forest-hills','70022',['state-092','state-181'],161.544,
   [foot('forest-hills-passage-stairs'),[-29.21,0.0,11.19],[-45.49,-.16,20.21],[-49.06,-.69,69.52],[-53.96,-1.27,100.40],[-67.79,-1.97,125.10],[-82.85,southOrange.y,152.84],H(southOrange.p,southOrange.y)],
   {mode:'elongated passage, two flights, north-side branch',width:2.21,stairsAuthored:'forest-hills-passage-stairs'})
].map(route=>{
 const c=STATE_OLD_HOUSE_CELLS.find(q=>q.id===route.stairsAuthored),e=edge.get(route.edges[0]),resolved=!!c&&Math.abs(e?.risers??0)===c.stairs&&c.up&&c.down;
 if(!resolved)throw Error('State spatial branch lost the source stairs '+route.id);
 const p=[c.b[0],floor+c.y1,c.b[1]],lower=route.points[0],
  slope=Math.abs((lower[1]-p[1])/Math.hypot(lower[0]-p[0],lower[2]-p[2]));
 return Object.freeze({...route,stair:{id:c.id,steps:c.stairs,landing:p,lower,slope}});
});
export function stateConnectionStudy(){
 return {origin:O,portals:OLD_HOUSE_PORTALS,connectors,usableForGameplay:false,
  status:'unregistered passages: check junction grade, tape distances, cross-line interruption and actual platform mouth location before drawing.'};
}
export function stateConnectionInterference(){
 const issues=[];
 for(const q of connectors)for(let j=1;j<q.points.length;j++){
  const a=q.points[j-1],b=q.points[j];
  const run=Math.hypot(a[0]-b[0],a[2]-b[2]),n=Math.round(run/.20)+1;
  for(let k=0;k<=n;k++){
   const t=k/n,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t,z=a[2]+(b[2]-a[2])*t;
   for(const [id,g] of Object.entries(solid)){
    const r=stateRailRegistration(id),p=world([x,z]),u=p[r.axis];
    const extent=r.platformExtent;
    // Outside the known station extent the tracks continue; use their
    // derived approach for "possible interference", not a surveyed bore.
    if(u<extent[0]-127||u>extent[1]+127)continue;
    const signed=p[1-r.axis]-r.lateral(u);
    if(signed>-g.minus-q.radius&&signed<g.plus+q.radius&&y<r.railDeck+4.06&&y+2.11>r.railDeck-.18){
     const hit={route:q.id,track:id,segment:j,kind:id===q.platform?'intended platform-side clearance':'check crossing with train bore'};
     // The intended final approach can share the passenger platform's
     // small clearance allowance, but not the running train's envelope.
     if(id===q.platform&&Math.abs(signed)>1.53+q.radius)continue;
     if(!issues.some(u=>u.route===q.id&&u.track===id&&u.segment===j))issues.push(hit);
    }
   }
  }
 }
 return issues;
}
export function stateConnectionGeometryRisk(){
 const out=[];
 for(const route of connectors){
  const r=stateRailRegistration(route.platform),end=route.points.at(-1),horiz=route.points.slice(1).reduce((q,b,i)=>{
   const a=route.points[i];return q+Math.hypot(a[0]-b[0],a[2]-b[2])
  },0),xy=p=>world([p[0],p[2]]),hit=insideStreetPolygon(xy(end),r.platform);
  if(!hit)out.push({route:route.id,kind:'community curb differs from photo-side envelope'});
  if(horiz<route.length*.60||horiz>route.length*1.56)out.push({route:route.id,kind:'length needs independent path check',dist:horiz,reference:route.length});
  if(route.stair.slope>.74)out.push({route:route.id,kind:'stair housing needs an additional landing',slope:route.stair.slope});
  for(let k=1;k<route.points.length;k++){
   const a=route.points[k-1],b=route.points[k],dh=Math.abs(a[1]-b[1]),run=Math.hypot(a[0]-b[0],a[2]-b[2]);
   if(dh>run*.085+.036)out.push({route:route.id,kind:'add a real flight or longer landing',k,dh,run});
  }
 }
 return out;
}
