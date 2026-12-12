#!/usr/bin/env node
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {distanceMeters} from '../../src/transit.js';

const root=fileURLToPath(new URL('../../',import.meta.url));
const read=n=>JSON.parse(readFileSync(resolve(root,'data',n+'.json'),'utf8'));
const net=read('network'),base=read('city-map'),major=net.paths.filter(p=>p.primary&&p.direction===0);
const palette={Red:'#fa4c53',Orange:'#ff9c35',Blue:'#43abf5',Green:'#34c48d',Mattapan:'#ff95af'};
const ink='#101b26',paper='#f4f4ed',rule='#a8b9b7';
const map={x:48,y:217,w:1044,h:864,lon:-71.129,lat:42.3235,k:.0318,dark:false};
const core={x:1130,y:261,w:501,h:356,lon:-71.069,lat:42.3572,k:.0903,dark:true};
const r=v=>Math.round(v*10)/10;
const esc=value=>String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const project=(a,[lon,lat])=>[a.x+a.w/2+(lon-a.lon)*82200*a.k,a.y+a.h/2+(a.lat-lat)*111100*a.k];
const visible=([u,v],a,pad=0)=>u>=a.x-pad&&u<=a.x+a.w+pad&&v>=a.y-pad&&v<=a.y+a.h+pad;
const line=s=>s.split('-')[0];
const draw=(pts,close=false)=>pts.length?'M'+pts.map(p=>p.map(r).join(' ')).join('L')+(close?'Z':''):'';
const pathTag=(d,attr='')=>'<path d="'+d+'" '+attr+'/>';
const text=(s,x,y,a='')=>'<text x="'+r(x)+'" y="'+r(y)+'" '+a+'>'+esc(s)+'</text>';
const rect=(x,y,w,h,f,a='')=>'<rect x="'+r(x)+'" y="'+r(y)+'" width="'+r(w)+'" height="'+r(h)+'" fill="'+f+'" '+a+'/>';
const circle=([x,y],r0,a='')=>'<circle cx="'+r(x)+'" cy="'+r(y)+'" r="'+r0+'" '+a+'/>';
const stroke=(a,b,c,w=1,extra='')=>pathTag(draw([a,b]),'fill="none" stroke="'+c+'" stroke-width="'+w+'" '+extra);
const frame=a=>rect(a.x,a.y,a.w,a.h,'none','stroke="#8aa09e" stroke-width="1.1"');

function fromChainage(points){
  const c=[0];
  for(let i=1;i<points.length;i++)c[i]=c[i-1]+distanceMeters(points[i-1],points[i]);
  return d=>{
    let j=1;
    while(j<c.length-1&&c[j]<d)j++;
    const i=j-1,t=Math.max(0,Math.min(1,(d-c[i])/Math.max(1e-8,c[j]-c[i])));
    return points[i].map((x,k)=>x+(points[j][k]-x)*t);
  };
}
const stations=new Map();
for(const p of major){
  const at=fromChainage(p.points);
  p.stops.forEach((stop,i)=>{
    const id=stop.parentId;
    if(!stations.has(id))stations.set(id,{id,name:stop.name,coords:[],lines:new Set(),terminal:false});
    const s=stations.get(id);
    s.terminal||=i===0||i===p.stops.length-1;
    s.coords.push(at(stop.d));s.lines.add(line(p.route));
  });
}
for(const s of stations.values()){
  s.geo=[0,1].map(k=>s.coords.reduce((n,q)=>n+q[k],0)/s.coords.length);
  s.interchange=s.lines.size>1;
}
if(stations.size!==124||major.length!==9)throw new Error('Expected nine principal itineraries and 124 GTFS parent stations.');

function simplify(pts,t){
  if(pts.length<3)return pts;
  const a=pts[0],b=pts.at(-1),dx=b[0]-a[0],dy=b[1]-a[1],sq=dx*dx+dy*dy;
  let error=0,k=0;
  for(let i=1;i<pts.length-1;i++){
    const x=pts[i][0]-a[0],y=pts[i][1]-a[1],u=sq?Math.max(0,Math.min(1,(x*dx+y*dy)/sq)):0;
    const d=(x-u*dx)**2+(y-u*dy)**2;
    if(d>error){error=d;k=i;}
  }
  return error<t*t?[a,b]:[...simplify(pts.slice(0,k+1),t).slice(0,-1),...simplify(pts.slice(k),t)];
}
function fromFlat(a,f){
  const out=[];
  for(let i=0;i<f.length-1;i+=2)out.push(project(a,[f[i],f[i+1]]));
  return out;
}
function within(pts,a){
  let x=Infinity,y=Infinity,X=-Infinity,Y=-Infinity;
  for(const [u,v]of pts){x=Math.min(x,u);y=Math.min(y,v);X=Math.max(X,u);Y=Math.max(Y,v)}
  return X>=a.x-3&&x<=a.x+a.w+3&&Y>=a.y-3&&y<=a.y+a.h+3;
}
const areaOf=pts=>Math.abs(pts.reduce((z,p,i)=>{const q=pts[(i+1)%pts.length];return z+p[0]*q[1]-p[1]*q[0]},0))/2;
function geography(a){
  const t=a.dark?{land:'#172631',park:'#223d36',water:'#2a4655',road:'#28404a',grid:'#263d47'}:
    {land:'#e9ece6',park:'#cddfce',water:'#bcd7df',road:'#ccd7d3',grid:'#dce3df'};
  const rings=(shapes,min)=>shapes.flatMap(item=>{
    const pp=item.map(f=>fromFlat(a,f));
    return pp[0]?.length&&within(pp[0],a)&&areaOf(pp[0])>min?pp.map(p=>draw(simplify(p,.54),true)):[];
  }).join('');
  const g=a.k*(a.dark?1000:2500),grid=[];
  for(let x=a.x+(a.w/2)%g;x<a.x+a.w;x+=g)grid.push(stroke([x,a.y],[x,a.y+a.h],t.grid,.72));
  for(let y=a.y+(a.h/2)%g;y<a.y+a.h;y+=g)grid.push(stroke([a.x,y],[a.x+a.w,y],t.grid,.72));
  const roads=base.roads.filter(([k])=>k<=(a.dark?1:0)).map(([,flat])=>fromFlat(a,flat)).filter(p=>within(p,a)).map(p=>draw(simplify(p,.75))).join('');
  return rect(a.x,a.y,a.w,a.h,t.land)+grid.join('')+
    pathTag(rings(base.parks,a.dark?6:11),'fill="'+t.park+'" fill-rule="evenodd"')+
    pathTag(rings(base.water,a.dark?3:7.5),'fill="'+t.water+'" fill-rule="evenodd"')+
    pathTag(roads,'fill="none" stroke="'+t.road+'" stroke-width="'+(a.dark?.62:.88)+'" stroke-linecap="round"');
}
function rail(a){
  const groups={};
  for(const p of major){
    const k=line(p.route),q=p.points.map(t=>project(a,t));
    if(within(q,a))groups[k]=(groups[k]??'')+draw(simplify(q,.39));
  }
  return [false,true].flatMap(top=>Object.entries(groups).map(([k,p])=>{
    const c=top?palette[k]:a.dark?ink:'#32474d',width=top?(a.dark?4.2:4.5):6.35;
    return pathTag(p,'fill="none" stroke="'+c+'" stroke-width="'+width+'" stroke-linecap="round" stroke-linejoin="round"');
  })).join('');
}
function marker(s,p,dark=false){
  const content=s.interchange
    ?circle(p,dark?6:5.7,'fill="'+paper+'" stroke="'+ink+'" stroke-width="1.5"')+circle(p,1.45,'fill="'+ink+'"')
    :s.terminal
      ?circle(p,dark?5.4:6,'fill="'+palette[[...s.lines][0]]+'" stroke="'+ink+'" stroke-width="1.6"')+circle(p,2.02,'fill="'+(dark?ink:paper)+'"')
      :circle(p,dark?2.95:2.25,'fill="'+paper+'" stroke="'+ink+'" stroke-width="'+(dark?1.1:.8)+'"');
  return '<g'+(s.id?' data-station="'+s.id+'"':'')+'><title>'+esc(s.name)+'</title>'+content+'</g>';
}
const mapStations=a=>[...stations.values()].map(s=>[s,project(a,s.geo)]).filter(([,p])=>visible(p,a,-2));

function labels(a,items){
  const selected=[], real=mapStations(a);
  const defaults=[[13,5],[13,-10],[-13,5],[-13,-10],[13,21],[-13,21],[27,-23],[-27,-23],[29,23],[-29,23],[44,5],[-44,5],[6,-24],[-6,-24],[45,-28],[-45,-28],[-18,41],[-42,49],[45,42],[86,-8],[-89,-33],[12,-60],[-8,66],[-30,69],[10,84],[80,40],[-87,40]];
  const collision=(b,q)=>b.x<q.X+5&&b.X>q.x-5&&b.y<q.Y+3&&b.Y>q.y-3;
  const width=(s,size)=>[...s].reduce((n,x)=>n+(x===' '?.30:/[ilI1.’'|]/.test(x)?.36:/[MmwW]/.test(x)?.83:/[A-Z]/.test(x)?.65:.55),0)*size+3;
  for (const [id,n,dx,dy] of items){
    const s=stations.get(id);
    if(!s)throw new Error('Unknown '+id);
    const p=project(a,s.geo);
    if(!visible(p,a,0))throw new Error(id+' not in viewport: '+p);
    const label=n??s.name,size=a.dark?14:s.terminal?17.5:16.4,ww=width(label,size);
    let pick=null;
    for(const [u,v]of [[dx,dy],...defaults]){
      const side=u<0?'end':'start',x=p[0]+u,y=p[1]+v,b={x:side==='end'?x-ww:x,X:side==='end'?x:x+ww,y:y-size*.84,Y:y+size*.22};
      if(!visible([b.x,b.y],a,-9)||!visible([b.X,b.Y],a,-9))continue;
      if(selected.some(v=>collision(v.b,b)))continue;
      if(real.some(([s0,[X,Y]])=>s0!==s&&X>b.x-2&&X<b.X+2&&Y>b.y-1&&Y<b.Y+1))continue;
      pick={s,p,x,y,side,b,label,size,lead:Math.abs(u)>18||Math.abs(v)>16};
      break;
    }
    if(!pick)throw new Error('Label placement: '+id);
    selected.push(pick);
  }
  return selected.map(o=>{
    const p=o.side==='start'?[o.x-3,o.y-o.size*.27]:[o.x+3,o.y-o.size*.27];
    const lead=o.lead?stroke(o.p,p,a.dark?'#a3bfc1':'#506e72',.8):'';
    const attrs='class="station'+(a.dark?' on-dark':'')+'" font-size="'+o.size+'" font-weight="'+(o.s.terminal&&!a.dark?730:630)+'" text-anchor="'+o.side+'" data-label="'+o.s.id+'"';
    return lead+text(o.label,o.x,o.y,attrs);
  }).join('');
}
const allLabels=[
 ['place-ogmnl',null,14,0],['place-wondl',null,14,0],['place-brntn',null,14,5],
 ['place-alfcl',null,-14,-1],['place-mdftf',null,14,-7],['place-unsqu',null,-20,-16],
 ['place-river',null,-16,5],['place-lake',null,-15,-13],['place-clmnl',null,-18,17],
 ['place-hsmnl',null,-20,16],['place-asmnl',null,14,-3],['place-matt',null,-14,5],
 ['place-forhl',null,-15,5],['place-bomnl',null,14,-15],['place-harsq','Harvard',-16,-2],
 ['place-aport','Airport',16,5],['place-jfk','JFK / UMass',14,4],['place-qnctr','Quincy Center',15,5],
 ['place-sstat','South Station',17,8],['place-kencl','Kenmore',-18,7],['place-north','North Station',18,-4],
 ['place-chmnl','Charles / MGH',-17,4],['place-welln','Wellington',14,4],['place-sull','Sullivan Square',-15,4],
 ['place-longw','Longwood',-16,6],
];
const coreLabels=[
 ['place-north','North Station',15,-1],['place-gover','Government Ctr',15,-6],['place-state','State',15,10],
 ['place-pktrm','Park St',-15,4],['place-dwnxg','Downtown Crossing',18,17],['place-sstat','South Station',15,5],
 ['place-haecl','Haymarket',16,-9],['place-bomnl','Bowdoin',-14,-9],['place-chmnl','Charles / MGH',-15,18],
 ['place-boyls','Boylston',-14,5],['place-coecl','Copley',-14,24],['place-armnl','Arlington',10,-10],
 ['place-chncl','Chinatown',17,5],['place-bbsta','Back Bay',13,22],['place-spmnl','Science Park',-14,-8],
];
const places=[
 ['NEWTON',-71.225,42.379],['BROOKLINE',-71.147,42.315],['CAMBRIDGE',-71.17,42.385],
 ['SOMERVILLE',-71.133,42.418],['MEDFORD',-71.158,42.437],['MALDEN',-71.006,42.434],
 ['REVERE',-71.016,42.423],['BOSTON',-71.026,42.334],['DORCHESTER',-71.077,42.298],
 ['MILTON',-71.124,42.234],['QUINCY',-71.037,42.252],
 ['BOSTON HARBOR',-71.014,42.359],['CHARLES RIVER',-71.199,42.366],
].map(([s,x,y])=>text(s,...project(map,[x,y]),'class="mono geo" text-anchor="middle"')).join('');
function crop(a,id,details){
  const markers=mapStations(a).sort(([b],[c])=>Number(b.interchange||b.terminal)-Number(c.interchange||c.terminal));
  if(!a.dark&&markers.length!==124)throw new Error('Main viewport lost station marks: '+markers.length);
  return '<g id="'+id+'" clip-path="url(#clip-'+id+')">'+geography(a)+details+
    rail(a)+labels(a,a.dark?coreLabels:allLabels)+markers.map(([s,p])=>marker(s,p,a.dark)).join('')+'</g>'+frame(a);
}
const title=Object.values(palette).map((c,i)=>rect(48+29*i,43,25,6,c,'rx="2"')).join('')+
 text('FIELD ATLAS / 01',203,50,'class="mono" font-size="12" letter-spacing="2.1"')+
 text('HEADWAY',44,148,'font-size="117" font-weight="845" letter-spacing="-4.65"')+
 text('Boston’s rapid transit network',52,187,'font-size="24" font-weight="550" letter-spacing="-.48"')+
 text('BOSTON, MASSACHUSETTS',1131,58,'class="mono" font-size="13.4" letter-spacing="2.13"')+
 text('124',1126,140,'font-size="80" font-weight="810" letter-spacing="-4.7"')+
 text('STATIONS',1130,165,'class="mono" font-size="12" letter-spacing="1.6"')+
 stroke([1366,80],[1366,169],rule,1)+
 text('09',1430,140,'font-size="80" font-weight="810" letter-spacing="-4.7"')+
 text('PRINCIPAL ROUTES',1433,165,'class="mono" font-size="12" letter-spacing="1.6"')+
 stroke([48,201],[1631,201],ink,1.2);

const [zX,zY]=project(map,[core.lon,core.lat]),rw=core.w*map.k/core.k,rh=core.h*map.k/core.k;
const insetBox=rect(zX-rw/2,zY-rh/2,rw,rh,'none','stroke="#496761" stroke-width="1.3" stroke-dasharray="4 4"')+
 rect(zX+rw/2-18,zY-rh/2-16,18,14,ink)+text('02',zX+rw/2-9,zY-rh/2-5,'class="mono reverse" font-size="9" text-anchor="middle"');
const mapPlate=rect(68,241,255,83,paper,'stroke="#a5bcba" stroke-width="1.2"')+
 text('01 / SERVICE NETWORK',84,263,'class="mono meta"')+
 text('Greater Boston',84,301,'font-size="26" font-weight="700"')+
 stroke([302,279],[302,307],ink,1.5)+pathTag('M297 285L302 277L307 285','fill="'+ink+'"')+
 text('N',302,271,'class="mono meta" text-anchor="middle"');
const scaleX=map.x+34, scaleY=map.y+map.h-32,d=map.k*1000;
const scale=rect(scaleX-13,scaleY-26,158,38,paper,'opacity=".83"')+
 stroke([scaleX,scaleY],[scaleX+4*d,scaleY],ink,1.3)+[0,1,2,3,4].map(i=>stroke([scaleX+i*d,scaleY-4],[scaleX+i*d,scaleY+4],ink,1)).join('')+
 [0,2,4].map(i=>text(i===4?'4 km':i,scaleX+i*d,scaleY-9,'class="mono meta" text-anchor="middle"')).join('');
const system=crop(map,'system',places+insetBox)+mapPlate+scale;

const insetHead=text('02 / DOWNTOWN DETAIL',1130,226,'class="mono caps"')+
 text('The central stations',1130,250,'font-size="24" font-weight="720" letter-spacing="-.48"');
const insetPanel=insetHead+crop(core,'downtown','')+text('The Red, Orange, Blue and Green lines converge here.',1130,642,'font-size="14" class="sub"');
const routeData=[
 ['Red','R','Red Line',['Alewife → Ashmont','Alewife → Braintree']],
 ['Orange','O','Orange Line',['Oak Grove → Forest Hills']],
 ['Blue','B','Blue Line',['Bowdoin → Wonderland']],
 ['Green','G','Green Line',['B  Government Center → Boston College','C  Government Center → Cleveland Circle','D  Union Square → Riverside','E  Medford/Tufts → Heath Street']],
 ['Mattapan','M','Mattapan Trolley',['Ashmont → Mattapan']],
];
let cursor=704;
let routeTable='';
for(const [route,code,name,pairs]of routeData){
  const top=cursor,n=22,rowH=38+(pairs.length-1)*n;
  routeTable+=stroke([1130,top-12],[1631,top-12],rule,.96)+rect(1130,top,30,29,palette[route],'rx="4"')+
   text(code,1145,top+20,'class="mono" text-anchor="middle" font-size="17"')+
   text(name,1174,top+20,'font-size="18" font-weight="700"')+
   pairs.map((s,i)=>text(s,1346,top+19+i*n,'class="sub" font-size="13.8" font-weight="535"')).join('');
  cursor+=rowH+3;
}
const markerLegend=[
 ['Station','Red',1140],['Interchange','Red',1290],['Terminus','Orange',1463],
].map(([name,route,x])=>marker({name,lines:new Set([route]),interchange:name==='Interchange',terminal:name==='Terminus'},[x,1018])+text(name,x+15,1023,'font-size="14" font-weight="620"')).join('');
const sidebar=insetPanel+text('03 / LINE INDEX',1130,676,'class="mono caps"')+routeTable+
 stroke([1130,994],[1631,994],rule,.96)+markerLegend+
 text('All 124 canonical stations are shown as dots.',1130,1054,'class="sub" font-size="13.1"')+
 text('Lines follow published service alignments.',1130,1075,'class="sub" font-size="13.1"');
const footer=stroke([48,1105],[1631,1105],ink,1.18)+
 text('WINTER 2027  /  GTFS SNAPSHOT · 11 DEC 2026',48,1131,'class="mono caps"')+
 text('Transit data provided by MassDOT / MBTA. Base map: MassGIS, MassDEP, and USGS.',48,1153,'font-size="13.1" class="sub"')+
 text('SIMULATION MAP · NOT FOR TRAVEL',1631,1131,'class="mono caps" text-anchor="end"')+
 text('Unofficial and not affiliated with the MBTA.',1631,1153,'font-size="13.1" class="sub" text-anchor="end"');
const inter=readFileSync(resolve(root,'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')).toString('base64');
const plex=readFileSync(resolve(root,'node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2')).toString('base64');
const styles='<style>'+[
 '@font-face{font-family:Inter;src:url(data:font/woff2;base64,'+inter+') format("woff2");font-weight:100 900}',
 '@font-face{font-family:"IBM Plex Mono";src:url(data:font/woff2;base64,'+plex+') format("woff2");font-weight:400 700}',
 'text{font-family:Inter,"Helvetica Neue",Arial,sans-serif;fill:'+ink+'}',
 '.mono{font-family:"IBM Plex Mono",monospace}',
 '.station{stroke:#e9ece6;stroke-width:4;stroke-linejoin:round;paint-order:stroke}',
 '.station.on-dark{stroke:#182631;stroke-width:3.5;fill:'+paper+'}',
 '.reverse{fill:'+paper+'}',
 '.geo{font-size:10.5px;letter-spacing:1.35px;fill:#4d696e;paint-order:stroke;stroke:#e9ece6;stroke-width:2.8px}',
 '.meta{font-size:10px;letter-spacing:1px;fill:#43616a}',
 '.caps{font-size:11px;letter-spacing:1.17px}',
 '.sub{fill:#39535b}',
].join('')+'</style>';
const svg='<?xml version="1.0" encoding="utf-8"?>\n'+
 '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1680 1188" width="594mm" height="420mm" role="img" aria-labelledby="title description">'+
 '<title id="title">Headway: Boston rapid transit atlas</title>'+
 '<desc id="description">Printable A2 map showing the Red, Orange, Blue and Green Lines and Mattapan Trolley. Includes all 124 canonical stations, key stops and a downtown inset. Unofficial simulation map, not for travel.</desc>'+
 styles+'<defs>'+[[map,'system'],[core,'downtown']].map(([a,id])=>'<clipPath id="clip-'+id+'">'+rect(a.x,a.y,a.w,a.h,'black')+'</clipPath>').join('')+'</defs>'+
 rect(0,0,1680,1188,paper)+title+system+sidebar+footer+'</svg>\n';
writeFileSync(resolve(root,'media/atlas.svg'),svg);
console.log('Saved media/atlas.svg ('+svg.length.toLocaleString()+' characters; '+stations.size+' canonical station IDs)');

// Optional print edition. Chromium embeds the poster's OFL fonts and retains
// the SVG geometry as vectors. The standalone SVG needs no browser runtime.
if(process.argv.includes('--pdf')){
  const {chromium}=await import('playwright');
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
  try{
    const page=await browser.newPage({viewport:{width:1680,height:1188}});
    const css='@page{size:594mm 420mm;margin:0}html,body{margin:0;width:594mm;height:420mm;overflow:hidden}svg{display:block;position:absolute;left:0;top:0;width:594mm;height:420mm}';
    await page.setContent('<!doctype html><meta charset="utf-8"><title>Headway: Boston rapid transit atlas</title><style>'+css+'</style>'+svg.replace(/^<\?xml [^>]+>/,''));
    await page.evaluate(()=>document.fonts.ready);
    const out=resolve(root,'media/atlas.pdf');
    await page.pdf({path:out,preferCSSPageSize:true,printBackground:true});
    console.log('Saved media/atlas.pdf (A2 landscape).');
  }finally{await browser.close()}
}
