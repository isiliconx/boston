import {Vector3,Quaternion,Euler} from 'three';
import {getTerrain} from './city-terrain.js';
import {distanceMeters} from './transit.js';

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

const paths=new WeakMap();
export function mapGeometry(p){
  if(paths.has(p))return paths.get(p);
  const points=[];
  let d=0;
  for(let i=0;i<p.points.length;i++){
    if(i){const len=distanceMeters(p.points[i-1],p.points[i]);if(len<.001)continue;d+=len}
    points.push({...project(...p.points[i]),d});
  }
  const at=d=>{
    let lo=1,hi=points.length-1;
    while(lo<hi){const k=(lo+hi)>>1;if(points[k].d<d)lo=k+1;else hi=k}
    const a=points[lo-1],b=points[lo],t=(d-a.d)/(b.d-a.d);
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
  frame.path=path;
  return frame;
}

// GTFS chainage is defined on a coarse operational shape. A station-to-station
// chord can be many metres away from the independently mapped running rail;
// occasionally a GTFS vertex even doubles back a few metres. Reparameterize
// the corrected centreline by geometric arc length for all vehicle, sleeper,
// platform, wheel and audio motion. Reports and published stops retain their
// native chainages and are converted at the boundary, not on every render.
export function createMetricFrame(native,terrain,alignment){
  const base=createFrame(native,terrain,alignment),border=224;
  const n=Math.ceil(native.length)+border*2+2;
  const arc=new Float64Array(n);
  let last=base.point(-border);
  for(let j=1;j<n;j++){
    const q=base.point(j-border);
    arc[j]=arc[j-1]+Math.max(.00001,Math.hypot(q.x-last.x,q.z-last.z));
    last=q;
  }
  const origin=arc[border];
  const read=(a,u)=>{const l=clamp(Math.floor(u),0,a.length-2);return mix(a[l],a[l+1],u-l)};
  const fromNative=d=>read(arc,d+border)-origin;
  const length=fromNative(native.length);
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
    const d=inverse(i-border),v=base.point(d);
    x[i]=v.x;z[i]=v.z;spacing[i]=base.spacing(d);angle[i]=base.yaw(d);
    y[i]=i===0?v.y:clamp(v.y,y[i-1]-limit,y[i-1]+limit);
  }
  const smoothY=y.slice();
  for(let i=0;i<count;i++){
    const j=Math.max(0,i-3),k=Math.min(count-1,i+3);
    let sum=0;for(let r=j;r<=k;r++)sum+=smoothY[r];y[i]=sum/(k-j+1);
    const a=Math.atan2(x[j]-x[k],z[j]-z[k]);
    angle[i]=a+tau*Math.round((angle[i]-a)/tau);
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
  frame.path={...native,length,
    stops:native.stops.map(s=>({...s,d:fromNative(s.d),nativeD:s.d})),
    sections:native.sections.map(s=>({...s,start:fromNative(s.start),end:fromNative(s.end)}))
  };
  return frame;
}

const mapped=new WeakMap();
export function railTrace(p,alignment){
  if(!alignment?.profiles?.[p.id])return mapGeometry(p);
  if(mapped.has(p))return mapped.get(p);
  const frame=createFrame(p,null,alignment);
  const step=4,n=Math.ceil(p.length/step)+1,coords=new Float32Array(n*2);
  for(let i=0;i<n;i++){const v=frame.point(i*step);coords[i*2]=v.x;coords[i*2+1]=v.z}
  const at=d=>{
    const t=clamp(d/step,0,n-1-.000001),j=Math.floor(t),i=j*2;
    const x=coords[i],z=coords[i+1],nx=coords[i+2],nz=coords[i+3];
    return {x:mix(x,nx,t-j),z:mix(z,nz,t-j),yaw:Math.atan2(nx-x,z-nz)};
  };
  const trace={coords,at};mapped.set(p,trace);return trace;
}
