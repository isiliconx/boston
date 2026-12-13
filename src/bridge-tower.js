import * as T from 'three';

// Rail-centred metres: x is across the span, d along the selected trip.
// Study: STV rehabilitation views, the round ribbed caps and door reveals
// in Michael Loveday's side view, and Ian MacLellan's prow detail.
// Dimensions below are reconstructed, not a construction survey.
const lathe=(profile,n=24)=>new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),n);
const tau=Math.PI*2;
const shaft=new T.CylinderGeometry(1.925*Math.SQRT2,2.159*Math.SQRT2,8.77,4,1,false,Math.PI/4);
const head=new T.CylinderGeometry(1.823*Math.SQRT2,1.944*Math.SQRT2,2.47,4,1,false,Math.PI/4);
const domeSections=[[2.072,0],[2.073,.128],[1.99,.168],[1.958,.418],[1.895,.723],
 [1.775,1.039],[1.593,1.349],[1.34,1.64],[1.032,1.865],[.72,2.015],[.423,2.095],[0,2.157]];
const dome=lathe(domeSections);
const crest=lathe([[0,0],[.412,0],[.408,.093],[.287,.144],[.285,.231],
 [.234,.243],[.25,.313],[.173,.397],[.164,.433],[.096,.518],[.11,.61],[0,.673]],12);
const shield=lathe([[0,0],[.42,0],[.49,.035],[.485,.113],[.39,.142],[.363,.118],
 [.32,.137],[.19,.143],[.158,.191],[.111,.217],[.033,.22],[0,.231]],16);
shield.rotateZ(-Math.PI/2);
const plateGeometry=()=>{
 const shape=new T.Shape();
 shape.moveTo(-.88,1.5);
 shape.lineTo(.3,1.47);shape.lineTo(.55,.98);
 shape.bezierCurveTo(.72,.56,1.09,.47,1.78,.50);
 shape.bezierCurveTo(1.85,.88,2.34,.88,2.41,.54);
 shape.lineTo(2.35,.37);shape.lineTo(2.09,.28);
 shape.lineTo(1.75,-.59);shape.lineTo(1.11,-1.83);
 shape.lineTo(-.8,-1.83);shape.closePath();
 return new T.ExtrudeGeometry(shape,{depth:1.15,bevelEnabled:true,bevelThickness:.047,
   bevelSize:.035,bevelSegments:1,curveSegments:5}).translate(0,0,-.575);
};
const prow=plateGeometry();

function riverOrnament(b,granite,ledge,x,d,dir){
 // The twin carved bosses flank the raised bow, not an inlaid decal.
 const y=-4.88,xx=x+dir*3.17;
 b.box(granite,xx,y,d,1.13,1.38,1.10,dir<0?Math.PI:0,prow);
 for(const sign of [-1,1]){
  const face=sign>0?Math.PI*.5:-Math.PI*.5;
  for(const [u,v,s]of [[.53,-.22,1.62],[1.29,-.12,1.39]]){
   b.box(ledge,xx+u*dir,y+v,d+sign*.657,s,s,s,face,shield);
  }
  b.box(ledge,xx+dir*2.51,y+.83,d+sign*.645,.601,.601,.601,face,shield);
  b.beam(ledge,[xx+dir*.029,y-2.27,d+sign*.68],[xx+dir*1.48,y-2.23,d+sign*.68],.164);
 }
}

export function bridgeTower(b,m,x,d,dir){
 const {granite,ledge,mould,lip,metal,window,bar}=m;
 const ring=(mat,y,r,h)=>b.box(mat,x,y,d,r*2,h,r*2);
 // A distinct overhanging granite sill crowns the pier below the roadway.
 ring(granite,-4.72,2.51,8.50);
 ring(ledge,-.725,2.73,.31);
 ring(granite,-.44,2.62,.253);
 ring(mould,-.25,2.57,.137);
 b.box(granite,x,3.985,d,1,1,1,0,shaft);
 b.box(granite,x,10.412,d,1,1,1,0,head);
 for(const [mat,y,r,h] of [
  [lip,.051,2.229,.164],[ledge,.23,2.26,.214],[granite,.426,2.209,.184],
  [lip,8.246,1.998,.149],[ledge,8.421,2.125,.247],[mould,8.59,2.187,.105],
  [lip,8.69,2.04,.092],[granite,8.924,2.061,.389],[ledge,9.159,2.032,.128],
  [lip,11.506,1.934,.13],[ledge,11.647,2.003,.214],[mould,11.825,2.10,.165],
  [granite,11.961,2.042,.117]
 ])ring(mat,y,r,h);

 for(let i=0;i<4;i++){
  const t=i*Math.PI*.5,nx=Math.sin(t),nz=Math.cos(t);
  const point=(u,y,z)=>[x+nx*z+nz*u,y,d-nz*z+nx*u];
  const face=(mat,u,y,z,w,h,depth)=>b.box(mat,...point(u,y,z),w,h,depth,t);
  for(const [depth,y,w,h,type]of [[2.152,1.568,.91,2.124,'entry'],[1.999,6.856,.316,1.16,'slit'],[1.944,10.28,.694,1.405,'lantern']]){
   const big=type!=='slit',entry=type==='entry';
   // Aperture, glazing, cast-iron surround, splayed returns, cap, and drip sill.
   // The glazing sits in FRONT of the dark reveal plate by 16 mm.
   face(metal,0,y,depth+.018,w+.091,h+.076,.066);
   if(!entry)face(window,0,y,depth+.067,w-.092,h-.085,.026);
   face(ledge,0,y-h*.5-.058,depth+.09,w+(big?.64:.24),.12,big?.304:.194);
   face(mould,0,y+h*.5+.122,depth+.079,w+(big?.648:.218),big?.19:.112,big?.34:.214);
   if(big){
    for(const s of [-1,1]){
     face(ledge,s*(w*.5+.122),y,depth+.095,.172,h+.126,.231);
     face(lip,s*(w*.5+.024),y,depth+.064,.046,h+.01,.163);
     face(bar,s*(w*.5-.013),y,depth+.096,.055,h,.039);
    }
    face(bar,0,y-.066,depth+.091,.038,h-.075,.042);
    face(bar,0,y+h*.312,depth+.093,w,.045,.033);
    face(lip,0,y+h*.5+.242,depth+.072,w+.621,.058,.243);
    face(mould,0,y+h*.5+.335,depth+.127,w+.793,.137,.382);
   }
  }
  // Pilaster shafts follow the wall batter. Capitals have a projecting
  // abacus and a roll under the upper sill, visible in grazing light.
  for(const s of [-1,1]){
   const u=s*1.804;
   b.beam(ledge,point(u,.43,2.153),point(s*1.642,8.318,1.947),.245,.253);
   face(mould,u,.58,2.14,.35,.31,.269);
   face(ledge,s*1.641,8.083,1.962,.333,.284,.316);
   face(mould,s*1.64,8.227,1.982,.416,.12,.424);
   face(lip,s*1.553,8.762,2.055,.59,.25,.199);
   face(ledge,s*1.572,10.466,1.922,.364,2.361,.26);
   face(mould,s*1.558,9.368,1.974,.446,.232,.25);
   face(mould,s*1.558,11.381,1.915,.439,.321,.305);
   face(lip,s*1.558,11.201,1.939,.387,.062,.273);
  }
 }

 // The four iconic crowns are round, with meridian ribs and a stepped
 // pinnacle. They aren't pyramidal extensions of the square piers.
 b.box(granite,x,12.007,d,1,1,1,0,dome);
 b.box(mould,x,14.077,d,1,1,1,0,crest);
 for(let n=0;n<8;n++){
  const angle=n*tau/8;
  const v=([r,y])=>[x+Math.cos(angle)*(r+.013),12.014+y,d+Math.sin(angle)*(r+.013)];
  for(let j=2;j<domeSections.length-1;j++)b.beam(mould,v(domeSections[j-1]),v(domeSections[j]),.113,.107);
 }
 riverOrnament(b,granite,ledge,x,d,dir);
}
