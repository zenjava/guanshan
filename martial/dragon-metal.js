// Visible gold is direct light + a broad sky reflection + a narrow grazing
// lobe. Only the ridges are hot. Lacquer, teeth and the iris keep their hue.
export const vertexShader = `
#include <common>
#include <logdepthbuf_pars_vertex>
uniform sampler2D bones;
uniform vec4 state;
uniform vec3 impulse;
uniform float headScale;
uniform vec4 face;
attribute vec4 rig;
attribute vec4 finish;
attribute vec3 pigment;
attribute vec3 detail;
varying vec3 vN;
varying vec3 vEye;
varying vec4 vGold;
varying vec3 vMetal;
varying vec3 vDetail;
vec4 row(int c,int a,int b,float f){
  return mix(texelFetch(bones,ivec2(c,a),0),texelFetch(bones,ivec2(c,b),0),f);
}
void main(){
  float s=clamp(rig.x,0.,64.);
  int a=int(s),b=min(a+1,64);
  float f=fract(s);
  vec4 center=row(0,a,b,f);
  vec4 along=row(1,a,b,f);
  vec3 Z=normalize(along.xyz);
  vec3 X=normalize(row(2,a,b,f).xyz);
  vec3 Y=normalize(cross(Z,X));
  X=cross(Y,Z);
  float t=state.x, size=state.y;
  vec3 p=position, n=normal;
  vec3 surface=detail;
  float flow=rig.w, phase=finish.w;
  if(rig.y<.5){
    float girth=center.w;
    if(detail.z>4.5)girth=max(girth,.163*size);
    p.xy*=girth;p.z=0.;
    n.z*=girth/max(.001,state.z)*.55;
  }else if(rig.y<1.5){
    // Eyelids slide on the bulged cornea. Their roots never move, so even
    // when the shutter is fully closed the socket stays the same size.
    if(abs(detail.z)>5.5 && abs(detail.z)<7.5){
      float side=sign(p.x);
      vec3 pole=vec3(side*.322,.148,.344);
      vec3 Zeye=normalize(vec3(side*.65,.06,.76));
      vec3 Xeye=normalize(vec3(side*.76,0.,-.65));
      vec3 Yeye=side*cross(Zeye,Xeye);
      float x=dot(p-pole,Xeye), y=dot(p-pole,Yeye);
      float c=clamp(x/.1185,-1.,1.);
      float curve=1.-c*c;
      float seam=.024*c-.004-.012*curve;
      if(abs(detail.z)>6.5){
        float f=face.x*(1.-detail.y);
        y=mix(y,seam-.0015*sign(detail.z)*curve,f);
        float h=max(0.,1.-dot((vec2(x,y)+vec2(.05,.012))/vec2(.061,.06),
                            (vec2(x,y)+vec2(.05,.012))/vec2(.061,.06)));
        float bevel=sin(detail.y*3.14159);
        float depth=.07+.137*(sqrt(max(0.,1.-x*x/.026896-y*y/.021609))-1.)
          +(.01-.096*(x+.05))*h*h + .0016+(.006*bevel+.0011*sign(detail.z))*curve*face.x;
        p=pole+Xeye*x+Yeye*y+Zeye*depth;
        n=normalize(Xeye*x*6.+Yeye*(y*6.-.27*sign(detail.z)*cos(detail.y*3.14159))+Zeye);
      }else{
        surface.xy=vec2(x,y);
      }
    }
    if(detail.z==9.){
      // Open the inner valve first. The connective tissue tapers to zero
      // motion under the upper lip. Separate the cavity from the rolled rim.
      float sgn=sign(p.x);
      vec3 U=vec3(.908*sgn,0.,-.418),W=vec3(-.225*sgn,.843,-.49);
      vec3 A=vec3(.35*sgn,.538,.77);
      vec3 d=p-vec3(.174*sgn,.076,.764);
      float w=1.-smoothstep(.29,1.,detail.y), flare=face.z-.52;
      float strength=w*flare;
      p+=U*(dot(d,U)*.36*strength+.006*face.z*w)
        +W*(dot(d,W)*.53*strength+.009*face.z*w)
        +A*((.007*face.z+.003*face.w)*w);
      n=normalize(n-W*(dot(n,W)*.28*strength));
    }else if(detail.z==10.){
      float sgn=sign(p.x);
      float pad=smoothstep(.61,.80,p.z)*smoothstep(-.06,.10,p.y);
      p+=pad*face.z*vec3(.013*sgn,.009,.003);
    }
    if(rig.z< -1.5){
      // Hinge the lip, gum, lower canines and beard around one jaw joint.
      float open=.046+.036*sin(t*14.784-4.9)+.096*state.w;
      mat2 hinge=mat2(cos(open),sin(open),-sin(open),cos(open));
      vec2 joint=vec2(-.165,.105);
      p.yz=joint+hinge*(p.yz-joint);
      n.yz=hinge*n.yz;
    }
    p*=headScale;
    // Weight vanishes at the follicle. The tip catches up after the turn.
    p.xy+=flow*headScale*(vec2(.076*sin(17.*t-3.8*flow+phase),
       .054*cos(12.*t-3.4*flow+phase))+impulse.xy*.118);
    p.z-=flow*headScale*.081*impulse.z;
  }else{
    // Hind claws fold into the body. Front claws reach on impact.
    float reach=rig.z*(.09*sin(t*13.-s*.23)+.12*state.w);
    float swing=sin(reach),c=cos(reach);
    mat2 turn=mat2(c,swing,-swing,c);
    p.yz=turn*p.yz;n.yz=turn*n.yz;
    p*=size*mix(.74,1.,1.-step(20.,s));
  }
  if(detail.z==5.)p.xy+=flow*size*vec2(.12*sin(t*14.-flow*4.+phase),.14*cos(t*11.-flow*5.+phase));
  mat3 basis=mat3(X,Y,Z);
  vec3 pos=center.xyz+basis*p;
  vec4 eye=modelViewMatrix*vec4(pos,1.);
  vN=normalMatrix*(basis*n);
  vEye=-eye.xyz;
  vGold=vec4(pigment,along.w*smoothstep(.17,.79,-eye.z));
  vMetal=finish.xyz;vDetail=surface;
  gl_Position=projectionMatrix*eye;
  #include <logdepthbuf_vertex>
}
`;

export const fragmentShader = `
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 vN;
varying vec3 vEye;
varying vec4 vGold;
varying vec3 vMetal;
varying vec3 vDetail;
uniform vec4 state;
uniform vec4 face;
uniform vec3 impulse;
float pin(vec2 uv,vec2 center,vec2 dims){
  vec2 p=(uv-center)/dims;
  return 1.-smoothstep(.48,1.,dot(p,p));
}
// Treat the pupil as an aperture behind the glass, so compressing it
// reveals more iris without shrinking the eyelids or the wet highlights.
vec3 iris(vec2 xy,float side,vec3 view,float spec){
  float c=clamp(xy.x/.1185,-1.,1.);
  float s=sqrt(max(0.,1.-c*c));
  float edge=s*(1.-.26*c*c)*(1.+.11*c);
  float mid=.024*c-.004;
  vec2 lids=mix(vec2(mid-.056*edge,mid+.050*edge),vec2(mid-.012*s*s),face.x);
  float clearance=min(xy.y-lids.x,lids.y-xy.y);
  if(clearance<-.0002 || face.x>.994) discard;
  vec2 aim=vec2(-.046-.007*state.w+side*clamp(impulse.x*.023,-.013,.013),
                -.011+clamp(impulse.y*.018,-.009,.009)-.004*face.z);
  vec2 p=(xy-aim)/vec2(.061,.060);
  float a=atan(p.y,p.x), r=length(p), aa=clamp(fwidth(r),.009,.14);
  float veins=a+.046*sin(5.*a+3.*r)+.012*sin(17.*a-2.*r);
  float fiber=.33*sin(29.*veins+2.*r)+.18*cos(13.*veins-3.*r)
    +.18*cos(41.*veins+r)+.19*sin(83.*veins-5.*r)*(1.-smoothstep(.01,.06,aa));
  float pupil=length(vec2(p.x/(face.y*.435)*(.83+.39*p.y*p.y),p.y/.842));
  float border=smoothstep(1.-aa*2.,1.+aa*2.,pupil);
  float corona=exp(-44.*abs(pupil-1.16+.07*sin(a*17.)));
  float flare=.74-.51*p.y+.38*fiber;
  vec3 stromal=mix(vec3(.27,.045,.007),vec3(1.68,.65,.045),clamp(flare,0.,1.));
  stromal*=.8+.39*fiber+.13*sin(28.*r+3.*fiber);
  stromal+=vec3(1.36,.69,.16)*corona+vec3(.33,.21,.07)*state.w;
  stromal*=1.-.94*smoothstep(.82,1.,r);
  vec3 deep=vec3(.006,.003,.009)+vec3(.028,.047,.065)*smoothstep(.1,.65,p.y);
  vec3 color=mix(deep,stromal,border);
  vec3 outer=mix(vec3(.055,.016,.004),vec3(.72,.325,.097),smoothstep(1.,1.34,r));
  outer*=.81+.14*cos(17.*a+5.*r)-.44*p.y;
  color=mix(color,outer,smoothstep(.98-aa,.99+aa,r));
  color*=.24+.76*smoothstep(0.,.015,clearance);
  color+=vec3(.51,.26,.068)*exp(-850.*clearance);
  vec2 glint=p-vec2(.105*view.x*side,.079*view.y);
  color+=vec3(1.56,1.28,.95)*pin(glint,vec2(-.23*side,.35),vec2(.185,.131))
    +vec3(1.12,.89,.48)*pin(glint,vec2(.12*side,.21),vec2(.071,.065));
  return color+.075*spec;
}
void main(){
  if(vGold.a<.008)discard;
  #include <logdepthbuf_fragment>
  vec3 V=normalize(vEye);
  vec3 N=normalize(vN);
  if(dot(N,V)<0.) N=-N;
  vec3 R=reflect(-V,N);
  vec3 albedo=vGold.rgb;
  float metal=vMetal.x,rough=vMetal.y,emission=vMetal.z;
  float rim=pow(max(0.,1.-abs(dot(N,V))),2.35);
  float lit=max(dot(N,vec3(-.423,.79,.445)),0.);
  float stripe=pow(max(0.,1.-abs(R.y-.46)*.69),10.);
  float source=max(dot(R,normalize(vec3(-.58,.81,.38))),0.);
  float spec=pow(source,mix(148.,16.,rough));
  float bounce=pow(max(dot(R,normalize(vec3(.96,.34,-.25))),0.),22.);
  vec3 key=vec3(1.,.71,.29);
  vec3 polished=mix(vec3(.048),albedo,.88*metal);
  vec3 copper=albedo*(.48+.75*lit+.12*max(0.,N.y));
  copper*=1.-.4*metal*(1.-lit);
  copper+=polished*(.54*stripe+2.05*spec+.68*bounce);
  copper+=key*metal*(.012+.49*rim+.3*state.w*rim);
  copper+=vec3(1.,.46,.08)*emission*(.62+.48*state.w);
  if(abs(vDetail.z)>5.5&&abs(vDetail.z)<6.5){
    copper=iris(vDetail.xy,sign(vDetail.z),V,spec);
  }else if(abs(vDetail.z)>6.5&&abs(vDetail.z)<7.5){
    copper*=.73+.19*sin(vDetail.y*11.)+.09*sin(vDetail.y*34.+sin(vDetail.x*26.));
  }else if(vDetail.z>8.5&&vDetail.z<9.5){
    float mouth=1.-smoothstep(.08,.35,vDetail.y);
    copper=mix(copper,vec3(.023,.004,.002)+vec3(.255,.041,.009)*face.w+vec3(.14,.037,.006)*vDetail.y*(1.-sin(vDetail.x*6.283)),mouth);
  }
  // Small flutes in the raised scales, attenuated below a screen pixel.
  if(vDetail.z>1.5&&vDetail.z<2.5){
    float u=vDetail.x*2.-1.,v=vDetail.y;
    float gate=1.-smoothstep(.03,.12,fwidth(u));
    float vein=cos(31.*u+3.*sin(v*2.7))*.5+.5;
    float ridge=sin((v-.18*u*u)*43.);
    copper*=.84+.12*v+.08*gate*ridge-.16*vein*gate*v;
    copper*=1.-.54*smoothstep(.924,1.,v);
    copper+=key*(.33*smoothstep(.88,.975,v)+.038*vein*gate);
  }
  float fringe=(1.-vGold.a)*vGold.a;
  copper+=fringe*vec3(2.5,.85,.15);
  gl_FragColor=vec4(copper,smoothstep(.02,.92,vGold.a));
  #include <colorspace_fragment>
}
`;
