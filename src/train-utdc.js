import {rrect,frame,mix} from './trainGeo.js';
import {faceStitch,faceBolt} from './trainExterior.js';

// 01717 at Kendall/MIT and 01728 on Longfellow: a single top-hung
// driver's wiper, a low flat roll, thin cream door and two open frames.
// These are render-space proportions in metres, not fabrication drawings.
export const utdcFace=Object.freeze({
 lampX:1.064,lampY:1.663,redX:.837,highY:3.396,
 signY:3.396,signWidth:.878,signHeight:.146,
 serialX:.842,serialY:3.173,
 blade:Object.freeze({x:1.027,y:3.231,w:.59,h:-1.28,s:1})
});
export function utdcPanes(){
 return [[-1.343,2.066,-.623,3.071,.087],[-.241,2.086,.241,3.069,.098],[.623,2.066,1.343,3.071,.087]];
}

export function utdcFront(b,m,p,Z,sign,wins,pr,low){
 if(!m.utdcBrushed){
  // The front projected beam is much brighter head-on than it is from
  // beside the train. Its source is still the cab's actual lamp material:
  // Off, Dim and Bright remain authoritative and occluders work normally.
  m.headlight.emissive.setHex(0xfff3ec);
  m.headlight.emissiveIntensity=6.7;
  m.headlight.roughness=.224;
  m.headlight.customProgramCacheKey=()=>'utdc-sealed-beam-v1';
  m.headlight.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    float onAxis=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
    totalEmissiveRadiance*=.373+4.89*pow(onAxis,22.);
   `);
  };
  m.taillight.emissiveIntensity=3.83;
 }
 const steel=m.utdcBrushed??=m.exteriorGrey.clone();
 steel.name='01700 satin rail and rub strip';
 steel.color.setHex(0xb4b2a6);steel.metalness=.51;steel.roughness=.364;
 steel.emissive.setHex(0x666358);steel.emissiveIntensity=.166;
 const enamel=m.utdcEnamel??=m.face.clone();
 enamel.name='01700 porcelain end sheet';
 enamel.color.setHex(0xf4f1ec);enamel.emissive.setHex(0x949289);enamel.emissiveIntensity=.137;
 enamel.roughness=.43;
 const cap=3.261,hinge=.373,slot=2.014;
 const base=pr(.011),seam=pr(.048),dark=pr(.044);
 b.shape(enamel,[[-1.507,slot],[1.507,slot],[1.493,cap],[-1.493,cap]],wins.map(w=>rrect(...w)),base);
 // Narrow steel lip between the elliptical upper cap and enamel. The
 // retaining strip follows the face curvature rather than a floating box.
 faceStitch(b,m.exteriorDark,dark,[[-1.493,cap-.013],[1.493,cap-.013]],.029);
 faceStitch(b,steel,seam,[[-1.493,cap],[1.493,cap]],.023);
 frame(b,m.exteriorDark,-hinge,1.22,hinge,3.178,.023,.018,pr(.037));
 faceStitch(b,steel,pr(.045),[[-hinge,1.208],[hinge,1.208]],.052);
 faceStitch(b,m.chrome,pr(.052),[[-hinge,1.231],[hinge,1.231]],.009);
 b.shape(m.primer,rrect(-sign*.314-.036,2.024,-sign*.314+.036,2.296,.009),[],pr(.056));
 b.shape(steel,rrect(-sign*.314-.021,2.052,-sign*.314+.021,2.196,.009),[],pr(.059));
 // Rounded bead and raised shielding around the two large cab panes.
 for(const i of [0,2]){
  const [a,y,c,d,r]=wins[i];
  const color=(i===2)===(sign<0)?steel:m.rubber;
  frame(b,color,a-.046,y-.047,c+.046,d+.044,r+.035,.027,pr(.053));
 }
 for(const s of [-1,1]){
  const u=s*.453;
  const grab=(x,y)=>pr(.088)(x,y);
  b.rod(steel,grab(u,1.856),grab(u,2.631),.012,7);
  for(const y of [1.856,2.631]){
   b.rod(steel,pr(.017)(u,y),grab(u,y),.018,7);
   faceBolt(b,m,Z,sign,u,y,.016,.085);
  }
  // Rectangular, open-ended guard with one long outer upright.
  const inner=s*.638,outer=s*1.357;
  const steps=[[outer,1.117],[outer,2.192],[outer,2.016],[inner,2.016],[inner,1.324],[outer,1.324]];
  const plane=(x,y,extra=0)=>[x,y,Z(s*.863,y)+sign*(.132+extra)];
  for(const [mat,extra,width] of [[m.primer,-.025,.097],[steel,0,.079]]){
   const edge=(x,y)=>plane(x,y,extra);
   faceStitch(b,mat,edge,steps.slice(0,2),width);
   faceStitch(b,mat,edge,steps.slice(2),width);
  }
  for(const y of [2.194,1.114])b.rod(steel,plane(outer,y,-.022),plane(outer,y,.002),.041,9);
  for(const x of [outer,inner])for(const y of [1.324,2.016]){
   b.rod(m.exteriorGrey,pr(.015)(x,y),plane(x,y,-.015),.029,7);
   if(!low)b.rod(m.chrome,plane(x,y,.001),plane(x,y,.007),.009,6);
  }
  if(!low){
   const X=(x,y)=>plane(x,y,.006);
   faceStitch(b,m.chrome,X,[[outer,2.046],[inner,2.046]],.007);
   faceStitch(b,m.chrome,X,[[outer,1.352],[inner,1.352]],.007);
   const brace=[[outer,1.947],[s*1.141,1.947],[s*1.10,1.978],[s*1.10,2.014]];
   for(let j=1;j<brace.length;j++)b.rod(steel,plane(...brace[j-1]),plane(...brace[j]),.009,6);
   for(let j=0;j<6;j++)faceBolt(b,m,Z,sign,s*mix(.414,1.461,j/5),cap-.002,.006,.051);
  }
 }
 // Corrugated black rub rail, above the external jumper and drawbar.
 for(let j=0;j<3;j++){
  const y=1.014+j*.066;
  faceStitch(b,m.rubber,pr(.062),[[-1.335,y],[1.335,y]],.074);
  faceStitch(b,m.primer,pr(.082),[[-1.335,y+.024],[1.335,y+.024]],.014);
 }
 const pivot=-sign*utdcFace.blade.x;
 b.shape(m.primer,rrect(pivot-.061,3.216,pivot+.061,3.244,.009),[],pr(.066));
 faceBolt(b,m,Z,sign,pivot,3.230,.017,.065);
}
