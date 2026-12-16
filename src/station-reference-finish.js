import * as T from 'three';
import {surface} from './station-materials.js';

const ds={side:T.DoubleSide};
export function referenceOutdoorKey(route,id){
 return ({'Green-C/place-cool':'coolidge','Green-D/place-waban':'waban','Green-D/place-unsqu':'union-square','Green-E/place-nuniv':'northeastern','Orange/place-welln':'wellington'})[route+'/'+id]??null;
}
/** Thin finish work in the ordinary station's existing berth coordinate frame.
 * We don't own the navigation graph, cross-track access, or surface height.
 */
export function surfaceReferenceDetails(b,key,deck,begin,end,y,quality){
 if(!key||key==='wellington'||key==='union-square'||quality==='low')return;
 const L=end-begin, side=deck.side;
 const mid=(begin+end)*.5,s=b.frameAt(mid).spacing??4.35;
 const rear=(d,s)=>deck.back(d,s)-side*.27, edge=(d,s)=>deck.edge(d,s);
 if(key==='coolidge'){
  const xa=rear(mid,s)-side*.63,at=begin+L*.59;
  if(Math.abs(rear(mid,s)-edge(mid,s))<2.0)return;
  const clay=surface('brick','#925c45',.015,{...ds,roughness:.78});
  const trim=surface('timber','#c5bc9e',.02,{...ds,roughness:.73});
  const body=surface('timber','#315044',.015,{...ds,roughness:.72});
  // A thin tiled eave and timber trim toward the rear of the existing shelter,
  // not a booth obstructing the route or an asserted architectural rebuild.
  for(const f of [-1,1]){
   const x0=xa+.53*f;
   b.strip(at-2.1,at+2.1,[[xa,y+2.95],[x0,y+2.69]],clay,{tileU:.39,tileD:.84});
   b.box(trim,x0,y+2.663,at,.074,.074,4.22);
   b.box(body,x0,y+2.616,at,.055,.032,4.17);
  }
 }else if(key==='waban'){
  const iron=surface('iron','#805345',.028,{roughness:.68,metalness:.29,patina:'iron'});
  const seal=surface('plain','#50443d',.018,ds);
  for(const frac of [.22,.61,.84]){
   const d=begin+frac*L,z=b.frameAt(d).spacing??4.35;
   const x=edge(d,z)*.36+rear(d,z)*.64;
   b.box(seal,x,y+.0019,d,.36,.0017,.55);
   b.box(iron,x,y+.0032,d,.328,.0021,.524);
   for(const u of [-.14,.14])b.box(seal,x+u,y+.0047,d,.012,.0017,.32);
  }
 }else if(key==='northeastern'){
  const rim=surface('iron','#504d47',.016,{roughness:.62,metalness:.42});
  const edgePaint=surface('smalltile','#7e8b8c',.025,ds);
  b.strip(begin+.2,end-.2,[(d,s)=>[rear(d,s)-side*.12,y+.0022],(d,s)=>[rear(d,s)+side*.19,y+.0022]],edgePaint,{tileU:.99,tileD:1.25});
  for(const frac of [.27,.73]){
   const d=begin+frac*L,z=b.frameAt(d).spacing??4.35,x=rear(d,z)-side*.12;
   b.cyl(rim,x,y+.0037,d,.54,.0027);
   // Low-contrast radial cuts are flush; no fabricated tree trunk obstacle.
   for(let i=0;i<12;i++){
    const a=i*Math.PI/6,X=Math.cos(a),Z=Math.sin(a);
    b.rod(edgePaint,[x+.080*X,y+.005,d+.08*Z],[x+.251*X,y+.005,d+.251*Z],.005);
   }
  }
 }
}
