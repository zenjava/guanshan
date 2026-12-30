import {BufferGeometry, Float32BufferAttribute, Mesh, ShaderMaterial} from 'three';

// A short unsteady jet turns into a widening wake. Each wisp samples the
// pressure of the exhale when it left the nostril. In a close-up the lens
// can orbit through the breath, so billboard the cross section in view space.
const vertexShader=`
#include <common>
#include <logdepthbuf_pars_vertex>
uniform vec4 state;
uniform vec4 face;
uniform float headScale;
uniform sampler2D bones;
uniform vec2 emissions;
varying vec2 st;
varying vec3 steam;
float pulse(float a){
  return smoothstep(-.162,-.060,a)*(1.-smoothstep(.038,.215,a));
}
void main(){
  vec4 center=texelFetch(bones,ivec2(0,0),0);
  vec4 forward=texelFetch(bones,ivec2(1,0),0);
  vec3 right=texelFetch(bones,ivec2(2,0),0).xyz;
  vec3 up=normalize(cross(forward.xyz,right));
  float t=state.x, s=sign(position.z);
  float i=abs(position.z)-1., f=fract(i*.0625+t*5.3);
  float age=f*.189, a=t-age-emissions.x, b=t-age-emissions.y;
  float power=max(pulse(a),pulse(b));
  float q=i*2.399+s*.94, coil=7.*f-9.*t+s;
  float spread=.006+f*.073;
  float r=(.041+.112*f+.072*f*f)*(.94+.17*sin(q));
  vec3 local=vec3(s*(.195+.009*face.z+.182*f+.114*f*f+sin(q)*spread),
    .111+.01*face.z+.224*f+.18*f*f+spread*cos(q+.84)+.037*f*sin(coil),
    .811+.411*f-.607*f*f+.027*f*sin(q+coil));
  vec4 cam=modelViewMatrix*vec4(center.xyz+mat3(right,up,forward.xyz)*local*headScale,1.);
  st=position.xy;
  cam.xy+=r*headScale*st;
  steam=vec3(f,q+2.*t,forward.w*power*smoothstep(0.,.081,f)
    *(1.-smoothstep(.27,1.,f))*smoothstep(.17,.84,-cam.z));
  gl_Position=projectionMatrix*cam;
  #include <logdepthbuf_vertex>
}`;
const fragmentShader=`
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec2 st;
varying vec3 steam;
void main(){
  #include <logdepthbuf_fragment>
  float d=dot(st,st);
  float turbulence=sin(9.*st.y+3.*sin(6.*st.x+steam.y))*sin(7.*st.x-4.*st.y);
  float a=(.31-.14*steam.x)*steam.z*(1.-smoothstep(.0,.98,d+.10*turbulence));
  vec3 col=mix(vec3(1.45,.71,.19),vec3(.75,.81,.87),smoothstep(0.,.56,steam.x));
  gl_FragColor=vec4(col,a);
  #include <colorspace_fragment>
}`;

export function makeVapour(scene,uniforms){
  const geo=new BufferGeometry(),xy=[],indices=[];
  for(let i=1;i<=16;i++)for(const sign of [-1,1]){
    const n=xy.length/3;
    xy.push(-1,-1,i*sign,1,-1,i*sign,1,1,i*sign,-1,1,i*sign);
    indices.push(n,n+1,n+2,n,n+2,n+3);
  }
  geo.setAttribute('position',new Float32BufferAttribute(xy,3));geo.setIndex(indices);
  const mat=new ShaderMaterial({uniforms,vertexShader,fragmentShader,
    transparent:true,depthWrite:false,toneMapped:false,fog:false});
  const smoke=new Mesh(geo,mat);
  smoke.name='降龙十八掌 · 龙息';smoke.renderOrder=13;
  smoke.raycast=()=>{};smoke.frustumCulled=false;smoke.visible=false;
  scene.add(smoke);
  return smoke;
}
