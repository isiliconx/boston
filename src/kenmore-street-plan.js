import {KENMORE_WEST_EXTENT,KENMORE_WEST_SOUTH_CURB,KENMORE_WEST_SOUTH_APRON,spliceWesternStreet} from './kenmore-west-plan.js';
import {makeKenmoreCirculation} from './kenmore-circulation.js';
import {project} from './geometry.js';
import mapped from '../data/kenmore-surface.json' with {type:'json'};

const D=makeKenmoreCirculation().anchor;
const local=([a,b])=>{const p=project(b,a);return [p.x-D.x,p.z-D.z];};
const point=p=>p.map(local);
const f=Object.fromEntries(Object.entries(mapped).filter(([k])=>k!=='sources').map(([k,v])=>[k,Array.isArray(v[0][0])?v.map(point):point(v)]));
export const KENMORE_STREET=Object.freeze(f);
export const KENMORE_SOUTH_CURB=Object.freeze(spliceWesternStreet(KENMORE_WEST_SOUTH_CURB,[[-54,15.35],[-20,17.15],[1.5,17.08],[26.75,16.55],[48,16.65],[78.2,16.81]],-58.9));
export const KENMORE_SOUTH_APRON=Object.freeze(spliceWesternStreet(KENMORE_WEST_SOUTH_APRON,[[-54,19.25],[-20,21.81],[1.5,22],[26.75,23.03],[48,21.68],[78.2,21.2]],-58.9));
export const KENMORE_SOUTH_RED=Object.freeze([...KENMORE_SOUTH_CURB,...[...KENMORE_SOUTH_APRON].reverse()]);
export const KENMORE_SOUTH_GREY=Object.freeze([...KENMORE_SOUTH_APRON,[78.2,37.8],[KENMORE_WEST_EXTENT.minX,37.8]]);
export const KENMORE_CENTRE=Object.freeze([...f.islandSouth,...f.islandNorth.toReversed()]);
export const KENMORE_GRASS=Object.freeze([...f.islandNorth.map(([x,z])=>[x,z+.21]),
   ...f.islandNorth.toReversed().map(([x,z],i)=>[x,z+Math.max(1.2,6.60-i*.077)])]);
