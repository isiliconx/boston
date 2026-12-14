import {DoubleSide} from 'three';
import {glow,surface,textureSign,transparentGlass} from './station-materials.js';

const ds={side:DoubleSide};
const R='#9f2e38', O='#ad552c', G='#29745a', B='#265b86';
const entry=(theme,label,sub,tone,wall,roof,bays,ceiling)=>({theme,label,sub,tone,wall,roof,bays,ceiling});
const bay=(at,width,depth,kind='gallery')=>({at,width,depth,kind});
const stairBays=new Set(['stairs','escalators','porter']);
const fareBays=new Set(['lobby','cambridge']);

// Scenic sightlines against real-world references, not additional mapped
// circulation edges. The shapes here never define a player's walkable floor.
export const STATION_ARCHITECTURE=Object.freeze({
  porter:entry('deep','PORTER SQUARE','MASSACHUSETTS AVE · COMMUTER RAIL',R,'#926b52','#b4ab98',
    [bay(.59,8.8,13.0,'porter')],'vault'),
  alewife:entry('terminal','TO THE LOBBY','BUSES · PARKING · RUSSELL FIELD',R,'#9c755d','#a8a294',
    [bay(.29,6.1,8.3,'escalators'),bay(.72,7.5,7.9,'lobby')],'coffers'),
  central:entry('cambridge','CENTRAL SQUARE','MASSACHUSETTS AVE · PEARL STREET',R,'#a68b6e','#bbb2a0',
    [bay(.66,5.7,7.3,'cambridge')],'pipes'),
  dtxRed:entry('deep','ORANGE LINE','WASHINGTON ST · WINTER ST CONCOURSE',O,'#b8a999','#a8a196',
    [bay(.62,6.2,7.7,'stairs')],'pipes'),
  dtxOrange:entry('concourse','RED LINE','SUMMER STREET CONCOURSE',R,'#97775d','#b3a99a',
    [bay(.57,7.2,8.4,'lobby')],'slats'),
  chinatown:entry('boston','CHINATOWN','WASHINGTON ST · CHINATOWN',O,'#9d6655','#a08c78',
    [bay(.57,5.6,6.9,'stairs')],'pipes'),
  backBay:entry('concourse','DARTMOUTH STREET','COMMUTER RAIL · AMTRAK',O,'#9e826b','#aea695',
    [bay(.69,7.5,8.2,'escalators')],'coffers'),
  boylston:entry('historic','BOYLSTON','TREMONT STREET SUBWAY · 1897',G,'#a59878','#988975',
    [bay(.43,11.8,4.3,'heritage')],'iron'),
  kenmore:entry('concourse','KENMORE SQUARE','FENWAY PARK · KENMORE BUSWAY',G,'#9da892','#9ca89d',
    [bay(.59,7.3,8.3,'lobby')],'slats'),
  symphony:entry('historic','SYMPHONY','HUNTINGTON AVE · MASSACHUSETTS AVE',G,'#b2a98d','#a49d84',
    [bay(.68,5.6,6.5,'stairs')],'pipes'),
  maverick:entry('waterfront','MAVERICK SQUARE','BUSES · SUMNER STREET',B,'#9ca8a6','#a9b4b3',
    [bay(.60,7.0,7.9,'atrium')],'vault'),
  govBlue:entry('waterfront','SCOLLAY UNDER','CITY HALL PLAZA · GREEN LINE',B,'#a5a99b','#b7bcb0',
    [bay(.65,6.4,6.9,'atrium')],'slats'),
  broadway:entry('historic','BROADWAY','DORCHESTER AVENUE · TRAVELER STREET',R,'#a49c86','#a49c90',
    [bay(.75,5.3,5.9,'escalators')],'vault'),
  andrew:entry('boston','ANDREW SQUARE','DORCHESTER AVENUE · BUSES',R,'#b3a595','#9b958a',
    [bay(.53,6.0,6.7,'stairs')],'ribbon'),
  shawmut:entry('cambridge','SHAWMUT','DAYTON STREET',R,'#b59b79','#b0a68e',
    [bay(.61,5.5,6.6,'atrium')],'ribbon'),
  davis:entry('concourse','DAVIS SQUARE','HOLLAND STREET · COLLEGE AVENUE',R,'#956750','#9f9587',
    [bay(.59,7.0,7.5,'escalators')],'coffers'),
  tuftsMed:entry('concourse','TUFTS MEDICAL CENTER','WASHINGTON STREET · HOSPITAL',O,'#a48063','#999181',
    [bay(.62,6.2,6.9,'stairs')],'coffers'),
  jackson:entry('terminal','JACKSON SQUARE','COLUMBUS AVENUE · BUSWAY',O,'#a08970','#c0ac8e',
    [bay(.46,6.7,7.5,'lobby')],'fold'),
  stony:entry('terminal','STONY BROOK','BOYLSTON STREET',O,'#929382','#9d9d91',
    [bay(.72,5.6,6.9,'stairs')],'fold'),
  hayGreen:entry('historic','HAYMARKET','ORANGE LINE · BUSWAY',G,'#9b8170','#989185',
    [bay(.56,6.2,7.4,'stairs')],'iron'),
  hayOrange:entry('concourse','HAYMARKET','GREEN LINE · BUSWAY',O,'#a68a73','#afa494',
    [bay(.62,6.1,6.8,'lobby')],'slats'),
  prudential:entry('concourse','PRUDENTIAL','HUNTINGTON AVE · PRUDENTIAL CENTER',G,'#a79d87','#8f9b94',
    [bay(.58,6.7,6.8,'lobby')],'pipes'),
  stateBlue:entry('waterfront','STATE STREET','OLD STATE HOUSE · EXCHANGE PLACE',B,'#aaa294','#9caeaa',
    [bay(.68,5.4,5.4,'stairs')],'ribbon'),
  bowdoin:entry('waterfront','BOWDOIN SQUARE','CAMBRIDGE STREET · BEACON HILL',B,'#a79b85','#a4a096',
    [bay(.45,6.2,4.4,'lobby')],'vault'),
  arlington:entry('historic','ARLINGTON','PUBLIC GARDEN · BOYLSTON STREET',G,'#a6ae8f','#9ba08a',
    [bay(.64,6.4,5.7,'stairs')],'ribbon'),
  copley:entry('historic','COPLEY SQUARE','BOSTON PUBLIC LIBRARY · DARTMOUTH STREET',G,'#ad9a83','#a19b8a',
    [bay(.76,5.6,5.5,'stairs')],'iron'),
  hynes:entry('historic','HYNES','MASSACHUSETTS AVENUE · NEWBURY STREET',G,'#997c65','#929d89',
    [bay(.59,7.8,6.5,'trolleyWall')],'coffers'),
});

export function planArchitecture(key,begin,end,decks,walls,spacing,direction,portals=[]){
  const record=STATION_ARCHITECTURE[key];
  if(!record)return null;
  // Alewife-bound Porter is the lower berth: reach the upper berth before
  // the long climb to the street. Do not imply a direct express escalator.
  const style=key==='porter'&&direction===1?{...record,label:'UP TO THE UPPER PLATFORM',
    sub:'ASHMONT / BRAINTREE · LOBBY CONNECTION',bays:[bay(.57,6.1,8.8,'escalators')]}:record;
  const len=end-begin;
  const middle=(begin+end)*.5,s=spacing(middle);
  // Prefer a modeled outer deck rather than placing a false entrance in
  // rail space. An opposite deck is scenery but can still frame a glimpse.
  const candidates=decks.filter(a=>!a.inside&&Math.sign(a.back(middle,s)-a.edge(middle,s))===a.side);
  const deck=candidates.find(a=>!a.opposite)??candidates[0];
  const side=deck?.side??1;
  const onDisplay=key!=='boylston'||direction===1;
  // Actual walkable openings take precedence over the earlier view-only
  // approximation. Don't send someone towards a second, glassed-in stair
  // on the same deck. Keep the ceiling shape; the new opening owns its jamb.
  const real=portals.filter(a=>a.side===side);
  const hasVertical=real.some(a=>a.kind==='steps'||a.kind==='ramp');
  const hasFare=real.some(a=>a.key?.startsWith('gate/'));
  const masks=(center,width)=>real.some(q=>q.face===0&&Math.abs(q.d-center)<(width+q.width)*.5+.57);
  const bays=(onDisplay?style.bays:[]).map(d=>{
    const center=begin+d.at*len,start=center-d.width/2,end=center+d.width/2;
    return {...d,center,start,end,side,viewOnly:!deck,
      wallAt:(v,s)=>walls(v,s)[side===1?1:0]+side*.04};
  }).filter(a=>a.start>begin+1.4&&a.end<end-1.4
    &&!(hasVertical&&stairBays.has(a.kind))&&!(hasFare&&fareBays.has(a.kind))&&!masks(a.center,a.end-a.start));
  return {key,style,bays};
}

export function solidIntervals(lo,hi,bays){
  const result=[];let at=lo;
  for(const b of bays.slice().sort((a,b)=>a.start-b.start)){
    if(b.start>at+.025)result.push([at,Math.min(hi,b.start)]);
    at=Math.max(at,b.end);
    if(at>=hi)return result;
  }
  if(at<hi-.025)result.push([at,hi]);
  return result;
}

function label(style,variant='name'){
  const header=variant==='name'?style.label:variant==='poster'?'STATION DIRECTORY':'PLATFORM VIEW';
  const sub=variant==='name'?style.sub:variant==='poster'?style.sub:'DISPLAY BAY · NO PUBLIC ACCESS';
  const historic=['cambridge','historic'].includes(style.theme)||style.label==='SCOLLAY UNDER';
  return textureSign(1024,200,(c,w,h)=>{
    c.fillStyle=historic?'#ad9c78':'#9aa39c';c.fillRect(0,0,w,h);
    c.fillStyle=historic?'#eee3c5':'#f1f1e8';c.fillRect(8,8,w-16,h-16);
    c.fillStyle=style.tone;
    if(historic){c.lineWidth=8;c.strokeStyle=style.tone;c.strokeRect(20,20,w-40,h-40)}
    else c.fillRect(22,22,12,h-44);
    c.textAlign='left';c.textBaseline='middle';c.font=historic?'bold 74px Georgia':'bold 72px Arial';
    c.fillText(header,51,84,w-102);
    c.fillStyle='#232d29';c.font='bold 36px Arial';c.fillText(sub,53,149,w-104);
  },.70,{userData:{stationArchitecture:style.theme,role:variant,title:header}});
}

export function architectureStairLabel(b,style,location,d,y,roof){
  const {x,width}=location;
  const h=y+2.79,face=.45,w=width+.39,z=d-.264;
  const trim=surface('steel','#777f76',.20);
  b.box(trim,x,h,z,w+.04,face+.032,.085);
  for(const k of [-.31,.31])b.rod(trim,[x+k*w,h+face*.5,z],[x+k*w,Math.min(roof-.05,y+4.42),z],.028);
  const name=label(style);
  for(const side of [-1,1])b.sign(name,x,h,z+side*.048,w,face,side===1?Math.PI:0);
}

export function annexHeight(y,roof){return Math.min(y+3.04,roof-.69)}
export const annexSill=(a,y)=>y+(a.viewOnly?1.06:.12);

export function renderAnnex(b,style,a,y,roof,quality){
  const {side,center:d,start,end,wallAt}=a,h=annexHeight(y,roof),sill=annexSill(a,y);
  const s=b.frameAt(d).spacing??4.35,x=wallAt(d,s);
  const home=(d,s,forward=0)=>wallAt(d,s)+side*forward;
  const hwall=surface(a.kind==='porter'?'smalltile':'glaze',style.wall,.23,ds);
  const top=surface(a.kind==='porter'?'tunnelcast':'concrete',style.roof,.18,ds);
  const ground=surface(style.theme==='cambridge'||style.theme==='terminal'?'brick':'paver',style.wall,.18,ds);
  const black=surface('plain','#2b302c',.13,ds),frame=surface('steel','#8a9891',.22,ds);
  const oxide=surface('steel',style.tone,.22,ds),accent=surface('glaze',style.tone,.22,ds);
  const wide=end-start;
  const viewGlass=transparentGlass(style.theme==='waterfront'?'#8ba9a8':'#a4aca2');
  const local=(j,depth,alt)=>[home(j,b.frameAt(j).spacing??4.35,depth),alt];
  const wall=(depth,mat,bottom,top)=>b.strip(start,end,[(d,s)=>[home(d,s,depth),bottom],(d,s)=>[home(d,s,depth),top]],mat,
    {tileU:1.16,tileD:1.40,swapUV:true});
  const stairs=stairBays.has(a.kind), deep=a.kind==='porter';
  const hMax=deep?h+3.74:stairs?Math.min(roof-.21,h+1.90):h+.15;
  // Glazed/closed boundaries lie outside the existing deck, so this is a
  // view into adjacent architecture rather than invisible walk collision.
  b.strip(start,end,[(d,s)=>[home(d,s,.052),sill],(d,s)=>[home(d,s,.052),h]],viewGlass);
  for(const z of [start+.044,end-.044])b.box(frame,local(z,.059,0)[0],(sill+h)/2,z,.122,h-sill,.105);
  const flange=(level,mat)=>b.strip(start-.034,end+.034,[(d,s)=>[home(d,s,-.012),level-.13],
    (d,s)=>[home(d,s,-.012),level+.076],(d,s)=>[home(d,s,.247),level+.076],
    (d,s)=>[home(d,s,.247),level-.13]],mat,{step:.42});
  flange(sill,frame);flange(h,oxide);
  if(!stairs||a.kind!=='porter')for(let z=start+1.24;z<end-.4;z+=1.32)
    b.box(frame,local(z,.06,0)[0],(sill+h)*.5,z,.071,h-sill-.03,.047);
  if(!stairs){
    b.strip(start,end,[(d,s)=>[home(d,s,.04),y+.07],(d,s)=>[home(d,s,a.depth),y+.07]],ground,{tileU:1.44,tileD:1.56});
    b.strip(start,end,[(d,s)=>[home(d,s,.052),h+.02],(d,s)=>[home(d,s,a.depth),hMax]],top,{tileU:2.7,tileD:3.21});
  }
  for(const z of [start,end]){
    const near=local(z,.055,0)[0],far=local(z,a.depth,0)[0];
    b.plate(z,[[near,y+.02],[far,y+.02],[far,hMax+.06],[near,h+.09]],null,hwall);
    b.box(frame,near+side*.095,(sill+h)*.5,z,.314,h-sill+.27,.091);
    const rail=local(z,.32,0)[0];
    b.rod(accent,[rail,y+1.23,z],[far,y+1.23,z],.144);
  }
  wall(a.depth,hwall,y+.06,hMax+.10);
  wall(a.depth-.021,accent,y+.20,y+.51);
  if(stairs){
    const span=deep?Math.min(5.55,wide-1.15):Math.min(3.18,wide-1.12),run=a.depth-.72,rise=deep?4.76:2.7;
    const n=deep?29:17;
    b.strip(start,end,[(d,s)=>[home(d,s,.052),y],(d,s)=>[home(d,s,a.depth),y]],ground,{tileU:1.7,tileD:1.5});
    for(let i=0;i<n;i++){
      const t=i/n,dx=.34+t*run,up=(i+1)/n*rise;
      b.box(ground,x+side*dx,y+up*.5,d,run/n+.012,up,span);
      b.box(frame,x+side*(dx-run/n*.37),y+up+.008,d,.038,.016,span-.015);
    }
    for(const z of deep?[-span*.49,span*.49,0]:[-span*.49,span*.49]){
      b.rod(frame,[x+side*.28,y+.94,d+z],[x+side*(run+.30),y+rise+.94,d+z],.061);
      for(let u=0;u<1;u+=.185)
        b.rod(frame,[x+side*(run*u+.3),y+rise*u+.1,d+z],[x+side*(run*u+.3),y+rise*u+.91,d+z],.040);
    }
    if(a.kind==='escalators'||deep){
      const z=d+(deep?span*.33:span*.67);
      for(const off of [-.47,.47]){
        b.rod(black,[x+side*.28,y+.87,z+off],[x+side*(run+.32),y+rise+.87,z+off],.181);
        b.rod(frame,[x+side*.26,y+.71,z+off],[x+side*(run+.31),y+rise+.71,z+off],.123);
      }
    }
    if(deep)for(let i=0;i<5;i++){
      const u=i/5,xx=x+side*(.7+u*run),yy=h+.2+u*(hMax-h-.32),r=span*.53;
      for(let j=0;j<10;j++){
        const a=Math.PI*j/10,c=Math.PI*(j+1)/10;
        b.rod(top,[xx,yy+Math.sin(a)*.57,d+Math.cos(a)*r],[xx,yy+Math.sin(c)*.57,d+Math.cos(c)*r],.178);
      }
      b.box(glow('#f4ead1',1.36),xx,yy-.14,d,.122,.057,span*.84);
    }
    // Cap the upper throat continuously, rising away from the platform.
    b.strip(start,end,[(d,s)=>[home(d,s,.052),h+.02],(d,s)=>[home(d,s,a.depth),hMax]],top,{tileU:3.2,tileD:3.5});
    const nd=deep?7:4;
    for(let k=1;k<nd;k++){
      const t=k/nd,xx=x+side*(.37+run*t),yy=y+1.63+rise*t;
      b.box(glow('#f2d4a3',.90),xx,yy,d-span*.49-.10,.13,.075,.038);
      b.box(glow('#f2d4a3',.90),xx,yy,d+span*.49+.10,.13,.075,.038);
    }
  }else if(a.kind==='heritage'){
    // A hand-modeled partial streetcar side behind the display grille,
    // not an extra live track or a copy of a preserved vehicle.
    const cream=surface('steel','#c7a770',.27), vermilion=surface('steel','#bb6239',.22);
    const sash=surface('steel','#584b3d',.22),window=surface('plain','#405653',.24);
    const car=x+side*2.74,w=Math.min(wide-.72,9.76);
    b.box(vermilion,car,y+.90,d,1.14,1.36,w);
    b.box(cream,car,y+1.92,d,1.13,.91,w-.08);
    b.box(sash,car,y+2.42,d,1.08,.174,w+.02);
    const glass=transparentGlass('#95a7a0');
    for(let j=d-w*.4;j<=d+w*.4;j+=.81){
      b.box(sash,car-side*.58,y+1.93,j,.048,.65,.653);
      b.box(window,car-side*.607,y+1.93,j,.028,.572,.564);
      b.box(glass,car-side*.623,y+1.93,j,.018,.570,.563);
      b.box(cream,car-side*.64,y+1.92,j,.038,.61,.024);
    }
    for(const by of [y+.22,y+1.45,y+2.34])b.box(sash,car-side*.575,by,d,.083,.053,w-.12);
    for(let j=start+.14;j<end;j+=.254)b.box(oxide,local(j,.10,0)[0],(y+h)*.5,j,.032,h-y-.07,.030);
    for(const z of [y+.42,y+1.34,h-.20])b.strip(start,end,[(d,s)=>[home(d,s,.10),z],(d,s)=>[home(d,s,.10),z+.045]],oxide);
  }else if(a.kind==='trolleyWall'){
    // An original streetcar elevation formed from machined strips, not a
    // second preserved car or a copy of the installed Hynes work.
    const xx=x+side*(a.depth-.28),f=y+1.55,w=wide*.66;
    const steel=surface('steel','#c2c8bb',.42),badge=surface('plain','#5c7569',.24);
    b.box(frame,xx,f,d,.12,1.46,w+.21);
    for(const h of [-.50,-.39,.29,.46,.59])b.box(steel,xx-side*.085,f+h,d,.072,.059,w);
    for(let z=d-w*.39;z<d+w*.42;z+=w*.138){
      b.box(steel,xx-side*.087,f-.016,z,.068,.58,.045);
      b.box(badge,xx-side*.106,f-.318,z,.032,.16,w*.123);
    }
    for(const z of [-.28,.28])b.orb(black,xx-side*.105,f-.51,d+z*w,.072,.23,.23);
    b.box(glow('#f0e4ce',.94),x+side*.42,h-.23,d,.14,.039,wide*.83);
  }else{
    // Lobbies and vestibules need successive visual targets: an opening,
    // fare-line silhouettes, then a higher bank of lights or glazing.
    for(const fx of [.23,.48,.73,.92]){
      const depth=a.depth*fx;
      b.box(glow(style.theme==='cambridge'?'#f2ddbb':'#e5f0e7',1.23),x+side*depth,h-.18,d,.118,.038,wide*.71);
      if(a.kind==='lobby'||a.kind==='cambridge')for(const k of [-.36,.36])
        b.box(frame,x+side*depth,(y+h)*.5,d+k*wide,.18,h-y-.16,.16);
    }
    if(a.kind==='lobby'||a.kind==='cambridge')for(let z=start+.77;z<end-.48;z+=1.14){
      const fx=local(z,a.depth*.49,0)[0];
      b.box(frame,fx,y+.59,z,.87,1.16,.24);
      b.box(black,fx,y+1.185,z,.82,.085,.22);
      b.box(glow('#79bd84',.91),fx-side*.437,y+1.14,z,.014,.044,.092);
    }
    if(a.kind==='atrium'){
      const xx=x+side*(a.depth-.13);
      const glowPanel=glow('#b1d2d0',.61);
      for(let z=start+.61;z<end-.55;z+=1.10)
        b.box(glowPanel,xx,y+1.89,z,.035,2.45,Math.min(1.02,end-z-.25));
    }
  }
  b.sign(label(style,'name'),x-side*.039,h+.275,d,Math.min(wide-.14,5.80),.57,-side*Math.PI/2);
  b.sign(label(style,'poster'),x+side*(a.depth-.026),stairs?hMax-.51:y+1.82,d,Math.min(wide*.72,4.94),.73,-side*Math.PI/2);
  if(quality==='high'&&a.kind==='heritage')b.sign(label(style,'heritage'),x-side*.033,y+1.90,d+wide*.31,2.35,.46,-side*Math.PI/2);
}

export function architecturalCeiling(b,style,begin,end,roof,decks,quality){
  // Porter's full-width sleeved vault comes from station-porter.js.
  if(style.ceiling==='vault'&&style.theme==='deep')return;
  const pale=surface(style.ceiling==='iron'?'steel':'concrete',style.roof,.20,ds);
  const rib=surface('steel',style.ceiling==='iron'?'#3e6150':'#717e78',.18,ds);
  const cord=surface('steel',style.tone,.15,ds);
  const white=glow(style.ceiling==='iron'?'#f9e1b9':'#e7f3e9',1.21);
  for(const deck of decks){
    const dims=(d,s)=>{
      const a=deck.edge(d,s),z=deck.back(d,s);
      return [a+deck.side*.27,z-deck.side*.23];
    };
    const cross=(d,s,u)=>{const [a,z]=dims(d,s);return a+(z-a)*u};
    if(style.ceiling==='vault'){
      const arc=(drop)=>Array.from({length:9},(_,i)=>(d,s)=>[cross(d,s,i/8),roof-.065-.45*(i/4-1)**2-drop]);
      b.strip(begin,end,arc(0),pale,{tileU:2.72,tileD:4.45});
      for(let d=begin+3.9;d<end-1.5;d+=8.15)b.strip(d-.107,d+.107,arc(.027),rib);
    }else if(style.ceiling==='pipes'){
      for(const k of [.12,.20,.73,.77,.83])b.strip(begin,end,[(d,s)=>[cross(d,s,k)-.03,roof-.32],
        (d,s)=>[cross(d,s,k),roof-.383],(d,s)=>[cross(d,s,k)+.034,roof-.32]],k===.20?cord:rib,{tileU:.28,tileD:2.1});
    }
  const step=style.ceiling==='coffers'?3.66:style.ceiling==='fold'?5.08:7.4;
    for(let d=begin+2.7;d<end-1.5;d+=step){
      const s=b.frameAt(d).spacing??4.35,[a,z]=dims(d,s),x=(a+z)*.5,w=Math.abs(a-z);
      if(w<1.55)continue;
      const y=roof-.27;
      if(style.ceiling==='iron'){
        b.box(rib,x,y,d,w,.235,.106);
        b.box(pale,x,y-.145,d,w,.038,.245);
      }else if(style.ceiling==='coffers'){
        b.box(pale,x,y,d,w,.36,.27);
        for(const f of [-.36,.36])b.box(rib,x+f*w,y+.17,d+1.27,.29,.14,2.84);
      }else if(style.ceiling==='slats'){
        for(let k=0;k<7;k++)b.box(pale,x,roof-.16,d+(k-3)*.36,w,.12,.12);
      }else if(style.ceiling==='pipes')b.box(rib,x,y+.02,d,w*.91,.063,.184);
      else if(style.ceiling==='fold'){
        for(const v of [-1,1])b.rod(pale,[x,y-.38,d],[x+v*w*.48,roof-.025,d],.164);
        for(const v of [-.32,.32])b.box(rib,x+v*w,y-.18,d+1.04,.18,.22,2.10);
      }else if(style.ceiling==='ribbon'){
        b.box(pale,x,y-.038,d,w*.96,.158,.51);
        b.box(rib,x,y-.145,d,Math.min(2.82,w*.85),.126,.19);
      }
      if(style.ceiling!=='vault'||quality!=='low'){
        b.box(white,x,y-.23,d,w*.68,.022,.072);
        b.practical?.(x,y-.24,d,.072,w*.68,{axis:'cross',warm:style.ceiling==='iron',power:.79});
      }
    }
  }
}
