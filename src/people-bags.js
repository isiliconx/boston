import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), Q=()=>new T.Quaternion();
const cache=new Map();
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const skins={
 daypack:{color:0x475c60, web:0x596869, pocket:0x394b54, seam:0x849391},
 campus:{color:0x7a634b,web:0x695c4d,pocket:0x665448,seam:0x9c896d},
 sling:{color:0x50636d,web:0x576473,pocket:0x384b53,seam:0x84919a},
};
// Normalized garment contacts measured against the existing near/far
// meshes: the shoulder crest runs nearly 6 cm above the old flat strap
// bridge, and each chest panel needs a different path around the ribs.
const profile={
 maya:{shoulder:[.266,.312,.292,.249],front:[.064,.128,.161,.153,.143,.133],sling:[.158,.176,.166,.150,.074]},
 sam:{shoulder:[.244,.333,.324,.277],front:[.088,.126,.154,.162,.161,.151],sling:[.169,.188,.184,.174,.092]},
 harper:{shoulder:[.274,.319,.307,.257],front:[.071,.114,.144,.165,.152,.142],sling:[.143,.185,.190,.174,.126]},
 jordan:{shoulder:[.269,.333,.324,.271],front:[.095,.123,.151,.156,.150,.142],sling:[.159,.184,.194,.178,.125]},
};
export function bagHarness(kind,id){
 const fit=profile[id]??profile.sam,{shoulder:s,front:f,sling:g}=fit;
 // One unbroken padded crown, from the upper bag seam and back of the
 // shoulder to the inside of the upper arm. Only the final return
 // disappears under the arm as real webbing would.
 const crown=[[.112,s[0],-.068],[.119,s[1],.006],[.119,s[2],.051],[.117,s[3],.083]];
 if(kind==='sling')return [[
  [-.244,-.121,-.053],[-.146,-.052,-.117],[.015,.066,-.133],[.104,.190,-.098],...crown,
  [.114,.199,.108],[.102,.148,g[0]],[.052,.088,g[1]],[.006,.041,g[2]],[-.085,-.019,g[3]],
  [-.146,-.046,g[4]],[-.179,-.087,.095],[-.218,-.117,.050],[-.244,-.129,-.010],[-.244,-.121,-.053]
 ]];
 const one=[
  [.094,.132,-.168],[.108,.196,-.118],...crown,
  [.118,.223,f[0]+.025],[.119,.174,f[1]],[.120,.127,f[2]],[.121,.087,f[3]],
  [.122,.031,f[4]],[.131,-.050,f[5]],[.155,-.102,.124],[.180,-.139,.079],
  [.178,-.158,-.009],[.150,-.165,-.075],[.111,-.155,-.142],
 ];
 return [-1,1].map(k=>one.map(([x,y,z])=>[k*x,y,z]));
}
const matte=new T.MeshStandardMaterial({name:'Rider · canvas, nylon and webbing',roughness:.89,metalness:.025,vertexColors:true});

// One visible mesh per carrier. Body, trim, seam and straps are original
// procedural geometry with vertex colours; no new texture, scanner or pack.
function shell(meshes,co,rounds,sides=16){
 const verts=[],indices=[],colors=[],col=new T.Color(co);
 for(let j=0;j<rounds.length;j++){
  const [y,w,d,cz,off=0]=rounds[j],shade=.86+.14*Math.sin(Math.PI*j/(rounds.length-1));
  for(let k=0;k<sides;k++){
   const a=Math.PI*2*k/sides,x=Math.sin(a),z=Math.cos(a);
   verts.push(off+Math.sign(x)*Math.pow(Math.abs(x),.78)*w,y,cz+Math.sign(z)*Math.pow(Math.abs(z),.79)*d);
   colors.push(col.r*shade,col.g*shade,col.b*shade);
   if(j){
    const A=(j-1)*sides+k,B=(j-1)*sides+(k+1)%sides,C=j*sides+k,D=j*sides+(k+1)%sides;
    indices.push(A,B,C,B,D,C);
   }
  }
 }
 for(let k=1;k<sides-1;k++){
  indices.push(0,k+1,k);
  const n=(rounds.length-1)*sides;indices.push(n,n+k,n+k+1);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();meshes.push(g.toNonIndexed());g.dispose();
}
function add(meshes,g,color){
 const n=g.attributes.position.count,c=new T.Color(color),colors=new Float32Array(n*3);
 for(let j=0;j<n;j++){colors[j*3]=c.r;colors[j*3+1]=c.g;colors[j*3+2]=c.b;}
 g.setAttribute('color',new T.BufferAttribute(colors,3));g.deleteAttribute('uv');
 if(g.index){meshes.push(g.toNonIndexed());g.dispose();}else meshes.push(g);
}
function soft(meshes,c,x,y,z,w,h,d,r,tilt=0){
 add(meshes,new RoundedBoxGeometry(w,h,d,1,r).rotateZ(tilt).translate(x,y,z),c);
}
function piping(meshes,c,points,r=.004){
 const curve=new T.CatmullRomCurve3(points.map(p=>V(...p)));
 add(meshes,new T.TubeGeometry(curve,Math.max(8,points.length*2),r,5,false),c);
}
function web(meshes,c,points,width){
 const curve=new T.CatmullRomCurve3(points.map(p=>V(...p))),N=23,data=[],ids=[];
 for(let i=0;i<=N;i++){
  const t=i/N,a=curve.getPoint(t),u=curve.getTangent(t);
  const w=V(.97,-.19,0).addScaledVector(u,-u.dot(V(.97,-.19,0))).normalize();
  const v=V().crossVectors(u,w).normalize();
  const pad=clamp((a.y-.174)/.101,0,1)*clamp((.154-a.z)/.071,0,1);
  const half=width*.5*(.79+.18*Math.sin(Math.PI*t)+.23*pad);
  const edge=.0021+.0039*pad;
  for(const j of [-1,1])for(const k of [-1,1]){
   const b=a.clone().addScaledVector(w,half*j).addScaledVector(v,k*edge);data.push(...b.toArray());
  }
  if(i)for(const [j,k]of [[0,2],[2,3],[3,1],[1,0]]){
   const p=(i-1)*4,q=i*4;ids.push(p+j,p+k,q+j,p+k,q+k,q+j);
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(data,3));g.setIndex(ids);g.computeVertexNormals();add(meshes,g,c);
}
function mount(kind,style){
 const keys=skins[kind]??skins.daypack;const tone=new T.Color(keys.color).lerp(new T.Color(style.bag||keys.color),.24);
 const key=kind+':'+style.id+':'+tone.getHexString();
 if(cache.has(key))return cache.get(key);
 const body=[], straps=[], {web:webColor,pocket,seam}=keys;
 const fit=profile[style.id]??profile.sam;
 if(kind==='sling'){
  shell(body,tone,[[-.267,.056,.018,-.030,-.179],[-.245,.097,.047,-.054,-.184],[-.094,.112,.056,-.065,-.188],[-.050,.098,.043,-.063,-.182],[-.027,.065,.024,-.059,-.176]]);
  soft(body,pocket,-.185,-.158,-.116,.175,.134,.025,.022,.08);
  piping(body,seam,[[-.268,-.105,-.133],[-.186,-.095,-.137],[-.098,-.109,-.126]],.0024);
  web(straps,webColor,bagHarness(kind,style.id)[0],.033);
  soft(straps,seam,.048,.081,fit.sling[1]+.005,.027,.011,.006,.003,-.85);
 }else{
  const tall=kind==='daypack',w=tall?.151:.141,h=tall?.205:.175;
  shell(body,tone,[[-h,.089,.020,-.155],[-h+.023,.121,.048,-.172],[-h+.065,w,.071,-.178],
   [.048,w,.083,-.172],[.110,w*.94,.068,-.159],[h-.026,w*.78,.046,-.150],[h,w*.49,.022,-.142]]);
  shell(body,pocket,[[-.164,.059,.010,-.235],[-.141,w*.77,.023,-.243],[-.062,w*.80,.026,-.255],[-.029,w*.67,.016,-.253],[-.013,w*.46,.006,-.249]]);
  piping(body,seam,[[-w*.74,.022,-.237],[-w*.69,.098,-.226],[-w*.33,.145,-.209],[w*.24,.151,-.208],[w*.72,.093,-.224],[w*.83,.032,-.238]],.0024);
  piping(body,seam,[[-w*.73,-.058,-.272],[-w*.38,-.043,-.278],[w*.43,-.046,-.277],[w*.72,-.066,-.269]],.0021);
  piping(body,webColor,[[-.041,h-.010,-.145],[-.030,h+.032,-.152],[.028,h+.034,-.153],[.041,h-.009,-.148]],.007);
  soft(body,0xc0ab8b,.048,-.050,-.279,.011,.021,.005,.002,.24);
  for(const points of bagHarness(kind,style.id))web(straps,webColor,points,.036);
  for(const k of [-1,1])soft(straps,seam,k*.121,.087,fit.front[3]+.005,.036,.011,.007,.003,k*.08);
 }
 const visible=mergeGeometries([...body,...straps]),stowed=mergeGeometries(body);
 for(const g of [...body,...straps])g.dispose();
 visible.computeBoundingSphere();stowed.computeBoundingSphere();
 const kit={visible,stowed};cache.set(key,kit);return kit;
}

export function carryChoice(roll,neighbors=[],{tight=false}={}){
 if(!Number.isFinite(roll)||roll>=(tight?.35:.46))return false;
 // Nearby people may own another item, but not a wall of identical packs.
 const close=neighbors.filter(a=>a.distance<4.6&&a.kind);
 if(close.length>=2||close.some(a=>a.distance<1.85))return false;
 if(close.some(a=>a.kind!=='sling'))return roll<.24?'sling':false;
 if(close.some(a=>a.kind==='sling'))return roll<.19?'campus':false;
 return roll<.142?'daypack':roll<.295?'campus':'sling';
}

export function makeWornBag(visual,spine,rig,style,kind){
 if(!kind||!spine)return null;
 if(kind===true)kind=style.id==='maya'?'sling':'daypack';
 if(kind==='tote')return makeHandTote(visual,rig,style);
 const geo=mount(kind,style),mesh=new T.Mesh(geo.visible,matte);
 mesh.name='Rider carrying '+kind;mesh.castShadow=false;mesh.receiveShadow=true;
 const actorQ=Q(),bodyQ=Q(),originQ=Q(),at=V(),l=V(),r=V();
 const shoulder=(name,v)=>rig.getObjectByName(name)?.getWorldPosition(v);
 const L=shoulder('upperarm_l',l),R=shoulder('upperarm_r',r);
 const breadth=L&&R?L.distanceTo(R):.349,H=clamp(style.height/1.72,.90,1.13);
 const S=clamp(breadth/.349,.88,1.17);
 visual.getWorldQuaternion(actorQ).invert();
 originQ.copy(actorQ).multiply(spine.getWorldQuaternion(bodyQ)).invert();
 visual.add(mesh);
 function update({seated=false,floor=false,side=1,phase=0}={}){
  mesh.visible=!seated||floor;
  if(!mesh.visible)return;
  if(floor){
   mesh.geometry=geo.stowed;mesh.position.set(side*.25,.198,.087);
   if(kind==='sling'){mesh.position.x+=.10;mesh.position.y+=.054;}
   mesh.scale.set(.88,.86,.88);mesh.rotation.set(-.07,phase*.48,.045);
  }else{
   mesh.geometry=geo.visible;
   visual.worldToLocal(spine.getWorldPosition(at));
   mesh.position.copy(at);mesh.position.y+=.013;
   visual.getWorldQuaternion(actorQ).invert();
   mesh.quaternion.copy(actorQ).multiply(spine.getWorldQuaternion(bodyQ)).multiply(originQ).normalize();
   mesh.scale.set(S,H,S*.75+.25);
  }
 }
 update();
 return {mesh,update,kind};
}

const toteCache=new Map();
function makeHandTote(visual,rig,style){
 const color=new T.Color(0x717169).lerp(new T.Color(style.bag??0x625b4b),.43);
 const key=color.getHexString();
 if(!toteCache.has(key)){
  const shapes=[];
  shell(shapes,color,[[-.408,.139,.057,-.008],[-.388,.153,.073,-.008],
   [-.28,.167,.081,-.006],[-.18,.180,.086,-.003],[-.114,.177,.071,-.002],[-.098,.160,.061,0]],14);
  const darker=color.clone().multiplyScalar(.62),edge=color.clone().lerp(new T.Color(0xb2a28a),.34);
  piping(shapes,edge,[[-.157,-.105,.045],[-.086,-.113,.057],[.085,-.113,.058],[.16,-.104,.045]],.0033);
  piping(shapes,darker,[[-.16,-.107,-.045],[-.090,-.112,-.055],[.083,-.113,-.055],[.158,-.105,-.044]],.0034);
  for(const sign of [-1,1]){
   const a=[[-.109,-.151,.067*sign],[-.106,-.076,.070*sign],[-.051,-.010,.038*sign],
    [-.016,.007,.021*sign],[.026,.007,.021*sign],[.074,-.026,.044*sign],[.111,-.094,.071*sign],[.111,-.157,.067*sign]];
   web(shapes,edge,a,.021);
   for(const x of [-.110,.111]){
    soft(shapes,darker,x,-.139,sign*.077,.040,.051,.010,.008,.012);
    soft(shapes,edge,x,-.143,sign*.083,.026,.005,.006,.002);
   }
  }
  soft(shapes,darker,.044,-.25,.079,.153,.102,.015,.018,-.03);
  // Original tote outline and open-seam treatment, no printed sponsor marks.
  soft(shapes,edge,.073,-.233,.089,.021,.012,.004,.002,-.03);
  const geo=mergeGeometries(shapes,false);for(const g of shapes)g.dispose();
  geo.computeBoundingSphere();toteCache.set(key,geo);
 }
 const mesh=new T.Mesh(toteCache.get(key),matte);mesh.name='Shoulder-free canvas tote';
 const left=rig.getObjectByName('hand_l'),right=rig.getObjectByName('hand_r');
 const q=style.bag??0,hand=(q%2?left:right)??right??left;
 visual.add(mesh);const grip=V();let sway=0,lastX=null,lastZ=null;
 function update({seated=false,floor=false,side=1,phase=0,reduced=false,stopped=false}={}){
  mesh.visible=!!hand&&(!seated||floor);
  if(!mesh.visible){lastX=lastZ=null;sway=0;return;}
  if(floor){
   mesh.position.set(side*.25,.416,.060);mesh.rotation.set(0,phase*.21,0);mesh.scale.setScalar(.96);
   lastX=lastZ=null;return;
  }
  visual.worldToLocal(hand.getWorldPosition(grip));
  const s=Math.sign(grip.x)||1;
  const stride=lastZ===null?0:grip.z-lastZ,turn=lastX===null?0:grip.x-lastX;
  sway+=((reduced||stopped?0:clamp(stride*3.4,-.127,.127))-sway)*.21;
  mesh.position.set(grip.x+s*.045,grip.y-.061,grip.z+.019);
  mesh.rotation.set(sway,Math.PI*.5+s*.053,clamp(-turn*2.2,-.08,.08));
  mesh.scale.setScalar(.96);lastX=grip.x;lastZ=grip.z;
 }
 update();
 return {mesh,update,kind:'tote',handSide:hand===left?1:-1};
}
