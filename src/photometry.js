// A live luminance meter. The bloom prefilter already sees the linear
// radiance buffer, before camera EV and tone mapping. Use its spare alpha
// for log light; the 1×1 adaptation history never leaves the GPU.
export const meterShader=`
uniform sampler2D lightField;
uniform sampler2D previous;
uniform float level;
uniform float tunnel;
uniform float dark;
uniform float elapsed;
uniform float reset;
void main(){
 // Weight the lower centre: a small patch of sky or a bright LED in the
 // corner shouldn't shut down the whole exposure on the people below.
 float sum=.0,weight=.0;
 for(int j=0;j<5;j++)for(int i=0;i<7;i++){
  vec2 p=(vec2(float(i),float(j))+.5)/vec2(7.,5.);
  vec2 offset=(p-vec2(.5,.42))*vec2(1.51,1.33);
  float w=.22+exp(-dot(offset,offset)*3.);
  sum+=textureLod(lightField,p,level).a*w;
  weight+=w;
 }
 float meter=sum/weight;
 float difference=-2.77-meter;
 // Soft shoulders keep the blue hour dark, and preserve the gulf between
 // an unlit tunnel, a lit car, a shaded porch and the harbour in daylight.
 float gain=clamp(.60*difference,-.27,.88)*mix(1.-dark*.77,.38,tunnel);
 float old=texture2D(previous,vec2(.5)).x;
 float response=gain>old?.84:.31;
 float fade=reset>.5?1.:1.-exp(-elapsed/response);
 float value=mix(old,gain,fade);
 gl_FragColor=vec4(value,exp2(value),meter,1.);
}`;

// The lens uses simulated time. Pausing the game, taking a still or a
// slow software rasterizer must not advance a few seconds of adaptation.
export function meterStep(last,t){
 if(!Number.isFinite(t)||!Number.isFinite(last)||t<last||t-last>2)return -1;
 return Math.min(.33,t-last);
}

// The fog pass on distant terrain deals with the horizon. At street scale,
// scatter is continuous and slightly forward-biased, not a band that starts
// at the far end of the block. Reject the sky and focus-screen geometry.
export const airShader=`
uniform vec3 airLight;
uniform vec4 airBeam;
uniform sampler2D meter;
vec3 streetAir(vec3 c,vec3 point){
 float d=length(point);
 if(d<6.||-point.z>planes.y*.972||interior>.996)return c;
 float beam=max(.0,dot(point/max(.1,d),airBeam.xyz));
 float mist=(.000205+airBeam.w*.000458)*(1.-.27*lowLight);
 float scattering=(1.-exp(-mist*max(.0,d-6.)))*(1.-interior);
 // The physical fog at the far limit is already present in the scene.
 scattering*=1.-smoothstep(320.,1750.,d);
 vec3 haze=airLight*mix(vec3(.70,.76,.84),vec3(.81,.85,.89),lowLight);
 haze+=vec3(.321,.281,.223)*(pow(beam,8.)+.58*pow(beam,122.))*(1.-lowLight)*(1.-.53*airBeam.w);
 return mix(c,haze,min(.273,scattering));
}
`;
