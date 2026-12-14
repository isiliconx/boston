// Initial cameras use the same controlled world and HUD as any other ride.
export const tours=[
 {poster:'Red',id:'Red-3-0',d:8462,view:'exterior',speed:14.8,cam:{orbitYaw:-.68,orbitPitch:.12,orbitRadius:17},name:'Across the Charles',desc:'Longfellow Bridge · Charles/MGH',hour:15.3,weather:'clear'},
 {poster:'Park',id:'Red-3-0',at:'Park Street',view:'passenger',cam:{carIndex:2,walk:-1.2,walkGoal:-1.2,side:-.19,pan:1.23,tilt:-.04,zoom:.92},name:'Change at Park Street',desc:'Step off · Follow the Green Line signs',hour:16.3,weather:'clear',fleet:'red'},
 {poster:'Harvard',id:'Red-1-1',at:'Harvard',view:'passenger',stationStart:true,guidedExit:'ramps',cam:{carIndex:5,pan:1.34,tilt:-.023,zoom:.94},name:'Walk through Harvard',desc:'Down both ramps · Change direction through the lobby',hour:17.18,weather:'clear',fleet:'red'},
 {poster:'Porter',id:'Red-3-0',at:'Porter',view:'passenger',stationStart:true,guidedExit:'escalator',name:'Ride Porter’s escalator',desc:'Step off the Red Line · 90 seconds up to the gates',hour:16.47,weather:'clear',fleet:'red'},
 {poster:'LastLight',id:'Red-3-0',d:8402,speed:13.65,view:'exterior',fleet:'red',weather:'clear',hour:16.18,sunHeight:-.6365,cam:{orbitYaw:-.52,orbitPitch:.09,orbitRadius:11.53},name:'Last light on the Charles',desc:'Red Line · Crossing at sunset',},
 {poster:'NightWindow',id:'Red-3-1',d:20212,speed:13.35,view:'passenger',fleet:'red',weather:'clear',hour:21.05,cam:{carIndex:1,windowDrop:.246,walk:.19,walkGoal:.19,side:-.985,pan:1.66,tilt:.135,zoom:.462},name:'Back Bay through the glass',desc:'Red Line · Alewife train after dark'},
 {poster:'Kendall',id:'Red-3-0',at:'Kendall/MIT',view:'passenger',cam:{zoom:.89,tilt:.004},name:'Step off at Kendall/MIT',desc:'Red Line · Walk, find a seat or change trains',hour:15.1,weather:'clear',fleet:'red'},
 {poster:'Assembly',id:'Orange-3-0',at:'Assembly',view:'passenger',cam:{pan:-.72,side:.21,zoom:.94},name:'The island at Assembly',desc:'Orange Line · Step off and cross to the return train',hour:14.3,weather:'clear'},
 {poster:'PccDesk',id:'Mattapan-_-0',at:'Cedar Grove',view:'cab',mode:'drive',desk:true,name:'Take the PCC controls',desc:'Mattapan · Try the pedals, bell and doors',hour:11.83,weather:'rain'},
 {poster:'Boylston',id:'Green-C-832-0',d:577,view:'passenger',speed:6.2,cam:{pan:.72,tilt:.02},name:'The Boylston curve',desc:'Green Line C · Turn up the sound',hour:14,weather:'clear',fleet:'type7'},
 {poster:'Blue',id:'Blue-6-0',at:'Aquarium',view:'exterior',name:'Under the harbor',desc:'Blue Line · Aquarium to State',hour:11.75,weather:'clear'},
 {poster:'OrangeCab',id:'Orange-3-0',at:'North Station',view:'cab',name:'North Station at rush hour',desc:'Orange Line · Downtown subway',hour:17.25,weather:'rain'},
 {poster:'Huntington',id:'Green-E-C1-0',at:'Brigham Circle',view:'cab',name:'On Huntington Avenue',desc:'Green Line E · Street running',hour:14.4,weather:'clouds',fleet:'type8'},
 {poster:'Mattapan',id:'Mattapan-_-0',at:'Milton',view:'exterior',cam:{orbitYaw:-.401,orbitPitch:.073,orbitRadius:9.3},name:'A ride on the PCC',desc:'Neponset Valley · Heritage trolley',hour:14.2,weather:'clear'},
 {poster:'Green',id:'Green-B-812-0',at:'Boston University Central',view:'exterior',name:'Commonwealth Avenue',desc:'Green Line B · Evening light',hour:15.78,weather:'clear',fleet:'type9'},
 {poster:'Riverside',id:'Green-D-855-0',at:'Brookline Hills',view:'exterior',cam:{orbitYaw:-.71,orbitPitch:.088,orbitRadius:13.55},name:'Out toward Riverside',desc:'Green Line D · Snow on the branch',hour:12.2,weather:'snow'},
 {poster:'Esplanade',id:'Red-3-1',at:'Charles/MGH',view:'passenger',cam:{carIndex:4,walk:-7.29,walkGoal:-7.29,side:.823,pan:-1.47,tilt:-.141,zoom:.803},name:'Esplanade after dark',desc:'Red Line · Night windows to Kendall/MIT',hour:20.83,weather:'clear',fleet:'red'},
 {poster:'Red18',id:'Red-1-0',at:'Kendall/MIT',view:'passenger',name:'The older Red Line',desc:'01800 series · To Ashmont',hour:18.3,weather:'rain',fleet:'red18'}
];
