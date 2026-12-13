import {photoLayer} from './materials.js';
import * as T from 'three';

const ctex = new Map(), mats = new Map(), scanMaps=new Map();
export function stationScan(role){
  if(scanMaps.has(role))return scanMaps.get(role);
  const asset=photoLayer('station_'+role);
  if(!asset)return null;
  const map=asset.clone();map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true;
  const packed=photoLayer('station_'+role+'_arm');
  const normalMap=photoLayer('station_'+role+'_n');
  const out={map,...(normalMap?{normalMap,normalScale:new T.Vector2(.69,.69)}:{}),
    ...(packed?{roughnessMap:packed,aoMap:packed,aoMapIntensity:.46}:{})};
  scanMaps.set(role,out);return out;
}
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
  const pbr=stationScan(({paver:'floor',smalltile:'wall',timber:'timber',iron:'iron'})[name]);
  if(pbr)return pbr;
  const photographed=photoLayer(name==='tar'?'asphalt':name);
  if(photographed&&name==='concrete'){
    const color=photographed.clone();color.colorSpace=T.SRGBColorSpace;color.needsUpdate=true;
    return {map:color,bumpMap:photographed};
  }
  if(photographed)return {map:photographed,bumpMap:photographed};
  const laid=name==='kendallTile'||name==='harvardTile'||name==='broadwayPaver';
  const n=laid?512:1024, [c,ctx]=canvas(n,n), [b,bctx]=canvas(n,n);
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
  const tunnel=name.startsWith('tunnel');
  const tile = name==='glaze' ? [8,4] : name==='brick' ? [8,13] : name==='paver' ? [5,5] : name==='smalltile' ? [12,12] : null;
  for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
    const j=(y*n+x)*4, r=rng(), coarse=sample(x,y,4), grain=sample(x,y,16);
    let d=203+(coarse-.5)*47+(grain-.5)*20+(r-.5)*22;
    let v=128+(grain-.5)*40+(r-.5)*28;
    if(name==='deckcast'){
      const chalk=sample(x,y,4)*.59+sample(x,y,8)*.41;
      const cluster=sample(x,y,16);
      const pit=r<.027?18+34*rng():0;
      const flow=Math.sin((x*.31+y)*1.18+coarse*6)*1.55;
      const grit=(r-.5)*22;
      // Ground mineral grains embedded in broomed Portland cement / terrazzo.
      // A broad cloudy variation remains visible beyond individual pixels.
      d=220+(chalk-.5)*62+(cluster-.5)*27+grit+flow-pit+(r>.985?16:0);
      v=135+(cluster-.5)*24+(r-.5)*27-pit*.73+flow*1.9;
    }else if(name==='broadwayPaver'){
      // True alternating perpendicular courses, at 45° to the deck.
      // Eight courses repeat in both image axes without a join.
      const u=(x+y)/n*8,vv=(y-x)/n*8,i=Math.floor(u),j=Math.floor(vv);
      const pos=(z,m)=>((z%m)+m)%m;
      const arm=pos(i-j,8),horizontal=arm<4;
      const short=horizontal?vv-j:u-i,along=horizontal?arm+u-i:pos(j-i-1,8)+vv-j;
      const edge=Math.min(short,1-short,along,4-along),mortar=1-T.MathUtils.smoothstep(edge,.025,.045);
      const seamID=horizontal?i-arm:i+pos(j-i-1,8);
      const tone=Math.sin(seamID*11.6+(horizontal?j:i)*6.91)*(horizontal?8.7:11.9);
      d=205+tone+(coarse-.5)*34+(grain-.5)*12+(r-.5)*24-mortar*73;
      v=143+(r-.5)*16+(grain-.5)*17-mortar*45;
    }else if(laid){
      const kendall=name==='kendallTile',nx=7,ny=kendall?7:13;
      const yy=y/n*ny,rw=Math.floor(yy),xx=x/n*nx+(kendall?0:(rw&1)*.5),cw=Math.floor(xx);
      const fx=xx-cw,fy=yy-rw, t=Math.min(Math.min(fx,1-fx)*n/nx,Math.min(fy,1-fy)*n/ny);
      const mineral=(r-.5)*(kendall?20:29)+(grain-.5)*13+(coarse-.5)*18;
      const patch=Math.sin(rw*78.249+cw*88.17)*13+Math.sin(rw*11.73-cw*71.34)*4;
      const clay=kendall?213:188, seam=kendall?1.15:1.02;
      const edge=1-T.MathUtils.smoothstep(t,seam,seam+1.54);
      const glaze=2.8*Math.sin(1.42*x+.76*y)*Math.sin(.53*y-.16*x);
      const scuff=kendall?Math.max(0,sample(x+4,y,16)-.68)*52:0;
      d=clay+mineral+patch+glaze-edge*(kendall?84:66)-(r>.991?30:0)-scuff;
      v=147+(r-.5)*12+(grain-.5)*22-edge*24;
    }else if(tunnel){
      const u=x/n,vv=y/n, board=name==='tunnelboard',stone=name==='tunnelblock';
      const bay=stone?11:board?5:7,courses=stone?12:board?9:5;
      const row=vv*courses+(stone?.027*Math.sin(u*29+vv*41)+.017*Math.sin(u*61):0), cy=Math.floor(row);
      const jitter=stone&&cy%2?.488:0;
      const col=u*bay+jitter+(stone?.027*Math.sin(vv*74+u*8)+.031*Math.sin(vv*37):0),cx=Math.floor(col);
      const xEdge=Math.min(col-cx,1-col+cx)*n/bay;
      const yEdge=Math.min(row-cy,1-row+cy)*n/courses;
      const joint=(stone?Math.min(xEdge,yEdge):Math.min(xEdge*1.87,yEdge))< (stone?3.1:board?1.3:1.68);
      const faceOffset=Math.sin(cx*15.7+cy*87.02)*(stone?12.5:10.5);
      const vertical=sample(x,n*.13,16);
      const wash=Math.pow(Math.max(0,sample(x,n*.17,4)*.61+vertical*.39),2.15);
      const stain=(sample(x,y,4)*.59+sample(x,y,8)*.41-.5)*93;
      const streak=wash*(53+46*Math.sin(vv*5+x*.015)**2);
      const mineral=Math.max(0,vertical-.82)*187*(.41+.59*Math.sin(y*.051+u*8)**2);
      const grit=(r-.5)*25-((r<.014)?38:0);
      d=206+stain+faceOffset+grit-streak+(grain-.5)*15+mineral;
      v=136+(grain-.5)*21+grit*.62;
      if(joint){d-=stone?24:20;v-=stone?26:15}
      if(!stone&&yEdge<3.0&&!joint){d+=9;v+=11}
      if(board){
        const imprint=Math.sin(y*.94+sample(x,y,4)*1.85)*3.9;
        d+=imprint;v+=imprint*.65;
        const xPlug=(u*16+.5)%1-.5,yPlug=(vv*8+.5)%1-.5;
        const p=Math.hypot(xPlug,yPlug*1.7);
        if(p<.024){d-=47;v-=33}
        if(p>.030&&p<.041)d+=14;
      }
    }else if(name==='steel'){
      const wiped=Math.sin(.45*y+coarse*.64)*2.7+Math.sin(y*2.83)*(1.3+(grain-.5)*1.8);
      d=212+(grain-.5)*25+(rng()-.5)*11+wiped-(r>.994?24:0);
      v=140+(r-.5)*11+Math.sin(y*.71)*3;
    } else if(name==='tar'){
      d=133+(grain-.5)*47+(r-.5)*57;
      v=130+(grain-.5)*38+(r-.5)*50;
    } else if(name==='concrete'){
      if(r<.012){d-=55; v-=35}
      if(r>.994){d+=32; v+=19}
    }else if(name==='perforated'){
      const dx=(x/n*44+.5*(Math.floor(y/n*44)&1)+.5)%1-.5,dy=(y/n*44+.5)%1-.5;
      const dist=Math.hypot(dx,dy),dark=1-T.MathUtils.smoothstep(dist,.128,.205);
      d=226-138*dark+(coarse-.5)*10+(r-.5)*6;v=150-67*dark;
    } else if(name==='tactile'){
      const dx=(x/n*7+.5)%1-.5,dy=(y/n*7+.5)%1-.5,dist=Math.hypot(dx,dy);
      const dome=T.MathUtils.clamp((.27-dist)/.09,0,1);
      v=90+dome*106+(r-.5)*10;
      d=204+dome*22+18*T.MathUtils.clamp(dx*10,0,1)*dome+(r-.5)*15-(dist<.31&&dist>.25?25:0);
    } else if(tile) {
      const brick=name==='brick', shiny=name==='glaze'||name==='smalltile';
      const u=y/n*tile[1],t=x/n*tile[0]+(brick&&Math.floor(u)%2?.5:0);
      const px=Math.min(t%1,1-t%1)*n/tile[0],py=Math.min(u%1,1-u%1)*n/tile[1];
      const edge=Math.min(px,py), mortar=brick?4.1:shiny?2.3:3.7;
      const tileOffset=(Math.sin(Math.floor(t%tile[0])*12.787+Math.floor(u)*78.249)*.5+.5)-.5;
      if(edge<mortar){
        d=(shiny?145:113)+(coarse-.5)*25+(r-.5)*16; v=75+(r-.5)*18;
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
  if(name==='deckcast'){
    // Faint pressure-wash swirls, small ghosted marks, and pigment islands.
    for(let i=0;i<79;i++){
      const x=rng()*n,y=rng()*n,r=8+rng()*95;
      const g=ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,i%3===0?'rgba(68,58,48,.11)':'rgba(97,86,68,.047)');
      g.addColorStop(1,'rgba(89,80,62,0)');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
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
    glaze:[.055,.295,.0055], smalltile:[.036,.39,.0055], brick:[.012,.88,.014],
    paver:[.018,.74,.010], concrete:[.018,.86,.015], tar:[.018,.91,.013],
    steel:[.62,.32,.0037], tactile:[.025,.63,.008], iron:[.47,.69,.008],
    timber:[.018,.92,.012], perforated:[.55,.42,.004], plain:[.035,.67,0],
    kendallTile:[.017,.55,.0044], harvardTile:[.016,.67,.0068], broadwayPaver:[.021,.80,.0084],
    deckcast:[.016,.91,.012], tunnelboard:[.02,.88,.026], tunnelblock:[.026,.85,.037], tunnelcast:[.021,.79,.030]
  })[name];
  const tex=name==='plain'?{}:makeSurface(name);
  const physical=!!opts.clearcoat||name==='glaze'||name==='steel'||name==='smalltile'||name==='perforated';
  const M=physical?T.MeshPhysicalMaterial:T.MeshStandardMaterial;
  const m=new M({
    color, ...tex, bumpScale:depth, roughness:rough, metalness:metal,
    ...(physical?{clearcoat:name==='steel'?.34:.53,clearcoatRoughness:name==='steel'?.19:.28}:{}),
    emissive:color, emissiveMap:tex.map??null, emissiveIntensity:light,
    vertexColors:opts.vertexColors??false, side:opts.side??T.FrontSide, ...opts
  });
  if(m.vertexColors&&light>0){
    m.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )\n totalEmissiveRadiance *= vColor.rgb;\n#endif');
    };
    m.customProgramCacheKey=()=> 'station-vertex-irradiance-v1';
  }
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
export function textureSign(w,h,paint,light=.48,opts={}) {
  const [c,ctx]=canvas(w,h);
  paint(ctx,w,h);
  const map=texture(c);
  const M=opts.clearcoat?T.MeshPhysicalMaterial:T.MeshStandardMaterial;
  return new M({
    map, emissive:'white', emissiveMap:map, emissiveIntensity:light, roughness:.53, metalness:.03,
    polygonOffset:true,polygonOffsetFactor:-.5,polygonOffsetUnits:-1,...opts
  });
}
