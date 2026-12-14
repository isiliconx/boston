import {DoubleSide} from 'three';
import {surface,textureSign,random} from './station-materials.js';
import {bakeContact} from './station-irradiance.js';
import {lamp} from './station-details.js';

const RED='#b41d37',GREEN='#00794d',INK='#202a27',PAPER='#f5f3e9';

// Geometry stays above the walking volume. Repeated edge panels describe
// the actual direction of that rail, not the path chosen for this ride.
export function parkRedEdgeSigns(deck,d,spacing,direction){
  if(direction!==0&&direction!==1)return [];
  const edge=deck.edge(d,spacing),back=deck.back(d,spacing),span=Math.abs(back-edge);
  if(span<1.25)return [];
  const w=Math.min(2.48,span*(deck.inside?.37:.62));
  const near={x:edge+deck.side*(w*.5+.16),w,direction:deck.opposite?1-direction:direction};
  return deck.inside?[near,{x:back-deck.side*(w*.5+.16),w,direction:1-direction}]:[near];
}

function arrow(c,x,y,mode){
  const path=[[0,-36],[35,-1],[23,10],[8,-5],[8,35],[-8,35],[-8,-5],[-23,10],[-35,-1]];
  c.fillStyle=PAPER;
  c.beginPath();path.forEach(([a,b],i)=>i?c.lineTo(x+a,y+(mode==='down'?-b:b)):c.moveTo(x+a,y+(mode==='down'?-b:b)));
  c.closePath();c.fill();
}
const panel=(category,line,dest,color,arrowMode=null)=>textureSign(1000,198,(c,w,h)=>{
  c.fillStyle='#9fa5a0';c.fillRect(0,0,w,h);
  c.fillStyle=PAPER;c.fillRect(7,7,w-14,h-14);
  c.fillStyle='#d5d4c9';c.fillRect(7,h-14,w-14,7);
  if(arrowMode){
    c.fillStyle=INK;c.fillRect(23,31,106,h-62);
    arrow(c,76,99,arrowMode);
  }
  const x=arrowMode?148:31;
  c.fillStyle=color;c.fillRect(x,28,arrowMode?430:285,62);
  c.fillStyle='#fff';c.textBaseline='middle';c.font='bold 43px Arial';
  c.fillText(line,x+21,60,400);
  c.fillStyle=INK;c.font='bold 58px Arial';
  c.fillText(dest,x,135,w-x-26);
},.86,{roughness:.48,userData:{parkWayfinding:true,category,line,destination:dest,arrow:arrowMode}});

export function parkSigns(level){
  const colors=level==='red'?[GREEN,'GREEN LINE','COPLEY & WEST  /  GOV CTR & NORTH']: [RED,'RED LINE','ALL TRAINS'];
  const [color,line,destination]=colors;
  const cache=new Map();
  const get=(key,make)=>{if(!cache.has(key))cache.set(key,make());return cache.get(key);};
  return {
    transfer:(atMouth=false)=>get(atMouth?'mouth':'approach',()=>panel(atMouth?'stair-mouth':'stair-approach',
      line,destination,color,atMouth&&level==='green'?'down':'straight')),
    edge:direction=>get(direction,()=>panel('rail-direction','RED LINE',direction?'ALEWIFE':'ASHMONT / BRAINTREE',RED)),
  };
}

function suspended(b,mat,x,d,w,h,y,roof,faces){
  const fascia=surface('steel','#454b45',.22);
  b.box(fascia,x,y,d,w+.044,h+.025,.066);
  for(const f of [-.33,.33])b.rod(fascia,[x+f*w,y+h*.50,d],[x+f*w,roof-.025,d],.030);
  for(const side of faces)b.sign(mat,x,y,d+side*.038,w,h,side===1?Math.PI:0);
}

export function parkStairSigns(b,signs,location,d,y,roof){
  const {x,width}=location;
  suspended(b,signs.transfer(true),x,d-.43,width+.50,.536,y+2.73,roof,[-1,1]);
  // The arrow on each guide points along the approach toward the same
  // stair mouth. These are overhead, not new barriers on the deck.
  for(const side of [-1,1])suspended(b,signs.transfer(),x,d+side*8.4,width+.33,.465,y+2.88,roof,[side]);
}

export function parkRedDirectionBoards(b,signs,deck,begin,end,y,roof,direction,display){
  const len=end-begin;
  for(const f of [.20,.49,.79]){
    const d=begin+len*f,spacing=b.frameAt(d).spacing??4.35;
    for(const a of parkRedEdgeSigns(deck,d,spacing,direction)){
      suspended(b,signs.edge(a.direction),a.x,d,a.w,.474,y+2.65,roof,[-1,1]);
      if(f===.49&&a.direction===direction&&display){
        display.userData.platformDisplay={opposite:false};
        const h=y+2.27,w=a.w*.93;
        b.box(surface('steel','#393c37',.18),a.x,h,d,w+.05,.274,.091);
        for(const side of [-1,1])b.sign(display,a.x,h,d+side*.05,w,.242,side===1?Math.PI:0);
      }
    }
  }
}

// A new interpretive tile panel, not a reproduction of installed art.
function heritagePanel(level){
  return textureSign(1200,360,(c,w,h)=>{
    const red=level==='red',seed=random(red?29:38);
    c.fillStyle='#8b877a';c.fillRect(0,0,w,h);
    c.fillStyle='#d0c3aa';c.fillRect(10,10,w-20,h-20);
    for(let j=15;j<h-14;j+=17)for(let i=14;i<w-12;i+=17){
      const k=Math.floor(seed()*4);
      c.fillStyle=['#dbceb4','#d6c8b2','#d4c8b2','#d2c5ad'][k];
      c.fillRect(i,j,15.8,15.7);
    }
    const tone=red?'#713d35':'#365849';
    c.strokeStyle=tone;c.lineWidth=12;c.strokeRect(28,28,w-56,h-56);
    c.lineWidth=3;c.strokeRect(44,44,w-88,h-88);
    c.fillStyle=tone;c.font='bold 74px Georgia';c.textAlign='center';c.textBaseline='middle';
    c.fillText(red?'PARK STREET UNDER':'TREMONT STREET SUBWAY',w/2,144,w-154);
    c.fillStyle='#514b3f';c.font='bold 34px Arial';
    c.fillText(red?'CAMBRIDGE SUBWAY  •  OPENED 1912':'BOSTON COMMON  •  OPENED SEPTEMBER 1, 1897',w/2,227,w-175);
  },.36,{roughness:.56,clearcoat:.29,userData:{parkHeritage:level}});
}

export function parkLandmarks(b,level,begin,end,roof,y,decks,walls){
  const red=level==='red',len=end-begin,sign=heritagePanel(level);
  const vc={side:DoubleSide,vertexColors:true};
  const nearPortal=(side,d,size)=>b.portals?.some(p=>p.side===side&&p.face===0&&Math.abs(p.d-d)<(p.width+size)*.56);
  const apron=surface('steel',red?'#83544a':'#9da5a1',red?.19:.245),flange=surface('steel','#68716d',.19);
  const brow=surface('glaze',red?'#6d393b':'#36594a',red?.147:.17,
    {...vc,roughness:.43,clearcoat:.41,clearcoatRoughness:.29});
  const plinth=surface('graniteEdge',red?'#6f6660':'#585d55',.157,{...vc,roughness:.76});
  const gutter=surface('plain','#332d29',.055,{side:DoubleSide,roughness:.83});
  const screws=surface('steel','#8f8880',.18,{roughness:.53});
  for(const side of [-1,1]){
    const wallAt=(d,s)=>walls(d,s)[side===1?1:0]-side*.016;
    const stops=(b.portals??[]).filter(q=>q.face===0&&q.side===side)
     .map(q=>[Math.max(begin,q.d-q.width*.53-.12),Math.min(end,q.d+q.width*.53+.12)])
     .sort((a,b)=>a[0]-b[0]);
    let previous=begin;
    const runs=[];
    for(const [a,z]of stops){if(a>previous)runs.push([previous,a]);previous=Math.max(previous,z);}
    if(previous<end)runs.push([previous,end]);
    for(const [a,z]of runs){
     const vertex=(x,h,d)=>bakeContact(b.irradiance(x,h,d,{role:'floor'}),.75);
     b.strip(a,z,[(d,s)=>[wallAt(d,s)-side*.028,y+.024],(d,s)=>[wallAt(d,s)-side*.026,y+.180]],plinth,
       {tileU:.39,tileD:2.48,step:.74,shade:vertex});
     b.strip(a,z,[(d,s)=>[wallAt(d,s)-side*.026,y+.173],(d,s)=>[wallAt(d,s)-side*.031,y+.222]],brow,
       {tileU:.26,tileD:1.94,step:.72,shade:vertex});
     b.strip(a,z,[(d,s)=>[wallAt(d,s)-side*.075,y+.004],(d,s)=>[wallAt(d,s)-side*.038,y+.004]],gutter,{step:.91});
    }
    const fraction=side===1?(red?.31:.27):(red?.734:.732);
    const d=begin+fraction*len,s=b.frameAt(d).spacing??4.35;
    const x=wallAt(d,s)-side*.07,width=red?4.17:4.89;
    if(!nearPortal(side,d,width+.08)){
     b.box(apron,x,y+1.52,d,.052,1.33,width+.11);
     b.sign(sign,x-side*.029,y+1.52,d,width,1.274,-side*Math.PI*.5);
     for(const j of [-1,1])for(const k of [-1,1])b.cyl(screws,x-side*.048,y+1.52+k*.625,d+j*width*.489,.027,.018);
    }
  }
  if(!red)return;

  // Park Street Under has a long shallow segmented liner above the Red
  // island and outer decks. Preserve the structural clearance underneath.
  const vault=surface('concrete','#a9a69e',.26,{...vc,roughness:.80,bumpScale:.008});
  const seam=surface('graniteEdge','#797469',.158,vc);
  const wire=surface('steel','#5b554a',.15,{roughness:.63});
  for(const deck of decks){
    const arch=(lift)=>Array.from({length:13},(_,i)=>(d,s)=>{
      const k=i/12,a=deck.edge(d,s)+deck.side*.19,z=deck.back(d,s)-deck.side*.19;
      return [a+(z-a)*k,roof-.067-.32*(2*k-1)**2-lift];
    });
    const along=(d,s,t)=>deck.edge(d,s)+(deck.back(d,s)-deck.edge(d,s))*t;
    for(let i=0,d=begin+2.57;d<end-1.75;d+=5.19,i++){
      const s=b.frameAt(d).spacing??4.35,x=along(d,s,deck.inside?.52:.39);
      b.box(flange,x,roof-.12,d,1.197,.141,.112);
      for(const t of [-.54,.54])b.rod(apron,[x+t,roof-.225,d],[x+t,roof-.052,d],.038);
      const hue=i%8===4,offset=deck.side*.08;
      lamp(b,x+offset,roof-.263,d,.181,3.72,{bright:true,warm:hue});
      if(i%3===1){
       b.rod(wire,[x-.48,roof-.055,d-.084],[x+.21,roof-.177,d-.084],.022);
       b.box(flange,x+.55,roof-.091,d-.089,.174,.062,.24);
      }
    }
    const shade=(x,h,d)=>b.irradiance(x,h,d,{role:'roof'});
    b.strip(begin,end,arch(0),vault,{tileU:2.96,tileD:4.6,step:.77,shade});
    for(let d=begin+4.22,i=0;d<end-1.1;d+=7.44,i++){
     b.strip(d-.046,d+.046,arch(.017),seam,{tileU:2.9,tileD:4.6,shade});
     if(i%2===1)b.strip(d-.125,d-.089,arch(.015),vault,{tileU:2.9,tileD:4.6,shade});
    }
  }
}
