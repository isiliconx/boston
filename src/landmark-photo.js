// A 24 mm short edge reproduces the sight angle of the 24×36 study
// on a 3:2 display. Wider and taller screens retain their entire frame.
export const streetGlass=[0,24,35,50,85];
export function streetFov(mm,aspect){
 return Math.min(108,2*Math.atan(12/(mm*Math.min(1,Math.max(.35,aspect))))*180/Math.PI);
}
export function streetPhotoName(passage,lens){
 const s=passage?.street,p=passage?.hall?.streetProfile;
 if(!s||!p)return null;
 const subject=p.graph.stops[s.arrived]?.name||p.def.label;
 const slug=subject.normalize('NFKD').replace(/[^a-zA-Z0-9]+/g,'-').replace(/-$/,'');
 return slug+(lens?.mm?'-'+Math.round(lens.mm)+'mm':'');
}
