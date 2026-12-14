import * as T from 'three';
import {photoLayer} from './materials.js';

const SIZE=384,CELLS=64,STRIDE=CELLS+2,STEP=SIZE/CELLS;
const CANOPY=48,CANOPY_STEP=SIZE/CANOPY;
const rowCache=new WeakMap();
const rawCache=(rows,key)=>{
 let cache=rowCache.get(rows);
 if(!cache){cache=new Map();rowCache.set(rows,cache)}
 if(cache.has(key))return cache.get(key);
 const raw=rows[key];
 if(!raw)return null;
 const data=Uint8Array.from(atob(raw),c=>c.charCodeAt(0));
 if(cache.size>=112)cache.delete(cache.keys().next().value);
 cache.set(key,data);return data;
};
const local=(x,n)=>((x%n)+n)%n;

// Two bits per six-metre cell: 0, 1/3, 2/3, 1 impervious. Older gaps in
// the classified raster are flagged separately by omitting their whole tiles.
export function imperviousAt(rows,ix,iz,i,j){
 const x=ix+Math.floor(i/CELLS),z=iz+Math.floor(j/CELLS);
 const data=rawCache(rows,x+','+z);
 if(!data||data.length!==CELLS*CELLS/4)return null;
 const n=local(i,CELLS)+local(j,CELLS)*CELLS;
 return ((data[n>>2]>>((n&3)<<1))&3)/3;
}
function canopyAt(rows,i,j){
 const key=Math.floor(i/CANOPY)+','+Math.floor(j/CANOPY);
 const data=rawCache(rows,key);
 if(!data||data.length!==CANOPY*CANOPY/8)return 0;
 const n=local(i,CANOPY)+local(j,CANOPY)*CANOPY;
 return (data[n>>3]>>(n&7))&1;
}
export function shadeCanopyAt(rows,x,z){
 const cx=Math.floor(x/CANOPY_STEP),cz=Math.floor(z/CANOPY_STEP);
 const straight=(canopyAt(rows,cx-1,cz)+canopyAt(rows,cx+1,cz)+canopyAt(rows,cx,cz-1)+canopyAt(rows,cx,cz+1))*.105;
 const diagonal=(canopyAt(rows,cx-1,cz-1)+canopyAt(rows,cx-1,cz+1)+canopyAt(rows,cx+1,cz-1)+canopyAt(rows,cx+1,cz+1))*.056;
 return Math.min(1,canopyAt(rows,cx,cz)*.50+straight+diagonal);
}
export function groundClassification(surfaces,canopy,ix,iz,x,z){
 const paved=imperviousAt(surfaces,ix,iz,Math.floor(x/STEP),Math.floor(z/STEP));
 const trees=shadeCanopyAt(canopy,ix*SIZE+x,iz*SIZE+z);
 return {paved,trees};
}

// A one-cell border has actual adjacent values, not copies of this tile's
// last column. The same world point interpolates on either side of a seam.
export function fillEarthMask(surfaces,canopy,ix,iz){
 const arr=new Uint8Array(STRIDE*STRIDE*4),cover=Array.from({length:9},(_,k)=>{
  const dx=k%3-1,dz=Math.floor(k/3)-1;
  return rawCache(surfaces,(ix+dx)+','+(iz+dz));
 });
 // Expand the neighbouring four canopy rows and columns once, then use a
 // direct memory lookup per six-metre sample instead of strings per branch.
 const cn=CANOPY+4,trees=new Uint8Array(cn*cn),leaves=Array.from({length:9},(_,k)=>{
  const dx=k%3-1,dz=Math.floor(k/3)-1;
  return rawCache(canopy,(ix+dx)+','+(iz+dz));
 });
 for(let j=-2;j<CANOPY+2;j++){
  const row=(j+2)*cn,jj=local(j,CANOPY)*CANOPY,dz=j<0?0:j>=CANOPY?6:3;
  for(let i=-2;i<CANOPY+2;i++){
   const zone=leaves[dz+(i<0?0:i>=CANOPY?2:1)];
   if(!zone)continue;
   const n=local(i,CANOPY)+jj;
   trees[row+i+2]=(zone[n>>3]>>(n&7))&1;
  }
 }
 for(let j=-1;j<=CELLS;j++){
  const rz=(j+1)*STRIDE,canopyRow=(Math.floor((j+.5)*STEP/CANOPY_STEP)+2)*cn;
  const jj=local(j,CELLS)*CELLS,dz=j<0?0:j>=CELLS?6:3;
  for(let i=-1;i<=CELLS;i++){
   const k=(i+1+rz)*4,n=local(i,CELLS)+jj,zone=cover[dz+(i<0?0:i>=CELLS?2:1)];
   const t=canopyRow+Math.floor((i+.5)*STEP/CANOPY_STEP)+2;
   const stem=trees[t],sides=trees[t-1]+trees[t+1]+trees[t-cn]+trees[t+cn],
    diag=trees[t-cn-1]+trees[t-cn+1]+trees[t+cn-1]+trees[t+cn+1];
   arr[k]=zone?((zone[n>>2]>>((n&3)<<1))&3)*85:186;
   arr[k+1]=Math.min(255,Math.round(127.50*stem+26.775*sides+14.28*diag));
   arr[k+2]=zone?255:0;arr[k+3]=255;
  }
 }
 return arr;
}
export function earthMaskTexture(surfaces,canopy,ix,iz){
 const tex=new T.DataTexture(fillEarthMask(surfaces,canopy,ix,iz),STRIDE,STRIDE);
 tex.minFilter=tex.magFilter=T.LinearFilter;
 tex.needsUpdate=true;
 return tex;
}

// A visit backdrop is registered in the same world frame as the running
// tile grid, but owns its resources and orientation.
export function earthPatchTexture(surfaces,canopy,x0,z0,span,side=64){
 const arr=new Uint8Array(side*side*4);
 for(let j=0;j<side;j++)for(let i=0;i<side;i++){
  const x=x0+(i+.5)*span/side,z=z0+(j+.5)*span/side;
  const ix=Math.floor(x/SIZE),iz=Math.floor(z/SIZE);
  const {paved,trees}=groundClassification(surfaces,canopy,ix,iz,x-ix*SIZE,z-iz*SIZE);
  const k=(i+j*side)*4;
  arr[k]=Math.round((paved??.73)*255);arr[k+1]=Math.round(trees*255);
  arr[k+2]=paved===null?0:255;arr[k+3]=255;
 }
 const tex=new T.DataTexture(arr,side,side);
 tex.minFilter=tex.magFilter=T.LinearFilter;
 tex.needsUpdate=true;
 return tex;
}

// One tiny reusable texture, with independently filtered broad, short and
// fine aggregates. These are reflectance/specimen cues, not baked sunlight.
export function earthNoiseTexture(){
 const n=128,rng=(seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>8)/16777216})(391393);
 const wide=new Uint8Array(16*16),med=new Uint8Array(32*32),fine=new Uint8Array(n*n*4);
 for(let i=0;i<wide.length;i++)wide[i]=rng()*255;
 for(let i=0;i<med.length;i++)med[i]=rng()*255;
 function repeat(a,n,x,z){
  const i=Math.floor(x),j=Math.floor(z);let u=x-i,v=z-j;
  u=u*u*(3-2*u);v=v*v*(3-2*v);
  const q=(i,j)=>a[(i&(n-1))+(j&(n-1))*n];
  return (q(i,j)*(1-u)+q(i+1,j)*u)*(1-v)+(q(i,j+1)*(1-u)+q(i+1,j+1)*u)*v;
 }
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const k=(i+j*n)*4;
  fine[k]=repeat(wide,16,i/8,j/8);
  fine[k+1]=repeat(med,32,i/4,j/4);
  fine[k+2]=Math.min(255,Math.max(0,132+103*(rng()-.5)*2+39*(rng()-.5)*2));
  fine[k+3]=255;
 }
 const t=new T.DataTexture(fine,n,n);
 t.wrapS=t.wrapT=T.RepeatWrapping;
 t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
 t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;
 return t;
}

export function earthClimate(ordinal){
 const day=Number.isFinite(ordinal)?ordinal:181,s=T.MathUtils.smoothstep;
 const green=s(day,87,156)*(1.-s(day,257,322));
 const fallen=s(day,263,316)*(1.-.31*s(day,329,365))+.69*(1.-s(day,48,124));
 return {dormancy:1.-green,litter:Math.min(1,fallen)};
}

const LITTER_CROWN=[.58,.91],LITTER_HARD=[.16,.46];
export function understoryWeight(canopy,impervious,mapConfidence=1){
 const s=T.MathUtils.smoothstep;
 return s(canopy,...LITTER_CROWN)*(1-mapConfidence*s(impervious,...LITTER_HARD));
}

export function bindEarthSurface(shader,detail,climate){
 const scan=photoLayer('asphalt');
 shader.uniforms.earthDetail={value:detail};
 shader.uniforms.earthAsphalt={value:scan??detail};
 shader.uniforms.earthHasScan={value:Number(!!scan)};
 shader.uniforms.earthClimatePhase=climate;
}

export const EARTH_UNIFORMS=`
 uniform sampler2D earthMask,earthDetail,earthAsphalt;
 uniform float earthHasScan;
 uniform vec2 earthOrigin;
 uniform vec3 earthClimatePhase;
`;
export const EARTH_COLOR=`
 // World coordinates keep the texture phase consistent at tile edges.
 vec2 ePos=surveyPosition;
 vec3 classification=texture2D(earthMask,clamp(eUV,vec2(.0076),vec2(.9924))).rgb;
 vec3 wide=texture2D(earthDetail,mat2(.0092,.0071,-.0053,.0125)*ePos).rgb;
 vec3 shortGrain=texture2D(earthDetail,mat2(.151,.119,-.091,.173)*ePos+.476*wide.gb).rgb;
 float grit=texture2D(earthDetail,mat2(1.03,.83,-.64,1.27)*ePos).b;
 float surveyedGreen=smoothstep(.005,.065,surveyColor.g-max(surveyColor.r*.96,surveyColor.b*1.22));
 float treeCover=classification.g;
 float pavement=classification.r;
 // Park boundaries map land use, not a promise of grass on every sidewalk.
 // A park path or athletic slab still follows the classified impervious data.
 float organic=mix(max(earthPark*.80,max(surveyedGreen*.81,treeCover*.62)),
                   (1.-smoothstep(.15,.69,pavement)),classification.b);
 float lush=smoothstep(.11,.75,surveyedGreen*.62+wide.r*.68+earthPark*.22);
 float dried=smoothstep(.39,.88,.57*wide.g+.43*shortGrain.r)*(1.-treeCover*.78);
 float autumn=earthClimatePhase.y;
 float litter=smoothstep(.28,.80,treeCover*(.55+.30*autumn)+wide.r*.23+shortGrain.g*.29);
 vec3 turf=mix(vec3(.074,.092,.026),vec3(.028,.079,.026),lush);
 turf=mix(turf,vec3(.135,.099,.038),dried*(.65+.22*earthClimatePhase.x));
 turf=mix(turf,vec3(.109,.089,.048),earthClimatePhase.x*(.15+.31*wide.g));
 turf=mix(turf,mix(vec3(.060,.047,.026),vec3(.112,.062,.024),autumn*(.18+.51*shortGrain.r)),litter*.81);
 turf*=.76+.46*shortGrain.g+.43*(grit-.49)-.23*treeCover;
 // Beneath dense crowns, let fallen leaves catch a little diffuse light.
 // A mixture of coarse leaf clusters and smaller curled fragments changes
 // reflectance, never the ground elevation, and never spills onto pavement.
 float leafBed=smoothstep(${LITTER_CROWN.join(',')},treeCover)*
  (1.-classification.b*smoothstep(${LITTER_HARD.join(',')},pavement));
 vec2 leafSheet=mat2(.246,.179,-.108,.286)*ePos+.118*shortGrain.gr;
 vec3 leafBits=texture2D(earthDetail,leafSheet).rgb;
 float paper=smoothstep(.28,.72,.48*leafBits.r+.39*leafBits.g+.13*leafBits.b);
 float leafWorn=(.67+.80*paper)*(.90+.20*shortGrain.r);
 vec3 leafAlbedo=vec3(.014,.011,.006)*leafWorn;
 turf=mix(turf,turf*(1.12+.23*paper)+leafAlbedo,leafBed);
 // Aggregate, fine sealant repairs and sun-faded patches on open
 // hardstanding. Built road ribbons still use their own asphalt material.
 vec2 oldSeal=mat2(.34,.17,-.13,.27)*ePos;
 float sweep=abs(fract(oldSeal.x+.94*wide.r+.077*shortGrain.r)-.5);
 float visibleSeal=(1.-smoothstep(.016,.048,sweep))*smoothstep(.53,.87,shortGrain.r+wide.g*.16);
 float cracks=visibleSeal*(1.-smoothstep(.026,.119,max(length(dFdx(oldSeal)),length(dFdy(oldSeal)))));
 float rocky=texture2D(earthDetail,mat2(.62,-.24,.29,.39)*ePos).g;
 float aggregate=texture2D(earthAsphalt,mat2(.37,.17,-.19,.43)*ePos).g;
 vec3 subgrade=mix(vec3(.063,.059,.052),vec3(.145,.138,.119),wide.r*.45+shortGrain.r*.55);
 subgrade*=mix(1.,clamp(.98+2.13*(aggregate-.509),.63,1.37),earthHasScan);
 subgrade*=.77+.24*shortGrain.g+.22*(rocky-.38)+.48*(grit-.49)-.18*cracks;
 vec3 mapTint=clamp(surveyColor,vec3(.014),vec3(.33));
 // The spring aerial layer still supplies the bigger patterns. It must not
 // turn overhead cars and white roofs into projected texture on the ground.
 float evidence=surveyStrength*surveyEdge;
 vec3 hard=mix(subgrade,clamp(mapTint,vec3(.027),vec3(.21))*.79,evidence*.43);
 vec3 soft=turf*mix(1.,clamp(.72+.99*dot(surveyColor,vec3(.2126,.7152,.0722)),.76,1.12),evidence*.57);
 diffuseColor.rgb=mix(hard,soft,organic)*(1.-earthClimatePhase.z*(.14+organic*.09));
`;
