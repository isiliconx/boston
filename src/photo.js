import {streetGlass,streetPhotoName} from './landmark-photo.js';
import {$,show,setText,toast} from './common.js';

// A viewfinder, not another camera world. The shutter samples the same
// WebGL frame the player saw. No HUD, hidden identifiers or network writes.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

export class Viewfinder {
 constructor(game){this.g=game;this.lens=null;this.pending=false;this.busy=false;this.restore=false}
 toggle(){
  const {g}=this,w=g.world;
  if(this.lens){this.close();return}
  if(!w)return;
  this.oldHUD=g.hud;this.tabbed=false;
  g.hud=false;g.guideDismissed=true;g.journey.clear();
  w.releaseKeys?.();
  this.lens=w.lens={x:.5,y:.5,ev:0,depth:0,mm:0};this.framing=null;
  this.events=new AbortController();
  const {signal}=this.events,c=w.canvas;
  document.addEventListener('pointerdown',()=>{this.tabbed=false},{signal,capture:true});
  window.addEventListener('resize',()=>this.changed(),{signal});
  let start=null;
  c.addEventListener('pointerdown',e=>{
   start=e.isPrimary&&e.button===0?{x:e.clientX,y:e.clientY,id:e.pointerId}:null;
  },{signal});
  c.addEventListener('pointercancel',()=>{start=null},{signal});
  c.addEventListener('pointerup',e=>{
   if(start?.id!==e.pointerId||Math.hypot(e.clientX-start.x,e.clientY-start.y)>6||!w.optics)return;
   const b=c.getBoundingClientRect();
   this.lens.x=clamp((e.clientX-b.x)/b.width,.003,.997);
   this.lens.y=clamp(1-(e.clientY-b.y)/b.height,.003,.997);
   this.lens.depth=1;
   this.changed();
  },{signal});
  g.renderStatic();this.changed();
 }
 close(reset=false){
  if(reset)this.restore=false;
  if(!this.lens)return;
  const {g}=this;
  this.events.abort();this.events=null;
  this.lens=null;this.pending=false;
  if(g.world)g.world.lens=null;
  g.hud=this.oldHUD;g.dirty=true;
  show('meter',false);show('viewfinder',false);show('streetGlass',false);
  if(!reset)g.renderStatic();
 }
 changed(){
  const {g,lens:l}=this;
  const depth=!!g.world?.optics;
  show('viewfinder');show('focal',depth);
  setText('focal',l.depth?'Spot focus':'All sharp');
  $('focal').setAttribute('aria-pressed',String(!!l.depth));
  setText('photoEV',(l.ev>0?'+':'')+l.ev.toFixed(1)+' EV');
  $('darker').disabled=l.ev<=-1.5;$('lighter').disabled=l.ev>=1.5;
  $('shutter').disabled=this.busy||this.pending;
  const output=g.world.frameSize(true);
  $('shutter').title='Save PNG · '+output.width+' × '+output.height+' (Enter)';
  $('meter').style.left=l.x*100+'%';$('meter').style.top=(1-l.y)*100+'%';
  show('meter',!!l.depth);
  this.framing=null;this.updateGlass();
  g.dirty=true;
 }
 updateGlass(){
  const {g,lens:l}=this;
  if(!l)return;
  const s=g.world?.passage,city=!!s?.street,held=city&&s.auto;
  const mm=city?Math.round(l.mm):0;
  const signature=[city,held,mm,g.paused,g.journey.live].join('/');
  if(signature===this.framing)return;
  this.framing=signature;
  show('streetGlass',city);
  if(city){
   for(const button of $('streetGlass').querySelectorAll('button')){
    const value=+button.dataset.do.slice(5);
    button.setAttribute('aria-pressed',String(value===mm));
    button.setAttribute('aria-label',value?value+' millimeters':'Free framing');
   }
   setText('streetMM',streetGlass.includes(mm)?'mm':mm+' mm');
  }
  const note=g.paused?'Paused':held?'Walk held · service continues':g.journey.live?'Live service continues':
   city?'Trains keep running':g.run.automatic?'Train keeps moving':'Driving · controls still active';
  setText('lensNote',(g.world?.optics?'Tap to focus · ':'')+'Drag to look · '+note);
 }
 action(name){
  if(name==='photo'){this.toggle();return true}
  if(!this.lens)return false;
  if(name.startsWith('glass')&&this.g.world?.passage?.street&&streetGlass.includes(+name.slice(5))){
   this.lens.mm=+name.slice(5);this.changed();
  }else if(name==='photoSave'){
   if(!this.pending&&!this.busy){this.pending=true;this.changed()}
  }else if(name==='focus'){this.lens.depth=this.lens.depth?0:1;this.changed()}
  else if(name==='darker'||name==='lighter'){
   this.lens.ev=clamp(this.lens.ev+(name==='darker'?-.5:.5),-1.5,1.5);
   this.changed();
  }else return false;
  return true;
 }
 // The shutter draws one frame at full detail, not an enlargement of
 // a reduced preview. Restore just before the next draw: resizing directly
 // after toBlob clears the canvas before the browser can present the photo.
 beforeDraw(){
  const {g}=this,w=g.world;
  if(this.pending){
   const target=w.frameSize(true);
   if(w.canvas.width!==target.width||w.canvas.height!==target.height){
    w.resize(true);this.restore=true;
   }
   if(this.restore)g.dirty=true;
   return true;
  }
  if(!this.restore)return false;
  this.restore=false;w.resize();return true;
 }
 // Call synchronously after renderer.render. WebGL discards its default
 // buffer after presentation; a later screen read can otherwise save black.
 frame(){
  if(this.lens)this.updateGlass();
  if(!this.pending)return;
  this.pending=false;this.busy=true;
  const {g}=this,w=g.world,serial=g.generation;
  const filename=['Headway',g.run.path.route,streetPhotoName(w.passage,this.lens)||(g.journey.outside?'platform':w.view),new Date().toISOString().slice(0,19).replaceAll(':','')].join('-')+'.png';
  const done=blob=>{
   this.busy=false;
   if(this.lens)this.changed();
   if(g.generation!==serial)return;
   if(!blob||blob.size<128){toast('No image was saved. Try the shutter again.');return}
   const url=URL.createObjectURL(blob),a=document.createElement('a');
   a.href=url;a.download=filename;
   document.body.appendChild(a);a.click();a.remove();
   setTimeout(()=>URL.revokeObjectURL(url),60000);
  };
  try{w.canvas.toBlob(done,'image/png')}catch{done(null)}
 }
 key(e){
  const k=e.key.toLowerCase();
  if(k==='o'){e.preventDefault();if(!e.repeat)this.toggle();return true}
  if(!this.lens)return false;
  if(k==='escape'||k==='h'){e.preventDefault();if(!e.repeat)this.close();return true}
  if(k==='tab')this.tabbed=true;
  if(k==='enter'&&!(this.tabbed&&e.target?.matches?.('button'))){
   e.preventDefault();if(!e.repeat)this.action('photoSave');
   return true;
  }
  return false;
 }
}
