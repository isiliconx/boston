import {LIVE_BOARDING_MAX_AGE} from './transit.js';
import {porterField} from './porter-sound.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=(a,b,x)=>{
 const t=clamp((x-a)/(b-a),0,1);
 return t*t*(3-2*t);
};

function reliable(info,now){
 if(!info?.visible||info.phase==='untracked')return false;
 if(info.mode!=='live')return info.mode==='schedule';
 const updated=info.vehicle?.updated;
 return Number.isFinite(now)&&Number.isFinite(updated)&&updated<=now+30&&now-updated<LIVE_BOARDING_MAX_AGE;
}

/**
 * Rail noise travels through the platform opening, not through every wall in
 * the fare hall. Path length is the actually walked, compressed scene length.
 * This is propagation, not another service predictor: accept only existing
 * rendered consists and replay the supplied speed, including when it is zero.
 */
export function passageAcoustics({passage,run,train,incoming,returning,stop,departedHidden=false,pan=0,now}={}){
 const length=passage?.hall?.length||0;
 const d=clamp(Number.isFinite(passage?.step)?passage.step:0,0,length);
 const profile=passage?.hall?.profile;
 const open=passage?.option?.access==='surface'||Boolean(profile?.surface);
 const progress=d/Math.max(1e-3,length);
 const shape=profile?.pieceAt?.(profile.at(d));
 let stairs=Boolean(shape?.risers);
 if(!shape&&length){
  // Older interchange hall exposes the eye path rather than individual risers.
  const lo=Math.max(0,d-.12),hi=Math.min(length,d+.12);
  const pose=passage.hall.pose;
  if(pose&&hi>lo)stairs=Math.abs(pose(lo/length).position.y-pose(hi/length).position.y)/(hi-lo)>.29;
 }
 const portal=passage?.approach?.landing;
 const offset=Number.isFinite(portal?.d)&&Number.isFinite(stop?.d)?portal.d-stop.d:0;
 const width=Number.isFinite(portal?.x)?Math.abs(portal.x):2;
 const depth=ease(.5,16,d);
 const exposure=1-ease(.45,10.8,d);
 const gain=(.69+.31*exposure)*(1-depth*(open?.27:.61));
 const cutoff=(open?5400:4500)/(1+depth*(open?1.85:3.55));
 const forward=Number.isFinite(pan)?pan:0;
 const lateral=Number.isFinite(passage?.x)?passage.x:0;
 const doorBearing=clamp(-Math.sin(forward)-Math.cos(forward)*lateral/Math.max(2.4,d),-1,1);
 const sources=new Map();
 function add(state,stock,berth,reverse=false){
  const {vehicle,speed,path,d:front}=state??{};
  if(vehicle?.id==null||!stock||!path?.route||!Number.isFinite(berth)||
     !Number.isFinite(front)||!Number.isFinite(speed)||speed<=.06)return;
  const half=clamp((stock.total||0)*.5,0,110);
  const aperture=berth+(reverse?-offset:offset);
  const toRail=clamp(aperture,front-half,front+half)-aperture;
  // Path length around the opening adds to the path along the rail. At the
  // first few metres, lateral source bearing opens toward the actual train.
  const range=Math.hypot(toRail,width+2.05)+d+(reverse?3.1:0);
  if(range>=62)return;
  const pan=exposure?exposure*clamp((reverse?-toRail:toRail)/16+doorBearing,-1,1)+(1-exposure)*doorBearing:doorBearing;
  const next={id:vehicle.id,route:path.route,variant:stock.fleet,speed,
   distance:range,pan,radialVelocity:speed*toRail/Math.max(3.6,range),apertureGain:gain,apertureCutoff:cutoff};
  if(!sources.has(next.id)||sources.get(next.id).distance>range)sources.set(next.id,next);
 }
 if(!departedHidden&&run&&!run.ended&&(!run.live||run.liveReportAge<LIVE_BOARDING_MAX_AGE))add(run,train,stop?.d);
 if(reliable(incoming?.info,now))add(incoming.info,incoming.train,stop?.d);
 if(reliable(returning?.info,now))add(returning.info,returning.train,returning.source?.stop?.d,true);
 const porter=porterField(profile,d,lateral,forward,passage?.flight,passage?.shaftClock);
 return {nearby:[...sources.values()],passage:true,passageDepth:depth,...(porter?{porter}:null),
  passageProgress:progress,surface:stairs?'stair':open?'concrete':'tile'};
}
