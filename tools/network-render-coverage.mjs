import {writeFileSync} from 'node:fs';
import net from '../data/network.json' with {type:'json'};
import {sectionAt} from '../src/geometry.js';
const family=(p,s)=>sectionAt(p,s.d).type;
const groups=Object.fromEntries([...new Set(net.paths.map(p=>p.route))].sort().map(route=>{
 const paths=net.paths.filter(p=>p.route===route),stops=new Map();
 for(const p of paths)for(const s of p.stops){
  const key=s.parentId??s.id,entry=stops.get(key)??{id:key,name:s.name,types:new Set()};
  entry.types.add(family(p,s));stops.set(key,entry);
 }
 return [route,{patterns:paths.length,primary:paths.filter(p=>p.primary).length,
  stops:[...stops.values()].map(s=>({...s,types:[...s.types].sort()})).sort((a,b)=>a.name.localeCompare(b.name))}];
}));
const stations=new Set(Object.values(groups).flatMap(g=>g.stops.map(s=>s.id))).size;
const output={stations,patterns:net.paths.length,primary:net.paths.filter(p=>p.primary).length,groups};
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(output,null,2)+'\n');
else console.log(JSON.stringify(output,null,2));
