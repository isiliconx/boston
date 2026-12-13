// Shared registration for site-specific ceiling and wall sections.
// The station ID alone does not determine access: Ashmont, for example,
// has both the paid Red approach and a public trolley walk.
import {coastTheme,coastRoom} from './hall-coast.js';
import {coreTheme,coreRoom} from './hall-core.js';
import {horizonTheme,horizonRoom} from './hall-horizon.js';
import {southwestTheme,southwestRoom} from './hall-southwest.js';
import {tremontTheme,tremontRoom} from './hall-tremont.js';
const families=[
 [coastTheme,coastRoom],
 [coreTheme,coreRoom],
 [horizonTheme,horizonRoom],
 [southwestTheme,southwestRoom],
 [tremontTheme,tremontRoom]
];

export function hallSection(id,paid){
 if(!paid)return null;
 for(const [describe,build] of families){
  const spec=describe(id);
  if(spec)return {spec,build};
 }
 return null;
}

export function applySectionPalette(p,c,m){
 const selected=hallSection(p.id,p.paid);
 if(!selected)return c;
 for(const role of ['floor','beam','wall','top','base','stripe','accent','rail']){
  const field=selected.spec[role];
  if(!field)continue;
  if(!m[field])throw Error('Unknown '+p.id+' station finish: '+field);
  c[role]=m[field];
 }
 return c;
}
