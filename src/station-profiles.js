import {CANOPY_HALF,CHARLES_HALF} from './charles-layout.js';
// Station-specific visual references and known geometry caveats are linked in docs/stations.md.
export const routeColor = {Red:'#c92b36',Orange:'#ea8334',Blue:'#1786bc',Mattapan:'#bb202d'};
export function lineColor(route) {return routeColor[route]??'#18865c'}
export function lightRail(route){return route==='Mattapan'||route.startsWith('Green')}
export function gaugeEnvelope(route){
  if(route==='Red')return {edge:1.61,height:1.22,boreY:5.24};
  if(route==='Orange'||route==='Blue')return {edge:1.481,height:1.105,boreY:5.24};
  if(route==='Mattapan')return {edge:1.36,height:.22,boreY:5.24};
  return {edge:1.405,height:.34,boreY:5.24};
}
const s=(wall,floor,column,kind,details={})=>({wall,floor,column,kind,...details});
const known=new Map([
  ['harvard',s('#a75b47','#89807b','#9b513e','atrium',{wallTex:'brick',floorTex:'harvardTile',floorU:1.82,floorD:1.95,roof:7.6,stair:true,single:true,trim:'cream',harvard:'lower'})],
  ['porter',s('#9c6943','#97928a','#98705e','atrium',{wallTex:'brick',floorTex:'paver',roof:7.4,stair:true,single:true,trim:'cream'})],
  ['davis',s('#c38864','#9d7467','#9b6957','brick',{wallTex:'brick',floorTex:'paver',roof:5.4})],
  ['central',s('#ccc1a8','#867f73','#5a594d','old',{wallTex:'glaze',floorTex:'paver'})],
  ['kendallmit',s('#d5cbb8','#b6a88b','#ab3a31','kendall',{wallTex:'glaze',floorTex:'kendallTile',feature:'band',roof:5.23,width:4.34,floorU:1.72,floorD:1.72})],
  ['charlesmgh',s('#c4ac87','#a6a397','#55595b','charles',{shelter:'cantilever',roof:4.26,canopy:CANOPY_HALF/CHARLES_HALF})],
  ['parkstreet-red',s('#c8c4b7','#918b82','#a53336','old',{wallTex:'smalltile',floorTex:'paver',roof:5.1,extra:true,stair:true,parkLevel:'red'})],
  ['parkstreet-green',s('#c7c5b8','#a99f92','#a1a7a2','park',{wallTex:'glaze',floorTex:'brick',floorU:1.72,floorD:1.16,roof:5.55,extra:true,stair:true,parkLevel:'green'})],
  ['downtowncrossing-red',s('#c7bda8','#827971','#b96e62','old',{wallTex:'smalltile',floorTex:'paver',roof:5.5,extra:true,stair:true})],
  ['downtowncrossing-orange',s('#d0c5b6','#87827b','#845d4a','old',{wallTex:'smalltile',floorTex:'paver',roof:5.1,extra:true,stair:true})],
  ['southstation',s('#dad5c8','#ac9784','#8a8884','south',{wallTex:'glaze',floorTex:'paver',roof:5.5,extra:true,stair:true})],
  ['broadway',s('#cdc7b6','#a18477','#474945','old',{wallTex:'smalltile',floorTex:'paver',roof:5.1})],
  ['jfkumas',s('#a5a59a','#877f73','#696d69','canopy',{shelter:'rib',canopy:.86})],
  ['jfk',s('#a5a59a','#877f73','#696d69','canopy',{shelter:'rib',canopy:.86})],
  ['ashmont-red',s('#c1b5a2','#918b84','#44545f','topside',{roof:5.6,shelter:'peak',canopy:.91})],
  ['ashmont-mattapan',s('#d7cbbb','#a49e90','#55707a','topside',{shelter:'peak',canopy:.95,miniHigh:true,narrow:true})],
  ['mattapan-mattapan',s('#d5b696','#99948b','#545e58','trolley',{shelter:'rib',canopy:.62,miniHigh:true})],
  ['capenstreet',s('#babeb5','#857e71','#676c63','trolley',{shelter:'small',canopy:.3})],
  ['valleyroad',s('#babeb5','#918673','#76766b','trolley',{shelter:'none',canopy:.0})],
  ['centralavenue',s('#a9aaa0','#99928a','#6f665a','trolley',{shelter:'small',canopy:.3})],
  ['milton',s('#ada8a0','#999285','#666c64','trolley',{shelter:'small',canopy:.45})],
  ['butler',s('#ada8a0','#999285','#666c64','trolley',{shelter:'small',canopy:.27})],
  ['cedargrove',s('#ada8a0','#999285','#666c64','trolley',{shelter:'small',canopy:.3})],
  ['aquarium',s('#dbd6cf','#ae8976','#345d75','aquarium',{roof:7.55,wallTex:'smalltile',floorTex:'paver',curve:true,stair:true,glass:true})],
  ['state-orange',s('#c1b299','#8d7c6e','#ce672f','state',{wallTex:'smalltile',floorTex:'paver',roof:5.5,stair:true,single:true})],
  ['state-blue',s('#d7c9af','#82838b','#33488a','old',{wallTex:'smalltile',floorTex:'paver',roof:5.3,stair:true})],
  ['bowdoin',s('#b4b0a4','#8d8a80','#547586','bowdoin',{floorTex:'paver',roof:5.4,extra:true})],
  ['maverick',s('#d5d2c6','#908b82','#506776','modern',{roof:5.9,wallTex:'glaze',floorTex:'paver',stair:true})],
  ['wonderland',s('#bec2bf','#969b9a','#626b6d','canopy',{shelter:'peak',canopy:.95,roof:5.43,stair:true})],
  ['airport',s('#bfc5c3','#afb4ad','#5b6870','canopy',{shelter:'peak',canopy:.94,roof:5.53})],
  ['orientheights',s('#c9c5bb','#a09e91','#3f4f5c','canopy',{shelter:'slant',canopy:.82})],
  ['reverebeach',s('#bdc3c1','#9b9d97','#344c67','canopy',{shelter:'rib',canopy:.82})],
  ['southwestcorridor',s('#bdb296','#8d8c83','#66726c','canopy',{shelter:'slant',canopy:.76})],
  ['foresthills',s('#adab9e','#8f8a7d','#555c58','canopy',{shelter:'rib',canopy:.9,roof:6.39})],
  ['rouggles',s('#c9c7b9','#908b83','#645e50','canopy',{shelter:'peak',canopy:.92,roof:5.22})],
  ['ruggles',s('#b9b1a1','#8a8478','#5b574e','canopy',{shelter:'peak',canopy:.93,roof:6.3})],
  ['assembly',s('#d3d0bc','#ada89b','#d8d5c9','canopy',{outdoorPaving:'assembly',endFence:true,columnRound:true,shelter:'slant',roof:4.72,canopy:.75})],
  ['northstation',s('#d4d0c4','#c2bfb4','#9b9e9c','north',{wallTex:'glaze',floorTex:'paver',roof:6.02,stair:true,extra:true})],
  ['haymarket-green',s('#c7c5b1','#7f7c73','#596a61','old',{wallTex:'glaze',floorTex:'paver',roof:5.5})],
  ['haymarket-orange',s('#d9cdbb','#8f8375','#815c47','modern',{wallTex:'glaze',floorTex:'paver',roof:5.9})],
  ['governmentcenter-green',s('#e2e1d6','#a9a69e','#777f7b','gov',{wallTex:'glaze',floorTex:'paver',roof:6.7,stair:true,glass:true})],
  ['governmentcenter-blue',s('#dad3be','#8c8984','#586779','govblue',{wallTex:'smalltile',floorTex:'paver',roof:5.5,stair:true})],
  ['copley',s('#d6d1bd','#949185','#356749','historic',{wallTex:'glaze',floorTex:'concrete',roof:5.27,feature:'mosaic',stair:true})],
  ['arlington',s('#d3d0b9','#8a8173','#496f59','historic',{wallTex:'glaze',floorTex:'paver',roof:5.2,feature:'mosaic'})],
  ['boylston',s('#9d9b85','#807367','#455f4f','historic',{wallTex:'smalltile',floorTex:'paver',roof:5.13,feature:'mosaic',vintage:true})],
  ['hynesconventioncenter',s('#c5c5b8','#93897b','#3a6756','historic',{wallTex:'smalltile',floorTex:'paver',roof:5.07})],
  ['kenmore',s('#d2ccc2','#938c82','#7b807c','modern',{wallTex:'glaze',floorTex:'paver',roof:5.55,extra:true,stair:true})],
  ['scienceparkwestend',s('#b9bdb5','#969890','#5c6c68','topside',{shelter:'slant',canopy:.6})],
  ['lechmere',s('#c7caca','#a5a5a1','#525d64','glx',{shelter:'slant',canopy:.83,roof:4.95,stair:true})],
  ['unionsquare',s('#c6cbca','#a7aaa6','#586365','glx',{shelter:'slant',canopy:.67,roof:4.8})],
  ['eastsomerville',s('#c5ccc9','#abaeab','#576366','glx',{shelter:'slant',canopy:.65,roof:4.76})],
  ['gilmansquare',s('#c6c8c5','#a9a9a5','#556268','glx',{shelter:'slant',canopy:.66,roof:4.82,stair:true})],
  ['magounsquare',s('#c7ccc7','#adafaa','#586169','glx',{shelter:'slant',canopy:.67,roof:4.82,stair:true})],
  ['ballsquare',s('#c5ccca','#a9a9a5','#555e60','glx',{shelter:'slant',canopy:.68,roof:4.8,stair:true})],
  ['medfordtufts',s('#c6c9c3','#a9a9a2','#59646d','glx',{shelter:'slant',canopy:.68,roof:4.94,stair:true})],
  ['bostoncollege',s('#c4c8ba','#a9a29a','#475c52','tram',{shelter:'small',canopy:.48,terminal:true})],
  ['clevelandcircle',s('#c2c5b7','#98978e','#566b5e','tram',{shelter:'small',canopy:.42,terminal:true})],
  ['heathstreet',s('#bebeb2','#a6a197','#556d61','tram',{shelter:'small',canopy:.53,terminal:true})],
  ['riverside',s('#c1c1b8','#999a92','#56645b','canopy',{shelter:'rib',canopy:.72,terminal:true})],
  ['fenway',s('#c1c5bb','#999b91','#536e61','tram',{shelter:'small',canopy:.47})],
  ['reservoir',s('#bcc0b7','#9b978a','#51655c','tram',{shelter:'small',canopy:.66})],
  ['newtoncentre',s('#c1b59d','#908b81','#716b57','historicSurface',{shelter:'small',canopy:.62})]
]);
const sourceKey=stop=>stop.name.toLowerCase().replace(/[^a-z]/g,'');
export function profile(route,stop,type,direction,headsign='') {
  const key=sourceKey(stop);
  if(route==='Green-E'&&type==='street'&&(key==='fenwoodroad'||key==='riverway')){
    const inbound=direction===1;
    return s('#b2b0a7','#a8a59d','#454e50','curbside',{
      single:true,street:true,width:2.7,height:.092,streetEdge:key==='fenwoodroad'?(inbound?4.80:4.25):(inbound?5.65:8.25),
      shelter:key==='fenwoodroad'&&inbound?'small':'none',canopy:0,curbNoParking:key==='fenwoodroad'
    });
  }
  if(key==='harvard'&&(direction===1||/alewife/i.test(headsign)))return s('#d6c6a4','#92918c','#8c7760','atrium',{wallTex:'glaze',floorTex:'harvardTile',floorU:1.82,floorD:1.95,roof:6.04,stair:true,single:true,trim:'cream',harvard:'upper'});
  const model=known.get(key+'-'+route.split('-')[0].toLowerCase())??known.get(key);
  if(model) return model;
  if(type==='tunnel') return s('#c3bca9','#92877b','#69736b','old',{wallTex:'smalltile',floorTex:'paver',roof:lightRail(route)?5.45:5.24,stair:true});
  if(route==='Mattapan')return s('#bbbcb1','#918a7c','#667064','trolley',{shelter:'small',canopy:.4});
  if(lightRail(route))return s('#c2c7bb','#a7a49a','#506b62','tram',{shelter:'small',canopy:.35});
  return s('#b6b8aa','#9b998d','#596769','canopy',{shelter:'rib',canopy:.65});
}
export function platformHalfLength(route,stop) {
  const n=sourceKey(stop);
  if(route==='Mattapan')return /ashmont|mattapan/.test(n)?15:10.5;
  if(route==='Red')return n==='harvard'?69:n==='charlesmgh'?CHARLES_HALF:67;
  if(route==='Orange')return 63;
  if(route==='Blue')return 48;
  if(/parkstreet|governmentcenter|kenmore|lechmere|unionsquare|tufts|station|gilmansquare|magounsquare|ballsquare|eastsomerville/.test(n))return 39;
  if(/bostoncollege|clevelandcircle|heathstreet/.test(n))return 24;
  return 27;
}
export function stationHalfLength(route,stop) {
  const n=sourceKey(stop);
  return platformHalfLength(route,stop)+(n==='aquarium'||n==='harvard'?12:7);
}
