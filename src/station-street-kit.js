import {campusRoof,campusRailing} from './station-campus.js';
import {DoubleSide} from 'three';
import {glow,surface,textureSign} from './station-materials.js';

const ds={side:DoubleSide};
const kit=(form,frame,cover,warm=false,sweep=0)=>({form,frame,cover,warm,sweep});
const looks={
  'Green-B/bostonCollege':kit('yardCanopy','#456753','#869484'),
  'Green-C/clevelandCircle':kit('circlePavilion','#4d6857','#adb2a0'),
  'Green-E/heathStreet':kit('loopCanopy','#586d5f','#a3ab9e'),
  'Green-E/backOfTheHill':kit('curbPole','#667063','#8c8c7d'),
  'Green-B/blandfordStreet':kit('verge','#6d776d','#a8ada1'),
  'Green-B/packardsCorner':kit('arched','#797f74','#aeb3a5'),
  'Green-B/amoryStreet':kit('campusBlade','#b8c4bc','#d9ded1',false,.64),
  'Green-B/babcockStreet':kit('campusBlade','#adbab7','#c5d0c8',false,.60),
  'Green-B/bostonUniversityEast':kit('redBay','#894d48','#a26058',true),
  'Green-B/bostonUniversityCentral':kit('longBay','#733632','#a59c9c'),
  'Green-B/harvardAvenue':kit('leanTo','#7c8273','#b1b3a5'),
  'Green-B/griggsStreet':kit('domes','#888c83','#cbc7b9'),
  'Green-B/allstonStreet':kit('arched','#7c837b','#bcb8aa'),
  'Green-B/washingtonStreet':kit('redBay','#943e3d','#a25c53',true),
  'Green-B/chiswickRoad':kit('asphaltHalt','#767870','#a49b89'),
  'Green-B/chestnutHillAvenue':kit('curvingApron','#72776d','#b6afa0'),
  'Green-B/southStreet':kit('vergeHalt','#747971','#a7a18e'),
  'Green-B/warrenStreet':kit('domes','#716f66','#aca797',true),
  'Green-B/sutherlandRoad':kit('verge','#6c826e','#a1aa9b'),
  'Green-C/saintMarysStreet':kit('leanTo','#425e51','#acb8a9'),
  'Green-C/hawesStreet':kit('crossing','#768076','#aab0a0'),
  'Green-C/saintPaulStreet':kit('leanTo','#677b6f','#aeb4a6'),
  'Green-C/summitAvenue':kit('verge','#687961','#a1aa97'),
  'Green-C/kentStreet':kit('legacyStrip','#67766a','#adafaa'),
  'Green-C/brandonHall':kit('beaconGlass','#3b4942','#666e62'),
  'Green-C/tappanStreet':kit('beaconGlass','#3b4942','#666e62'),
  'Green-C/deanRoad':kit('beaconGlass','#3b4942','#666e62'),
  'Green-C/englewoodAvenue':kit('beaconGlass','#3b4942','#666e62'),
  'Green-C/coolidgeCorner':kit('timber','#396751','#776353',true),
  'Green-C/washingtonSquare':kit('leanTo','#637861','#819789',true),
  'Green-E/northeasternUniversity':kit('redBay','#8a4f49','#a96159',true),
  'Green-E/museumofFineArts':kit('museum','#6a7a6c','#a9ada1'),
  'Green-E/longwoodMedicalArea':kit('verge','#797e77','#abb5a6'),
  'Green-E/brighamCircle':kit('leanTo','#7a8479','#b1baad'),
  'Green-E/missionPark':kit('gardenGlass','#55755f','#9dad9d'),
};
const key=s=>s.toLowerCase().replace(/[^a-z]/g,'');
const byStop=new Map(Object.entries(looks).map(([id,v])=>{
  const i=id.indexOf('/');
  return [id.slice(0,i+1)+key(id.slice(i+1)),v];
}));
export const streetStationKit=(route,stop)=>byStop.get(route+'/'+key(stop.name))??null;

export function fitStreetShelter(b,k,x,y,d,w,l,h,side=1){
  if(k.form==='longBay')return campusRoof(b,x,y,d,w,l,h,side);
  const roof=surface(k.form==='timber'?'brick':'steel',k.form==='timber'?'#9a6754':k.cover,.047,ds);
  const frame=surface(k.form==='timber'?'timber':'steel',k.frame,.035,ds);
  const trim=surface('steel',k.warm?'#c5aa83':'#b4bbb1',.043);
  const shell=l+.18,feet=w*.50+.075;
  let mid=h+.139, edge=h+.139, opposite=h+.139;
  if(k.form==='timber'||k.form==='redBay'||k.form==='domes')mid+=k.form==='timber'?.42:.27;
  else if(['leanTo','museum','verge','beaconGlass'].includes(k.form)){mid+=.17;opposite+=.28}
  else if(k.form==='yardCanopy'){mid+=.08;edge+=.08;opposite-=.027}
  else if(k.form==='circlePavilion'){mid+=.25;edge-=.028;opposite-=.028}
  else if(k.form==='loopCanopy'){mid+=.11;opposite+=.16}
  else mid+=.09;
  const section=k.form==='arched'?Array.from({length:9},(_,i)=>{
    const r=i/8;
    return [x-feet+2*feet*r,y+edge+.264*Math.sin(Math.PI*r)];
  }):[[x-feet,y+edge],[x,y+mid],[x+feet,y+opposite]];
  b.strip(d-shell*.5,d+shell*.5,section,roof,{tileU:1.45,tileD:3.7});
  const soffit=y+h+.090,closed=surface('steel',k.frame,.041,ds);
  for(const v of [-1,1]){
    const z=d+v*shell*.5;
    for(let i=0;i<section.length-1;i++){
      const [ax,ay]=section[i],[bx,by]=section[i+1];
      b.rod(frame,[ax,ay,z],[bx,by,z],k.form==='timber'?.093:.050);
      if(k.form!=='timber')b.plate(z,[[ax,soffit],[bx,soffit],[bx,by],[ax,ay]],null,closed);
    }
  }
  for(const q of [-1,1]){
    const hq=y+(q===1?opposite:edge),xx=x+q*feet;
    b.box(frame,xx,hq-.013,d,.052,.074,shell+.04);
    if(k.form!=='timber')b.strip(d-shell*.5,d+shell*.5,[[xx,soffit],[xx,hq-.04]],closed,{tileU:.13,tileD:2.64});
  }
  if(k.form==='timber')for(let j=d-shell*.4;j<d+shell*.48;j+=.61){
    b.rod(frame,[x-feet*.83,y+h+.023,j],[x-feet*.32,y+h+.295,j],.074);
    b.rod(frame,[x+feet*.83,y+h+.023,j],[x+feet*.32,y+h+.295,j],.074);
  }else if(k.form==='domes')for(const j of [-.31,0,.31])b.orb(trim,x,y+h+.164,d+j*shell,w*.84,.275,shell*.24);
  else if(k.form==='redBay')b.box(glow('#e8d7b4',.82),x,y+h+.076,d,w*.19,.017,shell*.63);
  if(['yardCanopy','circlePavilion','loopCanopy'].includes(k.form)){
    const details=surface('steel',k.frame,.045),lens=glow('#ece6d1',.72);
    b.box(details,x,y+edge-.072,d-shell*.5-.017,w+.24,.152,.049);
    b.box(details,x,y+opposite-.072,d+shell*.5+.021,w+.24,.152,.049);
    if(k.form==='yardCanopy')for(const k of [-.31,.25])b.box(lens,x,y+h-.039,d+k*shell,w*.43,.026,.16);
    if(k.form==='loopCanopy')b.box(lens,x,y+h-.045,d,w*.19,.024,l*.63);
  }
  if(k.form==='timber')b.rod(roof,[x,y+mid+.03,d-shell*.52],[x,y+mid+.03,d+shell*.52],.081);
}

export function curbStopPole(b,deck,d,y){
  const s=b.frameAt(d).spacing??4.35,side=deck.side;
  const x=deck.back(d,s)-side*.32;
  const pole=surface('concrete','#a5a496',.038);
  b.box(pole,x,y+.98,d,.097,2.35,.097);
  const sign=textureSign(420,590,(c,w,h)=>{
    c.fillStyle='#edece2';c.fillRect(0,0,w,h);
    c.fillStyle='#437e57';c.fillRect(12,12,w-24,229);
    c.fillStyle='#fff';c.font='bold 60px Arial';c.textAlign='center';c.textBaseline='middle';
    c.fillText('GREEN LINE',w/2,119,w-50);
    c.fillStyle='#24372d';c.fillText('TROLLEY STOP',w/2,300,w-42);
    c.font='bold 47px Arial';c.fillText('BACK OF THE HILL',w/2,394,w-46);
    c.font='bold 32px Arial';c.fillText('HUNTINGTON AVE',w/2,505,w-48);
  },.15,{userData:{streetArchitecture:'curbPole'}});
  b.sign(sign,x-side*.066,y+1.84,d,.375,.520,-side*Math.PI*.5);
}

export function streetCanopyEdge(b,kit,deck,begin,end,y){
  if(kit?.form==='crossing'){
    const warning=surface('plain','#c8a445',.032,ds),d=end-1.05;
    const x=(d,s,k)=>deck.edge(d,s)+(deck.back(d,s)-deck.edge(d,s))*k;
    for(const shift of [0,.26,.52])b.strip(d+shift,d+shift+.109,
      [(d,s)=>[x(d,s,.35),y+.006],(d,s)=>[x(d,s,.87),y+.006]],warning);
  }
  if(!kit?.sweep)return;
  // The shared West Campus white-blade canopies are longer than the older
  // shelters. Keep their scenic eaves above the deck instead of inventing
  // new posts or occupying a roadway lane.
  const mid=(begin+end)*.5,half=(end-begin)*kit.sweep*.5;
  const cover=surface('steel',kit.cover,.049,ds),trim=surface('steel',kit.frame,.048,ds);
  const x=(d,s,k)=>deck.edge(d,s)+(deck.back(d,s)-deck.edge(d,s))*k;
  b.strip(mid-half,mid+half,[(d,s)=>[x(d,s,.16),y+2.97],(d,s)=>[x(d,s,.79),y+3.17]],cover,{tileU:1.52,tileD:4.0});
  for(const k of [.16,.79])b.strip(mid-half,mid+half,[(d,s)=>[x(d,s,k),y+(k===.16?2.92:3.12)],
    (d,s)=>[x(d,s,k),y+(k===.16?3.00:3.20)]],trim);
  const spacing=b.frameAt(mid).spacing??4.35,e=deck.edge(mid,spacing),z=deck.back(mid,spacing);
  b.rod(trim,[x(mid,spacing,.79),y+3.17,mid],[(e+z)*.50,y+2.56,mid],.047);
  for(let d=mid-half+1.35;d<mid+half-.7;d+=2.32){
    const s=b.frameAt(d).spacing??4.35;
    b.rod(trim,[x(d,s,.20),y+2.97,d],[x(d,s,.77),y+3.13,d],.057);
  }
}

// Rear-edge geometry replaces the generic rear fence; none of it extends into
// a car lane or narrows the modeled walking corridor.
export function streetRearBarrier(b,plan,deck,begin,end,y,direction){
  if(!plan?.barrier||deck.inside)return false;
  const a=deck.opposite?1-direction:direction,{side}=deck,L=end-begin;
  const back=(d,s)=>deck.back(d,s);
  const fc=surface('concrete','#898477',.034,ds);
  const metal=surface('steel',plan.barrier==='allstonMetal'?'#7e837c':'#3b463f',.035,ds);
  const curb=(d0,d1,h)=>b.strip(d0,d1,[(d,s)=>[back(d,s)-side*.105,y-.008],(d,s)=>[back(d,s)-side*.104,y+h],
    (d,s)=>[back(d,s)-side*.004,y+h],(d,s)=>[back(d,s),y-.008]],fc,{tileU:.29,tileD:2.63});
  const pickets=(d0,d1,h,step)=>{
    if(d1<=d0+.1)return;
    for(const hi of [.19,h])b.strip(d0,d1,[(d,s)=>[back(d,s)-side*.021,y+hi-.022],
      (d,s)=>[back(d,s)-side*.021,y+hi+.022]],metal,{tileU:.08,tileD:2.5});
    for(let d=d0+.08;d<d1-.04;d+=step){
      const s=b.frameAt(d).spacing??4.35;
      b.box(metal,back(d,s)-side*.026,y+h*.49,d,.037,h,.033);
    }
  };
  const kind=plan.barrier;
  if(kind==='campusIron'){
    campusRailing(b,deck,begin,end,y);
  }else if(kind==='splitWall'){
    curb(begin+.2,end-.2,.105);
    if(a===1){curb(begin+L*.19,begin+L*.47,.59);curb(begin+L*.56,begin+L*.75,.59);}
  }else if(kind==='allstonMetal'){
    curb(begin+.2,end-.2,.105);
    if(a===0){
      for(let d=begin+L*.18;d<begin+L*.85;d+=3.03)pickets(d,d+2.61,.795,.255);
    }else curb(begin+L*.20,begin+L*.69,.56);
  }else if(kind==='pickets'){
    curb(begin+.2,end-.2,.117);pickets(begin+L*.08,end-L*.08,1.08,.194);
  }else if(kind==='beacon'){
    curb(begin+.2,end-.2,.083);
    const at=a===1?.15:.12;
    pickets(begin+L*at,end-L*(plan.stagger&&a===1?.21:.13),.998,.25);
  }else if(kind==='narrowApron'){
    curb(begin+.17,end-.15,.065);
    // Repaired concrete flare at the junction end is purely a surface finish.
    const d0=begin+L*.065,d1=begin+L*.29;
    const xx=(d,s)=>back(d,s)-side*(.111+.59*(1-Math.min(1,Math.abs(d-(d0+d1)*.5)*2/(d1-d0))));
    b.strip(d0,d1,[(d,s)=>[xx(d,s),y+.0042],(d,s)=>[back(d,s)-side*.11,y+.0042]],fc,{tileU:.75,tileD:2.40});
  }else curb(begin+.19,end-.19,.082);
  return true;
}

// Place turf, detectable approach strips and narrow hardware against the rear
// edge or flush into the surface. Platform crossings themselves remain a
// gameplay/network concern; these cues do not draw a route through the tracks.
export function streetDeckFittings(b,plan,deck,begin,end,y,direction,quality){
  if(!plan||deck.inside)return;
  const L=end-begin,{side}=deck,back=(d,s)=>deck.back(d,s);
  const facing=deck.opposite?1-direction:direction;
  const at=k=>begin+L*(facing===1?k:1-k);
  const strip=(d0,d1,x0,x1,h,mat)=>b.strip(Math.min(d0,d1),Math.max(d0,d1),
    [(d,s)=>[back(d,s)-side*x0,y+h],(d,s)=>[back(d,s)-side*x1,y+h]],mat,{tileU:.57,tileD:2.82});
  const shadow=surface('tar','#5e6054',.030,ds);
  if(plan.paving==='asphalt'){
    for(const [a,c] of [[.12,.24],[.57,.65],[.84,.90]])strip(at(a),at(c),.115,.54,.0043,shadow);
  }
  const isBeacon=plan.barrier==='beacon';
  const detect=isBeacon?surface('tactile','#dbac39',.036,ds):surface('concrete','#aca796',.035,ds);
  for(const fraction of plan.junction??[]){
    const t=at(fraction);
    strip(t-.25,t+.25,.19,isBeacon?1.60:.92,.0069,detect);
  }
  if(!isBeacon)return;
  const grass=surface('plain','#687449',.044,ds),soil=surface('tar','#535440',.024,ds);
  const foliage=['#6e8050','#596c40','#779058','#87915b'].map(c=>surface('plain',c,.033));
  for(const [a,c] of plan.lawn??[]){
    // A narrow visual sample of each tree lawn, not a made-up full-width garden.
    const k=plan.stagger&&facing===0?.06:0;
    const d0=at(Math.max(.07,a-k)),d1=at(c-k);
    strip(d0,d1,.032,.25,.011,soil);strip(d0+.02,d1-.02,.062,.224,.014,grass);
    if(quality!=='low')for(let d=Math.min(d0,d1)+.42,i=0;d<Math.max(d0,d1)-.34;d+=.48,i++){
      const s=b.frameAt(d).spacing??4.35,x=back(d,s)-side*(.089+.01*(i%4));
      b.orb(foliage[i%foliage.length],x,y+.032,d,.076,.052,.154);
    }
  }
  if(plan.panel!==undefined){
    const d=at(plan.panel),s=b.frameAt(d).spacing??4.35,x=back(d,s);
    const panel=surface('steel','#8d9790',.041),door=surface('steel','#aeb8b0',.041),iron=surface('steel','#4d5651',.038);
    b.box(iron,x+side*.031,y+.086,d,.174,.171,.650);
    b.box(panel,x+side*.037,y+.489,d,.171,.78,.605);
    b.box(door,x-side*.056,y+.487,d,.028,.739,.565);
    b.box(iron,x-side*.076,y+.506,d+.16,.034,.027,.07);
  }
  if(plan.call!==undefined){
    const d=at(plan.call),s=b.frameAt(d).spacing??4.35,x=back(d,s)-side*.016;
    const blue=surface('steel','#2578a8',.064),face=surface('plain','#cba82d',.072);
    b.box(blue,x,y+.91,d,.127,1.81,.139);
    b.cyl(blue,x,y+1.852,d,.094,.133);
    b.cyl(glow('#5089dc',.61),x,y+1.919,d,.073,.026);
    b.box(face,x-side*.067,y+.97,d,.022,.139,.101);
    b.box(surface('steel','#28424d',.052),x-side*.081,y+.98,d,.016,.055,.042);
  }
}
