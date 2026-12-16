import * as T from 'three';
import {landmarkKit,disposeDistrict} from './landmark-kit.js';
import {addStateDevonshireDisplays} from './state-devonshire-display.js';

// Standalone 1:1-scale material/clearance study based on the June 2024
// westbound photo and the 2018 view back toward its stair. These clearances
// are independent of any surveyed track and must not replace live rails.
export const STATE_BLUE_SECTION=Object.freeze({trackSeparation:3.43,platformEdge:1.52,platformY:1.145,
 bowdoinWidth:4.76,wonderlandWidth:4.25,headroom:3.105,span:86,reference:'DHK 2011 completed modernization; westbound June 2024; inbound stair December 2018'});
const S=STATE_BLUE_SECTION;
export const stateBluePlatformCrossSection=()=>{
 const away=S.trackSeparation+S.platformEdge;
 return [{stop:'70041',trackX:0,side:-1,edgeX:-S.platformEdge,wallX:-S.platformEdge-S.bowdoinWidth},
  {stop:'70042',trackX:S.trackSeparation,side:1,edgeX:away,wallX:away+S.wonderlandWidth}].map(Object.freeze);
};
function field(m,type){
 const v=type==='white'?1:0,steel=type==='steel'?1:0,floor=type==='floor'?1:0,stone=type==='concrete'?1:0;
 m.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 sb;\n'+s.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
   vec4 wp=vec4(transformed,1.);
   #ifdef USE_INSTANCING
    wp=instanceMatrix*wp;
   #endif
   sb=(modelMatrix*wp).xyz;`);
  s.fragmentShader='varying vec3 sb;\n float sh(vec2 p){return fract(5731.39*sin(dot(p,vec2(105.3,13.93))));}\n'+
   s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 p=sb.xz;
    if(${v}.0>.5){
     vec3 n=normalize(cross(dFdx(sb),dFdy(sb)));
     p=vec2(abs(n.x)>.6?sb.z:sb.x,sb.y)*7.91;
     vec2 t=fract(p),w=fwidth(p)*1.18;
     float grout=min(smoothstep(.012-w.x,.038+w.x,min(t.x,1.-t.x)),smoothstep(.012-w.y,.038+w.y,min(t.y,1.-t.y)));
     diffuseColor.rgb*=mix(.74,1.0,grout)*(0.978+sh(floor(p))*.045);
    }else if(${steel}.0>.5){
     float n=sin((sb.y+.014*sin(sb.z*17.))*21.9)*.065+sin(sb.y*7.8+sin(sb.z*7.1)*.6)*.081;
     float light=pow(max(0.,sin((sb.y-.18*sb.z)*13.7)),15.)*.18;
     diffuseColor.rgb*=.87+.09*sin(sb.z*5.8)+n+light;
    }else{
     vec3 n=normalize(cross(dFdx(sb),dFdy(sb)));
     if(abs(n.y)<.48)p=vec2(abs(n.x)>.61?sb.z:sb.x,sb.y);
     float t=sh(floor(p*69.))*.11*(1.-smoothstep(.15,.83,max(fwidth(p.x),fwidth(p.y))*69.));
     float u=sin(sb.x*1.6+sin(sb.z*.94)*2.1)*sin(sb.z*1.45)*.078;
     float toneValue=.92+t+u;
     if(${stone}.0>.5){
      vec2 g=p*43.8;float aa=1.-smoothstep(.22,1.08,max(fwidth(g.x),fwidth(g.y)));
      float inc=sh(floor(g))*.64+sh(floor(g*2.18))*.36;
      float stain=sin(p.x*1.15+sin(p.y*.73))*sin(p.y*2.39+p.x*.34);
      toneValue=clamp(.94+.155*stain+(inc-.51)*.45*aa,.62,1.19);
     }
     if(${floor}.0>.5){
      float k=smoothstep(.017,.031,abs(mod(p.x+.65,2.7)-1.35));
      toneValue*=mix(.77,1.,k);
     }
     diffuseColor.rgb*=toneValue;
    }`);
 };
 m.customProgramCacheKey=()=> 'State photo study '+type;
 return m;
}
export function makeStateBluePlatformStudy({quality='high',bakedLights=true}={}){
 const k=landmarkKit('State Blue · train clearance and tile study',quality),{group,box,cyl,rod,mat}=k;
 const wall=field(mat(0xcccac0,.56),'white'),steel=field(mat(0x8d9694,.52,.25),'steel');
 const ballast=field(mat(0x393731,.91),'ballast'),floor=field(mat(0x8a8982,.83),'floor');
 const overhead=field(mat(0x5b5b53,.95),'concrete'),white=mat(0xcacdc0,.55),black=mat(0x232322,.89);
 const ties=mat(0x3a3027,.97),iron=mat(0x827d74,.32,.64),darkIron=mat(0x554d41,.58,.43);
 const blue=mat(0x243447,.58),navy=mat(0x243a56,.42,.14),cap=mat(0x989c92,.88);
 const yellow=mat(0xb99a32,.73),yellowHigh=mat(0xc9a437,.74),lamp=new T.MeshStandardMaterial({color:0xfff7e7,emissive:0xfff1d7,emissiveIntensity:3.15});
 const louver=mat(0x6e716a,.77);
 const span=S.span,start=-12,end=start+span,mid=(end+start)*.5,y=S.platformY,roof=y+S.headroom;
 const runs=[];
 for(let z=start+2.03;z<end-1;z+=3.77)runs.push(z);
 // Roof and platform fixtures light their nearby stone without eight
 // real-time point lights through the entire game mesh.
 for(const [m,strength,isWall] of [[floor,.115,0],[wall,.105,1],[overhead,.065,0],[steel,.062,1]]){
  if(!bakedLights)continue;
  const detail=m.onBeforeCompile;
  m.onBeforeCompile=s=>{
   detail(s);
   s.fragmentShader=s.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;',`vec3 totalEmissiveRadiance = emissive;
    float fromStrip=abs(mod(sb.z-(-9.97)+1.885,3.77)-1.885);
    float inBay=exp(-fromStrip*fromStrip*.72);
    float stripUpper=${isWall}.0*clamp((sb.y-1.42)/2.8,0.,1.);
    totalEmissiveRadiance+=diffuseColor.rgb*${strength.toFixed(4)}*(.57+.53*inBay+stripUpper*.37)*vec3(1.052,1.014,.952);`);
  };
  const key=m.customProgramCacheKey;
  m.customProgramCacheKey=()=>key()+' baked practical';
 }
 const legs=stateBluePlatformCrossSection();
 const boxL=(x,h,w,H,m)=>box(x,h,mid,w,H,span,m);
 for(const leg of legs){
  const {trackX:x,side,edgeX,wallX}=leg,w=Math.abs(wallX-edgeX),cx=(edgeX+wallX)*.5;
  boxL(cx,y-.10,w,.20,floor);
  boxL(edgeX+side*.048,y-.24,.121,.385,black);
  const {centres}=addStateDevonshireDisplays(k,{wallX,y,roof,side,start,end,wall,navy,lamp});
  boxL(wallX-side*.247,roof-.179,.503,.332,overhead);
  boxL(wallX-side*.424,roof-.207,.234,.093,steel);
  boxL(wallX-side*.071,y+.074,.092,.147,navy);
  boxL(edgeX+side*.250,y+.007,.499,.015,yellow);
  boxL(edgeX+side*.034,y-.017,.067,.055,yellowHigh);
  const n=quality==='low'?6:9,centers=quality==='low'?.133:.075;
  for(let d=start+.034;d<end;d+=centers){
   for(let i=0;i<n;i++){
    const a=edgeX+side*(.046+.397*(i+.5)/n);
    cyl(a,y+.018,d,quality==='low'?.011:.012,quality==='low'?.014:.0135,.005,i%2?yellowHigh:yellow,5);
   }
  }
  for(let d=-8;d<end-2;d+=4.57){
   const g=edgeX+side*.74;
   box(g,y+1.02,d,.456,2.04,.391,steel);
   box(g,y+2.069,d,.538,.112,.469,navy);
   box(g,y+2.172,d,.595,.112,.528,navy);
   const h=new T.BufferGeometry(),verts=[],idx=[],n=12,r=12;
   for(let a=0;a<=n;a++)for(let b=0;b<=r;b++){
    const t=a/n,q=b*Math.PI*2/r,Y=y+2.219+(S.headroom-2.194)*t,f=t*t*(.65+.35*t);
    const x0=.258+.38*f,z0=.229+.87*f,R=1/(Math.abs(Math.cos(q))**4+Math.abs(Math.sin(q))**4)**.25;
    verts.push(g+x0*R*Math.cos(q),Y,d+z0*R*Math.sin(q));
    const I=a*(r+1)+b;if(a&&b)idx.push(I-r-2,I,I-r-1,I-r-2,I-1,I);
   }
   h.setAttribute('position',new T.Float32BufferAttribute(verts,3));h.setIndex(idx);h.computeVertexNormals();
   const hood=new T.Mesh(h,overhead);hood.name='Cast-in-place State roof haunch';group.add(hood);
   box(g+side*.235,y+1.09,d+.107,.008,1.72,.01,cap);
   box(g,y+.062,d,.48,.124,.417,navy);
   for(const dx of [-.18,.181])
    box(g+dx,y+1.123,d+.197,.009,1.81,.017,cap);
   if(Math.round(d/4.57)%2!==0)continue;
   const g2=edgeX+side*2.63;
   cyl(g2,y+S.headroom*.5,d,.27,.29,S.headroom,wall,16);
   cyl(g2,y+.116,d,.295,.298,.227,navy,16);
   cyl(g2,y+S.headroom-.391,d,.291,.291,.401,navy,16);
   cyl(g2,y+S.headroom-.14,d,.303,.293,.105,cap,16);
   for(let z=-.43;z<.45;z+=.3)
    box(wallX-side*.099,y+1.39+z,d,.086,.009,.5,louver);
  }
  function stateSign(d){
   if(typeof document==='undefined')return;
   const c=document.createElement('canvas');c.width=640;c.height=228;
   const p=c.getContext('2d');
   p.fillStyle='#d9d6c8';p.fillRect(0,0,640,228);
   p.fillStyle='#2f4963';p.fillRect(0,0,640,126);
   p.textBaseline='middle';p.textAlign='center';p.fillStyle='#eeeeea';p.font='bold 85px Arial';p.fillText('STATE',320,61);
   p.fillStyle='#2b3339';p.font='bold 38px Arial';p.fillText('BLUE LINE · '+(side<0?'BOWDOIN':'WONDERLAND'),320,179);
   const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;
   const mesh=new T.Mesh(new T.PlaneGeometry(1.72,.55),new T.MeshBasicMaterial({map:t}));
   mesh.rotation.y=-side*Math.PI*.5;mesh.position.set(wallX-side*.108,y+2.12,d);group.add(mesh);
  }
  for(let d=start+6.5;d<end-1;d+=8.29){
   if(centres.some(z=>Math.abs(d-z)<1.89))continue;
   stateSign(d);
   const bx=wallX-side*.288;
   box(bx,y+.479,d+.06,.432,.089,1.675,mat(0x83715b,.7));
   box(wallX-side*.099,y+.255,d+.06,.171,.458,1.45,wall);
   for(const z of [-.75,.75])rod([bx-side*.128,y+.44,d+z],[bx-side*.128,y+.669,d+z],.022,iron,8);
   box(wallX-side*.086,y+1.365,d+.063,.016,1.11,1.75,white);
  }
  for(const d of runs){
   const xi=edgeX+side*.35;
   box(xi,roof-.147,d,.258,.090,1.94,black);
   box(xi,roof-.202,d,.197,.036,1.78,lamp);
   for(const z of [d-.92,d+.92])rod([xi,roof-.101,z],[xi,roof+.031,z],.013,iron,6);
   box(xi,roof-.091,d,.063,.044,3.79,black);
   const xx=edgeX+side*2.91;
   if(Math.round(d/3.77)%2===1)box(edgeX+side*.02,y-.255,d-.23,.062,.075,.307,lamp);
   box(xx,roof-.11,d+.073,.96,.071,1.49,steel);
   box(edgeX+side*3.52,roof-.145,d,.137,.038,1.29,lamp);
   for(const dx of [side*.26,side*.282])rod([xi+dx,roof-.125,d-.92],[xi+dx,roof-.125,d+2.90],.009,iron,6);
  }
  boxL(x,-.169,3.10,.33,ballast);
  for(let d=start+.18;d<end-.05;d+=.603){
   box(x,-.024,d,2.54,.135,.224,ties);
   for(const side of [-1,1])box(x+side*.722,-.066,d,.283,.12,.275,darkIron);
  }
  for(const off of [-.718,.718]){
   boxL(x+off,.043,.064,.073,iron);
   boxL(x+off,.006,.116,.046,darkIron);
  }
  const extra=x-side*1.10;
  boxL(extra,.159,.142,.047,black);boxL(extra,.141,.038,.061,darkIron);
 }
 boxL(1.47,roof+.114,16.02,.207,overhead);
 const ribs=[],xs=-6.43,w=15.85;
 const make=(x,z,bay)=>[x,roof+.004-.265*Math.max(0,1-Math.abs(z-bay)/.84)**1.40,z];
 for(let bay=-8;bay<end;bay+=4.57)for(let i=0;i<20;i++)for(let j=0;j<16;j++){
  const x=xs+i*w/20,X=x+w/20,z=bay-.84+j*.105,Z=z+.105;
  const a=make(x,z,bay),b=make(x,Z,bay),c=make(X,Z,bay),d=make(X,z,bay);
  ribs.push(...a,...d,...c,...a,...c,...b);
 }
 const rib=new T.BufferGeometry();rib.setAttribute('position',new T.Float32BufferAttribute(ribs,3));rib.computeVertexNormals();
 const roofRib=new T.Mesh(rib,overhead);roofRib.name='Transverse Blue platform ribs';group.add(roofRib);
 for(let z=start;z<end;z+=12.0)box(1.72,roof-.109,z,.041,.195,.046,steel);
 // In the local study the rails continue beyond the platforms. Omitting
 // rendered approaches made the staging photo read as a black cut edge.
 for(const {trackX:x,side} of legs)for(const a of [start-8.99,end+8.99]){
  box(x,-.166,a,3.22,.336,18.05,ballast);
  box(x-side*1.78,1.58,a,.17,3.48,18.08,overhead);
  box(x,roof-.122,a,3.38,.304,18.09,overhead);
  for(const u of [-.718,.718])box(x+u,.043,a,.065,.075,18.10,iron);
 }
 k.finish();
 return {root:group,section:S,artOnly:true,dispose(){disposeDistrict(group);}};
}
