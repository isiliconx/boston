import {LIVE_BOARDING_MAX_AGE} from './platform-service.js';

const glyphs={
 A:'0E11111F111111', B:'1E11111E11111E', C:'0E11101010110E', D:'1E11111111111E', E:'1F10101E10101F', F:'1F10101E101010',
 G:'0E11101711110E', H:'1111111F111111', I:'0E04040404040E', J:'0702020212120C', K:'11121418141211', L:'1010101010101F',
 M:'111B1515111111', N:'11191915131311', O:'0E11111111110E', P:'1E11111E101010', Q:'0E11111115120D', R:'1E11111E141211',
 S:'0F10100E01011E', T:'1F040404040404', U:'1111111111110E', V:'11111111110A04', W:'1111111515150A', X:'11110A040A1111',
 Y:'11110A04040404', Z:'1F01020408101F',
 0:'0E11131519110E',1:'040C040404040E',2:'0E11010204081F',3:'1E01010E01011E',4:'02060A121F0202',
 5:'1F10101E01011E',6:'0608101E11110E',7:'1F010204080808',8:'0E11110E11110E',9:'0E11110F01020C',
 '-':'0000001F000000','+':'0004041F040400','/':'01020204080810','?':'0E110204040004','<':'02040810080402','>':'08040201020408',
 '.':'00000000000C0C','·':'0000040E040000',':':'000C0C000C0C00','&':'0C12140C15120D',"'":'0C0C0800000000',
 ' ':'00000000000000',
};
const grid=Object.fromEntries(Object.entries(glyphs).map(([k,v])=>[k,v.match(/../g).map(s=>parseInt(s,16))]));
const plain=v=>String(v??'').normalize('NFKD').toUpperCase().replace(/\p{Diacritic}/gu,'').replace(/’/g,"'").replace(/[–—]/g,'-');
const lineLabel=route=>route==='Mattapan'?'MATTAPAN TROLLEY':route?.startsWith('Green-')?'GREEN '+route.slice(-1):plain(route)+' LINE';
const ETA_CAP=60;
const concise=v=>v==='GOVERNMENT CENTER'?'GOVERNMENT CTR':v;
const onlyLive=(v,now)=>v&&!v.manual&&!v.isScheduled&&Number.isFinite(v.updated)&&Number.isFinite(now)&&
  v.updated<=now+30&&now-v.updated<LIVE_BOARDING_MAX_AGE;
function etaLabel(seconds,origin){
  if(!Number.isFinite(seconds)||seconds<0)return '';
  // The visual arrival threshold is shorter than the spoken approach lead.
  if(seconds<=30&&!origin)return 'ARR';
  const minutes=Math.max(1,Math.round(seconds/60));
  return minutes>ETA_CAP?'60+ MIN':minutes+' MIN';
}

export function platformDisplayRows({station,path,info,mode,now}={}){
  const name=plain(station?.name);
  const route=path?.route,head=plain(path?.headsign);
  const routeLine=lineLabel(route);
  const base={label:name||routeLine,status:'',source:head?routeLine+' · TO '+head:routeLine};
  if(!info)return base;
  if(info.canWait===false)return {...base,status:'',source:'TERMINUS · NO ONWARD TRAIN'};
  // A cached/synthetic timetable candidate cannot be shown as live even if
  // the map changed sources while the passenger stayed on the platform.
  mode=mode??info.mode;
  if(mode!=='live'&&mode!=='schedule')return base;
  const isLive=mode==='live',prefix=isLive?'LIVE EST':'SIM TIMETABLE';
  const same=info.mode===mode&&info.stop&&station&&info.stop.id===station.id&&
    info.next?.direction===path?.direction&&info.next?.id===info.vehicle?.id;
  const v=info.vehicle;
  const credible=same&&(isLive?onlyLive(v,now):v?.isScheduled===true&&!v.manual);
  if(info.phase==='untracked'||!credible){
    return {...base,source:(isLive?'LIVE · NO FRESH REPORT':'SIM · NO SCHEDULED TRAIN')};
  }
  const to=concise(plain(info.next.headsign||info.path?.headsign||v.headsign)||head);
  const matchLine=lineLabel(info.path?.route||v.route||route);
  const status=info.phase==='departing'?'LEAVING':info.phase==='boarding'
    ?info.canBoard?'BRD':'AT STN':etaLabel(info.next.eta??info.eta,info.stopIndex===0);
  return {label:to||name,status,source:prefix+' · '+matchLine};
}

function write(ctx,raw,x,y,available,wantedPitch=5.42,brightness='main'){
  const str=plain(raw).replace(/[^A-Z0-9'+&<>?./: ·\-]/g,' ');
  const pitchX=Math.min(wantedPitch,available/(Math.max(1,str.length)*6));
  if(!str.length||pitchX<=1)return;
  const pitchY=brightness==='main'?8.1:6.5;
  const rw=Math.min(pitchX*.76,pitchY*.79),rh=pitchY*.68;
  ctx.fillStyle=brightness==='main'?'#e5a448':'#c38437';
  const unlit='#21180b',lit=ctx.fillStyle;
  for(let i=0;i<str.length;i++){
    const data=grid[str[i]]||grid[' '],l=x+i*6*pitchX;
    for(let r=0;r<7;r++)for(let col=0;col<5;col++){
      const px=l+col*pitchX,py=y+r*pitchY;
      const on=Boolean(data[r]&(1<<(4-col)));
      ctx.fillStyle=on?lit:unlit;
      ctx.fillRect(px,py,rw,rh);
      if(on){
        ctx.fillStyle=brightness==='main'?'#ffcc75':'#e3a957';
        ctx.fillRect(px+rw*.19,py+rh*.13,rw*.60,rh*.54);
      }
    }
  }
}
function paint(mat,rows){
  const canvas=mat.map?.image;
  const ctx=canvas?.getContext?.('2d');
  if(!ctx)return;
  const w=canvas.width,h=canvas.height;
  ctx.save();
  ctx.scale(w/880,h/160);
  const bg=ctx.createLinearGradient(0,0,0,160);
  bg.addColorStop(0,'#282623');bg.addColorStop(.51,'#110f0e');bg.addColorStop(1,'#23221e');
  ctx.fillStyle=bg;ctx.fillRect(0,0,880,160);
  ctx.fillStyle='#14100a';ctx.fillRect(8,9,864,142);
  ctx.strokeStyle='#4a4030';ctx.lineWidth=1;ctx.strokeRect(8.5,9.5,863,141);
  ctx.fillStyle='#2b1d0c';ctx.fillRect(19,88,842,1);
  const rx=rows.status?865-rows.status.length*6*5.8:865;
  const end=rx-18;
  write(ctx,rows.label,38,24,end-38,7.25,'main');
  if(rows.status)write(ctx,rows.status,rx,24,862-rx,5.8,'main');
  write(ctx,rows.source,38,101,816,4.97,'sub');
  ctx.restore();
  mat.map.needsUpdate=true;
  if(mat.emissiveMap&&mat.emissiveMap!==mat.map)mat.emissiveMap.needsUpdate=true;
}
function pickStation(scene,station,path){
  let best=null,delta=.7;
  for(const obj of scene.children){
    const o=obj.userData?.station;
    if(!o||o.route!==path.route)continue;
    if(station.id?station.id!==o.id:station.name!==o.name)continue;
    const d=Math.abs(o.d-station.d);
    if(d<delta){delta=d;best=obj;}
  }
  return best;
}

export function createPlatformSigns({scene,run,quality}={}){
  let group=null,materials=[],state=null,looked=-Infinity,previous=null;
  const memo=new WeakMap();
  const draw=(rows)=>{
    const key=JSON.stringify(rows);
    for(const mat of materials){
      if(memo.get(mat)===key)continue;
      paint(mat,rows);memo.set(mat,key);
    }
    if(group)group.userData.platformDisplayRows=rows; // developer diagnostics, not a new mesh
  };
  function leave(){
    if(group?.parent&&state)draw(platformDisplayRows({station:state,path:run.path}));
    group=null;materials=[];state=null;previous=null;looked=-Infinity;
  }
  function update({station,navigation,eye,info=null,time=0,mode,now=Date.now()/1000}={}){
    if(!station||!Number.isFinite(station.d)||!run?.path){leave();return;}
    if(group&&(!group.parent||station!==state)){leave();}
    if(!group&&(previous!==station||time-looked>.40||time<looked)){
      previous=station;looked=time;
      group=pickStation(scene,station,run.path);
      if(group){
        state=station;
        const active=new Set();
        group.traverse(m=>{
          if(m.material?.userData?.platformDisplay?.opposite===false&&m.material.map?.isTexture)
            active.add(m.material);
        });
        materials=[...active];
      }
    }
    if(group&&materials.length)draw(platformDisplayRows({station,path:run.path,info,mode,now}));
  }
  return {update,dispose:leave};
}

export {paint as paintPlatformDisplay};
