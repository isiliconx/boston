// One load readout for dispatch, the rider and the selected face of an island.
// Never infer "live" from the position source. A location can still be valid
// after the shorter occupancy window has ended.
import {estimateCrowding,freshCrowding} from './crowding.js';

const clean=x=>String(x??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
const sourceTags={live:'Live · MBTA',mixed:'Partly live',history:'Typical · MBTA',model:'Modeled'};
const levels=['Quiet','Light','Moderate','Busy','Crowded'];
const level=x=>x<.10?0:x<.28?1:x<.50?2:x<.75?3:4;
const time=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'numeric',minute:'2-digit'});
const statuses={EMPTY:'Empty',MANY_SEATS_AVAILABLE:'Many seats',FEW_SEATS_AVAILABLE:'Few seats',
 STANDING_ROOM_ONLY:'Standing',CRUSHED_STANDING_ROOM_ONLY:'Crowded',FULL:'Full'};
const ordinal=x=>String(x+1).padStart(2,'0');
const measure=m=>m?.precision==='percentage'?Math.round(m.percentage)+'%':statuses[m?.status]??'No report';
const sourceLabels={
 live:'Recent MBTA sensor estimate',mixed:'Some cars have no current reading',
 history:'Typical for this stop, direction and hour',model:'No matching hourly MBTA sample'
};
const meter=rank=>'<span class="loadMeter l'+rank+'" aria-hidden="true">'+
 Array.from({length:5},(_,i)=>'<i'+(i<=rank?' class="on"':'')+'></i>').join('')+'</span>';
const chevron='<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M4 2.5 7.5 6 4 9.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';

export function rideLoadContext(run,journey,now=Date.now()/1000){
 if(!run||journey?.transfers?.active)return null;
 if(journey?.outside&&(!journey.original||journey.island?.selected)){
  const info=journey.current;
  if(!info?.vehicle||!info.path||!info.stop||info.phase==='untracked'||info.phase==='departing')return null;
  return {path:info.path,vehicle:info.vehicle,stop:info.stop,serviceTime:info.crowdTime,live:info.mode==='live',now};
 }
 let vehicle=run.vehicle;
 if(run.live&&run.observation)vehicle={...vehicle,crowding:run.observation.crowding??null};
 return {path:run.path,stop:run.stop,vehicle,live:run.live,now,serviceTime:run.serviceTime??run.crowdTime};
}

// One set of figures for a given instant. No made-up car breakdown when
// only the train-level load or a historical average is available.
export function loadSummary(context){
 if(!context?.path||!context.stop||!context.vehicle)return null;
 const demand=estimateCrowding(context),rank=level(demand.fraction);
 const sample=context.live?freshCrowding(context.vehicle,context.now):null;
 const n=sample?.cars?.filter(c=>c?.measurement).length??0;
 return {context,demand,rank,word:levels[rank],tag:sourceTags[demand.source],sample,observed:n};
}

export function loadDetails(summary){
 if(!summary)return '<p>There’s no train selected at this platform.</p>';
 const {context:{path,stop,now},demand:d,rank,word,sample,observed}=summary;
 const hist=d.historical,age=sample?Math.max(0,Math.floor((now??Date.now()/1000)-sample.updated)):null;
 const header='<div class="loadTitle"><span>'+clean(path.headsign)+'</span> · '+clean(stop.name)+'</div>'+
  '<div class="loadHero">'+meter(rank)+'<b>'+word+'</b></div><p>'+sourceLabels[d.source]+'.</p>';
 const measurements=observed?'<div class="loadCars">'+sample.cars.map((c,i)=>{
  const m=c?.measurement,label=c?.label?'Car '+clean(c.label):'Car '+ordinal(i);
  return '<div><span>'+label+'</span><span class="carGauge">'+(m?'<i class="l'+level(m.fraction)+'" style="width:'+Math.round(m.fraction*100)+'%"></i>':'')+'</span><b>'+measure(m)+'</b></div>';
 }).join('')+'</div>':'';
 const source=sample?'<p>MBTA observation at '+time.format(sample.updated*1000)+' Boston time · '+age+' s ago.'+
  (observed?' '+observed+' of '+sample.cars.length+' cars reporting.':'')+
  (sample.whole?' Whole train: '+measure(sample.whole)+'.':'')+
  ' Readings expire after 45 seconds.</p>':'';
 const explanation=hist?'<p>The MBTA’s fall 2025 counts for this direction and hour suggest about <b>'+
   Math.round(hist.board)+' on</b> and <b>'+Math.round(hist.alight)+' off</b> per train. These are averages, not live counts.</p>':
   '<p>The game estimates how many people board and step off here. There is no hourly count for this stop in the bundled data.</p>';
 const notes=(d.source==='mixed'?'Unreported cars use an estimate, not an empty car. ':'')+
  'The game shows a smaller group of passengers to represent the full train. Door timing and available space limit how many can cross.';
 return header+measurements+source+'<h3>Passenger flow at '+clean(stop.name)+'</h3>'+explanation+'<p class="loadNote">'+notes+'</p>';
}

export function drawLoad(el,summary){
 if(!el)return;
 el.hidden=!summary;
 if(!summary){el._reading=null;return}
 const {rank,word,tag,demand}=summary,stamp=rank+'/'+demand.source;
 if(el._reading===stamp)return;
 el._reading=stamp;
 el.setAttribute('aria-label','Passenger load: '+word+'. '+tag+'. View details');
 el.innerHTML=meter(rank)+'<b>'+word+'</b><span>'+tag+'</span>'+chevron;
}
