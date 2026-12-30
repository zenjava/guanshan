// At distance a single pixel can cover several twigs. The standard, one-sided
// alpha test erodes those mip levels. Centre the transition on the botanical
// mask and let the existing MSAA resolve partial coverage. Never grow the UVs
// or move the boundaries of a leaf in its shadow pass.
export function leafCoverage(shader, fine=false) {
  shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`
    #if defined(USE_ALPHATEST) && defined(ALPHA_TO_COVERAGE)
      float silhouette=diffuseColor.a;
      // Metres per pixel let a telephoto shot recover the same cutout
      // as a physically closer camera.
      vec3 leafDX=dFdx(vViewPosition),leafDY=dFdy(vViewPosition);
      float leafPixel=max(dot(leafDX,leafDX),dot(leafDY,leafDY));
      float distantLeaf=smoothstep(${fine?'1.8e-6,8.0e-5':'7.0e-6,4.3e-4'},leafPixel);
      float leafCut=alphaTest*(1.-distantLeaf*${fine?'.33':'.23'});
      float footprint=clamp(fwidth(silhouette)*.59,.022+.032*distantLeaf,.31);
      diffuseColor.a=smoothstep(leafCut-footprint,leafCut+footprint,silhouette);
      if(diffuseColor.a<.015)discard;
    #else
      #include <alphatest_fragment>
    #endif
  `);
}

// Three's geometry roughness filters the *unperturbed* face. Filter only
// the additional variance from wax, dew, veins and the normal map here.
// Broaden the existing GGX lobe rather than adding a camera-facing glint.
export function filterLeafGloss(shader) {
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_fragment>',`
    {
      vec3 reliefN=normal-nonPerturbedNormal;
      vec3 rx=dFdx(reliefN),ry=dFdy(reliefN);
      float variance=min(.16,.255*(dot(rx,rx)+dot(ry,ry)));
      float alphaGGX=roughnessFactor*roughnessFactor;
      roughnessFactor=min(.995,sqrt(sqrt(alphaGGX*alphaGGX+variance)));
    }
    #include <lights_physical_fragment>
  `);
}

// A smoothly filtered lattice of epidermal cells. Coordinates are fixed
// to the blade, so flutter and camera movement cannot slide grain across it.
export const leafGrainGLSL=`
float leafGrain(vec2 p,float pixel){
  float amount=1.-smoothstep(.28,.95,pixel);
  if(amount<=.001)return 0.;
  vec2 f=fract(p);
  f=f*f*(3.-2.*f);
  vec2 i=floor(p);
  vec4 h=fract(dot(i,vec2(.1031,.13787))+vec4(0.,.1031,.13787,.24097));
  h=fract(h*(h+33.33)*(h+2.13));
  return (mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y)-.5)*amount;
}
`;

// A height function in metres. Its screen derivatives are projected onto
// the view-space tangent plane. This stays aligned with flexing leaves and
// naturally attenuates when individual raised veins become subpixel.
export function leafRelief(shader, height) {
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    {
      vec3 du=dFdx(-vViewPosition),dv=dFdy(-vViewPosition);
      vec3 first=cross(dv,normal),second=cross(normal,du);
      float area=dot(du,first);
      float skinHeight=(${height});
      vec3 slope=dFdx(skinHeight)*first+dFdy(skinHeight)*second;
      float soften=max(dot(du,du),dot(dv,dv));
      float resolved=1.-smoothstep(.000006,.000065,soften);
      normal=normalize(normal-sign(area)*slope*resolved/max(abs(area),2.7*length(slope)+1e-12));
    }
  `);
}

// Small droplets live in the surface's fixed coordinates. Skip the hash
// entirely when dry or unresolved. Rounded caps add relief in the same
// normal pass as the veins; the existing environment supplies a moving glint.
export const leafWaterGLSL=`
float leafBeads(vec2 cell,float water) {
  vec2 footprint=fwidth(cell);
  float visible=smoothstep(.14,.68,water)*(1.-smoothstep(.094,.37,max(footprint.x,footprint.y)));
  if(visible<.002)return 0.;
  vec3 p=fract(floor(cell).xyx*vec3(.1031,.11369,.13787));
  p+=dot(p,p.yzx+31.79);
  vec3 seeds=fract((p.xxy+p.yzz)*p.zyx);
  vec2 delta=(fract(cell)-.5)-(seeds.xy-.5)*.49;
  delta.y*=.82;
  float r=.059+.142*seeds.z;
  return visible*smoothstep(.33,.66,seeds.z)*sqrt(max(0.,1.-dot(delta,delta)/(r*r)));
}`;
