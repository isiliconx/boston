import {photoLayer} from './materials.js';
import * as T from 'three';

const ctex = new Map(), mats = new Map();
export function random(seed) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
export function hash(s) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h;
}
export function canvas(w,h) {
  const c = document.createElement('canvas');
  c.width=w; c.height=h;
  return [c,c.getContext('2d')];
}
function texture(c,{repeat=false,linear=false}={}) {
  const tx=new T.CanvasTexture(c);
  if(!linear) tx.colorSpace=T.SRGBColorSpace;
  if(repeat) tx.wrapS=tx.wrapT=T.RepeatWrapping;
  tx.anisotropy=8;
  return tx;
}
function makeSurface(name) {
  if(ctex.has(name)) return ctex.get(name);
  const photographed=photoLayer(name==='tar'?'asphalt':name);
  if(photographed)return {map:photographed,bumpMap:photographed};
  const n=1024, [c,ctx]=canvas(n,n), [b,bctx]=canvas(n,n);
  const diffuse=ctx.createImageData(n,n), bump=bctx.createImageData(n,n);
  const rng=random(hash(name)), cells=16;
  const cellsNoise=Array.from({length:cells*cells},()=>rng());
  const sample=(x,y,div)=>{
    x=x/n*div; y=y/n*div;
    const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;
    const ux=fx*fx*(3-2*fx),uy=fy*fy*(3-2*fy);
    const idx=(a,b)=>cellsNoise[(a%div)+cells*(b%div)];
    return T.MathUtils.lerp(T.MathUtils.lerp(idx(ix,iy),idx(ix+1,iy),ux),T.MathUtils.lerp(idx(ix,iy+1),idx(ix+1,iy+1),ux),uy);
  };
  const tile = name==='glaze' ? [8,4] : name==='brick' ? [8,13] : name==='paver' ? [5,5] : name==='smalltile' ? [12,12] : null;
  for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
    const j=(y*n+x)*4, r=rng(), coarse=sample(x,y,4), grain=sample(x,y,16);
    let d=203+(coarse-.5)*47+(grain-.5)*20+(r-.5)*22;
    let v=128+(grain-.5)*40+(r-.5)*28;
    if(name==='steel'){
      d=204+(grain-.5)*26+(rng()-.5)*15+(Math.sin(y*.61)*5)+(Math.sin(y*1.9)*5);
      v=140+(r-.5)*13+Math.sin(y*.71)*4;
    } else if(name==='tar'){
      d=133+(grain-.5)*47+(r-.5)*57;
      v=130+(grain-.5)*38+(r-.5)*50;
    } else if(name==='concrete'){
      if(r<.012){d-=55; v-=35}
      if(r>.994){d+=32; v+=19}
    } else if(name==='tactile'){
      const dx=(x/n*7+.5)%1-.5,dy=(y/n*7+.5)%1-.5,dist=Math.hypot(dx,dy);
      const dome=T.MathUtils.clamp((.27-dist)/.09,0,1);
      v=90+dome*106+(r-.5)*10;
      d=204+dome*22+18*T.MathUtils.clamp(dx*10,0,1)*dome+(r-.5)*15-(dist<.31&&dist>.25?25:0);
    } else if(tile) {
      const brick=name==='brick', shiny=name==='glaze'||name==='smalltile';
      const u=y/n*tile[1],t=x/n*tile[0]+(brick&&Math.floor(u)%2?.5:0);
      const px=Math.min(t%1,1-t%1)*n/tile[0],py=Math.min(u%1,1-u%1)*n/tile[1];
      const edge=Math.min(px,py), mortar=brick?5:shiny?3:3.7;
      const tileOffset=(Math.sin(Math.floor(t%tile[0])*12.787+Math.floor(u)*78.249)*.5+.5)-.5;
      if(edge<mortar){
        d=111+(coarse-.5)*25+(r-.5)*16; v=75+(r-.5)*18;
      }else if(edge<mortar+2.8){
        const bevel=T.MathUtils.clamp((edge-mortar)/2.8,0,1);
        d=168+bevel*48+(r-.5)*14; v=83+bevel*68;
      }else{
        d=(shiny?224:207)+tileOffset*(shiny?12:38)+(coarse-.5)*(shiny?10:33)+(grain-.5)*14+(r-.5)*(shiny?7:26);
        v=151+(grain-.5)*(shiny?9:23)+(r-.5)*(shiny?4:27);
      }
    }
    diffuse.data[j]=diffuse.data[j+1]=diffuse.data[j+2]=d; diffuse.data[j+3]=255;
    bump.data[j]=bump.data[j+1]=bump.data[j+2]=v; bump.data[j+3]=255;
  }
  ctx.putImageData(diffuse,0,0); bctx.putImageData(bump,0,0);
  if(name==='concrete'||name==='tar'||name==='paver'){
    for(let k=0;k<27;k++){
      const x=rng()*n,y=rng()*n,l=5+rng()*79;
      ctx.strokeStyle=`rgba(35,26,17,${.035+rng()*.10})`;ctx.lineWidth=.8+rng()*2.1;ctx.beginPath();ctx.moveTo(x,y);
      ctx.bezierCurveTo(x+rng()*l,y+l*.1,x+rng()*l,y+l*.5,x+(rng()-.5)*l,y+l);
      ctx.stroke();
    }
  }
  const a={map:texture(c,{repeat:true}),bumpMap:texture(b,{repeat:true,linear:true})};
  ctex.set(name,a);
  return a;
}
export function surface(name,color,light=0,opts={}) {
  const key=[name,color,light,JSON.stringify(opts)].join('|');
  if(mats.has(key))return mats.get(key);
  const [metal,rough,depth]=({
    glaze:[.08,.33,.007], smalltile:[.04,.38,.007], brick:[.015,.86,.021],
    paver:[.025,.76,.012], concrete:[.025,.81,.024], tar:[0,.91,.025],
    steel:[.54,.36,.007], tactile:[.02,.65,.013], plain:[.04,.63,0]
  })[name];
  const tex=name==='plain'?{}:makeSurface(name);
  const m=new T.MeshStandardMaterial({
    color, ...tex, bumpScale:depth, roughness:rough, metalness:metal,
    emissive:color, emissiveMap:tex.map??null, emissiveIntensity:light,
    vertexColors:opts.vertexColors??false, side:opts.side??T.FrontSide, ...opts
  });
  mats.set(key,m); return m;
}
export function glow(color,intensity=1.4) {
  const k=`glow|${color}|${intensity}`;
  if(!mats.has(k)) mats.set(k,new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(intensity)}));
  return mats.get(k);
}
export function transparentGlass(tint) {
  const k=`glass|${tint}`;
  if(!mats.has(k)) mats.set(k,new T.MeshPhysicalMaterial({
    color:tint, roughness:.18, metalness:.05, clearcoat:.86, clearcoatRoughness:.09,
    side:T.DoubleSide, transparent:true, opacity:.29, depthWrite:false
  }));
  return mats.get(k);
}
export function textureSign(w,h,paint,light=.48) {
  const [c,ctx]=canvas(w,h);
  paint(ctx,w,h);
  const map=texture(c);
  return new T.MeshStandardMaterial({
    map, emissive:'white', emissiveMap:map, emissiveIntensity:light, roughness:.53, metalness:.03,
    polygonOffset:true,polygonOffsetFactor:-.5,polygonOffsetUnits:-1
  });
}
