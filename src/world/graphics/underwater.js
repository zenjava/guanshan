// Limit the underwater resolve to the camera and scene that supplied the depth.
const passes=new WeakMap();
export function waterPass(scene,root){
  const state={root,camera:null,depth:0,time:0,day:0};
  passes.set(scene,state);
  return state;
}
export function waterUniforms(scene,view,vector){
  const state=passes.get(scene);
  if(!state?.root.visible||state.camera!==view||state.depth<=.45)return vector.set(0,0,0);
  return vector.set(state.depth,state.time,state.day);
}

export const underwaterShader=`
uniform mat4 diveWorld;
uniform vec3 waterState;
float hashW(vec2 p){
 vec3 a=fract(p.xyx*vec3(.1031,.11369,.13787));a+=dot(a,a.yzx+19.19);
 return fract((a.x+a.y)*a.z);
}
float swell(vec2 p){
 vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hashW(i),hashW(i+vec2(1,0)),f.x),mix(hashW(i+vec2(0,1)),hashW(i+1.),f.x),f.y);
}
float glints(vec2 q,float t){
 q+=.38*vec2(sin(q.y*1.6+t)+cos(q.x*1.1-t),cos(q.x*1.4+t)+sin(q.y*1.9-t));
 float a=swell(q+t*.22)-swell(q*1.05-t*.18+12.);
 return exp(-abs(a)*21.)+.32*exp(-abs(a)*5.);
}
vec3 dive(vec3 c,vec3 p){
 // Lengths are in metres. Separate the light path from the surface and the path to the eye.
 float h=waterState.x,t=waterState.y,day=waterState.z;
 vec3 ray=mat3(diveWorld)*normalize(p),eye=diveWorld[3].xyz;
 float d=min(length(p),105.);
 vec3 pos=eye+ray*d;
 float deep=max(0.,h-ray.y*d);
 vec2 axis=vec2(.35,-.25);
 vec2 q=pos.xz+axis*deep;
 float top=smoothstep(-.65,.37,ray.y);
 float light=day*exp(-.042*h);
 vec3 tint=mix(vec3(.001,.023,.067),vec3(.012,.31,.46),top*top);
 vec3 water=tint*light*0.85;
 vec3 tr=exp(-vec3(.102,.042,.032)*d);
 vec3 sun=exp(-vec3(.081,.029,.023)*deep)*day;
 float shine=glints(q*1.22,t*.57);
 float grain=swell(pos.xz*88.);
 float sand=sin(dot(pos.xz,vec2(9.,14.))+3.*swell(pos.xz*1.6));
 float flatness=smoothstep(.82,.99,abs(normalize(cross(dFdx(pos),dFdy(pos))).y));
 float floorMask=flatness*smoothstep(1.,3.,deep)*smoothstep(.01,.18,-ray.y);
 c*=mix(1.,.72+.33*grain+.13*sand+.13*swell(pos.xz*4.),floorMask);
 c*=sun*(.91+shine*1.34*exp(-.043*deep))+.05*light;
 float ceiling=smoothstep(-.9,.35,ray.y*d-h)*smoothstep(.001,.06,ray.y);
 vec2 sky=eye.xz+ray.xz*h/max(.02,ray.y);
 float swellA=swell(sky*.77+t*.23)+.48*swell(sky*2.8-t*.4);
 float crest=glints(sky*1.76,t*.77);
 c=mix(c,day*vec3(.39,.85,.89)*(.14+.58*swellA+.55*crest),ceiling);
 vec3 result=mix(water,c,tr);
 // Sample the light field along the visible portion of the camera ray.
 float beam=0.;
 for(int k=0;k<9;k++){
   float l=(float(k)+.5)*min(d,24.)/9.;
   vec2 a=eye.xz+axis*h+(ray.xz-ray.y*axis)*l;
   beam+=pow(swell(a*.51+t*.078)*.75+.25*swell(a*1.68-t*.12),4.);
 }
 result+=vec3(.015,.058,.066)*beam*light*(1.-exp(-.16*d))*(.23+top);
 float spot=1.-smoothstep(.04,.38,length(tc-.5));
 result+=texture2D(pic,tc).rgb*spot*exp(-.145*d)*smoothstep(16.,35.,h);
 return result;
}
`;
