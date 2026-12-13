// Outdoor platform finish. Assembly reference photographs informed the broad,
// neutral slab pours, flush drains and twin detectable edges. No photo pixels
// or official signs are used; modeled end barriers are representative.
import * as T from 'three';
import {charlesLux} from './charles-layout.js';
import {surface,textureSign} from './station-materials.js';

const ds={side:T.DoubleSide},vertex={...ds,vertexColors:true};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const mix=(a,b,f)=>a+(b-a)*f;
const noise=k=>{const f=Math.sin(k*48.117+34.221)*54781.327;return f-Math.floor(f)};
const dims=(deck,b,d)=>{
  const s=b.frameAt(d).spacing??4.35,e=deck.edge(d,s),w=deck.back(d,s);
  return [e,w,Math.abs(w-e)];
};

function floorContact(p,deck,b,d,x,begin,end) {
  const L=end-begin, mid=(begin+end)*.5;
  const span=L*(p.canopy??.63), lo=mid-span*.5,hi=mid+span*.5;
  const [edge,back,w]=dims(deck,b,d),rel=Math.abs(x-edge),s=deck.side;
  const sideFall=T.MathUtils.smoothstep(Math.min(rel,w-rel),0,.36);
  const age=.952+.032*Math.sin(d*.241+x*.63)+.023*Math.cos(d*.098-x*1.37);
  let contact=.91+.09*sideFall;
  if(p.shelter&&p.shelter!=='none'&&p.shelter!=='small'&&d>=lo&&d<=hi&&w>1){
    const step=p.kind==='glx'?7.6:8.8;
    const j=Math.round((d-lo-1.7)/step),pole=lo+1.7+step*j;
    const taper=p.shelter==='taper'?1-.2*Math.pow(Math.abs(pole-mid)/span*2,2):1;
    const cx=(edge+back)*.5+(deck.inside?0:s*Math.min(1.24,(w*taper-.42)*.32));
    if(p.kind!=='charles'&&pole>=lo&&pole<hi-1)contact-=.229*Math.exp(-Math.pow((x-cx)/.62,2)-Math.pow((d-pole)/.77,2));
    if(!deck.inside&&p.kind==='charles')contact-=.085*Math.exp(-Math.pow((back-x)/.47,2));
  }
  const cap=Math.min(d-begin,end-d);
  if(cap<2.4)contact-=.046*(1-cap/2.4);
  return clamp(contact*age,.58,1.06);
}
export function outdoorDeckMaterial(p,bright){
  // Lighter cast concrete before light transport; wall concrete and floor
  // retain separate maps so damp wall albedo cannot turn the deck charcoal.
  if(p.kind==='charles')return surface('deckcast','#c2bdae',.35,{...vertex,name:'Exposed platform cast surface'});
  if(p.streetLayout?.paving==='asphalt')return surface('tar','#68665e',.035,{...vertex,name:'Commonwealth Avenue asphalt deck'});
  const color=p.outdoorPaving==='assembly'?'#c3c2b8':new T.Color(p.floor).lerp(new T.Color('#c4bfb4'),.72).getStyle();
  return surface('deckcast',color,Math.max(.043,bright*.72),{...vertex,name:'Exposed platform cast surface'});
}
export function finishOutdoorDeck(b,p,deck,begin,end,y,rows,floor,quality='high'){
  const L=end-begin;
  const pitch=p.streetLayout?.paving==='asphalt'?7.65:p.outdoorPaving==='assembly'?3.35:p.kind==='charles'?3.24:p.kind==='glx'?3.57:p.kind==='trolley'||p.kind==='tram'?2.66:3.70;
  const batchCount=Math.round(L/pitch);
  const from=(i)=>begin+i*L/batchCount;
  const endTactile=deck.inside?.51:.02;
  const aa=(d,s)=>deck.edge(d,s)+deck.side*.51;
  const bb=(d,s)=>deck.back(d,s)-deck.side*endTactile;
  const shade=(x,_y,d)=>floorContact(p,deck,b,d,x,begin,end);
  const fine=surface('plain','#77736b',.028,ds);
  const soft=surface('plain','#8b877d',.026,ds);
  const edge=surface('plain','#b6b3a8',.025,ds);
  const wide=surface('plain','#57534e',.025,ds);
  for(let i=0;i<batchCount;i++){
    const d0=from(i), d1=from(i+1);
    // Small per-pour changes mimic casting batches, snowmelt and replacement
    // slabs; nothing changes the deck's shared walking height.
    const replacement=i%13===8?.06:0, gain=.925+.095*noise(i+deck.side*29.2)+replacement;
    b.strip(d0,d1,rows,floor,{tileU:3.74,tileD:5.38,texOffset:noise(i*17.6+deck.side)*10.8,step:1.20,
      shade:(x,y,d)=>p.kind==='charles'?
        charlesLux(d-(begin+end)*.5,Math.abs(x-deck.edge(d,b.frameAt(d).spacing??4.35)),shade(x,y,d)*gain):
        shade(x,y,d)*gain});
    if(i===0||p.streetLayout?.paving==='asphalt')continue;
    const s=b.frameAt(d0).spacing??4.35,l=aa(d0,s),r=bb(d0,s),span=Math.abs(r-l);
    if(span<.35)continue;
    const major=i%5===0,center=(l+r)*.5,w=span-.017;
    b.box(major?wide:fine,center,y+.0017,d0,w,.0015,major?.032:.014);
    if(major||quality!=='low')b.box(edge,center,y+.0018,d0+(major?.021:.013),w,.001,.009);
    if(i%9===5&&quality!=='low'&&span>1.5){
      const x=deck.inside?center:mix(l,r,.81),flat=surface('iron','#605e55',.026,{...ds,name:'Flush platform drain'});
      const radius=.107+(i%3)*.013;
      b.cyl(flat,x,y+.001,d0+.72,radius*2,.0046);
      for(let j=-2;j<=2;j++){
        const w=2*Math.sqrt(Math.max(.0054,radius*radius-(j*.031)**2));
        b.box(major?wide:fine,x,y+.004,d0+.72+j*.031,w*.79,.0016,.0116);
      }
    }
  }
  const [, ,w]=dims(deck,b,(begin+end)*.5);
  if(w>3.0){
    const fractions=deck.inside?(w>5.70?[.318,.682]:[.50]):[.70];
    for(const f of fractions){
      const center=(d,s)=>mix(aa(d,s),bb(d,s),f);
      b.strip(begin,end,[(d,s)=>[center(d,s)-.008,y+.0026],(d,s)=>[center(d,s)+.008,y+.0026]],soft,{step:1.25});
    }
  }
  // A few smaller repairs integrate into larger pours, not high contrast tile.
  if(quality!=='low'&&p.streetLayout?.paving!=='asphalt')for(const off of [.142,.374,.618,.877]){
    const d=begin+off*L,[a,c,w]=dims(deck,b,d);
    if(w<1.8)continue;
    const rear=deck.inside?.50:.64,x=mix(a,c,rear+.095*noise(off*167));
    const plate=surface('deckcast',p.outdoorPaving==='assembly'?'#a5a398':'#aaa397',.023,vertex);
    b.strip(d-.715,d+.715,[[x-.365,y+.0024],[x+.365,y+.0024]],plate,{step:.62,tileU:.91,tileD:1.41,texOffset:off*38,
      shade:(x,y,d)=>shade(x,y,d)*.94});
  }
}
export function outdoorTactileJoint(b,p,deck,d,y,fromBack=false){
  const {side,inside}=deck;
  if(fromBack&&!inside)return;
  const [a,c]=dims(deck,b,d),x=fromBack?c-side*.267:a+side*.267;
  const mat=surface('plain','#8f7944',.035,ds);
  b.box(mat,x,y+.0077,d,.474,.0016,.014);
}
export function outdoorEndFence(b,p,deck,begin,end,y,quality){
  if(!p.endFence||!deck.inside||deck.opposite||p.street)return;
  const iron=surface('plain','#333b3c',.026,{...ds,metalness:.29,roughness:.56});
  const top=surface('steel','#65716e',.035,{...ds,metalness:.43,roughness:.43});
  const rack=surface('plain','#535d5a',.035,ds);
  const tag=textureSign(400,170,(c,w,h)=>{
    c.fillStyle='#e4e0d1';c.fillRect(0,0,w,h);
    c.fillStyle='#7c3231';c.fillRect(0,0,w,63);
    c.fillStyle='#fff';c.font='bold 39px sans-serif';c.textAlign='center';c.fillText('CAUTION',w*.5,45);
    c.fillStyle='#282a23';c.font='bold 33px sans-serif';c.fillText('END OF PLATFORM',w*.5,120);
  },.25);
  for(const [stop,out] of [[begin,-1],[end,1]]){
    const s=b.frameAt(stop).spacing??4.35;
    const a=deck.edge(stop,s),c=deck.back(stop,s);
    const x0=Math.min(a,c)+.422,x1=Math.max(a,c)-.422,width=x1-x0;
    if(width<1.49)continue;
    // Mount to the exterior face, not across the walkable navigation bounds.
    // No fence part crosses d=begin/end or overlaps the train/drivable gauge.
    const d=stop+out*.115,cx=(x0+x1)*.5;
    b.box(top,cx,y+1.029,d,width,.056,.079);
    b.box(iron,cx,y+.214,d,width,.053,.061);
    for(const x of [x0,cx,x1]){
      b.box(iron,x,y+.474,d,.065,1.14,.073);
      b.box(rack,x,y-.076,d,.132,.149,.094);
    }
    const n=Math.ceil(width/(quality==='low'?.21:.143));
    for(let i=1;i<n;i++){
      const x=mix(x0,x1,i/n);
      b.box(iron,x,y+.623,d,.020,.765,.021);
    }
    const face=d-out*.045;
    b.box(rack,cx+.20,y+.763,face,.318,.135,.019);
    b.sign(tag,cx+.20,y+.763,face-out*.011,.311,.129,out===1?0:Math.PI);
  }
}
