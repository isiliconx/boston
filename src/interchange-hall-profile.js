import {pairedSpan} from './platform-span.js';
const EYE=1.61;
const STATIONS={'place-pktrm':'Park Street','place-dwnxg':'Downtown Crossing','place-gover':'Government Center','place-state':'State','place-north':'North Station','place-haecl':'Haymarket','place-asmnl':'Ashmont'};
export const HALL_COLORS={Red:'#bc282f',Green:'#29714e',Orange:'#ce581d',Blue:'#246bad',Mattapan:'#bd3037'};
const id=(side)=>side?.stop?.parentId??side?.stop?.id;
const route=(side)=>side?.path?.route??side?.route??'';
export const hallLine=(r)=>r?.startsWith('Green')?'Green':r?.startsWith('Mattapan')?'Mattapan':r;
const routeName=(l)=>l==='Mattapan'?'Mattapan Trolley':l?l+' Line':'Trains';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const ease=(t)=>{t=clamp(t);return t*t*(3-2*t);};
const finite=(v,d)=>Number.isFinite(v)?v:d;

export function describeHallSide(side,park){
  const raw=route(side),line=hallLine(raw),branch=raw.startsWith('Green-')?raw.slice(6,7):null,headsign=String(side?.path?.headsign??side?.headsign??'').trim();
  const dir=side?.path?.direction??side?.direction;
  const west=dir===0||(!Number.isFinite(dir)&&/Boston College|Cleveland Circle|Riverside|Reservoir|Heath Street/.test(headsign));
  const direction=park&&line==='Green'?(west?'Copley & West':'Government Center & North')
    :line==='Red'&&dir===0?'Ashmont / Braintree':headsign||String(side?.detail??'').trim();
  return {
    station:side?.stop?.name??STATIONS[id(side)]??'Transfer station',
    line,branch,headsign,direction,lineName:routeName(line),west,
    color:HALL_COLORS[line]??'#565b58'
  };
}

const connectorModes=new Set([1,3,4,5]);
const documented=e=>(e.mode===2||e.mode==null)&&Number.isInteger(e.stairCount)&&e.stairCount!==0;
const gtfsLevel=e=>Number.isFinite(e.levelIndex)?e.levelIndex:null;
const flatLength=e=>clamp(Math.sqrt(Math.max(1,finite(e.distanceMeters,5)))*1.15,2.1,12);
export const verticalProfile=(sourceEdges,levelA,levelB,{rise,porter})=>{
  let level=levelA;
  const records=sourceEdges.map(edge=>{
    const target=gtfsLevel(edge)??level;
    const delta=target-level;
    level=target;
    return {edge,delta,risers:documented(edge)?edge.stairCount:0};
  });
  const readings=records.filter(r=>r.risers&&Math.abs(r.delta)>.01&&Math.sign(r.risers)===Math.sign(r.delta))
    .map(r=>Math.abs(r.risers*rise/r.delta)).sort((a,b)=>a-b);
  const storey=clamp(readings[Math.floor(readings.length*.5)]??3.70,2.7,5.8);
  const plan=records.map(({edge,delta,risers})=>{
    // The current Porter short links pick an escalator/elevator. The hall
    // player walks the independently documented 22-riser alternative. Keep
    // the source edge and mark that adaptation, not an extra GTFS staircase.
    // Opposite Beachmont links choose the escalators. Walk the two
    // archived parallel flights instead, preserving their signed counts.
    const beach=({'bmmnl-046':'bmmnl-047','bmmnl-039':'bmmnl-040'})[edge.id];
    if(beach)risers=Math.sign(delta)*45;
    const proxy=porter&&Math.abs(delta)===1&&(edge.id==='portr-121'||edge.id==='portr-128');
    if(proxy)risers=Math.sign(delta)*22;
    const type=risers?'flight':connectorModes.has(edge.mode)&&Math.abs(delta)>.01?'grade':'level';
    const dy=risers?risers*rise:type==='grade'?delta*storey:0;
    return {edge,risers,dy,type,estimated:!!beach||proxy||type==='grade',
      stairReference:beach??(proxy?(risers>0?'portr-046':'portr-043'):risers?edge.id??null:null)};
  });
  const sum=plan.reduce((ny,p)=>ny+p.dy,0);
  // Same numbered level can have one or two different risers on opposite
  // flights. Reconcile small differences by a few mm per tread. Where an
  // elevator, escalator or unspecified grade supplies the change, correct
  // that estimate instead of changing the surveyed integer stair counts.
  if(levelA===levelB&&Math.abs(sum)>.0001){
    const adjust=plan.filter(p=>p.type==='grade').sort((a,b)=>Math.abs(b.dy)-Math.abs(a.dy))
      .find(p=>Math.sign(p.dy-sum)===Math.sign(p.dy)&&Math.abs(p.dy-sum)<7);
    if(adjust){adjust.dy-=sum;}
    else if(Math.abs(sum)<.53){
      const up=plan.filter(p=>p.type==='flight'&&p.dy>0).reduce((n,p)=>n+p.dy,0);
      const down=-plan.filter(p=>p.type==='flight'&&p.dy<0).reduce((n,p)=>n+p.dy,0);
      if(up>=1&&down>=1&&Math.abs(up-down)<.53){
        for(const p of plan)if(p.type==='flight')p.dy*=(up+down)/(2*(p.dy>0?up:down));
      }
    }
  }
  for(const p of plan){
    // A missing rise is not evidence of a long accessibility ramp. For
    // equipment not animated in this walking scene, estimate a short local
    // stair from the level change; a positively identified ramp stays a ramp.
    const slope=p.edge.ramp?.maxSlope??p.edge.maxSlope;
    if(p.type==='grade'){
      if(Number.isFinite(slope)&&Math.abs(slope)>.001){p.maxSlope=clamp(Math.abs(slope),.005,.085);continue;}
      p.type='flight';
      p.risers=Math.sign(p.dy)*Math.max(1,Math.round(Math.abs(p.dy)/rise));
    }
  }
  return plan;
};

export function makeHallProfile(from={},option={},connection=null){
  const aId=id(from), bId=id(option);
  const aName=from.stop?.name??STATIONS[aId]??'', bName=option.stop?.name??STATIONS[bId]??'';
  const parkA=aId==='place-pktrm'||aName==='Park Street',parkB=bId==='place-pktrm'||bName==='Park Street';
  const linked=(aId&&bId&&aId!==bId)||(aName&&bName&&aName!==bName);
  const span=pairedSpan(connection?.start,connection?.end);
  const surface=!span&&option.access==='surface';
  const park=(parkA||parkB)&&!linked&&!surface;
  const a=describeHallSide(from,parkA), b=describeHallSide(option,parkB);
  const levelA=finite(option.fromLevelIndex,finite(from.levelIndex,park?(a.line==='Red'?-2:-1):0));
  const levelB=finite(option.levelIndex,park?(b.line==='Red'?-2:-1):a.line===b.line?levelA:levelA+1);
  const explicit=option.access==='same-platform'||option.access==='island'||option.access==='along-platform';
  const available=option.pathways??[];
  const streetcarIsland=(side)=>!side.west?'east':side.branch==='B'||side.branch==='D'?'westBD':'westCE';
  const rise=park&&!connection ? .174 : .171,run=.302;
  const porter=aId==='place-portr'&&aId===bId;
  const first=span?connection.start.run.length:connection?.start?.run?.steps?connection.start.run.lead:park?(b.line==='Green'&&!b.west?6.85:5.9):7.15;
  const defaultMiddle=span?.center??(linked?14.5:park?4.65:6.35);
  const finish=span?connection.end.run.length:connection?.end?.run?.steps?connection.end.run.lead:park?(b.line==='Green'&&b.west?7.75:6.4):6.45;
  const oldUnderpass=!surface&&!explicit&&park&&a.line===b.line&&a.line==='Green'&&streetcarIsland(a)!==streetcarIsland(b);
  const vertical=!surface&&!explicit?verticalProfile(available,levelA,levelB,{rise,porter}):[];
  const fallback=(risers)=>({type:'flight',risers,dy:risers*rise,estimated:true,edge:null});
  if(!available.length&&!surface&&!explicit){
    if(levelA!==levelB)vertical.push(fallback((porter?22:21)*Math.sign(levelB-levelA)));
    else if(oldUnderpass)vertical.push(fallback(-10),{type:'level',edge:null,dy:0},fallback(10));
  }
  // Length is compact outside each documented stair, not on the treads.
  // Mode 1 can itself cross a level. Unsupported lifts/escalators use
  // short estimated walking geometry, distinct from archived stair counts.
  let s=0,y=0;
  const pieces=[],flights=[];
  function add(length,dy=0,{edge=null,risers=0,estimated=false,stairReference=null}={}){
    const next={start:s,end:s+length,yA:y,yB:y+dy,count:Math.abs(risers),risers,edge,estimated,stairReference};
    pieces.push(next);
    if(risers)flights.push(next);
    s=next.end;y=next.yB;
  }
  add(first);
  const lastVertical=vertical.findLastIndex(p=>Math.abs(p.dy)>1e-4);
  const firstVertical=vertical.findIndex(p=>Math.abs(p.dy)>1e-4);
  const stairEdges=vertical.filter(p=>p.type==='flight').length;
  for(const [i,p] of vertical.entries()){
    const {edge,dy,type,risers,estimated,stairReference}=p;
    if(type==='flight'){
      if(pieces.at(-1)?.count||Math.abs(pieces.at(-1)?.yB-pieces.at(-1)?.yA)>.01)add(2.15);
      const n=Math.abs(risers), groups=Math.ceil(n/16),direction=Math.sign(risers);
      for(let j=0;j<groups;j++){
        if(j)add(stairEdges===1?defaultMiddle:2.15);
        const count=Math.ceil(n*(j+1)/groups)-Math.ceil(n*j/groups);
        add(count*run,(dy/n)*count,{edge,risers:direction*count,estimated,stairReference});
      }
    }else if(type==='grade'){
      const length=Math.max(flatLength(edge),Math.abs(dy)/(p.maxSlope??.085));
      add(length,dy,{edge,estimated});
    }else if(i>firstVertical&&i<lastVertical){
      const length=edge?flatLength(edge):7.4;
      add(length,0,{edge});
    }
    // The first and last flat approaches are already represented by the
    // adjoining platform walk; do not draw a second copy of those lengths.
  }
  if(!flights.length&&!pieces.some(p=>Math.abs(p.yB-p.yA)>.001))add(defaultMiddle,0,{edge:available.slice().sort((a,b)=>(b.distanceMeters??0)-(a.distanceMeters??0))[0]??null});
  add(finish);
  // The first and last physical flights are shared with a station and
  // can be approached from several routes. Keep those treads *identical*
  // whichever route a person chooses. Correct any small discrepancy in
  // equivalent-level stair counts only on intervening flights instead.
  if(connection&&flights.length){
    const reserved=new Set();
    if(connection.start?.run?.steps)reserved.add(flights[0]);
    if(connection.end?.run?.steps)reserved.add(flights.at(-1));
    const count=flights.reduce((n,f)=>n+(reserved.has(f)?0:f.count),0);
    const corrected=flights.reduce((z,f)=>z+(reserved.has(f)?f.risers*rise-(f.yB-f.yA):0),0);
    if(Math.abs(corrected)<.00001||count>0&&Math.abs(corrected/count)<.028||!count&&levelA!==levelB){
      y=0;
      for(const piece of pieces){
        const dy=reserved.has(piece)?piece.risers*rise:
         piece.yB-piece.yA-(count?corrected*piece.count/count:0);
        piece.yA=y;y+=dy;piece.yB=y;
      }
    }
  }
  const limit=s,shift=Math.max(0,-y),yA=shift,yB=y+shift;
  const k0=flights[0]?.start??first,k1=flights[0]?.end??first;
  const k3=flights.at(-1)?.end??(limit-finish),k2=flights[1]?.start??k3;
  const n1=flights[0]?.count??0,n2=flights[1]?.count??0;
  const breaks=[0,...pieces.map(p=>p.end)];
  const dip=!surface&&!explicit&&Math.abs(yB-yA)<.01&&pieces.some(p=>p.yB<-.20);
  const change=pieces.some(p=>Math.abs(p.yB-p.yA)>1e-4);
  const bend=(park&&b.line==='Green'&&!b.west?-1:1)*(linked?1.65:1.12);
  // Only curve on a level middle landing, not across the tread edges.
  const flatMid=pieces.slice(1,-1).filter(p=>p.count===0&&Math.abs(p.yB-p.yA)<.001)
    .sort((x,y)=>(y.end-y.start)-(x.end-x.start))[0];
  const threshold=Math.max(1.55,(connection?.end?.run?.length??0)+.82);
  const tailStart=limit-finish+.45,tailLength=Math.max(.01,finish-threshold);
  const bendStart=flatMid?.start??tailStart;
  const bendEnd=flatMid?.end??(tailStart+tailLength);
  const middle=Math.max(.2,bendEnd-bendStart);
  const lateralTurns=span?[]:(flatMid?
    [[bendStart,middle,Math.sign(bend)*Math.min(Math.abs(bend),middle*.216)],
      [tailStart,tailLength,.27*bend]]:
    [[tailStart,tailLength,Math.sign(bend)*Math.min(1.27*Math.abs(bend),tailLength*.216)]]).filter(t=>t[1]>.4);
  const floor=(at)=>{
    const s=finite(at,0);
    const p=s<=0?pieces[0]:pieces.find(p=>s<=p.end)??pieces.at(-1);
    return shift+p.yA+(p.yB-p.yA)*clamp((s-p.start)/(p.end-p.start));
  };
  // Smooth the walking eye while the renderer builds the discrete treads.
  const eye=(s)=>(floor(s-.16)+2*floor(s)+floor(s+.16))*.25+EYE;
  function axes(s){
    let x=0,dx=0;
    for(const [start,length,turn] of lateralTurns){
      const t=clamp((s-start)/length);x+=turn*ease(t);
      dx+=turn*6*t*(1-t)/length;
    }
    const l=Math.hypot(1,dx);
    return {x,dx,rx:1/l,rz:dx/l};
  }
  const hallWidth=(s)=>{
    if(s<k0&&k0>2.25)return 1.35+1.18*(1-ease((s-1.75)/(k0-2.25)));
    if(s>k3&&finish>1.82)return 1.35+.99*ease((s-k3-.38)/(finish-1.82));
    return 1.35+(linked?.48:.21)*(1-Math.pow(Math.abs(clamp((s-bendStart)/middle)*2-1),2));
  };
  const headroom=(s)=>s<k0&&k0>2?2.61+.72*(1-ease((s-1.25)/(k0-2))):s>k3&&finish>1.8?2.61+.46*ease((s-k3-.4)/(finish-1.8)):2.61;
  const stairAt=(s)=>flights.some(f=>s>=f.start&&s<f.end);
  const table=[{s:0,d:0}];let length=0,oldX=0,oldY=yA;
  const sampleCount=Math.ceil(limit/.05),ds=limit/sampleCount;
  for(let i=1;i<=sampleCount;i++){
    const s=i*ds,x=axes(s).x,y=floor(s);length+=Math.hypot(x-oldX,y-oldY,ds);oldX=x;oldY=y;
    table.push({s,d:length});
  }
  function at(t){
    const d=clamp(finite(t,0))*length;let lo=0,hi=table.length-1;
    while(hi-lo>1){const m=(lo+hi)>>1;if(table[m].d>d)hi=m;else lo=m;}
    return table[lo].s+(table[hi].s-table[lo].s)*(d-table[lo].d)/(table[hi].d-table[lo].d);
  }
  // Accept only a straight common segment in the right direction.
  const join=(q,end)=>{
    const r=q?.run;
    if(!r)return 0;
    const s=end?limit-r.length:r.length;
    const height=floor(s)-(end?yB:yA);
    const cross=axes(s).x-axes(end?limit:0).x;
    if(Math.abs(cross)>.001||Math.abs(height-r.rise)>.002)return 0;
    return r.length;
  };
  const cutStart=join(connection?.start,false),cutEnd=join(connection?.end,true);
  const apron=!!(surface&&connection?.start&&connection.end&&!change);
  return {span,apron,cutStart,cutEnd,a,b,park,linked,surface,dip,aId,bId,length,limit,n1,n2,k0,k1,k2,k3,breaks,change,yA,yB,
    flights,pieces,floor,eye,axes,hallWidth,headroom,stairAt,at};
}
