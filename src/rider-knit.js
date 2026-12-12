// Bind-pose knit panels on the existing Sam outfit. The upper-body UVs
// have four separate islands: back, front, right and left sleeve. Details
// stay fixed on their source panel throughout the walk and stair cycles.
import {DataTexture,LinearMipMapLinearFilter,LinearFilter,RedFormat,RepeatWrapping,Vector3} from 'three';
let weave;
function wool(){
 if(weave)return weave;
 const n=384,data=new Uint8Array(n*n);
 let s=2673;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  s=(Math.imul(1664525,s)+1013904223)>>>0;
  const warp=17*Math.sin(Math.PI*(i+(j%4===0?.73:.22)))+9*Math.cos(j*Math.PI*.5);
  data[j*n+i]=125+warp+((s>>>24)-127.5)*.76;
 }
 weave=new DataTexture(data,n,n,RedFormat);
 weave.wrapS=weave.wrapT=RepeatWrapping;
 weave.generateMipmaps=true;weave.magFilter=LinearFilter;weave.minFilter=LinearMipMapLinearFilter;
 weave.needsUpdate=true;
 return weave;
}

export function knitMaterial(m,styleIndex){
 m.map=wool();
 m.roughness=.91;m.metalness=.008;
 const kind={value:styleIndex===1?0:styleIndex===4?1:2};
 m.onBeforeCompile=shader=>{
  shader.uniforms.knitKind=kind;
  shader.fragmentShader=shader.fragmentShader
   .replace('#include <common>',`#include <common>
    uniform float knitKind;
    float fabricLine(float dist,float halfWidth,float aa){
      return 1.-smoothstep(halfWidth,halfWidth+aa,abs(dist));
    }`)
   .replace('#include <map_fragment>',`
    vec2 uvK=vMapUv,footprintK=fwidth(uvK);
    float aaK=clamp(.63*max(footprintK.x,footprintK.y),.00024,.035);
    float fineK=1.-smoothstep(.002,.011,aaK);
    float sleeve=step(.718,uvK.x),front=(1.-sleeve)*step(.36,uvK.x);
    float vK=uvK.y-.539*step(.51,uvK.y);
    float uK=uvK.x-mix(.17,mix(.560,.855,sleeve),max(front,sleeve));
    float field=texture2D(map,uvK*vec2(1.95,2.72)).r-.49;
    float fleck=texture2D(map,uvK*vec2(.59,.46)).r-.49;
    float grainK=field*.42+fleck*(knitKind>1.5?.38:.105);
    // A soft underarm, shoulder seam and irregular compression at the elbow.
    float sideK=smoothstep(.067,.133,abs(uK))*(1.-sleeve);
    float pocketK=1.-smoothstep(.018,.121,abs(vK-.19));
    float creasesK=(vK-.25+.096*uK+.012*sin(28.*uK+14.*vK));
    float elbowK=1.-smoothstep(.015,.098,abs(creasesK));
    float dartsK=sin(creasesK*304.+1.7*sin(creasesK*189.));
    float knitValue=1.+grainK-.19*sideK*pocketK;
    knitValue+=.049*dartsK*elbowK*(sleeve+.75*sideK)*fineK;
    float seamK=abs(uK)-mix(.127,.119,smoothstep(.19,.32,vK));
    knitValue-=.13*fabricLine(seamK,.0012,aaK)*fineK*step(.16,vK)*(1.-sleeve);
    float edgeK=mix(.376,.356,sleeve);
    float ribK=smoothstep(edgeK-aaK,edgeK+aaK,vK);
    knitValue*=1.-ribK*(mix(.19,.30,sleeve)+.098*cos(uvK.x*1760.)*fineK);
    knitValue+=(-.26*fabricLine(vK-edgeK,.0014,aaK)+.13*fabricLine(vK-edgeK+.003,.0008,aaK))*fineK;
    // Hem gathering: shallow highlight toward one side of the compressed band.
    knitValue+=.058*sin(191.*uK+12.*vK)*exp(-abs(vK-edgeK+.016)*33.);
    float collarK=length(vec2(uK*.91,vK-(front>.5?.030:.004)));
    float cuffK=1.-smoothstep(.046-aaK,.048+aaK,collarK);
    knitValue*=1.-.24*cuffK*(1.-sleeve);
    knitValue-=.18*fabricLine(collarK-.046,.00093,aaK)*(1.-sleeve)*fineK;
    vec3 yarn=diffuseColor.rgb*knitValue;
    if(knitKind<.5&&front>.5){
      float zipK=1.-smoothstep(.191-aaK,.194+aaK,vK);
      float rimK=fabricLine(uK,.0062,aaK)*zipK;
      yarn*=1.-.36*rimK;
      yarn*=1.-.52*fabricLine(uK,.001,aaK)*zipK*fineK;
      yarn+=vec3(.065,.068,.057)*fabricLine(abs(uK)-.002,.0007,aaK)*zipK*fineK*(1.+.17*cos(2022.*vK));
      float pullK=fabricLine(vK-.088,.009,aaK)*fabricLine(uK-.002,.0025,aaK);
      yarn=mix(yarn,vec3(.21,.218,.19),pullK*fineK);
    }else if(knitKind<1.5&&front>.5){
      // Double-stitched neck gusset on the copper crewneck.
      float gusset=vK+.98*abs(uK)-.116;
      float neckK=(1.-cuffK)*(1.-smoothstep(.033,.036,abs(uK)));
      yarn*=1.-neckK*(.108*(1.-smoothstep(-aaK,aaK,gusset))+
        .26*fineK*(fabricLine(gusset,.0009,aaK)+fabricLine(gusset-.004,.0007,aaK)));
    }else if(knitKind>1.5){
      float foldK=vK+.0025*sin(39.*uK+9.*vK);
      float bandK=fabricLine(foldK-.174,.027,aaK)+.83*fabricLine(foldK-.216,.004,aaK);
      yarn=mix(yarn,yarn*vec3(.36,.44,.58),bandK*.86);
    }
    diffuseColor.rgb=max(vec3(0.),yarn);`);
 };
 m.customProgramCacheKey=()=>'headway-knitted-shirt-v1';
}


// Redistribute the original back-of-shoulder weights in the binding pose,
// before any instance spawns. Several adjacent sleeve and body vertices
// shared an edge but followed the arm at 97% and the spine at 57%. A
// 2.5 mm seam could stretch 45 mm when the arm came down from a T-pose.
export function fitShoulders(scene,id){
 const patch={
  sam:[157,214,104,213,-11,81,161,208],
  harper:[130,220,84,196,-64,66,147,203],
  jordan:[160,232,86,215,-30,85,174,223],
 }[id];
 if(!patch)return;
 const [left,right,low,high,back,front,r0,r1]=patch;
 const pos=new Vector3();
 const ramp=(a,b,v)=>{const k=Math.max(0,Math.min(1,(v-a)/(b-a)));return k*k*(3-2*k)};
 scene.traverse(o=>{
  if(!o.isSkinnedMesh||!/original (top|tailored)/.test(o.material?.name))return;
  const {position,skinIndex,skinWeight}=o.geometry.attributes;
  const joint=n=>o.skeleton.bones.findIndex(b=>b.name===n);
  const spine=joint('spine_03');if(spine<0)return;
  const tr=o.skeleton.boneInverses[spine].clone().multiply(o.bindMatrix);
  for(let i=0;i<position.count;i++){
   pos.fromBufferAttribute(position,i).applyMatrix4(tr).multiplyScalar(1000);
   const x=Math.abs(pos.x),y=pos.y,z=pos.z;
   if(x<left||x>right||y<low||y>high||z>front||z<back)continue;
   const s=pos.x>0?'l':'r',arm=joint('upperarm_'+s),collar=joint('clavicle_'+s);
   if(arm<0||collar<0)continue;
   const u=.145+.732*ramp(r0,r1,x)+.139*ramp(135,199,y);
   const c=.036+.106*ramp(115,210,y);
   const a=Math.min(1-c,u);
   skinIndex.setXYZW(i,arm,collar,spine,0);
   skinWeight.setXYZW(i,a,c,1-a-c,0);
  }
  o.normalizeSkinWeights();
 });
}
