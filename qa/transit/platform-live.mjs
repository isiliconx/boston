import {readFileSync} from 'node:fs';
import {fetchFleet} from '../../src/transit.js';
import {PlatformService} from '../../src/platform-service.js';

const network=JSON.parse(readFileSync(new URL('../../data/network.json',import.meta.url)));
const sample=await fetchFleet(network,{signal:AbortSignal.timeout(60_000)});
const service=new PlatformService({network});
const restrictions=[
  ['Red-1-0','Kendall/MIT'],['Red-1-1','Kendall/MIT'],
  ['Orange-3-1','Forest Hills'],['Orange-3-0','Oak Grove'],
  ['Blue-6-0','Airport'],['Blue-0-1','Orient Heights'],
  ['Green-B-812-1','Arlington'],['Mattapan-_-1','Milton'],
];
const rows=restrictions.map(([id,name])=>{
  const path=network.paths.find(x=>x.id===id),stop=path.stops.find(s=>s.name===name);
  const run={path,frame:{},stop,light:path.route.startsWith('Green')||path.route==='Mattapan',vehicle:{id:'fixture-left'}};
  const wait=service.wait({run,mode:'live',now:sample.fetchedAt});
  const q=wait.update({fleet:sample.vehicles,now:sample.fetchedAt});
  return {station:name,path:id,eligible:q.canWait,phase:q.phase,
    next:q.next?{id:q.next.id,headsign:q.next.headsign,direction:q.next.direction,eta:Math.ceil(q.next.eta),source:q.next.etaSource}:null};
});
console.log(JSON.stringify({fetchedAt:new Date(sample.fetchedAt*1000).toISOString(),counts:sample.counts,rows},null,2));
