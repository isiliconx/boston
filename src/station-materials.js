import {photoLayer} from './materials.js';
import {applyPlatformResponse} from './station-surface-response.js';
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
  const laid=name==='kendallTile'||name==='harvardTile'||name==='broadwayPaver'||name==='aquariumPaver';
  const n=laid||name==='tactile'||name==='graniteEdge'||name==='terrazzo'||name==='enamelSheet'?512:1024, [c,ctx]=canvas(n,n), [b,bctx]=canvas(n,n);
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
  const chromatic=laid||['brick','glaze','terrazzo','graniteEdge','smalltile','tactile','deckcast'].includes(name);
  const tile = name==='glaze' ? [8,4] : name==='brick' ? [8,13] : name==='paver' ? [5,5] : name==='smalltile' ? [12,12] : null;
  for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
    const j=(y*n+x)*4, r=rng(), coarse=sample(x,y,4), grain=sample(x,y,16);
    let d=203+(coarse-.5)*47+(grain-.5)*20+(r-.5)*22;
    let v=128+(grain-.5)*40+(r-.5)*28,nu=0;
    if(name==='terrazzo'){
      // Flat ground stone mix with dark basalt and pale marble chips;
      // color variation lives at aggregate scale, not in metre-wide blobs.
      const chip=sample(x,y,13),stone=r>.90?29+rng()*41:r<.115?-42-rng()*69:0;
      d=201+stone+(r-.5)*27+(grain-.5)*14+(coarse-.5)*8+2.4*Math.sin(x*.31+y*.12);
      v=131+(r-.5)*11+(chip-.5)*4+stone*.055;
      nu=(chip-.5)*5+stone*.04;
    }else if(name==='enamelSheet'){
      // Gloss fired over steel retains shallow mill waviness and fine
      // wipe marks. The print isn't a photograph or a baked reflection.
      const ripple=Math.sin(y*.086+x*.028+coarse*4.5)*Math.sin(x*.031-y*.026+grain*1.69);
      const wipe=Math.sin(x*.98+y*.50+8*coarse)**22 * Math.max(0,grain-.438);
      const pin=r>.9993?14:0;
      d=248+8*(coarse-.5)+4.36*ripple+(r-.5)*4.48-6.1*wipe-pin;
      v=128+16.3*ripple+6.2*(grain-.5)+(r-.5)*5.80-18.5*wipe-pin;
    }else if(name==='graniteEdge'){
      const chipA=Math.sin(x*2.11+y*1.63+2.7*Math.sin(y*1.73));
      const chipB=Math.sin(y*1.37-x*.942+2*grain);
      const veins=(sample(x,y,8)-.5)*47;
      const mica=r>.957?37*rng():0,dark=r<.045?53*rng():0;
      d=184+veins+(.5*chipA+.5*chipB)*24+(r-.5)*39+mica-dark;
      v=131+(grain-.5)*35+chipA*6+chipB*7+dark*.12;
      nu=(grain-.5)*16+.43*mica;
    }else if(name==='deckcast'){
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
    }else if(name==='aquariumPaver'){
      // Glazed clay rectangles in the station extension. Narrow staggered
      // joints and individual kiln tones survive at pedestrian distance.
      const yy=y/n*9,row=Math.floor(yy),xx=x/n*6+(row&1)*.5,col=Math.floor(xx);
      const fx=xx-col,fy=yy-row,edge=Math.min(Math.min(fx,1-fx)*n/6,Math.min(fy,1-fy)*n/9);
      const kiln=Math.sin(row*23.737+col*63.31), vein=sample(x,y,16), cloudy=sample(x,y,8);
      const shortPit=r<.031?22+30*rng():0;
      const chipped=Math.max(0,.94*kiln+coarse-.98)*7.2*Math.sin(2.7*fx)**8;
      const grout=1-T.MathUtils.smoothstep(edge,1.09+chipped,2.29+chipped);
      d=206+13*kiln+29*(cloudy-.5)+20*(vein-.5)+(r-.5)*16-shortPit-73*grout;
      v=148+21*(vein-.5)+(r-.5)*9-shortPit*.28-51*grout;
      nu=7.8*kiln+(cloudy-.5)*9.2;
    }else if(laid){
      const kendall=name==='kendallTile',nx=7,ny=kendall?7:13;
      const yy=y/n*ny,rw=Math.floor(yy),xx=x/n*nx+(kendall?0:(rw&1)*.5),cw=Math.floor(xx);
      const fx=xx-cw,fy=yy-rw, t=Math.min(Math.min(fx,1-fx)*n/nx,Math.min(fy,1-fy)*n/ny);
      const mineral=(r-.5)*(kendall?20:29)+(grain-.5)*13+(coarse-.5)*(kendall?11:18);
      const corners=Math.sin(rw*44.931+cw*31.293), nick=Math.max(0,corners-.76)*4.9*Math.sin(fx*3.141)**4;
      const patch=Math.sin(rw*78.249+cw*88.17)*(kendall?8.3:16)+Math.sin(rw*11.73-cw*71.34)*3.3;
      const clay=kendall?181:184, seam=kendall?.79:1.02;
      const edge=1-T.MathUtils.smoothstep(t,seam+nick,seam+nick+(kendall?.97:1.49));
      const glaze=2.7*Math.sin(1.22*x+.76*y)*Math.sin(.53*y-.16*x);
      const scuff=Math.max(0,sample(x+4+(cw&1)*13,y,16)-.633)*(kendall?56:49);
      d=clay+mineral+patch+glaze-edge*(kendall?52:61)-(r>.985?20:0)-scuff;
      v=146+(r-.5)*10+(grain-.5)*26-edge*31;
      nu=corners*(kendall?4:3.2)+(coarse-.5)*(kendall?15:6);
    }else if(tunnel){
      const u=x/n,vv=y/n, board=name==='tunnelboard',stone=name==='tunnelblock';
      const bay=stone?11:board?5:7,courses=stone?12:board?16:5;
      const row=vv*courses+(stone?.027*Math.sin(u*29+vv*41)+.017*Math.sin(u*61):0), cy=Math.floor(row);
      const jitter=stone&&cy%2?.488:0;
      const col=u*bay+jitter+(stone?.027*Math.sin(vv*74+u*8)+.031*Math.sin(vv*37):0),cx=Math.floor(col);
      const xEdge=Math.min(col-cx,1-col+cx)*n/bay;
      const yEdge=Math.min(row-cy,1-row+cy)*n/courses;
      const joint=(stone?Math.min(xEdge,yEdge):Math.min(xEdge*1.87,yEdge))< (stone?3.1:board?1.3:1.68);
      const faceOffset=Math.sin(cx*15.7+cy*87.02)*(stone?12.5:10.5);
      const vertical=sample(x,n*.13,16);
      const wash=Math.pow(Math.max(0,sample(x,n*.17,4)*.61+vertical*.39),2.15);
      const stain=(sample(x,y,4)*.59+sample(x,y,8)*.41-.5)*99;
      const dryEdge=T.MathUtils.smoothstep(sample(x+4,n*.25,16),.55,.84);
      const streak=wash*(47+62*Math.sin(vv*5+x*.015)**2)+dryEdge*
        (16+23*Math.sin(u*19+vv*.97)**2)*(stone?.59:.97);
      const mineral=Math.max(0,vertical-.79)*244*(.39+.61*Math.sin(y*.051+u*8)**2);
      const crack=Math.abs(Math.sin((x+3.4*Math.sin(y*.023))*.107+Math.sin(y*.011)))*11.0;
      const chips=crack<.61?T.MathUtils.smoothstep(coarse,.47,.70)*(stone?17:33):0;
      const grit=(r-.5)*25-((r<.014)?38:0);
      d=205+stain+faceOffset+grit-streak+(grain-.5)*15+mineral-chips;
      v=136+(grain-.5)*21+grit*.62-.48*chips;
      if(joint){d-=stone?24:20;v-=stone?26:15}
      if(!stone&&yEdge<3.0&&!joint){d+=9;v+=11}
      if(board){
        const lathe=1.91*sample(x,y,4)+.82*sample(x,y,8);
        const imprint=Math.sin(y*.94+lathe)*3.4+Math.sin(y*1.48+x*.024+lathe)*2.4;
        d+=imprint;v+=imprint*.67;
        const xPlug=(u*13+.5)%1-.5,yPlug=(vv*6.0+.5)%1-.5;
        const p=Math.hypot(xPlug,yPlug*1.7);
        if(p<.032){d-=49;v-=38}
        if(p>.034&&p<.048)d+=15;;
      }
    }else if(name==='platformTimber'){
      const grainWave=(sample(x,y,4)-.51)*37;
      const tight=Math.sin(.43*y+.027*x+grainWave*.21)*.67+Math.sin(y*1.89+x*.009)*.33;
      const flame=Math.max(0,tight)*Math.cos(y*.025+.81*Math.sin(x*.04))**9;
      const pores=Math.max(0,r-.981)*530;
      d=188+28*tight+25*flame+(coarse-.5)*36-pores;
      v=129+18*tight+5*(grain-.5)-pores*.45;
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
      // 9 domes per .49 m panel repeat ≈54.4 mm center to center.
      // Close to a 31 mm footprint and an 18 mm flattened crown.
      const u=x/n*9+.5,z=y/n*9+.5,dx=u%1-.5,dy=z%1-.5,dist=Math.hypot(dx,dy);
      const wear=Math.max(0,.38*Math.sin(Math.floor(u)*45.7+Math.floor(z)*19.4)+(grain-.49));
      const dome=1-T.MathUtils.smoothstep(dist,.162-wear*.023,.286+wear*.013);
      const collar=(1-T.MathUtils.smoothstep(Math.abs(dist-.311),.019,.045))*(1-dome);
      const scratch=Math.pow(Math.max(0,Math.sin(1.37*x+.295*y+3.18*coarse)),12.0)*wear;
      const grit=(r-.5)*16-(r<.026?38*rng():0);
      v=101+91*dome*(1-.082*wear)+(r-.5)*9-18*collar;
      d=214+12*dome-37*collar+(coarse-.5)*21+(grain-.5)*23+grit-71*scratch-26*wear;
      nu=(grain-.48)*7;
    } else if(tile) {
      const brick=name==='brick', shiny=name==='glaze'||name==='smalltile';
      const u=y/n*tile[1],t=x/n*tile[0]+(brick&&Math.floor(u)%2?.5:0);
      const px=Math.min(t%1,1-t%1)*n/tile[0],py=Math.min(u%1,1-u%1)*n/tile[1];
      const nX=Math.floor(t%tile[0]),nY=Math.floor(u);
      const tileOffset=.5*Math.sin(nX*12.787+nY*78.249);
      const tooth=Math.max(0,Math.sin(nX*43.43+nY*71.84)-.85);
      const nick=tooth*20.2*Math.max(0,1-py/16.3)*Math.max(0,1-px/18.7);
      const edge=Math.min(px,py), mortar=(brick?3.5:shiny?1.87:3.0)+nick;
      const grime=Math.max(0,Math.sin(nX*67.2+nY*18.83)*.38+coarse-.61);
      const water=Math.max(0,sample(x,n*.32,16)-.59)*Math.max(0,.72*Math.sin(y*.064+x*.0067)+.29);
      if(edge<mortar){
        d=(shiny?154:117)+(coarse-.5)*24+(r-.5)*19-grime*26-water*22;
        v=85+(r-.5)*19;
      }else if(edge<mortar+2.10){
        const bevel=T.MathUtils.smoothstep(edge,mortar,mortar+2.1);
        d=174+bevel*38+(r-.5)*14-water*15;
        v=92+bevel*61;
      }else{
        const fleck=r<.018?(shiny?12:23)*rng():0;
        d=(shiny?224:205)+tileOffset*(shiny?17:37)+(coarse-.5)*(shiny?14:34)+(grain-.5)*17+(r-.5)*(shiny?9:25)-fleck-water*23;
        v=152+(grain-.5)*(shiny?9:23)+(r-.5)*(shiny?3:27)-fleck*.28;
      }
      nu=(brick?8:5)*tileOffset+(grain-.5)*(shiny?6:13)-water*5;
    }
    diffuse.data[j]=d+(chromatic?.64*nu:0);diffuse.data[j+1]=d;
    diffuse.data[j+2]=d-(chromatic?1.2*nu:0);diffuse.data[j+3]=255;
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
    steel:[.62,.32,.0037], tactile:[.024,.57,.0057], iron:[.47,.69,.008],
    timber:[.018,.92,.012], platformTimber:[.024,.63,.0068], perforated:[.55,.42,.004], plain:[.035,.67,0],
    enamelSheet:[.09,.293,.0014], aquariumPaver:[.019,.582,.0062], kendallTile:[.017,.55,.0044], harvardTile:[.016,.67,.0068], broadwayPaver:[.021,.80,.0084],
    terrazzo:[.038,.35,.0033], deckcast:[.016,.91,.012], graniteEdge:[.032,.63,.0048], tunnelboard:[.02,.88,.026], tunnelblock:[.026,.85,.037], tunnelcast:[.021,.79,.030]
  })[name];
  const tex=name==='plain'?{}:makeSurface(name);
  const {patina,...extra}=opts;
  const physical=!!opts.clearcoat||name==='terrazzo'||name==='glaze'||name==='steel'||name==='smalltile'||name==='perforated';
  const M=physical?T.MeshPhysicalMaterial:T.MeshStandardMaterial;
  const m=new M({
    color, ...tex, bumpScale:depth, roughness:rough, metalness:metal,
    ...(physical?{clearcoat:name==='steel'?.34:.53,clearcoatRoughness:name==='steel'?.19:.28}:{}),
    emissive:color, emissiveMap:tex.map??null, emissiveIntensity:light,
    vertexColors:opts.vertexColors??false, side:opts.side??T.FrontSide, ...extra
  });
  applyPlatformResponse(m,name,m.vertexColors,patina);
  mats.set(key,m); return m;
}
// Common brushed frames, polished edges and weathered base trim. Give the
// lift, the stair casework and the column sleeves the same steel stock so
// their repeated details can be drawn in a single instanced batch.
export const frameSteel=()=>surface('steel',0xadb1ad,.164);
export const polishedSteel=()=>surface('steel',0xd4d4c6,.21);
export const wornSteel=()=>surface('steel',0x868c88,.15);
export const smokedSteel=()=>surface('steel','#535954',.14,{roughness:.53,metalness:.6});
export function glow(color,intensity=1.4) {
  const k=`glow|${color}|${intensity}`;
  if(!mats.has(k)) mats.set(k,new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(intensity),userData:{fixture:true}}));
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
