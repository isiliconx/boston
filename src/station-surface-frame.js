import {DoubleSide} from 'three';
import {glow,surface,textureSign,transparentGlass} from './station-materials.js';

const DS={side:DoubleSide};
const keyOf=s=>s.toLowerCase().replace(/[^a-z]/g,'');
const item=(form,label,detail,steel,tone,at,extra={})=>({form,label,detail,steel,tone,at,...extra});
// Backdrop cues follow public visual references. These describe materials
// and recognizable silhouette, not new entrances or a data-driven detour.
export const SURFACE_STATION_FRAME=Object.freeze({
  jfkumas:item('glassSpan','JFK / UMASS','COLUMBIA ROAD · COMMUTER RAIL','#657477','#8f3538',.76,{wide:1.14}),
  northquincy:item('trussSpan','NORTH QUINCY','WEST SQUANTUM STREET · BUSES','#47778e','#a74143',.79,{grid:true}),
  wollaston:item('vestibule','WOLLASTON','NEWPORT AVENUE','#aab5b5','#a23e49',.65,{clad:'steel',slope:.42,shift:.85}),
  quincycenter:item('slab','QUINCY CENTER','HANCOCK STREET · COMMUTER RAIL','#777c75','#9a3b48',.55,{slabLength:18,clad:'brick'}),
  quincyadams:item('garage','QUINCY ADAMS','BRAINTREE LOBBY · INDEPENDENCE AVE','#918b7d','#a03b45',.56,{slabLength:19.4,clad:'brick'}),
  braintree:item('terminal','BRAINTREE','BUSES · PARKING · COMMUTER RAIL','#e0dbcd','#9a3f46',.65,{clad:'brick',redFrame:true}),
  savinhill:item('glassSpan','SAVIN HILL','SAVIN HILL AVENUE','#7d8f92','#a34543',.80,{wide:.90,screen:'corrugated'}),
  fieldscorner:item('vestibule','FIELDS CORNER','CHARLES STREET · BUSES','#aaaeb0','#a54249',.73,{clad:'steel',slope:.78,screen:'glass'}),
  oakgrove:item('glassSpan','OAK GROVE','WASHINGTON STREET · BANKS PLACE','#7a887e','#ab5b34',.81,{wide:.92,screen:'concrete'}),
  maldencenter:item('pavilion','MALDEN CENTER','PLEASANT STREET · COMMUTER RAIL','#817d72','#a35634',.68,{clad:'concrete',slabLength:5.0}),
  wellington:item('slab','WELLINGTON','MYSTIC VALLEY PARKWAY · BUSWAY','#86938d','#a55c38',.59,{slabLength:11.7,clad:'concrete'}),
  sullivansquare:item('slab','SULLIVAN SQUARE','CAMBRIDGE STREET · BUSWAY','#858c88','#a6512f',.68,{slabLength:9.3,screen:'corrugated',brace:true}),
  communitycollege:item('pavilion','COMMUNITY COLLEGE','AUSTIN STREET · BUNKER HILL','#889e98','#a96036',.70,{clad:'concrete',slabLength:4.4,screen:'corrugated'}),
  massachusettsavenue:item('trench','MASSACHUSETTS AVE','MASSACHUSETTS AVENUE','#919b95','#a86139',.75,{cut:2.55,roof:'arch',clad:'concrete'}),
  ruggles:item('ribHall','RUGGLES','BUSWAY · COMMUTER RAIL','#cbc9bd','#9e5c41',.61,{cut:2.30,clad:'concrete'}),
  roxburycrossing:item('trench','ROXBURY CROSSING','TREMONT STREET','#d3d6cd','#a85634',.78,{cut:2.20,roof:'arch',clad:'brick'}),
  greenstreet:item('trench','GREEN STREET','GREEN STREET · SOUTHWEST CORRIDOR','#747d72','#a45931',.61,{cut:1.86,roof:'arch',clad:'brick'}),
  riverside:item('yard','RIVERSIDE','GROVE STREET · BUSWAY','#829088','#466f57',.71,{clad:'concrete'}),
  wonderland:item('terminal','WONDERLAND','PLAZA · REVERE BEACH','#8d9da1','#386783',.76,{clad:'steel',screen:'glass',gabled:true}),
  revereBeach:item('trench','REVERE BEACH','SHIRLEY AVENUE · BEACH','#5f806b','#386a8f',.75,{cut:2.96,roof:'span',clad:'concrete'}),
  beachmont:item('tower','BEACHMONT','WINTHROP AVENUE','#5591ad','#32738f',.68,{grid:true,screen:'glass'}),
  suffolkdowns:item('trussSpan','SUFFOLK DOWNS','WALDEMAR AVENUE','#4f7790','#436a8d',.71,{wide:.91,screen:'corrugated'}),
  orientheights:item('glassSpan','ORIENT HEIGHTS','SARATOGA STREET','#adbabc','#39748e',.69,{wide:1.19,screen:'glass'}),
  woodisland:item('vestibule','WOOD ISLAND','BENNINGTON STREET · BUSWAY','#546f7f','#386982',.69,
    {slope:.36,clad:'brick',roof:'span'}),
  ashmont:item('terminal','ASHMONT / PEABODY SQ.','MATTAPAN TROLLEY · BUSWAY','#677e85','#9c474b',.65,
    {clad:'steel',screen:'glass',gabled:true}),
  newtoncentre:item('depot','NEWTON CENTRE','UNION STREET','#685249','#416b4f',.53,{cut:1.82,timber:true}),
  newtonhighlands:item('depot','NEWTON HIGHLANDS','LINCOLN STREET','#5f554b','#417858',.68,{cut:1.40,timber:false}),
  fenway:item('trench','FENWAY','PARK DRIVE · LANDMARK CENTER','#527463','#3c6652',.76,{cut:1.82,roof:'roadSpan',clad:'concrete'}),
  longwood:item('trail','LONGWOOD','CHAPEL STREET · LONGWOOD AVE','#596a57','#436b57',.58,{pathWidth:1.32,railStyle:'timber'}),
  brooklinevillage:item('pavilion','BROOKLINE VILLAGE','STATION STREET','#685448','#48694e',.58,{clad:'brick',timber:true,screen:'glass'}),
  brooklinehills:item('trench','BROOKLINE HILLS','TAPPAN STREET · HIGH SCHOOL','#8b9996','#477759',.69,{cut:2.10,roof:'arch',clad:'concrete'}),
  beaconsfield:item('ramp','BEACONSFIELD','BEACONSFIELD ROAD · DEAN ROAD','#5a6860','#427359',.55,{pathWidth:1.18,run:12.8,rise:.94,railStyle:'black'}),
  reservoir:item('yard','RESERVOIR','CHESTNUT HILL AVE · BUSWAY','#748180','#416b53',.72,{clad:'brick',roof:'arch'}),
  chestnuthill:item('ramp','CHESTNUT HILL','HAMMOND STREET','#727b72','#416957',.69,{pathWidth:1.23,run:14.10,rise:1.32,railStyle:'silver'}),
  eliot:item('ramp','ELIOT','LINCOLN STREET · BOYLSTON STREET','#677c6c','#477558',.72,{pathWidth:1.31,run:18.8,rise:1.63,railStyle:'black'}),
  waban:item('ramp','WABAN','BEACON STREET · WYMAN STREET','#78816f','#477657',.43,{pathWidth:1.29,run:9.7,rise:.63,railStyle:'timber'}),
  woodland:item('vestibule','WOODLAND','WASHINGTON STREET · PARKING','#5f6f67','#46805a',.64,{clad:'brick',screen:'glass',slope:.28}),
  unionsquare:item('terminal','UNION SQUARE','PROSPECT STREET','#576765','#43765b',.71,{clad:'steel',screen:'glass',slope:.46}),
  eastsomerville:item('trail','EAST SOMERVILLE','COMMUNITY PATH · WASHINGTON STREET','#6c8078','#4d765f',.58,
    {pathWidth:2.73,railStyle:'led',stripe:true}),
  gilmansquare:item('tower','GILMAN SQUARE','MEDFORD STREET · SCHOOL STREET','#657c7d','#49775b',.70,
    {screen:'glass',stairs:true}),
  magounsquare:item('glassSpan','MAGOUN SQUARE','LOWELL STREET · COMMUNITY PATH','#73817d','#467458',.68,
    {wide:.88,screen:'corrugated'}),
  ballsquare:item('tower','BALL SQUARE','BROADWAY · BOSTON AVENUE','#86958c','#407355',.68,
    {screen:'glass',grid:true}),
  medfordtufts:item('glassSpan','MEDFORD / TUFTS','COLLEGE AVENUE · BOSTON AVENUE','#566b69','#477759',.79,
    {wide:1.11,screen:'glass'}),
  scienceparkwestend:item('viaductLift','SCIENCE PARK / WEST END','ELEVATORS · CHARLES STREET','#496658','#43644e',.62),
  lechmere:item('tower','LECHMERE','NORTH FIRST ST · CAMBRIDGE ST','#7d8f8f','#4f7a63',.54,{screen:'glass',tall:true}),
  cedargrove:item('trail','CEDAR GROVE','MILTON STREET','#586c50','#a14b36',.55,{pathWidth:1.10,railStyle:'timber'}),
  butler:item('trail','BUTLER','BUTLER STREET · NEPONSET TRAIL','#707c6d','#a1563d',.53,{pathWidth:1.86,railStyle:'wire'}),
  milton:item('ramp','MILTON','ADAMS STREET','#8a7860','#9f4f38',.57,{pathWidth:1.08,run:9.8,rise:.71,railStyle:'timber',cut:.53}),
  centralavenue:item('crossing','CENTRAL AVENUE','CENTRAL AVENUE','#7b7d69','#a3563e',.68,{railStyle:'black'}),
  valleyroad:item('ramp','VALLEY ROAD','VALLEY ROAD','#7b705c','#a04e3c',.63,{pathWidth:1.07,run:7.35,rise:1.39,railStyle:'timber',cut:1.41,steps:true}),
  capenstreet:item('crossing','CAPEN STREET','CAPEN STREET','#6e7767','#a44f3a',.60,{railStyle:'wire',timber:true}),
  mattapan:item('yard','MATTAPAN','MATTAPAN SQUARE · BUSWAY','#887465','#a75336',.63,{clad:'brick',timber:true}),
});
const alias={reverebeach:'revereBeach',jfk:'jfkumas',jfkumass:'jfkumas'};
export const surfaceStationFrame=(route,stop)=>{
  const k=keyOf(stop.name);
  return k==='ashmont'&&route!=='Red'?null:SURFACE_STATION_FRAME[alias[k]??k]??null;
};

function fascia(record){
  return textureSign(940,152,(c,w,h)=>{
    c.fillStyle='#3b4543';c.fillRect(0,0,w,h);
    c.fillStyle='#f2eee4';c.fillRect(6,6,w-12,h-12);
    c.fillStyle=record.tone;c.fillRect(7,7,w-14,81);
    c.fillStyle='#fff';c.font='bold 60px Arial';c.textBaseline='middle';c.fillText(record.label,30,48,w-60);
    c.fillStyle='#26312e';c.font='bold 31px Arial';c.fillText(record.detail,30,118,w-60);
  },.11,{userData:{surfaceArchitecture:record.form,title:record.label}});
}

// Return rail-local bounds of the full visible platform and opposite track,
// not the set of navigable standing points. All new posts/towers are farther
// out than these bounds and spans cross it above the contact wire.
export function surfaceFrameExtents(decks,d,spacing){
  const x=decks.flatMap(deck=>[deck.edge(d,spacing),deck.back(d,spacing)]);
  return [Math.min(-spacing-2.94,...x),Math.max(2.94,...x)];
}

function buildSpan(b,p,record,decks,d,kind,quality){
  const s=b.frameAt(d).spacing??4.35,[a,z]=surfaceFrameExtents(decks,d,s);
  const left=a-1.30,right=z+1.30,x=(left+right)*.5,w=right-left;
  const lift=Math.max(record.brace?7.89:6.76,(p.roof??4.6)+.58),spanH=kind==='slab'?1.69:2.53;
  const wide=kind==='slab'?(record.slabLength??13):2.80*(record.wide??1);
  const steel=surface('steel',record.steel,.062),concrete=surface('concrete','#999587',.053);
  const cladding=surface(record.clad??'concrete',record.clad==='brick'?'#976c53':'#9ca29b',.056);
  const glass=transparentGlass('#8ea7a1'), trim=surface('steel','#c4c8bf',.039);
  if(kind!=='slab'){
    for(const s of [-1,1])b.box(glass,x,lift+spanH*.58,d+s*wide*.48,w,spanH*.83,.044);
  }else b.box(concrete,x,lift+spanH*.51,d,w,spanH,wide);
  b.box(kind==='slab'?concrete:steel,x,lift-.122,d,w+.19,.243,wide+.12);
  b.box(kind==='slab'?concrete:steel,x,lift+spanH,d,w+.36,.19,wide+.36);
  if(kind==='slab'&&record.brace)
    for(const f of [-1,1])b.rod(trim,[x+f*w*.14,lift-.23,d],[x+f*w*.45,lift-1.48,d],.232);
  for(const [side,tower] of [[-1,left],[1,right]]){
    const width=kind==='slab'?1.18:1.91;
    b.box(cladding,tower+side*width*.24,(lift-3.4)*.5,d,width,lift+3.74,wide+.08);
    b.box(steel,tower+side*width*.24,lift+.14,d,width+.09,.19,wide+.16);
    if(kind!=='slab')for(const k of [-1,0,1])b.box(trim,tower-side*width*.11,lift*.44,d+k*wide*.36,.17,lift*.64,.078);
  }
  if(kind!=='slab'){
    const n=Math.max(5,Math.ceil(w/1.72));
    for(let i=0;i<=n;i++){
      const t=i/n,xx=left+t*w;
      for(const sign of [-1,1]){
        const depth=d+sign*wide*.49;
        b.box(steel,xx,lift+spanH*.49,depth,.079,spanH+.11,.056);
        if(kind==='trussSpan'&&i<n)b.rod(steel,[xx,lift+.12,depth],[xx+w/n,lift+spanH-.12,depth],.094);
        if(record.grid)b.box(trim,xx,lift+spanH*.52,depth+sign*.026,.106,.059,.069);
      }
    }
    for(const sign of [-1,1])b.box(trim,x,lift+spanH*.46,d+sign*wide*.50,w,.067,.041);
    if(quality!=='low')b.box(glow('#e6f0e9',.69),x,lift+spanH-.17,d,w*.90,.03,.092);
  }
  b.sign(fascia(record),x,lift+.18,d-wide*.50-.071,Math.min(5.45,w*.55),.71,0);
}

function buildTrench(b,record,decks,begin,end,y){
  const concrete=surface(record.clad==='brick'?'brick':'concrete',record.clad==='brick'?'#887460':'#939b91',.035,DS);
  const coping=surface('concrete','#adb0a5',.042,DS),post=surface('steel',record.steel,.043);
  for(const side of [-1,1]){
    const at=(d,s)=>surfaceFrameExtents(decks,d,s)[side===1?1:0]+side*.72;
    b.strip(begin-7,end+7,[(d,s)=>[at(d,s),y-2.15],(d,s)=>[at(d,s)+side*.19,y+record.cut]],concrete,{tileU:2.13,tileD:4.70});
    b.strip(begin-7,end+7,[(d,s)=>[at(d,s)+side*.14,y+record.cut],(d,s)=>[at(d,s)+side*.56,y+record.cut+.034]],coping);
    for(let d=begin-6.6;d<end+6.4;d+=4.57){
      const s=b.frameAt(d).spacing??4.35,x=at(d,s)+side*.10;
      b.box(coping,x,y+record.cut*.23,d,.24,record.cut+1.80,.29);
      b.box(post,x+side*.28,y+record.cut+.46,d,.055,.92,.067);
    }
    for(const h of [.42,.87])b.strip(begin-7,end+7,[(d,s)=>[at(d,s)+side*.38,y+record.cut+h-.025],
      (d,s)=>[at(d,s)+side*.38,y+record.cut+h+.024]],post);
  }
}

function buildFacade(b,p,record,decks,d,y,quality){
  const s=b.frameAt(d).spacing??4.35,ext=surfaceFrameExtents(decks,d,s);
  const side=1,wall=ext[1]+1.02,depth=record.form==='depot'?5.75:record.form==='tower'?2.83:3.60;
  const wide=record.form==='depot'?(record.timber?13.8:11.6):record.form==='pavilion'?7.1:6.6;
  const top=record.form==='tower'?(record.tall?10.5:8.70):record.form==='depot'?4.88:4.06;
  const x=wall+depth*.5,stone=record.form==='depot'?'tunnelblock':record.clad??'concrete';
  const mat=surface(stone,record.form==='depot'?'#89806e':'#a09f92',.036);
  const frame=surface('steel',record.redFrame?record.tone:record.steel,.055),
    steel=surface('steel','#b7bdb5',.040);
  const pane=transparentGlass(record.form==='depot'?'#67817a':'#96b5b2');
  const voided=surface('plain','#485652',.048);
  b.box(mat,x,top*.5-.64,d,depth,top+1.30,wide);
  const face=wall-.017,span=wide*.81,height=record.form==='tower'?5.12:record.form==='depot'?2.04:2.36;
  const skirt=record.form==='depot'?1.11:record.form==='tower'?1.42:.93;
  b.box(voided,face,skirt+height*.5,d,.036,height+.05,span+.045);
  b.box(pane,face-.028,skirt+height*.5,d,.038,height,span);
  for(let i=0;i<=Math.floor(span/.87);i++){
    const z=d-span*.5+i*span/Math.floor(span/.87);
    b.box(frame,face-.065,skirt+height*.5,z,.093,height+.10,.071);
  }
  for(const k of [0,.5,1])b.box(steel,face-.067,skirt+height*k,d,.084,.044,span+.07);
  const peak=record.form==='depot'?1.39:record.gabled?.59:record.slope??.07;
  b.strip(d-wide*.52,d+wide*.52,[[wall-.56,top],[x,top+peak],[wall+depth+.28,top+(record.slope??0)*.19]],
    surface(record.timber?'timber':'steel',record.steel,.046,DS),{tileU:1.37,tileD:4.6});
  for(const q of [-1,1]){
    const at=d+q*wide*.501;
    b.plate(at,[[wall-.45,top-.08],[wall+depth+.21,top-.08],[x,top+peak]],null,mat);
  }
  if(record.form==='tower'&&record.label==='BEACHMONT'){
    const wt=wide*.28,rr=1.42;
    b.cyl(pane,x+.19,top*.52,d+wt,rr*2.03,top+.42,rr*2.03);
    for(let j=0;j<10;j++){
      const a=j*Math.PI*.2;
      b.cyl(frame,x+.19+rr*Math.cos(a),top*.52,d+wt+rr*Math.sin(a),.082,top+.33);
    }
    b.cyl(steel,x+.19,top*1.006,d+wt,rr*2.09,.116);
  }else if(record.form==='tower'){
    // GLX towers are boxy steel and glass, not Beachmont's glazed cylinder.
    const slab=surface('concrete','#9d9f94',.042);
    const z=d+wide*.35;
    b.box(pane,x+.16,top*.55,z,depth*.72,top*.85,wide*.28);
    for(const f of [-1,1]){
      for(const k of [0,.34,.69,1])b.box(steel,x+f*depth*.365,top*k,z,.09,.126,wide*.317);
      for(const k of [-.14,.14])b.box(frame,x+f*depth*.36,top*.50,z+k*wide,.085,top,.083);
    }
    b.box(frame,x+.14,top+.024,z,depth*.79,.181,wide*.331);
    if(record.stairs)for(let i=0;i<19;i++)
      b.box(slab,x+.44,(i+1)*.142,d+wide*.49+i*.245,depth*.48,.112,.271);
  }
  const ySign=Math.min(top-.32,skirt+height+.36);
  b.sign(fascia(record),face-.108,ySign,d,Math.min(wide*.82,6.54),.62,-side*Math.PI*.5);
  if(record.form==='depot'&&quality==='high')for(let j=d-wide*.37;j<=d+wide*.39;j+=2.17)
    b.rod(frame,[wall-.38,top-.05,j],[wall+.15,top-.68,j],.111);
}

function exposedRibs(b,p,record,decks,begin,end,quality){
  const mat=surface('steel',record.steel,.042), dark=surface('steel','#6d7772',.033);
  const a=begin+(end-begin)*.18,z=end-(end-begin)*.20;
  const rise=record.form==='ribHall'?.91:.50;
  const roof=p.roof??4.55;
  for(const q of decks){
    for(let d=a;d<z;d+=record.form==='ribHall'?3.19:5.25){
      const s=b.frameAt(d).spacing??4.35,edge=q.edge(d,s),far=q.back(d,s),
        x1=edge+q.side*.24,x2=far-q.side*.29,l=Math.abs(x2-x1);
      if(l<1.0)continue;
      const arch=f=>roof-(record.form==='ribHall'?.96:.205)+rise*Math.sin(Math.PI*f),at=f=>x1+(x2-x1)*f;
      for(let i=0;i<8;i++)b.rod(mat,[at(i/8),arch(i/8),d],[at((i+1)/8),arch((i+1)/8),d],.107);
      if(record.form==='ribHall'){
        const n=quality==='low'?4:7;
        for(let h=1;h<n;h++){
          const f=h/n,x=at(f),y=arch(f)-.162,rr=l/n*.235;
          for(let j=0;j<8;j++){
            const u=j*Math.PI*.25,v=(j+1)*Math.PI*.25;
            b.rod(dark,[x+rr*Math.cos(u),y+rr*.48*Math.sin(u),d],[x+rr*Math.cos(v),y+rr*.48*Math.sin(v),d],.046);
          }
        }
      }else for(const f of [.26,.70])b.rod(dark,[at(f),roof-.38,d],[at(f+.20),arch(f+.20)-.067,d+.64],.068);
    }
  }
}

function backdropScreen(b,record,decks,d,y){
  const width=record.screen==='concrete'?8.22:10.54,h=record.screen==='glass'?2.32:2.07;
  const a=d-width*.50,z=d+width*.50;
  const x=(d,s)=>surfaceFrameExtents(decks,d,s)[1]+.71;
  const frame=surface('steel',record.steel,.044,DS);
  const infill=record.screen==='glass'?transparentGlass('#9db6b1'):
    surface(record.screen==='concrete'?'concrete':'steel',record.screen==='concrete'?'#9f9a8b':'#778d90',.039,DS);
  b.strip(a,z,[(d,s)=>[x(d,s)+.077,y-.06],(d,s)=>[x(d,s)+.077,y+h]],infill,{tileU:1.4,tileD:2.37});
  for(const yy of [y+.17,y+h-.02])b.strip(a,z,[(d,s)=>[x(d,s)+.03,yy-.04],(d,s)=>[x(d,s)+.03,yy+.04]],frame);
  const step=record.screen==='corrugated'?.145:record.screen==='glass'?1.03:2.72;
  for(let d=a;d<=z;d+=step){
    const xx=x(d,b.frameAt(d).spacing??4.35);
    b.box(frame,xx,y+h*.48,d,.079,h+.31,record.screen==='corrugated'?.071:.106);
  }
}

function approaches(b,record,decks,d,y){
  const run=record.run??(record.form==='trail'?25.8:7.5),wide=record.pathWidth??1.26;
  const a=d-run*.55,z=d+run*.45;
  const wall=(d,s)=>surfaceFrameExtents(decks,d,s)[1]+.71;
  const cover=y0=>record.railStyle==='timber'?surface('timber','#858471',.067,DS):surface('concrete',y0,.044,DS);
  const deck=cover('#ababa0'),rail=surface(record.railStyle==='timber'?'timber':'steel',record.steel,.048,DS);
  const h=d=>y-.69+(record.rise??.19)*Math.max(0,Math.min(1,(d-a)/run));
  if(record.steps){
    const n=Math.ceil(run/.28);
    for(let j=0;j<n;j++){
      const dd=a+(j+.5)*run/n,s=b.frameAt(dd).spacing??4.35;
      b.box(deck,wall(dd,s)+wide*.5,h(dd)-.08,dd,wide,.163,run/n+.015);
    }
  }else b.strip(a,z,[(d,s)=>[wall(d,s),h(d)],(d,s)=>[wall(d,s)+wide,h(d)]],deck,{tileU:1.2,tileD:2.15,step:.62});
  const bases=record.railStyle==='wire'?[.087]:[.074,wide-.017];
  for(const x of bases){
    for(let d=a+.09;d<z;d+=record.railStyle==='led'?2.18:1.28){
      const xx=wall(d,b.frameAt(d).spacing??4.35)+x;
      b.box(rail,xx,h(d)+.49,d,.062,1.03,.071);
    }
    for(const n of [record.railStyle==='led'?.72:.37,1.02])
      b.strip(a,z,[(d,s)=>[wall(d,s)+x,h(d)+n-.024],(d,s)=>[wall(d,s)+x,h(d)+n+.024]],rail,{step:.62});
    if(record.railStyle==='led')b.strip(a,z,[(d,s)=>[wall(d,s)+x+.018,h(d)+.654],
      (d,s)=>[wall(d,s)+x+.018,h(d)+.680]],glow('#d8ead8',.72),{step:.62});
    if(record.railStyle==='wire'){
      const mesh=surface('perforated','#718174',.05,DS);
      b.strip(a,z,[(d,s)=>[wall(d,s)+x+.011,h(d)+.27],(d,s)=>[wall(d,s)+x+.011,h(d)+.95]],mesh,{tileU:.84,tileD:4.14,step:.61});
    }
  }
  if(record.stripe){
    const paint=surface('plain','#c8a63e',.025,DS);
    for(let d=a+.13;d<z-.70;d+=2.2)b.strip(d,d+1.08,[(d,s)=>[wall(d,s)+wide*.5-.043,h(d)+.003],
      (d,s)=>[wall(d,s)+wide*.5+.043,h(d)+.003]],paint);
  }
  const s=b.frameAt(d).spacing??4.35,x=wall(d,s)+wide+.04,sign=fascia(record);
  b.box(rail,x,h(d)+.84,d,.077,1.72,.081);
  b.sign(sign,x-.049,h(d)+1.58,d,1.72,.31,-Math.PI*.5);
  if(record.form==='crossing'){
    const concrete=surface('concrete','#9f9a84',.040,DS),m=surface('plain','#525c52',.037);
    b.box(concrete,x+1.21,h(d)-.15,d,2.27,.27,2.62);
    for(const side of [-1,1])b.box(m,x+.21,h(d)+.61,d+side*.92,.094,1.16,.094);
    b.rod(rail,[x+.20,h(d)+1.18,d-.92],[x+.20,h(d)+1.18,d+.92],.081);
  }
}

function viaductLift(b,record,decks,begin,end,d,y,quality){
  const column=surface('concrete','#aaa99e',.051),steel=surface('steel',record.steel,.052),
    pane=transparentGlass('#9dc1b9'),stone=surface('tunnelblock','#9b9482',.041,DS);
  // External lift shafts and stair stringers, separate from the playable deck.
  // Stop the scenic structure above the road space under the viaduct.
  for(const [i,deck] of decks.entries()){
    const {side}=deck,at=d+(i%2?6.25:-3.1),s=b.frameAt(at).spacing??4.35;
    const edge=deck.back(at,s),x=edge+side*1.84,top=y+4.48,base=y-1.68,width=2.52,depth=3.02;
    b.box(column,x+side*.90,(top+base)*.5,at,.57,top-base,depth);
    for(const t of [-1,1]){
      b.box(pane,x,(top+y+.20)*.5,at+t*depth*.48,width-.44,top-y-.42,.055);
      for(const v of [-1,1])b.box(steel,x+v*width*.45,(top+base)*.5,at+t*depth*.48,.124,top-base,.126);
    }
    b.box(steel,x,top,at,width, .18,depth+.15);
    b.box(column,x,y+.64,at,width*.87,1.14,depth-.09);
    b.box(pane,x-side*1.165,y+2.55,at,.055,2.66,2.56);
    const sign=fascia(record);
    b.sign(sign,x-side*1.208,y+3.409,at,2.68,.44,-side*Math.PI*.5);
    const p0=at+side*1.8,p1=at+side*9.9,x0=edge+side*.79,x1=x0+side*.83;
    const n=quality==='low'?8:17;
    for(let j=0;j<n;j++){
      const k=(j+.5)/n,z=p0+(p1-p0)*k,yy=y-1.46*k;
      b.box(steel,(x0+x1)*.5,yy-.08,z,Math.abs(x1-x0),.145,Math.abs(p1-p0)/n+.021);
    }
    for(const xx of [x0,x1]){
      b.rod(steel,[xx,y+.91,p0],[xx,y-.55,p1],.061);
      b.rod(steel,[xx,y-.12,p0],[xx,y-1.58,p1],.127);
      for(const k of [0,.33,.67,1])b.box(steel,xx,y+.40-1.46*k,p0+(p1-p0)*k,.051,.95,.05);
    }
    const z0=begin+5,z1=end-4,atRear=(d,s)=>deck.back(d,s)+side*.08;
    b.strip(z0,z1,[(d,s)=>[atRear(d,s),y-1.05],(d,s)=>[atRear(d,s),y-.38]],stone,{tileU:1.32,tileD:2.53});
    for(let dd=z0+.63;dd<z1-1.03;dd+=2.5){
      const ss=b.frameAt(dd).spacing??4.35,xx=atRear(dd,ss)+side*.048;
      b.rod(steel,[xx,y-.43,dd-.6],[xx+side*.08,y-.94,dd+.78],.092);
    }
  }
}

// The trolley's red canopies meet the busway in open air. A glazed
// windbreak is not a brick fare house. Keep the central sightline open
// between the two short, independently supported screen runs.
function buswayScreens(b,record,decks,d,y){
 const post=surface('steel','#702f23',.13),silver=surface('steel','#b6b6a8',.074);
 const pane=transparentGlass('#a7c0bd'),sill=surface('concrete','#8d877c',.048);
 const ext=surfaceFrameExtents(decks,d,b.frameAt(d).spacing??4.35),x=ext[1]+1.2;
 for(const direction of [-1,1]){
  const at=d+direction*6.27;
  for(let i=-2;i<=2;i++){
   const z=at+i*1.016;
   b.box(post,x,y+1.064,z,.062,2.132,.068);
   b.box(sill,x,y+.091,z,.18,.182,.182);
   if(i===2)continue;
   b.box(pane,x,y+1.132,z+.508,.028,1.875,.95);
   for(const h of [.201,.926,2.06])b.box(silver,x-.006,y+h,z+.508,.057,.026,.964);
  }
  b.box(post,x,y+2.162,at,.106,.084,4.208);
  b.sign(fascia(record),x-.051,y+1.789,at,2.53,.415,-Math.PI*.5);
 }
}

export function surfaceSurroundings(b,route,p,stop,decks,begin,end,y,quality){
  const record=surfaceStationFrame(route,stop);
  if(!record)return null;
  const d=begin+(end-begin)*record.at;
  if(record.cut)buildTrench(b,record,decks,begin,end,y);
  if(p.trolleyTerminal)buswayScreens(b,record,decks,d,y);
  else if(record.form==='viaductLift')viaductLift(b,record,decks,begin,end,d,y,quality);
  else if(['glassSpan','trussSpan','slab'].includes(record.form))buildSpan(b,p,record,decks,d,record.form,quality);
  else if(record.form==='garage'){
    buildSpan(b,p,record,decks,d,'slab',quality);
    buildSpan(b,p,{...record,slabLength:2.6},decks,d-15.70,'slab',quality);
    buildFacade(b,p,record,decks,d+13.0,y,quality);
  }else if(['trail','ramp','crossing'].includes(record.form))approaches(b,record,decks,d,y);
  else{
    buildFacade(b,p,record,decks,d,y,quality);
    if(record.roof==='span')buildSpan(b,p,{...record,wide:.82},decks,d-7.75,'glassSpan',quality);
    if(record.roof==='roadSpan')buildSpan(b,p,{...record,slabLength:3.9},decks,d-5.14,'slab',quality);
  }
  if(record.form==='terminal'||record.form==='ribHall'||record.roof==='arch')exposedRibs(b,p,record,decks,begin,end,quality);
  if(record.screen)backdropScreen(b,record,decks,d-7.4,y);
  if(record.form==='yard'){
    const x=surfaceFrameExtents(decks,d,b.frameAt(d).spacing??4.35)[1]+6.51;
    const house=surface('steel','#89938c',.04),shade=surface('plain','#515b55',.044);
    b.box(house,x,1.26,d-11.2,5.4,3.46,8.32);
    b.box(shade,x-2.717,1.53,d-11.2,.064,2.6,5.43);
    for(let j=-2;j<=2;j++)b.box(house,x-2.753,1.5,d-11.2+j*1.01,.049,2.54,.054);
  }
  return {form:record.form,label:record.label,center:d,sceneryOnly:true};
}
