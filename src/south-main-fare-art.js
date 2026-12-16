import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {mapped,print,stateNoise} from './landmark-state-materials.js';
const std=(color,roughness=.62,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const defaultLanes=()=>{
 const widths=[1.02,.67,.67,.67,.72],gap=.242;
 let x=-(widths.reduce((a,b)=>a+b,0)+gap*(widths.length-1))*.5;
 return widths.map((width,i)=>{const o={id:i,x:x+width*.5,width,direction:i===0?'both':i<3?'entry':'exit',accessible:i===0};x+=width+gap;return o;});
};
function brush(){
 const n=512,c=document.createElement('canvas');c.width=n;c.height=n;const g=c.getContext('2d'),rand=stateNoise(70079);
 g.fillStyle='#b5b2a9';g.fillRect(0,0,n,n);
 for(let x=0;x<n;x++){
  g.fillStyle=rand()>.53?'rgba(239,231,211,.075)':'rgba(45,41,35,.050)';g.fillRect(x,0,1,n);
 }
 for(let i=0;i<1300;i++){
  const x=rand()*n,y=rand()*n;g.fillStyle=i%3?'rgba(42,42,34,.044)':'rgba(240,233,215,.106)';
  g.fillRect(x,y,.36,rand()*110+.12);
 }
 return new T.MeshStandardMaterial({map:mapped(T,c),bumpMap:mapped(T,c,{color:false}),bumpScale:.00038,roughness:.38,metalness:.69});
}
function box(g,m,x,y,z,w,h,d){
 const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.receiveShadow=true;g.add(o);return o;
}
function plate(g,m,x,y,z,w,h,yaw=0){
 const o=new T.Mesh(new T.PlaneGeometry(w,h),m);o.position.set(x,y,z);o.rotation.y=yaw;g.add(o);return o;
}
function drum(g,m,x,y,z,r,h){
 const o=new T.Mesh(new T.CylinderGeometry(r,r,h,20),m);o.position.set(x,y,z);o.receiveShadow=true;g.add(o);return o;
}
function cursor(active){
 return print(T,96,156,(g,w,h)=>{
  g.fillStyle='#101411';g.beginPath();g.roundRect(3,2,w-6,h-4,22);g.fill();
  g.strokeStyle='#373d37';g.lineWidth=2;g.stroke();
  const color=active?'#c5e477':'#e47966',path=new Path2D(active?'M 30 71 L 48 53 L 66 71 M 48 54 L 48 93':'M 32 59 L 64 89 M 33 89 L 65 59');
  g.strokeStyle=color;g.lineWidth=8;g.lineCap='round';g.shadowColor=color;g.shadowBlur=4;g.stroke(path);
 });
}
function heading(title,rows){
 return print(T,1024,260,(g,w,h)=>{
  g.fillStyle='#e6dfc9';g.fillRect(0,0,w,h);
  g.fillStyle='#312c27';g.font='bold 57px Arial';g.fillText(title,29,68,w-58);
  for(const [i,[label,color]] of rows.entries()){
   const y=89+i*76;g.fillStyle=color;g.beginPath();g.roundRect(32,y,w-64,61,26);g.fill();
   g.fillStyle='#fff4dc';g.font='bold 40px Arial';g.fillText(label,57,y+46,w-116);
  }
 });
}
function batch(group){
 const sets=new Map();
 for(const o of group.children){
  if(!o.isMesh||o.material.transparent)continue;
  const key=o.material.id+':'+o.receiveShadow;
  if(!sets.has(key))sets.set(key,[]);sets.get(key).push(o);
 }
 for(const items of sets.values()){
  if(items.length<2)continue;
  const copies=items.map(o=>{o.updateMatrix();return o.geometry.clone().applyMatrix4(o.matrix);});
  const geo=mergeGeometries(copies);copies.forEach(o=>o.dispose());if(!geo)continue;
  const mesh=new T.Mesh(geo,items[0].material);mesh.receiveShadow=items[0].receiveShadow;group.add(mesh);
  items.forEach(o=>{group.remove(o);o.geometry.dispose();});
 }
}
/**
 * Local metres: y=0 floor, z=0 leaf plane, approach from −z unpaid, +z
 * paid. width is the full blocking span. lanes: [{id,x,width,direction,
 * accessible}], x clear slot center and width between hinges. Leave at
 * least .21 m between clear slots for cabinets. observers allows overhead,
 * stanchions or signY. update accepts {held,open,from}; held can be the lane
 * id or {id,from}, open 0..1; from is paid or unpaid.
 *
 * Brushed bodies/dark opposing swing leaves and accessible symbol are
 * visible in March 2006 common South Station subway photographs; June
 * 2026 lobby photo confirms finish vocabulary, not present-day lane
 * count. Default count, geometry and directions are not a survey.
 * Contactless pod is a generic MBTA retrofit, not evidence on this lane.
 */
export function makeSouthMainFareArt({quality='medium',width=6.4,lanes=defaultLanes(),observers={}}={}){
 if(!Number.isFinite(width)||width<1||!Array.isArray(lanes)||!lanes.length)throw new RangeError('Invalid fare bank dimensions');
 const parsed=lanes.map((l,i)=>({id:l.id??i,x:Number(l.x),width:Number(l.width),direction:l.direction??'both',accessible:!!l.accessible})).sort((a,b)=>a.x-b.x);
 for(const [i,l] of parsed.entries()){
  if(!Number.isFinite(l.x)||!Number.isFinite(l.width)||l.width<.4||!['entry','exit','both'].includes(l.direction)||
   Math.abs(l.x)+l.width*.5>width*.5||i>0&&.5*(l.width+parsed[i-1].width)>l.x-parsed[i-1].x||
   parsed.findIndex(p=>p.id===l.id)!==i)throw new RangeError('Invalid lane '+l.id);
 }
 const root=new T.Group();root.name='South Station · common subway fare control';
 const steel=brush(),edge=std(0xada89d,.31,.59),rubber=std(0x222320,.88),nose=std(0x3d3c36,.52,.22),
  blue=std(0x427b9a,.46,.08),amber=std(0x9b893a,.62),base=std(0x272522,.64,.18),podFace=std(0x678778,.39,.08);
 podFace.emissive.setHex(0x8aa89c);podFace.emissiveIntensity=.33;
 const glass=new T.MeshPhysicalMaterial({color:0x332a25,transparent:true,opacity:.65,roughness:.21,
  clearcoat:.63,metalness:.12,depthWrite:false,side:T.DoubleSide});
 const flow=cursor(true),block=cursor(false),readers=[],edges=parsed.map(p=>[p.x-p.width*.5,p.x+p.width*.5]);
 const first=edges[0][0],last=edges.at(-1)[1],left=Math.max(-width*.5,first-.22),right=Math.min(width*.5,last+.22);
 const banks=[[left,first],...edges.slice(0,-1).map((e,i)=>[e[1],edges[i+1][0]]),[last,right]];
 for(const [i,[a,b]] of banks.entries()){
  const w=b-a,r=Math.min(.141,w*.5),x=(a+b)*.5;if(r<.009)continue;
  box(root,nose,x,.072,0,w,.128,1.006);box(root,steel,x,.485,0,w,.864,.865);
  for(const side of [-1,1]){
   const z=side*.419, podLane=side===-1?parsed[i]:parsed[i-1];
   const yes=Boolean(podLane&&(side===-1?podLane.direction!=='exit':podLane.direction!=='entry'));
   const end=drum(root,steel,x,.436,z,r,.866);end.scale.z=1.32;
   plate(root,yes?flow:block,x,.596,z+side*(r*1.32+.008),Math.min(.076,w*.6),.139,side<0?Math.PI:0);
   if(yes){
    const housing=box(root,edge,x,.929,z,r*1.99,.090,.247);housing.rotation.x=-side*.33;
    const panel=box(root,blue,x,.971,z+side*.020,r*1.70,.017,.169);panel.rotation.x=-side*.33;
    const scan=box(root,rubber,x,.983,z+side*.028,r*.64,.017,.050);scan.rotation.x=-side*.33;
    box(root,amber,x,.920,z+side*.115,r*1.62,.012,.021);
    if(side===-1){
     box(root,rubber,x+r*.30,1.031,z+.082,r*1.02,.092,.113).rotation.x=.34;
     box(root,podFace,x+r*.30,1.083,z+.086,r*.75,.009,.068).rotation.x=.34;
    }
   }
  }
  box(root,rubber,x,.803,0,w+.003,.071,.931);
  for(const side of [-1,1])box(root,edge,x+side*Math.min(.109,w*.46),.456,0,.009,.851,.906);
 }
 for(const [i,l] of parsed.entries()){
  const w=l.width*.5-.004,hinges=edges[i].map((x,j)=>{
   const h=new T.Group(),side=j?-1:1;h.position.set(x,.045,0);root.add(h);
   // The steel hinge rises visibly from the cabinet at the stationary
   // boundary. The leaves do not hang unsupported above the floor.
   box(root,edge,x-side*.012,.997,.004,.030,1.232,.046);
   box(root,rubber,x-side*.013,1.614,.005,.031,.025,.044);
   box(h,glass,side*w*.5,1.015,0,w,1.245,.014);
   box(h,edge,side*w,.995,0,.010,1.258,.021);
   box(h,edge,side*w*.50,.402,0,w,.018,.022);
   if(l.accessible&&j===0){
    const ico=print(T,132,128,(g,W,H)=>{
     g.fillStyle='#e6efed';g.lineWidth=8;g.strokeStyle='#e6efed';
     g.beginPath();g.arc(58,39,10,0,Math.PI*2);g.fill();
     g.beginPath();g.moveTo(56,51);g.lineTo(61,77);g.lineTo(86,77);g.lineTo(96,95);g.lineTo(107,92);g.stroke();
     g.beginPath();g.arc(57,83,21,.05,Math.PI*1.59);g.stroke();
    });
    for(const s of [-1,1])plate(h,ico,side*w*.49,1.368,s*.012,.155,.151,s<0?Math.PI:0);
   }
   return {h,side};
  });
  readers.push({lane:l,hinges,dir:1,active:false});
 }
 for(const [a,b] of [[-width*.5,left],[right,width*.5]]){
  if(b-a<.022)continue;
  box(root,glass,(a+b)*.5,.951,0,b-a,1.725,.026);
  for(const x of [a,b])box(root,edge,x,.943,0,.032,1.845,.047);
  for(const y of [.077,1.814])box(root,edge,(a+b)*.5,y,0,b-a,.028,.040);
 }
 if(observers.stanchions!==false){
  for(const side of [-1,1]){
   const x=side*(width*.5-.214),z=-1.06;
   drum(root,base,x,.024,z,.124,.043);drum(root,steel,x,.432,z,.026,.816);
   drum(root,nose,x,.853,z,.037,.080);
  }
 }
 if(observers.overhead!==false){
  const y=Number.isFinite(observers.signY)?observers.signY:2.28,w=Math.min(2.47,width*.86),h=.50,z=-.35;
  box(root,base,0,y,z,w,h,.077);
  plate(root,heading('SOUTH STATION',[['RED LINE  /  ALL TRAINS','#952c29'],['SILVER LINE  /  WATERFRONT','#646369']]),0,y,z-.041,w-.02,h-.018,Math.PI);
  plate(root,heading('EXIT  /  SOUTH STATION',[['COMMUTER RAIL  /  AMTRAK','#723644'],['SUMMER ST  /  ATLANTIC AVE','#4a565b']]),0,y,z+.041,w-.02,h-.018);
  for(const x of [-w*.353,w*.353])box(root,edge,x,y+.309,z,.023,.123,.023);
 }
 if(quality!=='low')for(const [i,l] of parsed.entries())box(root,nose,l.x-l.width*.5,.768,i%2?.205:-.087,.009,.028,.055);
 batch(root);
 function update(fare){
  const tag=fare?.held,id=tag&&typeof tag==='object'?tag.id:tag,side=fare?.from??tag?.from;
  for(const r of readers){
   const q=id===r.lane.id?clamp(Number(fare?.open)||0,0,1):0;
   if(q>0&&!r.active){r.active=true;r.dir=side==='paid'||!side&&r.lane.direction==='exit'?-1:1;}
   if(q===0)r.active=false;
   for(const {h,side:s} of r.hinges)h.rotation.y=-s*r.dir*(Math.PI*.5)*Math.min(1,q*1.09);
  }
 }
 return {root,update,lanes:parsed};
}
