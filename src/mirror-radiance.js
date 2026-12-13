// A point source in the mirror pass may exceed binary16's largest value.
// Clamp before filtering multiple taps, not after the film shoulder: Inf/Inf
// becomes NaN and would spread into adjacent body panels and the bloom pass.
export const mirrorRadiance=`
vec3 mirrorSample(sampler2D image,vec2 uv){
 vec3 c=texture2D(image,uv).rgb;
 if(any(isnan(c)))return vec3(.06);
 return clamp(c,vec3(0.),vec3(48.));
}`;
