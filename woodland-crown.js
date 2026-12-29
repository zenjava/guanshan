// The projected height of a tree increases with the focal length. Resolve
// its 3D shoots earlier when zooming, without expanding the full mesh pool
// without bound at sniper focal lengths. Match the CPU broad phase below.
export const woodlandDetailGLSL = `
  uniform vec2 uWoodDetail;
  float woodLimit(float h,float phase){
    return uWoodDetail.x+3.*phase+uWoodDetail.y*min(10.,h*.69);
  }
`;
export function woodLimit(detail,height,phase){
  return detail.x+3*phase+detail.y*Math.min(10,height*.69);
}

// The four tree families share one 8 x 6 atlas. Each 256² portrait has
// neighbours on all four sides; unrestricted mip filtering imports their
// branches when the whole tree occupies just a few pixels.
export const crownGLSL = `
  uniform vec3 uLight;
  uniform float uSunPower,uWet;
  // xy is local, bottom-to-top UV, z is the portrait, w the viewing tier.
  vec4 sampleCrown(sampler2D sheet,vec4 card,out float pixel){
    const vec2 grid=vec2(1./8.,1./6.);
    vec2 dx=dFdx(card.xy),dy=dFdy(card.xy);
    pixel=sqrt(max(dot(dx,dx),dot(dy,dy)));
    // At the last usable mip each cell still owns four texels. Leave room
    // for trilinear reconstruction and taper just the cropped portrait edge.
    float scale=min(1.,.246/max(pixel,.00001));
    vec2 inset=max(vec2(.5/256.),max(abs(dx),abs(dy))*scale);
    vec2 margin=min(card.xy,1.-card.xy);
    vec2 feather=smoothstep(vec2(0.),inset,margin);
    float index=floor(card.z+.5),tier=clamp(card.w,0.,2.);
    vec2 tile=vec2(mod(index,8.),5.-floor(index/8.)-2.*floor(tier));
    vec2 uv=(tile+clamp(card.xy,inset,1.-inset))*grid;
    dx*=grid*scale;
    dy*=grid*scale;
    vec4 leaf=textureGrad(sheet,uv,dx,dy);
    float t=fract(tier);
    if(t>.001){
      vec4 other=textureGrad(sheet,uv-vec2(0.,1./3.),dx,dy);
      // Do not pull the colour of a transparent gap into the rim of a
      // sunlit leaf as the camera rises from the trail into an aerial view.
      leaf.a=mix(leaf.a,other.a,t);
      leaf.rgb=mix(leaf.rgb,other.rgb,t*other.a/max(.0001,leaf.a));
    }
    float cut=mix(.326,.217,smoothstep(.005,.048,pixel));
    float radius=clamp(.54*fwidth(leaf.a),.052,.31);
    float alpha=smoothstep(cut-radius,cut+radius,leaf.a);
    // At a distance retain fractional leaf cover rather than toggling
    // entire twigs on/off. Both layers use the scene's existing MSAA.
    alpha=mix(alpha,min(1.,1.43*leaf.a),smoothstep(.023,.115,pixel));
    leaf.rgb*=1.+.29*(1.-leaf.a);
    leaf.a=alpha*feather.x*feather.y*(1.-smoothstep(.64,1.33,pixel));
    return leaf;
  }
  // A rounded light envelope around the photographed branches. As the
  // camera climbs, the crown centre moves from above the stem to its axis.
  // Keep the atlas' own self-occlusion and vary only broad, resolved light.
  float crownLight(vec4 card,float pixel,float mirror){
    float conifer=step(7.5,card.z),fir=step(11.5,card.z);
    vec2 q=card.xy-.5;
    q.x*=mirror*(2.38+.85*conifer+1.83*fir);
    q.y-=mix(.139,.029,conifer)*(1.-.5*card.w);
    q.y*=2.44+.84*fir*smoothstep(1.,2.,card.w);
    vec3 n=normalize(vec3(q,max(.17,1.-.62*dot(q,q))));
    vec3 sun=mat3(viewMatrix)*uLight;
    float incidence=dot(n,sun);
    float wrapped=.25*incidence-.13*sun.z-.038;
    float edge=(1.-n.z)*max(0.,-sun.z)*.22;
    float gloss=max(0.,2.*n.z*incidence-sun.z);
    float glint=pow(min(1.,gloss),9.)*(.044+.15*uWet);
    return 1.+clamp(uSunPower,0.,1.18)*(wrapped+edge+glint)*(1.-smoothstep(.072,.41,pixel));
  }
`;
