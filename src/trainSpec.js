const heavy={
  cars:6, launch:0.95, service:1.10, wheel:.3556,
  metal:true, threshold:1.23, sill:.98, windowBottom:2.09, windowTop:2.98,
  shell:0xe4e9e8, roof:0x8e9698, lower:0x464d50, face:0x222729,
  wall:0xdfddd0, polymer:0x64716e, rail:0xe8bc23, glass:0x8ab4bc, deck:0x9da1a3,
  nose:.24, doorW:1.626, doorH:1.906, bogieAxle:2.083,
};
const green={
  cars:2, launch:1.16, service:1.25, wheel:.326, nose:.27, 
  routeName:'Green Line', shell:0xd7d9cf, roof:0x8a9491, lower:0x2c413e, face:0x29463e, rail:0xe5c338,
  glass:0x759e9b, wall:0xd7d8cc, polymer:0x657470, deck:0xb0afaa,
  pantograph:true, bogieAxle:1.92, doorH:1.99, doorwayOffset:0,
  articulated:true, wheelbase:7.24,
  map:['Park St','Govt Ctr','Haymarket','North Station','Lechmere'],
};
export const FLEET=Object.freeze({
  red:{...heavy, id:'red', series:'1900-series CRRC', base:1900, width:3.048, length:21.279, H:3.753, shoulder:3.49, floor:1.245, minPlatform:1.232, wheelbase:7.7725,
       paint:0xcd1823, seats:0xc83232, routeName:'Red Line', fallback:'ALEWIFE', doors:[-6.75,-2.25,2.25,6.75], map:['Alewife','Harvard','Kendall/MIT','Park St','South Station','JFK/UMass']},
  red15:{...heavy,id:'red15',series:'01500-series Pullman-Standard',base:1500,width:3.048,length:21.20,H:3.76,shoulder:3.48,floor:1.245,minPlatform:1.232,wheelbase:7.72,
       paint:0xb12a32,face:0xd2c5a9,metal:false,shell:0xdfdbca,roof:0x9c9b91,rail:0xd6dad9,seats:0x624e63,nose:.145,heavyOld:true,routeName:'Red Line',fallback:'ASHMONT',
       doors:[-6.78,-2.26,2.26,6.78],map:['Alewife','Harvard','Kendall/MIT','Park St','South Station','JFK/UMass']},
  red16:{...heavy,id:'red16',series:'01600-series Pullman-Standard',base:1600,width:3.048,length:21.20,H:3.76,shoulder:3.48,floor:1.245,minPlatform:1.232,wheelbase:7.72,
       paint:0xb12a32,face:0xd3c9b4,metal:false,shell:0xdfdbca,roof:0x9c9b91,rail:0xd6dad9,seats:0x624e63,nose:.145,heavyOld:true,routeName:'Red Line',fallback:'ASHMONT',
       doors:[-6.78,-2.26,2.26,6.78],map:['Alewife','Harvard','Kendall/MIT','Park St','South Station','JFK/UMass']},
  red17:{...heavy,id:'red17',series:'01700-series UTDC',base:1700,width:3.048,length:21.27,H:3.76,shoulder:3.48,floor:1.245,minPlatform:1.232,wheelbase:7.72,
       paint:0xb92432,face:0xdbd4bf,metal:false,shell:0xe0ddd1,roof:0xa8a8a0,rail:0xd6dad9,seats:0x65526e,nose:.16,heavyOld:true,routeName:'Red Line',fallback:'ASHMONT',
       doors:[-6.78,-2.26,2.26,6.78],map:['Alewife','Harvard','Kendall/MIT','Park St','South Station','JFK/UMass']},
  red18:{...heavy, id:'red18', series:'01800-series Bombardier', base:1800, width:3.048, length:21.279, H:3.753, shoulder:3.51, floor:1.245, minPlatform:1.232, wheelbase:7.77,
       paint:0xbe2431, face:0xafbbbd, rail:0xd6dad9, seats:0x716e82, nose:.19, routeName:'Red Line', fallback:'ALEWIFE', doors:[-6.75,-2.25,2.25,6.75], map:['Alewife','Harvard','Kendall/MIT','Park St','South Station','JFK/UMass']},
  orange:{...heavy, id:'orange',series:'1400-series CRRC',base:1400,width:2.819,length:19.914,H:3.651,shoulder:3.4,floor:1.137,minPlatform:1.118,threshold:1.118,sill:.86,
       windowBottom:2.00,windowTop:2.88,wheelbase:7.0865,paint:0xe78424,seats:0xe55e1b,routeName:'Orange Line',fallback:'FOREST HILLS', doors:[-5.96,0,5.96], map:['Oak Grove','Malden Ctr','Wellington','North Station','Downtown Crossing','Back Bay','Forest Hills']},
  blue:{...heavy,id:'blue',series:'0700-series Siemens',base:700,width:2.819,length:14.884,H:3.899,shoulder:3.56,floor:1.128,minPlatform:1.12,threshold:1.12,sill:.93,
       windowBottom:1.99,windowTop:2.95,wheel:.335,wheelbase:5.23,bogieAxle:1.83,nose:.36,doorW:1.34,doorH:1.92,paint:0x2580b4,face:0xaab8bc,wall:0xb5c5cb,
       rail:0xd6dad9,seats:0x172b53,polymer:0x758e9c,deck:0x626b82,pantograph:true,routeName:'Blue Line',fallback:'WONDERLAND',doors:[-3.65,3.65],map:['Bowdoin','State','Aquarium','Airport','Orient Heights','Revere Beach','Wonderland']},
  type7:{...green,id:'type7',series:'Type 7 Kinki-Sharyo',base:3675,width:2.616,length:21.946,H:3.56,shoulder:3.3,floor:.977,minPlatform:.335,threshold:.938,sill:.57,
       windowBottom:1.95,windowTop:2.81,nose:.20,doorW:1.23,doorH:1.91,artLength:.98,paint:0x24754c,trimBand:0x298052,rail:0xd6dad9,seats:0x28654d,face:0xcecec0,
       fallback:'PARK STREET', doors:[-9.37,-3.65,3.65]},
  type8:{...green,id:'type8',series:'Type 8 AnsaldoBreda',base:3828,width:2.616,length:22.555,H:3.56,shoulder:3.28,floor:.40,minPlatform:.355,threshold:.398,sill:.37,
       windowBottom:1.85,windowTop:2.79,nose:.36,doorW:1.36,doorH:2.31,artLength:1.89,paint:0x28826c,metal:true,shell:0xe1e7e9,seats:0x26534d,rail:0xd6dad9,face:0x3d4e4a,
       fallback:'GOVERNMENT CENTER',doors:[-9.55,-4.20,4.20]},
  type9:{...green,id:'type9',series:'Type 9 CAF',base:3914,width:2.616,length:22.555,H:3.658,shoulder:3.33,floor:.40,minPlatform:.36,threshold:.397,sill:.30,
       windowBottom:1.70,windowTop:2.75,nose:.58,doorW:1.36,doorH:2.43,artLength:1.45,paint:0x237656,metal:true,shell:0xe1e5e7,seats:0x176847,face:0x263b38,
       fallback:'RIVERSIDE',doors:[-5.66,5.66]},
  pcc:{id:'pcc',series:'Pullman-Standard Wartime PCC',base:3087,width:2.54,length:14.021,H:3.302,shoulder:3.02,floor:.89,minPlatform:.27,threshold:.87,sill:.465,
       windowBottom:1.805,windowTop:2.62,nose:1.04,doorW:1.18,doorH:1.75,paint:0xe69428,lower:0xbc7229,shell:0xeee3bd,roof:0xbdb49a,seats:0x47796a,face:0xece2bd,
       heritage:true,wall:0xcacdba,polymer:0x687e77,rail:0xd6dad9,glass:0x8eb4b3,deck:0x888e83,
       wheel:.31,wheelbase:3.76,bogieAxle:1.67,launch:1.16,service:1.18,cars:1,pole:true,
       routeName:'Mattapan',fallback:'MATTAPAN–ASHMONT',doors:[-5.20,1.07],map:['Ashmont','Cedar Grove','Butler','Milton','Central Ave','Valley Rd','Capen St','Mattapan']}
});
export function normalizeRoute(route) {
  if(typeof route==='object')route=route?.id;
  const r=String(route||'').toLowerCase();
  if(r.startsWith('green'))return 'green';
  if (r==='mattapan'||r.startsWith('ashmont-mattapan'))return 'pcc';
  if(r==='orange'||r==='blue')return r;
  return 'red';
}
export function chooseFleet(route,label,variant) {
  const r=normalizeRoute(route);
  const nums=String(label||'').match(/\d{3,5}/g)?.map(Number)||[];
  const requested=String((typeof variant==='object'?variant.fleet:variant)||'').toLowerCase().replace(/[^a-z0-9]/g,'');
  if(r==='green') {
    const exact=requested.match(/^(?:type)?([789])$/)?.[1];
    if(exact)return 'type'+exact;
    const n=nums[0];
    if(n>=3900&&n<=3923)return 'type9';
    if(n>=3600&&n<=3719)return 'type7';
    return 'type8';
  }
  if(r==='red') {
    const ranges=[[1500,1523],[1600,1651],[1700,1757],[1800,1885]];
    const exact=ranges.findIndex(([a],i)=>requested==='red'+(15+i)||Number(requested)===a);
    if(exact>=0)return 'red'+(15+exact);
    const found=ranges.findIndex(([a,b])=>nums[0]>=a&&nums[0]<=b);
    if(found>=0)return 'red'+(15+found);
  }
  return r;
}
export function serialFor(profile,label,index) {
  const ranges={red:[1900,2151],red15:[1500,1523],red16:[1600,1651],red17:[1700,1757],red18:[1800,1885],orange:[1400,1551],blue:[700,793],type7:[3600,3719],type8:[3800,3894],type9:[3900,3923],pcc:[3000,3346]};
  const [a,b]=ranges[profile.id];
  const raw=String(label||'').match(/\d{3,5}/g)||[];
  const source=Number(raw[index]);
  const n=source>=a&&source<=b?source:profile.base+index;
  return String(n).padStart(profile.id==='blue'?4:profile.heavyOld||profile.id==='red18'?5:1,'0');
}
export function sideDoors(p,side) {
  if(p.heritage)return side===1?p.doors:[];
  if(p.id==='type7'||p.id==='type8')return side===1?p.doors:p.doors.map(z=>-z).sort((a,b)=>a-b);
  return p.doors;
}
export function carSideX(p,y) {
  const v=y<p.windowBottom?Math.min(1,Math.max(0,(y-p.threshold)/(p.windowBottom-p.threshold))):
    1-.085*Math.pow(Math.max(0,(y-p.windowTop)/(p.H-p.windowTop)),1.15);
  return p.width*.5 - .091*(1-v) - .115*Math.max(0,(p.threshold-y)/(p.threshold-p.sill));
}
export function insideFloor(p,z) {
  if(p.id==='type9')return p.floor+(Math.abs(z)>6.62?.28:0);
  if(p.id==='type8')return p.floor+(Math.abs(z)>6.25?.44:0);
  return p.floor;
}
