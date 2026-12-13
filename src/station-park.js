import {DoubleSide} from 'three';
import {surface,textureSign,random} from './station-materials.js';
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
  const apron=surface('steel',red?'#83544a':'#a2a7a0',red?.19:.28),flange=surface('steel','#6d7774',.20);
  for(const side of [-1,1])for(const fraction of [red?.32:.24,red?.75:.74]){
    const d=begin+fraction*len,s=b.frameAt(d).spacing??4.35;
    const wall=walls(d,s)[side===1?1:0],x=wall-side*.019,width=red?4.45:5.14;
    b.box(apron,x,y+1.80,d,.061,1.49,width+.10);
    b.sign(sign,x-side*.035,y+1.80,d,width,1.43,-side*Math.PI*.5);
  }
  if(!red)return;

  // The shallow Red-level curved concrete liner, brackets and paired lamps
  // follow platform bands above headroom without changing rail apertures.
  const vault=surface('concrete','#a8a499',.23,{side:DoubleSide,vertexColors:true});
  const seam=surface('concrete','#79756c',.19,{side:DoubleSide,vertexColors:true});
  const shade=(x,yy,d)=>.69+.29*Math.cos(d*.613+x*.20)**2;
  for(const deck of decks){
    const arch=(lift)=>Array.from({length:11},(_,i)=>(d,s)=>{
      const k=i/10,a=deck.edge(d,s)+deck.side*.19,z=deck.back(d,s)-deck.side*.19;
      return [a+(z-a)*k,roof-.054-.30*(2*k-1)**2-lift];
    });
    b.strip(begin,end,arch(0),vault,{tileU:2.9,tileD:4.6,step:1.15,shade});
    for(let d=begin+4.1;d<end-1.1;d+=7.4)b.strip(d-.079,d+.079,arch(.013),seam,{tileU:2.9,tileD:4.6,shade});
    for(let d=begin+2.8;d<end-1.7;d+=5.18){
      const s=b.frameAt(d).spacing??4.35,a=deck.edge(d,s),z=deck.back(d,s);
      const x=a+(z-a)*(deck.inside?.51:.39),x1=x-.57,x2=x+.57;
      b.box(flange,x,roof-.1,d,1.24,.16,.112);
      for(const side of [x1,x2])b.rod(apron,[side,roof-.21,d],[side,roof-.03,d],.042);
      lamp(b,x,roof-.255,d,.135,3.74,{bright:true});
    }
  }
}
