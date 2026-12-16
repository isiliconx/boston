import * as T from 'three';
import {surface,textureSign,glow} from './station-materials.js';
import {landmarkKit} from './landmark-kit.js';
import {kenmorePoint,islandAt,KENMORE_PLATFORM_X,KENMORE_SHELL_Y} from './kenmore-floors.js';
import {KENMORE_RAIL,KENMORE_DECK} from './kenmore-fit.js';
import {KENMORE_TRACKS_NORTH_TO_SOUTH,kenmoreConnectedAtX} from './kenmore-track.js';
import {cutStationGeometry} from './station-voids.js';

const TWO_SIDED={side:T.DoubleSide};
const rng=k=>{let v=Math.sin(k*24.415+13.79)*64133.881;return v-Math.floor(v);};
function mat(kind,name,color,light,extras={}){return surface(kind,color,light,{...TWO_SIDED,name:'Kenmore · '+name,...extras});}
export function kenmorePalette(){
 return {floor:mat('terrazzo','sealed platform concrete',0x8e8c87,.063,{roughness:.355,clearcoat:.30,clearcoatRoughness:.235,patina:'mineral'}),
  concrete:mat('concrete','board-formed concrete and chipped ceiling',0xb2aaa0,.08),
  wall:mat('smalltile','aged wall tile',0xb5b5a6,.07,{roughness:.38}),
  block:mat('tunnelblock','service tunnel refractory',0x656058,.062),
  grit:mat('graniteEdge','stone fascia',0x80766d,.066),
  safety:mat('tactile','yellow tactile edge',0xf2bb25,.138),
  paint:mat('enamelSheet','aged jade pier paint',0x386e61,.125,{roughness:.63,clearcoat:.12}),
  soot:mat('iron','carbon steel undersides',0x323536,.067,{metalness:.43}),
  pipe:mat('steel','red sprinkler system',0x982c1b,.126,{roughness:.44,metalness:.12}),
  rails:mat('steel','polished rail head',0xa4a8a7,.032,{roughness:.22,metalness:.83}),
  web:mat('iron','oxidized rail web',0x625048,.025),
  ballast:mat('tunnelcast','dark bed aggregate',0x51483e,.042),
  cement:mat('deckcast','old sleepers',0x675c51,.042),
  stainless:mat('steel','scuffed horizontal brush',0x9d9d92,.096,{roughness:.325,metalness:.57}),
  warm:glow(0xfff2d2,2.30),cool:glow(0xf3f9ff,2.38),
  lampshade:mat('steel','galvanized trough',0x60605b,.075,{metalness:.38}),
  steel:mat('steel','galvanized service pipe',0x92958d,.108,{roughness:.41}),
  black:mat('plain','rubber or painted letters',0x272b27,.047),
  glass:new T.MeshPhysicalMaterial({name:'Kenmore · station glass',color:0xcde0db,metalness:.04,roughness:.18,transparent:true,depthWrite:false,opacity:.24,clearcoat:1,side:T.DoubleSide}),
  berry:mat('enamelSheet','equipment case red',0xaa2921,.17,{roughness:.42}),
  brick:mat('brick','Beacon stair clay brick',0x944f3f,.11,{roughness:.845})};
}
const drop=(root)=>{root.traverse(o=>{if(o.isInstancedMesh)o.dispose();else if(o.geometry)o.geometry.dispose();});root.removeFromParent();};
export function kenmoreGraphic(label,detail='',green=false,small=false){
 const w=label.length>23?1280:896,h=detail?239:146;
 return textureSign(w,h,(c,W,H)=>{
  c.fillStyle=green?'#206946':'#e4e5dc';c.fillRect(0,0,W,H);
  c.strokeStyle=green?'#f2f3dd':'#737869';c.lineWidth=6;c.strokeRect(5,5,W-10,H-10);
  c.fillStyle=green?'#f5f3e5':'#172522';c.font=`700 ${small?64:detail?88:79}px Arial`;c.textBaseline='middle';
  c.textAlign='center';c.fillText(label,W*.5,detail?83:H*.52,W-52);
  if(detail){c.fillStyle='#e5e6da';c.fillRect(8,149,W-16,H-157);c.fillStyle='#18251e';c.font='600 44px Arial';c.fillText(detail,W/2,190,W-42);}
 },green?.66:.72,{side:T.DoubleSide});
}
function uvSheet(target,faces,mat){
 if(!faces.length)return;
 const coords=[],uv=[],idx=[];
 for(const f of faces){
  const first=coords.length/3;
  coords.push(...f.p.flat());uv.push(...f.uv.flat());idx.push(first,first+1,first+2,first,first+2,first+3);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(coords,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
 const mesh=new T.Mesh(g,mat);mesh.castShadow=true;mesh.receiveShadow=true;target.add(mesh);
}
const XZ=(p,rate=1)=>[p[0]*rate,p[2]*rate];
export function oneQuad(p,uv){return {p,uv:uv??p.map(q=>XZ(q,.81))};}
const prime=[1,2,3,5,9,13,17,21];

// This group is drawn once for the whole four-track hall, not once per
// active consist or for each of its two platform directions.
export function makeKenmorePlatforms(plan,{quality='medium',local=false,previewTracks=false,activeStop=null}={}){
 const kit=landmarkKit('Kenmore platform level',quality),{group:root,box,rod,cyl}=kit,m=kenmorePalette(),signMaps=[];
 if(!local)root.position.set(plan.origin.x,0,plan.origin.z);
 const [lo,hi]=plan.interval,span=[lo-2.4,hi+3.95],x0=span[0],x1=span[1];
 const ceiling=KENMORE_SHELL_Y,rail=KENMORE_RAIL,deck=KENMORE_DECK;
 const near=(x,id)=>kenmoreConnectedAtX(id,plan.origin.x+x)?.z-plan.origin.z;
 const first=x=>near(x,'70151')-2.58,last=x=>near(x,'70150')+2.75;
 const centers=x=>KENMORE_TRACKS_NORTH_TO_SOUTH.map(id=>near(x,id));
 const sectionCount=Math.ceil((x1-x0)/1.81),xs=Array.from({length:sectionCount+1},(_,i)=>x0+i*(x1-x0)/sectionCount);
 const floorSheet=[],rim=[],tr=[],roof=[],floorBase=[],southWall=[],detail=[];
 const deckHoles=[...plan.cells.values()].filter(c=>c.side).map(c=>({c,start:Math.max(.16,(ceiling-2.57-c.h0)/(c.h1-c.h0)*c.length),end:c.length+.05}));
 for(let i=1;i<xs.length;i++){
  const a=xs[i-1],b=xs[i];
  const A=first(a),B=first(b),C=last(b),D=last(a),vb=(s,t)=>[s*1.15,t*.87];
  roof.push(oneQuad([[a,ceiling,A],[b,ceiling,B],[b,ceiling,C],[a,ceiling,D]]));
  floorBase.push(oneQuad([[a,rail-.53,A],[b,rail-.53,B],[b,rail-.53,C],[a,rail-.53,D]]));
  const wall=(z0,z1,h0,h1)=>oneQuad([[a,h0,z0],[b,h0,z1],[b,h1,z1],[a,h1,z0]],[vb(a,h0),vb(b,h0),vb(b,h1),vb(a,h1)]);
  southWall.push(wall(D,C,rail-.53,rail+.65));southWall.push(wall(A,B,rail-.53,rail+.54));
  tr.push(wall(D,C,rail+.65,ceiling));tr.push(wall(A,B,rail+.54,ceiling));
 }
 for(const dir of ['outbound','inbound']){
  const n=Math.ceil((hi-lo)/.77);
  for(let i=0;i<n;i++){
   const a=lo+(hi-lo)*i/n,b=lo+(hi-lo)*(i+1)/n,p=islandAt(dir,a),q=islandAt(dir,b);if(!p||!q)continue;
   const add=(s,t,j,k,bag,y=deck)=>bag.push(oneQuad([[a,y,s],[b,y,t],[b,y,k],[a,y,j]],bag===detail?[[a*1.65,0],[b*1.65,0],[b*1.65,.98],[a*1.65,.98]]:null));
   add(p.z0+.485,q.z0+.485,p.z1-.485,q.z1-.485,floorSheet);
   add(p.z0,q.z0,p.z0+.485,q.z0+.485,detail,deck+.0038);
   add(p.z1-.485,q.z1-.485,p.z1,q.z1,detail,deck+.0038);
   for(const [u,v] of [[p.z0,q.z0],[p.z1,q.z1]])rim.push(oneQuad([[a,rail-.28,u],[b,rail-.28,v],[b,deck,v],[a,deck,u]],[[a*.72,0],[b*.72,0],[b*.72,.63],[a*.72,.63]]));
  }
 }
 uvSheet(root,floorSheet,m.floor);uvSheet(root,rim,m.grit);
 const joints=[];
 for(const dir of ['outbound','inbound']){
  for(let x=lo+1.22;x<hi-.35;x+=1.72){
   const a=islandAt(dir,x),z0=a.z0+.48,z1=a.z1-.48;
   joints.push(oneQuad([[x,deck+.004,z0],[x+.011,deck+.004,z0],[x+.011,deck+.004,z1],[x,deck+.004,z1]]));
  }
  for(let x=lo;x<hi-.5;x+=.8){
   const p=islandAt(dir,x),n=islandAt(dir,x+.8);
   for(const s of [-1.5,.16,1.75]){const a=p.center+s,b=n.center+s;
    joints.push(oneQuad([[x,deck+.004,a],[x+.8,deck+.004,b],[x+.8,deck+.004,b+.011],[x,deck+.004,a+.011]]));}
  }
 }
 const seam=new T.MeshStandardMaterial({color:0x494743,roughness:.94,side:T.DoubleSide});uvSheet(root,joints,seam);uvSheet(root,detail,m.safety);
 uvSheet(root,floorBase,m.ballast);uvSheet(root,tr,m.wall);uvSheet(root,southWall,m.block);uvSheet(root,roof,m.concrete);
 const roofObj=root.children.at(-1);
 for(const {c,start,end} of deckHoles){
  const g=roofObj.geometry,arr=g.attributes.position,coords=[];
  for(let j=0;j<arr.count;j++){const x=arr.getX(j),z=arr.getZ(j);coords.push(c.along(x,z),arr.getY(j),c.lateral(x,z));}
  const cut=cutStationGeometry(g,coords,[{low:[start,ceiling-.23,-c.width*.5-.13],high:[end,ceiling+.23,c.width*.5+.13]}]);
  if(cut&&cut!==g){g.dispose();roofObj.geometry=cut;}
 }
 const localZ=(dir,x)=>islandAt(dir,x)?.center??islandAt(dir,dir==='outbound'?0:2).center;
 const boxTex=(ma,x,y,z,w,h,d,yaw=0)=>box(x,y,z,w,h,d,ma,yaw);
 const plane=(ma,x,y,z,w,h,yaw)=>{
  const o=new T.Mesh(new T.PlaneGeometry(w,h),ma);o.position.set(x,y,z);o.rotation.y=yaw;o.receiveShadow=true;root.add(o);signMaps.push(ma);
 };
 const stationSign=kenmoreGraphic('KENMORE','GREEN LINE',true),fare=kenmoreGraphic('TO ALL EXITS & BUSES','↑ LOBBY AND OTHER GREEN LINE TRAINS',false,true);
 const farSigns=[kenmoreGraphic('B · BOSTON COLLEGE'),kenmoreGraphic('PARK STREET & NORTH')];
 const nearSigns=[kenmoreGraphic('C · CLEVELAND CIRCLE    D · RIVERSIDE'),kenmoreGraphic('PARK STREET & NORTH')];
 for(const [dir,i] of [['outbound',0],['inbound',1]]){
  const id=dir==='outbound'?'70151':'70150',edge=x=>dir==='outbound'?first(x)+.10:last(x)-.10,side=i===0?1:-1;
  for(let x=lo+4.0,j=0;x<hi-1.8;x+=5.18,j++){
   const isle=islandAt(dir,x),z=localZ(dir,x),place=j%3===0?z-.31:isle.z0+1.14;
   const clear=![...plan.cells.values()].some(p=>p.side===dir&&p.support(x,place,.54));
   const beam=[first(x)+.10,last(x)-.10];
   const subdivisions=Math.ceil((beam[1]-beam[0])/.28);
   for(let k=0;k<subdivisions;k++){
    const v=beam[0]+(k+.5)*(beam[1]-beam[0])/subdivisions;
    if(!deckHoles.some(({c,start,end})=>Math.abs(c.lateral(x,v))<c.width*.5+.18&&c.along(x,v)>start-.28&&c.along(x,v)<end+.28))
     boxTex(m.concrete,x,ceiling-.125,v,.34,.25,(beam[1]-beam[0])/subdivisions+.002);
   }
   if(clear){
    boxTex(m.paint,x,(deck+ceiling)/2,place,.413,ceiling-deck,.44);
    boxTex(m.soot,x,deck+.126,place,.438,.25,.462);
    boxTex(m.concrete,x,ceiling-.175,place,.61,.35,.595);
    if(j%4===1){
     boxTex(m.lampshade,x+.219,deck+2.81,place,.034,.251,.155);
     boxTex(m.black,x+.24,deck+2.79,place,.038,.095,.09);
     cyl(x+.257,deck+2.92,place,.038,.038,.069,m.warm,9);
    }
   }
   if(j%3===2){
    plane(stationSign,x,deck+2.69,edge(x),3.37,.66,side<0?Math.PI:0);
    if(quality!=='low'){
     for(let h=0;h<3;h++)boxTex(m.black,x+1.8+h*.11,deck+2.25,edge(x),.025,1.26,.038);
     const xk=x-2.13;boxTex(m.soot,xk,deck+1.24,edge(x),.61,1.06,.055);
    }
   }
   if(j%7===2){
    plane(farSigns[i],x,ceiling-.445,z+.19,2.72,.31,0);
    plane(nearSigns[i],x,ceiling-.443,z-.19,Math.min(3.9,i?2.73:3.70),.31,Math.PI);
   }
  }
  for(let x=lo+1.0,j=0;x<hi-.75;x+=2.87,j++){
   const side1=dir==='outbound'?1:-1,isle=islandAt(dir,x),z=side1>0?isle.z0+.73:isle.z1-.73;
   const y=ceiling-.205;
   boxTex(m.lampshade,x,y+.052,z,2.39,.093,.257);
   boxTex(j%5===4?m.warm:m.cool,x,y-.011,z,2.28,.027,.170);
   for(const [t,offset] of [[.26,.21],[.32,.29],[.52,.38],[.56,.46],[.61,.51]]){
    const a=x-1.43,b=Math.min(x+1.442,hi+.65);
    rod([a,ceiling-t,z+side1*offset],[b,ceiling-t,z+side1*offset],.0135,m.steel,quality==='low'?5:7);
   }
   if(j%2===0){
    const z1=side1>0?isle.z1-.67:isle.z0+.67;
    rod([x-1.44,ceiling-.268,z1],[x+1.44,ceiling-.268,z1],.056,m.pipe,9);
    rod([x-.072,ceiling-.269,z1],[x+.072,ceiling-.269,z1],.065,m.steel,9);
    boxTex(m.lampshade,x,ceiling-.119,z1,.062,.30,.053);
   }
  }
  if(activeStop?.endsWith(String(i===0?51:50))){
   const display=textureSign(896,160,(c,w,h)=>{c.fillStyle='#171411';c.fillRect(0,0,w,h);c.fillStyle='#ff9b4e';
    c.font='44px monospace';c.fillText('Departure estimates',24,55);c.fillText('MBTA',24,116);},1.02,{side:T.DoubleSide});
   display.userData.platformDisplay={opposite:false};
   for(const x of [-17.3,28.3]){
    const z=localZ(dir,x),height=ceiling-.61;
    boxTex(m.black,x,height,z,3.04,.419,.28);
    boxTex(m.lampshade,x,height-.233,z,3.09,.062,.30);
    plane(display,x,height,z+.146,2.94,.365,0);plane(display,x,height,z-.146,2.94,.365,Math.PI);
   }
  }
  const m0=plan.cells.get(dir+'-escalator'),z=kenmorePoint(m0,0)[1],x=m0.a[0]-1.41;
  plane(fare,x,ceiling-.45,z,3.01,.41,Math.PI*.5);
  if(quality!=='low'){
   for(const [j,a] of [lo+8,lo+18,hi-10].entries()){
    const z=localZ(dir,a)-.57;
    kit.bench(a,deck,z,j%2?Math.PI:0);
    if(j>0){cyl(a-1.46,deck+.48,z,.305,.319,.955,m.soot,14);cyl(a-1.46,deck+.971,z,.315,.315,.067,m.black,14);}
   }
  }
 }
 for(let x=x0+.74,j=0;x<x1-.9;x+=3.25,j++){
  const C=centers(x),z=(C[1]+C[2])/2;
  boxTex(m.soot,x,rail+.045,z,3.29,.19,.515);
  boxTex(m.paint,x,(rail+ceiling)*.5,z,.354,ceiling-rail,.43);
  boxTex(m.concrete,x,ceiling-.29,z,.56,.58,.63);
  if(prime.includes(j%22)){
   boxTex(m.soot,x+1.61,rail+.72,z,2.86,1.22,.12);
   if(j%3===0)boxTex(m.lampshade,x+1.8,rail+1.4,z,2.69,.093,.16);
  }
 }
 if(previewTracks){
  const top=[],web=[];
  for(const id of KENMORE_TRACKS_NORTH_TO_SOUTH){
   for(let x=x0;x<x1;){
    const next=Math.min(x+.53,x1),z=near(x,id),q=near(next,id);
    for(const r of [-.7175,.7175]){
     top.push(oneQuad([[x,rail,z+r-.026],[next,rail,q+r-.026],[next,rail,q+r+.025],[x,rail,z+r+.025]]));
     for(const r2 of [-.034,.032])web.push(oneQuad([[x,rail-.155,z+r+r2],[next,rail-.155,q+r+r2],[next,rail,q+r+r2],[x,rail,z+r+r2]]));
    }
    x=next;
   }
   for(let x=x0+.10,j=0;x<x1-.2;x+=.655,j++){
    const z=near(x,id),v=rng(j)*.042;
    boxTex(m.cement,x,rail-.248+v,z,.238+v,.142,2.61-v,.036*rng(j+12));
    for(const r of [-.7175,.7175])boxTex(m.soot,x,rail-.144,z+r,.307,.036,.228);
    if(j%24===0){const y=rail+4.29;boxTex(m.soot,x,y+.19,z,.045,.39,.05);rod([x,y,z],[Math.min(x+15.5,x1),y,near(Math.min(x+15.5,x1),id)],.014,m.soot,6);}
   }
  }
  uvSheet(root,top,m.rails);uvSheet(root,web,m.web);
 }
 kit.finish();
 return {group:root,dispose(){drop(root);for(const m of new Set(signMaps)){m.map?.dispose();m.dispose()}m.glass.dispose();seam.dispose();}};
}
