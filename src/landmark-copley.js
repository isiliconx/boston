import {streetBand,streetRect} from './street-navigation.js';
import {dartmouthCurb,roadAxis} from './landmark-copley-curb.js';
import {copleyCars,boylstonAt} from './landmark-copley-traffic.js';
import {copleyBuildings} from './landmark-copley-buildings.js';
import {finishMicroGLSL} from './landmark-copley-finish.js';
import {photoLayer} from './materials.js';

// MBTA door-coecl-bpl, measured Back Bay block rotated into x east, z south.
// u follows Boylston ENE. v follows the Dartmouth Street frontage south.
const yaw=23.2*Math.PI/180,c=Math.cos(yaw),s=Math.sin(yaw);
const xy=(u,v)=>[c*u+s*v,-s*u+c*v];
const points=a=>a.map(([u,v])=>xy(u,v));
const f=(x,z)=>[c*x-s*z,s*x+c*z];
const august=f(81.8712,8.7769),library=[51,45],plaza=[94,57],fountain=[134.4,23.5],church=[162.2,62.5];
const sidewalks=[
 [[-266,boylstonAt(-266)+9.2],[55,boylstonAt(55)+9.2],[53,82],[-266,71.6]],
 [[69,boylstonAt(69)+9.2],[246,boylstonAt(246)+9.2],[242.3,92.3],[67,83.4]],
 [[-266,boylstonAt(-266)-9.2],[58,boylstonAt(58)-9.2],[60,-105],[-266,-105]],
 [[70,boylstonAt(70)-9.2],[247,boylstonAt(247)-9.2],[253,-110],[73,-110]],
 [[258,boylstonAt(258)+9.2],[415,boylstonAt(415)+9.2],[415,106],[253,93.5]],
 [[67,94.5],[241,104.1],[240,242],[58,242]],
 [[-265,83.9],[53,94],[49,244],[-265,244]]
];
const plan=(x,y)=>[61.5+(x-447)*.106,-7+(y-240)*.106+(x-447)*.0042];
const plazaOutline=[[534,371],[706,357],[1154,375],[1329,394],[1525,365],[1794,370],[2050,353],[2057,446],[1845,560],[1540,708],[1371,1081],[646,1039],[535,968],[521,640]];
const grove=[[632,528],[866,446],[1103,591],[1073,741],[653,626]];
const pool=[[139.7,20.7],[161.4,21.3],[161.2,27.22],[154.8,31.5],[145.8,31.06],[139.73,26.98]];
const facadeRect=(x,z,a,u0,v0,u1,v1)=>streetRect(u0,v0,u1,v1).map(([u,v])=>[x+Math.cos(a)*u+Math.sin(a)*v,z-Math.sin(a)*u+Math.cos(a)*v]);
// Surrounding façades are not explorable interiors. Footprints use the
// rendered face/structure origins in landmark-copley-buildings.js.
const buildingsWalk=[
 facadeRect(32.55,45.3,Math.PI/2-.055,-35.95,-69.5,35.95,0),
 facadeRect(174.1,65.25,-Math.PI/2-.048,-15,-43.99,15,-4.81),
 facadeRect(174.1,65.25,-Math.PI/2-.048,-19.49,-37.55,18.61,-14.85),
 [[160.7,106.6],[172.2,107.2],[174.6,112.8],[178.6,107.5],[196.5,108.5],[231.4,189.5],[219.9,189],[217.4,183.6],[213.8,188.5],[195.6,187.7]]
];
const crossings=[
 streetRect(51,7.15,73.4,12.9),streetRect(48,-16,53.3,9.2),
 streetRect(72.5,-16,77.6,12.9),
 streetRect(48,77.3,74.8,82.9),streetRect(49,96,74,101.25),
 streetRect(45.4,80.4,50.7,100.5),streetRect(68.5,80.9,73.8,101)
];
export const district={
 id:'copley',out:xy(1,0),width:1.55,
 navigation:()=>({
  // Only the modeled square precinct and adjacent street blocks. The
  // distant side-road ribbon and skyline are context, not a district.
  surfaces:[...sidewalks.slice(0,4), plazaOutline.map(q=>plan(...q)),...crossings,
   streetBand([-6,-.15],[8,.02],1.4)].map(points),
  solids:[...buildingsWalk,grove.map(q=>plan(...q)),pool].map(points)
 }),
 route:points([[0,0],[5,0],[14,.95],[25,2.1],[42,3],[50,11],library,[51,11],[72,10],[74,33],august,[81,51],plaza,[113,55],[132.5,52],[137.2,40.3],[136.8,33.1],fountain,[135.9,34.4],[150.9,36.8],[160,40],[163.5,49],church]),
 paths:[
  {points:points([[74,33],[76,59],[80,73],[96,75],[112,75],[116,80],[141,85.4],[151,86.1],[161,82.9],[163,71],church]),width:1.7},
  {points:points([[160,40],[172,34],[185,28],[198,22],[209,19.7]]),width:1.55},
  {points:points([library,[46,38],[44,37],[43,40],[43,50],[47,52],[50,51]]),width:1.15},
  {points:points([library,[49,63],[46,70],[44,72]]),width:1.4},
  {points:points([[113,55],[102,58],[101,69],[96,75]]),width:1.55},
  // Overlapping pavement strips open the full Dartmouth apron and central
  // plaza to walking. Keep the seat edge, tree wells and lawn outside them.
  {points:points([august,[76,40.3],[78.35,47],[79,51.4],[81,51]]),width:2.01},
  {points:points([[81,51],[84.5,48.8],[91.8,50.38],[98.3,52.45],[104.75,54.4],[114.4,56.5],[118.23,60.54],[112.65,64.61],[105.7,63.83],[101.3,61.46],[96.75,58.1],plaza]),width:2.86},
  {points:points([[81,51],[83,55.71],[88,57.4],plaza,[97.51,55.2],[103.2,59.88],[111.28,60.67],[114.4,56.5]]),width:2.9},
  {points:points([[81,51],[82.24,44.52],[86,45.44],[94.5,50.25],plaza]),width:2.1},
  {points:points([[97.51,55.2],[105.67,58.2],[114.4,56.5]]),width:2.86},
  {points:points([[84.5,48.8],[86.6,52.56],[90.72,55.22],plaza]),width:2.73}
 ],
 stops:[
  {at:xy(...library),look:xy(26,45),pitch:.36,name:'Boston Public Library',note:'Milford granite frames the three arches of McKim’s 1895 library.'},
  {at:xy(...august),look:xy(174.1,65.25),pitch:.308,name:'Dartmouth Street',note:'Look east across the square toward Trinity Church and 200 Clarendon.'},
  {at:xy(...plaza),look:xy(41,-38),pitch:.13,name:'Copley Square',note:'The new plaza and raised grove reopened ahead of the 2025 Marathon.'},
  {at:xy(...fountain),look:xy(180,58),pitch:.17,name:'Copley Fountain',note:'The restored fountain opened with the final phase in 2026.'},
  {at:xy(...church),look:xy(180,66),pitch:.43,name:'Trinity Church',note:'Richardson’s stone church stands beside 200 Clarendon’s glass tower.'}
 ],
 floor(x,z){
  const [u,v]=f(x,z),boy=boylstonAt(u),dart=62-v*.026;
  const road=Math.min(Math.abs(v-boy)-9.1,Math.abs(u-dart)-6.7);
  if(v>6&&v<14&&Math.abs(u-dart)<8.8)return Math.max(-.145,Math.min(0,(Math.abs(u-dart)-6.75)*.083));
  return road<-.20?-.145:0;
 }
};

export function buildDistrict(k){
 const K=k.THREE, group=k.group, textures=[],materials=[],parts=[];
 const activeRain={value:0},activeNight={value:0},copleyInverse={value:new K.Matrix4()};
 // Local light falloff and pools emulate unobtrusive plaza fixtures without
 // putting many dynamic point lights on the browser's shadow budget.
 const bpl0=xy(32.6,45.3),tr0=xy(171.8,64.2);
 const warmLight=new K.Vector3(.74,.51,.30);
 const aoCopley={lib:{value:new K.Vector2(...bpl0)},church:{value:new K.Vector2(...tr0)}};

 const put=(u,y,v,w,h,d,m,a=0)=>{const [x,z]=xy(u,v);k.box(x,y,z,w,h,d,m,yaw+a)};
 const circle=(u,y,v,rt,rb,h,m,n)=>{const [x,z]=xy(u,v);k.cyl(x,y,z,rt,rb,h,m,n)};
 const segment=(a,b,r,m,n)=>{const [x,z]=xy(a[0],a[2]),[xx,zz]=xy(b[0],b[2]);k.rod([x,a[1],z],[xx,b[1],zz],r,m,n)};
 const flat=(p,y,d,m)=>k.slab(points(p),y,d,m);
 const tree=(u,z,h,seed,y=0)=>{const [x,v]=xy(u,z);return k.tree(x,y,v,h,seed)};
 const lamp=(u,z,h=4.8)=>{const [x,v]=xy(u,z);return k.lamp(x,0,v,h)};
 const bench=(u,v,y=0,a=0)=>{const [x,z]=xy(u,v);return k.bench(x,y,z,yaw+a)};
 function mesh(geo,m,u,y,v,a=0){
  const [x,z]=xy(u,v),o=new K.Mesh(geo,m);o.position.set(x,y,z);o.rotation.y=yaw+a;
  o.castShadow=true;o.receiveShadow=true;group.add(o);parts.push(geo);return o;
 }
 function mat(color,roughness=.87,metalness=0){
  const m=new K.MeshStandardMaterial({color,roughness,metalness});materials.push(m);return m;
 }
 // Small locally authored micro-surface maps. World volume styling is independent
 // of imported photographs and survives a cold offline start.
 const rng=seed=>()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296};
 function pattern(kind,opt={}){
  const cv=document.createElement('canvas');cv.width=cv.height=256;const g=cv.getContext('2d');
  const rand=rng(opt.seed||6519),a=g.createImageData(256,256);
  const freq=kind==='grass'?45:kind==='asphalt'?42:29;
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
   const i=(y*256+x)*4;
   const coarse=Math.sin(x*.049)*Math.cos(y*.041)*2.4+Math.sin(x*.037+y*.057)*1.1;
   const v=opt.base||160;
   const n=(rand()-.5)*freq+coarse+(rand()>.982?39:0)-(rand()>.973?26:0);
   a.data[i]=v+n+(opt.tint?.[0]||0);a.data[i+1]=v+n+(opt.tint?.[1]||0);a.data[i+2]=v+n+(opt.tint?.[2]||0);a.data[i+3]=255;
  }
  g.putImageData(a,0,0);
  if(kind==='ashlar'){
   const s=32;g.lineWidth=1.3;
   for(let row=0;row<8;row++){
    const y=row*s;
    for(let xx=-42;xx<257;){
     const next=xx+32+rand()*49,r=(rand()-.5)*.29;
     g.fillStyle=r<0?'rgba(53,32,18,'+(-r*1.51)+')':'rgba(255,238,210,'+r*.94+')';
     g.fillRect(xx+1,y+1,next-xx-2,30);
     g.fillStyle='rgba(52,40,31,.54)';g.fillRect(xx,y,1.14,32);
     g.fillStyle='rgba(242,206,161,.14)';g.fillRect(xx+1.2,y+1.25,1.5,30);
     g.fillStyle='rgba(66,42,29,.32)';g.fillRect(xx,y+31,next-xx,1);
     xx=next;
    }
   }
  }
  if(kind==='paver'||kind==='brick'){
   const h=kind==='brick'?32:64,w=kind==='brick'?64:128;
   for(let i=0;i<256/h;i++)for(let j=-1;j<256/w;j++){
    g.fillStyle='rgba(40,36,33,'+(.03+.1*rand())+')';const u=j*w+w/2*(i%2);
    g.fillRect(u+1,i*h+1,w-2,h-2);
    g.fillStyle='rgba(58,62,62,.38)';g.fillRect(u,i*h,w,1);g.fillRect(u,i*h,1,h);
    g.fillStyle='rgba(245,238,217,.25)';g.fillRect(u+1,i*h+1,w-1,1);
   }
  }
  const m=new K.CanvasTexture(cv);m.wrapS=m.wrapT=K.RepeatWrapping;m.colorSpace=K.SRGBColorSpace;m.anisotropy=8;textures.push(m);return m;
 }
 // Per-meter UV for batched geometries, via material shader, retaining standard
 // light, AO, fog, maps and tone mapping. Compute relief in the same
 // metre-based UV frame as the visible seams: screen-quad derivatives
 // across tiny clipped edge fragments can produce non-finite highlights.
 function finish(color,kind,scale,options={}){
  const m=mat(color,options.roughness||.89),map=pattern(kind,options);
  m.map=map;
  const sampleName=kind==='ashlar'?'copley_sandstone':kind==='paver'||kind==='asphalt'?'copley_parkgrain':'copley_granite';
  const measured=kind==='grass'||kind==='dirt'?null:photoLayer(sampleName);
  const scan={value:measured||map},scanStrength={value:+!!measured};
  const scanRate=kind==='ashlar'?.94:kind==='paver'||kind==='asphalt'?.38:.731;
  const aged=kind==='ashlar'?.71:kind==='stone'?.55:kind==='paver'?.47:kind==='brick'?.643:kind==='asphalt'?.50:.01;
  // Round exactly as the old GLSL literals did. Each material keeps its
  // own texels and tuning, but the compiler now sees a single recipe.
  const localFinish={value:new K.Vector4(
   Number(scale.toFixed(4)),Number(scanRate.toFixed(4)),Number(aged.toFixed(4)),
   Number((Math.min(.045,options.bump??.014)*44).toFixed(4))
  )};
  m.onBeforeCompile=sh=>{
   Object.assign(sh.uniforms,{copleyNight:activeNight,copleyRain:activeRain,copleyLibrary:aoCopley.lib,copleyTrinity:aoCopley.church,copleyInverse,cpScan:scan,cpScanStrength:scanStrength,cpFinish:localFinish});
   sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vCopley; uniform mat4 copleyInverse;')
    .replace('#include <begin_vertex>','#include <begin_vertex>\nvCopley=(copleyInverse*modelMatrix*vec4(position,1.0)).xyz;\n#ifdef USE_INSTANCING\nvCopley=(copleyInverse*modelMatrix*instanceMatrix*vec4(position,1.0)).xyz;\n#endif\n');
   sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vCopley;\nuniform mat4 copleyInverse; uniform float copleyNight,copleyRain; uniform vec2 copleyLibrary,copleyTrinity;\nuniform sampler2D cpScan;uniform float cpScanStrength;uniform vec4 cpFinish;'+finishMicroGLSL)
    .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
     vec2 d=vCopley.xz-copleyTrinity,dL=vCopley.xz-copleyLibrary;
     vec2 t=vec2(${c.toFixed(6)}*d.x-${s.toFixed(6)}*d.y,${s.toFixed(6)}*d.x+${c.toFixed(6)}*d.y);
     vec2 l=vec2(${c.toFixed(6)}*dL.x-${s.toFixed(6)}*dL.y,${s.toFixed(6)}*dL.x+${c.toFixed(6)}*dL.y);
     float height=clamp(vCopley.y,0.,40.);
     float tw=exp(-abs(t.x)*.144)*exp(-abs(t.y)*.044)*(.36+.39*sin(t.y*.310)*sin(t.y*.310)) * exp(-height*.108);
     float lw=.29*exp(-abs(l.x)*.118)*exp(-abs(l.y)*.029)*exp(-height*.19);
     totalEmissiveRadiance+=copleyNight*(tw+lw)*diffuseColor.rgb*vec3(1.2,.80,.47);
    `)
    .replace('#include <map_fragment>',`#ifdef USE_MAP
     mat3 cpToView=mat3(viewMatrix)*transpose(mat3(copleyInverse));
     vec3 n=abs(transpose(cpToView)*vNormal);
     vec2 cp=n.y>0.6?vec2(${c.toFixed(5)}*vCopley.x-${s.toFixed(5)}*vCopley.z,${s.toFixed(5)}*vCopley.x+${c.toFixed(5)}*vCopley.z):vec2(n.x>n.z?vCopley.z:vCopley.x,vCopley.y);
     vec2 tile=cp/cpFinish.x;
     vec4 texel=texture2D(map,tile);
     vec2 scanUV=cp/cpFinish.y+vec2(.217,.431);
     vec3 photographic=texture2D(cpScan,scanUV).rgb;
     vec2 climate=finishStone(cp,vCopley,n,cpFinish.z);
     diffuseColor.rgb *= texel.rgb*climate.x*(1.+cpScanStrength*(photographic.r-.694)*.52);
     diffuseColor.rgb *= mix(vec3(1.),vec3(.927,.931,.885),climate.y);
     float wetCover=copleyRain*(.22+.49*n.y+.29*smoothstep(.30,.72,finishNoise(cp*.311)));
     diffuseColor.rgb *= 1.-wetCover*(.145+.18*climate.y);
    #endif`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      #ifdef USE_MAP
       roughnessFactor=clamp(roughnessFactor - wetCover*.16 + (climate.y-.217)*.098 + finishGrain(cp,38.)*.047+(photographic.b-.78)*cpScanStrength*.241,.24,.98);
      #endif`)
    .replace('#include <normal_fragment_maps>',`#ifdef USE_MAP
     vec2 slope=(vec2(texture2D(map,tile+vec2(.00390625,0.)).r,
                       texture2D(map,tile+vec2(0.,.00390625)).r)-texel.rr)*cpFinish.w;
     vec2 micro=(vec2(texture2D(cpScan,scanUV+vec2(.001953125,0.)).g,
                              texture2D(cpScan,scanUV+vec2(0.,.001953125)).g)
                             -photographic.gg)*cpScanStrength*.531;
     slope+=micro;
     vec3 grad=n.y>.6?vec3(${c.toFixed(5)}*slope.x+${s.toFixed(5)}*slope.y,0.,
                            -${s.toFixed(5)}*slope.x+${c.toFixed(5)}*slope.y):
               n.x>n.z?vec3(0.,slope.y,slope.x):vec3(slope,0.);
     vec3 tilt=cpToView*clamp(grad+grad*climate.y*.216,vec3(-.26),vec3(.26));
     normal=normalize(normal-(tilt-normal*dot(tilt,normal)));
    #endif`);
  };
  m.customProgramCacheKey=()=>'copley-mapped-finish-v2';
  return m;
 }
 const cement=finish(0xbcb7a8,'paver',1.42,{base:207}),
  paving=finish(0xc2b5a0,'paver',1.42,{base:210,bump:.012}),
  asphalt=finish(0x5e5b56,'asphalt',.95,{base:170,bump:.008,roughness:.86}),
  brick=finish(0xb87554,'brick',.88,{base:198,bump:.018}),
  grass=finish(0x73864b,'grass',3.5,{base:175,tint:[3,7,-5],bump:.073}),
  soil=finish(0x78624e,'dirt',1.88,{base:160,bump:.039}),
  stone=finish(0xbab2a3,'stone',1.6,{base:221}),
  bronze=mat(0x3a3c2d,.56,.48),metal=mat(0x302d2a,.65,.46),
  gold=mat(0xf0b920,.8),white=mat(0xe5e4d9,.8);

 const sheet=(u0,v0,u1,v1,y,m,depth=.12)=>flat([[u0,v0],[u1,v0],[u1,v1],[u0,v1]],y,depth,m);
 const strip=(a,b,half,m,y=-.144)=>{
  const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),p=[-dz/L*half,dx/L*half];
  flat([[a[0]+p[0],a[1]+p[1]],[b[0]+p[0],b[1]+p[1]],[b[0]-p[0],b[1]-p[1]],[a[0]-p[0],a[1]-p[1]]],y,.036,m);
 };
 const line=(a,b,m=white,w=.08)=>strip(a,b,w*.5,m,-.141);
 const road=(a,b,half)=>{
  strip(a,b,half,asphalt,-.144);
  const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
  for(const side of [-1,1]){
   const off=half*side,p=[-dz/len*off,dx/len*off];
   // Real granite curb joints. A single 670 m x 26 cm ribbon also
   // mis-rasterizes through the headhouse at the multisampled near clip.
   const n=Math.ceil(len/2.15);
   const at=d=>[a[0]+p[0]+dx*d,a[1]+p[1]+dz*d];
   for(let i=0;i<n;i++){
    const [u,v]=at((i+.5)/n);
    if(Math.abs(dx)>Math.abs(dz)?Math.abs(u-(62-v*.0266))<6.7||Math.abs(u-(252-v*.036))<5.8:
       Math.abs(v-boylstonAt(u))<9.15||Math.abs(v-(86.83+u*.049))<5.58)continue;
    const d=.004/len;
    strip(at(i/n+d),at((i+1)/n-d),.128,stone,.013);
   }
  }
 };
 road([-266,boylstonAt(-266)],[407,boylstonAt(407)],9.2); // Boylston
 road([65,-104],[56,235],6.75); // Dartmouth
 // Extend the visual axis north of Newbury. No simulated cars or
 // navigable paths are added to the off-district roadway here.
 strip([65,-104],[73.32,-415],6.75,asphalt,-.145);
 flat([[23,-415],[66.63,-415],[58.2,-104],[22,-104]],-.013,.146,cement);
 flat([[80.1,-415],[151,-415],[153,-104],[71.8,-104]],-.014,.146,cement);
 // Continue the alignment beyond the last block. From a pedestrian's eye,
 // this narrow opening to the south is often the very center of the view.
 road([56,235],[48.92,502],6.75);
 sheet(-202,325,211,550,-.208,asphalt,.17);
 flat([[-186,244],[49,244],[41,506],[-186,506]],0,.164,brick);
 flat([[58,242],[240,242],[240,508],[56,508]],0,.146,cement);
 road([256,-106],[244,219],5.45); // Clarendon
 road([-180,78],[360,104.5],5.5); // St James / Blagden
// The street itself is explicitly lower; the four sidewalk islands meet its edge.
 // The base slab stops under the sidewalk at the headhouse. Its underside
 // would otherwise clip the fixtures on the final, quarter-turn landing.
 for(const v of [[-300,-220,-14,325],[2,-220,460,325],[-14,-220,2,-6],[-14,12,2,325]])
  sheet(...v,-.205,asphalt,.22);
 flat(sidewalks[0],0,.045,cement);
 flat(sidewalks[1],0,.16,paving);
 flat(sidewalks[2],0,.16,brick);
 flat(sidewalks[3],0,.16,cement);
 flat(sidewalks[4],0,.16,cement);
 flat(sidewalks[5],0,.16,cement);
 flat(sidewalks[6],0,.16,brick);
 // Asphalt cannot be hidden by the ground: South Boylston curb follows surveyed grade line.
 for(let i=0;i<61;i++){
  const u=i*8-225,v=boylstonAt(u);
  line([u,v+3.05],[u+3.15,v+3.236],white,.09);
  line([u,v-3.11],[u+3.15,v-2.924],white,.083);
 }
 // Short ribbons cannot disappear into the near clip as the eye pans
 // along a 330 m edge. Leave the crosswalks and intersections open.
 for(const [a,b] of [[-104,-19.03],[13.82,75.97],[102.67,224.22]]){
  for(let v=a;v<b;v+=5.11){
   const h=Math.min(v+5.11,b);
   for(const du of [-.105,.105])line([roadAxis(v)+du,v],[roadAxis(h)+du,h],gold,.093);
  }
 }
 for(const m of [white,gold]){m.polygonOffset=true;m.polygonOffsetFactor=-.24;m.polygonOffsetUnits=-1}
 // Ladder crosswalk across Dartmouth; both sidewalk ends are flush curb ramps.
 for(let i=0;i<9;i++)line([55.4+i*1.54,7.8],[55.4+i*1.54,12.2],white,.48);
 for(let i=0;i<10;i++){
  line([48.6,-15+i*1.57],[52.7,-15+i*1.57],white,.47);
  line([73.1,-15+i*1.63],[77.1,-15+i*1.63],white,.47);
 }
 // A second pair of crossings on St James / Blagden, behind the plaza.
 for(let i=0;i<9;i++){
  line([53.51+i*1.56,77.87],[53.3+i*1.56,82.3],white,.44);
  line([53.13+i*1.56,96.69],[53+i*1.56,100.66],white,.43);
 }
 for(let i=0;i<8;i++){
  line([45.9,84+i*1.5],[50,84.16+i*1.5],white,.43);
  line([69,85.1+i*1.5],[73.2,85.36+i*1.5],white,.43);
 }
 // The small finish stripe lives in the actual Boylston roadway, not on the plaza.
 const finishSign=document.createElement('canvas');finishSign.width=1024;finishSign.height=256;
 const g=finishSign.getContext('2d');g.fillStyle='#234374';g.fillRect(0,0,1024,256);
 g.strokeStyle='#ebc649';g.lineWidth=12;g.strokeRect(6,6,1012,244);
 g.fillStyle='#f9d74c';g.font='900 154px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText('F I N I S H',512,165,928);
 g.font='bold 45px Arial';g.fillText('BOSTON  MARATHON',512,55,710);
 const randFinish=rng(7101561);
 for(let i=0;i<11200;i++){
  const r=randFinish(),x=randFinish()*1024,y=randFinish()*256;
  g.fillStyle=r>.55?'rgba(36,38,36,.38)':'rgba(175,169,146,.22)';
  g.fillRect(x,y,.51+randFinish()*4.22,.46+randFinish()*2.17);
 }
 for(const lane of [55,143,201]){
   const tire=g.createLinearGradient(0,lane-23,0,lane+23);
   tire.addColorStop(0,'transparent');tire.addColorStop(.5,'rgba(40,37,34,.48)');tire.addColorStop(1,'transparent');
   g.fillStyle=tire;g.fillRect(0,lane-23,1024,46);
 }
 const finishMap=new K.CanvasTexture(finishSign);finishMap.colorSpace=K.SRGBColorSpace;textures.push(finishMap);
 const finishMat=mat(0xc4b9a0,.98);finishMat.map=finishMap;
 finishMat.polygonOffset=true;finishMat.polygonOffsetFactor=-.2;finishMat.polygonOffsetUnits=-1;
 const fm=new K.PlaneGeometry(15.62,3.29);fm.rotateX(-Math.PI/2);
 const finishMesh=mesh(fm,finishMat,9.35,-.141,boylstonAt(9.35),-Math.PI/2);finishMesh.castShadow=false;
 // Raised grove north of the plaza. Its concrete edge is also the long seat.

 const park=(coords,y,d,m)=>flat(coords.map(([x,y])=>plan(x,y)),y,d,m);
 // The completed 2026 square is an ashlar carpet, not a repeating
 // square concrete texture. Stagger broad and narrow units along the
 // Dartmouth axis, with granite/sandstone color spread and narrow joints.
 const setts=mat(0xb9b19f,.92);
 const paversScan=photoLayer('copley_parkgrain');
 setts.onBeforeCompile=sh=>{
  sh.uniforms.copleyInverse=copleyInverse;
  sh.uniforms.copleyRain=activeRain;
  sh.uniforms.parkScan={value:paversScan??pattern('stone',{seed:6691,base:178})};
  sh.uniforms.parkScanStrength={value:+!!paversScan};
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 slabP; uniform mat4 copleyInverse;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\nslabP=(copleyInverse*modelMatrix*vec4(position,1.)).xyz;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
   varying vec3 slabP;uniform mat4 copleyInverse;uniform float copleyRain,parkScanStrength;uniform sampler2D parkScan;
   ${finishMicroGLSL}
   `).replace('#include <color_fragment>',`#include <color_fragment>
    vec2 p=vec2(${c.toFixed(6)}*slabP.x-${s.toFixed(6)}*slabP.z,${s.toFixed(6)}*slabP.x+${c.toFixed(6)}*slabP.z);
    p=mat2(.9966,.0824,-.0824,.9966)*p;
    vec3 granite=texture2D(parkScan,p/.497).rgb;
    // Broad variations follow runoff and use; grout still varies locally.
    float beds=finishNoise(p*.22) * .52+finishNoise(p*.068)*.48;
    float walked=smoothstep(.37,.86,beds);
    vec3 patina=mix(vec3(.875,.863,.825),vec3(1.008,.998,.979),walked);
    diffuseColor.rgb *= patina*streetSetts(p,copleyRain)*(1.+(granite.r-.694)*parkScanStrength*.67);
    `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=clamp(.91-.349*copleyRain + .098*(finishNoise(p*1.13)-.5)+.22*parkScanStrength*(granite.b-.78),.43,.981);
    `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
     vec2 s=(vec2(texture2D(parkScan,p/.497+vec2(.001953125,0.)).g,
                  texture2D(parkScan,p/.497+vec2(0.,.001953125)).g)-granite.gg);
     mat3 basis=mat3(viewMatrix)*transpose(mat3(copleyInverse));
     vec3 panelSlope=basis*vec3(${c.toFixed(6)}*s.x+${s.toFixed(6)}*s.y,0.,-${s.toFixed(6)}*s.x+${c.toFixed(6)}*s.y);
     normal=normalize(normal-panelSlope*parkScanStrength*.831);
    `);
 };
 setts.customProgramCacheKey=()=> 'copley-photographic-setts-v1';
 park(plazaOutline,.021,.055,setts);
 const palest=finish(0xc9bba7,'paver',3.72,{base:225,bump:.011});
 strip(plan(558,375),plan(735,1032),1.99,palest,.053);

 park(grove,.457,.46,stone);
 park([[646,537],[864,459],[1090,596],[1061,724],[653,613]],.475,.035,cement);
 // The articulated edges leave the ramps and major diagonal through-walks clear.
 const wood=finish(0xa27955,'stone',1.3,{base:204,roughness:.64});
 for(const [A,B] of [[[659,620],[840,670]],[[954,699],[1069,733]],[[659,536],[852,457]]]){
  const a=plan(...A),b=plan(...B),L=Math.hypot(b[0]-a[0],b[1]-a[1]),aY=Math.atan2(a[1]-b[1],b[0]-a[0]);
  for(let j=0;j<L/.43;j++){const t=(j+.5)*.43/L;put(a[0]+(b[0]-a[0])*t,.48,a[1]+(b[1]-a[1])*t,.414,.047,.46,wood,aY)}
 }
 // West wall: granite curb and cast-iron gutter plates around the precinct.
 for(const [u,v] of [[-86,-.329],[-55,1.19],[-27,2.56],[17,4.59],[42,5.85]]){
  put(u,.015,v,.57,.041,.65,bronze);
  for(let j=0;j<8;j++)put(u+(j-3.5)*.059,.037,v,.027,.016,.466,metal);
 }
 for(const [u,v] of [[-34,-7.2],[32,-5.26],[102,-2.78],[181,1.92],[233,4.63]]){
  circle(u,-.14,v,.39,.386,.05,metal,19);
  for(let j=-3;j<=3;j++){
   const ext=.307*Math.sqrt(1-(j/4.2)**2);
   put(u+j*.081,-.108,v,.016,.012,ext*2,bronze);
  }
 }
 const plant=(coords)=>{park(coords,.036,.065,grass);const p=coords.map(q=>plan(...q));for(let i=0;i<p.length;i++)strip(p[i],p[(i+1)%p.length],.056,stone,.049)};
 plant([[1030,968],[1076,788],[1258,710],[1341,766],[1341,1050]]);
 plant([[916,418],[1139,402],[1125,527],[1085,547],[1017,492],[943,460]]);
 plant([[1432,399],[1554,405],[1594,455],[1510,509],[1432,543],[1415,506]]);
 plant([[1594,406],[1747,405],[1760,445],[1643,492]]);
 plant([[1450,611],[1525,545],[1675,489],[1785,430],[1805,448],[1691,514],[1605,561],[1525,642],[1475,664]]);
 plant([[747,941],[808,918],[1011,915],[1019,969],[759,968]]);
 plant([[569,847],[652,849],[699,922],[612,966],[571,923]]);
 plant([[908,555],[971,552],[1051,595],[1037,715],[978,696],[918,645]]);
 // Two large diagonals and a continuous thin brick apron in front of Trinity.
 strip(plan(570,997),plan(2060,386),1.89,cement,.043);
 strip(plan(858,376),plan(1343,698),1.83,cement,.045);
 park([[1344,735],[1419,700],[1802,491],[1830,507],[1402,765],[1403,1052],[1359,1052]],.02,.092,brick);
 const plants=[
 [675,515,11],[761,544,12],[805,505,11.5],[856,518,9.8],[933,541,9.3],[982,589,10],
 [733,607,10],[826,618,11],[961,644,8.3],[1029,671,7.3],[876,626,9.7],[1064,448,10.8],
 [1125,443,10.5],[954,408,7.9],[1194,456,11.2],[1372,454,11.7],[1519,432,10.6],[1576,443,10],
 [1479,493,8.2],[1558,511,9.6],[1666,448,8.6],[1711,430,8],[1912,413,10.1],[1846,455,9.5],
 [781,1013,9],[820,1005,10.6],[882,1009,10],[957,1014,10],[1018,1010,10],[1109,1013,9],
 [1183,1022,10],[1262,1034,11.7],[1335,1069,9.8],[674,1018,9.6],[827,931,8.6],[911,937,8.9],
 [987,932,8],[618,916,6.7],[680,380,9.6],[739,377,8.4],[804,378,8],[906,390,8.7],[963,377,8.3],
 [1047,377,9.8],[1141,380,8.1],[1351,376,7.9],[1451,381,7.9],[1568,383,7.4]
 ];
 for(let i=0;i<plants.length;i++){
  const [x,y,h]=plants[i],v=plan(x,y);
  const near=i<11?.48:0,row=y>900&&y<1061&&x>749&&x<1360;
  tree(v[0],v[1],h*(row?(i%3===1?1.35:1.26):i<4?.789:i<11?.977:1),i+20,near);
  if(i<11){
   const boxR=i%3?.88:1.14;sheet(v[0]-boxR,v[1]-boxR,v[0]+boxR,v[1]+boxR,.484,soil,.035);
   for(let j=0;j<4;j++)put(v[0],.497,v[1]+(j-1.5)*.285,2*boxR,.028,.035,bronze);
  }
 }
 [[-23,-26,10],[-13,2,8.8],[23,-21,8],[177,93,11.8],[219,93,9.5],[-35,3,9.4]].forEach(([u,v,h],i)=>tree(u,v,h,i+144));
 // The long St James bench row sits on narrow masonry and iron feet
 // rather than floating above the photographed field of pavers.
 const warmWood=finish(0x806247,'stone',1.24,{base:211,bump:.011});
 const patina=mat(0x403e35,.71,.32);
 function grounded(u,v,a,wide=2.42){
  for(const x of [-.79,.79]){
   const xx=u+Math.cos(a)*x,vv=v-Math.sin(a)*x;
   put(xx,.061,vv,.254,.118,.68,stone,a);
   put(xx,.274,vv,.097,.358,.574,patina,a);
   const off=[Math.sin(a)*-.26,Math.cos(a)*-.26];
   put(xx+off[0],.568,vv+off[1],.056,.71,.069,patina,a);
  }
  for(let i=0;i<5;i++){
   const z=(i-2)*.112;
   put(u+Math.sin(a)*z,.472,v+Math.cos(a)*z,wide,.055,.1,warmWood,a);
  }
  for(let i=0;i<3;i++){
   const z=-(.261+.032*i);
   put(u+Math.sin(a)*z,.58+i*.123,v+Math.cos(a)*z,wide,.099,.036,warmWood,a);
  }
 }
 for(const [u,v,a] of [[103,45,0],[92,64,0],[146,40,-.3],[169,39,1],[75,60,Math.PI/2],[73,48,Math.PI/2],[123,70,0],[152,71,0],[-26,1.8,0]])grounded(u,v,a);
 for(const [u,v,a] of [[97,81,.071],[110,82.1,.075],[133,83.9,.062],[151,84.7,.074],[165,79.1,-.923]])grounded(u,v,a,2.25);
 for(const [u,v] of [[101.6,82],[127.8,83.1],[158.5,84.3],[74.72,68.5]]){
  circle(u,.076,v,.218,.24,.124,stone,14);
  circle(u,.445,v,.222,.211,.718,patina,18);
  circle(u,.818,v,.25,.249,.066,metal,18);
  circle(u,.856,v,.138,.138,.017,0x151a18,24);
  for(let i=0;i<10;i++){
   const t=i/10*Math.PI*2;
   put(u+.218*Math.sin(t),.441,v+.218*Math.cos(t),.025,.714,.046,metal,t);
  }
 }
 const poles=[[14,3],[45,7],[75,3],[151,7],[186,8],[45,76],[74,76],[100,79],[147,79],[213,89],[69,-20],[41,-20],[-17,-26],[-74,2],[257,15],[190,14]];
 const lampGlow=new K.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{copleyNight:activeNight},
  vertexShader:`varying vec2 lightUv; void main(){lightUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform float copleyNight; varying vec2 lightUv;void main(){
   float radius=length(lightUv-.5)*2.;
   float value=(1.-smoothstep(0.,1.,radius))*.2*copleyNight;
   gl_FragColor=vec4(.37,.25,.123,value);
  }`
 });materials.push(lampGlow);
 for(const [u,v] of poles){
  lamp(u,v);
  const p=new K.PlaneGeometry(7.9,8.0);p.rotateX(-Math.PI/2);
  const o=mesh(p,lampGlow,u,.054,v);o.castShadow=false;o.renderOrder=6;
 }

 // Freestanding newspaper racks and planter pots stay out of the walking capsule.
 for(const [u,v] of [[36,4.8],[73.8,2.8],[72,46],[42.8,68],[166,74]]) {
  circle(u,.49,v,.24,.227,.9,metal,18);circle(u,.95,v,.248,.248,.035,bronze,18);circle(u,.979,v,.176,.176,.018,0x131717,18);
 }
 const letter=(label,u,y,v,w,h,a=0,o={})=>{
  const cv=document.createElement('canvas');cv.width=o.w||1024;cv.height=o.h||128;const d=cv.getContext('2d');
  if(o.bg){d.fillStyle=o.bg;d.fillRect(0,0,cv.width,cv.height)}
  d.font=(o.font||'bold 80px Georgia');d.fillStyle=o.color||'#352b21';d.textAlign='center';d.textBaseline='middle';
  if(o.shadow){d.shadowColor='rgba(255,252,221,.52)';d.shadowOffsetY=2}
  d.fillText(label,cv.width/2,cv.height/2,cv.width*.95);
  const tx=new K.CanvasTexture(cv);tx.colorSpace=K.SRGBColorSpace;textures.push(tx);
  const m=mat(0xffffff,o.roughness||.85);m.map=tx;m.transparent=!o.bg;m.alphaTest=.12;
  const o3=mesh(new K.PlaneGeometry(w,h),m,u,y,v,a);o3.castShadow=false;
 };
 const plaque=(u,v,heading,trail,a)=>{
  const woodM=mat(0x254642,.69);
  put(u,.83,v,.09,1.66,.1,bronze,a);put(u,1.47,v,1.92,.49,.045,woodM,a);
  const d=.026;a||=0;
  letter(heading+'  '+trail,u+Math.sin(a)*d,1.47,v+Math.cos(a)*d,1.9,.47,a,{bg:'#29423c',color:'#f8f1d9',font:'bold 49px Arial'});
 };
 plaque(25,3.0,'COPLEY SQUARE','→',Math.PI);
 plaque(76,13,'TRINITY CHURCH','→',Math.PI);
 plaque(170,37,'TRINITY CHURCH','→',-.95);
 plaque(44.5,17.6,'BOSTON PUBLIC LIBRARY','→',.304);

 // Fountain: two slate lips and slanted granite wing walls, shallow water,
 // thin individual plunging strands and a subtle interference pattern, not a pond.
 const water=mat(0x557b75,.235,.05),jet=mat(0xb9e7da,.21,.04);
 jet.transparent=true;jet.opacity=.59;

 const F0=151,FV=25.6;
 flat(pool,.30,.38,stone);
 const inner=pool.map(([u,v])=>[F0+(u-F0)*.94,FV+(v-FV)*.89]);
 const uWater={value:0};
 water.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,{copleyTime:uWater,copleyInverse,cpPoolNight:activeNight,cpPoolRain:activeRain});
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 cpw; uniform mat4 copleyInverse;').replace('#include <begin_vertex>','#include <begin_vertex>\ncpw=(copleyInverse*modelMatrix*vec4(position,1.0)).xyz;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
   uniform float copleyTime,cpPoolNight,cpPoolRain;uniform mat4 copleyInverse;varying vec3 cpw;
   ${finishMicroGLSL}
   `)
   .replace('#include <color_fragment>',`#include <color_fragment>
    const float cPool=${c.toFixed(6)}, sPool=${s.toFixed(6)};
    vec2 uvPool=vec2(cPool*cpw.x-sPool*cpw.z,sPool*cpw.x+cPool*cpw.z);
    vec2 poolDist=vec2((fract((uvPool.x-141.4)/.586+.5)-.5)*.586,uvPool.y-22.10);
    float waterHit=length(poolDist*vec2(.8,1.));
    float waterFoam=exp(-15.*waterHit)*(.44+.56*finishGrain(uvPool+vec2(copleyTime*.12,0.),43.));
    float poolSilt=finishNoise(uvPool*.47+vec2(8.11,4.93));
    float darkEdge=1.-smoothstep(.035,.51,min(uvPool.y-21.267,160.51-uvPool.x));
    diffuseColor.rgb*=.73+.21*poolSilt-.145*darkEdge;
    diffuseColor.rgb+=waterFoam*vec3(.092,.156,.157);
   `)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    float speed=copleyTime,impactFade=exp(-4.9*waterHit);
    float q0=dot(uvPool,vec2(1.972,3.591))+speed*3.56;
    float q1=dot(uvPool,vec2(-8.16,9.44))+speed*4.24;
    float q2=dot(uvPool,vec2(14.39,2.47))-speed*4.37;
    float q3=waterHit*39.-speed*11.;
    vec2 waveSlope=cos(q0)*vec2(.027,.049)+cos(q1)*vec2(-.024,.028)+cos(q2)*vec2(.021,.0036)
     +cos(q3)*impactFade*normalize(poolDist+vec2(.0001,.00014))*.131;
    waveSlope*=1.+cpPoolRain*.54;
    vec3 localNormal=normalize(vec3(-cPool*waveSlope.x-sPool*waveSlope.y,1.,sPool*waveSlope.x-cPool*waveSlope.y));
    normal=normalize(mat3(viewMatrix)*transpose(mat3(copleyInverse))*localNormal);
   `)
   .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    vec3 localEye=(copleyInverse*vec4(cameraPosition,1.)).xyz;
    vec3 ray=normalize(localEye-cpw);
    vec3 spec=reflect(-ray,localNormal);
    float fWater=pow(clamp(1.-dot(ray,localNormal),0.,1.),4.7);
    vec3 coolSky=mix(vec3(.096,.151,.184),vec3(.028,.067,.137),smoothstep(.04,.93,spec.y));
    float softCloud=finishOctaves(spec.xz*4.7+spec.y*vec2(5.12,2.99));
    coolSky+=vec3(.083,.114,.142)*smoothstep(.24,.68,softCloud);
    totalEmissiveRadiance+=coolSky*(1.-cpPoolNight*.96)*(.13+fWater*.71);
   `);
 };
 water.customProgramCacheKey=()=> 'copley-fountain-wave-slope';
 flat(inner,.317,.025,water);
 for(let i=0;i<pool.length;i++)strip(pool[i],pool[(i+1)%pool.length],.245,stone,.43);
 // Granite sluice framed by the original plaza's obelisks.
 for(const u of [140.9,158.7]){
  put(u,.36,20.4,1.65,.67,1.42,stone);
  put(u,.94,20.4,1.24,.59,1.16,stone);
  circle(u,1.74,20.4,.31,.54,.97,stone,4);
  put(u,.91,21.001,.52,.27,.01,bronze);
 }
 put(150.5,.45,20.8,20.3,.34,.48,stone);
 for(let j=0;j<33;j++){
  const u=141.4+j*.586;
  for(let i=0;i<5;i++){
   const arc=t=>[u, .63-.309*t*t,21.03+1.1*t];segment(arc(i/5),arc((i+1)/5),.010+j%3*.003,jet,5);
  }
  circle(u,.320,22.12,.021,.029,.006,jet,7);
 }
 // Four classic traffic standards around the Dartmouth/Boylston crossing.
 const greenPhase=t=>((t%48+48)%48)<20;
 const active=[];
 function traffic(u,v,a,phase){
  circle(u,2.35,v,.066,.105,4.7,metal,12);circle(u,.1,v,.13,.19,.2,metal,12);
  const at=(d,h,t=0)=>[u+Math.cos(a)*d+Math.sin(a)*t,h,v-Math.sin(a)*d+Math.cos(a)*t];
  const [x,_,z]=at(1.85,4.3);segment([u,4.4,v],[x,4.4,z],.053,metal,8);
  put(x,4.02,z,.32,.97,.27,metal,a);
  for(let j=0;j<3;j++){
   const [i,y,p]=at(1.85,4.32-j*.28,.145);
   const geo=new K.CircleGeometry(.091,14);const m=mat(0x34332e,.48);
   mesh(geo,m,i,y,p,a);active.push({m,phase,j});
  }
  const [xx,yy,zz]=at(.145,2.55,.18);
  put(xx,yy,zz,.28,.29,.156,metal,a);
  letter('WALK',xx+Math.sin(a)*.081,yy,zz+Math.cos(a)*.081,.22,.18,a,{bg:'#1d241e',color:'#f3dd9d',font:'bold 70px Arial'});
 }
 traffic(53,2.9,0,1);traffic(72,-19,Math.PI,1);traffic(53,-20,Math.PI/2,0);traffic(72,3,-Math.PI/2,0);
 traffic(51.2,82.52,Math.PI,1);traffic(68,97.2,0,1);
 traffic(68.73,82.71,-Math.PI/2,0);traffic(51.1,96.46,Math.PI/2,0);
 for(let j=0;j<7;j++){
  lamp(50.5-.61*j,104+j*21.6,5.16);lamp(68.45-.61*j,110+j*21.6,5.16);
 }
 const lampLight=dartmouthCurb({put,circle,segment,mat,strip,letter,quality:k.quality});
 const cars=copleyCars({group,xy,yaw,quality:k.quality},greenPhase);
 const buildings=copleyBuildings({K,put,circle,segment,mesh,flat,sheet,letter,mat,finish,tree,yaw,xy,rng,copleyInverse,quality:k.quality});
 return {
  update(env){
   group.updateWorldMatrix(true,false);copleyInverse.value.copy(group.matrixWorld).invert();
   uWater.value=env.time||0;activeNight.value=env.night||0;activeRain.value=env.rain||0;
   asphalt.roughness=.86-.47*(env.rain||0);paving.roughness=.89-.38*(env.rain||0);
   const t=((env.time||0)%48+48)%48;
   for(const {m,phase,j} of active){
    const step=(t+phase*24)%48,now=step<20?2:step<22?1:0;
    m.color.set(j===now?[0xeb3e1d,0xffb824,0x52d660][j]:0x30291f);
    m.emissive.copy(m.color);m.emissiveIntensity=j===now?.82:0;
   }
   lampLight(activeNight.value);cars.update(env);
   buildings.update(env);
  },
  traffic:()=>cars.traffic(),
  dispose(){for(const x of [...textures,...parts,...materials])x.dispose();buildings.dispose();cars.dispose()}
 };
}
