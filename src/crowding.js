import dataset from '../data/crowding.json' with {type:'json'};
import gates from '../data/crowding-gates.json' with {type:'json'};

export const CROWDING_MAX_AGE=45;
export const CROWD_HISTORY=Object.freeze(dataset.source);
export const FARE_TIMING_HISTORY=Object.freeze(gates.source);
const zone=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hourCycle:'h23',hour:'2-digit',minute:'2-digit',weekday:'short'});
const named={
 EMPTY:0,MANY_SEATS_AVAILABLE:.19,FEW_SEATS_AVAILABLE:.43,STANDING_ROOM_ONLY:.65,CRUSHED_STANDING_ROOM_ONLY:.91,FULL:1,
};
const direction={Red:['SB','NB'],Orange:['SB','NB'],Blue:['WB','EB']};
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const validPart=(n,w)=>Number.isFinite(n)&&n>=0&&n<=w;
const integerCount=(x,d=0)=>Number.isFinite(x)?Math.max(0,Math.round(x)):d;
const nominal={Red:1100,Orange:900,Blue:720,Green:300,Mattapan:65};
// MBTA Mattapan Line Program Update, Dec 17 2025, slide 10: weekday
// two-way station boardings only, not occupancy or an hourly record.
const mattapan={ 'place-asmnl':2323,'place-cedgr':81,'place-butlr':84,'place-miltt':257,
 'place-cenav':831,'place-valrd':35,'place-capst':41,'place-matt':1596 };
const typicalCalls={Red:10,Orange:10,Blue:10,Green:6,Mattapan:5};
const defaults={Red:[26,25,.29],Orange:[20,18,.26],Blue:[17,16,.24],Green:[11,9,.21],Mattapan:[4,4,.26]};
const boundaries=new Map();
const green=r=>r?.startsWith('Green-')===true;
const type=r=>green(r)?'Green':r;
const id=s=>s?.parentId;
const labelOf=raw=>typeof raw==='string'&&raw.trim().length<=30?raw.trim()||null:null;
const onSequence=raw=>Number.isInteger(raw)&&raw>=1&&raw<=24?raw:null;

function measurement(x){
 if(!x||typeof x!=='object')return null;
 const status=typeof x.occupancy_status==='string'?x.occupancy_status:null;
 // These statuses are availability/control values, not empty-car reports.
 if(status==='NO_DATA_AVAILABLE'||status==='NOT_ACCEPTING_PASSENGERS'||status==='NOT_BOARDABLE')return null;
 const percentage=validPart(x.occupancy_percentage,250)?x.occupancy_percentage:null;
 const category=Object.hasOwn(named,status)?named[status]:null;
 if(percentage===null&&category===null)return null;
 return {status:category===null?null:status,percentage,fraction:percentage===null?category:clamp(percentage/100),
   precision:percentage===null?'category':'percentage'};
}

// V3 returns carriages in consist order and commonly has no explicit sequence.
// The documented GTFS-RT equivalent has carriage_sequence. Null placeholders
// retain positional alignment; no absent carriage is interpreted as empty.
export function readOccupancy(attributes,updated){
 if(!Number.isFinite(updated)||!attributes)return null;
 const root=measurement(attributes);
 const raw=Array.isArray(attributes.carriages)?attributes.carriages:
   Array.isArray(attributes.multi_carriage_details)?attributes.multi_carriage_details:[];
 const bounded=raw.slice(0,24);
 const explicit=bounded.some(x=>onSequence(x?.carriage_sequence)!==null);
 const entries=explicit?Array(Math.max(...bounded.map(c=>onSequence(c?.carriage_sequence)??0))).fill(null):[];
 for(const [index,c] of bounded.entries()){
  const i=explicit?(onSequence(c?.carriage_sequence)??0)-1:index;
  if(i<0)continue;
  const m=measurement(c);
  if(entries[i]?.measurement)continue;
  entries[i]={label:labelOf(c?.label),measurement:m};
 }
 if(!root&&!entries.some(c=>c?.measurement))return null;
 return {updated,whole:root,cars:entries};
}

export function freshCrowding(vehicle,now=Date.now()/1000){
 const sample=vehicle?.crowding;
 if(!sample||vehicle.manual||vehicle.isScheduled||!Number.isFinite(now)||!Number.isFinite(sample.updated))return null;
 const age=now-sample.updated;
 // Reject an implausibly future occupancy timestamp instead of extending its TTL.
 return age>=-2&&age<CROWDING_MAX_AGE?sample:null;
}

function bostonTime(unix){
 if(!Number.isFinite(unix))return {hour:16,minute:0,day:'w'};
 const minute=Math.floor(unix/60);
 if(boundaries.has(minute))return boundaries.get(minute);
 const parts=Object.fromEntries(zone.formatToParts(unix*1000).map(x=>[x.type,x.value]));
 const hour=Number(parts.hour);
 // The ride after midnight is still part of the preceding operating day.
 const weekday=hour<3?zone.formatToParts((unix-6*3600)*1000).find(x=>x.type==='weekday').value:parts.weekday;
 const result={hour,minute:Number(parts.minute),day:weekday==='Sat'?'a':weekday==='Sun'?'u':'w'};
 if(boundaries.size>=48)boundaries.delete(boundaries.keys().next().value);
 boundaries.set(minute,result);
 return result;
}

export function farePulseMultiplier(secondFraction,minutes) {
 if(!validPart(secondFraction,1)||!validPart(minutes,60))return 1;
 // A continuous within-hour redistribution whose mean is exactly 1.
 // The first/second half integrals express the measured ratio, and
 // both endpoints are unity, avoiding a hard switch at :00 or :30.
 return 1+(1-2*clamp(secondFraction,.29,.71))*(Math.PI/2)*Math.sin(Math.PI*2*minutes/60);
}
export function fareTiming({path,stop,unix}={}) {
 if(!path||!id(stop)||!Number.isFinite(unix))return null;
 const {hour,minute,day}=bostonTime(unix),kind=type(path.route);
 const row=gates.profiles[kind+'/'+id(stop)+'/'+day]?.[hour];
 if(!row)return null;
 const [secondFraction,sampleDays,hourMedian]=row;
 const serviceMinute=minute+((unix%60+60)%60)/60;
 return {source:'history-gate-timing',hour,day,minute,secondFraction,sampleDays,hourMedian,
  multiplier:farePulseMultiplier(secondFraction,serviceMinute),representsLiveFlow:false};
}
export function historicalCrowding({path,stop,unix}={}){
 if(!path||!stop||!id(stop))return null;
 const route=path.route,line=type(route),dir=(direction[route]??(green(route)?['WB','EB']:[]))[path.direction];
 if(!dir)return null;
 const {hour,day}=bostonTime(unix);
 const row=dataset.stations[route+'/'+dir+'/'+id(stop)+'/'+day]?.[hour];
 if(!row)return null;
 const [ons,offs,flow,observedCalls]=row;
 const scheduledCalls=observedCalls??typicalCalls[line];
 const board=ons/scheduledCalls,alight=offs/scheduledCalls;
 const incoming=Math.max(0,(flow+offs-ons)/scheduledCalls);
 const outgoing=flow/scheduledCalls;
 return {hour,day,direction:dir,ons,offs,flow,scheduledCalls,normalization:observedCalls?'bundled timetable':'line baseline',
  board,alight,incoming,outgoing,fraction:clamp(incoming/nominal[line]),departureFraction:clamp(outgoing/nominal[line])};
}

function modeledCrowding({path,stop,unix}){
 const kind=type(path?.route),[board,alight,base]=defaults[kind]??[10,8,.22];
 const {hour,day}=bostonTime(unix);
 const h=hour<5?hour+24:hour;
 const ramp=day==='w'?1.17:.80;
 const peak=Math.max(Math.exp(-((h-8.2)**2)/7.5),Math.exp(-((h-17.3)**2)/10.6));
 const level=clamp((h>22?.52:.80)+peak*.64*ramp,.48,1.69);
 const terminal=path?.stops?.at(-1)?.id===stop?.id;
 const origin=path?.stops?.[0]?.id===stop?.id;
 if(kind==='Mattapan'&&mattapan[id(stop)]&&path?.stops?.length){
  let onboard=0;
  for(const [i,s] of path.stops.entries()){
   const first=i===0,last=i===path.stops.length-1,past=onboard;
   const weight=(mattapan[id(s)]??0)/(19*5)*level*(day==='w'?1:.72);
   const leaves=first?0:last?past:Math.min(past,.031*past+.39*weight);
   const joins=last?0:Math.min(nominal.Mattapan-past+leaves,weight*(first?1:.5));
   onboard=clamp(past-leaves+joins,0,nominal.Mattapan);
   if(s.id===stop.id)return {board:joins,alight:leaves,fraction:past/nominal.Mattapan,
    departureFraction:onboard/nominal.Mattapan,baseline:'MBTA 2025 weekday station totals'};
  }
 }
 return {board:terminal?0:board*level,alight:origin?0:alight*level,
  fraction:origin?.11:clamp(base*level),departureFraction:terminal?0:clamp(base*level)};
}

export function estimateCrowding({path,stop,vehicle,now=Date.now()/1000,serviceTime,live=false}={}){
 const unix=live?now:Number.isFinite(serviceTime)?serviceTime:Number.isFinite(vehicle?.sampledAt)?vehicle.sampledAt:undefined;
 const historical=historicalCrowding({path,stop,unix}),base=historical??modeledCrowding({path,stop,unix});
 const boardingTiming=historical?fareTiming({path,stop,unix}):null;
 const sample=live?freshCrowding(vehicle,now):null;
 const reported=sample?.cars.filter(c=>c?.measurement)??[];
 const count=sample?.cars.length??0;
 const source=sample?.whole||(count>0&&reported.length===count)?'live':reported.length?'mixed':historical?'history':'model';
 const total=reported.reduce((a,c)=>a+c.measurement.fraction,0);
 const fraction=sample?.whole?.fraction??(reported.length?(total+base.fraction*(count-reported.length))/count:base.fraction);
 const cars=sample?.cars.map(c=>({label:c?.label??null,fraction:c?.measurement?.fraction??sample.whole?.fraction??base.fraction,
  source:c?.measurement?'live':sample.whole?'whole-live':historical?'history':'model'}))??[];
 const terminal=path?.stops?.at(-1)?.id&&path.stops.at(-1).id===stop?.id;
 const origin=path?.stops?.[0]?.id&&path.stops[0].id===stop?.id;
 const capacity=nominal[type(path?.route)]??300;
 // A weight sample informs space, not passenger flow. Timing changes
 // boarding propensity only, within the reported space when available.
 const leaves=sample?Math.min(capacity*fraction,base.alight*clamp(fraction/Math.max(.08,base.fraction),0,2)):base.alight;
 const targetBoardings=base.board*(boardingTiming?.multiplier??1);
 const boarding=sample?Math.min(targetBoardings,capacity*(1-fraction)+leaves):targetBoardings;
 return {source,whole:sample?.whole??null,label:source==='live'?'MBTA live load estimate':source==='mixed'?'Partial MBTA load reports':
  source==='history'?'Typical load · MBTA Fall 2025':base.baseline?'Modeled load · MBTA 2025 baseline':'Modeled load · no MBTA sample',
  fraction,cars,historical,boardingTiming,flowSource:historical?'history':'model',board:terminal?0:boarding,alight:origin?0:leaves,
  departureFraction:base.departureFraction,terminal:Boolean(terminal),origin:Boolean(origin)};
}

export function crowdingForRun(run,{path=run?.path,stop=run?.stop,now=Date.now()/1000,live=run?.live,
 serviceTime=run?.serviceTime,vehicle=run?.vehicle}={}){
 const report=run?.observation;
 if(live&&report)vehicle={...vehicle,crowding:report.crowding??null};
 return estimateCrowding({path,stop,vehicle,now,serviceTime,live});
}

export function carriageFraction(crowding,car,index=0){
 const serial=String(car?.serial??'').replace(/^0+/,'');
 const same=serial&&crowding?.cars?.find(c=>c.label&&c.label.replace(/^0+/,'')===serial);
 if(same)return same.fraction;
 const atIndex=crowding?.cars?.[index];
 if(atIndex&&(!serial||!atIndex.label))return atIndex.fraction;
 // Never use a different labeled car's load when consist order or a serial
 // is incomplete. Fall back to the whole train or non-live station load.
 if(atIndex?.label)return crowding?.whole?.fraction??crowding?.historical?.fraction??.24;
 return crowding?.fraction??.24;
}

export function visibleRiderTarget(crowding,car,{index=0,quality='medium',arriving=false}={}){
 const p=car?.profile,lead=index===0,q=quality==='high'?2:quality==='low'?0:1;
 const ceiling=p?.heritage?[4,5,7][q]:p?.articulated?[5,7,9][q]:lead?[6,9,12][q]:[3,5,7][q];
 const density=clamp(carriageFraction(crowding,car,index));
 // This is a representative visual cast, not a literal vehicle capacity.
 return clamp(integerCount(ceiling*Math.sqrt(density))-(arriving&&density>.6?1:0),0,ceiling);
}
export function exchangeTargets(crowding,quality='medium'){
 const limit=quality==='high'?5:quality==='low'?3:4;
 const scale=quality==='high'?.53:quality==='low'?.37:.46;
 const toCount=x=>clamp(integerCount(Math.sqrt(Math.max(0,x))*scale),0,limit);
 return {board:toCount(crowding?.board??10),alight:toCount(crowding?.alight??10)};
}
