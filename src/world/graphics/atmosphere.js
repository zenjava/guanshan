import {underwaterShader,waterUniforms} from './underwater.js';
import * as T from 'three';
import {prepareWater} from '../water/rendering/gpu.js';
import {stairLight} from '../village/rendering/street-light.js';
import {peachLens} from '../../features/tour/rendering/peach-lens.js';
// Reconstruct view space geometry from the depth buffer for soft contact shadows.
export function atmosphere(renderer, camera, scene, lamp, closeFocus, stormFrame) {
  const target = new T.WebGLRenderTarget(1, 1, { depthTexture: new T.DepthTexture(1, 1), type:T.HalfFloatType,samples: 4 });
  target.texture.colorSpace = T.LinearSRGBColorSpace;
  const post = new T.Scene(),
    lens = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const material = new T.ShaderMaterial({
    uniforms: {
      diveWorld:{value:camera.matrixWorld},waterState:{value:new T.Vector3()},pic: { value: target.texture },
      depth: { value: target.depthTexture },
      inv: { value: camera.projectionMatrixInverse },
      px: { value: new T.Vector2() },
      stormTime: { value: -1 },
      thunderLight: {value:new T.Vector4(0,0,0,0)},
      cloudLight: {value:new T.Vector4(0,0,0,0)},
      stormBasis: {value:new T.Matrix3()},
      stormDomain: {value:new T.Vector3()},
    },
    vertexShader: `varying vec2 tc;
 void main(){tc=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `varying vec2 tc;
 uniform sampler2D pic,depth;
 uniform mat4 inv;
 uniform vec2 px;
 uniform float stormTime;
${underwaterShader}
 uniform vec4 thunderLight,cloudLight;
 uniform mat3 stormBasis;
 uniform vec3 stormDomain;
 float rainCloud(vec2 p) {
   vec2 i=floor(p),v=fract(p);
   v=v*v*(3.-2.*v);
   float h=dot(i,vec2(37.,131.));
   vec4 n=fract(sin(h+vec4(0.,37.,131.,168.))*38239.541);
   return mix(mix(n.x,n.y,v.x),mix(n.z,n.w,v.x),v.y);
 }
 // Independent venues have their own sky and depth pass. Draw two moving
 // curtains of rain without modifying their saved weather or lighting.
 float rainStreak(vec2 uv,float scale,float speed){
   vec2 cell=vec2(uv.x+.135*uv.y,uv.y)*vec2(scale,scale*.21);
   cell.y+=speed*stormTime+fract(sin(floor(cell.x)*12.9898)*43758.5453);
   float seed=fract(sin(dot(floor(cell),vec2(12.9898,78.233)))*43758.5453);
   vec2 drop=fract(cell);
   float line=1.-smoothstep(.01,.075,abs(drop.x-(.12+.76*seed)));
   return line*(1.-smoothstep(.02,.46,abs(drop.y-.5)))*seed;
 }
 vec3 point(vec2 uv){
 vec4 p=inv*vec4(uv*2.-1.,texture2D(depth,uv).x*2.-1.,1.);
 return p.xyz/p.w;
 }
 void main(){
 vec3 orig=texture2D(pic,tc).rgb,p=point(tc);
 float o=0.;
 if(p.z>-68.){
 vec3 a=point(tc+vec2(px.x,0))-p,b=p-point(tc-vec2(px.x,0));
 vec3 c=point(tc+vec2(0,px.y))-p,d=p-point(tc-vec2(0,px.y));
 vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
 // Local lightning on opaque surfaces, including wet steps and armour.
 if(thunderLight.w>0.){
   vec3 diff=thunderLight.xyz-p;
   float d2=dot(diff,diff);
   if(d2<100.){
     vec3 l=diff*inversesqrt(max(.001,d2));
     float incidence=max(0.,dot(n,l));
     float sheen=pow(max(0.,dot(reflect(-l,n),normalize(-p))),24.);
     float falloff=thunderLight.w*(1.-smoothstep(42.,100.,d2))/(1.+d2);
     vec3 base=min(vec3(1.),orig*4.8+.038);
     orig+=vec3(.34,.61,1.)*falloff*(base*(.16+2.1*incidence)+2.9*sheen);
   }
 }
 // stair-light
 float f=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 float t=f*6.283;
 vec2 v=vec2(cos(t),sin(t));
 vec2 r=min(.127/(-p.z),.060)/vec2(inv[0][0],inv[1][1]);
 for(int j=0;j<16;j++){
 v=mat2(-.7374,.67549,-.67549,-.7374)*v;
 vec3 q=point(tc+v*r*((float(j)+f+.4)/16.))-p;
 float l=length(q);
 o+=max(0.,(dot(q,n)-.002)/(l+.0001)-.075)*(1.-smoothstep(.05,.63,l));
 }
 }
 // stair-glow
 vec3 col=orig*max(.36,1.-o*.111);
 if(stormTime>=0.){
   vec2 uv=tc*vec2(px.y/px.x,1.);
   float rain=rainStreak(uv,108.,7.)+.65*rainStreak(uv,183.,9.3);
   col=mix(col*vec3(.42,.48,.58),vec3(.13,.16,.21),.65*smoothstep(12.,220.,-p.z));
   vec3 ray=normalize(p),d=stormBasis*ray;
   if(d.y>0. && -p.z>90.){
     // Only the distant upper hemisphere of venues without village clouds.
     vec2 st=d.xz*2.1/(.29+d.y)+vec2(.048,.017)*stormTime;
     float cloud=.57*rainCloud(st)+.29*rainCloud(st*2.1)+.14*rainCloud(st*4.6);
     float spot=pow(max(0.,dot(ray,cloudLight.xyz)),10.);
     float cover=smoothstep(90.,260.,-p.z)*smoothstep(0.,.16,d.y);
     vec3 fog=mix(vec3(.034,.049,.087),vec3(.219,.286,.39),cloud*cloud);
     fog+=vec3(.42,.61,1.)*cloudLight.w*spot*(.15+1.36*cloud);
     col=mix(col,fog,.82*cover);
   }
   col+=rain*vec3(.26,.32,.43)*(1.+cloudLight.w);
 }
 // Project the actual horizontal damage cylinder onto visible ground. The
 // view-space depth already follows slopes, rooftops and moving platforms.
 if(stormDomain.x>0.){
   vec3 d=stormBasis*(p-thunderLight.xyz);
   float r=length(d.xz),gap=stormDomain.x-r;
   vec3 normal=stormBasis*normalize(cross(dFdx(p),dFdy(p)));
   float ground=smoothstep(.31,.76,normal.y);
   float width=clamp(fwidth(r),.09,1.25);
   float rim=1.-smoothstep(.045,width+.16,abs(gap));
   float inner=1.-smoothstep(.03,width+.07,abs(gap-1.14));
   float angles=atan(d.z,d.x+.0001);
   float ticks=smoothstep(.88,.985,cos(angles*64.));
   float edge=rim+.31*inner+.51*ticks*(1.-smoothstep(.12,.31,abs(gap-.54)*.48));
   float wave=fract(stormDomain.y/2.63-r/22.);
   float trail=.14*exp(-wave*18.)+.035*exp(-wave*3.);
   float inside=smoothstep(0.,.53,gap);
   vec3 field=vec3(.072,.47,.93)*(edge+.49*inside*trail);
   field+=vec3(.48,.76,1.)*.22*rim;
   col+=stormDomain.z*ground*field;
 }
 if(waterState.x>.45)col=dive(col,p);
 // Filmic highlight rolloff in linear light, then sRGB output.
 col=max(col,vec3(.0));
 col=col * .96;
 vec3 neutral=vec3(dot(col,vec3(.2126,.7152,.0722)));
 col=mix(neutral,col,1.035);
 float peak=max(col.r,max(col.g,col.b));
 float shoulder=max(0.,peak-.62);
 col*=peak<.62?1.:(.62+.38*(1.-exp(-shoulder/.38)))/peak;
 col=mix(col,vec3(1.),.23*(1.-exp(-shoulder*.9)));
 col=1.055*pow(max(col,vec3(0.)),vec3(.416667))-.055;
 col=.5+(col-.5)*1.044;
 col*=1.-.16*dot(tc-.5,tc-.5);
 col+=.0075*(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5);
 gl_FragColor=vec4(col,1.);
 }`,
  });
  const resolve = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  post.add(resolve);
  const stair = lamp && stairLight(material,lamp);
  // Read a single depth texel only when a gesture begins. This sees the same
  // alpha-cut leaf, displaced tip or stair face as the colour pass.
  const pickingScene = new T.Scene(), coords=new T.Vector2(),
        pixelTarget=new T.WebGLRenderTarget(1,1,{depthBuffer:false,stencilBuffer:false}),
        rgba=new Uint8Array(4);
  const sampler=new T.ShaderMaterial({
    uniforms:{zBuffer:{value:target.depthTexture},at:{value:coords}},
    vertexShader:'void main(){ gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader:`uniform highp sampler2D zBuffer;
    uniform vec2 at;
    void main(){
      float z=texture2D(zBuffer,at).r;
      float n=floor(z*16777215.);
      gl_FragColor=vec4(floor(n/65536.),mod(floor(n/256.),256.),mod(n,256.),255.)/255.;
    }`
  });
  pickingScene.add(new T.Mesh(new T.PlaneGeometry(2,2),sampler));
  const clipToWorld=new T.Matrix4();
  function pick(u,v){
    coords.set(u,1-v);
    const lastTarget=renderer.getRenderTarget();
    renderer.setRenderTarget(pixelTarget);
    renderer.render(pickingScene,lens);
    renderer.readRenderTargetPixels(pixelTarget,0,0,1,1,rgba);
    renderer.setRenderTarget(lastTarget);
    const depth=(rgba[0]*65536+rgba[1]*256+rgba[2])/16777215;
    if(depth>=.9999998||depth<.0001)return null;
    return new T.Vector3(u*2-1,1-v*2,2*depth-1).applyMatrix4(clipToWorld);
  }
  let flower;
  const draw=(view=camera,source=scene,visibility) => {
    const storm=stormFrame?.(source,view);
    const u=material.uniforms;
    u.stormTime.value=storm?.time ?? -1;
    u.thunderLight.value.w=0;
    u.stormDomain.value.x=0;
    if(storm){
      view.updateMatrixWorld();
      u.thunderLight.value.copy(storm.light.position).applyMatrix4(view.matrixWorldInverse);
      u.thunderLight.value.w=storm.light.intensity;
      u.stormDomain.value.set(storm.light.radius,storm.light.time,storm.light.coverage);
      u.stormBasis.value.setFromMatrix4(view.matrixWorld);
      if(storm.time>=0){
        u.cloudLight.value.copy(storm.head).applyMatrix4(view.matrixWorldInverse).setW(0).normalize();
        u.cloudLight.value.w=storm.flash;
      }
    }
    const { width, height } = renderer.domElement;
    target.setSize(width, height);
    material.uniforms.px.value.set(1 / width, 1 / height);
    source.userData.prepareAtlas?.(view,renderer);
    prepareWater(renderer,view,source);
    renderer.setRenderTarget(target);
    material.uniforms.inv.value=view.projectionMatrixInverse;
    material.uniforms.diveWorld.value=view.matrixWorld;
    waterUniforms(source,view,material.uniforms.waterState.value);
    // Water renders its own reflected view first. A main-camera selection
    // must never leak into that pass, the map or a secondary scene.
    if(visibility)visibility.draw(renderer,source,view);
    else renderer.render(source,view);
    if(stair)resolve.material=source===scene?stair(view):material;
    const focus=view.userData.snowFocus||view.userData.sprigFocus||(source===scene&&view===camera&&closeFocus?.());
    if(focus&&(view.userData.snowFocus||focus<1.3)){
      flower??=peachLens(material,lens);
      resolve.material=flower(renderer,focus,width,height,!!view.userData.snowFocus);
    }else if(!stair)resolve.material=material;
    if(view===camera)clipToWorld.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse);
    renderer.setRenderTarget(null);
    renderer.render(post, lens);
  };
  draw.pick=pick;
  return draw;
}
