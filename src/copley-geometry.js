import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {surface,canvas} from './station-materials.js';
import {passageEnvelope} from './copley-envelope.js';
import {copleyHeadhouses} from './copley-headhouses.js';
import {COPLEY_YAW,copleyWorld,copleyBanks,copleyFloor} from './copley-layout.js';

export function makeCopleyGeometry(plan,{quality='medium'}={}){
 const root=new T.Group();root.name='Copley • continuous station geometry';
 const origin=copleyWorld(0,0);root.position.set(origin.x,0,origin.z);root.rotation.y=COPLEY_YAW;
 const batches=new Map(),owned=new Set(),textures=new Set(),cars=[];
 function metal(name,color,roughness,emit=0,extras={}){
  const m=new T.MeshStandardMaterial({name,color,roughness,metalness:.31,emissive:color,emissiveIntensity:emit,...extras});owned.add(m);return m;
 }
 const tile=glazedTile(),
 gray=surface('concrete','#bbb5a8',.20,{name:'Copley • exposed concrete',side:T.DoubleSide}),
 floor=surface('terrazzo','#a6a49a',.24,{name:'Copley • terrazzo aggregate',side:T.DoubleSide}),
 granite=surface('graniteEdge','#77786e',.21,{name:'Copley • worn granite'}),
 clay=surface('glaze','#985034',.155,{name:'Copley • glazed brick on library upper stair',side:T.DoubleSide}),
 conduit=surface('steel','#8f9190',.213,{name:'Copley • exposed conduit'}),
 white=metal('Copley strip fluorescent',0xfff5e5,.38,2.9),
 dark=metal('Copley ironwork',0x232826,.49,.17),
 steel=metal('Copley brushed stainless',0xacaea9,.48,.09),
 rubber=metal('Copley step nosing',0x32362f,.78,.10),
 sage=metal('Copley sage metalwork',0x52645b,.56,.1),
 green=metal('Copley gate green',0x25af64,.49,1.4),
 glass=metal('Copley glass',0xcfe2d9,.18,0,{side:T.DoubleSide,transparent:true,opacity:.22,depthWrite:false});
 function glazedTile(){
  const [color,c]=canvas(512,512),[height,h]=canvas(512,512);
  c.fillStyle='#888578';c.fillRect(0,0,512,512);h.fillStyle='#5d5d5d';h.fillRect(0,0,512,512);
  const noise=i=>{const x=Math.sin(i*132.328+71.7)*5322.482;return x-Math.floor(x)};
  for(let j=0;j<8;j++)for(let i=0;i<8;i++){
   const k=j*8+i,x=i*64,y=j*64,d=noise(k),a=214+Math.floor(d*18),b=a-3-Math.floor(noise(k+901)*5);
   c.fillStyle='rgb('+a+','+b+','+(b-8)+')';c.fillRect(x+1,y+1,62,62);
   c.fillStyle='rgba(126,115,87,.09)';c.fillRect(x+1,y+61,62,2);
   c.fillStyle='rgba(255,255,238,.12)';c.fillRect(x+1,y+1,62,2);
   h.fillStyle='#949494';h.fillRect(x+1,y+1,62,62);
   h.fillStyle='#acacac';h.fillRect(x+3,y+3,58,58);
  }
  const colorMap=new T.CanvasTexture(color),bumpMap=new T.CanvasTexture(height);
  colorMap.colorSpace=T.SRGBColorSpace;
  for(const map of [colorMap,bumpMap]){map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=6;textures.add(map)}
  return metal('Copley · square semi-gloss ceramic',0xe8e4d5,.32,.20,{side:T.DoubleSide,map:colorMap,bumpMap,bumpScale:.011,metalness:.04,emissiveMap:colorMap});
 }
 const ob=new T.BoxGeometry();
 function add(g,m,target=root){
  if(m.transparent||target!==root){const mesh=new T.Mesh(g,m);mesh.castShadow=!m.transparent;mesh.receiveShadow=true;target.add(mesh);return mesh;}
  if(!batches.has(m))batches.set(m,[]);batches.get(m).push(g);
 }
 function box(m,x,y,z,w,h,d,angle=0,target=root){
  if(Math.min(w,h,d)<=0)return;
  return add(ob.clone().scale(w,h,d).rotateY(angle).translate(x,y,z),m,target);
 }
 function quad(m,a,b,c,d){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...d],3));
  const edge=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
  const u=edge(a,b),v=edge(a,d);
  g.setAttribute('uv',new T.Float32BufferAttribute([0,0,u,0,u,v,0,v],2));g.setIndex([0,2,1,0,3,2]);g.computeVertexNormals();add(g,m);
 }
 function beam(m,a,b,r){
  const A=new T.Vector3(...a),vec=new T.Vector3(...b).sub(A),len=vec.length();
  if(len<.004)return;
  const orient=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),vec.normalize());
  const g=new T.CylinderGeometry(r,r,len,quality==='low'?5:8).applyQuaternion(orient).translate(...A.addScaledVector(vec,len*.5).toArray());
  add(g,m);
 }
 const point=(p,d,l=0)=>[p.a[0]+d*p.u-p.v*l,p.a[1]+d*p.v+p.u*l];
 const xyz=(p,d,l,y)=>{const [x,z]=point(p,d,l);return [x,y,z]};
 const h=(p,d)=>p.h0+(p.h1-p.h0)*Math.min(1,Math.max(0,d/p.dn));
 const halls=[...plan.cells.values()].filter(p=>p.kind!=='lift');
 const ycap=p=>p.kind==='stairs'||p.kind==='escalator'?2.68:2.76;
 const handrailClear=(p,d,l,y)=>!halls.some(q=>q!==p&&q.side===p.side&&plan.support(q,...point(p,d,l),-.021)&&
     y>copleyFloor(q,...point(p,d,l))-.092&&y<copleyFloor(q,...point(p,d,l))+2.03);
 function sign(text,small=false,subtitle){
  const [a,g]=canvas(small?512:1024,160);g.fillStyle='#285344';g.fillRect(0,0,a.width,a.height);
  g.fillStyle='#edf2e5';g.fillRect(0,2,a.width,7);
  g.font=(small?'600 60':'600 80')+'px Arial';g.textBaseline='middle';
  if(subtitle){
   g.textAlign='center';g.fillText(text,a.width*.5,58,a.width-36);
   g.fillRect(0,103,a.width,57);
   g.font='700 29px Arial';g.fillStyle='#17251e';g.fillText(subtitle,a.width*.5,131,a.width-50);
  }else g.fillText(text,28,85,a.width-56);
  const map=new T.CanvasTexture(a);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;textures.add(map);
  return metal(text,0xffffff,.73,.27,{map,emissiveMap:map,emissive:0xffffff,side:T.DoubleSide});
 }
 for(const p of halls){
  const flight=p.kind==='stairs'||p.kind==='escalator';
  const angle=-Math.atan2(p.v,p.u);
  const span=p.width*.5;
  const low=h(p,0),high=h(p,p.dn);
  if(flight){
   const n=p.risers??Math.max(16,Math.round((high-low)/.177)),run=p.dn/n;
   for(let i=0;i<n;i++){
    const d=run*(i+.5),top=h(p,run*(i+.5));
       // Upper and lower flights can cross in plan at a switchback. Clip
    // the thin stair slab where a traversable lower room lacks headroom.
    const across=Math.ceil(p.width/.22);
    for(let j=0;j<across;j++){
     const l=(j+.5)*p.width/across-span,[u,v]=point(p,d,l);
     if(halls.some(q=>q!==p&&q.side===p.side&&plan.support(q,u,v,.035)&&copleyFloor(q,u,v)<top-.215&&copleyFloor(q,u,v)>top-1.98))continue;
     box(p.kind==='escalator'?steel:granite,u,top-.093,v,run+.002,.186,p.width/across+.003,angle);
     if(Math.abs(l)<span-.05){
      const [a,b]=point(p,run*i+.034,l);
      box(rubber,a,top+.003,b,.044,.012,p.width/across+.003,angle);
     }
    }
   }
   // Rail runs are kept outside the movement envelope, not down its center.
   for(const l of [-span-.026,span+.026]){
    function clear(d){return handrailClear(p,d,l,h(p,d)+.87)}
    const count=Math.ceil(p.dn/.22);
    for(let i=0;i<count;i++){
     const a=p.dn*i/count,b=p.dn*(i+1)/count,d=(a+b)*.5;
     if(!clear(a)||!clear(d)||!clear(b))continue;
     beam(steel,xyz(p,a,l,h(p,a)+.93),xyz(p,b,l,h(p,b)+.93),p.kind==='escalator'?.058:.025);
     beam(sage,xyz(p,a,l,h(p,a)+.81),xyz(p,b,l,h(p,b)+.81),.035);
    }
    for(let d=.53;d<p.dn;d+=1.23)if(clear(d))beam(steel,xyz(p,d,l,h(p,d)-.06),xyz(p,d,l,h(p,d)+.91),.022);
   }
   if(p.kind==='escalator'){
    const [x,z]=point(p,p.dn-.45,span-.05);
    box(green,x,high+.54,z,.065,.17,.10,angle);
   }
  }else if(p.kind!=='deck'){
   const n=Math.ceil(p.dn/.25),w=Math.ceil(p.width/.25);
   for(let i=0;i<n;i++)for(let j=0;j<w;j++){
    const da=i*p.dn/n,db=(i+1)*p.dn/n,la=-span+j*p.width/w,lb=-span+(j+1)*p.width/w,[x,z]=point(p,(da+db)*.5,(la+lb)*.5);
    if(halls.some(q=>q!==p&&q.side===p.side&&plan.support(q,x,z,.035)&&copleyFloor(q,x,z)<low-.22&&copleyFloor(q,x,z)>low-1.98))continue;
    quad(floor,xyz(p,da,la,low),xyz(p,db,la,low),xyz(p,db,lb,low),xyz(p,da,lb,low));
   }
  }
  if(p.kind==='deck')continue;
  for(let d=.94;d<p.dn-.39;d+=2.24){
   const l=flight?0:Math.min(.34,p.width*.10),[x,z]=point(p,d,l),Y=h(p,d)+ycap(p)-.124;
   if(p.door&&Y>plan.streetY(x,z)-.052)continue;
   const length=Math.min(1.68,p.dn*.42);
   box(conduit,x,Y+.036,z,length+.08,.094,.231,angle);
   box(white,x,Y-.014,z,length,.034,.175,angle);
  }
  for(const side of [-1,1])for(let d=.12;d<p.dn-.150;d+=1.28){
   const l=side*(span-.21),end=Math.min(p.dn-.13,d+1.30),[x,z]=point(p,d,l);
   const Y=h(p,d)+ycap(p)-.209;
   if(p.door&&Y>plan.streetY(x,z)-.084)continue;
   beam(conduit,xyz(p,d,l,Y),xyz(p,end,l,h(p,end)+ycap(p)-.209),side<0?.029:.018);
   if(side<0){
    beam(conduit,xyz(p,d,l+.077,Y-.047),xyz(p,end,l+.077,h(p,end)+ycap(p)-.256),.017);
    box(sage,x,Y+.02,z,.038,.102,.113,angle);
   }
  }
 }
 const shell=passageEnvelope(plan,halls);
 const materials=[gray,tile,granite,clay],shellGeometry=materials.map(()=>({positions:[],uv:[]}));
 for(const {kind,vertices:[a,b,c,d]} of shell.edge){
  const m=shellGeometry[kind],du=Math.abs(b[0]-a[0])>Math.abs(b[2]-a[2])?0:2;
  for(const v of [a,c,b,a,d,c]){
   m.positions.push(...v);
   m.uv.push(v[kind===0?0:du]*.81,(kind===0?v[2]:v[1])*.81);
  }
 }
 for(const [i,{positions,uv}] of shellGeometry.entries()){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  // Opaque materials are merged only with other opaque pieces of like indexing.
  const idx=Array.from({length:positions.length/3},(_,j)=>j);g.setIndex(idx);add(g,materials[i]);
 }
 for(const bank of Object.values(copleyBanks)){
  const [x,z]=bank.anchor,p=plan.cells.get(bank.id==='eastbound'?'east-paid':'west-paid'),Y=p.h0;
  // Four stainless cabinets on the larger westbound bank. The central
  // accessible lane is open with glass leaves parked alongside the cabinets.
  const ids=bank.id==='eastbound'?[-1.50,1.50]:[-1.69,-.92,.92,1.69];
  for(const i of ids){
   box(dark,x+i,Y+.52,z,.345,1.04,1.17,.01);
   for(const k of [-.174,.174])box(steel,x+i+k,Y+.51,z,.016,1.01,1.12);
   box(steel,x+i,Y+1.058,z,.345,.083,1.122);
   box(steel,x+i,Y+.54,z-.583,.34,1.01,.033);
   box(dark,x+i,Y+.58,z-.604,.097,.33,.019);
   box(green,x+i,Y+1.108,z-.35,.105,.035,.119);
   box(dark,x+i,Y+1.257,z+.46,.074,.33,.31);
   box(glass,x+i+Math.sign(i)*.188,Y+.735,z+.15,.019,.49,.54);
  }
  const into=bank.id==='eastbound'?'Park Street & North':'Kenmore & West  •  Heath Street';
  const yaw=Math.atan2(p.u,p.v),k=p.v>0?1:-1;
  const inward=sign(into),outward=sign('↑ STREET EXIT');
  inward.side=outward.side=T.FrontSide;
  add(new T.PlaneGeometry(3.25,.37).rotateY(yaw).translate(x,Y+2.265,z+.297*k),inward);
  add(new T.PlaneGeometry(3.25,.37).rotateY(yaw+Math.PI).translate(x,Y+2.265,z-.297*k),outward);
 }
 const updateHeadhouses=copleyHeadhouses({plan,halls,box,quad,beam,metal,sign,root,add,palette:{glass,granite,white,steel}});
 for(const p of plan.lifts){
  const [x,z]=midpoint(p),angle=-Math.atan2(p.v,p.u);
  const moving=new T.Group();moving.position.y=p.h0;moving.name='Copley moving elevator '+p.facility;
  box(floor,x,-.08,z,p.dn,.16,p.width,angle,moving);
  for(const l of [-p.width*.47,p.width*.47]){
   box(steel,x-p.v*l,.97,z+p.u*l,p.dn,.12,.052,angle,moving);
   box(glass,x-p.v*l,1.55,z+p.u*l,p.dn,1.37,.024,angle,moving);
  }
  box(dark,x,2.35,z,p.dn,.103,p.width,angle,moving);
  box(white,x,2.28,z,.73,.045,.139,angle,moving);
  root.add(moving);cars.push([p,moving]);
 }
 for(const [m,parts] of batches){
  const mesh=new T.Mesh(mergeGeometries(parts),m);mesh.name=m.name;mesh.castShadow=m===dark||m===sage;mesh.receiveShadow=true;root.add(mesh);
  for(const p of parts)p.dispose();
 }
 ob.dispose();
 function update(state){
  for(const [p,m] of cars)m.position.y=state?.lifts.get(p.id)?.y??p.h0;
  updateHeadhouses(state);
 }
 function dispose(){
  root.removeFromParent();root.traverse(o=>o.geometry?.dispose());for(const m of owned)m.dispose();for(const t of textures)t.dispose();
 }
 return {root,update,dispose};
}
function midpoint(p){return p.a.map((n,i)=>(n+p.b[i])*.5)}
