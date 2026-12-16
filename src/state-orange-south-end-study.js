import * as T from 'three';
import {landmarkKit,disposeDistrict} from './landmark-kit.js';
import {statePathways} from './state-pathways.js';

const s=statePathways(),edge=id=>[...s.adjacency.values()].flat().find(e=>e.id===id);
// The 2018 photograph labels this stair as Orange-to-Orange. A Blue line
// direction sign at its base does not make it the 24-riser Old House leg.
export const STATE_OAK_SOUTH_STAIR=Object.freeze({
 name:'Oak Grove south end towards the Forest Hills passage',platform:'70023',
 up:'state-080',down:'state-079',risers:Math.abs(edge('state-080').risers),
 oldHousePeer:'state-093',oldHouseRisers:Math.abs(edge('state-093').risers),
 edge:1.51,deck:1.145,wall:5.98,width:1.84,clearance:4.17,flight:5.78,rise:.173,
 reference:'Pi.1415926535 December 27, 2018: south end of northbound platform; GTFS adjacency inferred, no geotag'
});
const q=STATE_OAK_SOUTH_STAIR;
export function stateOakSection(){
 return {platform:q.platform,height:q.deck,edge:q.edge,wall:q.wall,headroom:q.clearance,
  lowerStair:[4.12,q.deck,9.06],illustrativeUpper:[4.12,q.deck+q.rise*q.risers,9.06+q.flight],
  physical:false,railRegistered:false,oldHouse:false};
}
function finish(m,key,fragment){
 m.customProgramCacheKey=()=> 'State orange material · '+key;m.onBeforeCompile=s=>{
  s.vertexShader=`varying vec3 osm;
`+s.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
   vec4 q=vec4(transformed,1.);
   #ifdef USE_INSTANCING
   q=instanceMatrix*q;
   #endif
   osm=(modelMatrix*q).xyz;`);
  s.fragmentShader=`varying vec3 osm;
 float seedS(vec2 p){return fract(sin(dot(p,vec2(23.519,51.173)))*41385.78);}
`+
   s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     vec3 p=osm;
     vec3 n=normalize(cross(dFdx(p),dFdy(p)));
     vec2 st=abs(n.y)>.67?p.xz:vec2(abs(n.x)>.55?p.z:p.x,p.y);
     ${fragment}`);
 };
 return m;
}
export function makeStateOakSouthEndStudy({quality='high',trainLights=true}={}){
 const k=landmarkKit('State lower Orange south end study',quality),{group,box,rod,cyl,mat}=k;
 const s=stateOakSection(),edge=-q.edge,wall=-q.wall;
 // Author convenient elevations with the deck at local negative X, then
 // reflect in one group: in the actual south-facing photo the track is right.
 group.scale.x=-1;
 const y=s.height,roof=s.headroom,start=-40,end=18,mid=(start+end)*.5,L=end-start;
 const creme=finish(mat(0xc3bb9b,.32),'buttermilk glazed block',`
  vec2 g=st/vec2(.144,.153),t=fract(g),a=fwidth(g);vec2 b=min(t,1.-t);
  float seam=smoothstep(.021-a.x,.040+a.x,b.x)*smoothstep(.025-a.y,.054+a.y,b.y);
  diffuseColor.rgb*=mix(.70,.927+seedS(floor(g))*.103,seam);
 `);
 const orange=finish(mat(0xb55b22,.29),'burnt orange square shafts',`
  vec2 t=st/vec2(.105,.158),q=min(fract(t),1.-fract(t)),w=fwidth(t)*.60;
  float edge=smoothstep(.02-w.x,.044+w.x,q.x)*smoothstep(.02-w.y,.045+w.y,q.y);
  diffuseColor.rgb=mix(vec3(.36,.32,.22),diffuseColor.rgb*(.91+.16*seedS(floor(t))),edge);
 `);
 const safety=finish(mat(0x978642,.79),'blackened platform-side yellow modules',`
  vec2 t=fract(st*11.8);float dots=1.-smoothstep(.171,.250,length(t-.5));
  float f=seedS(floor(st*11.8));diffuseColor.rgb*=.87+dots*.20+f*.13;
 `);
 const pavers=finish(mat(0x676361,.69),'dark staggered klinker',`
  float row=floor(st.y/.114);vec2 g=vec2(st.x/.216+mod(row,2.)*.5,st.y/.114);
  vec2 t=fract(g),q=min(t,1.-t),w=fwidth(g)*.75;
  float edge=smoothstep(.025-w.x,.066+w.x,q.x)*smoothstep(.034-w.y,.071+w.y,q.y);
  float scuffs=smoothstep(.53,1.,sin(st.x*12.7+sin(st.y*.67))*sin(st.y*21.3));
  diffuseColor.rgb*=mix(.65,.80+.34*seedS(floor(g))+.085*scuffs,edge);
 `);
 const coal=finish(mat(0x2a2c2d,.79),'black sealed wall and trowel marks',`
  vec2 g=st*71.1;float fade=1.-smoothstep(.13,.91,max(fwidth(g.x),fwidth(g.y)));
  float pores=(seedS(floor(g))-.43)*.263*fade;
  float joint=exp(-abs(fract(st.y/.516)-.065)*29.);
  float marks=sin(st.x*1.37+sin(st.y*2.86))*cos(st.y*11.7-st.x*.16);
  diffuseColor.rgb*=.88+.142*marks+pores-joint*.23;
 `);
 const lip=mat(0xc7a64a,.65),gravel=mat(0x343130,.90),steel=mat(0x787871,.45,.66),red=mat(0x65332a,.54,.24);
 const plate=mat(0x464a49,.67),concrete=mat(0x817c6d,.82),tie=mat(0x3e3124,.95);
 const lens=new T.MeshStandardMaterial({color:0xf7f8fa,emissive:0xe8eeff,emissiveIntensity:3.11,roughness:.38});
 const dark=mat(0x262726,.69),offWhite=mat(0xaaa394,.67);
 box(-3.744,y-.105,mid,4.528,.21,L,pavers);box(edge,y-.24,mid,.12,.48,L,coal);
 box(edge-.277,y+.008,mid,.542,.017,L,safety);box(edge-.025,y-.014,mid,.049,.051,L,lip);
 box(.20,-.14,mid,3.65,.29,L,gravel);box(1.75,1.95,mid,.151,3.92,L,coal);
 box(1.69,2.27,mid,.23,.202,L,plate);box(1.66,1.99,mid,.069,.057,L,red);
 rod([1.63,3.15,start],[1.63,3.15,end],.035,steel,7);rod([1.66,3.37,start],[1.66,3.37,end],.038,red,7);
 for(let z=start+.31;z<end;z+=.598){
  box(0,.004,z,2.59,.13,.224,tie);
  for(const x of [-.72,.72])box(x,-.009,z,.247,.051,.164,plate);
 }
 for(const x of [-.718,.718]){
  box(x,.065,mid,.066,.075,L,steel);box(x,-.009,mid,.137,.067,L,plate);
 }
 box(1.105,.155,mid,.19,.08,L,dark);box(1.128,.225,mid,.125,.059,L,steel);
 const roofSide=-3.80;
 box(-2.45,roof+.084,-17.5,8.50,.167,45,coal);
 box(-.73,roof+.084,11.5,5.07,.167,13,coal);
 box(-6.24,roof+.084,11.5,2.24,.167,13,coal);
 const stripes=(x,z,h0,h1,span,depth)=>{
  for(let h=h0,j=0;h<h1;h+=.224,j++){
   const H=Math.min(.224,h1-h);
   box(x,h+H/2,z,depth,H-.002,span,j<2||j%4<2?creme:orange);
  }
 };
 box(wall,y+1.396,-16.14,.131,2.792,47.72,creme);
 box(wall+.037,y+.109,-16.14,.123,.219,47.72,orange);
 stripes(-5.96,13.47,y,y+3.62,7.41,.15);
 for(let z=start+1.7;z<end-1;z+=4.34){
  if(z>9.2)continue;
  box(-2.61,(roof+y)/2,z,.558,roof-y,.486,orange);
  box(-2.61,roof-.123,z,.667,.24,.626,concrete);
 }
 for(const x of [-5.11,-4.82,-3.72,-3.55,-3.21,-3.03,-2.48,-2.31]){
  rod([x,roof-.134,start],[x+.03,roof-.134,7.93],x< -4.6?.030:.042,x===-3.21?red:steel,8);
 }
 for(let z=start+2.11;z<7.38;z+=3.63){
  box(roofSide,roof-.175,z,4.38,.10,.173,dark);
  box(roofSide+.05,roof-.251,z,4.04,.052,.095,lens);
  box(-2.28,roof-.079,z+.102,.20,.202,.25,plate);
  if(trainLights&&z>-15){
   const l=new T.PointLight(0xfff6e8,7.5,7.6,1.84);l.position.set(-4.28,roof-.365,z+.01);group.add(l);
  }
 }
 // Camera looks towards the south along the rail. Real stairs rise at
 // left, with the deck nose and a black bore held visibly on the right.
 const [xx,Y,Z]=s.lowerStair,x=-xx,U=q.flight/q.risers,w=q.width;
 const stepTop=i=>Y+i*q.rise;
 for(let i=0;i<q.risers;i++){
  const t=stepTop(i+1),z=Z+(i+.5)*U;
  box(x,t-.087,z,w,.174,U+.010,concrete);
  box(x,t+.003,z-U*.41,w-.022,.014,.057,steel);
  box(x,t+.010,z-U*.29,w-.037,.004,.025,dark);
  stripes(x-w*.545,z,Y-.021,t+1.32,U+.025,.153);
  const a=x+w*.553, h0=Y-.009;
  box(a,(t+h0)*.5,z,.143,t-h0,U+.008,coal);
  box(a,t+.072,z,.223,.144,U+.025,concrete);
 }
 for(const a of [-1,1]){
  const X=x+a*(w*.5-.073);
  rod([X,Y+.79,Z-.042],[X,stepTop(q.risers)+.88,Z+q.flight+.039],.026,steel,9);
  for(const i of [0,4,9,14,19]){
    const z=Z+i*U,t=stepTop(i);
    rod([X,t+.55,z],[X+a*.062,t+.34,z],.016,steel,6);
  }
 }
 const landingY=stepTop(q.risers),top=Z+q.flight;
 box(x,landingY-.11,top+.61,w+.30,.22,1.25,pavers);
 box(x-1.03,landingY+.98,top+1.25,.22,2.11,2.62,orange);
 box(x,landingY+.97,top+2.20,w+.27,2.01,.145,orange);
 box(x,landingY+2.10,top+.99,w+.91,.126,2.66,coal);
 box(x,landingY+1.994,top+.89,w*.79,.043,.147,lens);
 rod([x-1.03,Y+2.10,Z],[x-1.03,landingY+2.08,top],.035,red,8);
 const sign=(text,X,Y,Z,blue=true,w=2.21,h=.37,wallMount=false)=>{
  if(typeof document==='undefined')return;
  const c=document.createElement('canvas');c.width=896;c.height=166;
  const b=c.getContext('2d');b.fillStyle=blue?'#cbd2cb':'#571d1c';b.fillRect(0,0,896,166);
  if(blue){b.fillStyle='#1e498d';b.fillRect(9,11,880,90);}
  b.textBaseline='middle';b.textAlign='center';b.fillStyle='#eeece1';
  b.font='bold 68px Arial';b.fillText(text,448,blue?56:83,856);
  if(blue){b.fillStyle='#292e2d';b.font='bold 39px Arial';b.fillText('ORANGE LINE · FOREST HILLS',448,132,833);}
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),side:T.DoubleSide}));
  m.material.map.colorSpace=T.SRGBColorSpace;m.material.side=T.FrontSide;
  m.position.set(X,Y,Z);m.rotation.y=wallMount?Math.PI*.5:Math.PI;
  // Counter-reflect lettering UVs along with the outer spatial mirror.
  const uv=m.geometry.attributes.uv;for(let i=0;i<uv.count;i++)uv.setX(i,1-uv.getX(i));
  group.add(m);
 };
 sign('BLUE LINE',wall+.117,roof-.375,6.86,true,2.07,.338,true);
 box(-5.04,roof-.164,Z-.753,1.25,.208,.361,coal);
 box(-5.04,roof-.278,Z-.723,1.12,.038,.136,lens);
 // Rough ribbed train-side bore, exposed fixed racks and clips; separate
 // body of the stair from the maintenance panel by a visible clear strip.
 for(const v of [8.24,12.32])box(1.64,2.11,v,.16,2.69,.125,coal);
 box(-2.70,y+1.16,Z+.81,.403,2.31,.30,plate);
 sign('DANGER',-2.70,y+1.487,Z+.64,false,.32,.109);
 box(-5.77,y+.98,Z-1.95,.187,.302,.298,steel);
 box(-5.663,y+1.18,Z-1.956,.044,.114,.298,plate);
 for(const z of [-11.6,-23.2,-36.8]){
  box(-5.43,y+.403,z,.59,.101,2.42,mat(0x786348,.58));
  for(const a of [-.88,.88])rod([-5.61,y+.098,z+a],[-5.50,y+.505,z+a],.030,plate,8);
  box(wall+.102,y+1.581,z+.19,.04,.94,3.40,offWhite);
 }
 if(trainLights){const d=new T.PointLight(0xffe4c5,20,8.7,1.76);d.position.set(-4.32,landingY+1.80,top+.27);group.add(d);}
 k.finish();
 return {root:group,section:s,layoutOnly:true,dispose(){disposeDistrict(group);}};
}
