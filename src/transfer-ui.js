import {landingOf} from './landmark-paths.js';
import {$,badge,esc,icon,panel} from './common.js';
import {lineTint,routeName} from './service.js';
import {hasPorterFlight} from './porter-flight.js';

const topic='transfers';
const sections=[
 ['line','Change lines'],
 ['branch','Other branches'],
 ['reverse','Opposite direction']
];
const accessNames={
 island:'Across the island',
 'same-platform':'Shared platform',
 'along-platform':'On this platform',
 passage:'Indoor passage',
 surface:'Via the street',
 'fare-gate':'Through the fare gates'
};
const stairs='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.82" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 19h5v-5h5V9h5V4h3"/></svg>';
const stopName=stop=>typeof stop==='string'?stop:stop?.name;
const optionRoute=option=>option.route??option.path?.route;
const destination=option=>option.destination??option.headsign??option.path?.headsign??option.title;
const platform=option=>stopName(option.station)??stopName(option.stop);
const walkingTime=option=>{
 const seconds=option.walkSeconds??(option.minutes==null?NaN:option.minutes*60);
 if(!Number.isFinite(seconds)||seconds<=0)return '';
 return seconds<60?'≈ '+Math.max(5,Math.round(seconds/5)*5)+' sec':'≈ '+(Math.round(seconds/6)/10)+' min';
};

function outing(o,index,powered=false){
 const climbs=[o.ascend?o.ascend+' up':null,o.descend?o.descend+' down':null].filter(Boolean);
 const stairText=powered?'Ride escalator · 90 sec'+(o.ascend===139?' · 22 stairs first':''):climbs.length?climbs.join(' · ')+' · stairs':o.steps.some(e=>e.ramp)?'Ramp':'Level walk';
 const city=landingOf(o);
 const exit=city?'City walk · '+city.label:o.access==='fare'?o.threshold.mode==='exit-only'?'Exit-only gate':'Fare lobby':'Public walkway';
 return '<button type="button" class="transferRow visitRow" data-do="transferSelect" data-transfer="'+index+'"'+
  (powered?' data-via="escalator"':'')+' style="--transfer-line:#9cdebd"><span class="visitIcon" aria-hidden="true">'+icon('walk',20)+'</span>'+
  '<span class="transferChoice"><span class="transferLine">'+(powered?'Escalator to fare lobby':exit)+'</span><strong>'+esc(o.title)+'</strong>'+
  '<span class="transferMeta"><span>'+(climbs.length?stairs:'')+esc(stairText)+'</span>'+
  (o.sourceDeck?'<span>'+(o.sourceDeck==='center'?'Center':'Outer')+' platform</span>':'')+
  '</span></span><span class="transferGo">'+icon('arrow',20)+'</span></button>';
}
function visitChoices(options){
 const entries=options.map((o,i)=>o.kind==='visit'?outing(o,i)+(hasPorterFlight(o)?outing(o,i,true):''):'').join('');
 if(!entries)return '';
 const paid=options.some(o=>o.access==='fare'),unpaid=options.some(o=>o.access==='public');
 if(options.some(landingOf))return '<section class="transferGroup" id="visitChoices"><h3>Explore the station</h3><p class="visitGuide">The marked city walk continues outside through the gates. Trains won’t wait.</p>'+entries+'</section>';
 return '<section class="transferGroup" id="visitChoices"><h3>Explore the station</h3>'+
  '<p class="visitGuide">Walk to '+(paid?(unpaid?'the fare gates or a public exit':'the paid side of the gates'):'the station exit')+
   ' and back. You stay inside the station. Trains won’t wait.</p>'+entries+'</section>';
}

function row(option,index){
 const route=optionRoute(option),to=destination(option);
 const place=platform(option),via=option.via;
 const qualifiers=[...new Set([place,option.level].filter(Boolean))].join(' · ');
 const hasStairs=option.pathways?.some(p=>Number(p.mode)===2);
 const detail=option.access==='same-platform'
   ?'Departures share this platform. Check the train’s destination before you board.'
   :option.detail??(via?'Follow signs through '+via+'.':option.platform?'Follow signs for '+option.platform+'.':null);
 const eta=walkingTime(option);
 return '<button type="button" class="transferRow" data-do="transferSelect" data-transfer="'+index+'"'+
   ' data-route="'+esc(route)+'" style="--transfer-line:'+lineTint(route)+'">'+
   badge(route,'transferBadge')+'<span class="transferChoice">'+
   '<span class="transferLine">'+esc(routeName(route))+'</span>'+
   '<strong>'+esc(to)+'</strong>'+
   '<span class="transferTrain" data-next="'+index+'"></span>'+
   (qualifiers?'<span class="transferPlace">'+esc(qualifiers)+'</span>':'')+
   (detail?'<span class="transferDetail">'+esc(detail)+'</span>':'')+
   '<span class="transferMeta">'+
   (accessNames[option.access]?'<span>'+esc(accessNames[option.access])+'</span>':'')+
   (hasStairs?'<span>'+stairs+'Stairs on this route</span>':'')+
   '</span></span><span class="transferGo">'+(eta?'<span class="transferDuration">Walk<br>'+esc(eta)+'</span>':'')+
   icon('arrow',20)+'</span></button>';
}

function choices(options,station){
 const local=stopName(station);
 const across=new Map(),onSite=[];
 options.forEach((option,index)=>{
  if(option.kind==='visit'||!optionRoute(option))return;
  const place=platform(option);
  if(!place||!local||place===local)onSite.push({option,index});
  else{
   if(!across.has(place))across.set(place,[]);
   across.get(place).push({option,index});
  }
 });
 const groups=sections.map(([kind,label])=>[label,onSite.filter(({option})=>!option.variant&&(option.kind??'line')===kind)
  .sort((a,b)=>a.option.direction-b.option.direction)]);
 groups.push(['Limited service',onSite.filter(({option})=>option.variant)]);
 for(const [place,items] of across)groups.push(['Walk to '+place,items]);
 return groups.map(([label,group])=>group.length?'<section class="transferGroup"><h3>'+esc(label)+'</h3>'+
   group.map(({option,index})=>row(option,index)).join('')+'</section>':'').join('');
}

function setText(node,value){if(node.textContent!==value)node.textContent=value}

export class TransferUI{
 constructor(){
  this.modal=$('modal');
  this.abort=new AbortController();
  const {signal}=this.abort;
  const trigger=this.trigger=document.createElement('button');
  trigger.type='button';trigger.id='transferTrigger';trigger.dataset.do='transfers';
  trigger.title='Find a connecting platform (T)';trigger.hidden=true;
  trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-controls','modal');
  trigger.setAttribute('aria-keyshortcuts','T');
  trigger.innerHTML=icon('route',17)+'<span>Transfers</span>';
  $('useDoor').before(trigger);

  const guide=this.guide=document.createElement('aside');
  guide.id='transferGuide';guide.className='dark';guide.hidden=true;
  guide.setAttribute('aria-label','Transfer walk');
  guide.innerHTML='<div class="transferGuideSign"><span class="transferGuideBadge"></span>'+
   '<div class="transferGuideCopy"><small class="transferGuideLine"></small>'+
   '<strong class="transferGuideDestination"></strong></div></div>'+
   '<div class="transferGuideMeta"><span class="transferGuideHeading">'+
   '<span class="transferGuideBearing" aria-hidden="true" hidden>'+icon('arrow',13)+'</span>'+
   '<span class="transferGuideStage" role="status"></span></span>'+
   '<span class="transferGuideFeet" aria-hidden="true"></span></div>'+
   '<progress class="transferProgress" aria-label="Distance to connecting platform" max="100" value="0"></progress>'+
   '<div class="transferGuideTools">'+
   '<button type="button" data-do="transferCancel">'+icon('left',15)+'<span>Turn back</span></button>'+
   '<button type="button" data-do="transferAuto" aria-pressed="false">'+icon('walk',16)+'<span>Auto-walk</span></button>'+
   '</div>';
  $('hud').append(guide);
  this.parts=Object.fromEntries(['Badge','Line','Destination','Stage','Feet'].map(key=>[key,guide.querySelector('.transferGuide'+key)]));
  this.autowalk=guide.querySelector('[data-do="transferAuto"]');
  this.autoLabel=this.autowalk.querySelector('span');
  this.turnBack=guide.querySelector('[data-do="transferCancel"] span');
  this.bearing=guide.querySelector('.transferGuideBearing');
  this.progress=guide.querySelector('progress');
  this.modal.addEventListener('close',()=>{
   if(!this.modal.open&&this.modal.dataset.topic===topic)delete this.modal.dataset.topic;
  },{signal});
  this.modal.addEventListener('click',e=>{
   const tab=e.target.closest('[data-station-list]');
   if(this.modal.dataset.topic!==topic||!tab)return;
   const visit=tab.dataset.stationList==='walk';
   for(const b of this.modal.querySelectorAll('[data-station-list]'))b.setAttribute('aria-pressed',String(b===tab));
   this.modal.querySelector('#transferChoices').hidden=visit;
   this.modal.querySelector('#visitChoices').hidden=!visit;
  },{signal});
  this.modal.addEventListener('keydown',e=>{
   if(this.modal.dataset.topic!==topic||!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
   const rows=[...this.modal.querySelectorAll('.transferRow')].filter(e=>!e.closest('[hidden]')),index=rows.indexOf(document.activeElement);
   if(!rows.length)return;
   e.preventDefault();
   const target=e.key==='Home'?0:e.key==='End'?rows.length-1:e.key==='ArrowDown'?
    Math.min(index+1,rows.length-1):index<0?rows.length-1:Math.max(index-1,0);
   rows[target].focus();
  },{signal});
 }
 button({station,options=[],enabled=true}={}){
  this.hasTransfers=enabled&&options.length>0;
  this.trigger.hidden=!this.hasTransfers||!this.guide.hidden;
  const name=stopName(station);
  const visits=options.some(o=>o.kind==='visit'),transfers=options.some(o=>o.kind!=='visit');
  const heading=visits&&transfers?'Transfers and exits':visits?'Station exits':'Transfers';
  const key=name+'/'+heading;
  if(key!==this.stationName){
   this.stationName=key;
   this.trigger.setAttribute('aria-label',name?heading+' at '+name:heading);
   this.trigger.title=heading+' (T)';
   this.trigger.classList.toggle('withExits',visits&&transfers);
   setText(this.trigger.querySelector('span'),visits&&!transfers?'Station':'Transfers');
  }
 }
 pick({station,route,options=[],live=false,outer=false}){
  if(this.modal.open&&this.modal.dataset.topic!==topic)return false;
  this.originRoute=route;
  const items=choices(options,station),walks=visitChoices(options);
  const sign='<div class="transferSign"><div><span class="transferPrompt">'+
   (walks?'Choose a station walk':'Choose a connecting platform')+'</span>'+
   '<strong>'+esc(stopName(station)??'Station')+'</strong></div>'+
   (route?'<div class="transferFrom" data-route="'+esc(route)+'"><span>From</span>'+badge(route,'tiny')+'<span>'+esc(routeName(route))+'</span></div>':'')+
   '</div>';
  const tabs=items&&walks?'<div class="stationLists" role="group" aria-label="Station walks">'+
   '<button type="button" data-station-list="trains" aria-pressed="true" aria-controls="transferChoices">'+icon('route',17)+'Transfers</button>'+
   '<button type="button" data-station-list="walk" aria-pressed="false" aria-controls="visitChoices">'+icon('walk',17)+'Explore exits</button></div>':'';
  const running=items?'<div class="transferNotice transferLive">'+icon(live?'live':'walk',15)+
   '<span>'+(live?'Live estimates':'Timetable arrivals')+' · Trains keep moving while you choose.</span></div>':'';
  const note=items?'<div class="transferNotice">'+icon('walk',15)+
   '<span>'+(outer?'To reverse direction from this side, take the stairs to Green and choose Red at the top. ':'')+
   'Walk times are approximate. Check the destination on the train.</span></div>':'';
  const connections=items?'<div id="transferChoices">'+running+'<div class="transferList">'+items+'</div>'+note+'</div>':'';
  panel(topic,walks?(items?'Transfers & exits':'Station exits'):'Transfers',sign+tabs+connections+
   (walks?'<div class="transferList">'+walks+'</div>':''));
  if(walks&&items)this.modal.querySelector('#visitChoices').hidden=true;
  return true;
 }
 updateTimes(labels){
  if(!this.modal.open||this.modal.dataset.topic!==topic)return;
  for(const slot of this.modal.querySelectorAll('[data-next]')){
   const label=labels[Number(slot.dataset.next)];
   if(label)setText(slot,'Train · '+label);
  }
 }
 close(){
  if(this.modal.dataset.topic!==topic)return;
  if(this.modal.open)this.modal.close();
  delete this.modal.dataset.topic;
 }
 passage(state){
  this.guide.hidden=!state;
  $('ride').classList.toggle('inCity',!!state?.street);
  if(!state){this.trigger.hidden=!this.hasTransfers;return}
  const {option,auto,stage,distance,length,progress,returning,bearing,atGate,atLobby}=state;
  const visit=option.kind==='visit',paid=option.access==='fare';
  this.trigger.hidden=true;
  const route=(returning&&this.originRoute)||optionRoute(option);
  if(this.walkRoute!==route){
   this.walkRoute=route;this.guide.dataset.route=route;this.parts.Badge.innerHTML=badge(route,'medium');
   setText(this.parts.Line,routeName(route));
   this.guide.style.setProperty('--transfer-line',lineTint(route));
  }
  const from=stopName(option.fromStation)??stopName(option.from);
  setText(this.parts.Line,visit?(paid?'Fare lobby':'Station walk')+' · '+from:routeName(route));
  if(this.lastVisit!==visit){
   this.lastVisit=visit;
   this.guide.setAttribute('aria-label',visit?'Station walk':'Transfer walk');
   this.progress.setAttribute('aria-label',visit?'Station walk progress':'Distance to connecting platform');
  }
  if(state.street){
   const q=state.street;
   setText(this.parts.Line,q.line);
   setText(this.parts.Destination,q.title);
   setText(this.parts.Stage,q.stage);
   setText(this.turnBack,q.turn);setText(this.autoLabel,q.auto);
   this.autowalk.hidden=false;this.autowalk.title=q.auto;
   this.autowalk.setAttribute('aria-pressed',String(!!auto));
   this.bearing.hidden=auto||!Number.isFinite(q.bearing);
   if(!this.bearing.hidden){
    this.bearingAngle=Math.round(q.bearing*180/Math.PI/5)*5-90;
    this.bearing.style.transform='rotate('+this.bearingAngle+'deg)';
   }
   setText(this.parts.Feet,q.here?'Here':q.feet+' ft');
   const percent=Math.round(q.progress*100);
   if(this.progress.value!==percent)this.progress.value=percent;
   return;
  }
  const to=destination(option)??platform(option)??'Connecting platform';
  setText(this.parts.Destination,(returning||state.rampGuided)&&state.rampToward?'To '+state.rampToward:returning?(visit?'Trains to '+option.headsign:from??'Original platform'):to);
  const approach=option.access==='along-platform'?'Follow this platform':option.access==='island'?'Cross the platform':option.access==='surface'?'Head for the exit':
   option.access==='fare-gate'?'Head to the fare gates':option.pathways?.some(p=>Number(p.mode)===2)?
    'Head to the stairs':'Head to the passage';
  const f=state.flight,choice=atGate&&state.shaft,up=f?.dir===1;
  const flightStage=f?(f.turnAtExit?'Turn at landing':f.stopAtExit?'Pause at landing':
   f.stage==='align'||f.stage==='enter'||f.stage==='wait'?'Stepping on':
    f.stage==='ride'?'Escalator '+state.shaft.lanes[f.lane].id+(up?' · Up':' · Down'):'Stepping off'):null;
  setText(this.parts.Stage,state.rampInstruction?state.rampInstruction:flightStage?flightStage:choice?'Back to the platform':returning?(from?'Returning to '+from:'Returning to the original platform'):
   stage==='approach'?approach:visit?atGate?(paid?'Stay inside the gates':'You’re at the exit'):
    atLobby?(paid?'Walk to the gates':'Walk to the exit'):'Follow the exit signs':
    option.access==='surface'?'Follow the walkway':'Follow the transfer signs');
  setText(this.turnBack,f?f.turnAtExit?'Keep going':'Turn at landing':choice?state.escalator?'Ride down':'Take stairs':state.rejoining?'Stop here':returning?'Continue':visit&&atGate?'To platform':'Turn back');
  const autoLabel=f?f.stopAtExit?'Keep walking':'Pause at landing':choice?state.escalator?'Take stairs':'Ride down':auto?'Pause walk':'Auto-walk';
  setText(this.autoLabel,autoLabel);
  this.autowalk.hidden=Boolean(visit&&atGate&&!choice);
  this.bearing.hidden=stage!=='approach'||auto||!Number.isFinite(bearing);
  if(!this.bearing.hidden){
   const angle=Math.round(bearing*180/Math.PI/5)*5-90;
   if(this.bearingAngle!==angle){this.bearing.style.transform='rotate('+angle+'deg)';this.bearingAngle=angle}
  }
  const ft=Number.isFinite(length-distance)?Math.max(0,Math.ceil((length-distance)*3.28084)):null;
  setText(this.parts.Feet,f?.stage==='ride'?Math.ceil(state.shaft.duration-f.elapsed)+' sec':ft===null?'':visit&&atGate?(paid?'At gates':'At exit'):ft===0?'At platform':ft+' ft');
  const percent=Number.isFinite(progress)?Math.round(Math.max(0,Math.min(1,progress))*100):0;
  if(this.progress.value!==percent)this.progress.value=percent;
  const autowalk=String(f?!f.stopAtExit:Boolean(auto));
  if(this.autowalk.getAttribute('aria-pressed')!==autowalk){
   this.autowalk.setAttribute('aria-pressed',autowalk);
  }
  const title=choice||f?autoLabel:auto?'Stop auto-walking and walk yourself':'Start auto-walking';
  if(this.autowalk.title!==title)this.autowalk.title=title;
 }
 dispose(){
  $('ride').classList.remove('inCity');
  this.close();this.abort.abort();this.trigger.remove();this.guide.remove();
 }
}
