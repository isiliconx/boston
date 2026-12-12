import * as T from 'three';
import {surface,glow,textureSign} from './station-materials.js';
import {photoLayer} from './materials.js';
import {lamp} from './station-details.js';
const ds={side:T.DoubleSide};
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
function aquarium(b,begin,end,lo,hi,roof,sideWalls,y,decks){
  const arch=surface('steel','#c8c7bb',.50,ds), outer=surface('smalltile','#314c64',.31,ds);
  const ribs=surface('steel','#8d918b',.34,ds), braces=surface('plain','#dce0d5',.64),
    reflect=surface('plain','#e9eee8',.62);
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
  const liner=surface('perforated','#dad9d1',.42,ds), trim=surface('steel','#acaeab',.25,ds);
  for(const deck of decks){
    const position=(d,s,k)=>{
      const a=deck.edge(d,s),z=deck.back(d,s);
      return [T.MathUtils.lerp(a+deck.side*.13,z-deck.side*.059,k),h0-.58+1.03*Math.sin(Math.PI*k)**.6];
    };
    const scan=Array.from({length:12},(_,i)=>(d,s)=>position(d,s,i/11));
    b.strip(begin+5.95,end-5.95,scan,liner,{tileU:2.0,tileD:2.32,step:1.16});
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
  // Tall cross-vault and blue ceramic springers at the modeled ticket-hall threshold.
  for(const d of [begin+8.0,end-7.4]){
    const s=b.frameAt(d).spacing??4.35;
    const [l,r]=sideWalls(d,s);
    for(const side of [-1,1]){
      const x=side===1?r-.18:l+.18;
      b.box(outer,x,(y+h0)*.5,d,.39,h0-y,2.47);
      b.box(arch,x-side*.24,h0-.27,d,.25,.44,2.51);
    }
    const row=archPts.map(k=>(dd,s)=>[across(dd,s,k),archY(k)-.247]);
    b.strip(d-1.24,d+1.24,row,arch,{tileU:4.01,tileD:4.04,step:.61});
    for(const z of [d-1.2,d+1.2]){
      for(let i=0;i<archPts.length-1;i++){
        const k=archPts[i],j=archPts[i+1];
        b.rod(braces,[across(z,s,k),archY(k)-.287,z],[across(z,s,j),archY(j)-.287,z],.14);
      }
    }
    const top=roof-.25, center=(l+r)*.5;
    for(const i of [-1.27,1.27]) {
      b.box(reflect,center+i,top-.15,d-.051,2.46,.73,.16);
      for(let j=0;j<6;j++)b.box(ribs,center+i,top-.44+j*.131,d+.05,2.5,.017,.19);
      for(const a of [-1.24,-.41,.41,1.24])b.box(ribs,center+i+a,top-.11,d+.05,.025,.88,.19);
    }
  }
  floorInlay(b,begin,end,decks,y,{kind:'aquarium'});
}
function kendallArchive(b,deck,begin,end,y){
  const side=deck.side;
  const board=(d,s)=>deck.back(d,s)-side*.034;
  const wine=surface('plain','#772328',.145,{...ds,roughness:.245,metalness:.15,clearcoat:.66,clearcoatRoughness:.16}),
    enamel=surface('plain','#d9d1ba',.16,{...ds,roughness:.26,metalness:.08,clearcoat:.64,clearcoatRoughness:.19}),
    black=surface('plain','#18201a',.070,{...ds,roughness:.31,metalness:.23,clearcoat:.58,clearcoatRoughness:.22}),
    seam=surface('plain','#261818',.07,ds);
  function band(from,to,mat){
    b.strip(begin,end,[(d,s)=>[board(d,s),y+from],(d,s)=>[board(d,s),y+to]],mat,
      {swapUV:true,tileU:3.1,tileD:5.4});
  }
  band(.52,.74,wine);band(.74,2.055,black);band(2.055,2.236,enamel);band(2.236,2.47,wine);
  const topSign=textureSign(768,154,(ctx,w,h)=>{
    ctx.fillStyle='#822529';ctx.fillRect(0,0,w,h*.64);
    ctx.fillStyle='#ded6c3';ctx.fillRect(0,h*.64,w,h*.36);
    ctx.fillStyle='#eee6d5';ctx.font='bold 73px Arial';ctx.textBaseline='middle';ctx.fillText('KENDALL',32,52);
    ctx.fillStyle='#33342d';ctx.font='bold 45px Arial';ctx.fillText('MIT',85,126);
  },.27,{roughness:.25,clearcoat:.60,clearcoatRoughness:.17});
  const footSign=textureSign(660,94,(ctx,w,h)=>{
    ctx.fillStyle='#822529';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#eee6d6';ctx.font='bold 72px Arial';ctx.textBaseline='middle';ctx.fillText('KENDALL',34,53);
  },.26,{roughness:.25,clearcoat:.60,clearcoatRoughness:.18});
  const scenes=[
    ['loop','Kendall Square, 1912','Streetcars circled the former headhouse.'],
    ['portal','Under Main Street','One of the original Cambridge subway portals.'],
    ['atlas','Kendall Square, 1903','Bromley Atlas of Cambridge.'],
    ['dome','The new MIT campus','Aerial view across the Charles River.']
  ];
  const imageCards=scenes.map(([key,title,desc])=>{
    const im=photoLayer('station_archive_'+key)?.image;
    return textureSign(850,560,(c,w,h)=>{
      c.fillStyle='#181a18';c.fillRect(0,0,w,h);
      c.fillStyle='#e3e0d4';c.fillRect(18,18,w-36,h-119);
      if(im) {
        const fit=Math.min((w-38)/im.width,(h-121)/im.height);
        c.drawImage(im,(w-im.width*fit)*.5,20+(h-121-im.height*fit)*.5,im.width*fit,im.height*fit);
      } else {
        c.strokeStyle='#68665c';c.lineWidth=3;
        for(let i=0;i<25;i++)c.strokeRect(24+i*28,55+(i%6)*27,20,135-i%7*13);
      }
      c.fillStyle='#dddcd4';c.font='bold 25px Arial';c.fillText(title.toUpperCase(),26,h-66);
      c.fillStyle='#b9b7af';c.font='19px Arial';c.fillText(desc,26,h-32);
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
  const yaw=-side*Math.PI/2;
  const put=(m,d,mid,w,h)=>{
    const s=b.frameAt(d).spacing??4.35;b.sign(m,board(d,s)-side*.009,y+mid,d,w,h,yaw);
  };
  let i=0;
  for(let d=begin+3.1;d<end-3.1;d+=7.36,i++){
    put(topSign,d-.52,2.263,1.985,.413);put(footSign,d-.52,.631,1.705,.216);
    const n=i%4,a=[0,2,1,3][n],other=[1,3,0,2][n];
    put(history[n],d-2.44,1.35,1.09,1.09);
    put(imageCards[a],d-.38,1.393,1.83,1.205);
    put(imageCards[other],d+1.57,1.487,1.79,1.14);
  }
  for(let d=begin+.42;d<end;d+=1.829){
    const s=b.frameAt(d).spacing??4.35;
    b.box(seam,board(d,s)-side*.004,y+1.493,d,.008,1.966,.0085);
  }
}
function kendall(b,begin,end,roof,y,decks,kind){
  const grime=surface('concrete','#857d69',.13,ds), arch=surface('concrete','#b3ae9f',.109,ds);
  const cap=surface('concrete','#b3a58f',.112,ds), track=surface('iron','#5d5446',.06,ds);
  const red=surface('steel','#882a2c',.15,ds), silver=surface('steel','#b7bab2',.17,ds);
  const paint=surface('concrete','#ccc8ba',.13,ds);
  const n=(d,s)=>-s*.5;
  const y0=1.22, y1=roof-.23;
  b.strip(begin,end,[(d,s)=>[n(d,s)+.257,-.48],(d,s)=>[n(d,s)+.257,y0]],track);
  b.strip(begin,end,[(d,s)=>[n(d,s)-.257,-.48],(d,s)=>[n(d,s)-.257,y0]],track);
  b.strip(begin,end,[(d,s)=>[n(d,s)-.257,y0],(d,s)=>[n(d,s)+.257,y0]],cap);
  for(let d=begin+1.2;d<end-.9;d+=4.24){
    const w=Math.min(3.6,end-d-.58);
    if(w<2.08)break;
    const segments=8,top=k=>2.52+.9*Math.sqrt(Math.max(0,1-(2*k-1)**2));
    for(const side of [-1,1]){
      for(let i=0;i<segments;i++){
        const t=i/segments,u=(i+1)/segments,from=d+t*w,to=d+u*w;
        const h=at=>T.MathUtils.lerp(top(t),top(u),(at-from)/(to-from));
        b.strip(from,to,[(d,s)=>[n(d,s)+side*.211,h(d)],(d,s)=>[n(d,s)+side*.211,y1]],arch,
          {swapUV:true,tileU:1.83,tileD:2.2,step:1});
        if(side===1)b.strip(from,to,[(d,s)=>[n(d,s)-.211,h(d)],(d,s)=>[n(d,s)+.211,h(d)]],grime);
      }
      for(const [p,q] of [[d-.319,d],[d+w,Math.min(end,d+w+.329)]])
        b.strip(p,q,[(d,s)=>[n(d,s)+side*.211,y0],(d,s)=>[n(d,s)+side*.211,y1]],arch,
          {swapUV:true,tileU:1.83,tileD:2.2});
    }
    for(const z of [d-.002,d+w-.001]){
      const s=b.frameAt(z).spacing??4.35,c=n(z,s);
      b.plate(z,[[c-.212,y0],[c+.212,y0],[c+.212,2.53],[c-.212,2.53]],null,grime);
    }
  }
  for(let z=begin+1;z<end;z+=2.411){
    const s=b.frameAt(z).spacing??4.35,c=n(z,s);
    const envelope=decks.flatMap(deck=>[deck.edge(z,s),deck.back(z,s)]);
    const lo=Math.min(...envelope),hi=Math.max(...envelope);
    b.box(paint,(lo+hi)*.5,roof-.205,z,hi-lo,.415,.309);
  }
  for(const deck of decks){
    const wall=(z,s)=>deck.back(z,s)-deck.side*.39;
    for(const [offset,h,width]of [[.00,roof-.85,.168],[.18,roof-.62,.044],[.31,roof-.64,.039],[.45,roof-.64,.046],[1.61,roof-.45,.078]]){
      const pts=Array.from({length:13},(_,j)=>(z,s)=>{
        const a=j*Math.PI*2/12;
        return [wall(z,s)-deck.side*offset+width*.5*Math.cos(a),h+width*.5*Math.sin(a)];
      });
      b.strip(begin,end,pts,offset<.10||offset>1.6?red:silver,{tileU:.58,tileD:5.6});
      for(let z=begin+1.14;z<end;z+=3.74){
        const s=b.frameAt(z).spacing??4.35,x=wall(z,s)-deck.side*offset;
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
      const far=deck.edge(z,s)+deck.side*1.42;
      lamp(b,x,roof-.48,z,.096,2.39,{bright:true,warm:false});
      lamp(b,far,roof-.45,z,.093,2.36,{bright:true,warm:false});
      b.box(red,x-deck.side*.305,roof-.357,z,.811,.106,.119);
    }
    kendallArchive(b,deck,begin,end,y);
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
      for(const k of [-.32,.32])b.cyl(steel,x+k*w,roof-.194,d,.052,.25);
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
export function stationSpecials(b,route,p,stop,begin,end,lo,hi,roof,y,decks,walls) {
  if(p.kind==='aquarium')aquarium(b,begin,end,lo,hi,roof,walls,y,decks);
  if(p.kind==='kendall')kendall(b,begin,end,roof,y,decks);
  if(p.kind==='atrium')harvard(b,begin,end,roof,decks[0],y,p);
  if(['historic','state','south','north','park'].includes(p.kind))historicCeiling(b,begin,end,roof,y,p,decks);
  if(p.kind==='south'||p.kind==='north')floorInlay(b,begin,end,decks,y,p);
}

export function surfaceFeatures(b,route,stop,type,p,decks,begin,end,y,kit) {
  const d0=stop.d, L=end-begin;
  const steel=surface('steel',type==='viaduct'?'#586976':'#656f6f',.057,ds);
  const gasket=surface('plain','#485350',.045,ds), aluminum=surface('steel','#b7c4bc',.055,ds);
  const cable=surface('steel','#5c625e',.057,ds), concrete=surface('concrete','#a3a79a',.05,ds);
  if(p.kind==='charles'){
    const glass=surface('plain','#b2c6bf',.075,{transparent:true,opacity:.18,side:T.DoubleSide,depthWrite:false,roughness:.20});
    const lighting=surface('steel','#b8b9b2',.102,ds);
    const wine=surface('plain','#70252b',.143,{...ds,roughness:.35,metalness:.17,clearcoat:.53,clearcoatRoughness:.24});
    const guard=surface('steel','#2b352f',.058,ds);
    const support=surface('steel','#666a65',.078);
    const tile=surface('glaze','#ac9c81',.11,ds);
    const h=4.65,d=d0+L*.12,l=15.5;
    const railName=textureSign(956,105,(ctx,w,h)=>{
      ctx.fillStyle='#78282c';ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#f3ede0';ctx.font='bold 58px Arial';ctx.textBaseline='middle';ctx.fillText('CHARLES/MGH',27,h*.53);
    },.21,{roughness:.34,clearcoat:.46});
    const egress=textureSign(1056,150,(ctx,w,h)=>{
      ctx.fillStyle='#e6e2d2';ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#242921';ctx.font='71px Arial';ctx.fillText('←',20,108);
      ctx.fillStyle='#c8b33f';ctx.fillRect(167,33,147,84);
      ctx.fillStyle='#2b2c23';ctx.font='bold 51px Arial';ctx.fillText('EXIT',176,95);
      ctx.font='bold 45px Arial';ctx.fillText('ESPLANADE',345,95);
    },.26);
    const intercom=textureSign(430,286,(ctx,w,h)=>{
      ctx.fillStyle='#e4e3d7';ctx.fillRect(0,0,w,h);
      ctx.strokeStyle='#566b79';ctx.lineWidth=14;ctx.strokeRect(20,21,w-40,h-42);
      ctx.fillStyle='#38414a';ctx.textAlign='center';ctx.font='bold 64px Arial';ctx.fillText('ⓘ   ?',w*.5,132);
      ctx.font='bold 30px Arial';ctx.fillText('PASSENGER ASSISTANCE',w*.5,218,w-49);
    },.47);
    const call=textureSign(202,244,(c,w,h)=>{
      c.fillStyle='#d1b935';c.fillRect(0,0,w,h);
      c.fillStyle='#303630';c.beginPath();c.arc(102,81,30,0,Math.PI*2);c.fill();
      c.fillStyle='#335b40';c.beginPath();c.arc(102,80,11,0,Math.PI*2);c.fill();
      c.fillStyle='#303630';c.textAlign='center';c.font='bold 32px Arial';c.fillText('CALL',102,172);
      c.font='20px Arial';c.fillText('FOR HELP',102,209);
    },.31);
    for(const deck of decks){
      const s=b.frameAt(d).spacing??4.35,hx=deck.back(d,s)-deck.side*.44;
      for(const k of [-1,1]) {
        const root=d+k*l*.5; 
        b.box(support,hx,.57,root,3.47,1.14,.093);
        b.box(support,hx,3.76,root,3.47,.35,.093);
        for(const shift of [-1.73,1.73])b.box(support,hx+shift,2.15,root,.09,4.30,.093);
        b.box(glass,hx,2.65,root+.055,3.41,2.07,.064);
        for(const f of [-.38,0,.38])b.box(aluminum,hx+f*3.35,2.65,root,.048,2.09,.12);
      }
      const row=Array.from({length:9},(_,i)=>(d,s)=>{
        const e=deck.back(d,s), x=e+deck.side*(i/8*(2.3+.75*Math.cos(Math.PI*(d-d0)/l))-2.6);
        return [x,h+.64*Math.sin(i*Math.PI/8)];
      });
      b.strip(d-l*.5,d+l*.5,row,aluminum,{tileU:2.2,tileD:3.8});
      const inner=(q,s)=>deck.back(q,s)-deck.side*.32;
      b.strip(d-l*.5,d+l*.5,[(q,s)=>[inner(q,s),-.92],(q,s)=>[inner(q,s),h-.01]],glass,{tileU:1.67,tileD:2.13});
      for(let q=d-l*.5;q<=d+l*.5;q+=1.45){
        const s2=b.frameAt(q).spacing??4.35,x=inner(q,s2);
        b.box(steel,x,1.84,q,.074,5.55,.08);
        b.box(aluminum,x,1.00,q,.129,.097,1.44);
        b.box(aluminum,x,3.55,q,.129,.092,1.44);
      }
      const railing=(d,s)=>deck.back(d,s)-deck.side*.079;
      for(let z=begin+.48;z<end;z+=1.45){
        const s1=b.frameAt(z).spacing??4.35,a=railing(z,s1);
        b.box(guard,a,y+.67,z,.062,1.34,.077);
        for(let j=1;j<9;j++)b.box(guard,a,y+.638,z+j*.158,.019,1.29,.020);
      }
      for(const k of [.057,.289,1.255])b.strip(begin,end,[(d,s)=>[railing(d,s),y+k],(d,s)=>[railing(d,s),y+k+.055]],guard);
      const panel=(z,s)=>railing(z,s)-deck.side*.037;
      b.strip(begin,end,[(z,s)=>[panel(z,s),y+.72],(z,s)=>[panel(z,s),y+.956]],wine,{swapUV:true,tileU:2.7,tileD:7.5});
      for(let z=begin+7;z<end-3;z+=14.7) {
        const ss=b.frameAt(z).spacing??4.35;
        b.sign(railName,panel(z,ss)-deck.side*.011,y+.838,z,2.14,.224,-deck.side*Math.PI*.5);
      }
      const ew=d-l*.5-4.4,es=b.frameAt(ew).spacing??4.35;
      const x=deck.back(ew,es)-deck.side*.216;
      b.box(tile,x,y+1.18,ew,.096,2.37,6.34);
      b.box(wine,x-deck.side*.051,y+.88,ew,.024,.205,6.10);
      b.sign(egress,x-deck.side*.074,y+.704,ew,3.57,.35,-deck.side*Math.PI*.5);
      const ic=ew+2.83,ix=deck.back(ic,es)-deck.side*.41;
      b.box(lighting,ix,y+.87,ic,.354,1.74,.55);
      b.sign(intercom,ix-deck.side*.182,y+1.49,ic,.432,.29,-deck.side*Math.PI*.5);
      b.sign(call,ix-deck.side*.184,y+1.134,ic-.13,.128,.155,-deck.side*Math.PI*.5);
      b.box(guard,ix-deck.side*.179,y+.442,ic,.012,.181,.122);
      for(let j=0;j<8;j++)b.box(lighting,ix-deck.side*.190,y+.426+j*.016,ic,.008,.004,.10);
    }
  }
  if(p.kind==='glx'){
    for(const deck of decks){
      const c0=d0-L*.16, w=(d,s)=>Math.abs(deck.edge(d,s)-deck.back(d,s));
      const center=(d,s)=>(deck.edge(d,s)+deck.back(d,s))*.5;
      for(let d=begin+1.9;d<end-1.9;d+=3.3){
        const s=b.frameAt(d).spacing??4.35, wide=w(d,s);
        const e=deck.edge(d,s),a=e+deck.side*.33,z=deck.back(d,s)-deck.side*.27;
        if(Math.abs(d-d0)<L*(p.canopy??.55)*.5){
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
      if(p.terminal||p.miniHigh){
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
        for(let i=0;i<5;i++){
          const d0=d-3.5+i*.56;
          for(let j=0;j<16;j++){
            const a=j*Math.PI/8,k=(j+1)*Math.PI/8,r=.29;
            b.rod(steel,[bk-deck.side*.34,y0+r*Math.sin(a),d0+r*Math.cos(a)],[bk-deck.side*.34,y0+r*Math.sin(k),d0+r*Math.cos(k)],.043);
          }
          b.rod(steel,[bk-deck.side*.34,y+.012,d0],[bk-deck.side*.34,y+.67,d0],.042);
        }
      }
    }
  }
}
