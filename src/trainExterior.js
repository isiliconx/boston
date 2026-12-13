// Original, reference-studied exterior component geometry. No image pixels,
// manufacturer graphics, T roundels, or additional texture downloads are used.
//
// Exterior observations used, not shipped:
// - CRRC Red: Jack Cao, Wikimedia Commons, “MBTA Red Line 1904”; MaryAnn Pickering,
//   Charles/MGH 1908, https://www.railpictures.net/photo/844565/
// - Orange 1400/1442, WBUR Wellington Yard, https://www.wbur.org/news/2022/08/03/mbta-orange-line-shutdown
// - Blue 0751, Massport airport directions, https://www.massport.com/logan-airport/getting-to-logan
// - UTDC 01728, Adam Moss, “Ashmont-bound train on the Longfellow Bridge, November 2019”
//   on Wikimedia Commons; Bombardier 01846 at Charles/MGH, WROR Sept. 8, 2025.
// - Kinki 3668, Boston to a T, “YAY History: MBTA LRV's”; Breda 3814 exterior,
//   Solaire Brookline neighborhood photography; CAF 3900, Wikimedia Commons,
//   “MBTA Green Line 3900 at Cleveland Circle station, February 2023”.
// - PCC 3087, “Outbound streetcar at Capen Street station, May 2012” on
//   Wikimedia Commons; MBTA 2019 Mattapan High Speed Line public-meeting photo.
// Geometry is an independent approximation, not fabrication drawings.

import * as T from 'three';
import {clamp,mix,rrect} from './trainGeo.js';
import {carSideX} from './trainSpec.js';
import {crrcOpticMaterials} from './train-lamps.js';

const styles={
  red:{rake:.16,curve:3.34,flute:0,band:[1.045,1.658],satin:0xda1726},
  orange:{rake:.15,curve:3.38,flute:0,band:[.927,1.483],satin:0xff891d},
  blue:{rake:.23,curve:3.08,flute:.0,band:[1.125,1.622],satin:0x176b9e},
  red15:{rake:.035,curve:3.58,flute:0,band:[1.119,2.014],satin:0xa91926},
  red16:{rake:.035,curve:3.58,flute:0,band:[1.119,2.014],satin:0xa91926},
  red17:{rake:.05,curve:3.32,flute:0,band:[1.119,2.014],satin:0x9e1522},
  red18:{rake:.10,curve:3.44,flute:.052,band:[1.117,1.827],satin:0xa91623},
  type7:{rake:.21,curve:2.57,flute:0,band:[.585,1.79],satin:0x0b6133},
  type8:{rake:.25,curve:2.84,flute:0,band:[.427,1.158],satin:0x19664d},
  type9:{rake:.49,curve:2.79,flute:0,band:[1.467,2.864],satin:0x124b29},
  pcc:{rake:.415,curve:2.22,flute:0,band:[.465,1.713],satin:0xe68b0c}
};
export const externalStyle=p=>styles[p.id];
export const isCrrcStock=p=>p.id==='red'||p.id==='orange';

export function frontOffset(p,x,y) {
  const st=externalStyle(p);
  const u=clamp(Math.abs(x)/carSideX(p,Math.min(y,p.shoulder)),0,1);
  const rise=clamp((y-p.windowBottom)/(p.H-p.windowBottom));
  const shape=p.heritage?Math.sqrt(rise):Math.pow(rise,1.07);
  return p.nose*(Math.pow(u,st.curve)+st.rake*shape*(1-u));
}

export function exteriorMaterials(m,p,detail){
  // These are normal per-template materials and get disposed by makeTemplate.
  if(!m.exteriorColor){
    const standard=(name,color,roughness,metalness,other={})=>new T.MeshStandardMaterial({side:T.DoubleSide,name,color,roughness,metalness,...other});
    m.exteriorColor=new T.MeshPhysicalMaterial({side:T.DoubleSide,name:'exterior enamel',color:externalStyle(p).satin,
      roughness:p.heritage?.43:.37,metalness:.10,clearcoat:.34,clearcoatRoughness:.31,envMapIntensity:1.02});
    if(isCrrcStock(p)){
      crrcOpticMaterials(m,p);
      // Thin, black-coated metal fittings and broad satin-painted caps
      // return sky/fixture light quite differently from the glazing.
      m.face.color.setHex(p.id==='orange'?0x292d31:0x333439);
      m.face.emissive.setHex(0x333339);
      m.face.emissiveIntensity=.14;
      m.face.roughness=.371;m.face.clearcoat=.49;m.face.clearcoatRoughness=.264;
      m.face.metalness=.19;m.face.envMapIntensity=1.14;
      m.face.bumpMap=m.paint.bumpMap;m.face.bumpScale=.0013;
      if(detail!=='low'){
        m.face.customProgramCacheKey=()=>'crrc-dark-nose';
        m.face.onBeforeCompile=shader=>{
          shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 crrcFace;')
            .replace('#include <begin_vertex>','#include <begin_vertex>\ncrrcFace=position.xy;');
          shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
            varying vec2 crrcFace;
            float faceHash(vec2 p){vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
            float faceNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(faceHash(i),faceHash(i+vec2(1.,0.)),f.x),mix(faceHash(i+vec2(0.,1.)),faceHash(i+1.),f.x),f.y);}
          `).replace('#include <color_fragment>',`#include <color_fragment>
            vec2 a=crrcFace;
            float washed=faceNoise(a*vec2(3.9,4.6));
            float runoff=pow(faceNoise(a*vec2(29.3,2.34)),4.);
            float grime=(.36+.64*washed)*(1.-smoothstep(1.29,1.94,a.y));
            float nearGlass=(1.-smoothstep(.05,.26,abs(a.y-2.02)))*runoff;
            float haze=.46*runoff+.28*nearGlass+.26*grime;
            diffuseColor.rgb=diffuseColor.rgb*(.91+washed*.17)+vec3(.025,.021,.019)*haze;
          `);
        };
      }
      m.crrcDoor=standard('CRRC gray-black cab egress door',p.id==='orange'?0x252a2e:0x343439,.451,.24,
        {emissive:0x2b2b31,emissiveIntensity:.105,envMapIntensity:1.01,bumpMap:m.paint.bumpMap,bumpScale:.0014});
      // Passivated metal must remain legible in reflected sky light. The
      // broad diffuse lobe represents stained, lightly abraded zinc, not
      // glowing illumination; small darker pieces keep the load paths visible.
      m.crrcZinc=standard('brushed zinc guards and footsteps',0xbfb9a9,.414,.21,{envMapIntensity:1.22,emissive:0x51493b,emissiveIntensity:.054});
      if(detail!=='low'){
        m.crrcCast=standard('road-dusted truck and inverter casings',0x55534e,.64,.24,
          {envMapIntensity:1.08,emissive:0x312b22,emissiveIntensity:.11,map:m.paint.bumpMap,bumpMap:m.paint.bumpMap,bumpScale:.0017});
        m.crrcRust=standard('aged coupler steel and grease',0x70513d,.71,.28,
          {envMapIntensity:.93,emissive:0x342519,emissiveIntensity:.066,map:m.paint.bumpMap,bumpMap:m.paint.bumpMap,bumpScale:.0018});
      }
    }
    if(detail==='low') {
      // These references are owned by m already; don't iterate them again
      // in the resource disposer. Avoid six material batches on distant stock.
      for(const [k,v] of Object.entries({
        exteriorDark:m.rubber,exteriorOxide:m.primer,exteriorLens:m.silver,
        exteriorRedLens:m.indicator,exteriorGrey:m.silver
      }))Object.defineProperty(m,k,{value:v});
      return m;
    }
    m.exteriorDark=standard('cast rubber & black anodized trim',0x16191a,.48,.22,{envMapIntensity:.79});
    m.exteriorOxide=standard('painted trucks and brake dust',0x473d34,.81,.30,{map:m.primer.map});
    m.exteriorLens=standard('unlit clear multi-optic lenses',0x889294,.25,.37,{envMapIntensity:1.16});
    m.exteriorRedLens=standard('unlit red marker lens',0x671410,.33,.17,{emissive:0x2f0704,emissiveIntensity:.3});
    m.exteriorGrey=standard('passivated stainless service trim',0x989a95,.43,.67,{envMapIntensity:1.12});
    // Use existing template grunge as a light bump only, not its high-contrast
    // tile pattern as pigment. Running trim no longer changes tone at each UV seam.
    m.exteriorColor.bumpMap=m.paint.bumpMap;m.exteriorColor.bumpScale=.0012;
    m.exteriorColor.onBeforeCompile=shader=>{
      shader.uniforms.panelSoiling={value:new T.Vector2(p.sill,p.heavyOld||p.heritage?1.24:.78)};
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vExteriorSheet;')
        .replace('#include <begin_vertex>','#include <begin_vertex>\nvExteriorSheet=position;');
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <common>',`#include <common>
          varying vec3 vExteriorSheet;
          uniform vec2 panelSoiling;
          float enamelHash(float x){return fract(sin(x*112.436+15.51)*15923.13);}
          float enamelNoise(float x){float i=floor(x),f=fract(x);return mix(enamelHash(i),enamelHash(i+1.),f*f*(3.-2.*f));}`)
        .replace('#include <color_fragment>',`#include <color_fragment>
          // Mineral drips under fixtures and gray brake film near exposed sills.
          // Attenuate subpixel detail before sampling (especially at rail-cam LOD).
          vec3 p=vExteriorSheet;
          float h=p.y-panelSoiling.x;
          float zz=p.z*.71+p.x*2.87;
          float thick=enamelNoise(zz*2.7)*.6+enamelNoise(zz*9.8)*.4;
          float sharp=enamelNoise(zz*69.8)*(1.-smoothstep(.34,.97,fwidth(zz)*69.8));
          float drip=pow(max(0.,thick*sharp),3.)*(.22+.78*enamelNoise(h*2.));
          float foot=(1.-smoothstep(.043,.57,h))*(.40+.6*enamelNoise(zz*13.));
          float scuff=(1.-smoothstep(.03,.095,abs(h-.169)))*enamelNoise(zz*17.8)*.065;
          float dust=panelSoiling.y*clamp(foot*.11+drip*.15+scuff,0.,.26);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.103,.079,.061),dust);
          float grain=(enamelHash(floor(h*228.))-.5)*(1.-smoothstep(.42,1.23,fwidth(h)*228.));
          diffuseColor.rgb*=1.+grain*.023;
        `);
    };
  }
  return m;
}

// A light sheeting crease without an extra batch of material-specific draw calls.
export function seam(b,m,a,c,up=[0,1,0],width=.008) {
  const v=up.map(x=>x*width);
  const shift=(p,s)=>p.map((x,i)=>x+s*v[i]);
  b.quad(m,shift(a,-.5),shift(c,-.5),shift(c,.5),shift(a,.5));
}

export function faceStitch(b,m,project,path,width=.012) {
  for(let j=1;j<path.length;j++){
    const [ax,ay]=path[j-1],[bx,by]=path[j];
    const d=Math.hypot(bx-ax,by-ay);
    if(d<.0001)continue;
    const dx=-(by-ay)/d*width*.5,dy=(bx-ax)/d*width*.5;
    const n=Math.max(1,Math.ceil(d/.085));
    for(let i=0;i<n;i++){
      const a=[mix(ax,bx,i/n),mix(ay,by,i/n)],c=[mix(ax,bx,(i+1)/n),mix(ay,by,(i+1)/n)];
      b.quad(m,project(a[0]-dx,a[1]-dy),project(c[0]-dx,c[1]-dy),project(c[0]+dx,c[1]+dy),project(a[0]+dx,a[1]+dy));
    }
  }
}

export function faceBolt(b,m,Z,sgn,x,y,size=.011,relief=.056) {
  const zz=Z(x,y)+sgn*relief;
  b.rod(m.exteriorGrey,[x,y,zz],[x,y,zz+sgn*.009],size,6);
}

export function bufferShroud(b,m,p,Z,sgn,split=false) {
  const wx=p.width*.5,y=p.sill+.115;
  const profile=split?[[.12,.80]]:[[0,.89]];
  for(const [from,to] of profile)for(const s of [-1,1]){
    for(const [off,r,mat] of [[-.045,.029,m.exteriorDark],[.006,.019,m.primer],[.027,.008,m.exteriorGrey]]){
      const pts=Array.from({length:9},(_,i)=>[s*wx*mix(from,to,i/8),y+off]);
      faceStitch(b,mat,(x,y)=>[x,y,Z(x,y)+sgn*.046],pts,r*2);
    }
    for(let i=0;i<5;i++)faceBolt(b,m,Z,sgn,s*wx*mix(from+.05,to-.035,(i+.3)/5),y-.026,.009,.050);
  }
}

// A solid fork across the cab face is mostly planar; only its mounting
// feet return to the curved face. Extrusion exposes the stock cross-section
// at a low, oblique platform viewpoint. The 1900 and 1400 use a related shape.
function plateXY(b,faceMat,edgeMat,poly,F,thick=.032){
  b.shape(faceMat,poly,[],(x,y)=>F(x,y,0));
  b.shape(edgeMat,poly,[],(x,y)=>F(x,y,-thick));
  for(let i=0;i<poly.length;i++){
    const [x,y]=poly[i],[u,v]=poly[(i+1)%poly.length];
    b.quad(edgeMat,F(x,y,0),F(u,v,0),F(u,v,-thick),F(x,y,-thick));
  }
}
export function crrcSafetyFork(b,m,p,Z,g,s,low=false){
  const h=p.width*.5,t=p.threshold;
  const x=s*h*.943, nose=t+.405;
  const z=Z(s*h*.65,nose)+g*.151;
  const steel=m.crrcZinc,dirty=m.exteriorGrey;
  const a=s*h*.527,y0=t-.157,y1=p.windowBottom+.217;
  const bottom=t+(p.id==='orange'?.350:.291),top=t+(p.id==='orange'?.485:.484);
  const F=(x,y,d=0)=>[x,y,z+g*(d-.032*(Math.abs(x)/h-.65)+.016*(y-nose))];
  const rect=(x,y,w,h,r=.012)=>rrect(x-w*.5,y-h*.5,x+w*.5,y+h*.5,r,low?2:3);
  // The edge stake is a broader stamped strap above and below the welded fork.
  const upright=[
    [x-s*.043,y0],[x+s*.049,y0],[x+s*.049,y1-.001],
    [x+s*.029,y1+.020],[x-s*.060,y1+.019],[x-s*.060,y1-.29],[x-s*.043,y1-.32]
  ];
  plateXY(b,steel,dirty,upright,F,.039);
  const left=Math.min(a,x),right=Math.max(a,x);
  for(const [y,h0] of [[top,p.id==='orange'?.096:.110],[bottom,.088]]){
    const fork=rect((left+right)*.5,y,right-left+.048,h0,.010);
    plateXY(b,steel,dirty,fork,(a,c,d)=>F(a,c,d-.008),.035);
    // Orange's open, welded triangles leave the high lower marker banks clear.
    if(p.id==='orange'&&y===top){
      const peak=x-s*.051,foot=s*h*.765;
      b.rod(steel,F(foot,y+.042,-.007),F(peak,y+.294,-.008),.013,5);
    }
    if(!low){
      for(const k of [a+(x-a)*.08,x-s*.102]) {
        b.rod(dirty,F(k,y,.005),F(k,y,.019),.014,7);
        b.rod(steel,F(k,y,.016),F(k,y,.022),.008,6);
      }
      const from=s*h*.804,to=s*h*.875;
      b.tube(steel,[[x,y+.182,F(x,y+.182)[2]-g*.049],F(to,y+.182,-.014),
        F(from,y+.145,-.020),F(from,y+.041,-.024)],.012,5);
    }
  }
  plateXY(b,steel,dirty,rect(a,nose-.019,.193,.286,.022),F,.043);
  // Backing blocks currently hidden unless the eye sees the side of the car.
  for(const w of [a,x]) {
    const yy=w===a?nose-.010:nose+.023;
    const q=Z(w,yy), end=F(w,yy,-.029)[2];
    b.box(dirty,w,yy,(q+end)*.5,w===a?.145:.103,w===a?.236:.138,Math.abs(q-end)+.019);
  }
}
export function crrcDropStep(b,m,p,H,Z,g,s,low=false){
  const h=p.width*.5,top=p.sill+.018,bot=.382;
  const a=h*.866,c=h*.603,z=Z(a,top)+g*.028;
  const F=(x,y,d=0)=>[s*x,y,z+g*(d+(top-y)*.120)];
  const poly=[
    [a-.033,top+.025],[a+.066,top+.025],[a+.048,bot+.021],[a+.019,bot-.007],
    [c,bot-.007],[c,bot+.073],[a-.048,bot+.073],[a-.051,bot+.115]
  ];
  const mat=m.crrcZinc,edge=m.crrcRust??m.exteriorGrey;
  plateXY(b,mat,edge,poly,F,.066);
  const pp=F((a+c)*.5,bot+.077,-.022);
  b.box(m.exteriorGrey,pp[0],pp[1],pp[2],a-c-.026,.012,.096);
  if(!low){
    for(const f of [.15,.38,.62,.86]){
      const p=F(mix(c,a,f),bot+.085,-.005);
      b.box(mat,...p,.024,.012,.057);
    }
    for(const y of [top-.020,top-.099]){
      b.rod(edge,F(a,y,.002),F(a,y,.017),.016,7);
      b.rod(mat,F(a,y,.016),F(a,y,.022),.009,6);
    }
    const p0=F(a-.019,bot+.159,-.059),p1=[s*(a-.163),p.sill-.139,g*(H-p.nose-.043)];
    b.rod(edge,p0,p1,.026,6);
  }
}
export function crrcCoupler(b,m,p,H,g,low=false){
  const y=p.threshold-.494,f=(x,y,z)=>[x,y,g*(H+z)];
  const cast=m.crrcCast??m.primer,steel=m.crrcZinc,rust=m.crrcRust??m.exteriorGrey;
  const box=(m,x,y,z,w,h,l)=>b.box(m,...f(x,y,z),w,h,l);
  const hull=rrect(-.35,y-.145,.35,y+.139,.052,3);
  const F=(x,y,d=0)=>f(x,y,.304+d);
  plateXY(b,cast,rust,hull,F,.064);
  box(cast,0,y,.051,.574,.207,.41);
  box(m.exteriorDark,0,y,.307,.220,.118,.040);
  // The black socket remains open-looking inside the worn ferrous faceplate.
  const socket=rrect(-.104,y-.059,.104,y+.055,.023,3);
  b.shape(rust,rrect(-.191,y-.104,.191,y+.114,.031,3),[socket],(x,y)=>f(x,y,.336));
  for(const s of [-1,1]) {
    box(steel,s*.241,y,.322,.099,.213,.041);
    box(m.exteriorDark,s*.293,y,.350,.036,.154,.012);
    b.rod(rust,f(s*.229,y-.120,-.086),f(s*.231,y-.176,.246),.024,7);
    if(!low)for(const dy of [-.079,.079]){
      b.rod(m.exteriorGrey,f(s*.151,y+dy,.338),f(s*.151,y+dy,.353),.024,8);
      b.rod(m.exteriorDark,f(s*.151,y+dy,.351),f(s*.151,y+dy,.357),.013,7);
    }
  }
  box(m.exteriorGrey,0,y+.136,.293,.603,.023,.079);
  box(cast,0,y-.161,.231,.592,.036,.151);
}

// Exterior-only red/orange skirt detail. Underlay and inner plate are fitted
// to the curved body; their apertures contain no additional functional door.
export function crrcSkirtHatch(b,m,p,s,z,w=.277,y=p.sill+.218){
  const X=(z,y,d)=>[s*(carSideX(p,y)+d),y,z];
  const h=.186, outline=rrect(z-w*.5,y-h*.5,z+w*.5,y+h*.5,.020,3);
  b.shape(m.exteriorDark,outline,[],(z,y)=>X(z,y,.013));
  b.shape(m.exteriorColor,rrect(z-w*.5+.008,y-h*.5+.008,z+w*.5-.008,y+h*.5-.008,.014,3),[],(z,y)=>X(z,y,.018));
  b.box(m.exteriorDark,s*(carSideX(p,y)+.022),y,z+w*.24,.014,.104,.038);
  b.box(m.crrcZinc,s*(carSideX(p,y)+.029),y+.016,z+w*.24,.009,.054,.012);
}
export function endSafetyRails(b,m,p,Z,sgn,s) {
  const x=s*p.width*.5, t=p.threshold;
  const a=x*.478,c=x*.942,e=x*.915,blue=p.id==='blue';
  const lo=t+(blue?.012:.251),hi=t+(blue?.548:.444);
  const face=(u,v)=>[u,v,Z(u,v)+sgn*(.095+.034*(u/a<1?0:Math.abs(u/a)-1))];
  faceStitch(b,m.exteriorGrey,face,[[c,t-(blue?.093:.213)],[c,t+(blue?.655:.772)]],.064);
  for(const [y,h] of [[lo,.073],[hi,.082]]){
    faceStitch(b,m.exteriorGrey,face,[[a,y],[c,y]],h);
    faceStitch(b,m.exteriorDark,(u,v)=>[u,v,face(u,v)[2]-sgn*.016],[[a,y],[c,y]],h+.022);
    faceStitch(b,m.chrome,(u,v)=>[u,v,face(u,v)[2]+sgn*.003],[[a,y+h*.38],[c,y+h*.38]],.009);
    for(const u of [.083,.89])faceBolt(b,m,Z,sgn,mix(a,c,u),y,.010,.128);
    if(!blue)b.tube(m.exteriorGrey,[[e,y+.17,Z(e,y+.17)+sgn*.042],[e,y+.17,face(e,y+.17)[2]],[x*.847,y+.17,face(x*.847,y+.17)[2]],[x*.824,y+.04,face(x*.824,y+.04)[2]]],.012,5);
  }
  faceStitch(b,m.exteriorGrey,face,[[a,(hi+lo)*.5-.13],[a,(hi+lo)*.5+.13]],.127);
}

export function sideServiceHatch(b,m,p,s,z,y,W,H,shape=0) {
  const pr=(zz,yy,off)=>[s*(carSideX(p,yy)+off),yy,zz];
  const out=shape===1?[[-.5,-.5],[.47,-.5],[.5,.44],[.444,.5],[-.5,.25]]:rrect(-.5,-.5,.5,.5,.083,3);
  const to=(scale,off)=>(u,v)=>pr(z+u*W*scale,y+v*H*scale,off);
  b.shape(m.exteriorDark,out,[],to(1,.008));
  b.shape(shape===1?m.exteriorGrey:m.shell,out,[],to(.967,.018));
  if(shape===0){
    for(const sx of [-1,1]) {
      const zz=z+sx*W*.40;
      b.box(m.exteriorGrey,s*(carSideX(p,y)+.031),y+H*.27,zz,.017,.020,.061);
    }
  }
}
