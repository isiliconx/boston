import {icon} from './icons.js';
import {lineTint,lineOf,routeSymbol,ink} from './service.js';
export {icon};
export const $=id=>document.getElementById(id);
export const esc=t=>String(t??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
export const badge=(route,size='')=>'<span aria-hidden="true" class="badge '+size+'" style="--tint:'+lineTint(route)+'">'+esc(routeSymbol(route))+'</span>';
export const tint=route=>{
  const root=document.documentElement;
  root.style.setProperty('--route',lineTint(route));
  root.style.setProperty('--routeText',ink[lineOf(route)]);
};
export const miniLink=(name,url)=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(name)+'</a>';
export const present=(n,names)=>names[n]||n;
export const time4=hour=>{
 const all=Math.round(hour*60)%1440,h=Math.floor(all/60);
 return String(h%12||12)+':'+String(all%60).padStart(2,'0')+(h>=12?' PM':' AM');
};
const bostonClock=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'numeric',minute:'2-digit',hour12:true});
const military=new Intl.DateTimeFormat('en-GB',{timeZone:'America/New_York',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export const localClock=seconds=>bostonClock.format(seconds*1000);
export const hourOf=seconds=>{const [h,m]=military.format(seconds*1000).split(':').map(Number);return h+m/60};
export const weatherNames={clear:'Clear',clouds:'Cloudy',rain:'Rain',mist:'Fog',snow:'Snow'};
export const weatherIcon=name=>name==='clear'?'sunny':name;
const waiting=new Map();
export const loadAsset=async (name,raw=false)=>{
 if(waiting.has(name))return waiting.get(name);
 const job=(async()=>{
  const tag=document.getElementById('bin-'+name);
  let bytes;
  if(tag){
   if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(tag.textContent);
   else{
    const binary=atob(tag.textContent);bytes=new Uint8Array(binary.length);
    for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
   }
   tag.remove();
  }else{
   const response=await fetch('./assets/'+name+'.bin');
   if(!response.ok)throw new Error('Could not load '+name+' (HTTP '+response.status+'). Try reloading this page.');
   bytes=new Uint8Array(await response.arrayBuffer());
  }
  if(raw&&(bytes[0]!==31||bytes[1]!==139))return bytes.buffer;
  if(bytes[0]!==31||bytes[1]!==139)throw new Error('Missing data for '+name+'. Please reload.');
  if(!window.DecompressionStream)throw new Error('A current version of Safari, Chrome, Firefox, or Edge is needed to load the geographic data.');
  const zip=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const response=new Response(zip);
  return raw?response.arrayBuffer():response.json();
 })();
 waiting.set(name,job);
 try{return await job}catch(e){waiting.delete(name);throw e}
};
let toastTimer;
export function toast(message,ms=3300){
 const el=$('toast');el.textContent=message;el.hidden=false;
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,ms);
}
export const setText=(id,value)=>{const el=$(id);if(el&&el.textContent!==String(value))el.textContent=value};
export const setHTML=(id,markup)=>{const el=$(id);if(el&&el._last!==markup){el.innerHTML=markup;el._last=markup}};
export const show=(id,visible=true)=>{const el=$(id);if(el)el.hidden=!visible};
export const nextPaint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
export function panel(topic,title,html){
 const el=$('modal');el.dataset.topic=topic;$('modalTitle').textContent=title;$('dialogBody').innerHTML=html;
 if(!el.open)el.showModal();
 el.scrollTop=0;
}
export function dismiss(){const el=$('modal');if(el.open)el.close()}
export const previews=PREVIEW_ASSETS;
export const options=(values,current)=>Object.entries(values).map(([v,n])=>'<option value="'+esc(v)+'"'+(v===String(current)?' selected':'')+'>'+esc(n)+'</option>').join('');
export const linkBtn=(name,action)=>'<button class="soft stretch" data-do="'+action+'">'+name+icon('next',16)+'</button>';
