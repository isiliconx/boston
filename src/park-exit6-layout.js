import packet from '../data/park-pathways.json' with {type:'json'};
import {PARK_EXIT6_TRAVERSE_SECONDS} from './park-exit6-profile.js';
const f=Object.freeze,edgeIds=new Map(packet.edges.map(e=>[e[0],e]));
const node=k=>{const r=packet.nodes[k];return r&&f({id:k,lon:r[0],lat:r[1],level:r[2],kind:r[3],sign:r[4]});};
export const parkPath=k=>{
 const r=edgeIds.get(k);return r&&f({id:r[0],from:node(r[1]),to:node(r[2]),mode:r[3],both:r[4],metres:r[5],risers:r[6],time:r[7],facility:r[8],sign:r[9]});
};
export const parkNode=node;
const itinerary=f(['000','020','021','091'].map(id=>parkPath('pktrm-'+id)));
const stop=itinerary[0].from,stile=itinerary[1],approach=itinerary[2],flight=itinerary[3];
const door=flight.to,toe=flight.from;
const geoMetres=(a,b)=>f([(a.lon-b.lon)*82200,(b.lat-a.lat)*111100]);
const reverse=geoMetres(door,toe),length=Math.hypot(...reverse),north=reverse[1]/length,east=reverse[0]/length;
const modelGeo=(lo,la)=>{const x=(lo-door.lon)*82200,z=(door.lat-la)*111100;return f([north*x-east*z,east*x+north*z+length]);};
const world=(x,s)=>f([door.lon+(north*x+east*(s-length))/82200,door.lat-(north*(s-length)-east*x)/111100]);
const gateAnchor=modelGeo(stile.from.lon,stile.from.lat);
// The door opens out onto the actual Tremont sidewalk. The local floor
// geometry is a reconstruction: a horizontal vector between two GTFS
// control pins is not the route's surveyed slope, opening width or offset.
export const PARK_EXIT6=f({stop,door,toe,stile,approach,flight,itinerary,
 length,rise:12.15,terminalHalf:.53,beltHalf:.52,
 upperClearance:.69,gateX:.34,gateS:-5.0292,slitHalf:.355,gateAnchor,
 lowerFloor:f([-2.29,2.12,-14.1,-.012]), surfaceLevel:11.738,frame:f({east,north,world,modelGeo}),
 layoutMeasured:false,trackJoined:false, liveStatus:false, travel:PARK_EXIT6_TRAVERSE_SECONDS,
 district:'Tremont / Park Street',scope:'the photographed southbound one-way exit only',
 visual:f({bottom:'https://commons.wikimedia.org/wiki/File:Escalator_from_southbound_Red_Line_at_Park_Street_station,_November_2026.jpg',
  top:'https://commons.wikimedia.org/wiki/File:Southbound_exit-only_kiosk_at_Park_Street_station,_March_2015.JPG',
  temple:'https://commons.wikimedia.org/wiki/File:Closed_Temple_Place_exit_at_Park_Street_station,_May_2026.jpg',
  bottomPhoto:f({lon:-71.062237,lat:42.356178,heading:225,eqFocalMm:23}),
  topPhoto:f({lon:-71.062428,lat:42.355929,heading:22.5}),
  opticalDate:'2026-11-17',upperAlsoSeen:'2015-03-29',experimental:true})});
export const PARK_PATHWAY_DATA=f({version:packet.version,checksum:packet.hash,count:packet.edges.length,
 nodes:Object.keys(packet.nodes).length,levels:packet.levels,source:packet.source});
