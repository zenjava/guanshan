import {Vector4} from 'three';

// View-space aperture in the colour pass of nearby woodland only. The shadow
// material remains intact and every other camera uses x=0 (no cutaway).
const aperture={value:new Vector4(0,0,0,0)};

export function setRideView(camera,range,preview){
  if(!camera){
    aperture.value.set(0,0,0,0);
    return;
  }
  const tan=Math.tan(camera.fov*Math.PI/360);
  aperture.value.set(range,tan*Math.min(camera.aspect,1.53),tan,preview?.048:0);
}
export function protectRideView(shader){
  shader.uniforms.uRideLens=aperture;
  shader.fragmentShader='uniform vec4 uRideLens;\n'+shader.fragmentShader.replace(
    '#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
    if(uRideLens.x>0. && vViewPosition.z<uRideLens.x+.21){
      float depth=max(.025,vViewPosition.z);
      vec2 ray=vViewPosition.xy/depth;
      ray.y+=uRideLens.w;
      // A short section right at the eye clears completely. Taper the
      // opening towards the vehicle to keep roadside trees in the periphery.
      vec2 offset=ray/uRideLens.yz;
      float along=smoothstep(.1,uRideLens.x,depth);
      float radial=dot(offset,offset);
      float inner=mix(.88,.20,along);
      float occlusion=1.-smoothstep(inner,inner+.35,radial);
      occlusion=max(occlusion,1.-smoothstep(.28,1.1,depth));
      occlusion*=1.-smoothstep(.91*uRideLens.x,uRideLens.x+.21,depth);
      if(occlusion>=.999)discard;
      if(occlusion>.001&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<occlusion)discard;
    }`);
}
