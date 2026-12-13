import * as T from 'three';
import {MeshBatch,boundsOf,polygon,unpack} from './city-geometry.js';

// Footprints are actual MassGIS roofprints. Heights/vertical breaks are
// from the owner, architect and Skyscraper Center records noted in docs/city.md.
const stock=[
 {name:'200 Clarendon',id:27087,key:'-4,1',type:0,height:240.8,stories:60,spacing:1.83,skin:0x506477,roof:0x566168,gap:[.11,.171]},
 {name:'Prudential',id:31499,key:'-5,2',type:1,height:223.22,stories:51,spacing:1.75,skin:0x8b8274,roof:0x62625b,gap:[.19,.24]},
 {name:'One Dalton',id:127440,key:'-6,2',type:2,height:226.15,stories:61,spacing:2.21,skin:0x526777,roof:0x566267,gap:[.085,.132],levels:[[0,.927,1],[.927,.972,.984],[.972,1,.945]]},
 {name:'111 Huntington',id:32616,key:'-5,2',type:3,height:158.65,stories:35,spacing:2.29,skin:0xa28f7e,roof:0x6b6460,gap:[.16,.19]},
 {name:'Raffles Boston',id:119213,key:'-4,2',type:4,height:131.0,stories:35,spacing:2.39,skin:0x59666c,roof:0x58636b,gap:[.121,.15],levels:[[0,.21,.92],[.21,.975,1],[.975,1,.88]]},
 {name:'Main Street waterfront',id:91004345,key:'-5,-2',type:5,stories:16,spacing:3.29,skin:0x9b877b,roof:0x5c5c55,gap:[.19,.22],levels:[[0,.235,1],[.235,.956,.985],[.956,1,.83]]},
 {name:'Broad Canal slab',id:91014070,key:'-5,-2',type:6,stories:13,spacing:2.86,skin:0x636d76,roof:0x596369,gap:[.115,.182]},
 {name:'Cambridge Parkway north',id:91014323,key:'-5,-3',type:7,stories:15,spacing:3.65,skin:0xa19e8c,roof:0x717369,gap:[.18,.21],levels:[[0,.785,1],[.785,.894,.95],[.894,.965,.88],[.965,1,.79]]},
 {name:'Cambridge Parkway east',id:91014295,key:'-5,-3',type:7,stories:15,spacing:3.61,skin:0x999589,roof:0x68695d,gap:[.17,.22],levels:[[0,.774,1],[.774,.886,.94],[.886,.956,.86],[.956,1,.76]]},
 {name:'Memorial Drive slab',id:91004090,key:'-7,-2',type:8,stories:29,spacing:3.05,skin:0x8c8779,roof:0x767166,gap:[.258,.255]},
];
export const RIVER_TOWER_IDS=new Set(stock.map(s=>s.id));
const C=n=>new T.Color(n);
const fpart=x=>x-Math.floor(x);
const h=(id,s)=>fpart(Math.sin(id*23.7811+s*97.5138)*39137.5681);
const ringArea=p=>p.reduce((n,[x,z],i)=>n+x*p[(i+1)%p.length][1]-z*p[(i+1)%p.length][0],0);
const aimAway=p=>ringArea(p)>0?[...p].reverse():p;
function worldPrint(s,data){
 const v=data.tiles[s.key]?.b?.find(a=>a[3]===s.id);if(!v)return null;
 const [x,z]=s.key.split(',').map(n=>+n*data.tileSize);
 let ring=unpack(v[4],data.scale)[0].map(([a,b])=>[a+x,b+z]);
 return {ring:aimAway(ring),height:s.height??v[0]/data.scale};
}
function shell(s,data,ground,skin,top){
 const p=worldPrint(s,data);if(!p)return;
 const {ring,height}=p,B=boundsOf(ring),x=(B[0]+B[2])*.5,z=(B[1]+B[3])*.5,y=ground(x,z);
 if(ring.length<3||height<30||!Number.isFinite(y))return;
 const changes=s.levels??[[0,1,1]],period=height/s.stories;
 for(let k=0;k<changes.length;k++){
  const [t0,t1,size]=changes[k],ly=y+t0*height,hy=y+t1*height;
  const high=ring.map(([u,v])=>[x+(u-x)*size,z+(v-z)*size]);
  const cap=h(s.id,3)*.15+.88;
  top(high,hy,C(s.roof).multiplyScalar(cap),false,s);
  for(let i=0;i<high.length;i++){
   const a=high[i],b=high[(i+1)%high.length],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
   if(l<.17)continue;
   const n=[-dz/l,0,dx/l],cols=Math.max(1,Math.round(l/s.spacing));
   const tint=C(s.skin).multiplyScalar(.87+.17*h(s.id,i+13));
   const rng=h(s.id,0),v0=(ly-y)/period,v1=(hy-y)/period;
   skin([a[0],ly,a[1]],[b[0],ly,b[1]],[b[0],hy,b[1]],[a[0],hy,a[1]],n,[[0,v0],[cols,v0],[cols,v1],[0,v1]],tint,s,rng, i);
  }
 }
}
const hashGLSL=`
 float stable(vec2 uv){ vec3 p=fract(vec3(uv.xyx)*.1039);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z); }
 vec3 facadeRooms(vec2 p, vec2 theme, float night, float mask, float minification){
  float f=floor(p.y), u=floor(p.x), seed=theme.y;
  float row=stable(vec2(f,seed*73.5)), rowGroup=stable(vec2(floor(f*.39),seed*114.3));
  float occ=theme.x<2.? smoothstep(.37,.85,.67*row+.33*rowGroup):smoothstep(.29,.84,.37*row+.37*rowGroup+.26*stable(vec2(floor(u*.62),seed*33.1)));
  float group=floor(u/(theme.x==7.?1.65:2.81)+row*.84);
  float selection=stable(vec2(group+.66*f,seed*51.0+f*.32)), detail=stable(vec2(u+f*.447,seed*65.2+f));
  float rooms=smoothstep(.772,.911,selection*.55+occ*.49+detail*.22);
  float vacancy=1.-step(.985,stable(vec2(floor(group*.25),floor(f/9.)+seed*41.7)));
  float average=.020+.083*occ;
  float l=mix(mask*rooms*vacancy,average,minification);
  float shade=.33+.67*stable(vec2(u+seed*73.,f*1.52));
  vec3 temp=mix(vec3(1.04,.77,.55),vec3(.83,.94,1.095),smoothstep(.66,.93,selection*.79+detail*.25));
  // Concentrate the extra luminance in individual office bays, not the
  // unlit floor plates. Far windows retain aggregate energy as they shrink.
  float highRise=theme.x<2.?3.12:theme.x<5.?2.29:1.28;
  float taskLamp=smoothstep(.77,.966,detail)*smoothstep(.53,.95,selection);
  return temp*l*shade*night*highRise*(.82+1.96*taskLamp);
 }
`;

export function buildRiverTowers(data,ground){
 const bat=new MeshBatch(),meta=[],ribs=new MeshBatch();
 const stockMap=new Map();
 for(const s of stock){
  const prior=bat.size;
  shell(s,data,ground,(a,b,c,d,n,uv,col,s,seed,side)=>{
   bat.quad(a,b,c,d,n,uv,col);
   for(let j=0;j<4;j++)meta.push(s.type,seed,s.gap[0],s.gap[1]);
   // Three levels of facade articulation; the photographically important
   // broad horizontal highlights are actual shallow setbacks/cornices.
   const H=d[1]-a[1];
   const [bands,depth,trim]=s.type===1?[[.06,.316,.659,.985],.086,0x8c887b]:s.type===3?[[.13,.38,.62,.85,.981],.29,0x9c8d79]:s.type===5?[[.14,.24,.45,.71,.935],.29,0xa18e80]:s.type===7?[[.11,.28,.47,.66,.78,.94],.35,0xa8a396]:s.type===8?[[.12,.44,.636,.963],.15,0x949288]:[[.31,.96],.088,0x63717e];
   if(Math.hypot(a[0]-b[0],a[2]-b[2])>5.5 && H>20){
    for(const v of bands){
     const y=a[1]+H*v,hh=s.type===1?.42:s.type>4?.34:.205;
     const p=(p,y)=>[p[0]+depth*n[0],y,p[2]+depth*n[2]];
     ribs.quad(p(a,y),p(b,y),p(b,y+hh),p(a,y+hh),n,null,C(trim));
    }
   }
  },(p,y,c)=>polygon(ribs,[p],y,c,.025));
  if(bat.size!==prior)stockMap.set(s.id,s.name);
 }
 const geometry=bat.geometry();
 geometry.setAttribute('towerMeta',new T.Float32BufferAttribute(meta,4));
 const night={value:0};
 const surface=new T.MeshStandardMaterial({vertexColors:true,roughness:.57,metalness:.24});
 surface.customProgramCacheKey=()=> 'different-Boston-river-facades-063';
 surface.onBeforeCompile=s=>{
  s.uniforms.bostonTowerNight=night;
  s.vertexShader='attribute vec4 towerMeta; varying vec4 towerProfile; varying vec2 towerBay;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n towerProfile=towerMeta; towerBay=uv;');
  s.fragmentShader='uniform float bostonTowerNight; varying vec2 towerBay; varying vec4 towerProfile;\n'+hashGLSL+s.fragmentShader;
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 scale=fwidth(towerBay),fr=fract(towerBay),raster=abs(fr-.5);
   vec2 g=.5-towerProfile.zw*.64;
   float average=smoothstep(.49,1.24,max(scale.x,scale.y));
   float pane=(1.-smoothstep(g.x-.048,g.x+max(.02,scale.x*.34),raster.x))*(1.-smoothstep(g.y-.084,g.y+scale.y*.38,raster.y));
   pane=mix(pane,.53,average);
   float u=floor(towerBay.x),v=floor(towerBay.y),seed=towerProfile.y,typ=towerProfile.x;
   float glassPattern=stable(vec2(u+seed*111.2,v+seed*271.0)),
    band=stable(vec2(floor(v*.12),seed*297.0)),
    story=stable(vec2(v,seed*121.0));
   bool smoothGlass=typ==0.||typ==2.||typ==4.||typ==6.;
   float sill=(1.-smoothstep(.031,.059+scale.y*.40,abs(fr.y-.18)))*(1.-average);
   float sunscreen=(1.-smoothstep(.012,.045+scale.x*.42,raster.x))*(1.-average);
   float corner=smoothstep(.34,.95,stable(vec2(floor(u*.25),seed*114.)));
   float diffusion=.84+.14*story+.12*glassPattern+.21*band;
   vec3 tinted=mix(vec3(.45,.51,.56),vec3(.88,1.00,1.11),glassPattern*.59+band*.28);
   vec3 concrete=diffuseColor.rgb*(.80+.17*band);
   if(smoothGlass){
    diffuseColor.rgb=mix(concrete*.80,concrete*tinted*diffusion, pane*.95);
    diffuseColor.rgb*=1.+.13*sill+.096*sunscreen;
   } else {
    diffuseColor.rgb=mix(concrete*(.86+.14*sill),concrete*tinted*(.31+.104*corner),pane*.96);
    if(typ==7.)diffuseColor.rgb*=1.+.19*sill;
   }
  `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=mix(smoothGlass?.41:.77,smoothGlass?.16:.29,pane);
   `).replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
    metalnessFactor=mix(smoothGlass?.47:.07,smoothGlass?.64:.34,pane);
   `).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    float separator=(1.-smoothstep(.22,.38+scale.x*.34,raster.x))*(1.-smoothstep(.175,.30+scale.y*.37,raster.y));
    float lightScope=min(.84,pane*separator);
    float filt=.43+.57*smoothstep(.08,.46,fr.y);
    totalEmissiveRadiance+=facadeRooms(towerBay,towerProfile.xy,bostonTowerNight,lightScope*filt,average)* (smoothGlass?.84:.66);
   `).replace('#include <opaque_fragment>',`
    vec3 eye=normalize(vViewPosition);
    vec3 mirror=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
    float specAngle=pow(clamp(1.-dot(normal,eye),0.,1.),2.28);
    float vHorizon=smoothstep(-.07,.27,mirror.y);
    vec3 fade=mix(vec3(.099,.117,.128),vec3(.33,.53,.72),vHorizon);
    float cloud=clamp(.65+.21*sin(dot(mirror.xz,vec2(6.912,4.88)))+.15*sin(mirror.y*13.+mirror.x*2.),.31,1.);
    outgoingLight+=fade*cloud*pane*mix(.09,.51,specAngle)*(smoothGlass?1.27:.41)*(1.-bostonTowerNight*.93);
    #include <opaque_fragment>
   `);
 };
 const opaque=new T.MeshStandardMaterial({vertexColors:true,roughness:.85,metalness:.14});
 const group=new T.Group();group.name='Boston & Cambridge · bespoke surveyed river towers';
 group.add(new T.Mesh(geometry,surface),new T.Mesh(ribs.geometry(),opaque));
 return {group,count:stockMap.size,update(n){night.value=n;},dispose(){group.traverse(o=>{if(o.geometry)o.geometry.dispose()});opaque.dispose();surface.dispose();group.removeFromParent();}};
}
export function reflectRiverTowers(data,ground,append){
 for(const s of stock){
  const p=worldPrint(s,data);if(!p)continue;
  const B=boundsOf(p.ring),x=(B[0]+B[2])*.5,z=(B[1]+B[3])*.5,y=ground(x,z);
  for(const [a,b,w] of s.levels??[[0,1,1]]){
   const r=p.ring.map(([u,v])=>[x+(u-x)*w,z+(v-z)*w]);
   append(s.key,[r],y+a*p.height,y+b*p.height,C(s.skin),s.id,s.spacing);
  }
 }
}
