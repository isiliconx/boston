import {fitsLandingFurniture} from './station-voids.js';
import * as T from 'three';
import {surface,glow,textureSign} from './station-materials.js';
import {photoLayer} from './materials.js';
import {bowdoinEdge} from './station-bowdoin.js';
import {harvardStation} from './station-harvard.js';
import {porterStation} from './station-porter.js';
import {lamp} from './station-details.js';
import {platformDrainage,kendallOverhead,aquariumWayfinding,kendallTube,kendallFareBand,kendallBays,kendallVault,kendallPiers,kendallFinishes} from './station-platform-finish.js';
const ds={side:T.DoubleSide}, lerp=T.MathUtils.lerp;
const axisX=new T.Quaternion().setFromEuler(new T.Euler(0,0,Math.PI*.5));
const axisZ=new T.Quaternion().setFromEuler(new T.Euler(Math.PI*.5,0,0));

function pipeRun(b,begin,end,[x,h,w],mat,support) {
  b.strip(begin,end,Array.from({length:9},(_,i)=>[x+Math.cos(i*Math.PI/4)*w*.5,h+Math.sin(i*Math.PI/4)*w*.5]),mat,{tileU:.37,tileD:3.8});
  for(let d=begin+.6;d<end;d+=19.3) {
    b.cyl(support,x,h,d,w+.044,.071,w+.044,axisZ);
    b.rod(support,[x,h+.07,d],[x,h+.31,d],.064);
  }
}
function floorInlay(b,begin,end,decks,y,p) {
  const stone=surface('paver','#c0b6a0',.19,ds);
  for(const deck of decks) {
    const a=(d,s)=>deck.edge(d,s),w=(d,s)=>Math.abs(deck.back(d,s)-a(d,s));
    const lateral=(d,s)=>a(d,s)+deck.side*Math.min(w(d,s)*.68,w(d,s)-.22);
    b.strip(begin,end,[(d,s)=>[lateral(d,s),y+.013],(d,s)=>[lateral(d,s)-deck.side*.14,y+.013]],stone,{tileU:1.32,tileD:1.65});
    if(p.kind==='atrium') {
      for(const along of [begin+3,begin+(end-begin)*.52,end-4.2])
        b.strip(along,along+.162,[(d,s)=>[a(d,s)+deck.side*.51,y+.013],(d,s)=>[lateral(d,s),y+.013]],stone);
    }
  }
}
function aquarium(b,begin,end,lo,hi,roof,sideWalls,y,decks,quality){
  const outer=surface('smalltile','#30495a',.23,{...ds,patina:'enamel'});
  const ribs=surface('steel','#777f79',.21,{...ds,metalness:.67,patina:'iron'});
  const braces=surface('steel','#9aa49c',.37,{roughness:.54,patina:'iron'});
  const h0=roof-2.17;
  const across=(d,s,k)=>{const [l,r]=sideWalls(d,s);return T.MathUtils.lerp(l,r,k);};
  const archPts=Array.from({length:17},(_,i)=>i/16);
  const archY=k=>h0+2.17*Math.sqrt(Math.max(0,1-(2*k-1)**2));
  for(let d=begin-1.6;d<end+.29;d+=2.54){
    const s=b.frameAt(d).spacing??4.35;
    for(let i=0;i<archPts.length-1;i++){
      const k=archPts[i],j=archPts[i+1], z=across(d,s,k),x=across(d,s,j);
      b.rod(ribs,[z,archY(k)-.055,d],[x,archY(j)-.055,d],.032);
    }
  }
  for(const k of [.023,.055,.146,.227,.5,.773,.854,.945,.977]){
    const h=archY(k)-.074;
    b.strip(lo,hi,[(d,s)=>[across(d,s,k)-.024,h],(d,s)=>[across(d,s,k)+.024,h]],ribs,{tileU:.21,tileD:2.45});
  }
  const liner=surface('perforated','#b3b3a7',.34,{...ds,vertexColors:true,patina:'iron',roughness:.48});
  const trim=surface('steel','#8f9890',.21,{...ds,patina:'iron',roughness:.46});
  for(const deck of decks){
    const position=(d,s,k)=>{
      const a=deck.edge(d,s),z=deck.back(d,s);
      return [T.MathUtils.lerp(a+deck.side*.13,z-deck.side*.059,k),h0-.58+1.03*Math.sin(Math.PI*k)**.6];
    };
    const scan=Array.from({length:12},(_,i)=>(d,s)=>position(d,s,i/11));
    b.strip(begin+5.95,end-5.95,scan,liner,{tileU:2.0,tileD:2.32,step:.79,
      shade:(x,h,z)=>{
        const sp=b.frameAt(z).spacing??4.35;
        const distance=Math.abs(x-deck.edge(z,sp)), coord=z-begin-6.13;
        const joint=Math.abs(coord-Math.round(coord/2.49)*2.49);
        const shade=(.59+.198*Math.exp(-joint*joint*2.9))*(.89+.22*Math.sin(distance*.77));
        return [shade*1.046,shade,shade*.925];
      }});
    for(const h of [0,.16,.50,.83,1.0]){
      b.strip(begin+5.95,end-5.95,[(d,s)=>position(d,s,h), (d,s)=>{
        const [x,y]=position(d,s,h);return [x+deck.side*.033,y-.023];
      }],trim,{tileU:.13,tileD:2.42});
    }
    for(let d=begin+6.13;d<end-6.05;d+=2.49){
      const sp=b.frameAt(d).spacing??4.35;
      for(let k=0;k<scan.length-1;k++){
        const a=scan[k](d,sp),z=scan[k+1](d,sp);
        b.rod(trim,[a[0],a[1]-.01,d],[z[0],z[1]-.01,d],.019);
      }
      for(const k of [.19,.79]){
        const a=position(d,sp,k);
        lamp(b,a[0],a[1]-.062,d,.077,2.40,{bright:true});
      }
    }
    for(const d of [begin+5.95,end-5.95]){
      const s=b.frameAt(d).spacing??4.35;
      for(let k=0;k<scan.length-1;k++){
        const a=scan[k](d,s),z=scan[k+1](d,s);
        b.rod(trim,[a[0],a[1]-.029,d],[z[0],z[1]-.029,d],.073);
      }
    }
  }
  // The 2003 extension is framed by the station's nested silver collar:
  // broad, over the twin tracks, with two lower lobes over the platforms.
  // Layer offsets are shallow and lie outside of the route's train envelope.
  const canopy=surface('steel','#969c96',.196,{...ds,roughness:.395,metalness:.59,patina:'iron'});
  const lineMetal=surface('iron','#39484a',.072,{roughness:.59,metalness:.49,patina:'iron'});
  const gasket=surface('plain','#3d4c4f',.17,ds), seam=surface('steel','#7d898a',.21,ds);
  const grille=surface('perforated','#b8b6ac',.34,ds), mullion=surface('steel','#c0c5b9',.32,ds);
  const screenSteps=Array.from({length:27},(_,i)=>i/26);
  for(const [i,d] of [begin+7.75,end-7.40].entries()){
    const s=b.frameAt(d).spacing??4.35;
    const [l,r]=sideWalls(d,s), span=r-l, center=(l+r)*.5;
    const archOpen=k=>{
      const profile=Math.sqrt(Math.max(0,1-(2*k-1)**2));
      const rolling=Math.pow(Math.sin(k*Math.PI*3),2)*.37;
      const x=lerp(l,r,k),distance=Math.min(Math.abs(x),Math.abs(x+s));
      const required=4.56+.77*(1-T.MathUtils.smoothstep(distance,1.78,2.72));
      return Math.max(required,Math.min(archY(k)-.25,h0-1.05+2.02*profile+rolling));
    };
    for(const f of [-1,1]){
      const x=f===1?r-.123:l+.123;
      b.box(outer,x,(y+h0)*.5,d,.29,h0-y,2.72);
      b.box(canopy,x-f*.24,h0-.37,d,.195,.69,2.54);
      b.box(gasket,x-f*.360,h0-.745,d,.063,.185,2.5);
    }
    const front=(i===0?-1:1),tf=d+front*.92,back=d-front*.92;
    for(let j=0;j<screenSteps.length-1;j++){
      const k=screenSteps[j],n=screenSteps[j+1],xa=lerp(l,r,k),xb=lerp(l,r,n);
      const ya=archOpen(k),yb=archOpen(n);
      const mastA=archY(k)-.019,mastB=archY(n)-.019;
      if(mastA-ya<.025&&mastB-yb<.025)continue;
      for(const face of [tf,back])b.plate(face,[[xa,ya],[xb,yb],[xb,mastB],[xa,mastA]],null,canopy);
      b.strip(Math.min(tf,back),Math.max(tf,back),[(dd,sp)=>[across(dd,sp,k),ya],(dd,sp)=>[across(dd,sp,n),yb]],canopy,
        {tileU:1.17,tileD:1.24,step:.8});
      b.rod(gasket,[xa,ya+.035,tf-front*.029],[xb,yb+.035,tf-front*.029],.10);
      b.rod(seam,[xa,ya+.09,back+front*.018],[xb,yb+.09,back+front*.018],.054);
      if(quality!=='low'){
        b.rod(braces,[xa,ya+.12,tf],[xb,yb+.12,tf],.040);
        const uTf=tf+front*.0045;
        b.rod(lineMetal,[xa,ya+.218,uTf],[xb,yb+.218,uTf],.012);
      }
    }
    const bottom=roof-.74,top=roof-.11,w=Math.min(7.49,span*.43),sf=d+front*1.19;
    b.box(grille,center,(top+bottom)*.5,sf,w,top-bottom,.113);
    for(const h of [bottom,bottom+(top-bottom)*.44,top])b.box(mullion,center,h,sf-front*.085,w+.045,.028,.047);
    for(let j=0;j<7;j++)b.box(mullion,center+w*(j/6-.5),(top+bottom)*.5,sf-front*.102,.035,top-bottom,.041);
  }
  // Unpolished seal at the retaining wall is at platform level, behind
  // the walking aisle, not a contrasting stripe across the clay field.
  const seal=surface('graniteEdge','#524e45',.079,ds);
  for(const deck of decks){
    const point=(d,s,off)=>[deck.back(d,s)-deck.side*off,y+.0018];
    b.strip(begin,end,[(d,s)=>point(d,s,.045),(d,s)=>point(d,s,.122)],seal,{tileU:.82,tileD:1.7});
    platformDrainage(b,deck,begin,end,y,'aquarium',quality);
    const dest=b.frameAt.path?.headsign??'WONDERLAND';
    const outbound=/wonderland/i.test(dest);
    aquariumWayfinding(b,deck,begin,end,roof,y,deck.opposite?(outbound?'BOWDOIN':'WONDERLAND'):dest,quality);
  }
}
function kendallArchive(b,deck,begin,end,y,common){
  const side=deck.side;
  const board=(d,s)=>deck.back(d,s)-side*.034;
  const wine=surface('enamelSheet','#96312d',.118,{...ds,roughness:.27,metalness:.12,clearcoat:.63,clearcoatRoughness:.19,patina:'enamel'}),
    enamel=surface('enamelSheet','#d2cbbc',.132,{...ds,roughness:.293,metalness:.08,clearcoat:.63,clearcoatRoughness:.244,patina:'enamel'}),
    black=surface('enamelSheet','#211f1c',.067,{...ds,roughness:.292,metalness:.17,clearcoat:.63,clearcoatRoughness:.24,patina:'enamel'}),
    seam=surface('plain','#352a25',.057,ds);
  function band(from,to,mat,lo=begin,hi=end,step=0){
    if(hi<lo+.044)return;
    const part=(v,d,s)=>[board(d,s)-side*step,y+v];
    b.strip(lo,hi,[(d,s)=>part(from,d,s),(d,s)=>part(to,d,s)],mat,
      {swapUV:true,tileU:3.1,tileD:5.4});
  }
  // Long enamel panels and the burgundy sign band frame occasional
  // groups of archives. A single repeated black strip is not the wall.
  band(.52,.737,wine);band(.737,2.066,enamel);band(2.066,2.236,enamel);band(2.236,2.47,wine);
  const dado=surface('glaze','#b1a092',.105,{...ds,patina:'enamel',roughness:.39});
  b.strip(begin,end,[(d,s)=>[board(d,s)-side*.004,y+.052],(d,s)=>[board(d,s)-side*.004,y+.52]],dado,
    {swapUV:true,tileU:.78,tileD:1.74});
  const buildPanels=()=>{
    const lettering=(bottom)=>textureSign(512,bottom?90:168,(ctx,w,h)=>{
      ctx.fillStyle='#dedac8';ctx.font='bold 75px Arial';ctx.textBaseline='middle';
      ctx.fillText('KENDALL',29,bottom?48:53);
      if(!bottom){
        ctx.fillStyle='#262622';ctx.font='bold 48px Arial';ctx.fillText('MIT',138,130);
      }
    },.22,{transparent:true,depthWrite:false,roughness:.4,alphaTest:.032});
    const topSign=lettering(false),footSign=lettering(true);
    const scenes=[
      ['loop','Kendall Square, 1912','Streetcars circled the former headhouse.'],
      ['portal','Under Main Street','One of the original Cambridge subway portals.'],
      ['atlas','Kendall Square, 1903','Bromley Atlas of Cambridge.'],
      ['dome','The new MIT campus','Aerial view across the Charles River.']
    ];
    const information=textureSign(512,714,(c,w,h)=>{
      c.fillStyle='#dbd6c9';c.fillRect(0,0,w,h);
      c.fillStyle='#8c3830';c.fillRect(0,56,w,66);
      c.fillStyle='#f5e9da';c.font='bold 35px Arial';c.fillText('RED LINE',22,102);
      c.fillStyle='#232522';c.font='bold 21px Arial';c.fillText('KENDALL / MIT',22,169);
      c.fillStyle='#56544d';c.font='20px Arial';c.fillText('To trains and connections',22,204);
      c.strokeStyle='#aa3e35';c.lineWidth=8;
      c.beginPath();c.moveTo(43,259);c.lineTo(43,561);c.stroke();
      for(const [i,stop] of ['Harvard','Central','Kendall / MIT','Charles / MGH','Park Street','South Station'].entries()){
        const yy=259+i*60.4;c.fillStyle='#f6ede1';
        c.beginPath();c.arc(43,yy,6.8,0,Math.PI*2);c.fill();
        c.fillStyle='#444541';c.font='19px Arial';c.fillText(stop,64,yy+6);
      }
    },.19,{roughness:.45,clearcoat:.35,clearcoatRoughness:.295});
    const imageCards=scenes.map(([key,title,desc])=>{
      const im=photoLayer('station_archive_'+key)?.image;
      return textureSign(850,560,(c,w,h)=>{
        c.fillStyle='#181a18';c.fillRect(0,0,w,h);
        if(im) {
          const fit=Math.max((w-5)/im.width,(h-87)/im.height);
          const ww=(w-5)/fit,hh=(h-87)/fit;
          c.drawImage(im,(im.width-ww)*.5,(im.height-hh)*.43,ww,hh,2,3,w-5,h-87);
        } else {
          c.strokeStyle='#68665c';c.lineWidth=3;
          for(let i=0;i<25;i++)c.strokeRect(24+i*28,55+(i%6)*27,20,135-i%7*13);
        }
        c.fillStyle='#c3bdb0';c.font='bold 19px Arial';c.fillText(title.toUpperCase(),19,h-53);
        c.fillStyle='#b2ab9c';c.font='16px Arial';c.fillText(desc,19,h-29);
      },.18,{roughness:.28,clearcoat:.62,clearcoatRoughness:.21});
    });
    const history=[
      ['Cambridge','1912','When the subway opened, streetcars','looped around the Kendall headhouse.','Below ground, trains linked Harvard','Square with downtown Boston.'],
      ['Kendall Square','1903','The Bromley atlas records the blocks','and buildings of Kendall Square nine','years before the first subway trains','ran beneath Main Street.'],
      ['The crossing','1907','From the portal at Main Street, trains','cross the Charles on a steel and granite','bridge. In 1927 it took the name of','poet Henry Wadsworth Longfellow.'],
      ['The Institute','1916','MIT moved from Boston to Cambridge','in 1916. Nine years later, this aerial','photograph captured the Institute','beside the Charles River.']
    ].map(([title,date,...lines])=>textureSign(480,480,(c,w,h)=>{
      c.fillStyle='#181a18';c.fillRect(0,0,w,h);
      c.fillStyle='#e4ded1';c.font='bold 40px Arial';c.fillText(title,30,75);
      c.fillStyle='#b5b4a8';c.font='22px Arial';
      lines.forEach((s,j)=>c.fillText(s,30,151+j*34,w-55));
      c.strokeStyle='#6e6b60';c.beginPath();c.moveTo(32,315);c.lineTo(w-32,315);c.stroke();
      c.fillStyle='#ada99f';c.font='19px Arial';c.fillText(date+'    /    CAMBRIDGE, MASSACHUSETTS',31,371);
    },.16,{roughness:.32,clearcoat:.59}));
    const collage=textureSign(762,506,(c,w,h)=>{
      c.fillStyle='#d8d3c7';c.fillRect(0,0,w,h);
      c.fillStyle='#8c3a37';c.fillRect(0,0,w,48);
      c.fillStyle='#f0e6d5';c.font='bold 24px Arial';c.fillText('CAMBRIDGE  ·  THROUGH THE YEARS',24,32);
      for(const [j,[key,title]] of scenes.entries()){
        const a=j%2,b=j<2?0:1,x=29+a*360,y=72+b*202;
        const im=photoLayer('station_archive_'+key)?.image;
        c.fillStyle='#33312f';c.fillRect(x,y,344,165);
        if(im){
          const scale=Math.max(342/im.width,163/im.height);
          const w0=342/scale,h0=163/scale;
          c.drawImage(im,(im.width-w0)*.5,(im.height-h0)*.47,w0,h0,x+1,y+1,342,163);
        }
        c.fillStyle='#493b35';c.font='bold 16px Arial';c.fillText(title,x,y+184,349);
      }
    },.18,{roughness:.43,clearcoat:.37,clearcoatRoughness:.23});
    const lightSpill=textureSign(256,128,(c,w,h)=>{
      for(const [x,rx,ry,a] of [[w*.54,w*.40,h*.37,.27],[w*.53,w*.22,h*.13,.21],[w*.39,w*.12,h*.18,.13]]){
        c.save();c.translate(x,h*.30);c.scale(rx,ry);
        const cl=c.createRadialGradient(0,0,0,0,0,1);
        cl.addColorStop(0,'rgba(230,239,225,'+a+')');cl.addColorStop(.42,'rgba(226,232,208,'+(a*.49)+')');
        cl.addColorStop(1,'rgba(224,231,222,0)');c.fillStyle=cl;c.fillRect(-1,-1,2,2);c.restore();
      }
    },.90,{name:'Kendall fluorescent enamel wash',transparent:true,depthWrite:false,blending:T.AdditiveBlending,alphaTest:.009});
    return {topSign,footSign,history,imageCards,lightSpill,information,collage};
  };
  const {topSign,footSign,history,imageCards,lightSpill,information,collage}=common.panelKit??=buildPanels();
  const yaw=-side*Math.PI/2;
  const put=(m,d,mid,w,h)=>{
    const s=b.frameAt(d).spacing??4.35;b.sign(m,board(d,s)-side*.009,y+mid,d,w,h,yaw);
  };
  let i=0;
  for(let d=begin+3.1;d<end-3.1;d+=7.36,i++){
    put(topSign,d-.52,2.255,1.55,.384);put(footSign,d-.52,.625,1.42,.206);
    const n=i%4,a=[0,2,1,3][n],other=[1,3,0,2][n];
    if((i+(side===1?0:1))%6<3){
      band(.753,2.059,black,Math.max(begin,d-3.42),Math.min(end,d+2.82),.006);
      put(history[n],d-2.66,1.38,.93,.992);
      put(imageCards[a],d-.64,1.402,2.104,1.136);
      put(imageCards[other],d+1.55,1.407,1.957,1.078);
    }else if(i%3===1||i%5===3){
      put(information,d+.43,1.382,.892,1.149);
      if(i%2===1)put(collage,d-2.14,1.399,1.759,1.166);
    }else{
      put(collage,d+.29,1.39,2.183,1.174);
    }
  }
  for(let d=begin+1.3;d<end-.9;d+=4.98){
    const s=b.frameAt(d).spacing??4.35;
    b.sign(lightSpill,board(d,s)-side*.021,y+2.032,d,3.91,.55,yaw);
  }
  for(let d=begin+.42;d<end;d+=1.829){
    const s=b.frameAt(d).spacing??4.35;
    b.box(seam,board(d,s)-side*.004,y+1.493,d,.005,1.966,.0043);
  }
}
function kendall(b,begin,end,roof,y,decks,quality){
  const {unlit:grime,crown:arch,red,cream:paint,steel:silver,iron:lampGear}=kendallFinishes();
  const cap=grime,beamShade=grime,redHanger=red;
  const track=surface('iron','#696157',.059,{...ds,patina:'iron'});
  const faded=surface('glaze','#8d8370',.18,ds);
  const stopFrame=lampGear;
  const dry=surface('concrete','#c1b9a7',.28,{...ds,vertexColors:true});
  const warmBone=paint;
  const common={};
  const n=(d,s)=>-s*.5;
  const y0=1.22, y1=roof-.23,bays=kendallBays(begin,end);
  const archShade=(x,h,z)=>{
    const q=z-begin;
    const phase=Math.abs(q-Math.round(q/bays.pitch)*bays.pitch);
    const height=T.MathUtils.smoothstep(h,1.38,3.46);
    const age=.93+.066*Math.sin(z*.419)+.072*Math.sin(z*.853+h*.991);
    const occlusion=(.429+height*.376+Math.exp(-phase*phase*1.1)*.136)*age;
    return [occlusion*1.069,occlusion,occlusion*.939];
  };
  b.strip(begin,end,[(d,s)=>[n(d,s)+.257,-.48],(d,s)=>[n(d,s)+.257,y0]],track);
  b.strip(begin,end,[(d,s)=>[n(d,s)-.257,-.48],(d,s)=>[n(d,s)-.257,y0]],track);
  b.strip(begin,end,[(d,s)=>[n(d,s)-.257,y0],(d,s)=>[n(d,s)+.257,y0]],cap);
  for(let bay=0;bay<bays.count;bay++){
    const d=begin+bay*bays.pitch+bays.jamb,w=bays.pitch-2*bays.jamb;
    // The 2024 and 2025 platform views show both arch bays and a run
    // of open beams. The short open section is a visual reconstruction,
    // not a survey. It uses the very same safe centerline footprint.
    if(bay>=bays.wing&&bay<bays.count-bays.wing){
      const z=d+w*.5,s=b.frameAt(z).spacing??4.35,x=n(z,s);
      b.box(track,x,(y0+y1)*.5,z,.211,y1-y0,w*.085);
      b.box(cap,x,y1-.122,z,.346,.213,w*.130);
      b.box(grime,x,y0+.084,z,.295,.167,w*.125);
      continue;
    }
    const segments=quality==='low'?8:14,top=k=>2.52+.9*Math.sqrt(Math.max(0,1-(2*k-1)**2));
    for(const side of [-1,1]){
      for(let i=0;i<segments;i++){
        const t=i/segments,u=(i+1)/segments,from=d+t*w,to=d+u*w;
        const h=at=>T.MathUtils.lerp(top(t),top(u),(at-from)/(to-from));
        b.strip(from,to,[(d,s)=>[n(d,s)+side*.211,h(d)],(d,s)=>[n(d,s)+side*.211,y1]],arch,
          {swapUV:true,tileU:1.83,tileD:2.2,step:.46,shade:archShade});
        if(side===1)b.strip(from,to,[(d,s)=>[n(d,s)-.211,h(d)],(d,s)=>[n(d,s)+.211,h(d)]],grime);
      }
      for(const [p,q] of [[d-bays.jamb,d],[d+w,d+w+bays.jamb]])
        b.strip(p,q,[(d,s)=>[n(d,s)+side*.211,y0],(d,s)=>[n(d,s)+side*.211,y1]],arch,
          {swapUV:true,tileU:1.83,tileD:2.2,shade:archShade});
    }
    for(const z of [d-.002,d+w-.001]){
      const s=b.frameAt(z).spacing??4.35,c=n(z,s);
      b.plate(z,[[c-.212,y0],[c+.212,y0],[c+.212,2.53],[c-.212,2.53]],null,grime);
    }
  }
  kendallPiers(b,begin,bays,quality);
  for(let z=bays.lo+.19;z<bays.hi-.17;z+=2.411){
    const s=b.frameAt(z).spacing??4.35,c=n(z,s);
    const envelope=decks.flatMap(deck=>[deck.edge(z,s),deck.back(z,s)]);
    const lo=Math.min(...envelope),hi=Math.max(...envelope);
    b.box(paint,(lo+hi)*.5,roof-.216,z,hi-lo,.41,.257);
    b.box(beamShade,(lo+hi)*.5,roof-.386,z+.145,hi-lo,.071,.043);
  }
  for(const deck of decks){
    const wall=(z,s)=>deck.back(z,s)-deck.side*.54;
    for(let z=begin+1.3;z<end-.9;z+=4.98){
      const s=b.frameAt(z).spacing??4.35,wx=wall(z,s)+deck.side*.19;
      b.practical?.(wx,y+2.596,z,.112,1.40,{power:1.90,warm:true,wallSide:deck.side});
    }
    const reveal=(z,sp,delta)=>deck.back(z,sp)-deck.side*delta;
    const wallY1=y+2.50,wallY2=y+2.68;
    const detail=quality==='low'?2:4;
    b.strip(begin,end,Array.from({length:detail+1},(_,i)=>(z,sp)=>[reveal(z,sp,.017),T.MathUtils.lerp(wallY1,roof-.084,i/detail)]),dry,
      {tileU:2.49,tileD:3.13,step:quality==='low'?1.10:.59,swapUV:true,shade:(x,v,z)=>b.irradiance(x,v,z,{role:'wall',side:deck.side})});
    b.strip(begin,end,[(z,sp)=>[reveal(z,sp,0),wallY1],(z,sp)=>[reveal(z,sp,.30),wallY2-.024],
      (z,sp)=>[reveal(z,sp,.30),wallY2]],warmBone,{tileU:.60,tileD:2.9});
    b.strip(begin,end,[(z,sp)=>[reveal(z,sp,.31),wallY2],(z,sp)=>[reveal(z,sp,.31),roof-.511]],paint,
      {tileU:1.1,tileD:3.18,swapUV:true});
    b.strip(begin,end,[(z,sp)=>[reveal(z,sp,.30),roof-.52],(z,sp)=>[reveal(z,sp,.31),roof-.491],
      (z,sp)=>[reveal(z,sp,0),roof-.491]],beamShade,{tileU:.34,tileD:3.84});
    b.strip(begin,end,[(z,sp)=>[reveal(z,sp,.029),y+.007],(z,sp)=>[reveal(z,sp,.029)-deck.side*.009,y+.083]],faded,{tileU:.081,tileD:.93});
    const feed=(z,s)=>wall(z,s)-deck.side*.101;
    for(const [offset,h,width]of [[.00,roof-.85,.168],[.18,roof-.708,.044],[.31,roof-.712,.039],[.45,roof-.703,.046],[1.51,roof-.45,.078]]){
      const pts=Array.from({length:13},(_,j)=>(z,s)=>{
        const a=j*Math.PI*2/12;
        return [feed(z,s)-deck.side*offset+width*.5*Math.cos(a),h+width*.5*Math.sin(a)];
      });
      b.strip(begin,end,pts,offset<.10||offset>1.5?red:silver,{tileU:.58,tileD:5.6});
      for(let z=begin+1.14;z<end;z+=3.74){
        const s=b.frameAt(z).spacing??4.35,x=feed(z,s)-deck.side*offset;
        b.cyl(offset<.10?red:silver,x,h,z,width+.047,.039,width+.047,axisZ);
        if(offset<.10){
          b.rod(red,[x-.071,h+.065,z],[x,h+.185,z],.026);
          b.rod(red,[x+.071,h+.065,z],[x,h+.185,z],.026);
          b.rod(silver,[x,h+.15,z],[x,roof-.04,z],.015);
        }
      }
    }
    for(let z=begin+1.3;z<end-.9;z+=2.49){
      const s=b.frameAt(z).spacing??4.35,x=deck.edge(z,s)+deck.side*.597;
      const far=deck.edge(z,s)+deck.side*1.37;
      const railY=roof-.551;
      const j=Math.round((z-begin-1.3)/2.49);
      kendallTube(b,x,railY,z,2.29,j,quality);
      kendallTube(b,far,railY+.019,z,2.31,j+4,quality);
      const wx=wall(z,s)+deck.side*.19;
      if(Math.round((z-begin-1.3)/2.49)%2===0){
        const yWall=wallY2-.019;
        b.box(lampGear,wx,yWall,z,.138,.081,1.41);
        b.box(glow('#edf0dd',1.22),wx,yWall-.051,z,.072,.026,1.36);
      }
      b.box(redHanger,x-deck.side*.309,roof-.387,z,.795,.102,.119);
      if(quality!=='low'&&Math.round((z-begin-1.3)/2.49)%6===1){
        b.box(lampGear,far,railY+.181,z+.25,.23,.11,.244);
        b.box(stopFrame,wx-deck.side*.22,roof-.63,z-.19,.14,.17,.279);
        b.rod(silver,[wx,roof-.14,z-.12],[wx-deck.side*.24,roof-.56,z-.12],.034);
      }
    }
    kendallArchive(b,deck,begin,end,y,common);
    kendallVault(b,deck,begin,end,roof,y,quality,bays);
    kendallOverhead(b,deck,begin,end,roof,y,quality);
    platformDrainage(b,deck,begin,end,y,'kendall',quality);
    kendallFareBand(b,deck,begin,end,y);
  }
}
function harvard(b,begin,end,roof,deck,y,p) {
  const metal=surface('steel','#5c564d',.18,ds), rail=surface('steel','#a59d90',.29);
  const panels=surface('plain','#867f6e',.19), deep=surface('plain','#373126',.082);
  const skirt=surface('glaze','#884239',.22,ds), brick=surface('glaze',p.wallTex==='brick'?'#a55d45':'#8b5046',.21,ds);
  const x=2.05*deck.side;
  for(let d=begin+.5;d<end-.3;d+=2.21) {
    b.box(metal,x,roof-.31,d,7.4,.28,.12);
    if(p.wallTex!=='brick'){
      b.box(deep,x,roof-.48,d+.72,7.39,.19,1.69);
      b.box(panels,x,roof-.557,d+.72,7.18,.059,1.46);
      for(const dx of [-1.58,1.53])lamp(b,x+dx,roof-.62,d+.71,.80,.64,{bright:true,warm:true});
    }
  }
  const yWall=y+.37;
  const back=(d,s)=>deck.back(d,s), dx=-deck.side;
  b.strip(begin,end,[(d,s)=>[back(d,s)+dx*.32,yWall-.37],(d,s)=>[back(d,s)+dx*.32,yWall+.038]],brick,{swapUV:true,tileU:.69,tileD:1.95});
  b.strip(begin,end,[(d,s)=>[back(d,s)+dx*.32,yWall+.038],(d,s)=>[back(d,s)+dx*.02,yWall+.066]],skirt,{swapUV:true,tileU:.64,tileD:1.65});
  b.strip(begin,end,[(d,s)=>[back(d,s)+dx*.04,yWall+.13],(d,s)=>[back(d,s)+dx*.04,yWall+.61]],skirt,{swapUV:true,tileU:.68,tileD:1.8});
  for(let d=begin+1;d<end-1;d+=4.68) b.box(rail,back(d,b.frameAt(d).spacing??4.35)+dx*.07,yWall+.66,d,.041,.057,4.52);
  for(const xx of [-1.85,-1.67,-1.56,1.62,1.75])pipeRun(b,begin,end,[xx,roof-.76,.042],metal,rail);
  floorInlay(b,begin,end,[deck],y,p);
}
function platformFan(b,x,y,d){
  const yellow=surface('steel','#b6a24a',.29), cage=surface('steel','#898853',.24,ds),
    blade=surface('steel','#7d8257',.25);
  b.cyl(yellow,x,y+.023,d,.52,.047);
  b.cyl(yellow,x,y+.61,d,.057,1.18);
  b.cyl(blade,x,y+1.18,d,.16,.183,.16,axisX);
  const R=.40, cy=y+1.19;
  for(const offset of [-.102,.102]) {
    for(const r of [.39,.30,.206,.12]){
      for(let i=0;i<15;i++){
        const a=i*Math.PI*2/15,u=(i+1)*Math.PI*2/15;
        b.rod(cage,[x+offset,cy+r*Math.sin(a),d+r*Math.cos(a)],[x+offset,cy+r*Math.sin(u),d+r*Math.cos(u)],.013);
      }
    }
    for(let i=0;i<11;i++){
      const a=i*Math.PI*2/11;
      b.rod(cage,[x+offset,cy,d],[x+offset,cy+R*Math.sin(a),d+R*Math.cos(a)],.01);
    }
  }
  for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3-.37;
    b.rod(blade,[x,cy,d],[x,cy+.307*Math.sin(a),d+.307*Math.cos(a)],.115);
  }
}
function historicCeiling(b,begin,end,roof,y,p,decks){
  const iron=surface('steel','#5f6760',.21),steel=surface('steel','#a3aaa5',.24);
  const charcoal=surface('plain','#272d2a',.08), fire=surface('steel','#954f3b',.17,ds);
  const wire=surface('plain','#525351',.17,ds), cream=surface('steel','#8e9088',.24,ds);
  const trim=surface('plain','#55574e',.13);
  const lamps=p.kind==='south'||p.kind==='north';
  if(p.kind==='park'||p.kind==='state'){
    for(const x of [.85,1.82,2.69,2.89,3.19,-1.85,-2.05,-2.91])
      pipeRun(b,begin,end,[x,roof-.24+(Math.sin(x)*.1),.075+(Math.cos(x)*.025)],x>2?fire:wire,steel);
    for(let d=begin+.4;d<end;d+=2.71){
      for(const x of [2.65,3.06])b.box(steel,x,roof-.34,d,.27,.060,.054);
      b.box(iron,2.76,roof-.212,d,.94,.093,.10);
      if(p.kind==='state') {
        b.box(charcoal,1.62,roof-.289,d,.43,.124,.53);
        b.box(charcoal,2.85,roof-.289,d,.79,.12,.45);
      }
    }
  }
  if(p.kind==='park') {
    for(const d of [begin+12.5,begin+(end-begin)*.52,end-10.3]){
      const v=decks[0];
      if(v.opposite)continue;
      const s=b.frameAt(d).spacing??4.35,a=v.edge(d,s),w=Math.abs(v.back(d,s)-a);
      if(w>1.5) platformFan(b,a+v.side*Math.min(w*.65,w-.71),y,d);
    }
    const v=decks[0];
    for(let d=begin+.22;d<end;d+=4.17){
      const s=b.frameAt(d).spacing??4.35,a=v.edge(d,s),w=Math.abs(v.back(d,s)-a);
      const x=a+v.side*w*.50;
      b.box(iron,x,roof-.301,d,w,.14,.21);
      b.box(glow('#ebeff7',1.70),x,roof-.394,d,w*.76,.038,.08);
      b.practical?.(x,roof-.410,d,.08,w*.76,{axis:'cross'});
      for(const k of [-.32,.32])b.cyl(steel,x+k*w,roof-.194,d,.052,.25);
      for(const hz of [-.25,-.11,.19])b.box(iron,x-v.side*.24,roof-.217,d+hz,w+.28,.072,.068);
    }
    for(const v of decks)for(const offset of [.24,.36,.45,.61,.81,.91]){
      const local=(d,s)=>v.edge(d,s)+v.side*offset;
      b.strip(begin,end,[(d,s)=>[local(d,s)-.019,roof-.25],(d,s)=>[local(d,s)+.019,roof-.266]],wire,{tileU:.16,tileD:3.2});
    }
  }
  if(lamps){
    const cols=[-4.18,-2.02,.02,2.08,4.32];
    for(const x of cols) b.strip(begin,end,[[x-.018,roof-.012],[x+.018,roof-.012]],trim,{tileU:1,tileD:2});
    for(const v of decks){
      for(let d=begin+.14;d<end;d+=2.24){
        const s=b.frameAt(d).spacing??4.35,a=v.edge(d,s);
        lamp(b,a+v.side*.21,roof-.176,d,.27,2.17,{bright:true});
        b.box(iron,a+v.side*1.08,roof-.148,d,1.12,.073,.062);
      }
    }
    for(let d=begin+1.5;d<end;d+=2.35)b.box(cream,1.62,roof-.109,d,8.40,.032,.033);
  }
  if(p.kind==='historic') {
    for(const v of decks)for(let d=begin+.35;d<end;d+=3.19){
      const s=b.frameAt(d).spacing??4.35,a=v.edge(d,s),back=v.back(d,s);
      if(Math.abs(a-back)<.8)continue;
      lamp(b,a+v.side*.29,roof-.17,d,.075,3.12,{bright:true,warm:true});
    }
  }
}
export function stationSpecials(b,route,p,stop,begin,end,lo,hi,roof,y,decks,walls,quality) {
  if(p.kind==='kendall'||p.kind==='park')b.compactFixtures();
  if(p.kind==='bowdoin')bowdoinEdge(b,lo,hi,begin,end,roof,y,decks[0],walls,quality);
  if(p.kind==='aquarium')aquarium(b,begin,end,lo,hi,roof,walls,y,decks,quality);
  if(p.kind==='kendall')kendall(b,begin,end,roof,y,decks,quality);
  if(p.harvard){
    harvardStation(b,begin,end,roof,y,decks[0],p,quality,walls);
  }else if(p.porterLevel){
    porterStation(b,begin,end,roof,y,decks[0],p,quality,walls);
  }else if(p.kind==='atrium'&&!p.architecture)harvard(b,begin,end,roof,decks[0],y,p);
  if(['historic','state','south','north','park'].includes(p.kind))historicCeiling(b,begin,end,roof,y,p,decks);
  if(p.kind==='south'||p.kind==='north')floorInlay(b,begin,end,decks,y,p);
}

export function surfaceFeatures(b,route,stop,type,p,decks,begin,end,y,kit) {
  const d0=stop.d, L=end-begin;
  const steel=surface('steel',type==='viaduct'?'#586976':'#656f6f',.057,ds);
  const gasket=surface('plain','#485350',.045,ds), aluminum=surface('steel','#b7c4bc',.055,ds);
  const cable=surface('steel','#5c625e',.057,ds), concrete=surface('concrete','#a3a79a',.05,ds);
  if(p.kind==='glx'){
    for(const deck of decks){
      const c0=d0-L*.16, w=(d,s)=>Math.abs(deck.edge(d,s)-deck.back(d,s));
      const center=(d,s)=>(deck.edge(d,s)+deck.back(d,s))*.5;
      for(let d=begin+1.9;d<end-1.9;d+=3.3){
        const s=b.frameAt(d).spacing??4.35, wide=w(d,s);
        const e=deck.edge(d,s),a=e+deck.side*.33,z=deck.back(d,s)-deck.side*.27;
        if(!p.ballSquare&&Math.abs(d-d0)<L*(p.canopy??.55)*.5){
          const yy=p.roof-.161;
          const leg=(d,s)=> center(d,s)+deck.side*.41;
          const x=leg(d,s);
          b.rod(steel,[a,yy,d],[z,yy+.11,d],.098);
          if(Math.round((d-begin)/3.3)%2===0){
            b.rod(aluminum,[x,yy-.43,d],[a,yy,d],.043);
            b.rod(aluminum,[x,yy-.43,d],[z,yy+.10,d],.043);
          }
          b.box(steel,x,yy-.07,d,.16,.11,.17);
        }
        if(wide<2.9)continue;
        if(Math.abs(d-c0)<5.6||Math.abs(d-d0-L*.33)<2.4){
          const x=center(d,s)+deck.side*.35;
          if(!fitsLandingFurniture(b,deck,x+deck.side*.65,d,.15,3.11))continue;
          for(let i=0;i<2;i++){
            const name=i===0?'#b5c8bd':'#91aba4';
            const g=surface('plain',name,.09,{side:T.DoubleSide,transparent:true,depthWrite:false,opacity:.29,roughness:.13});
            b.box(g,x+deck.side*.65,y+1.16,d+(i-.5)*1.52,.032,1.88,1.42);
          }
          for(const k of [-1.48,0,1.48])b.box(steel,x+deck.side*.669,y+1.15,d+k,.066,2.27,.064);
          b.box(gasket,x+deck.side*.666,y+1.1,d,.051,.039,2.97);
        }
      }
    }
  }
  if(p.terminal||p.kind==='trolley'||p.kind==='topside'){
    for(const deck of decks){
      if(deck.opposite)continue;
      const d=d0+L*.32,s=b.frameAt(d).spacing??4.35;
      const e=deck.edge(d,s),bk=deck.back(d,s),x=(e+bk)*.5;
      const pathMat=surface('paver',p.kind==='trolley'?'#99917d':'#aba498',.065,ds);
      if(p.terminal){
        const side=deck.side,n=6,p0=d+L*.12,p1=d+L*.31;
        if(!deck.inside){
          b.strip(p0,p1,[(d,s)=>[deck.back(d,s),y-.011],(d,s)=>[deck.back(d,s)+side*.89,T.MathUtils.lerp(y,-.4,Math.min(1,(d-p0)/(p1-p0)))]],pathMat,{tileU:1.58,tileD:1.77});
        }
        for(const side1 of [-1,1]){
          const xx=x+side1*.49;
          b.rod(steel,[xx,y+.92,d-2.61],[xx,y+.92,d+2.3],.046);
          for(const q of [-2.52,.08,2.23])b.box(steel,xx,y+.48,d+q,.045,.95,.048);
        }
      }
      if(p.kind==='trolley'&&stop.name.toLowerCase()==='mattapan'){
        const y0=y+.90;
        b.box(pathMat,bk+deck.side*.558,y-.14,d-2.382,1.13,.282,3.13);
        for(let i=0;i<5;i++){
          const d0=d-3.5+i*.56;
          for(let j=0;j<16;j++){
            const a=j*Math.PI/8,k=(j+1)*Math.PI/8,r=.29;
            b.rod(steel,[bk+deck.side*.64,y0+r*Math.sin(a),d0+r*Math.cos(a)],[bk+deck.side*.64,y0+r*Math.sin(k),d0+r*Math.cos(k)],.043);
          }
          b.rod(steel,[bk+deck.side*.64,y+.012,d0],[bk+deck.side*.64,y+.67,d0],.042);
        }
      }
    }
  }
}

// The first-service outbound photo shows white corrugated pan decking on
// broad flared steel headers. Two long lines of warm strips and the utility
// conduit are attached to the roof, not to the franchise station branding.
export function ballSquareCanopy(b,deck,begin,end,p,y,quality){
 const ceil=p.roof,side=deck.side,low=quality==='low',high=quality==='high';
 const panel=surface('steel','#b9b8b3',.134,{...ds,roughness:.76,metalness:.19,patina:'paint',userData:{stationRoofCaster:high}});
 const rib=surface('steel','#a7a7a2',.147,{...ds,roughness:.68,metalness:.29,patina:'paint'});
 const beam=surface('steel','#a2a3a0',.11,{...ds,roughness:.66,metalness:.27,patina:'paint'});
 const trim=surface('steel','#777a77',.086,{...ds,roughness:.72,metalness:.34});
 const grout=surface('deckcast','#aaa597',.086,{...ds,patina:'mineral'});
 const conduit=surface('steel','#949691',.097,{roughness:.55,metalness:.31});
 const oxide=surface('steel','#8c342a',.172,{roughness:.52,metalness:.37});
 const light=glow('#ffda9d',1.39);
 const s=d=>b.frameAt(d).spacing??4.35,
  edges=(d,sp=s(d))=>[deck.edge(d,sp)+side*.07,deck.back(d,sp)-side*.07],
  at=(d,u,sp=s(d))=>lerp(...edges(d,sp),u),
  h=u=>ceil+.41*(u-.45),row=(u,drop=0)=>(d,sp)=>[at(d,u,sp),h(u)-drop];
 const n=low?7:high?33:22;
 const corrugation=[];
 for(let i=0;i<n;i++)for(const [k,offset] of [[0,0],[.18,.027],[.65,.027],[.83,0]])corrugation.push(row((i+k)/n,offset));
 corrugation.push(row(1));
 b.strip(begin,end,corrugation,panel,{step:1.24,tileU:3.4,tileD:5.2});
 for(const u of [0,.16,.42,.64,.84,1])
  b.strip(begin,end,[row(u,.016),row(u,.075),row(Math.min(1.013,u+.011),.075)],u===0||u===1?trim:rib,{step:1.32});
 for(let d=begin+1.7;d<end-1.1;d+=7.6){
  const w=Math.abs(deck.back(d,s(d))-deck.edge(d,s(d)));
  const x=deck.inside?at(d,.5):at(d,.5)+side*Math.min(1.24,(w-.42)*.32);
  // Match support centres laid out by deckFixtures(). The visible 18 mm
  // plate lip stays within its existing walker clearance footprint.
  b.box(grout,x,y+.189,d,.475,.371,.489);
  b.box(trim,x,y+.376,d,.284,.022,.299);
  b.box(beam,x,(y+.382+ceil-.535)*.5,d,.208,ceil-.917-y,.238);
  for(const f of [-1,1])b.box(rib,x+f*.086,(y+.382+ceil-.535)*.5,d,.047,ceil-.917-y,.273);
  b.box(trim,x,ceil-.58,d,.286,.061,.382);
  const [a,z]=edges(d),center=(x-a)/(z-a);
  const u0=Math.max(.12,Math.min(.81,center-.13)),u1=Math.min(.89,Math.max(.20,center+.13));
  for(const dz of [-.069,.069]){
   const u=[0,u0,u1,1],underside=[h(0)-.135,ceil-.58,ceil-.58,h(1)-.149];
   for(let j=0;j<3;j++){
    const [lo,hi]=[u[j],u[j+1]],lx=at(d,lo),rx=at(d,hi);
    b.plate(d+dz,[[lx,underside[j]],[rx,underside[j+1]],[rx,h(hi)-.052],[lx,h(lo)-.052]],null,beam);
   }
   if(!low)b.rod(rib,[a,h(0)-.13,d+dz],[at(d,u0),ceil-.58,d+dz],.039);
  }
  if(!low){
   const yy=ceil-.68;
   b.box(conduit,x,yy,d-.137,.187,.144,.095);
   for(const k of [-1,1]){
    const j=k*.079, conduitPath=[[x+j,yy,d-.15],[x+j,yy+.25,d-.15],
      [x+j+k*.121,yy+.361,d-.15],[x+j+k*.52,yy+.448,d-.15],[x+j+k*.60,yy+.571,d-.17]];
    for(let i=1;i<conduitPath.length;i++)b.rod(conduit,conduitPath[i-1],conduitPath[i],.027);
   }
   const yc=h(.12)-.32;
   b.rod(conduit,[at(d,.12),yc,d],[at(d,.12),yc-.17,d],.034);
   b.cyl(panel,at(d,.12),yc-.185,d,.103,.073);
   b.orb(trim,at(d,.12),yc-.224,d,.094,.076,.094);
  }
 }
 for(let d=begin+.91,i=0;d<end-1.04;d+=2.62,i++){
  for(const u of [.058,.382,.618,.94]){
   if(low&&u>.11&&u<.89)continue;
   const x=at(d,u),sy=h(u)-.209;
   b.box(trim,x,sy,d,.126,.087,2.198);
   b.box(light,x,sy-.046,d,.078,.017,2.041);
   if(!low&&i%3===1&&u===.382)b.box(oxide,x+side*.106,sy-.004,d+.41,.105,.128,.182);
  }
 }
}
