import {weatherFromLogan,calendarAt,eveningHour} from './sky-boston.js';
import network from '../data/network.json';
import timetable from '../data/transit-schedule.json';
import {Experience} from './game.js';
import {Traffic,scenicServiceTime} from './traffic.js';
import {drawLoad,loadDetails,loadSummary} from './load-display.js';
import {stationEntries} from './station-entry.js';
import {Atlas,stationIndex} from './atlas.js';
import {chooseFleet} from './trainSpec.js';
import {currentStation,scenario,trainLabel,vehicleTag,routeName,lineOf,lineTint,LINES,MPH,formatDistance} from './service.js';
import {clamp} from './geometry.js';
import {$,icon,esc,badge,tint,time4,localClock,loadAsset,toast,setText,setHTML,show,panel,dismiss,previews,options} from './common.js';
import {sourcePanel,settingsPanel,helpPanel,creditPanel,alertPanel,explorePanel,stopPanel,tours,driverOptions,cityWalkAt,cityCard} from './panels.js';

const vals=[...document.querySelectorAll('[data-icon]')];
for(const el of vals)el.innerHTML=icon(el.dataset.icon);
const paths=new Map(network.paths.map(p=>[p.id,p]));
const stations=stationIndex(network);
const norm=x=>String(x??'').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g,'');
const byStation=new Map(stations.map(v=>[v.id,v])),bypasses=network.paths.filter(p=>p.primary);
const badges=(routes)=>'<span class="badges">'+[...routes].map(k=>badge(k,'tiny')).join('')+'</span>';
const mark=(k)=>({Red:'#ff5159',Blue:'#499fe7',Orange:'#ff942e',Green:'#29c38e',Mattapan:'#e77a92'})[k];
const settings={quality:matchMedia('(pointer:coarse)').matches?'low':'medium',volume:.68,sound:true,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,hints:true,captions:false,hour:15.35,sun:'auto',weather:'clear'};
try{
 const saved=JSON.parse(localStorage.getItem('headway-settings-v1')||'{}');
 for(const k of Object.keys(settings))if(typeof saved[k]===typeof settings[k])settings[k]=saved[k];
}catch{}
function save(){
 try{const {linkedWeather,lastReport,...prefs}=settings;localStorage.setItem('headway-settings-v1',JSON.stringify(prefs))}catch{}
}
let weatherRefresh=0,weatherPending=false,weatherId=0;
function manualWeather(){
 settings.linkedWeather=false;weatherId++;weatherPending=false;
 setText('weatherStatus','Optional · National Weather Service at Logan Airport');
 if($('logan'))$('logan').disabled=false;
}
async function loganWeather(button){
 if(weatherPending)return;
 weatherPending=true;const id=++weatherId;
 if(button)button.disabled=true;
 setText('weatherStatus','Checking the latest weather at Logan…');
 try{
  const wx=await weatherFromLogan();if(id!==weatherId)return;
  settings.weather=wx.weather;settings.sun='boston';settings.linkedWeather=true;
  settings.lastReport='KBOS · '+wx.description+(wx.fahrenheit==null?'':' · '+wx.fahrenheit+'°F')+' · '+localClock(wx.updated/1000);
  if($('modal').open&&$('modal').dataset.topic==='settings')settingsPanel(settings,game);
  else toast(settings.lastReport);
  updateSettings();
 }catch{
  if(id!==weatherId)return;
  settings.linkedWeather=false;setText('weatherStatus','Logan observations unavailable. Your previous weather is unchanged.');
  if(!$('modal').open)toast('Weather refresh unavailable. Keeping the last conditions.');
 }finally{
  if(weatherId===id){
   weatherRefresh=Date.now()+900000;weatherPending=false;
   if(button)button.disabled=false;
  }
 }
}
let selected=null,tab='trains',queryOpen=false,chooseAutomatically=true,lastCard='',lastList=0;
const matches=v=>atlas.filter==='All'||lineOf(v.route)===atlas.filter||v.route===atlas.filter;
const filtered=()=>traffic.current.filter(matches);
const atlas=new Atlas($('atlas'),network,stations,{
 pick:hit=>{
  if(hit.type==='vehicle'){closeSearch();select(hit.value,false);if(atlas.compact)atlas.locator(hit.value)}
  else stationPage(hit.value);
 },
 hover:(target,pos)=>{
  const el=$('tooltip');
  if(!target||queryOpen){el.hidden=true;return}
  if(target.type==='vehicle'){
   const v=target.value,p=paths.get(v.pathId);
   el.innerHTML='<b>'+esc(routeName(v.route))+' · '+esc(p.headsign)+'</b><small>'+esc(vehicleTag(v))+' · '+(v.status==='STOPPED_AT'?'At ':'Next: ')+esc(p.stops[currentStation(p,v).index].name)+'</small>';
  }else el.innerHTML='<b>'+esc(target.value.name)+'</b><small>'+[...target.value.routes].map(routeName).map(esc).join(' · ')+'</small>';
  el.hidden=false;el.style.left=Math.max(7,Math.min(innerWidth-el.offsetWidth-8,pos.x+15))+'px';
  el.style.top=Math.max(4,pos.y-el.offsetHeight-14)+'px';
 },
 blank:()=>{closeSearch();show('tooltip',false)},
 follow:following=>{
  const b=$('followTrain');b.setAttribute('aria-pressed',String(following));
  b.title=following?'Stop following this train':'Follow selected train';b.setAttribute('aria-label',b.title);
 },
 scale:(px,label)=>{setText('scaleText',label);$('scaleLine').style.width=px+'px'}
});
atlas.reduced=settings.reduced;
const game=new Experience({network,paths,settings,timetable,platformInputs:()=>traffic.platformInputs(),resumeService:()=>traffic.resumeService(),getFleet:()=>traffic.current,now:()=>traffic.time,
 onExit:()=>{
   atlas.resize();show('home');traffic.refresh(false,true);
   if(selected)atlas.locator(selected,false);
   save();
 },showStops:(p,n)=>stopPanel(p,n,true)
});
const traffic=new Traffic({network,timetable,changed:onFleet,
 alertsChanged:()=>{footer();if($('modal').open&&$('modal').dataset.topic==='alerts')alertPanel(traffic)},
 canAuto:()=>!game.run&&!game.loading&&chooseAutomatically&&!queryOpen,
 observe:items=>game.observe(items)
});
function sourceBadge(){
 const t=traffic;
 $('sourceMenu').classList.toggle('live',t.live&&t.current.length>0);
 const offered=!t.live&&t.intent==='auto'&&t.usable().length>0;
 $('sourceMenu').classList.toggle('available',offered);
 $('sourceMenu').title=offered?'Live trains available. Select Live only to switch.':'Traffic source';
 const name=t.live?(t.current.length?'Live':'Live · empty'):t.intent==='auto'&&t.state==='checking'?'Connecting':'Timetable';
 setHTML('sourceMenu',(t.live?'':icon('time',15))+'<span>'+name+'</span>'+icon('down',13));
 setText('clock',localClock(t.time));
 $('clock').title=(t.live?'Boston':'Simulated weekday')+' · '+localClock(t.time);
}
function footer(){
 const count=filtered().length;
 const live=traffic.live;
 setHTMLBtn('.fleet',icon('train',16)+'<span>'+count+(live?' live':' simulated')+(count===1?' train':' trains')+'</span>');
 setHTMLBtn('.explore',icon('route',16)+'<span>Rides & walks</span>');
 const alerts=traffic.alerts?.filter(a=>a.phase==='current')||[];
 setHTMLBtn('.alerts',icon('alerts',16)+'<span>Alerts</span>'+(alerts.length?'<small>'+alerts.length+'</small>':''));
 document.querySelector('#browse .alerts').classList.toggle('hasAlerts',Boolean(alerts.length));
}
function setHTMLBtn(selector,html){
 const el=document.querySelector('#browse '+selector);
 if(el.dataset.markup!==html){el.dataset.markup=html;el.innerHTML=html}
}
function renderLines(){
 $('lines').innerHTML=['All',...LINES].map(k=>'<button data-do="line" data-line="'+k+'" aria-pressed="'+(k===atlas.filter)+'" style="--tint:'+(k==='All'?'transparent':lineTint(k))+';--mark:'+(mark(k)||'none')+'">'+(k==='All'?'All lines':'<i></i>'+k)+'</button>').join('');
}
function findStart(){
 const loc=filtered().filter(v=>v.d<paths.get(v.pathId).stops.at(-1).d-24);
 if(!loc.length)return filtered()[0]||null;
 const focus=atlas.filter==='All'?'Red':atlas.filter;
 const score=v=>{
  const p=paths.get(v.pathId),a=atlas.position(v);
  return (v.route===focus||lineOf(v.route)===focus?0:5500)+(v.status==='STOPPED_AT'?280:0)+
   (focus==='Red'?Math.abs(v.d-(p.direction===0?8235:p.length-8235))+(p.direction===0?0:340):Math.hypot(a.x+850,a.z));
 };
 return loc.sort((a,b)=>score(a)-score(b))[0];
}
function onFleet({reset,forced}){
 atlas.update(traffic.current);
 const fresh=selected&&traffic.current.find(v=>v.id===selected.id&&v.pathId===selected.pathId);
 if(fresh){selected=fresh;atlas.select(fresh)}
 const lost=selected&&!selected.manual&&!fresh&&!game.active&&!game.loading;
 if(lost&&!chooseAutomatically){
  const old=selected;
  // Do not silently replace a train someone chose with an unrelated one.
  select(null,false,true);
  toast(old.isScheduled?vehicleTag(old)+' has completed its scheduled trip.':
   vehicleTag(old)+' is no longer reporting.'+(traffic.live?'':' Showing the timetable.'),4200);
 }else if(!selected&&chooseAutomatically||reset&&!selected?.manual&&!fresh||lost){
  select(findStart(),false,true);
 }
 if(!game.active&&!game.loading){
  sourceBadge();footer();
  if(selected&&!queryOpen)drawCard();
  if(queryOpen&&(forced||Date.now()-lastList>8500)&&!$('results').contains(document.activeElement))renderResults(true);
 }
}
function select(v,zoom=false,automatic=false){
 if(!automatic)chooseAutomatically=false;
 selected=v;atlas.select(v);lastCard='';
 show('tooltip',false);
 if(!v){show('selection',false);return}
 if(!game.run)tint(v.route);
 drawCard();if(zoom)atlas.locator(v,true);
}
function followLine(line){
 const chosen=line===atlas.filter&&line!=='All'?'All':line;
 closeSearch();atlas.filterLine(chosen);renderLines();
 let pick=findStart();
 if(!pick&&chosen!=='All'&&!traffic.live){const p=bypasses.find(p=>lineOf(p.route)===chosen);if(p)pick=scenario(p,0)}
 select(pick);footer();
 if(!pick&&traffic.live)toast('No recent '+(chosen==='All'?'':chosen+' ')+'positions. Choose a station to start a simulation.');
}
function frameLabel(v){
 const series=chooseFleet(v.route,v.carriages?.join('-')||trainLabel(v),v.fleet||'');
 return driverOptions[lineOf(v.route)]?.[series]||series;
}
function stationTimeline(p,index,stopped){
 let start=clamp(index-1,0,Math.max(0,p.stops.length-3));
 return p.stops.slice(start,start+3).map((s,i)=>{
  const j=start+i;
  return '<button class="tlPoint '+(j===index?'active':j<index?'dim':'')+'" data-do="station" data-id="'+esc(s.parentId)+'">'+esc(s.name)+'<small>'+(j===index?stopped?'At station':'Next stop':j<index?'Previous':'')+'</small></button>';
 }).join('');
}
function selectedLoad(){
 const v=selected,path=v&&paths.get(v.pathId);
 if(!path)return null;
 const stop=path.stops[currentStation(path,v).index];
 const live=traffic.live&&!v.isScheduled&&!v.manual;
 const serviceTime=v.manual?(settings.sun==='boston'?Date.now()/1000:scenicServiceTime(settings.hour)):v.sampledAt??traffic.time;
 return loadSummary({path,stop,vehicle:v,live,serviceTime,now:Date.now()/1000});
}
function drawCard(){
 const v=selected;
 if(!v||queryOpen)return;
 const p=paths.get(v.pathId),{index,stopped}=currentStation(p,v),line=lineOf(p.route);
 const key=[p.id,v.id,index,stopped,v.fleet||''].join(':');
 show('selection');
 const mode='3D preview';
 if(key!==lastCard){
  const roster=driverOptions[line];
  const choose=v.manual&&Object.keys(roster).length>1;
  const picture=previews[line];
  $('selection').innerHTML=
   '<div class="poster"><img width="730" height="391" src="'+picture+'" alt="'+line+' Line, 3D scene preview">'+
    '<button class="icon" data-do="deselect" aria-label="Close train card">'+icon('close',15)+'</button>'+
    '<div class="posterCaption"><span>'+esc(v.manual?'Free run':frameLabel(v))+'</span><span>'+mode+'</span></div></div>'+
   '<div class="cardBody"><div class="mainHead">'+badge(v.route)+
   '<div class="service"><div>'+esc(routeName(p.route))+' · '+esc(vehicleTag(v))+'</div><h1>'+esc(p.headsign)+'</h1></div>'+
   '<button data-do="itinerary" title="Show all stations" aria-label="Show all stations" class="icon">'+icon('route',20)+'</button>'+
   '<button class="icon mobileClose" data-do="deselect" aria-label="Close train card" style="display:none">'+icon('close',17)+'</button></div>'+
   (choose?'<label class="variant">Rolling stock<select id="stock">'+options(roster,v.fleet||Object.keys(roster)[0])+'</select></label>':'')+
   '<div class="cardNumbers"><span id="cardSpeed"></span><span id="cardDist"></span><span id="cardSource"></span></div>'+
   '<button type="button" class="loadReading" id="mapLoad" data-do="load" hidden></button>'+
   '<div class="timeline">'+stationTimeline(p,index,stopped)+'</div></div>'+
   '<div class="cardActions"><button class="solid" data-do="ride">'+icon('passenger',18)+'Ride</button><button class="soft" data-do="drive">'+icon('drive',19)+'Drive</button></div>';
  lastCard=key;
 }
 setText('cardSpeed',v.speed==null?'— mph':Math.round(v.speed*MPH)+' mph');
 const d=p.stops[index].d-v.d;
 setText('cardDist',stopped?'Stopped':formatDistance(Math.max(0,d))+' to stop');
 setText('cardSource',v.manual?'Free run':v.isScheduled?'Timetable':'Live · '+Math.max(0,Math.round(Date.now()/1000-v.updated))+'s');
 drawLoad($('mapLoad'),selectedLoad());
 $('cardSpeed').title=v.speedSource||(v.isScheduled||v.manual?'Simulated speed':'No reported speed');
}
function stationPage(s){
 if(!s)return;
 closeSearch();chooseAutomatically=false;
 const variants=s.variants.filter(({path,index})=>index<path.stops.length-1);
 const unique=new Set();
 const choices=variants.filter(({path})=>{
  const key=path.route+':'+path.headsign;
  if(unique.has(key))return false;
  unique.add(key);return true;
 }).sort((a,b)=>Number(matches(b.path))-Number(matches(a.path))||a.path.route.localeCompare(b.path.route));
 const observed=traffic.current.filter(v=>v.stationId===s.id).slice(0,8);
 const available=observed.length?'<h3>'+(traffic.live?'Reported nearby':'Simulated nearby')+'</h3>'+observed.map(vehicleRow).join(''):'';
 const ids=new Set([s.id,...s.variants.map(({path,index})=>path.stops[index].id)]);
 const notices=traffic.alerts?.filter(a=>a.phase==='current'&&a.stops.some(id=>ids.has(id)))||[];
 const known=s.id==='place-symcl'?'Practice stop. The saved timetable skips Symphony during construction.':s.id==='place-kntst'&&Date.now()>=Date.parse('2026-12-14T08:00:00Z')?'Historic practice stop. Kent Street was scheduled to close on December 14, 2026.':'';
 const city=cityWalkAt(s.name);
 panel('station',s.name,
 (notices.length?'<p class="warningNote">Service notice: '+esc(notices[0].headline)+'</p>':known?'<p class="warningNote">'+esc(known)+'</p>':'')+
 (!game.active&&choices.length?'<button class="walkStation" data-do="stationPlatforms" data-id="'+esc(s.id)+'"><i>'+icon('walk',21)+'</i><span><b>Explore on foot</b><small>Step off a simulated train</small></span>'+icon('next',17)+'</button>':'')+
 (!game.active&&city?cityCard(city)+'<p>'+esc(city.desc)+'. Start aboard a simulated train.</p>':'')+
 '<p>Choose a destination to begin a simulated train at this station.</p>'+
 choices.map(({path,index})=>'<button class="listRow" data-do="atStop" data-path="'+esc(path.id)+'" data-index="'+index+'">'+badge(path.route)+'<span>To '+esc(path.headsign)+'<small class="listMinor">'+esc(routeName(path.route))+' · '+(path.stops.length-index-1)+' stops ahead</small></span>'+icon('next',16)+'</button>').join('')+available);
}
function choosePlatform(s){
 if(!s||game.active)return;
 const entries=stationEntries(s.variants.slice().sort((a,b)=>Number(matches(b.path))-Number(matches(a.path))));
 const walks=entries.some(e=>e.exits);
 const city=cityWalkAt(s.name);
 const copy=city?'Choose a platform marked “'+city.name+'” to continue outdoors. Follow the landmark signs through the gates.':walks?'Follow signs or tap an opening to walk there. Stay inside the fare gates.':'Explore the platform and board another train. No exit walks are mapped here.';
 panel('stationPlatforms',s.name,'<p>Choose a platform. You’ll step off a simulated train as the doors open. '+copy+'</p>'+
  entries.map(({path:p,index,exits,paid,street})=>{
   const label=street?'City walk · '+street.label:!exits?'Platform only':(paid?'Fare lobby':'Public walkway')+' · '+exits+(exits===1?' exit':' exits');
   return '<button class="listRow" data-do="stationStart" data-path="'+esc(p.id)+'" data-index="'+index+'">'+badge(p.route)+
    '<span>To '+esc(p.headsign)+'<small class="listMinor">'+esc(label)+'</small></span>'+icon('walk',18)+'</button>';
  }).join('')+'<button class="quiet" data-do="station" data-id="'+esc(s.id)+'">Back to '+esc(s.name)+'</button>');
}
function startOnFoot(path,index){
 if(game.active||!path?.stops[index]||index>=path.stops.length-1)return;
 const v=scenario(path,index);
 dismiss();closeSearch();
 if(!matches(v)){atlas.filter='All';atlas.needsBackground=true;renderLines()}
 select(v);game.start(v,'ride',{view:'passenger',stationStart:true});
}
function atStop(path,index){
 if(!path)return;
 const s=path.stops[index];
 if(!s)return;
 if(index===path.stops.length-1){stationPage(byStation.get(s.parentId));return}
 const v=scenario(path,index);v.fleet=Object.keys(driverOptions[lineOf(path.route)])[0];
 if(game.active){game.start(v,game.run.mode);return}
 dismiss();closeSearch();
 if(!matches(v)){atlas.filter='All';atlas.needsBackground=true;renderLines()}
 select(v,true);footer();
}
function selectById(id){
 const v=traffic.current.find(v=>v.id===id);if(!v){toast('That train has left service.');return}
 dismiss();closeSearch();if(!matches(v)){atlas.filter='All';atlas.needsBackground=true;renderLines()}
 select(v,true);atlas.follow(true);footer();
}
function vehicleRow(v){
 const path=paths.get(v.pathId),info=currentStation(path,v);
 return '<button class="listRow" data-do="pick" data-id="'+esc(v.id)+'">'+badge(v.route,'medium')+'<span>'+esc(path.headsign)+'<small class="listMinor">'+esc(vehicleTag(v))+' · '+(info.stopped?'At ':'Next: ')+esc(path.stops[info.index].name)+'</small></span>'+icon('next',15)+'</button>';
}
function routeRow(p){
 return '<button class="listRow" data-do="atStop" data-path="'+esc(p.id)+'" data-index="0">'+badge(p.route,'medium')+'<span>'+esc(p.stops[0].name)+' → '+esc(p.headsign)+'<small class="listMinor">'+esc(routeName(p.route))+' · '+p.stops.length+' stops · '+formatDistance(p.length)+'</small></span>'+icon('next',15)+'</button>';
}
function placeRow(s){
 const walk=cityWalkAt(s.name);
 const note=walk?'<small class="listMinor">City walk · '+esc(walk.name)+'</small>':'';
 return '<button class="listRow" data-do="station" data-id="'+esc(s.id)+'">'+icon('station',17)+'<span>'+esc(s.name)+note+'</span>'+badges(s.routes)+'</button>';
}
function resultsFor(q){
 const routes=bypasses.filter(p=>q?norm(p.name+' '+p.route+' '+routeName(p.route)).includes(q):matches(p));
 const places=stations.filter(s=>q?norm(s.name).includes(q)||tours.some(t=>t.places&&t.at===s.name&&norm(t.name+' '+t.places).includes(q)):atlas.filter==='All'||s.lines.has(atlas.filter)||s.routes.has(atlas.filter));
 const trains=traffic.current.filter(v=>{
  if(!q)return matches(v);
  const p=paths.get(v.pathId);
  return norm([vehicleTag(v),v.route,p.headsign,p.stops[currentStation(p,v).index].name,v.carriages?.join(' ')].join(' ')).includes(q);
 });
 return {routes,places,trains};
}
function renderResults(keepScroll=false){
 if(!queryOpen)return;
 const prior=keepScroll?$('results').querySelector('.listBody')?.scrollTop||0:0;
 const q=norm($('finder').value);
 const lists=resultsFor(q);
 const tabs=[['trains','Trains',vehicleRow],['places','Stations',placeRow],['routes','Routes',routeRow]];
 const heading='<div class="tabs">'+tabs.map(([id,name])=>'<button data-do="tab" data-id="'+id+'" class="'+(id===tab?'active':'')+'">'+name+' ('+lists[id].length+')</button>').join('')+'</div>';
 const rows=([id,name,row])=>lists[id].length?'<div class="sectionTitle">'+esc(name)+'<span>'+lists[id].length+'</span></div>'+lists[id].map(row).join(''):'';
 let body='';
 if(q)for(const id of ['places','routes','trains'])body+=rows(tabs.find(([key])=>key===id));
 else body=lists[tab].map(tabs.find(([key])=>key===tab)[2]).join('');
 $('results').innerHTML=(!q?heading:'')+'<div class="listBody">'+(body||'<div class="noResults">'+(q?'No matches. Try another station or route.':traffic.live?'No live trains match this line. Open Stations to choose a free run.':'No trains here at this time. Choose another time or a free run.')+'</div>')+'</div>';
 if(prior)$('results').querySelector('.listBody').scrollTop=prior;
 lastList=Date.now();
}
function openSearch(what=tab){
 if(game.active)return;
 tab=what;queryOpen=true;show('selection',false);show('tooltip',false);show('results');show('clearSearch');show('listToggle',false);
 $('finder').setAttribute('aria-expanded','true');renderResults();
}
function closeSearch(){
 queryOpen=false;show('results',false);show('clearSearch',false);show('listToggle');
 $('finder').value='';$('finder').blur();$('finder').setAttribute('aria-expanded','false');if(selected)drawCard();
}
function launchTour(index){
 const t=tours[index],p=paths.get(t.id);
 let v=scenario(p,t.at?p.stops.findIndex(s=>s.name===t.at):0);
 if(t.d!=null)v={...v,d:t.d,speed:t.speed,status:'IN_TRANSIT_TO',stationId:null,stopId:null};
 if(t.fleet)v.fleet=t.fleet;
 manualWeather();
 settings.hour=Number.isFinite(t.sunHeight)?eveningHour(calendarAt(traffic.time),t.sunHeight):t.hour;
 settings.sun='normal';settings.weather=t.weather;
 closeSearch();select(v);game.start(v,t.mode||'ride',t);
}
function command(b){
 const d=b.dataset,id=d.do;
 if(game.action(id,b))return;
 switch(id){
  case 'load':panel('load','Passenger load',loadDetails(selectedLoad()));break;
  case 'intro':case 'help':helpPanel(id==='intro');break;
  case 'settings':settingsPanel(settings,game);break;
  case 'credits':creditPanel(network);break;
  case 'dismiss':dismiss();break;
  case 'line':followLine(d.line);break;
  case 'sources':sourcePanel(traffic);break;
  case 'source':chooseAutomatically=d.id==='auto';selected=null;atlas.select(null);closeSearch();traffic.set(d.id);if(!selected)select(findStart(),false,true);dismiss();break;
  case 'timeJump':{
   const input=$('jumpTime');
   if(!input.reportValidity()||!input.value){input.focus();break}
   const [h,m]=input.value.split(':').map(Number);
   chooseAutomatically=false;closeSearch();selected=null;traffic.jump(h*3600+m*60);select(findStart(),false,true);dismiss();break;
  }
  case 'alerts':traffic.pollAlerts();alertPanel(traffic);break;
  case 'locate':{
   if(!selected){const v=findStart();if(v)select(v,true);else{atlas.home();break}}
   if(selected.manual){atlas.locator(selected,true);break}
   chooseAutomatically=false;atlas.follow(!atlas.following);
   if(atlas.following)toast('Following '+vehicleTag(selected)+'. Drag the map to release.',2450);
   break;
  }
  case 'fit':atlas.fit();break;
  case 'downtown':atlas.home();break;
  case 'zoomIn':atlas.zoom(1.45,...atlas.center);break;
  case 'zoomOut':atlas.zoom(1/1.45,...atlas.center);break;
  case 'tab':openSearch(d.id);break;
  case 'list':openSearch('trains');break;
  case 'clearSearch':closeSearch();break;
  case 'deselect':chooseAutomatically=false;select(null);break;
  case 'station':stationPage(byStation.get(d.id));break;
  case 'stationPlatforms':choosePlatform(byStation.get(d.id));break;
  case 'stationStart':startOnFoot(paths.get(d.path),Number(d.index));break;
  case 'atStop':atStop(paths.get(d.path),Number(d.index));break;
  case 'pick':selectById(d.id);break;
  case 'itinerary':if(selected){const p=paths.get(selected.pathId);stopPanel(p,currentStation(p,selected).index)}break;
  case 'explore':explorePanel(paths);break;
  case 'tour':launchTour(Number(d.id));break;
  case 'ride':case 'drive':if(selected){chooseAutomatically=false;game.start(selected,id)}break;
  case 'logan':loganWeather(b);break;
  case 'weather':manualWeather();settings.weather=d.id;for(const el of b.parentNode.children)el.setAttribute('aria-pressed',String(el===b));updateSettings();break;
 }
}
function updateSettings(){
 save();atlas.reduced=settings.reduced;
 if(!game.active)return;
 const w=game.world;
 w.reduced=settings.reduced;
 w.setQuality(settings.quality);
 game.audio.volume(settings.volume);game.audioTick();game.renderStatic();game.dirty=true;
}
function change(e){
 const el=e.target;
 switch(el.id){
  case 'stock':if(selected?.manual){selected.fleet=el.value;lastCard='';drawCard()}return;
  case 'quality':settings.quality=el.value;break;
  case 'sun':manualWeather();settings.sun=el.value;if(el.value==='boston'||el.value==='auto'&&game.isLiveFollow)setText('tickerRaw',localClock(Date.now()/1000));else setText('tickerRaw',time4(settings.hour));break;
  case 'sunlight':manualWeather();settings.hour=+el.value;if(game.run)game.run.clockStart=game.run.clock;settings.sun='normal';$('sun').value='normal';setText('tickerRaw',time4(settings.hour));break;
  case 'volume':settings.volume=+el.value/100;settings.sound=settings.volume>0;$('soundEnabled').checked=settings.sound;if(settings.sound)game.audio?.resume();break;
  case 'soundEnabled':settings.sound=el.checked;if(el.checked)game.audio?.resume();break;
  case 'hints':case 'reduced':case 'captions':settings[el.id]=el.checked;break;
  default:return;
 }
 updateSettings();
}
document.addEventListener('click',e=>{const b=e.target.closest('button[data-do]');if(b&&!b.disabled)command(b)});
document.addEventListener('input',change);
$('finder').addEventListener('focus',()=>openSearch('places'));
$('finder').addEventListener('input',()=>openSearch('places'));
$('finder').addEventListener('keydown',e=>{
 if(e.key==='Enter')$('results').querySelector('.listRow')?.click();
 if(e.key==='ArrowDown'){e.preventDefault();$('results').querySelector('.listRow')?.focus()}
});
$('results').addEventListener('keydown',e=>{
 if(!['ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();
 const rows=[...$('results').querySelectorAll('.listRow')],pos=rows.indexOf(document.activeElement),step=e.key==='ArrowUp'?-1:1;
 if(rows[pos+step])rows[pos+step].focus();else if(step<0)$('finder').focus();
});
$('modal').addEventListener('click',e=>{
 if(e.target!==$('modal'))return;
 const box=$('modal').getBoundingClientRect();
 if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)dismiss();
});
document.addEventListener('keydown',e=>{
 if(e.isComposing||e.ctrlKey||e.metaKey||e.altKey||$('modal').open)return;
 if(game.active){if(e.key===' '&&document.activeElement?.tagName==='BUTTON'&&document.activeElement.matches(':focus-visible'))return;game.key(e);return}
 if(game.loading){if(e.key==='Escape')game.leave();return}
 if(e.key==='Escape'){if(queryOpen)closeSearch();else select(null);return}
 if(document.activeElement===$('finder'))return;
 if(e.key==='/'){e.preventDefault();$('finder').focus()}
 else if(e.key==='?')helpPanel();
});
window.addEventListener('pagehide',()=>{if(game.active&&!game.journey?.live)game.freeze(true)});
window.addEventListener('resize',()=>{if(game.active)game.dirty=true});
renderLines();
traffic.init();
$('initializing').remove();
Promise.all([loadAsset('city-map'),loadAsset('city-context').catch(()=>null),loadAsset('transit-rail')]).then(items=>atlas.load(...items)).catch(()=>toast('Map details could not load. The transit layer is still available.',6000));
let lastLiveCard=0,lastLoadPanel=-1;
function loop(ts){
 if(!document.hidden){
  traffic.tick();
  if($('modal').open&&$('modal').dataset.topic==='load'&&ts-lastLoadPanel>700){
   lastLoadPanel=ts;
   const body=$('dialogBody'),html=loadDetails(game.active?game.loadReading():selectedLoad());
   if(body._loadDetail!==html||body._loadNode!==body.firstChild){
    body.innerHTML=html;body._loadDetail=html;body._loadNode=body.firstChild;
   }
  }
  if(settings.linkedWeather&&Date.now()>weatherRefresh)loganWeather();
  if(game.active){try{game.tick(ts)}catch(e){game.fail(e)}}
  else if(!game.loading){
   atlas.paint(ts);
   if(traffic.live&&ts-lastLiveCard>750){
    lastLiveCard=ts;setText('clock',localClock(traffic.time));
    if(selected&&!queryOpen)drawCard();
   }
  }
 }
 requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
if(ENABLE_QA)window.__railTest={game,atlas,traffic,settings,network,stations,paths,select,atStop};
