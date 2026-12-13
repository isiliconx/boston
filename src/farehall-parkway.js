// Decorations for charted public approaches, not new walking surfaces.
// Photo and project references are recorded in docs/station-visits.md.
const plans={
 fenwy:['bridge','paint','metal','PARK DRIVE'],
 longw:['greenway','timber','wood','EMERALD NECKLACE'],
 bvmnl:['brick','brick','green','BROOKLINE PLACE'],
 brkhl:['campus','brick','metal','TAPPAN STREET'],
 bcnfd:['stone','stone','metal','DEAN ROAD'],
 rsmnl:['busway','step','metal','CHESTNUT HILL AVENUE'],
 chhil:['bank','stone','metal','CHESTNUT HILL'],
 newto:['depot','stone','wood','UNION STREET'],
 newtn:['slateDepot','stone','metal','WALNUT STREET'],
 eliot:['trestle','soot','metal','BOYLSTON STREET'],
 waban:['waban','step','wire','BEACON STREET'],
 butlr:['trail','step','wire','NEPONSET TRAIL'],
 valrd:['gully','step','wire','ELIOT STREET'],
 asmnl:['ashmont','step','metal','PUBLIC TROLLEY LOBBY'],
};
const localKey=o=>o.stationId?.replace(/^place-/,'');
const dirs=[-1,1],mix=(a,b,t)=>a+(b-a)*t;
const isRural=new Set(['greenway','bank','waban','trail','gully']);
export function parkwayApproachPlan(o,p){
 if(p.paid||p.glx||!['Green-D','Mattapan'].includes(o.route))return null;
 const row=plans[localKey(o)];if(!row)return null;
 const [kind,finish,rail,standard]=row,street=String(o.title??'');
 // Each sourced portal supplies the signed street name, not invented arrows.
 const labels=street.replace(/\s*\([^)]*\)/g,'').split(',').map(x=>x.trim());
 const title=kind==='ashmont'?standard:kind==='trail'?standard:labels[0]?.toUpperCase()||standard;
 const portalSide=street.includes('West')||street.includes('Ramp')?-1:1;
 return {kind,finish,rail,title,portalSide,rural:isRural.has(kind)};
}
const materials=(m,style)=>style==='stone'?(m.stone??m.step):style==='timber'?m.wood:m[style]??m.step;

function railEdge(k,p,a,side,start,end,x,height){
 const {m,tube,beam,box}=k,L=end-start,Y=p.floor;
 const wire=a.rail==='wire',wood=a.rail==='wood',metal=a.rail==='green'?m.green:m.blackSteel;
 const mat=wood?m.wood:metal,visibleHeight=height+(wire?.16:0);
 const n=Math.max(1,Math.ceil(L/(wood?2.42:wire?1.85:2.13)));
 for(let i=0;i<=n;i++){
  const d=mix(start,end,i/n),y=Y(d);
  box(x,y+visibleHeight*.49,d,wood?.117:.057,visibleHeight,.081,mat);
  if(i===n)continue;
  const b=mix(start,end,(i+1)/n),z=Y(b);
  for(const h of wood?[.38,.73]:wire?[.126,visibleHeight-.053]:[.22,visibleHeight-.042])
   beam(x,y+h,d,x,z+h,b,wood?.094:.043,wood?.12:.046,mat);
  if(wire){
   for(let j=0;j<=6;j++){
    const v=j/6,u=mix(d,b,v),y0=mix(y,z,v);
    const r=Math.min(b,u+.33),z0=mix(y,z,(r-d)/(b-d));
    tube(x,y0+.14,u,x,z0+.90,r,.0075,m.dull);
    tube(x,y0+.90,u,x,z0+.14,r,.0075,m.dull);
   }
  }
 }
}

function wing(k,p,a,side){
 const {m,wall,beam}=k,finish=materials(m,a.finish);
 const x=side*(p.half+.12),outer=side*(p.half+(a.rural?2.12:1.41));
 const x0=Math.min(x,outer),x1=Math.max(x,outer);
 const n=p.pieces.length-1;
 for(let i=0;i<n;i++){
  const q=p.pieces[i],start=q.s0,end=Math.min(q.s1,p.hall-.11),L=end-start;if(L<.04)continue;
  const z=p.floor(end);
  const h=['bridge','brick','stone','bank','trestle'].includes(a.kind)?.88:a.kind==='gully'?.47:.29;
  const crown=a.kind==='campus'?m.fascia:a.kind==='gully'?m.sand:m.silver;
  // Integrated wing retaining wall and slope-following closure. The visible
  // face is outside the existing rail and nominal lateral player bounds.
  wall(finish,x,start,end,q.y0,z,-.71,h,[.49,.69,.89,.91]);
  beam(x,q.y0+h,start,x,z+h,end,.083,.064,crown);
  if(a.rural||a.finish==='stone'){
   const surface=a.rural?m.turf:m.paver;
   const far=a.kind==='gully'?.92:a.kind==='bank'?.48:.17,near=.13;
   const A=[x,q.y0+near,start],B=[outer,q.y0+far,start],C=[outer,z+far,end],D=[x,z+near,end];
   const corners=side>0?[A,B,C,D]:[B,A,D,C];
   k.quad(surface,corners,[[0,start],[x1-x0,start],[x1-x0,end],[0,end]],[.63,.67,.79,.82]);
  }
  if(a.kind==='bridge'||a.kind==='trestle'){
   const r=side*(p.half+.225),y=q.y0+.95,v=z+.95;
   beam(r,y,start,r,v,end,.135,.10,m.blackSteel);
   for(let s=start+.22;s<end-.12;s+=.77){
    const uu=(s-start)/L,yy=mix(y,v,uu);
    beam(r,yy-.73,s,r,yy+.083,s,.071,.071,m.silver);
   }
  }
 }
 if(a.kind!=='bridge'&&a.kind!=='trestle'&&p.hall>2.1)
  railEdge(k,p,a,side,.36,p.hall-.08,side*(p.half+.24),a.kind==='gully'?.94:.79);
}
function hedge(k,p,a,side){
 const {m,box,shrub,tube,horizontal,quality}=k;
 const x=side*(p.room+1.16),t=p.top,start=p.hall+.19,end=p.gate+2.2;
 if(a.kind==='waban')return;
 if(!a.rural&&a.kind!=='stone'&&a.kind!=='depot'&&a.kind!=='slateDepot')return;
 const l=Math.min(x-side*.59,x+side*.59),r=Math.max(x-side*.59,x+side*.59),
   soil=a.kind==='trail'?m.olive:m.turf;
 horizontal(soil,start,end,l,r,t+.004,t+.004);
 for(const q of [-1,1])box(x+side*q*.58,t+.067,(start+end)*.5,.12,.13,end-start,m.step);
 const stride=quality==='low'?1.52:.99;
 for(let i=0,s=start+.51;s<end-.30;s+=stride,i++){
  const k=s*.032+i*4.37,dx=Math.sin(k)*.28,sz=.414+.114*Math.cos(k);
  shrub(x+dx,t+.22+sz*.29,s,sz,.37,sz*.80,i%3===0?m.turf:m.leaf);
  if(quality!=='low')shrub(x+dx+.16,t+.25,s+.22,.31,.224,.28,m.olive);
 }
}
function transitMarker(k,p,a,o){
 const {m,box,tube,plate,decal}=k,t=p.top;
 const side=a.portalSide,x=side*(p.room+.23),s=p.gate+.68;
 if(['gully','trail','bank','trestle'].includes(a.kind)){
  const circle=decal('public-entry-roundel',256,256,({ctx,w,h,label})=>{
   ctx.fillStyle='#222722';ctx.beginPath();ctx.arc(w/2,h/2,124,0,Math.PI*2);ctx.fill();
   ctx.fillStyle='#f4f1e9';ctx.beginPath();ctx.arc(w/2,h/2,111,0,Math.PI*2);ctx.fill();
   label('T',w*.5,h*.528,158,'#222722',224,900);
  });
  tube(x,t-.012,s,x,t+2.52,s,.037,m.blackSteel);
  plate(x,t+2.51,s-.003,.75,.75,circle);
  plate(x,t+2.51,s+.003,.75,.75,circle,Math.PI);
 }
 const ink=a.kind==='ashmont'||o.route==='Mattapan'?'#ad2c33':'#166651';
 const placard=decal('parkway-local-label',720,168,({w,h,fill,label})=>{
  fill('#ece9dd',0,0,w,h);fill(ink,6,6,w-12,60);label(o.station.toUpperCase(),w*.5,37,48,'#faf6e9',w-37);
  label(a.title,w*.5,116,49,'#24312a',w-54);
 });
 const mx=side*(p.room-.35),d=p.gate+.56;
 box(mx,t+1.03,d,.057,2.06,.08,m.blackSteel);
 box(mx,t+1.88,d,1.64,.413,.054,m.blackSteel);
 plate(mx,t+1.88,d-.031,1.615,.391,placard);
 plate(mx,t+1.88,d+.031,1.615,.391,placard,Math.PI);
}

function sideWall(k,p,a,side){
 const {m,wall,box,quad}=k,t=p.top, x=side*(p.room+.12);
 const kind=a.kind,front=p.hall+.41,end=p.gate+2.72;
 const h=kind==='brick'?2.24:kind==='campus'?1.28:kind==='slateDepot'?1.48:
   kind==='depot'?1.12:kind==='busway'?.78:kind==='stone'?.71:kind==='gully'?.56:kind==='waban'?.105:.31;
 const top=['brick','stone','bank','depot','slateDepot'].includes(kind)?m.step:m.dull;
 const surface=materials(m,a.finish);
 // No turn through these surrounds: only a lateral sightline furnishing.
 wall(surface,x,front,end,t,t,-.03,h,[.56,.69,.89,.96]);
 box(x,t+h+.035,(front+end)/2,.142,.092,end-front,top);
 if(['stone','bank','depot','slateDepot'].includes(kind)){
  for(let s=front+.63,i=0;s<end;s+=.74,i++){
   const block=i%3;
   box(x-side*.017,t+h*(block===1?.41:.76),s,.043,h*.33,.69,block===1?m.cladding:m.step,
     null,.83+.12*Math.cos(i*4.333));
  }
 }
 if(kind==='campus'){
  const xs=x+side*.24;
  for(let s=front+.82;s<end-.48;s+=1.35){
   box(xs,t+2.20,s,.075,1.72,1.31,m.chromeGlass);
   box(xs,t+2.18,s-.665,.117,1.92,.052,m.fascia);
   box(xs,t+1.34,s,.18,.068,1.36,m.silver);
  }
 }
 if(kind==='trestle'){
  const s=p.gate+1.19,xx=x+side*.50;
  box(xx,t+1.18,s,.429,2.37,2.46,m.cladding);
  for(const y of [t+.48,t+2.39])box(xx,t+(y-t),s,.596,.131,2.59,m.dull);
  box(xx+side*.97,t+2.43,s,2.17,.156,2.42,m.blackSteel);
 }
 if(kind==='bridge'){
  const s=p.gate+.94,xx=x+side*.37;
  box(xx,t+.822,s,.87,1.65,2.54,m.step);
  box(xx,t+1.71,s,1.05,.144,2.67,m.silver);
  for(let j=0;j<4;j++)box(xx-side*.48,t+.94,s-1.03+.62*j,.08,1.33,.091,m.dull);
 }
 if(kind==='trail')railEdge(k,p,a,side,front,end,x+side*.12,.855);
 if(kind==='gully'){
  const x0=x+side*.29,x1=x+side*2.02;
  quad(m.turf,[[x0,t+.06,front],[x1,t+.76,front],[x1,t+.76,end],[x0,t+.06,end]],
   [[0,0],[1,0],[1,4],[0,4]],[.65,.76,.79,.68]);
 }
}
function bikeHitch(k,p,side){
 const {m,tube}=k,x=side*(p.room+.64),t=p.top;
 for(let j=0;j<3;j++){
  const s=p.hall+2.34+j*.695;
  tube(x,t-.007,s-.16,x,t+.664,s-.16,.032,m.metal);
  tube(x,t-.007,s+.16,x,t+.664,s+.16,.032,m.metal);
  tube(x,t+.664,s-.16,x,t+.737,s-.09,.032,m.metal);
  tube(x,t+.737,s-.09,x,t+.737,s+.09,.032,m.metal);
  tube(x,t+.737,s+.09,x,t+.664,s+.16,.032,m.metal);
 }
}
function distantCanopy(k,p,kind){
 const {m,box,beam,quad}=k,t=p.top;
 const glass=kind==='ashmont',stone=kind==='slateDepot',plaza=kind==='busway',bridge=kind==='bridge';
 const start=p.gate+(glass?.54:.94),end=start+(glass?4.75:stone?3.61:bridge?2.68:3.25);
 const roof=glass?m.fascia:stone?m.slate:plaza?m.silver:bridge?m.dull:m.blackSteel;
 const frame=glass?m.silver:stone?m.blackSteel:bridge?m.blackSteel:m.dull;
 const low=t+(glass?3.05:bridge?2.62:2.74);
 const X=glass?p.room+.61:plaza?p.room+.36:2.74;
 const tilt=(x,s)=>low+(glass?.95*(x+X)/(2*X):stone?.48*(1-Math.abs(x/X)):.10*(x+X)/(2*X))+(glass?.48*(s-start)/(end-start):0);
 for(const d of dirs){
  const l=d<0?-X:0,r=d<0?0:X;
  const panel=[[l,tilt(l,start),start],[r,tilt(r,start),start],[r,tilt(r,end),end],[l,tilt(l,end),end]];
  const uv=[[l,start],[r,start],[r,end],[l,end]];
  quad(roof,panel,uv,[.84,.78,.73,.92]);
  quad(glass?m.steam:bridge?m.cladding:roof,panel.slice().reverse().map(([x,y,s])=>[x,y-.065,s]),uv.slice().reverse(),
   [.83,.78,.74,.88]);
  const x=d*(glass?X-.14:X-.13);
  for(const s of [start+.17,end-.15]){
   const h=tilt(x,s)-t-.04;
   box(x,t+h/2,s,glass?.18:.129,h,.139,frame);
   box(x,t+.047,s,.22,.094,.23,m.step);
  }
  beam(x,tilt(x,start)-.108,start,x,tilt(x,end)-.108,end,.13,.075,frame);
  if(glass){
   const y=t+1.41;
   for(let s=start+.56;s<end;s+=1.19){
    box(x,y,s,.063,2.58,1.15,m.chromeGlass);
    box(x,y,s-.59,.078,2.66,.063,frame);
   }
  }
 }
 for(let s=start+.06;s<end;s+=.91)for(const d of dirs){
  const x=d*X;
  beam(0,tilt(0,s)-.097,s,x,tilt(x,s)-.097,s,.10,.116,frame);
 }
}
export function addParkwayApproach(k,p,o){
 const a=parkwayApproachPlan(o,p);
 if(!a)return null;
 for(const side of dirs){wing(k,p,a,side);sideWall(k,p,a,side);hedge(k,p,a,side);}
 if(a.kind==='waban'){
  beaconHeader(k,p,o);beaconBarrel(k,p);
  for(const side of dirs){beaconFence(k,p,side);beaconVerge(k,p,side);}
 }else transitMarker(k,p,a,o);
 if(['waban','gully','greenway','trail'].includes(a.kind))beaconPaving(k,p,a.kind);
 if(a.kind==='campus'||a.kind==='greenway')bikeHitch(k,p,a.portalSide);
 if(['ashmont','slateDepot','busway','bridge'].includes(a.kind))distantCanopy(k,p,a.kind);
 return a.kind;
}

const random=i=>{const n=Math.sin(i*12.357+.628)*63581.37;return n-Math.floor(n)};
function beaconPaving(k,p,kind){
 const {m,horizontal}=k,t=p.top;
 const left=-p.room+.026,right=p.room-.026;
 const a=p.hall+.013,b=p.rear-.012;
 const first=kind==='waban'?1.32:1.63;
 const margins=[left,-1.57,.08,1.69,right];
 // Flush finish only; shadows/sealant are a few millimetres above the same
 // reference floor. No new steps or interactivity at the public boundary.
 for(let s=a,i=0;s<b-.11;i++){
  const e=Math.min(b,s+first+random(i+86)*.36);
  for(let j=0;j<margins.length-1;j++){
   const l=margins[j]+.006,r=margins[j+1]-.006;
   const q=.745+.20*random(i*31+j*13.8);
   horizontal(m.step,s+.006,e-.006,l,r,t+.004,t+.004,[q*.94,q,q*.981,q*.99]);
   if(j>0)horizontal(m.dull,s+.012,e-.006,l-.012,l,t+.0048);
  }
  horizontal(m.dull,e-.007,e+.006,left,right,t+.0048);
  s=e;
 }
 // Damp scuffs and dirt accumulate where winter runoff follows the outside
 // curb; keep them quiet and just under the modeled slab surface sheen.
 for(const side of dirs)for(let j=0;j<7;j++){
  const s=a+.34+(b-a-.82)*random(j*5.44+side),w=.093+.29*random(j*.92),x=side*(p.room-.095-w*.43);
  const len=.16+.80*random(j*9.7+side*.4);
  horizontal(m.step,s,Math.min(b,s+len),x-w*.50,x+w*.50,t+.0054,t+.0054,[.59,.62,.76,.71]);
 }
}

function beaconTree(k,p,x,s,seed,height){
 const {m,tube,shrub,quality}=k,t=p.top;
 const side=Math.sign(x);
 const bark=m.olive,wood=m.wood;
 const lean=side*(.10+.23*random(seed+21));
 const major=[x,t-.024,s],knee=[x+lean*.5,t+height*.48,s+.08],crown=[x+lean,t+height,s+.23];
 const rod=(a,b,r,material)=>tube(...a,...b,r,material);
 rod(major,knee,.105,bark);rod(knee,crown,.062,bark);
 for(let j=0;j<5;j++){
  const angle=j*Math.PI*.4+.383;
  rod([x,t+.17,s],[x+.20*Math.cos(angle),t+.011,s+.22*Math.sin(angle)],.043,bark);
 }
 const branchCount=quality==='low'?5:7;
 for(let j=0;j<branchCount;j++){
  const h=.41+j*.073,angle=j*2.40+seed,ly=height*h;
  const dx=Math.cos(angle),ds=Math.sin(angle),length=.59+random(seed+j*13.3)*.78;
  const from=[x+lean*h,t+ly,s+.20*h],mid=[from[0]+dx*.62*length,t+ly+.36,s+ds*.56*length];
  const to=[from[0]+dx*length,t+ly+.72+random(seed+j*11)*.48,s+ds*length];
  rod(from,mid,.043-j*.0032,j%2?bark:wood);rod(mid,to,.026-j*.0025,bark);
  for(let j2=0,n=quality==='low'?1:3;j2<n;j2++){
   const theta=angle+(j2-1)*.61;
   const branch=[mix(mid[0],to[0],.32*j2),mix(mid[1],to[1],.29*j2),mix(mid[2],to[2],.32*j2)];
   const tip=[branch[0]+Math.cos(theta)*.54,branch[1]+.32+.16*j2,branch[2]+Math.sin(theta)*.49];
   rod(branch,tip,.009,bark);
   if(j%3===0&&j2===1&&quality!=='low')
    shrub(tip[0],tip[1]-.029,tip[2],.135,.064,.162,m.leaf);
  }
 }
}

function beaconFence(k,p,side){
 const {m,box,plate,beam,decal}=k,t=p.top;
 const a=p.hall+.32,b=p.gate+2.68,x=side*(p.room+.145),n=Math.ceil((b-a)/1.48);
 const chain=decal('waban-wire',192,160,({ctx,w,h})=>{
  for(const [direction,color] of [[-1,'#54564a'],[1,'#343b35']]){
   ctx.strokeStyle=color;ctx.lineWidth=1.95;
   ctx.beginPath();
   for(let j=-2*h;j<w+2*h;j+=12){
    ctx.moveTo(j,0);ctx.lineTo(j+direction*h*.95,h);
   }
   ctx.stroke();
  }
 });
 for(let j=0;j<=n;j++){
  const s=mix(a,b,j/n);
  box(x,t+.63,s,.067,1.26,.073,m.blackSteel);
  box(x,t+1.282,s,.09,.066,.092,m.blackSteel);
  if(j===n)continue;
  const e=mix(a,b,(j+1)/n),d=e-s;
  const q=-side*Math.PI*.5;
  plate(x,t+.655,s+d*.50,d-.018,1.126,chain,q);
  plate(x+side*.007,t+.655,s+d*.50,d-.018,1.126,chain,q+Math.PI);
  for(const y of [.094,1.215])beam(x,t+y,s,x,t+y,e,.038,.047,m.blackSteel);
 }
 if(side>0){
  const board=decal('waban-fence-notice',492,656,({w,h,fill,label})=>{
   fill('#dfdbcb',0,0,w,h);fill('#59392f',14,14,w-28,132);
   label('WABAN',w*.5,81,89,'#f1ede1',w-32);
   label('NEIGHBORHOOD',w*.5,218,40,'#35382e',w-75);
   label('NOTICES',w*.5,264,50,'#35382e',w-62);
   for(let i=0;i<7;i++)fill(i%2?'#8c8878':'#797a69',62,319+i*37,w-124-(i%3)*17,4);
  });
  const s=p.hall+1.23,y=t+.786;
  box(x-side*.030,y,s,.059,.687,.413,m.dull);
  plate(x-side*.064,y,s,.401,.637,board,-side*Math.PI*.5);
 }
}

function beaconBarrel(k,p){
 const {m,box,beam,tube}=k,s=p.hall-.73,x=p.half+.96,t=p.floor(s)+.173;
 // The tilted blue litter barrel in its yellow stand is visible beside the
 // Beacon Street stair in the entrance photograph, not generic equipment.
 box(x,t-.15,s,.725,.30,.812,m.step);
 for(const dx of [-.30,.30]){
  box(x+dx,t+.073,s,.095,.146,.757,m.yellow);
  beam(x+dx,t+.108,s-.27,x+dx,t+.328,s+.07,.063,.055,m.yellow);
  beam(x+dx,t+.106,s+.30,x+dx,t+.461,s-.16,.061,.056,m.yellow);
 }
 beam(x-.31,t+.45,s-.16,x+.31,t+.45,s-.16,.056,.063,m.yellow);
 const low=[x,t+.255,s+.18],top=[x+.08,t+.952,s-.099],r=.268;
 const mouth=[top[0]+.002,top[1]+.017,top[2]-.007];
 tube(...low,...top,r,m.blue);
 tube(top[0]-.002,top[1]-.017,top[2]+.007,...mouth,r+.015,m.blue);
 tube(...mouth,mouth[0]+.001,mouth[1]+.003,mouth[2]-.002,r-.026,m.ink);
}
function beaconHeader(k,p,o){
 const {m,box,tube,plate,decal}=k,t=p.top,s=p.hall-.21;
 const upright=p.half+.113,width=upright*2+.050,h=.402,cy=t+2.659;
 const street='BEACON STREET  ·  STATION EXIT',desc=(o.returnSign??('TRAINS TO '+(o.headsign??o.path?.headsign??'PLATFORM'))).toUpperCase();
 const plaque=(key,label2)=>decal(key,1056,202,({w,h,fill,label})=>{
  fill('#29332d',0,0,w,h);fill('#13674e',7,7,w-14,102);fill('#edede3',7,109,w-14,87);
  label('WABAN',w*.5,57,83,'#f9f7eb',w-58);
  label(label2,w*.5,155,59,'#202b29',w-61);
 });
 for(const side of dirs){
  box(side*upright,t+1.388,s,.097,2.80,.106,m.blackSteel);
  box(side*upright,t+.041,s,.19,.09,.23,m.step);
 }
 box(0,cy,s,width,h+.043,.119,m.blackSteel);
 plate(0,cy,s-.061,width-.053,h,plaque('waban-uphill',street));
 plate(0,cy,s+.061,width-.053,h,plaque('waban-downhill',desc),Math.PI);
 const x=p.half+1.25;
 const roundel=decal('waban-stair-roundel',256,256,({ctx,w,h,label})=>{
  ctx.fillStyle='#2b302c';ctx.beginPath();ctx.arc(w/2,h/2,124,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#f0efe6';ctx.beginPath();ctx.arc(w/2,h/2,112,0,Math.PI*2);ctx.fill();
  label('T',w*.5,h*.523,159,'#262a28',226,900);
 });
 tube(x,t-.186,s+.015,x,t+2.513,s+.015,.042,m.blackSteel);
 plate(x,t+2.505,s-.001,.752,.752,roundel);
 plate(x,t+2.505,s+.031,.752,.752,roundel,Math.PI);
}
function beaconVerge(k,p,side){
 const {m,tube,shrub,box,horizontal,quality}=k,t=p.top;
 const a=p.hall+.42,b=p.gate+2.63,x=side*(p.room+1.06),end=x+side*1.16;
 horizontal(m.olive,a,b,Math.min(x-side*.65,end),Math.max(x-side*.65,end),t+.010);
 for(let j=0,n=quality==='low'?10:22;j<n;j++){
  const d=a+.16+(b-a-.25)*random(j*1.88+side*39);
  const y=.068+random(j*4.9)*.052,X=x+side*(.01+random(j*31)*1.06);
  for(let blade=0;blade<3;blade++){
   const angle=blade*2.09+j*.29;
   tube(X,t+.009,d,X+.085*Math.sin(angle),t+y,d+.05*Math.cos(angle),.004,m.turf);
  }
  if(j%2===0){
   const width=.133+random(j*83)*.253;
   // Roots and foliage begin at the ground, not on floating spreaders.
   shrub(X,t+width*.195,d,width,.16+width*.16,width*.71,j%3?m.leaf:m.turf);
  }
 }
 for(const [j,d] of [p.hall+1.56,p.gate+.88].entries()){
  const stem=side*(p.room+1.86+.21*j);
  horizontal(m.olive,d-.47,d+.47,stem-.39,stem+.39,t+.012);
  beaconTree(k,p,stem,d,side*8.84+j*23.2,j?4.44:3.63);
 }
 // A few scattered retained field stones tie the mulch verge into the drop.
 for(let j=0;j<8;j++){
  const d=a+.20+j*(b-a-.32)/8,xx=x-side*.405;
  const v=.081+.08*random(j*2.93);
  box(xx,t+v*.31,d,.23+v*.4,v,.18+v,m.step,random(j+8.6)*.31,.64+.2*random(j*6.3));
 }
}
