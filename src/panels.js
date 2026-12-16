import {$,icon,esc,badge,time4,hourOf,localClock,weatherIcon,weatherNames,panel,linkBtn,miniLink,options,previews} from './common.js';
import {lineOf,routeName,formatDistance} from './service.js';
import {visualCredits,voiceCredits} from './assets-credit.js';
import foley from '../assets/audio/foley.json';

const attribution=ATTRIBUTION;
import {tours} from './tours.js';
export {tours};
export const driverOptions={
 Red:{red:'CRRC 1900',red18:'Bombardier 01800',red17:'UTDC 01700',red16:'Pullman 01600',red15:'Pullman 01500'},
 Orange:{orange:'CRRC 1400'},Blue:{blue:'Siemens 0700'},Green:{type7:'Type 7 + 8',type8:'Type 8 + 7',type9:'Type 9 pair'},Mattapan:{pcc:'Pullman PCC'}
};
const link=(name,id='credits')=>'<button class="soft" data-do="'+id+'">'+name+icon('next',15)+'</button>';
const media=(items,kind)=>items.map(([id,title])=>'<button data-do="source" data-id="'+id+'" aria-pressed="'+(kind===id)+'">'+icon(id==='live'?'live':id==='auto'?'signal':'time',21)+'<span>'+title+'</span>'+(kind===id?icon('check',17):'')+'</button>').join('');
export function sourcePanel(traffic){
 const t=traffic,c=t.usable().length;
 const state=t.state==='checking'?'Connecting to MBTA…':t.state==='error'?'Feed unavailable · '+esc(t.detail):c?c+' recent vehicle reports':'No current vehicle reports';
 const reason=t.counts.stale?' · '+t.counts.stale+' stale reports excluded':'';
 let current=t.live?'The map shows only recently reported trains.':t.intent==='auto'&&!c?'The live feed has no usable positions right now. Showing a simulated weekday rush hour instead.':'The map is running a timetable simulation, not displaying observed positions.';
 if(t.state==='checking')current=t.live?'Waiting for current MBTA vehicle positions.':'The timetable is visible while the map checks for live vehicles.';
 if(t.intent==='auto'&&!t.live&&c)current='Live trains are available. Your timetable selection is preserved. Choose Live only to switch.';
 panel('sources','Traffic source',
 '<div class="modeSelect">'+media([
 ['auto','Automatic<small>Use live trains when available; otherwise show the timetable.</small>'],
 ['live','Live only<small>MBTA vehicle positions, refreshed every 15 seconds. No synthetic trains.</small>'],
 ['schedule','Timetable simulation<small>Play a weekday from the saved MBTA schedule, even offline.</small>']
 ],t.intent)+'</div><div class="introBand"><b>'+state+'</b><br>'+current+'<br><small>Boston now: '+localClock(Date.now()/1000)+(t.lastLiveTime?' · Checked '+localClock(t.lastLiveTime):'')+reason+'</small></div>'+
 '<h3>Set the simulation clock</h3><p>Thursday, December 10, 2026 · Boston time</p>'+
 '<div class="clockRow"><input aria-label="Simulation time" id="jumpTime" min="05:15" max="23:55" type="time" value="'+(t.live?'16:28':new Date(t.dayTime*1000).toISOString().slice(11,16))+'"><button class="solid" data-do="timeJump">Start here</button></div>'+
 '<p>Vehicles are matched to GTFS routes and smoothed between reports. Positions can lag underground; data more than two minutes old is excluded. Cab instruments, door movements and sounds are simulated. Driving starts your own simulation. No controls affect real trains.</p>'+
 linkBtn('Service notices','alerts'));
}
export function settingsPanel(settings,game){
 const s=settings,clock=s.sun==='boston'||s.sun==='auto'&&game.isLiveFollow?hourOf(Date.now()/1000):s.hour;
 const checkbox=(name,caption)=>'<label class="menuLink">'+caption+'<input type="checkbox" id="'+name+'" '+((name==='soundEnabled'?s.sound:s[name])?'checked':'')+'></label>';
 const select=(id,caption,values)=>'<label class="menuLink">'+caption+'<select id="'+id+'">'+options(values,s[id])+'</select></label>';
 panel('settings','Scene settings','<h3>Weather</h3>'+
 '<div class="weatherPick">'+Object.entries(weatherNames).map(([k,v])=>'<button data-do="weather" data-id="'+k+'" aria-pressed="'+(k===s.weather)+'">'+icon(weatherIcon(k),19)+v+'</button>').join('')+'</div>'+
 '<button id="logan" class="soft stretch" data-do="logan">'+icon('live',17)+'Use Boston weather &amp; time</button><p id="weatherStatus">'+esc(s.linkedWeather?s.lastReport:'Optional · National Weather Service at Logan Airport')+'</p>'+
 select('sun','Daylight',{auto:'Sync live rides',normal:'Real speed',cycle:'24 min per day',boston:'Boston clock'})+
 '<div class="clockRow"><input type="range" id="sunlight" min="0" max="23.9833" step="0.01666667" value="'+clock+'" aria-label="Scene time"><output id="tickerRaw">'+time4(clock)+'</output></div>'+
 '<p>Sync live rides uses Boston time on live rides, and the slider for simulations. The sun follows the season in Boston. Weather effects are simulated.</p>'+
 '<h3>Sound &amp; motion</h3>'+checkbox('soundEnabled','Train and station sound')+
 '<label class="menuLink">Volume<input type="range" id="volume" min="0" max="100" step="1" value="'+Math.round(s.volume*100)+'"></label>'+
 checkbox('captions','Show station captions')+checkbox('reduced','Reduce camera sway')+checkbox('hints','Show control hints')+
 select('quality','Graphics',{low:'Performance',medium:'Balanced',high:'High detail'})+
 '<p>High detail uses a larger render target, higher resolution shadows and more scenery. '+(game.active?'Resolution changes now; board again to reload scenery density. ':'')+'For smoother play, use hardware acceleration.</p>'+
 '<div class="row"><button class="soft" data-do="help">'+icon('info',17)+'Guide</button><button class="solid" data-do="dismiss">Done</button></div>');
}
export function helpPanel(intro=false){
 panel('help',intro?'Headway · Boston':'How to play',
 '<p>Choose a moving marker to board, or search a station and select <b>Explore on foot</b> to step off a simulated train.</p>'+
 '<div class="row">'+link('Rides & walks','explore')+link('Sources','credits')+'</div>'+
 '<h3>On foot</h3><p>In Passenger, select <b>Walk</b> or press G. Drag to look around. Walk with the thumbstick, WASD or arrow keys. Hold Shift for a brisk walk. Select Sit or press Y next to a vacant seat. Press Y again to stand. G returns to the passenger camera. The doors between cars stay locked.</p>'+
 '<p>At a stop, use <b>Step off</b> or E to walk to a door and onto the platform. You can also walk straight through an open doorway. Trains leave without you. Walk up to the next stopped train and use <b>Board</b> or E. R faces the track. Press <b>I</b> on a connecting island at Park Street, Assembly or Malden Center to cross for the return train.</p>'+
 '<p>Walk through a signed opening, or tap its sign to follow it. <b>T</b> lists other routes and compares train times. At Park Street, step out on the center side of a Red train for a direct crossing or take the stairs to Green. Use the joystick or WASD to walk yourself, E for Auto-walk and T to turn back. Check the destination before boarding. Live times are estimates. On a simulated trip, <b>Skip to approach</b> shortens a long wait.</p>'+
 '<p>Search the map for a station, select <b>Explore on foot</b> and pick a direction to start on the platform. This is a simulated visit. At a mapped station follow an exit sign. At Harvard you can turn between the two ramps in the same fare lobby. Most walks end at the fare gates or public exit. Use WASD or the thumbstick to explore, or T to turn back.</p>'+
 '<h3>City walks</h3><p>At Park Street, State and Aquarium, look for a landmark on an exit sign. At Copley the library and Old South stairs lead directly to the sidewalk; cross Boylston and re-enter to change platforms. Walk straight through the marked gate and out to the street. On guided walks, E follows a route and T leads back to the trains. No fare is charged. Trains keep running while you explore. Tap the camera or press <b>O</b> for a street photo. Pick 24–85 mm and <b>Save PNG</b>. The guide waits while you frame the shot.</p>'+
 '<p>Tap the crowd meter to see how busy a train is. Fresh readings come from the MBTA when available. We estimate other loads from ridership patterns. The people you see represent that demand, not an exact head count.</p>'+
 '<p>In Live, trains keep moving while you wait. Boarding requires a fresh stop report. The MBTA does not transmit individual door positions, so the game estimates the open window. In a simulated ride, <b>Skip to approach</b> shortens the wait.</p>'+
 '<h3>In the cab</h3><p>Select <b>Controls</b> or press Z to inspect the desk. Tap a switch, press a pedal on the Mattapan trolley, or drag the controller on other trains. Tap the display to change pages.</p>'+
 '<p>Close doors before departure. Add power one notch at a time. Start braking before the next-stop distance reaches the estimated brake distance. Stop at the platform marker and open the doors. The number beside your speed is a modeled advisory, not a real signal indication.</p>'+
 '<table class="controls"><tbody>'+[
  ['Z','Inspect desk / look up'],['W / S','Add power / brake while driving'],['X','Coast'],['Space','Emergency brake / reset when stopped'],['D','Open or close doors'],['[ / ]','Left / right doors'],['B','Horn or bell'],['N','Announce stop'],['L / K','Headlamps / cab light'],['J','Wipers: auto, on, off'],['T','Traction / neutral'],['A','Auto / drive when not walking'],['C or 1–4','Switch cameras'],['V','Switch window seats'],['G / E','Walk or ride / step off or board'],['Y','Sit nearby / stand'],['I / R','Cross an island / face the track'],['P / M','Pause / mute'],['H / F','Hide controls / fullscreen'],['O / Enter','Viewfinder / save image'],['Esc','Close a panel or return to map']
 ].map(([key,act])=>'<tr><td><kbd>'+key+'</kbd></td><td>'+act+'</td></tr>').join('')+'</tbody></table>'+
 '<h3>Looking around</h3><p>Drag to turn, pinch or scroll to zoom. Double-click to reset the camera. Choose Trackside for a passing view, or Exterior to orbit. In tunnels the camera stays close to the track.</p>'+
 '<h3>Live and simulated service</h3><p>The crosshair follows the selected train on the map. Drag to stop following. The ride camera follows a smoothed version of the latest position. Taking control, pausing or changing playback speed detaches your copy from live traffic. To rejoin, select the train again on the map.</p>'+
 '<div class="introBand">Independent simulator. Not an MBTA product, operating guide, navigation service or source of official service information. '+miniLink('Check MBTA alerts','https://www.mbta.com/alerts')+'.</div>');
}
export function creditPanel(network){
 const seen=new Set();
 const links=Object.values(foley).filter(x=>!seen.has(x.source)&&seen.add(x.source)).map(v=>{
  const licenses={'CC0-1.0':'https://creativecommons.org/publicdomain/zero/1.0/','CC-BY-2.0':'https://creativecommons.org/licenses/by/2.0/','CC-BY-SA-4.0':'https://creativecommons.org/licenses/by-sa/4.0/'};
  return '<li>'+miniLink(v.title,v.source)+' · '+esc(v.creator)+' · '+miniLink(v.license,licenses[v.license])+'</li>';
 }).join('');
 panel('credits','Data, audio & credits','<p><b>Transit data provided by MassDOT / MBTA</b><br>'+miniLink('Developer’s license',network.source.license)+' · '+miniLink('MBTA GTFS',network.source.url)+' · '+miniLink('MBTA V3','https://api-v3.mbta.com/docs/swagger/index.html')+'</p>'+
 '<p><b>'+miniLink('© OpenStreetMap contributors','https://www.openstreetmap.org/copyright')+'</b> · '+miniLink('ODbL 1.0','https://opendatacommons.org/licenses/odbl/1-0/')+'. OpenStreetMap-derived alignments, platform sides and track attributes are available with the source distribution.</p>'+
 '<p>Route geometry follows MBTA GTFS shapes at geographic scale. The schedule is the Winter 2027 archive issued December 11, 2026. Live availability, station closures and temporary service patterns can differ.</p>'+
 '<p>The city uses mapped terrain, roads, water and buildings. Vehicles, track assemblies, platform designs, tunnels, furnishings, service logic, signals and controls are modeled approximations. Some building heights are estimates. Street traffic, passengers and weather are simulated.</p>'+
 '<div class="fine"><details open><summary>Geography &amp; sky</summary><ul>'+
 attribution.gis.map(([n,url])=>'<li>'+miniLink(n,url)+'</li>').join('')+
 '<li>'+miniLink('NOAA C-CAP 2021 · Massachusetts tree cover via EOEEA','https://www.arcgis.com/home/item.html?id=3c51bc61182e41dbbce0ee0af3b27f1b')+' · offline canopy mask, not surveyed trunks</li>'+
 '<li>'+miniLink('MBTA · hourly rail ridership by stop, Fall 2025','https://www.arcgis.com/home/item.html?id=6494749a29c648018820d0e49636205c')+' · historical demand, not a live count</li><li>Rapid transit grade classification: MassGIS / CTPS</li><li>'+miniLink('National Weather Service · Logan observations','https://api.weather.gov/stations/KBOS/observations/latest')+' · '+miniLink('NOAA solar position equations','https://www.gml.noaa.gov/grad/solcalc/solareqns.PDF')+'</li><li>'+miniLink('Cloud Layers','https://polyhaven.com/a/cloud_layers')+' · Greg Zaal · CC0, Poly Haven</li><li>'+miniLink('Asphalt 04','https://polyhaven.com/a/asphalt_04')+' · Jenelle van Heerden, Sergej Majboroda</li><li>'+miniLink('Concrete Wall 008','https://polyhaven.com/a/concrete_wall_008')+' · Dario Barresi, Charlotte Baglioni</li><li>'+miniLink('Gravel Floor 03','https://polyhaven.com/a/gravel_floor_03')+' · Charlotte Baglioni. All three material scans: '+miniLink('CC0, Poly Haven','https://polyhaven.com/license')+'.</li></ul></details>'+
 visualCredits()+voiceCredits()+
 '<details open><summary>Sound recordings</summary><p>Field recordings were trimmed, filtered, faded, layered and looped. Adaptations of every recording marked CC BY-SA 4.0 retain that license. All other recordings retain the licenses shown. PA voices are generated offline, not official recordings. Traction, braking and some door sounds are synthesized.</p><ul>'+links+'</ul></details>'+
 Object.entries(attribution.licenses).map(([key,text])=>'<details><summary>'+esc(key)+'</summary><pre>'+esc(text)+'</pre></details>').join('')+'</div>');
}
export function alertPanel(traffic){
 const data=traffic.alerts||[];
 const state=traffic.alertState==='offline'?'No connection to the MBTA alert feed.':traffic.alertState==='checking'?'Checking MBTA alerts…':data.length?'Updated '+localClock(traffic.alertTime)+' Boston time.':'No matching service alerts reported.';
 const row=a=>'<div class="padded"><div class="row"><div class="badges">'+a.routes.map(k=>badge(k,'tiny')).join('')+'</div><span class="label">'+esc(a.phase)+'</span></div><p>'+esc(a.headline)+'</p></div>';
 panel('alerts','MBTA service notices','<p>'+state+' Notices refer to real service, not the weekday simulation. '+miniLink('All official alerts','https://www.mbta.com/alerts')+'.</p><div class="introBand">Free runs keep the full network available, including stops with temporary service changes.</div>'+data.map(row).join(''));
}
export const cityWalkAt=name=>tours.find(t=>t.places&&t.at===name);
export function cityCard(tour){
 const ix=tours.indexOf(tour),line=lineOf(tour.id.split('-')[0]);
 return '<button class="cityCard" data-do="tour" data-id="'+ix+'"><img alt="" src="'+(previews[tour.poster]||previews[line])+'">'+
  '<span class="cityCardInk"><span class="cityStation">'+icon('walk',15)+esc(tour.at)+'</span><b>'+esc(tour.name)+'</b></span></button>';
}
export function explorePanel(paths){
 panel('explore','Scenic rides & walks','<h3>City walks</h3><p>Step off a simulated train and follow the signs into August sunlight. Move to take over. Choose <b>To trains</b> to walk back.</p>'+
  '<div class="cityCards">'+tours.filter(t=>t.places).map(cityCard).join('')+'</div>'+
  '<h3>Scenic rides</h3><p>These rides and walks use simulated service. Each sets its own time, weather and camera.</p>'+tours.map((tour,i)=>{
  if(tour.places)return '';
  const p=paths.get(tour.id),line=lineOf(p.route);
  return '<button class="listRow demoRow" data-do="tour" data-id="'+i+'"><img alt="" src="'+(previews[tour.poster]||previews[line])+'"><span><b>'+esc(tour.name)+'</b><small class="listMinor">'+esc(tour.desc)+'</small></span>'+icon('next',15)+'</button>';
 }).join(''));
}
export function stopPanel(p,next,active=false){
 const a=p.stops;
 panel('stops',routeName(p.route),'<p>'+esc(a[0].name)+' → '+esc(a.at(-1).name)+' · '+formatDistance(p.length)+'</p><p>'+(active?'Start a separate simulation at any stop.':'Choose a station to start a free run.')+'</p><div class="timeline">'+a.map((s,i)=>'<button class="tlPoint '+(i===next?'active':i<next?'dim':'')+'" data-do="atStop" data-path="'+esc(p.id)+'" data-index="'+i+'">'+esc(s.name)+'<small>'+(i===next?'Selected':formatDistance(Math.max(0,s.d-a[0].d)))+'</small></button>').join('')+'</div>');
 if(next>6)requestAnimationFrame(()=>document.querySelector('#dialogBody .tlPoint.active')?.scrollIntoView({block:'center'}));
}
