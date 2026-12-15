// Reviewed public ways: Ball Square rail/sidewalk links 1120640049,
// 1120640047, 1120640046, 1013413418 (OpenStreetMap, ODbL); signed stair
// count balsq-015 from MBTA pathways. The game does not claim field-surveyed
// width, grade, or exact tread heights. The modeled bridge deck is above rail.
export const broadwayExit='gate/door-balsq-broadway';
const foot=[-4189.42,-4869.75],crest=[-4184.28,-4860.15];
// OSM 8604726 bridge and 1013413418 north sidewalk meet here.
const bridgeNorth=[[-4178.8,-4824.2],[-4164.1,-4817.6]];
const sidewalk=[[-4177.27,-4847.52],[-4172.73,-4842.30],[-4169.49,-4836.86],[-4171.92,-4831.44]];
const axis=(a,b)=>Math.atan2(a.x-b.x,b.s-a.s);
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
const blend=(a,b,t)=>({x:mix(a.x,b.x,t),s:mix(a.s,b.s,t),y:mix(a.y,b.y,t)});
const length=(a,b)=>Math.hypot(a.x-b.x,a.s-b.s);
export function mappedBroadway(q,stop,type){
 return q?.key===broadwayExit&&q.loose&&stop.parentId==='place-balsq'&&type==='surface'&&q.face!==0;
}
export function broadwayOpeningPreference(frame,stop,start,end){
 // The selected live platform may come from the original or fitted rail
 // datum, but the walkway is on the same geographic end in both.
 const forward=frame.point(stop.d+2).distanceTo({x:foot[0],y:frame.point(stop.d+2).y,z:foot[1]})<
   frame.point(stop.d-2).distanceTo({x:foot[0],y:frame.point(stop.d-2).y,z:foot[1]});
 const face=forward?1:-1;
 const [x,z]=[-4196.84,-4882.86];let d=stop.d;
 for(let i=0;i<4;i++){
  const p=frame.point(d),yaw=frame.yaw(d);
  d-=clamp((x-p.x)*Math.sin(yaw)+(z-p.z)*Math.cos(yaw),-70,70);
 }
 const q=face>0?Math.max(d,end-11.2):Math.min(d,start+11.2);
 return {pref:clamp(q,start+3.4,end-3.4),face,nearest:face>0?end:start};
}
export const newtonExit='gate/door-newtn-lake';
const lakeNodes=[
 // OpenStreetMap way 534601044 (west-side uphill approach), ending at the
 // MBTA door and the outside edge of its curb. Do not cross the other
 // directional tracks on OSM's distinct, independently mapped pads.
 [42.3226414,-71.2053244],[42.3226588,-71.2053443],
 [42.3226826,-71.2053877],[42.3226953,-71.2054107],
 [42.322706,-71.2054364],[42.3227168,-71.2054766],
 [42.3227218,-71.2055195],[42.3227214,-71.2055567],
 [42.3227126,-71.205601],[42.3227061,-71.2056239],
 [42.3226993,-71.2056424],
];
export function newtonExitPath(frame,q,option,terrainAt){
 if(q?.key!==newtonExit||q.face||q.side!==1||q.stopId!=='70169'||!option.steps.some(e=>e.id==='newtn-038')||!terrainAt)return null;
 const p=frame.point(q.d,q.x,q.y),theta=frame.yaw(q.d)-Math.PI/2;
 const c=Math.cos(theta),u=Math.sin(theta);
 const nodes=lakeNodes.map(([lat,lon])=>{
  const x=(lon+71.06)*82200,z=(42.356-lat)*111100;
  return {x:(x-p.x)*c-(z-p.z)*u,s:-((x-p.x)*u+(z-p.z)*c),y:terrainAt(x,z)-p.y};
 });
 if(nodes[0].s<q.run.length+1||nodes.at(-1).s<18)return null;
 // Tie the lightly rising path to the game's terrain datum. MBTA max slope
 // 8.3% bounds this build; it is not an instruction to raise the entire
 // ramp 2.07m above the real neighboring approach.
 const first=nodes[0],cut={x:0,s:q.run.length,y:0};
 const lead=Math.max(cut.s+.12,first.s-.66);
 const near=[{x:0,s:0,y:0},cut,{x:0,s:lead,y:Math.min(.067*(lead-cut.s),.135)}];
 let last=near.at(-1);
 for(let i=0;i<nodes.length;i++){
  const now=nodes[i],l=length(last,now);
  const y=Math.max(last.y,now.y+.164);
  now.y=Math.min(y,last.y+.067*l);last=now;
 }
 const result=makePublicRoute(q,[...near,...nodes],.485);
 if(!result)return null;
 return {...result,site:'lake',route:'Newton Highlands · Station Avenue',label:'Station Ave / Lake Ave',half:.755,material:'asphalt'};
}

export function broadwayPath(frame,q,option){
 const e=option.steps.find(e=>Math.abs(e.stairCount??0)===33&&e.mode===2);
 if(!e||e.stairCount<0)return null;
 const p=frame.point(q.d,q.x,q.y),theta=frame.yaw(q.d)+(q.face<0?Math.PI:0);
 const local=([x,z],y=0)=>({x:(x-p.x)*Math.cos(theta)-(z-p.z)*Math.sin(theta),s:-((x-p.x)*Math.sin(theta)+(z-p.z)*Math.cos(theta)),y});
 const a=local(foot),b=local(crest),rose=33*.171;
 const c=sidewalk.map(xz=>local(xz,rose));
 // The fallback Green trace may be offset laterally. Tie the approach to
 // the physical platform first and keep the stairs on its island axis.
 if(a.s<q.run.length+2.7||b.s<a.s+7||c.some((p,i)=>p.s<=(i?c[i-1].s:b.s)-.7))return null;
 // Move toward the survey centerline only after clearing the actual running
 // rails. Where mapping and simulation disagree, keep the route in gauge-safe
 // space. At street level the public sidewalk jog is exact in plan view.
 const nearX=Math.abs(a.x)<.78?a.x:0;
 const bendS=Math.min(a.s-2.0,Math.max(q.run.length+2.5,a.s*.54));
 const opening={x:0,s:0,y:0};
 const leading={x:0,s:q.run.length,y:q.run.rise};
 const near={x:nearX,s:bendS,y:0};
 const start={x:nearX,s:a.s,y:0};
 const end={x:nearX,s:b.s,y:rose};
 // The first/last metre transforms only become curved in flat sections.
 const controls=[opening,leading,near,start];
 const land=2.36,L=length(start,end),work=L-land;
 const footWalk=work*16/33;
 controls.push({x:nearX,s:start.s+footWalk,y:16*.171,stairs:16});
 controls.push({x:nearX,s:start.s+footWalk+land,y:16*.171});
 controls.push({...end,stairs:17});
 controls.push(...c);
 const route=makePublicRoute(q,controls,.69);
 if(!route)return null;
 return {...route,route:'Ball Square · Broadway',label:'Broadway',rose,site:'broadway',half:1.10,
  apron:{localNorth:bridgeNorth.map(v=>local(v,rose))}};
}

function makePublicRoute(q,controls,width){
 const pieces=[];let metre=0;
 for(let i=1;i<controls.length;i++){
  const a=controls[i-1],b=controls[i],span=length(a,b),metric=Math.hypot(span,b.y-a.y);
  if(span<.01)continue;
  pieces.push({a,b,d0:metre,d1:metre+metric,risers:b.stairs??0});
  metre+=metric;
 }
 const total=metre;
 if(pieces.length<2)return null;
 function at(d){
  const x=clamp(d,0,total),k=pieces.findIndex(p=>p.d1>=x);
  const e=pieces[k],n=(x-e.d0)/(e.d1-e.d0);
  return {...blend(e.a,e.b,n),risers:e.risers};
 }
 function heading(d){
  const a=at(d-.14),b=at(d+.14);
  return axis(a,b);
 }
 const lane=d=>mix(Math.max(.19,Math.min(.64,q.width*.5-.259)),width,clamp((d-q.run.length)*.48));
 return {at,heading,pieces,total,lane,cut:q.run.length};
}

export function footprintPoint(route,d,x=0){
 const p=route.at(d),angle=route.heading(d);
 return {x:p.x+x*Math.cos(angle),s:p.s+x*Math.sin(angle),y:p.y,angle};
}

// Preserve the standing support, crossarm and droppers, but move the pole
// out of the mapped center-island pedestrian prism. No wire is removed.
export function broadwaySpan(frame,d){
 if(frame.path?.route!=='Green-E')return false;
 const t=frame.point(d);
 const ax=-4199.5,az=-4887.0,bx=-4184.28,bz=-4860.15;
 const dx=bx-ax,dz=bz-az,L=dx*dx+dz*dz;
 const u=((t.x-ax)*dx+(t.z-az)*dz)/L;
 return u>-.07&&u<1.08&&Math.hypot(t.x-(ax+u*dx),t.z-(az+u*dz))<6.6;
}
