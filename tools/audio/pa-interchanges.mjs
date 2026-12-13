// Derive the extra whole-call PA bank from the actual game cue templates.
import {readFileSync} from 'node:fs';
import {announcementCues} from '../../src/audio.js';
const paths=JSON.parse(readFileSync('data/network.json','utf8')).paths;
const models=new Set(['Park Street','Government Center','Downtown Crossing','State','Airport','North Station','Haymarket','Ashmont']);
const boardAt=new Set(['Park Street','Kendall/MIT','Charles/MGH','Milton']);
const out=new Map();
for(const p of paths){
 for(const s of p.stops){
  const seed={route:p.route,station:s.name,side:s.side,headsign:p.headsign};
  for(const kind of [models.has(s.name)?'approach':null,s.name==='Park Street'?'next':null,boardAt.has(s.name)?'arrive':null]){
   if(!kind)continue;
   const {voice,keys}=announcementCues({kind,...seed});
   if(keys.length<2||keys.includes('end')||kind==='next'&&keys.length<3)continue;
   const key='full:'+keys.join('|');
   if(!out.has(voice+'#'+key))out.set(voice+'#'+key,{voice,kind,key,keys,...seed});
  }
 }
}
process.stdout.write(JSON.stringify([...out.values()].sort((a,b)=>a.voice.localeCompare(b.voice)||a.key.localeCompare(b.key))));
