import {applyParkRail,parkRevenueTrack,parkGreenDeckDatum,parkRailLocal,PARK_GREEN_GAME_RAIL_HEIGHT} from './park-green-fit.js';
import {mappedKenmoreCenter,fitKenmoreWeight,makeKenmoreIncline,kenmoreVertical,kenmoreBerthX} from './kenmore-fit.js';
import {COPLEY,COPLEY_RAIL} from './copley-datum.js';
import {islandDatum,islandSpacing,medfordDeck} from './level-decks.js';
import {Vector3,Quaternion,Euler} from 'three';
import {getTerrain} from './city-terrain.js';
import {throughPattern,sharedMetricFrame} from './through-track.js';
import {withTerminalLead} from './terminal-leads.js';
import {distanceMeters} from './transit.js';
import {platformHalfLength,stationHalfLength,gaugeEnvelope,profile as stationProfile} from './station-profiles.js';

export const project=(lon,lat)=>({x:(lon+71.06)*82200,z:(42.356-lat)*111100});
export const unproject=(x,z)=>({lon:x/82200-71.06,lat:42.356-z/111100});
export const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export const mix=(a,b,x)=>a+(b-a)*x;
export function smooth(a,b,v){const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)}
export const tau=Math.PI*2;
export const lightRail=p=>p.route.startsWith('Green')||p.route==='Mattapan';
export const sectionAt=(p,d)=>p.sections.find(s=>d<s.end)??p.sections.at(-1);
export const stopAfter=(p,d)=>{const i=p.stops.findIndex(s=>s.d>d);return i===-1?p.stops.length-1:i};
export const nearestStop=(p,d)=>{const i=stopAfter(p,d);return i>0&&d-p.stops[i-1].d<p.stops[i].d-d?i-1:i};

// Two separately fitted GTFS traces can put the same modeled station on
// different levels. Park's Red tracks serve one central deck; fit them to one
// modeled rail datum and equal/opposite grades instead. This is a design
// elevation derived from the local terrain, not an MBTA survey benchmark.
const parkDatum=project(-71.062947,42.356591);
const parkGreenStops=new Set(['70196','70197','70198','70199','70200']);
const parkGreenBerth=(path,stop)=>path.route.startsWith('Green-')&&stop.parentId==='place-pktrm'&&parkGreenStops.has(stop.id);
const parkRedBerth=(path,stop)=>{
  const stopId=['70075','70076'][path.direction];
  return path.route==='Red'&&/^Red-[13]-[01]$/.test(path.id)&&
    stop.parentId==='place-pktrm'&&stop.id===stopId&&stop.side===0&&stop.layout==='dual';
};

// Harvard Square's ramps and stair connect stacked boarding levels. GTFS
// documents 28 risers between the platforms, but not the survey height.
// Use 171 mm reconstructed risers; the cap on ramp grades is not rail grade.
export const HARVARD_DECK_SEPARATION=28*.171;
export const HARVARD_STOP_ID=Object.freeze({lower:'70067',upper:'70068'});
const harvardDatum=project(-71.118814,42.374663);
const porterDatum=project(-71.119149,42.3884);
export const PORTER_DECK_SEPARATION=22*.171;
export const PORTER_STOP_ID=Object.freeze({lower:'70066',upper:'70065'});
// A MassDOT planning comparison rounds Porter to 105 feet deep. Use that
// as a rounded design level for the lower floor, not an as-built rail grade.
const PORTER_LOW_PLATFORM_DEPTH=105*.3048;
function harvardLevel(path,stop,type){
  if(type!=='tunnel'||path.route!=='Red'||stop.parentId!=='place-harsq')return null;
  if(stop.id===HARVARD_STOP_ID.lower&&path.direction===0)return 'lower';
  if(stop.id===HARVARD_STOP_ID.upper&&path.direction===1)return 'upper';
  return null;
}
function porterLevel(path,stop,type){
  if(type!=='tunnel'||path.route!=='Red'||stop.parentId!=='place-portr')return null;
  if(stop.id===PORTER_STOP_ID.upper&&path.direction===0)return 'upper';
  if(stop.id===PORTER_STOP_ID.lower&&path.direction===1)return 'lower';
  return null;
}

const paths=new WeakMap();
export function mapGeometry(p){
  if(paths.has(p))return paths.get(p);
  const points=[];
  let d=0;
  for(let i=0;i<p.points.length;i++){
    if(i){const len=distanceMeters(p.points[i-1],p.points[i]);if(len<.001)continue;d+=len}
    points.push({...project(...p.points[i]),d});
  }
  // Keep the unused half of an actual loop out of passenger snaps and
  // trip lengths, yet let the car geometry and its end overhang follow it.
  let rail=points;
  const turn=p.turnback;
  if(turn){
    const outbound=turn.departure,spur=[];
    let mark=outbound?0:d,prev=outbound?p.points[0]:p.points.at(-1);
    for(const sample of outbound?[...turn.extension].reverse():turn.extension){
      mark+=(outbound?-1:1)*distanceMeters(prev,sample);
      spur.push({...project(...sample),d:mark});prev=sample;
    }
    rail=outbound?[...spur.reverse(),...points]:[...points,...spur];
  }
  const at=d=>{
    let lo=1,hi=rail.length-1;
    while(lo<hi){const k=(lo+hi)>>1;if(rail[k].d<d)lo=k+1;else hi=k}
    const a=rail[lo-1],b=rail[lo],t=(d-a.d)/(b.d-a.d);
    return {x:mix(a.x,b.x,t),z:mix(a.z,b.z,t),yaw:Math.atan2(b.x-a.x,a.z-b.z)};
  };
  const geo={points,at,length:d};
  paths.set(p,geo);
  return geo;
}

export function createFrame(path,terrain,alignment){
  const lane=alignment?.profiles?.[path.id];
  const {at,length}=mapGeometry(path);
  const light=lightRail(path),step=2,margin=270;
  const n=Math.ceil((length+2*margin)/step)+1;
  const x=new Float64Array(n),y=x.slice(),z=x.slice(),spacing=x.slice(),yaw=x.slice(),pitch=x.slice();
  const sections=path.sections;
  const islands=path.stops.filter(s=>s.side<=0);
  const elevated=[];
  for(let i=0;i<sections.length;i++){
    const s=sections[i];
    if(s.type!=='bridge'&&s.type!=='viaduct')continue;
    const prev=elevated.at(-1);
    if(prev&&s.start<=prev.end+2){prev.end=s.end;prev.bridge||=s.type==='bridge'}
    else elevated.push({start:s.start,end:s.end,bridge:s.type==='bridge'});
  }
  const rx=x.slice(),rz=z.slice();
  for(let i=0;i<n;i++){
    const d=i*step-margin;
    const a=at(d);rx[i]=a.x;rz[i]=a.z;
    let h=0,extra=0;
    for(const s of islands){
      const dist=Math.abs(d-s.d);
      if(dist<240)extra=Math.max(extra,1-smooth(light?34:85,light?115:218,dist));
    }
    spacing[i]=4.35+3.35*extra;
    if(lane){
      const t=clamp(d,0,length)/lane.step;
      const k=clamp(Math.floor(t),0,lane.offsets.length-2);
      const u=clamp((t-k)/Math.min(1,length/lane.step-k),0,1);
      const offs=mix(lane.offsets[k],lane.offsets[k+1],u);
      const before=at(d-8),after=at(d+8);
      const tangent=Math.atan2(after.x-before.x,before.z-after.z);
      rx[i]+=offs*Math.cos(tangent);
      rz[i]+=offs*Math.sin(tangent);
      spacing[i]=Math.max(spacing[i],mix(lane.spacing[k],lane.spacing[k+1],u));
    }
    for(const e of elevated){
      const len=e.end-e.start;
      const amp=e.bridge?8:clamp(len*.032,1.9,7.5);
      const taper=clamp(amp*37.5,96,312);
      const approach=smooth(e.start-taper*.65,e.start+taper*.35,d);
      const departure=1-smooth(e.end-taper*.35,e.end+taper*.65,d);
      h=Math.max(h,amp*approach*departure);
    }
    y[i]=h;
  }
  if(terrain){
    // Ground truth is a bare-earth raster, not the rail profile. Smooth out
    // platform bumps and riverbed samples, and constrain modeled grades.
    const surface=x.slice(),filtered=x.slice(),tunnel=sections.filter(s=>s.type==='tunnel');
    for(let i=0;i<n;i++){
      const d=i*step-margin;
      const floor=getTerrain(terrain,rx[i],rz[i])+.70;
      const tube=tunnel.find(t=>d>=t.start&&d<t.end);
      const cut=tube?12*smooth(0,390,Math.min(d-tube.start,tube.end-d)):0;
      surface[i]=Math.max(-.21,floor)-cut+y[i]*(1-clamp((floor-1)/36,0,.3));
    }
    function smoothProfile(input,output,k){
      const width=2*k+1;let sum=0;
      const val=j=>input[clamp(j,0,n-1)];
      for(let i=-k;i<=k;i++)sum+=val(i);
      for(let i=0;i<n;i++){output[i]=sum/width;sum+=val(i+k+1)-val(i-k)}
    }
    smoothProfile(surface,filtered,38);
    smoothProfile(filtered,y,27);
    const limit=(light?.044:.036)*step;
    for(let i=1;i<n;i++)y[i]=clamp(y[i],y[i-1]-limit,y[i-1]+limit);
    for(let i=n-2;i>=0;i--)y[i]=clamp(y[i],y[i+1]-limit,y[i+1]+limit);
    smoothProfile(y,filtered,12);
    y.set(filtered);
    if(path.turnback){
      // Use one elevation on the shared one-way platform. The State
      // raster is the ground below the PCC structure, not the deck. A
      // modeled clearance, not a claimed survey datum, closes that gap.
      const pcc=path.turnback.stopId==='70261';
      const atD=path.turnback.departure?0:length,center=at(atD);
      const datum=getTerrain(terrain,center.x,center.z)+(pcc?5.92:.255);
      for(let i=0;i<n;i++){
        const d=i*step-margin-atD;
        const gap=Math.max(0,(pcc?-61:-38)-d,d-(pcc?164:40));
        const target=mix(datum,y[i],smooth(0,pcc?263:76,gap));
        y[i]=clamp(target,datum-.039*gap,datum+.039*gap);
      }
      const k=clamp(Math.round((atD+margin)/step),0,n-1);
      for(const dir of [-1,1])for(let i=k+dir;i>=0&&i<n;i+=dir)
        y[i]=clamp(y[i],y[i-dir]-limit,y[i-dir]+limit);
      smoothProfile(y,filtered,6);y.set(filtered);
    }
  }
  // GTFS shapes include coarsely sampled street curves; a short Gaussian
  // filter removes heading jumps without replacing the alignment by splines.
  const radius=light?9:16,sigma=radius*.39;
  const weights=Array.from({length:radius+1},(_,k)=>Math.exp(-.5*(k/sigma)**2));
  for(let i=0;i<n;i++){
    let sum=0;
    for(let j=Math.max(0,i-radius);j<=Math.min(n-1,i+radius);j++){
      const w=weights[Math.abs(j-i)];x[i]+=rx[j]*w;z[i]+=rz[j]*w;sum+=w;
    }
    x[i]/=sum;z[i]/=sum;
  }
  // MBTA's heavy-rail feed represents the centerline. Render the chosen
  // track on its right, with space between tracks for island platforms.
  if(lane){
    const sp=spacing.slice();
    for(let i=0;i<n;i++){
      let total=0;
      for(let j=-9;j<=9;j++)total+=sp[clamp(i+j,0,n-1)]*(10-Math.abs(j));
      spacing[i]=total/100;
    }
  }else if(!light){
    for(let i=1;i<n-1;i++){
      const a=Math.atan2(x[Math.max(i-4,0)]-x[Math.min(i+4,n-1)],z[Math.max(i-4,0)]-z[Math.min(i+4,n-1)]);
      rx[i]=x[i]+Math.cos(a)*spacing[i]/2;rz[i]=z[i]-Math.sin(a)*spacing[i]/2;
    }
    x.set(rx);z.set(rz);
  }
  let returnSeam=null;
  if(lane&&path.turnback){
    // Where an actual loop becomes parallel track, hand the return rail
    // back to the same pair already drawn by the main stem. A second,
    // independently extrapolated pair would put a third rail under a car.
    const first=path.turnback.departure,sign=first?1:-1,base=first?0:length;
    const pcc=path.turnback.stopId==='70261';
    const arm=pcc?(first?99:198):(first?137:128),spur=base-sign*arm;
    const sx=sample(x,spur),sz=sample(z,spur);
    let best=Infinity,junction=0;
    for(let q=54;q<265;q+=.1){
      const d=base+sign*q;
      const e=Math.hypot(sx-sample(x,d),sz-sample(z,d));
      if(e<best){best=e;junction=q}
    }
    const stem=base+sign*junction;
    returnSeam={spur,stem};
    for(let i=0;i<n;i++){
      const relative=(base+margin-i*step)*sign;
      const blend=smooth(arm-44,arm-5,relative);
      if(blend<=0)continue;
      const d=stem+sign*(relative-arm),s=sample(spacing,d);
      const yaw=Math.atan2(sample(x,d-3)-sample(x,d+3),sample(z,d-3)-sample(z,d+3));
      x[i]=mix(x[i],sample(x,d)-s*Math.cos(yaw),blend);
      z[i]=mix(z[i],sample(z,d)+s*Math.sin(yaw),blend);
      y[i]=mix(y[i],sample(y,d),blend);
    }
    const k=clamp(Math.round((base+margin)/step),0,n-1);
    for(let i=k-sign;i>=0&&i<n;i-=sign)y[i]=clamp(y[i],y[i+sign]-.041*step,y[i+sign]+.041*step);
  }
  for(let i=0;i<n;i++){
    const a=Math.max(i-1,0),b=Math.min(i+1,n-1);
    yaw[i]=Math.atan2(x[a]-x[b],z[a]-z[b]);
    if(i)yaw[i]-=tau*Math.round((yaw[i]-yaw[i-1])/tau);
    pitch[i]=Math.atan2(y[b]-y[a],step*(b-a));
  }
  function sample(arr,d){
    const t=(d+margin)/step,k=clamp(Math.floor(t),2,n-4);
    return mix(arr[k],arr[k+1],t-k);
  }
  const curve=d=>(sample(yaw,d+5)-sample(yaw,d-5))/10;
  const frame=d=>{
    const heading=sample(yaw,d),grade=sample(pitch,d);
    const quaternion=new Quaternion().setFromEuler(new Euler(grade,heading,0,'YXZ'));
    return {position:new Vector3(sample(x,d),sample(y,d),sample(z,d)),quaternion,spacing:sample(spacing,d),yaw:heading,pitch:grade};
  };
  frame.point=(d,offset=0,alt=0)=>{
    const a=sample(yaw,d);
    return new Vector3(sample(x,d)+offset*Math.cos(a),sample(y,d)+alt,sample(z,d)-offset*Math.sin(a));
  };
  frame.curve=curve;
  frame.yaw=d=>sample(yaw,d);
  frame.pitch=d=>sample(pitch,d);
  frame.spacing=d=>sample(spacing,d);
  frame.lengthMeters=length;
  frame.returnSeam=returnSeam;
  frame.path=path;
  return frame;
}

// GTFS chainage is defined on a coarse operational shape. A station-to-station
// chord can be many metres away from the independently mapped running rail;
// occasionally a GTFS vertex even doubles back a few metres. Reparameterize
// the corrected centreline by geometric arc length for all vehicle, sleeper,
// platform, wheel and audio motion. Reports and published stops retain their
// native chainages and are converted at the boundary, not on every render.
// The bare-earth elevation is not top-of-rail. Keep the baseline at paved
// running, bridges and viaducts; fit a shallow, constant grade through the
// modeled berths of underground and separated surface stations.
// The inherited Cambridge approaches put nominally parallel tracks at
// different heights and left too little room for a descent from the span to
// Kendall's shared platform. Use one designed vertical curve on the land-side
// approach. Tie back into unchanged rail before its first mapped support
// (x = -1546); this is not an as-built elevation survey.
const kendallRail=-6.42,kendallLip=-2034,kendallJoin=-1575,kendallJoinHeight=9.145;
const kendallEndGrade=-.008,kendallEaseIn=54,kendallEaseOut=75;
const kendallRise=(kendallJoinHeight-kendallRail-kendallEndGrade*kendallEaseOut/2)/
  (kendallJoin-kendallLip-(kendallEaseIn+kendallEaseOut)/2);
const kendallEnd=-1558,kendallBlend=-1590;
const kendallStation=path=>path.route==='Red'?path.stops.find(s=>s.parentId==='place-knncl'):null;
const towardBridge=(path,d,k)=> (d-k.d)*(path.direction===0?1:-1);
export function kendallBridgeApproach(path,d,x){
  const k=kendallStation(path);
  return !!k&&towardBridge(path,d,k)>65&&towardBridge(path,d,k)<560&&x<kendallEnd;
}
function kendallProfile(x){
  const u=x-kendallLip,span=kendallJoin-kendallLip;
  if(u<=0)return kendallRail;
  if(u>=span)return kendallJoinHeight+kendallEndGrade*(u-span);
  const integratedSmooth=t=>t*t*t*(1-.5*t);
  if(u<kendallEaseIn)return kendallRail+kendallEaseIn*kendallRise*integratedSmooth(u/kendallEaseIn);
  const v=u-(span-kendallEaseOut);
  const straight=kendallRail+kendallRise*(u-kendallEaseIn/2);
  return v<=0?straight:straight+kendallEaseOut*(kendallEndGrade-kendallRise)*integratedSmooth(v/kendallEaseOut);
}
function fitBerths(path,x,y,z,terrain,border,limit,fitCopley){
  const n=y.length,desired=y.slice(),delta=new Float64Array(n),weight=delta.slice(),core=delta.slice();
  const lock=new Uint8Array(n),roof=delta.slice(),sharedCore=delta.slice().fill(NaN),kendallCore=new Uint8Array(n),copleyCore=new Uint8Array(n);
  const ceiling=lightRail(path)?.044:.041,cap=new Float64Array(n).fill(ceiling);
  const surveyed=type=>type==='bridge'||type==='street'||type==='viaduct';
  let sectionIndex=0;
  const k=kendallStation(path);
  for(let i=0;i<n;i++){
    const d=i-border;
    while(sectionIndex<path.sections.length-1&&d>=path.sections[sectionIndex].end)sectionIndex++;
    const section=path.sections[sectionIndex],type=section.type;
    // A shared short turn samples this frame on a fractional metre grid.
    // Lock both interpolation endpoints of a protected surface boundary.
    lock[i]=surveyed(type)||
      d-section.start<1&&surveyed(path.sections[sectionIndex-1]?.type)||
      section.end-d<1&&surveyed(path.sections[sectionIndex+1]?.type)?1:0;
    if(k&&towardBridge(path,d,k)>=67&&towardBridge(path,d,k)<559)lock[i]=1;
    if(type==='tunnel')roof[i]=5.95;
  }
  const read=d=>{const u=clamp(d+border,0,n-1),i=Math.min(n-2,Math.floor(u));return mix(y[i],y[i+1],u-i)};
  for(const stop of path.stops){
    const type=sectionAt(path,stop.d).type;
    if(type!=='tunnel'&&type!=='surface')continue;
    const harvard=harvardLevel(path,stop,type),porter=porterLevel(path,stop,type);
    const stack=harvard||porter;
    const half=platformHalfLength(path.route,stop),reach=half+(parkRedBerth(path,stop)?940:porter?753:harvard?455:lightRail(path)?215:340);
    const hall=type==='tunnel'?stationHalfLength(path.route,stop):0;
    const hallRoof=hall?Math.max(5.37,stationProfile(path.route,stop,type,path.direction,path.headsign).roof??5.65)+.42:0;
    const redPark=type==='tunnel'&&parkRedBerth(path,stop);
    const sharedPark=redPark||type==='tunnel'&&parkGreenBerth(path,stop);
    const kendall=stop.parentId==='place-knncl'&&path.route==='Red'&&type==='tunnel';
    const copley=fitCopley&&stop.parentId===COPLEY&&path.route.startsWith('Green-')&&type==='tunnel';
    const fixedDeck=sharedPark||stack||kendall||copley;
    const grade=stack||kendall||copley?0:sharedPark?(path.direction===0?-.005:.005):clamp((read(stop.d+half)-read(stop.d-half))/(2*half),-.005,.005);
    // The adjoining upper and lower platforms differ by the reconstructed
    // 21 risers. Fit the platform elevations, not the heads of rail: Green
    // has a low platform and Red is level with an elevated car floor.
    const anchor=sharedPark?getTerrain(terrain,parkDatum.x,parkDatum.z)-13.0-
      (redPark?21*.174:0)-gaugeEnvelope(path.route).height:
      kendall?kendallRail:copley?COPLEY_RAIL:
      harvard?getTerrain(terrain,harvardDatum.x,harvardDatum.z)-11.6-(harvard==='lower'?HARVARD_DECK_SEPARATION:0):
      porter?getTerrain(terrain,porterDatum.x,porterDatum.z)-PORTER_LOW_PLATFORM_DEPTH-gaugeEnvelope(path.route).height+
        (porter==='upper'?PORTER_DECK_SEPARATION:0):read(stop.d);
    for(let i=Math.max(0,Math.ceil(border+stop.d-reach));i<Math.min(n,border+stop.d+reach);i++){
      const d=i-border-stop.d,dist=Math.abs(d);
      if(lock[i]||dist>=reach)continue;
      const t=clamp((dist-half-3)/(reach-half-3),0,1);
      const fade=1-t**3*(10+t*(-15+6*t));
      const correction=anchor+d*grade-y[i];
      const crown=smooth(half+4,half+(lightRail(path)?30:44),dist);
      cap[i]=Math.min(cap[i],mix(.005,ceiling,crown));
      if(roof[i]&&dist<hall+16)roof[i]=Math.max(roof[i],mix(hallRoof,roof[i],smooth(hall,hall+16,dist)));
      // Pitch uses three samples to each side and a sub-meter interpolation.
      // Pin that full stencil at a shared deck, including the end door.
      if(dist<=half+(fixedDeck?5:3)||copley&&x[i]>=-1511&&x[i]<=-1396){
        // Avoid washing out a station tangent with the neighboring ramp.
        delta[i]=(core[i]?delta[i]:0)+correction;core[i]++;
        if(fixedDeck)sharedCore[i]=anchor+d*grade;
        if(kendall)kendallCore[i]=1;
        if(copley)copleyCore[i]=1;
      }else if(!core[i]){delta[i]+=correction*fade;weight[i]+=fade}
    }
  }
  const lower=new Float64Array(n),upper=lower.slice();
  const active=new Uint8Array(n);
  for(let i=0;i<n;i++){
    const moved=core[i]||weight[i];
    if(moved)desired[i]+=delta[i]/(core[i]||Math.max(1,weight[i]));
    active[i]=moved?1:0;
    lower[i]=moved?-Infinity:y[i];
    // Use the known ground mesh only as a ceiling. If the inherited rail
    // already lacks model roof cover near a portal, do not make it worse.
    upper[i]=!moved?y[i]:roof[i]?Math.max(y[i],getTerrain(terrain,x[i],z[i])-roof[i]):Infinity;
    // Keep Kendall on the fixed physical-world datum at all four berths.
    // Its platform cover is checked directly by the modeled-terrain audit;
    // do not independently lower either track to satisfy a generic roof.
    // At other paired decks, retain the existing cover constraint.
    if(Number.isFinite(sharedCore[i]))lower[i]=upper[i]=kendallCore[i]||copleyCore[i]?sharedCore[i]:Math.min(sharedCore[i],upper[i]);
  }
  const edge=cap.slice();
  for(let i=1;i<n;i++)edge[i]=Math.min(cap[i-1],cap[i]);
  // If measured hard ties bracket an unusually steep short interval, add
  // the minimum grade capacity to its approach first, then (only as needed)
  // to the berth instead of creating a vertical discontinuity at a tie.
  let fixed=-1;
  for(let i=0;i<n;i++){
    if(active[i])continue;
    if(fixed>=0&&i>fixed+1){
      let available=0;
      for(let j=fixed+1;j<=i;j++)available+=edge[j];
      let lack=Math.abs(y[i]-y[fixed])-available;
      if(lack>0){
        let relief=0;
        for(let j=fixed+1;j<=i;j++)relief+=Math.max(0,(lightRail(path)?.045:.044)-edge[j])*(edge[j]>.00501?1:0);
        const fraction=relief?Math.min(1,lack/relief):0;
        for(let j=fixed+1;j<=i;j++)if(edge[j]>.00501)edge[j]+=((lightRail(path)?.045:.044)-edge[j])*fraction;
        lack-=relief*fraction;
        if(lack>1e-8)for(let j=fixed+1;j<=i;j++)edge[j]+=lack/(i-fixed)+1e-10;
      }
    }else if(i>0&&fixed===i-1)edge[i]=Math.max(limit,Math.abs(y[i]-y[i-1]));
    fixed=i;
  }
  // A bridge portal can fix the track higher than a shallow neighboring
  // station allows. Use a little more approach grade where needed before
  // sacrificing roof cover; even the relief case keeps the berth under 1%.
  const reserve=edge.slice();
  for(let i=1;i<n;i++){
    const relief=edge[i]<.0051?.009:roof[i]||roof[i-1]?(lightRail(path)?.044:.046):ceiling;
    reserve[i]=Math.max(0,relief-edge[i]);
  }
  const coverRelief=(start,end)=>{
    let ratio=0;
    const scan=(from,to,step)=>{
      if(from<0||from>=n)return;
      let budget=0,room=0;
      for(let i=from+step;step>0?i<=to:i>=to;i+=step){
        const k=step>0?i:i+1;
        budget+=edge[k];room+=reserve[k];
        if(room>0)ratio=Math.max(ratio,(y[from]-budget-upper[i])/room);
      }
    };
    scan(start,end===n?n-1:end,1);
    scan(end,start<0?0:start,-1);
    if(ratio>0)for(let i=Math.max(1,start+1);i<=Math.min(n-1,end);i++)edge[i]+=reserve[i]*Math.min(1,ratio);
  };
  fixed=-1;
  for(let i=0;i<=n;i++)if(i===n||!active[i]){
    if(i>fixed+1)coverRelief(fixed,i);
    fixed=i;
  }
  // Project the two-sided tie-in envelope, then bound new grades in both
  // directions without dragging protected bridge/street heights.
  for(let i=1;i<n;i++){
    lower[i]=Math.max(lower[i],lower[i-1]-edge[i]);
    upper[i]=Math.min(upper[i],upper[i-1]+edge[i]);
  }
  for(let i=n-2;i>=0;i--){
    lower[i]=Math.max(lower[i],lower[i+1]-edge[i+1]);
    upper[i]=Math.min(upper[i],upper[i+1]+edge[i+1]);
  }
  for(let i=0;i<n;i++)upper[i]=Math.max(upper[i],lower[i]);
  const reverse=desired.slice();
  const project=()=>{
    reverse.set(desired);
    for(let i=0;i<n;i++)desired[i]=clamp(desired[i],Math.max(lower[i],i?desired[i-1]-edge[i]:-Infinity),Math.min(upper[i],i?desired[i-1]+edge[i]:Infinity));
    for(let i=n-1;i>=0;i--)reverse[i]=clamp(reverse[i],Math.max(lower[i],i<n-1?reverse[i+1]-edge[i+1]:-Infinity),Math.min(upper[i],i<n-1?reverse[i+1]+edge[i+1]:Infinity));
    for(let i=0;i<n;i++)desired[i]=(desired[i]+reverse[i])*.5;
  };
  project();
  // Widen rate-of-change transitions without changing the untouched
  // alignment. A short soft blend at each tie avoids a sudden change of
  // pitch as an embankment or raised road hands off to the modeled grade.
  const nearestTie=new Int32Array(n);
  let tie=-n;
  for(let i=0;i<n;i++){if(!active[i])tie=i;nearestTie[i]=i-tie}
  tie=2*n;
  for(let i=n-1;i>=0;i--){if(!active[i])tie=i;nearestTie[i]=Math.min(nearestTie[i],tie-i)}
  const filtered=desired.slice();
  for(let pass=0;pass<4;pass++){
    for(let i=0;i<n;i++){
      if(!active[i])continue;
      let sum=0,count=0;
      for(let j=Math.max(0,i-12);j<=Math.min(n-1,i+12);j++){sum+=desired[j];count++}
      filtered[i]=mix(y[i],sum/count,smooth(0,22,nearestTie[i]));
    }
    desired.set(filtered);
    project();
  }
  y.set(desired);
}

// Match paired levels locally after the existing network grade fit.
// Leave everything beyond the short tie to the original approach alone.
function matchIslandDecks(path,x,y,z,terrain,border){
  for(const stop of path.stops){
    const type=sectionAt(path,stop.d).type;
    const datum=islandDatum(path,stop,type);
    if(!datum)continue;
    const half=platformHalfLength(path.route,stop)+4;
    // Keep the pre-existing hard controls; don't pull them into a new fit.
    const mappedSurface=['place-qamnl','place-qnctr'].includes(stop.parentId)&&path.route==='Red'||stop.parentId==='place-rcmnl'&&path.route==='Orange';
    const backBay=stop.parentId==='place-bbsta'&&path.route==='Orange';
    const greenStreet=stop.parentId==='place-grnst'&&path.route==='Orange';
    const taper=mappedSurface?58:44;
    const core=backBay?55:half;
    const radii=greenStreet?146:backBay?125:half+taper;
    const lo=Math.floor(stop.d-radii-1+border),hi=Math.ceil(stop.d+radii+1+border);
    const protectedSection=t=>mappedSurface?t!=='surface':t==='street'||t==='bridge'||t==='viaduct';
    if(lo<0||hi>=y.length||!greenStreet&&path.sections.some(q=>protectedSection(q.type)&&q.start<hi-border+1&&q.end>lo-border-1))continue;
    const next=[];
    // The north end of Green Street meets a protected bore just before
    // the platform ends. Interpolate from the first unprotected sample
    // rather than bending both heights in a short, steep S-curve.
    const kSign=path.direction?-1:1;
    const tie=Math.round(stop.d+border-34*kSign);
    const tieAt=kSign*(tie-border-stop.d);
    for(let i=lo;i<=hi;i++){
      const d=i-border-stop.d,c=datum.y+datum.slope*d,k=kSign*d;
      const w=greenStreet?(k<8?clamp((k-tieAt)/(8-tieAt),0,1):1-smooth(50,146,k)):1-smooth(core,radii,Math.abs(d));
      if(greenStreet&&w>0&&sectionAt(path,i-border).type!=='surface')break;
      let q=greenStreet&&w>0&&k<8?mix(y[tie],datum.y+datum.slope*8*kSign,w):mix(y[i],c,w);
      if(backBay)q=Math.min(q,y[i]);
      if(type==='tunnel'){
        const requiredCover=Math.max(5.37,stationProfile(path.route,stop,type,path.direction,path.headsign).roof??5.65)+.42;
        q=Math.min(q,Math.max(y[i],getTerrain(terrain,x[i],z[i])-requiredCover));
      }
      next.push(q);
    }
    if(next.length!==hi-lo+1||next.some((q,j)=>Math.abs(q-y[lo+j])>(mappedSurface?.66:backBay?.43:greenStreet?.66:.39)||
       Math.abs(q-(j?next[j-1]:y[lo-1]))>((mappedSurface||backBay||greenStreet)?.025:.046)))continue;
    y.set(next,lo);
  }
}

export function createMetricFrame(native,terrain,alignment,{fitStationGrades=true,fitIslandDecks=true,fitCopley=false,fitKenmore=false,fitParkGreen=false}={}){
  const link=throughPattern(native,alignment);
  if(link){
    const frame=sharedMetricFrame(native,link,createMetricFrame(link.full,terrain,alignment,{fitStationGrades,fitIslandDecks,fitCopley,fitKenmore,fitParkGreen}));
    if(fitCopley&&fitStationGrades&&terrain)frame.copleyPhysical=frame.path.stops.some(s=>s.parentId===COPLEY);
    if(fitParkGreen)frame.parkGreenTrack=parkRevenueTrack(native,native.stops.find(s=>s.parentId==='place-pktrm'));
    if(fitKenmore&&fitStationGrades&&terrain)frame.kenmoreFitted=frame.path.stops.some(s=>s.parentId==='place-kencl');
    return frame;
  }
  const base=createFrame(native,terrain,alignment),border=224;
  const atKenmore=fitKenmore&&fitStationGrades&&terrain&&/^Green-[BCD]$/.test(native.route)?native.stops.find(s=>s.parentId==='place-kencl'):null;
  const park=fitParkGreen?native.stops.find(s=>s.parentId==='place-pktrm'):null;
  const track=parkRevenueTrack(native,park);
  const fitPoint=d=>{
    const v=base.point(d);
    if(track&&Math.abs(d-park.d)<350&&sectionAt(native,d).type==='tunnel')applyParkRail(v,track);
    if(!atKenmore||sectionAt(native,d).type!=='tunnel'||Math.abs(d-atKenmore.d)>640)return v;
    const f=fitKenmoreWeight(atKenmore.id,v.x);
    if(f>0){const q=mappedKenmoreCenter(atKenmore.id,v.x);if(q)v.z=mix(v.z,q.z,f)}
    return v;
  };
  const n=Math.ceil(native.length)+border*2+2;
  const arc=new Float64Array(n);
  let last=fitPoint(-border);
  for(let j=1;j<n;j++){
    const q=fitPoint(j-border);
    arc[j]=arc[j-1]+Math.max(.00001,Math.hypot(q.x-last.x,q.z-last.z));
    last=q;
  }
  const origin=arc[border];
  const read=(a,u)=>{const l=clamp(Math.floor(u),0,a.length-2);return mix(a[l],a[l+1],u-l)};
  const fromNative=d=>read(arc,d+border)-origin;
  const length=fromNative(native.length);
  const markNative=s=>{
    const x=atKenmore&&kenmoreBerthX(s);if(!x)return s.d;
    let d=s.d;
    for(let i=0;i<15;i++){
      const p=fitPoint(d),q=fitPoint(d+.73),delta=(x-p.x)*.73/(q.x-p.x);
      d+=Math.max(-12,Math.min(12,delta));if(Math.abs(delta)<.0001)break;
    }
    return d;
  };
  const path={...native,length,
    stops:native.stops.map(s=>({...s,d:fromNative(markNative(s)),nativeD:s.d})),
    sections:native.sections.map(s=>({...s,start:fromNative(s.start),end:fromNative(s.end)}))
  };
  const inverse=d=>{
    const target=d+origin;
    let low=0,high=n-1;
    while(high-low>1){const k=(low+high)>>1;if(arc[k]<=target)low=k;else high=k}
    return low+(target-arc[low])/(arc[high]-arc[low])-border;
  };
  const count=Math.ceil(length)+2*border+2;
  const coords=Array.from({length:6},()=>new Float64Array(count));
  const [x,y,z,angle,grade,spacing]=coords;
  const limit=lightRail(native)?.044:.036;
  for(let i=0;i<count;i++){
    const d=inverse(i-border),v=fitPoint(d);
    x[i]=v.x;z[i]=v.z;spacing[i]=base.spacing(d);angle[i]=base.yaw(d);
    y[i]=i===0?v.y:clamp(v.y,y[i-1]-limit,y[i-1]+limit);
  }
  const copley=fitCopley&&fitStationGrades&&terrain&&path.route.startsWith('Green-')?path.stops.find(s=>s.parentId===COPLEY):null;
  if(copley){
    // GTFS traces collapse the two running rails here. Keep native metric
    // chainages and split the mapped centreline on the local tunnel only.
    for(let i=0;i<count;i++){
      const d=i-border,along=d-copley.d;
      const distance=Math.abs(x[i]+1449.8);
      const blend=1-smooth(102,123,distance);
      if(!blend||sectionAt(path,d).type!=='tunnel'||Math.abs(along)>260)continue;
      const amount=1.86*blend;
      x[i]+=amount*Math.cos(angle[i]);z[i]-=amount*Math.sin(angle[i]);
      spacing[i]=mix(spacing[i],3.72,blend);
    }
  }
  const smoothY=y.slice();
  for(let i=0;i<count;i++){
    const j=Math.max(0,i-3),k=Math.min(count-1,i+3);
    let sum=0;for(let r=j;r<=k;r++)sum+=smoothY[r];y[i]=sum/(k-j+1);
    const a=Math.atan2(x[j]-x[k],z[j]-z[k]);
    angle[i]=a+tau*Math.round((angle[i]-a)/tau);
  }
  if(terrain&&fitStationGrades){
    const k=kendallStation(path);
    if(k)for(let i=0;i<count;i++){
      const outward=towardBridge(path,i-border,k);
      if(outward>=66&&outward<560&&x[i]<kendallEnd)y[i]=mix(kendallProfile(x[i]),y[i],smooth(kendallBlend,kendallEnd,x[i]));
    }
    fitBerths(path,x,y,z,terrain,border,limit,fitCopley);
    if(fitIslandDecks)matchIslandDecks(path,x,y,z,terrain,border);
    if(atKenmore){
      const stop=path.stops.find(s=>s.parentId==='place-kencl');
      let incline=null;
      if(path.route==='Green-B'){
        const tun=sectionAt(path,stop.d),i0=path.sections.indexOf(tun);
        const direction=path.direction===0?1:-1;
        const next=path.sections[i0+direction];
        if(next?.type==='street'){
          // Start inside the tunnel after the protected, fractional boundary.
          // Sampling the existing first/surface controls keeps both rail ends
          // and the slope across the rendered portal fixed.
          const i=direction===1?Math.floor(border+tun.end)-2:Math.ceil(border+tun.start)+2;
          const j=i+direction*3;
          incline=makeKenmoreIncline({portalX:x[i],portalY:y[i],portalGrade:(y[j]-y[i])/(x[j]-x[i])});
        }
      }
      for(let i=Math.max(0,Math.ceil(border+stop.d-470));i<Math.min(count,border+stop.d+470);i++){
        const d=i-border;
        if(x[i]<-3164||x[i]>-2573||sectionAt(path,d).type!=='tunnel')continue;
        y[i]=kenmoreVertical(x[i],y[i],incline);
      }
    }
  }
  if(fitIslandDecks){
    for(const stop of path.stops){
      const kendall=path.route==='Red'&&stop.parentId==='place-knncl';
      const width=kendall?(path.direction===0?[3.68,3.69,3.75,3.82,3.82]:[3.82,3.80,3.75,3.69,3.68]):islandSpacing(path,stop,sectionAt(path,stop.d).type);
      if(width===null)continue;
      // The active rails are already positioned. Fit only the rendered
      // companion track and platform edge locally to their measured gap.
      // Protect the approach, the other stations and each actual train path.
      const taper=kendall?89:platformHalfLength(path.route,stop);
      for(let i=Math.max(0,Math.ceil(stop.d+border-taper));i<=Math.min(count-1,stop.d+border+taper);i++){
        const distance=Math.abs(i-border-stop.d);
        if(Array.isArray(width)){
          const values=kendall?width:width[path.direction],j=clamp((i-border-stop.d+60)/(kendall?30:values.length===16?8:16),0,values.length-1);
          const k=Math.min(values.length-2,Math.floor(j));
          const measured=mix(values[k],values[k+1],j-k);
          spacing[i]=mix(spacing[i],measured,kendall?1-smooth(60,89,distance):1-smooth(stop.parentId==='place-bbsta'?59:42,taper,distance));
        }else spacing[i]=mix(spacing[i],width,1-smooth(24,taper,distance));
      }
    }
  }
  if(fitStationGrades&&fitIslandDecks&&terrain)for(const stop of path.stops){
    const m=medfordDeck(path,stop,sectionAt(path,stop.d).type);
    if(!m)continue;
    const tie=m.tie??113;
    const lo=Math.ceil(stop.d+border-tie),hi=Math.floor(stop.d+border+tie);
    if(lo<1||hi>=count-1||path.sections.some(q=>q.type!=='surface'&&q.start<hi-border+1&&q.end>lo-border-1))continue;
    const samples=[];
    for(let i=lo;i<=hi;i++){
      const d=i-border-stop.d,l=m.y+(path.direction?-1:1)*m.slope*d;
      samples.push(mix(y[i],l,1-smooth(m.core??43,tie,Math.abs(d))));
    }
    if(samples.some((v,i)=>Math.abs(v-y[i+lo])>(m.maxLift??.50)||Math.abs(v-(i?samples[i-1]:y[lo-1]))>.012))continue;
    y.set(samples,lo);
  }
  if(track&&fitStationGrades&&terrain){
    const datum=parkGreenDeckDatum(terrain)+PARK_GREEN_GAME_RAIL_HEIGHT;
    const at=path.stops.find(s=>s.parentId==='place-pktrm').d;
    for(let i=Math.max(0,Math.floor(at+border-170));i<Math.min(count,Math.ceil(at+border+170));i++){
      const [,s]=parkRailLocal(x[i],z[i]),w=1-smooth(52,111,Math.abs(s+5));
      if(w>0)y[i]=mix(y[i],datum,w);
    }
  }
  if(base.returnSeam&&terrain){
    // The paired tracks sit on the same pavement. Enforce that vertical
    // constraint *from the turnout back toward the loop* so a downhill
    // arm cannot leave a floating rail when the grade limit is reached.
    const {departure}=native.turnback,dir=departure?-1:1;
    const origin=departure?0:length,spur=fromNative(base.returnSeam.spur);
    const stem=fromNative(base.returnSeam.stem);
    const end=departure?0:count-1;
    for(let i=end;(i-border-origin)*dir>0;i-=dir){
      const offset=(i-border-spur)*dir;
      if(offset>=-9){
        const at=stem-dir*offset;
        y[i]=read(y,at+border);
      }else{
        const adjacent=y[i+dir];
        y[i]=clamp(y[i],adjacent-limit,adjacent+limit);
      }
    }
    const prior=y.slice();
    for(let i=5;i<count-5;i++){
      const d=i-border;
      if((d-origin)*dir<23||(d-spur)*dir>-8)continue;
      let sum=0;
      for(let k=-4;k<=4;k++)sum+=prior[i+k]*(5-Math.abs(k));
      y[i]=sum/25;
    }
  }
  for(let i=0;i<count;i++){
    const j=Math.max(0,i-3),k=Math.min(count-1,i+3);
    grade[i]=Math.atan2(y[k]-y[j],k-j);
  }
  const yaw=d=>read(angle,d+border),pitch=d=>read(grade,d+border),width=d=>read(spacing,d+border);
  const point=(d,off=0,h=0)=>{
    const u=d+border,a=yaw(d);
    return new Vector3(read(x,u)+Math.cos(a)*off,read(y,u)+h,read(z,u)-Math.sin(a)*off);
  };
  const frame=d=>{
    const a=yaw(d),g=pitch(d);
    return {position:point(d),quaternion:new Quaternion().setFromEuler(new Euler(g,a,0,'YXZ')),yaw:a,pitch:g,spacing:width(d)};
  };
  frame.yaw=yaw;frame.pitch=pitch;frame.point=point;frame.spacing=width;
  frame.curve=d=>(yaw(d+5)-yaw(d-5))/10;
  frame.lengthMeters=length;
  frame.fromNative=fromNative;frame.toNative=inverse;
  if(base.returnSeam)frame.returnSeam={spur:fromNative(base.returnSeam.spur),stem:fromNative(base.returnSeam.stem)};
  frame.path=path;
  const result=alignment?.profiles?.[native.id]?withTerminalLead(frame):frame;
  if(fitCopley&&fitStationGrades&&terrain)result.copleyPhysical=path.stops.some(s=>s.parentId===COPLEY);
  if(atKenmore)result.kenmoreFitted=true;
  if(track)result.parkGreenTrack=track;
  return result;
}

const mapped=new WeakMap();
export function railTrace(p,alignment){
  if(!alignment?.profiles?.[p.id])return mapGeometry(p);
  if(mapped.has(p))return mapped.get(p);
  const link=throughPattern(p,alignment);
  const frame=createFrame(link?.full??p,null,alignment);
  const step=4,n=Math.ceil(p.length/step)+1,coords=new Float32Array(n*2);
  for(let i=0;i<n;i++){const d=i*step,v=frame.point(link?link.toMain(d):d);coords[i*2]=v.x;coords[i*2+1]=v.z}
  const at=d=>{
    const t=clamp(d/step,0,n-1-.000001),j=Math.floor(t),i=j*2;
    const x=coords[i],z=coords[i+1],nx=coords[i+2],nz=coords[i+3];
    return {x:mix(x,nx,t-j),z:mix(z,nz,t-j),yaw:Math.atan2(nx-x,z-nz)};
  };
  const trace={coords,at};mapped.set(p,trace);return trace;
}
