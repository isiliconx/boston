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

export function makeHallProfile(from={},option={}){
  const aId=id(from), bId=id(option);
  const aName=from.stop?.name??STATIONS[aId]??'', bName=option.stop?.name??STATIONS[bId]??'';
  const parkA=aId==='place-pktrm'||aName==='Park Street',parkB=bId==='place-pktrm'||bName==='Park Street';
  const linked=(aId&&bId&&aId!==bId)||(aName&&bName&&aName!==bName);
  const surface=option.access==='surface';
  const park=(parkA||parkB)&&!linked&&!surface;
  const a=describeHallSide(from,parkA), b=describeHallSide(option,parkB);
  const levelA=finite(option.fromLevelIndex,finite(from.levelIndex,park?(a.line==='Red'?-2:-1):0));
  const levelB=finite(option.levelIndex,park?(b.line==='Red'?-2:-1):a.line===b.line?levelA:levelA+1);
  const levelDiff=surface?0:clamp(levelB-levelA,-1,1);
  const rawCount=option.pathways?.reduce((sum,e)=>sum+Math.abs(e.stairCount??0),0)??0;
  const stairs=Math.round(clamp(rawCount||21,16,26));
  const explicit=option.access==='same-platform'||option.access==='island';
  const passage=linked||option.access==='passage'&&(option.pathways??[]).some(e=>Math.abs(e.stairCount??0)>0);
  const streetcarIsland=(s)=>!s.west?'east':s.branch==='B'||s.branch==='D'?'westBD':'westCE';
  const dip=!surface&&!levelDiff&&!explicit&&(park&&a.line===b.line&&a.line==='Green'&&streetcarIsland(a)!==streetcarIsland(b)||passage);
  const rise=.174,run=.302;
  const first=park?(b.line==='Green'&&!b.west?6.85:5.9):7.15;
  const middle=linked?14.5:dip?7.4:park?4.65:6.35;
  const finish=park?(b.line==='Green'&&b.west?7.75:6.4):6.45;
  const n1=dip?10:Math.ceil(stairs/2),n2=dip?10:stairs-n1;
  const yA=levelDiff<0?stairs*rise:0, yB=levelDiff>0?stairs*rise:0, yMid=dip?-n1*rise:levelDiff?yA+Math.sign(levelDiff)*n1*rise:0;
  const change=Boolean(levelDiff||dip), k0=first,k1=k0+(change?n1*run:0),k2=k1+middle,k3=k2+(change?n2*run:0),limit=k3+finish;
  const breaks=change?[0,k0,k1,k2,k3,limit]:[0,k1,k2,limit];
  const bend=(park&&b.line==='Green'&&!b.west?-1:1)*(linked?1.65:1.12);
  const floor=(s)=>{
    s=finite(s,0);
    if(s<k0)return yA;
    if(s<k1)return yA+(yMid-yA)*((s-k0)/(k1-k0));
    if(s<k2)return yMid;
    if(s<k3)return yMid+(yB-yMid)*((s-k2)/(k3-k2));
    return yB;
  };
  // Smooth the walking eye around the two end risers. The staircase
  // itself is built with discrete 174 mm risers.
  const eye=(s)=>(floor(s-.16)+2*floor(s)+floor(s+.16))*.25+EYE;
  function axes(s){
    const t=clamp((s-k1)/middle),t2=clamp((s-k3+.6)/finish),x=bend*(ease(t)+.27*ease(t2));
    const dx=bend*(6*t*(1-t)/middle+.27*6*t2*(1-t2)/finish);
    const l=Math.hypot(1,dx);
    return {x,dx,rx:1/l,rz:dx/l};
  }
  const hallWidth=(s)=>{
    if(s<k0)return 1.35+1.18*(1-ease((s-1.75)/(k0-2.25)));
    if(s>k3)return 1.35+.99*ease((s-k3-.38)/(finish-1.82));
    return 1.35+(linked?.48:.21)*(1-Math.pow(Math.abs(clamp((s-k1)/middle)*2-1),2));
  };
  const headroom=(s)=>s<k0?2.61+.72*(1-ease((s-1.25)/(k0-2))):s>k3?2.61+.46*ease((s-k3-.4)/(finish-1.8)):2.61;
  const stairAt=(s)=>(s>=k0&&s<k1)||(s>=k2&&s<k3);
  const table=[{s:0,d:0}];let length=0,oldX=0,oldY=yA;
  const sampleCount=Math.ceil(limit/.05);
  const ds=limit/sampleCount;
  for(let i=1;i<=sampleCount;i++){
    const s=i*ds,x=axes(s).x,y=floor(s);length+=Math.hypot(x-oldX,y-oldY,ds);oldX=x;oldY=y;
    table.push({s,d:length});
  }
  function at(t){
    const d=clamp(finite(t,0))*length;let lo=0,hi=table.length-1;
    while(hi-lo>1){const m=(lo+hi)>>1;if(table[m].d>d)hi=m;else lo=m;}
    return table[lo].s+(table[hi].s-table[lo].s)*(d-table[lo].d)/(table[hi].d-table[lo].d);
  }
  return {a,b,park,linked,surface,dip,aId,bId,length,limit,n1,n2,k0,k1,k2,k3,breaks,change,yA,yB,floor,eye,axes,hallWidth,headroom,stairAt,at};
}
