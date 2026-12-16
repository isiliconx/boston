import {kenmoreNav} from './kenmore-nav.js';
import {copleyCuts,copleyDeckWidth,isPhysicalCopley} from './copley-platform.js';
import {kendallQueueMouths} from './kendall-layout.js';
import {liftBay,miniHighRange,rampFloor} from './trolley-access.js';
import {pccColumns} from './station-loops.js';
import {platformOpenings} from './station-openings.js';
import {intersectsRampFurniture,movableLandingFurniture,rampFurnitureZones} from './station-voids.js';
import {shelterForDeck,sparePlatform} from './station-street-layout.js';
import {charlesWidth,charlesLayout} from './charles-layout.js';
import {gaugeEnvelope,lightRail,platformHalfLength,profile} from './station-profiles.js';
const limit=(v,a,b)=>Math.min(b,Math.max(a,v));
const between=(a,b,k)=>a+(b-a)*k;
export const spacingAt=(frame,d)=>frame.spacing?.(d)??frame(d).spacing??4.35;

export function turnMargin(frame,d,side,route){
  const c=frame.curve;
  if(!c)return 0;
  const coach=lightRail(route)?5.85:route==='Blue'?7.35:route==='Orange'?9.8:10.45;
  const outside=Math.max(0,side*c(d-coach*.47),side*c(d),side*c(d+coach*.47));
  return Math.min(lightRail(route)?1.55:1.34,outside*coach**2*.57);
}
export function platformSpecs(frame,d0,edge,side,p,route,stop){
  const width=p.width??(p.narrow?2.1:p.kind==='tram'?2.65:p.kind==='trolley'?2.32:p.kind==='aquarium'?5.6:4.7);
  const caseWidth=p.kind==='atrium'?p.width??6.2:width;
  const gap=(d,side)=>(p.streetEdge??edge)+(p.street?.26:1)*turnMargin(frame,d,side,route);
  const pos=(a,arr)=>(d,s)=>!arr?(a===0?gap(d,1):gap(d,1)+caseWidth):(a===0 ? -gap(d,-1) : -(s-gap(d,1)));
  const platforms=[];
  if(p.single){
    if(side<0)platforms.push({side:-1,edge:d=>-gap(d,-1),back:d=>-gap(d,-1)-caseWidth,inside:false});
    else platforms.push({side:1,edge:pos(0,false),back:pos(1,false),inside:false});
  }else{
    if(side>=0){
      platforms.push({side:1,edge:pos(0,false),back:pos(1,false),inside:false});
      platforms.push({side:-1,edge:(d,s)=>-s-gap(d,-1),back:(d,s)=>-s-gap(d,-1)-caseWidth,inside:false,opposite:true});
    }
    if(side<=0)platforms.push({side:-1,edge:pos(0,true),back:pos(1,true),inside:true});
  }
  if(p.kind==='charles')for(const deck of platforms)
    deck.back=(d,s)=>deck.edge(d,s)+deck.side*charlesWidth(d-d0);
  if(isPhysicalCopley(frame,stop))for(const deck of platforms)
    deck.back=(d,s)=>deck.edge(d,s)+deck.side*copleyDeckWidth(frame,stop,deck,caseWidth,d);
  const radius=2.135;
  const walls=(d,s)=>{
    const xs=platforms.flatMap(p=>[p.edge(d,s),p.back(d,s)]);
    return [Math.min(...xs,(p.single?0:-s)-Math.max(2.58,radius+.12+turnMargin(frame,d,-1,route))),
      Math.max(...xs,2.58,radius+.12+turnMargin(frame,d,1,route))];
  };
  return {platforms,spacing:spacingAt(frame,d0),walls};
}
export {miniHighRange};
export const harvardColumnSites=(a,b)=>[.09,.205,.41,.58,.927].map(k=>a+(b-a)*k);
const columnStep=p=>p.kind==='state'?6.35:p.kind==='aquarium'?12.1:p.kind==='north'?8.4:7.4;
export function stairPosition(deck,d,spacing){
  const a=deck.edge(d,spacing),b=deck.back(d,spacing),w=Math.abs(a-b);
  return w<2.9?null:{x:(a+b)*.5+deck.side*Math.min(.55,w*.123),width:w>=4.7?1.66:1.42};
}
function deckFixtures(frame,deck,p,stop,type,begin,end,y,direction){
  const L=end-begin, mid=stop.d, inside=type==='tunnel', {side}=deck;
  const dims=d=>{
    const s=spacingAt(frame,d),a=deck.edge(d,s),z=deck.back(d,s);
    return [a,z,Math.abs(a-z),(a+z)*.5];
  };
  const obstacles=[],shelterStyle=shelterForDeck(p,deck,direction),spare=sparePlatform(p,deck,direction);
  const put=(kind,d,x,w,l,h=2.1)=>{
    if(!(w>0&&l>0))return;
    obstacles.push({id:kind+'-'+obstacles.length,kind,side,opposite:!!deck.opposite,
      minD:d-l*.5,maxD:d+l*.5,minX:x-w*.5,maxX:x+w*.5,yMin:y,yMax:y+h});
  };
  if(!inside&&p.kind==='charles'){
    const {fixtures}=charlesLayout(mid,side);
    for(const [kind,d,inset,w,l,h] of fixtures)put(kind,d,dims(d)[1]-side*inset,w,l,h);
    return obstacles;
  }
  if(inside){
    if(p.harvard==='lower')for(const d of harvardColumnSites(begin,end)){
      const [a,z]=dims(d);put('round clad column',d,between(a,z,.43),.66,.66,3.6);
    }
    if(!isPhysicalCopley(frame,stop)&&(!['aquarium','kendall','atrium','south'].includes(p.kind)||deck.inside&&p.kind==='south'))
      for(let d=begin+4.1;d<end-1;d+=columnStep(p)){
        const [a,,w,c]=dims(d);if(w<.87)continue;
        const x=deck.inside?c:a+side*.85;
        put('column',d,x,p.kind==='park'?.62:p.kind==='north'?.58:.48,.54,4);
      }
  }else if(shelterStyle&&shelterStyle!=='none'){
    const [a,z,w,c]=dims(mid);
    if(p.ashmontPcc){
      const span=L*p.canopy*.5;
      for(const {d,x} of pccColumns(deck,d=>spacingAt(frame,d),mid-span,mid+span))
        put('canopy column',d,x,.381,.381,3.46);
      const cart=liftBay(deck,d=>spacingAt(frame,d),mid);
      put('boarding lift',cart.d,cart.x,cart.width,cart.length,cart.height);
    }else if(shelterStyle==='small'&&w>1.43){
      const shelter=(d,x,w,l)=>{
        // Glass rear and sides only; leave the track-facing door opening accessible.
        put('shelter back',d,x+side*w*.465,.14,l,2.59);
        for(const k of [-1,1])put('shelter end',d+k*(l*.5-.055),x,w,.15,2.59);
        if(p.streetLayout?.shelterBench!==false)put('shelter bench',d,x+side*w*.17,.59,2.24,.92);
      };
      shelter(mid,c+side*.18,Math.min(1.43,w*.72),Math.min(5.05,L*.32));
      if(p.kind==='trolley'&&L>28)shelter(mid+L*.28,c,Math.min(1.43,w*.66),4.1);
    }else if(shelterStyle!=='small'&&w>1){
      const canBeg=mid-L*(p.canopy??.63)*.5, canEnd=2*mid-canBeg;
      for(let d=canBeg+1.7;d<canEnd-1.1;d+=(p.kind==='glx'?7.6:8.8)){
        const [a,z,w,c]=dims(d),inset=deck.inside?.07:.21;
        const t=p.shelter==='taper'?1-.2*(Math.abs(d-mid)/(canEnd-canBeg)*2)**2:1;
        const x=deck.inside?c:c+side*Math.min(1.24,(w*t-2*inset)*.32);
        put('canopy column',d,x,.48,.52,4);
      }
    }
  }
  if(p.street){
    const [,back]=dims(mid),x=back-side*.32;
    put('curb stop pole',mid+8.8,x,.12,.12,2.58);
    return obstacles;
  }
  for(let d=begin+L*.1;d<end-2.5;d+=Math.min(L*.33,28)){
    const [a,z,w]=dims(d);
    if(!spare&&w>=1.68&&!deck.opposite&&(p.kind!=='atrium'||p.harvard)&&(p.kind!=='kendall'||d>begin+L*.27&&d<begin+L*.79)){
      const x=z-side*.44;
      if(!deck.inside||w>3.18)put('bench',d+2.5,x+side*.078,.64,2.28,1.1);
      put('bin',d+4.3,x,.47,.47,.98);
    }
    if(!inside){
      const x=z-side*.12,g=spare?1.61:Math.min(3.24,L*.32);
      for(const k of [-.33,.33])put('sign pole',d+g*k,x,.09,.11,2.64);
    }
  }
  if(!inside)for(const d of [mid-L*.12,mid+L*.20]){
    const [, ,w,c]=dims(d);
    if(w>2.9)put('board pole',d,c+side*.42,.095,.11,2.65);
  }
  if(p.stair&&L>42&&!deck.opposite){
    const lift=begin+L*.28,d=begin+L*.67;
    const accessAt=at=>stairPosition(deck,at,spacingAt(frame,at));
    const q=accessAt(d),e=accessAt(lift);
    if(q)put('stair enclosure',d+2.91,q.x,q.width+.10,6.55,4.6);
    if(e)put('elevator',lift,e.x,1.92,2.58,2.71);
  }
  if(inside&&p.kind==='park'&&!deck.opposite){
    for(const d of [begin+12.5,begin+L*.52,end-10.3]){
      const [a,,w]=dims(d);
      if(w>1.5)put('industrial fan',d,a+side*Math.min(w*.65,w-.71),.58,.85,1.63);
    }
  }
  if(p.kind==='glx'&&!inside)for(let d=begin+1.9;d<end-1.9;d+=3.3){
    const [,,w,c]=dims(d);
    if(w>=2.9&&(Math.abs(d-mid+L*.16)<5.6||Math.abs(d-mid-L*.33)<2.4))
      put('wind screen',d,c+side,.15,3.11,2.34);
  }
  return obstacles;
}

export function platformNavigation({route,stop,type,frame,direction=frame?.path?.direction,headsign=frame?.path?.headsign}={}){
  if(!route||!stop?.name||!Number.isFinite(stop.d)||typeof frame!=='function')return null;
  if(frame.kenmoreFitted&&stop.parentId==='place-kencl')return kenmoreNav({route,stop,frame});
  const p=profile(route,stop,type,direction,headsign),{edge,height}=gaugeEnvelope(route),y=p.height??height;
  const half=platformHalfLength(route,stop),start=stop.d-half,end=stop.d+half;
  const {platforms}=platformSpecs(frame,stop.d,edge,stop.side??1,p,route,stop);
  const preferredSide=stop.side<0?-1:1, sides=platforms.filter(x=>!x.opposite).map(x=>x.side);
  const obstacles=platforms.flatMap(deck=>deckFixtures(frame,deck,p,stop,type,start,end,y,direction));
  // Bowdoin's eastbound edge is only four Blue cars long. Preserve the
  // longer island walk; doors cannot be released against the return leg.
  const release=route==='Blue'&&stop.id==='70038'?
    {releaseStart:stop.d-14.9,releaseEnd:stop.d+44.7}:{};
  if(Number.isFinite(release.releaseStart)){
    const deck=platforms.find(q=>!q.opposite&&q.side===preferredSide);
    const count=Math.ceil((release.releaseStart-start)/2.4);
    for(let i=0;i<count;i++){
      const step=(release.releaseStart-start-.58)/count,minD=start+.14+i*step,maxD=minD+step;
      const x=d=>deck.edge(d,spacingAt(frame,d))+preferredSide*.40;
      const low=x(minD),high=x(maxD);
      obstacles.push({kind:'return railing',id:'rail-return-'+i,side:preferredSide,opposite:false,
        minD,maxD,minX:Math.min(low,high)-(preferredSide<0?.286:.046),maxX:Math.max(low,high)+(preferredSide>0?.286:.046),yMin:y,yMax:y+1.72});
    }
  }
  const copley=isPhysicalCopley(frame,stop);
  const portals=(stop.parentId==='place-knncl'&&route==='Red'||copley)?[]:platformOpenings({route,stop,frame,platforms,start,end,obstacles,y,type,p});
  const rampFurniture=rampFurnitureZones(portals);
  if(copley)for(const [i,cut] of copleyCuts(frame,stop,platforms,y).entries())
    rampFurniture.push({side:platforms[i].side,minX:cut.low[0],maxX:cut.high[0],minD:cut.low[2],maxD:cut.high[2]});
  for(let i=obstacles.length-1;i>=0;i--)
    if(movableLandingFurniture.has(obstacles[i].kind)&&intersectsRampFurniture(rampFurniture,obstacles[i]))obstacles.splice(i,1);
  const deckFor=side=>side==='opposite'?platforms.find(deck=>deck.opposite):platforms.find(deck=>!deck.opposite&&deck.side===(side||preferredSide));
  // Keep the scheduled berth and queue envelope separate from the walkable
  // ramp. No automatic passenger or normal door ends up on the lift landing.
  const mini=p.trolleyAccess==='ramp'?miniHighRange(start,end):null;
  const walkEnd=mini?.tip??end;
  function sample(d,side=preferredSide,x){
    const deck=deckFor(side);
    if(!deck||!Number.isFinite(d))return null;
    const s=spacingAt(frame,d),a=deck.edge(d,s),b=deck.back(d,s);
    if(mini&&d>end&&!deck.opposite){
      const inner=a+deck.side*(mini.offset+mini.rail),outer=inner+deck.side*(mini.width-2*mini.rail);
      const minX=Math.min(inner,outer),maxX=Math.max(inner,outer),floor=y+rampFloor(mini,d);
      const inBounds=d<=walkEnd&&(!Number.isFinite(x)||x>=minX&&x<=maxX);
      return {side:deck.side,inside:false,opposite:false,edge:inner,back:outer,minX,maxX,width:maxX-minX,
        d,start,end:walkEnd,y:floor,floor,inBounds,street:false,boardingRamp:true};
    }
    const minX=Math.min(a,b),maxX=Math.max(a,b),width=maxX-minX;
    const inBounds=d>=start&&d<=end&&width>0&&(!Number.isFinite(x)||x>=minX&&x<=maxX);
    const floor=y;
    return {side:deck.side,opposite:!!deck.opposite,inside:!!deck.inside,edge:a,back:b,minX,maxX,width,
      d,start,end,y:floor,floor,inBounds,street:!!p.street};
  }
  const floorAt=(d,x,side=preferredSide)=>sample(d,side,x)?.floor??null;
  function walkSpans(d,{side=preferredSide,radius=.22}={}){
    const q=sample(d,side);
    if(!q?.inBounds||d<start+radius||d>(q.opposite?end:walkEnd)-radius||q.width<radius*2)return [];
    // The closing posts leave only the ramp throat open across the seam.
    const edge=mini&&!q.opposite&&d>end-radius&&d<=end?sample(end+.001,side):q;
    let spans=[[edge.minX+radius,edge.maxX-radius]];
    for(const box of obstacles){
      if(box.opposite!==q.opposite||box.side!==q.side||d<box.minD-radius||d>box.maxD+radius)continue;
      const lo=box.minX-radius,hi=box.maxX+radius;
      spans=spans.flatMap(([a,b])=>{
        if(a>hi||b<lo)return [[a,b]];
        const out=[];
        if(a<lo-.008)out.push([a,lo-.008]);
        if(b>hi+.008)out.push([hi+.008,b]);
        return out;
      });
    }
    return spans;
  }
  const canStand=(d,x,opts)=>Number.isFinite(x)&&walkSpans(d,opts).some(([lo,hi])=>x>=lo&&x<=hi);
  function clamp(d,x,{side=preferredSide,radius=.22}={}){
    if(!Number.isFinite(d)||!Number.isFinite(x))return null;
    const last=side==='opposite'?end:walkEnd;
    const d0=limit(d,start+radius,last-radius),sign=side||preferredSide;
    let best=null,score=Infinity;
    for(const delta of [0,-.24,.24,-.54,.54,-1,1,-1.6,1.6,-2.5,2.5]){
      const d1=limit(d0+delta,start+radius,last-radius);
      if(Math.abs(delta)>score)break;
      for(const [lo,hi]of walkSpans(d1,{side:sign,radius})){
        const xx=limit(x,lo,hi),q=Math.hypot(d1-d0,xx-x);
        if(q<score){score=q;best={d:d1,x:xx,y:floorAt(d1,xx,sign),side:deckFor(sign).side}}
      }
    }
    return best;
  }
  const queueOpenings=stop.parentId==='place-knncl'&&route==='Red'?kendallQueueMouths(frame,stop,preferredSide,sample):portals;
  return {start,end,walkEnd,mini,...release,portals,queueOpenings,rampFurniture,length:2*half,street:!!p.street,preferredSide,sides,obstructions:obstacles,sample,floorAt,canStand,clamp,walkSpans};
}
