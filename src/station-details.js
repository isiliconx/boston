import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {surface,glow,textureSign,transparentGlass,random,frameSteel,polishedSteel,wornSteel,smokedSteel} from './station-materials.js';
import {lineColor} from './station-profiles.js';

const double={side:T.DoubleSide};
const seatPlank=new RoundedBoxGeometry(1,1,.61,1,.10);
const backPlank=new RoundedBoxGeometry(1,1,.91,1,.10);
const binShell=new T.CylinderGeometry(.5,.5,1,14,1,true);
const binRim=new T.RingGeometry(.305,.50,24).rotateX(-Math.PI*.5);

const liftLabel=({route,stop,headsign})=>route==='Red'?(/alewife/i.test(headsign)?'RED LINE  •  ALEWIFE':/braintree|ashmont/i.test(headsign)?'RED LINE  •  ASHMONT / BRAINTREE':'RED LINE'):route==='Mattapan'?'MATTAPAN TROLLEY':route.startsWith('Green')?'GREEN LINE  '+route.slice(6)+'  •  '+headsign.toUpperCase():route.toUpperCase()+' LINE  •  '+headsign.toUpperCase();
export function signKit(route,stop,headsign,profile,path){
  const stopName=stop.name.toUpperCase(), accent=lineColor(route);
  const base=profile.kind==='old'||profile.kind==='historic'? '#151b16':'#1a211f';
  const lineTitle=liftLabel({route,stop,headsign});
  const sign=()=>textureSign(1088,256,(c,w,h)=>{
    c.fillStyle='#efeee4'; c.fillRect(0,0,w,h);
    c.fillStyle=accent;c.fillRect(0,0,w,121);
    c.fillStyle='#fff';c.font='bold 77px Arial';c.textBaseline='middle';c.fillText(stopName,37,66,w-74);
    c.fillStyle=base;c.font='bold 44px Arial';c.fillText(lineTitle,37,172,w-74);
    c.fillStyle='#46514c';c.font='500 25px Arial';c.fillText('THIS PLATFORM',37,225,w-74);
  });
  const plaque=()=>textureSign(1088,216,(c,w,h)=>{
    c.fillStyle=accent;c.fillRect(0,0,w,h);
    c.fillStyle='#fff';c.font='bold 89px Arial';c.textBaseline='middle';c.fillText(stopName,31,h*.53,w-62);
  },.56);
  const exit=()=>textureSign(920,152,(c,w,h)=>{
    c.fillStyle=base;c.fillRect(0,0,w,h);c.textBaseline='middle';
    c.fillStyle='#fff'; c.font='bold 76px Arial';c.fillText('↑ EXIT',27,h*.53);
    c.fillStyle='#8eaaa2'; c.fillRect(327,22,2,h-44);
    c.fillStyle='#fff';c.font='bold 39px Arial';c.fillText(({kendall:'MAIN STREET',charles:'ESPLANADE',atrium:'HARVARD SQUARE',north:'TD GARDEN',south:'SOUTH STATION'})[profile.kind]??'STREET LEVEL',368,56,w-400);
    c.fillStyle='#d6dcd5';c.font='500 28px Arial';c.fillText('Stairs & elevator',369,107);
  },.62);
  const display=()=>textureSign(880,160,(c,w,h)=>{
    c.fillStyle='#24232a';c.fillRect(0,0,w,h);
    c.fillStyle='#1c1a14';c.fillRect(10,10,w-20,h-20);
    c.fillStyle='#f3b45d';c.font='bold 53px monospace';c.fillText(headsign.toUpperCase(),23,65,w-46);
    c.fillStyle='#de9565';c.font='34px monospace';c.fillText(stopName,23,128,w-46);
    c.globalCompositeOperation='source-over';c.fillStyle='#0b0a0959';
    for(let j=12;j<h;j+=4)c.fillRect(10,j,w-20,1);
  },.8);
  const diagram=()=>textureSign(540,740,(c,w,h)=>{
    c.fillStyle='#f2eee0';c.fillRect(0,0,w,h);
    c.fillStyle=accent;c.fillRect(0,0,w,112);
    c.fillStyle='#fff';c.font='bold 43px Arial';c.fillText('Rail connections',27,70,w-54);
    c.fillStyle=base;c.font='bold 22px Arial';c.fillText('BOSTON RAPID TRANSIT',27,154);
    const byId=path?.stops?.findIndex(s=>s.id===stop.id||s.name===stop.name)??-1;
    const list=byId<0?[stop]:path.stops.slice(Math.max(byId-3,0),byId+4);
    const gap=Math.min(57,470/list.length);
    c.strokeStyle=accent;c.lineWidth=11;
    c.beginPath();c.moveTo(50,211);c.lineTo(50,211+(list.length-1)*gap);c.stroke();
    list.forEach((point,i)=>{
      const y=211+i*gap,here=point.name===stop.name;
      c.fillStyle=here?accent:'#f7f4ea';c.strokeStyle=accent;c.lineWidth=3;
      c.beginPath();c.arc(50,y,here?10:6,0,Math.PI*2);c.fill();c.stroke();
      c.fillStyle=here?'#17231e':'#516052';c.font=here?'bold 26px Arial':'500 22px Arial';
      c.fillText(point.name,77,y+7,w-98);
    });
    c.fillStyle='#546058';c.font='500 23px Arial';
    c.fillText('Toward '+headsign,29,657,w-59);
    c.fillStyle=accent;c.fillRect(21,677,w-42,37);
    c.fillStyle='#fff';c.font='bold 22px Arial';c.fillText(stopName,30,702,w-60);
  },.45);
  const tileArt=()=>textureSign(1260,351,(c,w,h)=>{
    const kind=profile.kind;
    c.fillStyle=kind==='aquarium'?'#ded7cf':'#ece3ca';c.fillRect(0,0,w,h);
    if(kind==='aquarium'){
      // Original geometric ceramic panel, not a copy of the artwork in the station.
      const rng=random(86);
      for(let i=0;i<28;i++){
        c.fillStyle=['#253842','#466c83','#ece6d9','#666e81','#242929'][i%5];
        const x=i*w/28,y=60+Math.sin(i*.42)*57,w2=42+rng()*38;
        c.fillRect(x,y,w2,73+rng()*148);
        c.strokeStyle='#eddfc8';c.lineWidth=5;c.beginPath();c.arc(x+13,y+80,30,0,7);c.stroke();
      }
      c.fillStyle='#e0d8ca';c.fillRect(w*.26,118,w*.48,117);
    } else if(kind==='south') {
      c.fillStyle='#c3a298'; c.fillRect(0,0,w,h);
      const red='#81564b', beige='#eedcc1', light='#ddc3b3';
      c.fillStyle=beige;c.fillRect(0,24,w,253);
      for(let i=0;i<14;i++){
        const x=i*84+46, d=Math.abs(i-6.5), H=100-d*5;
        c.fillStyle=red;c.fillRect(x,164-H,66,H+50);
        c.fillStyle=light;c.fillRect(x+8,169-H,51,H+27);
        for(let j=0;j<3;j++)for(let k=0;k<5;k++){
          c.fillStyle=red;c.fillRect(x+14+j*14,176-H+k*17,8,12);
        }
      }
      c.fillStyle='#97665b';c.fillRect(33,202,w-66,23); c.fillStyle='#dbc3b0';c.fillRect(33,225,w-66,12);
      c.fillStyle='#9a5144';c.fillRect(0,276,w,h-276);
    } else{
      c.strokeStyle=kind==='south'?'#806a51':'#52684c';c.lineWidth=19;c.strokeRect(20,24,w-40,h-48);
      c.lineWidth=3;c.strokeRect(46,49,w-92,h-98);
      c.fillStyle=c.strokeStyle;
      for(const x of [70,w-70])for(const y of [70,h-70]){c.beginPath();c.arc(x,y,10,0,7);c.fill()}
    }
    c.fillStyle=kind==='south'?'#f6ebd4':kind==='aquarium'?'#364c5e':'#263e34';
    c.textAlign='center'; c.textBaseline='middle';
    c.font=kind==='south'?'bold 52px Arial':'bold 113px Arial';
    c.fillText(stopName,w*.5,h*(kind==='south'?.892:.52),kind==='aquarium'?w*.47:w*.78);
    c.globalCompositeOperation='source-over';
    c.strokeStyle='#76644f34';c.lineWidth=1.2;
    for(let i=14;i<w;i+=18){c.beginPath();c.moveTo(i,0);c.lineTo(i,h);c.stroke()}
    for(let i=3;i<h;i+=18){c.beginPath();c.moveTo(0,i);c.lineTo(w,i);c.stroke()}
  },.45);
  const k={};
  for(const [name,paint] of Object.entries({sign,plaque,exit,display,diagram,tileArt})){
    let m;
    Object.defineProperty(k,name,{get:()=>m??=paint()});
  }
  return k;
}
const eastClock=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'numeric',minute:'2-digit',hourCycle:'h23'});
export function platformClock(b,x,y,d){
  const body=surface('steel','#2e3332',.12);
  b.box(body,x,y,d,.718,.303,.18);
  const clock=textureSign(280,108,(c,w,h)=>{c.fillStyle='#191c1b';c.fillRect(0,0,w,h)},.68);
  for(const side of [-1,1])b.sign(clock,x,y,d+side*.094,.672,.254,side>0?Math.PI:0);
  const ctx=clock.map.image.getContext('2d');
  let last='', minuteStamp=-1;
  return ({hour}={})=>{
    const current=Math.floor(Date.now()/60000);
    if(!Number.isFinite(hour)&&current===minuteStamp)return;
    minuteStamp=current;
    const now=new Date(), virtual=Number.isFinite(hour)?
      `${(Math.floor(hour)%24+24)%24}:${String(Math.floor((hour%1+1)%1*60)).padStart(2,'0')}`:eastClock.format(now);
    if(virtual===last)return;
    last=virtual;ctx.clearRect(0,0,280,108);
    ctx.fillStyle='#161b18';ctx.fillRect(0,0,280,108);
    ctx.fillStyle='#2a2118';ctx.font='bold 72px monospace';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText('88:88',139,56,251);
    ctx.fillStyle='#ffbd57';ctx.fillText(virtual,139,56,251);
    ctx.fillStyle='#0a100b70';for(let y=12;y<102;y+=4)ctx.fillRect(13,y,252,1);
    clock.map.needsUpdate=true;
  };
}
export function bench(b,x,y,d,side,{modern=false,bright=.2}={}){
  const iron=surface('steel',modern?'#9ea7a6':'#4f5756',bright);
  const board=surface(modern?'steel':'platformTimber',modern?'#636868':'#996e50',bright,
    {roughness:modern?.54:.67,metalness:modern?.23:.03});
  const worn=surface(modern?'plain':'platformTimber',modern?'#747b7a':'#9b785f',bright,
    {roughness:.53,metalness:modern?.2:.035});
  const dust=surface('plain','#2a3537',bright);
  const l=2.2;
  for(const k of [-.78,.78]){
    b.box(iron,x,y+.225,d+k,.42,.43,.062);
    b.box(dust,x,y+.026,d+k,.51,.06,.13);
    b.box(iron,x+.25*side,y+.61,d+k,.06,.76,.065);
  }
  for(let i=0;i<4;i++){
    const plank=x+.109*(i-1.5);
    b.rod(board,[plank,y+.44,d-l*.5],[plank,y+.44,d+l*.5],.10,seatPlank);
    b.box(worn,plank-side*.039,y+.463,d+.006,.012,.012,l-.023);
    for(const dz of [-.79,.79])b.cyl(iron,x+.109*(i-1.5),y+.473,d+dz,.024,.009);
    b.rod(board,[x+.27*side,y+.67+i*.070,d-l*.5],[x+.27*side,y+.67+i*.070,d+l*.5],.066,backPlank);
  }
  if(modern)for(const k of [-1.01,0,1.01]){
    b.box(iron,x,y+.60,d+k,.40,.044,.048);
    b.box(iron,x+.20*side,y+.53,d+k,.042,.15,.048);
  }
}
export function receptacle(b,x,y,d,bright){
  const iron=surface('steel','#545c59',bright,{roughness:.57,patina:'iron'});
  const black=surface('plain','#292c2b',bright*.67,double);
  // Keep the same silhouette and collision footprint, but let the eye
  // see down into the bag instead of a black disk at lid height.
  b.rod(iron,[x,y+.025,d],[x,y+.883,d],.412,binShell);
  for(let i=0;i<12;i++){
    const a=i*Math.PI*2/12;
    b.rod(black,[x+.205*Math.cos(a),y+.10,d+.205*Math.sin(a)],[x+.205*Math.cos(a),y+.77,d+.205*Math.sin(a)],.013);
  }
  b.rod(black,[x,y+.858,d],[x,y+.926,d],.47,binShell);
  b.rod(iron,[x,y+.883,d],[x,y+.943,d],.47,binRim);
  b.rod(black,[x,y+.688,d],[x,y+.915,d],.286,binShell);
  b.cyl(black,x,y+.687,d,.286,.017);
}

export function poster(b,x,y,d,side,kit,bright){
  const iron=surface('steel','#4b5452',bright);
  b.box(iron,x,y,d,.073,1.04,.79);
  b.sign(kit.diagram,x-side*.048,y,d,.74,1, -side*Math.PI/2);
}
export function lamp(b,x,y,d,width,length,{bright=true,warm=false}={}){
  const housing=surface('steel','#777970',.157,{roughness:.51,metalness:.43});
  const seal=surface('plain','#393d36',.074,{roughness:.56});
  const enamel=surface('steel',warm?'#b7ac94':'#b2b7b2',.198,{roughness:.59,metalness:.32});
  const lit=glow(warm?'#fff1d4':'#edf4f1',bright?1.33:.84);
  const ghosted=glow(warm?'#f7e0b1':'#dbe7e5',bright?1.06:.66);
  const age=Math.sin(d*.143+x*.684)>-.76?1:.89;
  b.practical?.(x,y-.052,d,width,length,{warm,power:(bright?1.07:.49)*age});
  b.box(housing,x,y+.026,d,width+.055,.127,length+.054);
  b.box(seal,x,y-.042,d,width+.017,.039,length+.012);
  b.box(lit,x,y-.061,d,width-.018,.029,length-.067);
  for(const f of [-1,1]){
    b.box(enamel,x+f*(width*.5+.010),y-.058,d,.019,.022,length+.027);
    // Darker sockets and replacement caps break the white tube up subtly.
    b.box(ghosted,x,y-.063,d+f*(length*.5-.044),width-.020,.022,.058);
    b.box(enamel,x,y-.019,d+f*(length*.5+.009),width+.060,.079,.039);
  }
}
export function stair(b,region,y,d,side,p,bright){
  const steel=surface('steel','#7e8989',bright),edge=surface('plain','#47575c',bright);
  const aquarium=p.kind==='aquarium', harvard=!!p.harvard;
  const [xa,xb]=region;
  const xc=(xa+xb)*.5, width=xb-xa;
  if(p.parkLevel==='green'){
    // The actual route descends. Keep the station-side enclosure and its
    // footprint, but don't show the generic ascending stair above the deck.
    // The separate passage scene renders the downward flight.
    const tile=surface('glaze','#a63540',.22,double),trim=surface('steel','#b5b8b0',.24);
    const rebate=surface('concrete','#383d38',.095,double),inside=surface('plain','#1e2522',.045);
    const top=y+3.17;
    for(const [i,x] of [xa,xb].entries()){
      const s=i===0?-1:1;
      b.strip(d-.35,d+5.72,[[x,y],[x,top]],tile,{tileU:1.18,tileD:1.18,swapUV:true});
      b.box(trim,x,top-.008,d+2.68,.064,.061,6.03);
      b.box(trim,x,y+1.59,d-.348,.073,3.18,.079);
      b.rod(trim,[x-s*.07,y+1.0,d-.18],[x-s*.07,y+1.0,d+1.94],.049);
      b.box(rebate,x+s*.027,y+.09,d+2.68,.045,.17,5.97);
    }
    b.box(rebate,xc,top+.02,d+2.70,width+.10,.10,6.1);
    b.box(trim,xc,top-.04,d-.362,width+.12,.12,.082);
    b.box(inside,xc,y+1.51,d+3.36,width-.01,3.05,.08);
    lamp(b,xc,top-.13,d+.50,.169,1.33,{bright:true});
    return;
  }
  const concrete=surface(aquarium?'iron':'paver',aquarium?'#4c4b45':'#a39e93',aquarium?bright*.71:bright),border=surface('concrete','#868581',bright);
  const treads=aquarium||p.parkLevel?surface('tactile','#ca9b2c',bright*.84):harvard?surface('plain','#8b7351',bright*.89):edge;
  const n=18,g=.29,h=.16,l=g*n;
  for(let i=0;i<n;i++){
    const z=d+i*g;
    const top=y+h*(i+1),rise=aquarium?.157:h*(i+1);
    b.box(concrete,xc,top-rise*.5,z,width-.20,rise,g+.008);
    b.box(treads,xc,y+h*(i+1)+.006,z-g*.39,width-.235,.016,aquarium?.046:.035);
  }
  for(const a of [-1,1]){
    const x=xc+a*(width*.5-.10);
    b.rod(border,[x,y+.17,d-.15],[x,y+h*n+.17,d+l-.1],.18);
    b.rod(steel,[x,y+.96,d-.24],[x,y+h*n+.96,d+l-.1],.048);
    for(let i=0;i<5;i++){
      const t=i/4, z=d+t*(l-.23);
      b.rod(steel,[x,y+h*n*t+.16,z],[x,y+h*n*t+.96,z],.037);
    }
  }
  const sleeve=surface('glaze',p.parkLevel?'#962c36':aquarium?'#637071':harvard?'#ae9781':'#acaa99',bright,double);
  if(aquarium){
    const metal=surface('steel','#626e6d',.173),rubber=surface('plain','#423e36',.18);
    for(const sign of [-1,1]){
      const x=xc+sign*(width*.5-.16);
      b.rod(metal,[x,y-.01,d-.08],[x,y+h*n-.153,d+l-.1],.117);
      b.box(metal,x,y+.059,d+.13,.162,.125,.255);
      b.box(rubber,x,y+.012,d+.13,.198,.025,.39);
    }
    b.box(metal,xc,y+h*n-.11,d+l+.22,width-.068,.198,.69);
    const glass=transparentGlass('#9dafad'),rail=surface('steel','#9ba39d',bright*.82);
    for(const x of [xa,xb]) {
      for(let i=0;i<6;i++){
        const j=i*.87,z=d+j,e=Math.min(j+.87,l),lo=y+j*h/g,hi=y+e*h/g;
        b.strip(z,d+e,[(v)=>[x,lo+(hi-lo)*(v-z)/(e-j)],(v)=>[x,lo+.95+(hi-lo)*(v-z)/(e-j)]],glass,{step:.38});
        b.box(rail,x,lo+.49,z,.043,.99,.050);
      }
      for(const cap of [.065,.35,1.02])b.rod(rail,[x,y+cap,d-.1],[x,y+h*n+cap,d+l-.08],.044);
    }
    const wallTrim=surface('steel','#626d71',bright*.90);
    b.box(wallTrim,xc,y+4.52,d+l*.58,width+.15,.146,l*.87);
  }else{
    for(const x of [xa,xb]){
      b.strip(d-.38,d+l+.96,[[x,y],[x,y+4.5]],sleeve,{swapUV:true,tileU:p.parkLevel?.84:undefined,tileD:p.parkLevel?1.18:undefined});
      if(p.parkLevel)b.strip(d-.37,d+l+.95,[[x,y+4.17],[x,y+4.26]],steel,{swapUV:true});
    }
    b.box(edge,xc,y+4.52,d+l*.42,width+.15,.14,l+1.6);
  }
  b.box(concrete,xc,y+h*n-.1,d+l+.38,width,.2,1.1);
  b.box(surface(aquarium?'smalltile':'plain',aquarium?'#9aabab':'#404642',aquarium?.26:.18),xc,y+h*n+.85,d+l+.95,width,2.0,.2);
  lamp(b,xc,y+4.4,d+l*.46,.23,2.4);
}
export function elevator(b,x,y,d,side,bright,glass=false,parkLevel=null){
  const frame=parkLevel?frameSteel():surface('steel','#788682',bright);
  const door=surface('steel',parkLevel?'#c8cbc4':'#b3bcb8',bright,
    {roughness:.46,metalness:.66,clearcoat:.23,clearcoatRoughness:.44});
  const brushed=surface('steel','#a7afa7',bright,{roughness:.54,metalness:.56});
  const seam=surface('plain','#242729',bright);
  const g=glass?transparentGlass('#a5c9c6'):parkLevel==='red'?surface('glaze','#285345',.226):frame;
  b.box(g,x,y+1.275,d,1.65,2.55,2.4);
  for(const sz of [-1,1])for(const dx of [-1,1])b.box(frame,x+dx*.84,y+1.28,d+sz*1.145,.1,2.56,.11);
  b.box(frame,x,y+2.61,d,1.82,.2,2.5);
  // Stainless sheet returns fold around the corners. Brush lines change
  // panel to panel, with a dark kick plate and a narrow registration reveal.
  const nickel=parkLevel?polishedSteel():surface('steel','#c8ccc3',bright+.075,{roughness:.35,metalness:.69});
  const edge=parkLevel?wornSteel():surface('steel','#65726f',bright+.037,{roughness:.51,metalness:.44});
  const matched=surface('steel',parkLevel?'#b1b9b4':'#8a9894',bright+.012,{roughness:.42,metalness:.62});
  for(const sign of [-1,1]){
    const z=d+sign*1.211;
    b.box(seam,x,y+.10,z,1.774,.2,.037);
    b.box(nickel,x,y+.206,z,1.785,.022,.042);
    b.box(edge,x,y+2.517,z,1.797,.025,.037);
    if(!glass){
      b.box(seam,x,y+1.352,z,1.712,2.293,.023);
      for(let n=0;n<3;n++){
        const xx=x+(n-1)*.565;
        b.box(n===1?matched:frame,xx,y+1.354,z+sign*.018,.559,2.282,.028);
        b.box(nickel,xx-.275,y+1.354,z+sign*.032,.006,2.274,.007);
      }
    }else{
      b.box(matched,x,y+1.229,z,1.715,.067,.035);
      b.box(edge,x+side*.655,y+1.27,d+sign*.87,.112,2.54,.094);
    }
    for(const normal of [-1,1]){
      b.box(nickel,x+normal*.863,y+1.352,z+sign*.026,.036,2.289,.042);
      b.box(edge,x+normal*.886,y+1.356,z-sign*.004,.017,2.304,.054);
    }
  }
  b.box(seam,x-.87*side,y+1.075,d,.042,2.17,1.43);
  for(const z of [-.35,.35]){
    b.box(door,x-.902*side,y+1.07,d+z,.05,2.11,.684);
    b.box(brushed,x-.934*side,y+.097,d+z,.012,.142,.651);
  }
  // Threshold weep-slot, sill plate and a slim inner jamb. No navigable
  // space or volume beyond the existing lift obstacle.
  b.box(brushed,x-.881*side,y+.024,d,.106,.039,1.51);
  b.box(seam,x-.922*side,y+.038,d,.027,.011,1.43);
  const cabNotice=b.elevatorNotice??=textureSign(360,96,(c,w,h)=>{
    c.fillStyle='#344441';c.fillRect(0,0,w,h);c.fillStyle='#d8e0d3';c.fillRect(5,5,w-10,h-10);
    c.fillStyle='#343e38';c.font='700 47px Arial';c.textBaseline='middle';c.textAlign='center';
    c.fillText('ELEVATOR',w*.5,h*.52);
  },.28);
  b.box(brushed,x-.882*side,y+2.29,d,.065,.185,.71);
  b.sign(cabNotice,x-.920*side,y+2.29,d,.681,.177,-side*Math.PI*.5);
  for(const z of [-.721,.721])b.box(brushed,x-.916*side,y+1.102,d+z,.054,2.214,.061);
  const key=smokedSteel();
  b.box(frame,x-.93*side,y+1.16,d+.91,.039,.23,.10);
  b.box(key,x-.957*side,y+1.16,d+.91,.02,.07,.059);
  b.box(glow('#d6a355',.92),x-.969*side,y+1.196,d+.91,.01,.015,.012);
  // Recessed three-sided stainless architrave and the reflected task lamp.
  b.box(seam,x-.931*side,y+2.162,d,.027,.082,1.463);
  b.box(glow('#fffbe6',1.20),x-.95*side,y+2.146,d,.011,.017,1.331);
  for(const sign of [-1,1]){
    b.box(nickel,x-.948*side,y+1.081,d+sign*.746,.015,2.152,.012);
    b.box(edge,x-.926*side,y+1.096,d+sign*.798,.04,2.203,.09);
    b.box(door,x-.927*side,y+1.104,d+sign*.983,.024,2.207,.269);
    b.box(seam,x-.943*side,y+.078,d+sign*.967,.016,.141,.307);
    b.box(nickel,x-.932*side,y+.17,d+sign*.325,.015,.009,.625);
    b.box(seam,x-.948*side,y+1.432,d+sign*.898,.018,.18,.094);
    b.box(brushed,x-.958*side,y+1.434,d+sign*.898,.014,.162,.082);
    for(const row of [0,1])for(const col of [0,1,2])b.box(key,x-.968*side,y+1.399+row*.012,d+sign*(.878+col*.016),.004,.005,.005);
  }
}
export function column(b,x,y,d,roof,p,bright){
  const base=surface('concrete','#797a71',bright);
  const one=surface(p.kind==='state'?'smalltile':p.kind==='north'||p.kind==='park'?'steel':p.kind==='hv'?'brick':'plain',p.column,bright);
  const flange=surface('steel','#79817b',bright);
  const h=roof-y,lift=y+h*.5;
  if(p.kind==='bowdoin'){
    const wrap=surface('smalltile','#dacdb6',bright+.075),steel=polishedSteel(),shoe=smokedSteel();
    const neck=surface('concrete','#d8d8cc',bright+.091);
    const count=8,u=(h-.31)/count;
    for(let i=0;i<count;i++)b.box(wrap,x,y+.11+u*(i+.5),d,.449,u+.001,.493);
    for(const dx of [-1,1])for(const dz of [-1,1])b.box(steel,x+dx*.221,lift,d+dz*.243,.022,h-.102,.021);
    b.box(shoe,x,y+.053,d,.474,.106,.519);
    b.box(steel,x,y+.117,d,.471,.021,.508);
    b.box(neck,x,roof-.143,d,.502,.162,.54);
    b.box(neck,x,roof-.052,d,.558,.109,.60);
    b.box(steel,x,roof-.226,d,.506,.022,.548);
  }else if(p.architecture==='broadway'||p.architecture==='hayGreen'||p.architecture==='dtxOrange'||p.architecture==='kenmore'){
    const brick=p.architecture==='hayGreen', tiled=p.architecture==='broadway', brightSteel=p.architecture==='dtxOrange';
    const color=tiled?'#c4b9a5':brightSteel?'#9ea7a1':p.column;
    const wrap=surface(brick?'brick':tiled?'smalltile':brightSteel?'steel':'plain',color,bright);
    const joint=surface(tiled?'glaze':'steel',tiled?'#9c3031':brick?'#b6a28b':brightSteel?'#d5d5cb':p.column,.124);
    // Wrap the existing obstruction envelope without widening it.
    const w=tiled?.426:brick?.447:.408,z=.474;
    b.box(wrap,x,lift,d,w,h,z);
    b.box(joint,x,y+h*.75,d,w+.019,tiled?.286:.081,z+.015);
    if(tiled)b.box(joint,x,y+.16,d,w+.014,.135,z+.015);
    if(brightSteel)b.box(joint,x,y+2.40,d,w+.012,.024,z+.015);
    b.box(base,x,y+.021,d,w+.014,.042,z+.021);
  }else if(p.parkLevel==='green'){
    // Brushed steel stops at the sleeve seam, below the exposed concrete head.
    const sleeve=Math.min(2.92,h-.38),w=.58,z=.55;
    b.box(one,x,y+sleeve*.5,d,w,sleeve,z);
    b.box(surface('concrete','#b6b1a3',bright),x,y+(h+sleeve)*.5,d,w-.049,h-sleeve,z-.053);
    b.box(flange,x,y+sleeve-.017,d,w+.013,.025,z+.014);
    b.box(flange,x,y+.063,d,w+.025,.126,z+.025);
    b.box(flange,x,y+1.06,d+.276,.046,.158,.011);
    const brightEdge=polishedSteel();
    const darkEdge=smokedSteel();
    for(const dx of [-1,1])for(const dz of [-1,1]){
      b.box(brightEdge,x+dx*.286,y+sleeve*.5,d+dz*.273,.012,sleeve-.027,.012);
      b.box(darkEdge,x+dx*.28,y+sleeve*.5,d+dz*.277,.004,sleeve-.031,.005);
    }
    b.box(brightEdge,x,y+.137,d,w+.022,.019,z+.019);
    b.box(darkEdge,x,y+.023,d,w+.04,.046,z+.04);
  }else if(p.columnRound){
    // Painted circular steel on a shallow grouted foot, as at Assembly.
    b.cyl(one,x,lift,d,.342,h,.342);
    b.cyl(base,x,y+.021,d,.435,.042,.435);
    b.cyl(flange,x,roof-.043,d,.417,.079,.417);
  }else if(p.kind==='north'||p.kind==='park'){
    const w=p.kind==='park'?.58:.54,z=.55;
    b.box(one,x,lift,d,w,h,z);
    b.box(flange,x,y+.065,d,w+.025,.128,z+.025);
    for(const a of [.18,.51,.82])b.box(flange,x,y+h*a,d,w+.014,.025,z+.016);
    if(p.kind==='park')b.box(surface('concrete','#b5b0a0',bright),x,y+h*.91,d,w-.071,h*.18,z-.047);
  }else if(p.kind==='historic'||p.kind==='old'||p.kind==='kendall'){
    b.box(one,x,lift,d,.25,h,.31);
    b.box(one,x-.135,lift,d,.048,h,.43);
    b.box(one,x+.135,lift,d,.048,h,.43);
    if(p.kind==='historic')b.box(surface('concrete','#b1ad9e',bright),x,y+h*.75,d,.32,h*.50,.45);
    b.box(flange,x,y+.035,d,.36,.072,.5);
    b.box(one,x,roof-.045,d,.41,.09,.58);
    for(const dx of [-1,1])for(const dz of [-1,1])b.cyl(base,x+dx*.13,y+.069,d+dz*.19,.035,.034);
  }else{
    b.box(one,x,lift,d,.34,h,.40);
    b.box(base,x,y+.14,d,.43,.29,.49);
    b.box(flange,x,roof-.08,d,.47,.15,.52);
  }
}
export function kendallBand(b,x,y,d,bright){
  const copper=surface('steel','#989084',bright);
  const frame=surface('steel','#60645f',bright),black=surface('plain','#2e2924',bright);
  b.box(frame,x,y+2.65,d,.18,.22,7.5);
  for(let i=0;i<13;i++){
    const z=d+(i-6)*.48;
    b.cyl(copper,x,y+1.64-i*.035,z,.072,1.33+i*.05);
    b.cyl(black,x,y+2.50,z,.032,.28);
    if(i%3===0)b.orb(copper,x+.11,y+1.13,z,.17,.15,.17);
  }
  b.rod(frame,[x,y+.87,d-4],[x,y+.87,d+4],.052);
}
