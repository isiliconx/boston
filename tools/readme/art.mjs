// Build the GitHub artwork from the actual Headway images, recording and UI fonts.
// Usage: npm ci, install Chromium for Playwright, then node tools/readme/art.mjs.
// FFmpeg with libwebp_anim and libmp3lame is required. No remote art or tracking.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
process.chdir(fileURLToPath(new URL('../../',import.meta.url)));
mkdirSync('.tmp/art',{recursive:true});
const media='media/', film='release/Headway-Preview.mp4';
const ff=(...args)=>execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y',...args],{maxBuffer:28*1024**2});
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),args:['--disable-dev-shm-usage']});
const page=await browser.newPage({offline:true});
const data=(p,mime='image/jpeg')=>'data:'+mime+';base64,'+readFileSync(p).toString('base64');
const photo=n=>data(media+n+'.jpg');
const font=p=>data('node_modules/'+p,'font/woff2');
const logo=readFileSync('src/index.html','utf8').match(/<svg class="brand"[^]+?<\/svg>/)[0];
const shared=`
@font-face{font-family:Inter;src:url("${font('@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')}");font-weight:100 900}
@font-face{font-family:Plex;src:url("${font('@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2')}");font-weight:500}
*{box-sizing:border-box}
html,body{margin:0;overflow:hidden}
body{font-family:Inter;color:#f6f5ee;background:#0d1823;font-synthesis:none;position:relative;height:100vh}
.mono{font:500 26px/1 Plex;letter-spacing:1.6px;text-transform:uppercase}
.absolute{position:absolute}
`;
async function shot(file,width,height,markup,css,after){
 await page.setViewportSize({width,height});
 await page.setContent(`<!doctype html><meta charset="utf-8"><style>${shared}${css}</style>${markup}`);
 await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))});
 if(after)await after();
 const transparent=file.endsWith('.png');
 await page.screenshot({path:file,type:transparent?'png':'jpeg',quality:transparent?undefined:94,omitBackground:transparent});
 console.log(file,statSync(file).size,'bytes');
}
async function cover(){
 await shot(media+'cover.jpg',1920,824,`
  <img id="bridge" src="${photo('01-Red-Longfellow')}">
  <div class="veil"></div>
  <header>${logo}<span class="mono">BOSTON &nbsp;/&nbsp; RAIL SIMULATOR</span></header>
  <main>Headway</main>
  <div class="route">
    <div class="track"><i></i><b></b><i></i></div>
    <div class="labels"><span>Kendall/MIT</span><span>Charles/MGH</span></div>
  </div>`,`
  body{background:#0b1722}
  #bridge,.veil{position:absolute;inset:0 0 0 auto;height:100%;width:80%;object-fit:cover;object-position:60% 53%}
  .veil{width:100%;background:linear-gradient(90deg,#0b1722 21%,#0b1722ee 26%,#0b1722b3 42%,#0b172200 55%),linear-gradient(0deg,#07111a44 0%,transparent 36%)}
  header{display:flex;align-items:center;position:absolute;left:82px;top:88px;gap:27px}
  .brand{width:85px}
  header span.mono{font-size:27px;letter-spacing:2.6px}
  main{position:absolute;left:66px;top:260px;font-size:185px;font-weight:745;letter-spacing:-12.6px;line-height:1.18}
  .route{position:absolute;left:87px;bottom:100px;width:538px}
  .track{position:relative;height:9px;margin:0 16px;background:#fa4c53;display:flex;align-items:center;justify-content:space-between}
  .track i,.track b{display:block;width:32px;height:32px;border-radius:50%;border:7px solid #fa4c53;background:#fff;margin:0 -16px}
  .track b{position:absolute;left:60%;width:38px;height:38px;margin-left:-19px;border:6px solid #f6f5ee;background:#fa4c53;box-shadow:0 0 0 14px #fa4c5347}
  .labels{display:flex;justify-content:space-between;margin-top:33px;font-size:32px;font-weight:620;letter-spacing:-.8px}
  `);
}
// Hann-windowed real-valued FFT, 1024 samples / 16 kHz. Each output column
// is centered on its corresponding video timestamp. Bounds use zero padding.
function spectral(pcm,cols=960,rows=288){
 const n=1024,real=new Float64Array(n),imag=new Float64Array(n),window=new Float64Array(n);
 for(let i=0;i<n;i++)window[i]=.5-.5*Math.cos(2*Math.PI*i/(n-1));
 const out=new Uint8Array(cols*rows);
 for(let x=0;x<cols;x++){
  const center=Math.round(x*(pcm.length-1)/(cols-1));imag.fill(0);
  for(let j=0;j<n;j++)real[j]=(pcm[center+j-n/2]??0)*window[j];
  for(let i=1,j=0;i<n;i++){
   let b=n/2;for(;j&b;b>>=1)j^=b;j^=b;
   if(i<j)[real[i],real[j]]=[real[j],real[i]];
  }
  for(let m=2;m<=n;m*=2)for(let j=0;j<m/2;j++){
   const a=-2*Math.PI*j/m,c=Math.cos(a),s=Math.sin(a);
   for(let k=j;k<n;k+=m){
    const p=k+m/2,tr=c*real[p]-s*imag[p],ti=s*real[p]+c*imag[p];
    real[p]=real[k]-tr;imag[p]=imag[k]-ti;real[k]+=tr;imag[k]+=ti;
   }
  }
  for(let y=0;y<rows;y++){
   const f=Math.round((1-y/(rows-1))*6000*n/16000);
   const dB=20*Math.log10(4*Math.hypot(real[f],imag[f])/n+1e-8);
   out[y*cols+x]=Math.round(255*Math.max(0,Math.min(1,(dB+82)/60)));
  }
 }
 return Buffer.from(out).toString('base64');
}
async function sound(){
 const audio=ff('-i',film,'-ss','11.5','-t','4','-vn','-ar','16000','-ac','1','-f','f32le','pipe:1');
 if(audio.length!==64000*4)throw Error('The Boylston cue has moved.');
 const spectrum=spectral(new Float32Array(audio.buffer,audio.byteOffset,audio.length/4));
 ff('-i',film,'-ss','11.5','-t','4','-map','0:a:0','-vn','-af','afade=t=in:d=0.015,afade=t=out:st=3.958:d=0.042','-c:a','libmp3lame','-b:a','192k','-metadata','title=Headway / Boylston (in-engine audio)','-metadata','artist=Headway Boston','-metadata','comment=Adapted from the Headway game mix, including C Branch train at Boylston station, Byron A. Nash (Beantowndude316), CC BY 2.0. https://commons.wikimedia.org/wiki/File:C_Branch_train_at_Boylston_station.webm . All recording credits: https://github.com/isiliconx/boston/blob/main/docs/audio.md','-metadata','encoder=','media/boylston.mp3');
 await shot(media+'boylston.jpg',1920,660,`
  <img src="${photo('06-Green-C')}"><div id="shadow"></div>
  <header><b>C</b>Boylston</header>
  <div id="meta" class="mono">Type 7 &nbsp; / &nbsp; Passenger view</div>
  <main>
   <div class="mono title">In-car sound &nbsp;/&nbsp; 4 seconds</div>
   <canvas width="960" height="288"></canvas>
   <div class="labels frequency"><span>6 kHz</span><span>4</span><span>2</span><span>0</span></div>
   <div class="labels time"><span>0 s</span><span>1</span><span>2</span><span>3</span><span>4 s</span></div>
  </main>`,`
  body{background:#0c1921}
  img,#shadow{position:absolute;inset:0 auto 0 0;height:100%;width:808px;object-fit:cover;object-position:40% 50%}
  #shadow{background:linear-gradient(180deg,transparent 27%,#07141a80 51%,#041015ed 99%),linear-gradient(90deg,transparent 82%,#0c1921)}
  header{position:absolute;left:56px;bottom:115px;display:flex;align-items:center;gap:27px;font-size:90px;font-weight:710;letter-spacing:-4.7px}
  header b{font-size:54px;width:95px;height:95px;border-radius:50%;display:grid;place-items:center;background:#00895a;color:white;letter-spacing:-1.5px}
  #meta{position:absolute;left:62px;bottom:65px;color:#cde7df;letter-spacing:2.2px}
  main{position:absolute;left:833px;top:79px;width:1000px}
  .title{margin-bottom:52px;color:#d3eee8;font-size:28px;letter-spacing:3px}
  canvas{display:block;width:903px;height:375px;margin-left:94px}
  .labels{display:flex;position:absolute;font:500 23px Plex;color:#a7beba}
  .frequency{flex-direction:column;justify-content:space-between;left:0;top:72px;height:395px;text-align:right;width:78px}
  .time{justify-content:space-between;left:95px;top:481px;width:902px}
  `,async()=>page.evaluate(data=>{
   const c=document.querySelector('canvas'),w=c.width,h=c.height,ctx=c.getContext('2d'),px=ctx.createImageData(w,h),bytes=atob(data);
   const palette=[[12,27,36],[15,46,54],[15,106,91],[31,192,131],[126,233,154],[255,247,177],[255,254,236]];
   for(let j=0;j<bytes.length;j++){
    const f=bytes.charCodeAt(j)*(palette.length-1)/255,i=Math.min(Math.floor(f),palette.length-2);
    for(let a=0;a<3;a++)px.data[j*4+a]=palette[i][a]+(palette[i+1][a]-palette[i][a])*(f-i);
    px.data[j*4+3]=255;
   }
   ctx.putImageData(px,0,0);
   ctx.lineWidth=1.2;ctx.strokeStyle='#d8eeef42';
   for(let i=0;i<=3;i++){ctx.beginPath();ctx.moveTo(0,i*h/3);ctx.lineTo(w,i*h/3);ctx.stroke()}
   for(let i=0;i<=4;i++){ctx.beginPath();ctx.moveTo(i*w/4,0);ctx.lineTo(i*w/4,h);ctx.stroke()}
  },spectrum));
}
async function motion(){
 const clips=[
  ['R','#dd2a3e','Longfellow Bridge',100,154],
  ['O','#d46211','North Station',156,210],
  ['C','#007b4f','Boylston',279,333],
  ['B','#1169b0','Aquarium',385,439]
 ];
 const args=['-i',film];
 for(let i=0;i<clips.length;i++){
  const [line,color,title]=clips[i],label=`.tmp/art/label-${i}.png`;
  await shot(label,832,468,`<footer><b>${line}</b>${title}</footer>`,`
  html,body{background:none}
  footer{display:flex;align-items:center;gap:13px;position:absolute;bottom:0;left:0;right:0;height:132px;background:linear-gradient(180deg,transparent,#07111dc4 94%);padding:53px 29px 19px;letter-spacing:-.85px;font-weight:665;font-size:29px}
  b{display:grid;place-items:center;flex:none;width:38px;height:38px;background:${color};font-size:23px;font-weight:750;border-radius:50%;letter-spacing:0;box-shadow:inset 0 0 0 1px #ffffff42}
  `);
  args.push('-i',label);
 }
 const filter=['[0:v]split=4[v0][v1][v2][v3]'];
 for(let i=0;i<clips.length;i++){
  const [,,,first,last]=clips[i];
  filter.push(`[v${i}]trim=start_frame=${first}:end_frame=${last},setpts=PTS-STARTPTS,fps=12,scale=832:468:flags=lanczos[vv${i}];[vv${i}][${i+1}:v]overlay=0:0[final${i}]`);
 }
 filter.push('[final0][final1][final2][final3]concat=n=4:v=1:a=0,format=yuv420p[out]');
 ff(...args,'-filter_complex',filter.join(';'),'-map','[out]','-an','-c:v','libwebp_anim','-quality','69','-compression_level','4','-loop','0','-fps_mode','passthrough',media+'ride.webp');
 console.log('ride.webp',statSync(media+'ride.webp').size,'bytes');
}
try{
 const targets=process.argv.slice(2);
 for(const job of [cover,sound,motion])if(!targets.length||targets.includes(job.name))await job();
}finally{await browser.close()}
