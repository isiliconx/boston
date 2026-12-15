// Reuse the existing fair-weather tile/steel PBR textures; the City source
// lights and shadows determine the local look in daytime and at night.
export function stationMaterials(m){
 return {steel:m.lead,silver:m.silver,step:m.step,back:m.concrete,seal:m.dull,nosing:m.nosing,road:m.soot,mark:m.yellow};
}
