// Solar declination and equation of time follow NOAA's General Solar Position
// Calculations. Scene axes: +X east, +Y up, +Z south. Boston: 42.36 N / 71.06 W.
const rad=Math.PI/180,lat=42.36*rad,lon=-71.06;
const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',hourCycle:'h23',hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',year:'numeric'});
let lastMinute=-1,lastParams;
export function calendarAt(seconds){
 const k=Math.floor(seconds/60);if(k===lastMinute)return lastParams;
 const parts=Object.fromEntries(fmt.formatToParts(new Date(1000*seconds)).map(p=>[p.type,+p.value]));
 const {year:y,month:m,day:d,hour:h,minute:min}=parts;
 const ordinal=Math.round((Date.UTC(y,m-1,d)-Date.UTC(y,0,1))/86400000)+1;
 const offset=Math.round((Date.UTC(y,m-1,d,h,min)-seconds*1000)/3600000);
 lastMinute=k;
 return lastParams={ordinal,offset,yearDays:(Date.UTC(y+1,0,1)-Date.UTC(y,0,1))/86400000,hour:h+min/60};
}
export const DECEMBER={ordinal:344,offset:-5,yearDays:365};
export function sunDirection(hour,calendar=DECEMBER){
 const {ordinal,offset,yearDays}=calendar;
 const g=Math.PI*2/yearDays*(ordinal-1+(hour-12)/24);
 const c=Math.cos,s=Math.sin;
 const correction=229.18*(.000075+.001868*c(g)-.032077*s(g)-.014615*c(2*g)-.040849*s(2*g));
 const dec=.006918-.399912*c(g)+.070257*s(g)-.006758*c(2*g)+.000907*s(2*g)-.002697*c(3*g)+.00148*s(3*g);
 const H=rad*((hour*60+correction+4*lon-60*offset)*.25-180);
 const x=-c(dec)*s(H),y=s(lat)*s(dec)+c(lat)*c(dec)*c(H),z=s(lat)*c(dec)*c(H)-c(lat)*s(dec);
 const f=Math.max(0,Math.min(1,(y+.125)/.22)),night=1-f*f*(3-2*f);
 return {x,y,z,night};
}
// Keep the scenic ride at the last light of the day even as the date
// changes. The evening side of the solar curve is monotone in this range
// around Boston through the year; no local-time or DST constants required.
export function eveningHour(calendar=DECEMBER,elevation=-.6365){
 let lo=13,hi=23;
 const y=Math.sin(elevation*rad);
 for(let i=0;i<19;i++){
  const hour=(lo+hi)*.5;
  if(sunDirection(hour,calendar).y>y)lo=hour;else hi=hour;
 }
 return (lo+hi)*.5;
}
export const LOGAN='https://api.weather.gov/stations/KBOS/observations/latest';
export function decodeObservation(data,now=Date.now()){
 const p=data?.properties,description=String(p?.textDescription||'').trim(),updated=Date.parse(p?.timestamp);
 if(!p||!description||!Number.isFinite(updated)||now-updated>2.5*3600000||updated-now>60000)throw Error('No recent weather observation from Logan.');
 const weather=/snow|flurr|ice pellet|blizzard/i.test(description)?'snow':
  /rain|shower|drizzle|thunder|sleet/i.test(description)?'rain':
  /fog|haze|smoke|mist/i.test(description)?'mist':
  /cloud|overcast|broken/i.test(description)?'clouds':'clear';
 const temp=p.temperature?.value;
 return {updated,weather,description:description.slice(0,80),fahrenheit:Number.isFinite(temp)&&p.temperature?.unitCode==='wmoUnit:degC'?Math.round(temp*1.8+32):null};
}
export async function weatherFromLogan(){
 const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),36000);
 try{
  const r=await fetch(LOGAN,{signal:abort.signal,mode:'cors',credentials:'omit'});
  if(!r.ok)throw Error('NWS is unavailable (HTTP '+r.status+').');
  return decodeObservation(await r.json());
 }finally{clearTimeout(timeout)}
}
