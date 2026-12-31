import * as T from 'three';
import {mountains} from './sky-earth.js';

export const SKY_HEIGHT=10000;
const {sin,cos,PI,abs}=Math;
const {smoothstep}=T.MathUtils;
function source(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
function grain(){
  const rand=source(311),n=new Uint8Array(256*256*4);
  for(let i=0;i<n.length;i++)n[i]=rand()*256;
  const map=new T.DataTexture(n,256,256);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}


function firmament(scene,uniforms){
  const dome=new T.Mesh(new T.BoxGeometry(2,2,2),new T.ShaderMaterial({
    uniforms,depthWrite:false,depthTest:false,side:T.BackSide,
    vertexShader:`varying vec3 d;
    void main(){d=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*d,1.)).xyww;}`,
    fragmentShader:`uniform sampler2D grain;
    uniform float time;
    varying vec3 d;
    void main(){
      vec3 v=normalize(d);
      vec3 sun=normalize(vec3(.68,.58,-.68));
      float mu=max(0.,dot(sun,v));
      float a=max(0.,v.y);
      vec3 c=mix(vec3(.84,.86,.88),vec3(.112,.433,.804),1.-exp(-a*5.));
      c=mix(c,vec3(.025,.157,.393),smoothstep(.13,.95,a));
      c+=vec3(.24,.14,.056)*pow(mu,4.);
      vec2 p=v.xz/(a+.10)*.021-vec2(.000046,.000024)*time;
      float n=texture2D(grain,p).x*.5+texture2D(grain,p*2.43).y*.26+
              texture2D(grain,p*5.37).z*.15+texture2D(grain,p*11.4).w*.09;
      c=mix(c,vec3(1.08,1.12,1.24),smoothstep(.48,.86,n)*smoothstep(.015,.27,v.y)*.48);
      c+=vec3(1.2,.85,.46)*(.32*pow(mu,21.)+.61*pow(mu,340.)+3.2*pow(mu,7800.));
      gl_FragColor=vec4(c,1.);
    }`,
  }));
  dome.frustumCulled=false;dome.renderOrder=-500;
  scene.add(dome);
}

// Banks of cloudlets at four distinct heights. Local billboards use a shared
// light direction, changing density, condensation at the rim and moving detail.
// Leave a hole directly below the southern platform for the look-down view.
function clouds(scene,uniforms,populate){
  const rnd=source(3901),geo=new T.InstancedBufferGeometry(),base=new T.PlaneGeometry(1,1);
  geo.setIndex(base.index);geo.setAttribute('position',base.attributes.position);geo.setAttribute('uv',base.attributes.uv);
  const locations=[],sizes=[];
  function bank(x,y,z,w,h,n,wind){
    for(let i=0;i<n;i++){
      const a=rnd()*PI*2,r=Math.sqrt(rnd());
      let width=w*(.32+.57*rnd()),height=h*(.5+.65*rnd());
      locations.push(x+w*.71*r*cos(a),y+h*((1-r)*.49+.45*rnd()),z+w*.52*r*sin(a),rnd());
      sizes.push(width,height,wind,.45+.52*rnd());
    }
  }
  if(populate)populate(bank,rnd);
  else {
  for(const [y,w,h,wind] of [[-7360,4150,1420,18],[-3980,2900,1030,25],[-440,1540,420,11],[-79,254,83,3]]){
    for(let j=0;j<54;j++){
      const a=PI*2*(j+.4*rnd())/54;
      const r=w*(.82+4.9*rnd());
      bank(sin(a)*r,y-h*.71+h*rnd()*.72,cos(a)*r,w*(.7+rnd()*.88),h,7,wind);
    }
  }
  for(let j=0;j<33;j++){
    const a=PI*2*j/33,r=90+rnd()*42;
    if(cos(a)>.67&&abs(sin(a))<.4)continue;
    bank(sin(a)*r,-17-rnd()*13,cos(a)*r,44+rnd()*54,22+rnd()*20,7,1.3);
  }
  }
  geo.setAttribute('origin',new T.InstancedBufferAttribute(new Float32Array(locations),4));
  geo.setAttribute('props',new T.InstancedBufferAttribute(new Float32Array(sizes),4));
  geo.instanceCount=sizes.length/4;
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`attribute vec4 origin,props;
      uniform float time;
      varying vec2 loc;
      varying vec4 cloudData;
      void main(){
        float r=origin.w;
        vec3 p=(modelMatrix*vec4(origin.xyz,1.)).xyz;
        p.xz+=props.z*vec2(7.*sin(.038*time+r*9.),3.*cos(time*.044+r*10.));
        vec4 centre=viewMatrix*vec4(p,1.);
        vec2 dims=props.xy;
        float zen=abs(normalize(p-cameraPosition).y);
        dims.y=mix(dims.y,dims.x*.78,zen*zen);
        centre.xy+=position.xy*dims;
        loc=uv-.5;
        float fade=smoothstep(.052,.6,-centre.z/props.x);
        float haze=smoothstep(200.,5800.,-centre.z);
        cloudData=vec4(r,props.w*fade,haze,props.z);
        gl_Position=projectionMatrix*centre;
      }`,
    fragmentShader:`uniform sampler2D grain;
      uniform float time;
      uniform float clearing;
      uniform vec2 screenSize;
      varying vec2 loc;
      varying vec4 cloudData;
      void main(){
        float q=dot(loc,loc);
        if(q>.25||cloudData.y<.01)discard;
        vec2 p=loc*.026+cloudData.x-.00017*time*vec2(1.,.14);
        float n=.54*texture2D(grain,p).r+.28*texture2D(grain,2.62*p+.00034*time).b;
        n+=.127*texture2D(grain,p*6.35).g+.053*texture2D(grain,p*14.86).a;
        float body=(1.-4.*q)+1.55*(n-.579);
        float alpha=cloudData.y*smoothstep(.018,.94,body)*(1.-smoothstep(.158,.25,q));
        float centre=dot(gl_FragCoord.xy*screenSize-.5,gl_FragCoord.xy*screenSize-.5);
        alpha*=1.-clearing*(1.-smoothstep(.045,.42,centre));
        float luma=.69+loc.y*.75+.24*n+.26*loc.x-.18*body;
        vec3 light=mix(vec3(.245,.382,.596),vec3(1.26,1.14,1.06),smoothstep(.14,1.09,luma));
        gl_FragColor=vec4(mix(light,vec3(.84,.894,.944),.52*cloudData.z),alpha);
      }`,
  }));
  mesh.frustumCulled=false;mesh.renderOrder=-100;
  mesh.name='天阙 · 云海';scene.add(mesh);
  return mesh;
}

export function createCloudSea(root,populate){
  const uniforms={time:{value:0},grain:{value:grain()},clearing:{value:0},screenSize:{value:new T.Vector2()}};
  clouds(root,uniforms,populate);
  return time=>{uniforms.time.value=time};
}

export function createAether(renderer,environment,localFloor){
  const scene=new T.Scene();
  scene.environment=environment;
  scene.environmentIntensity=.52;
  scene.background=new T.Color(0xb8d8eb);
  scene.fog=new T.FogExp2(0xb0d4ee,.00182);
  const hemi=new T.HemisphereLight(0xfff6eb,0xb4c4d4,1.04);
  const sun=new T.DirectionalLight(0xffede0,2.61);
  sun.position.set(72,106,51);sun.castShadow=true;
  const shadow=sun.shadow;
  Object.assign(shadow.camera,{top:88,bottom:-88,left:-88,right:88,near:1,far:300});
  shadow.camera.updateProjectionMatrix();
  shadow.mapSize.set(2048,2048);shadow.normalBias=.034;shadow.bias=-.00014;
  const rim=new T.DirectionalLight(0xffdfb5,1.04);
  rim.position.set(58,25,-63);
  scene.add(hemi,sun,rim,sun.target);
  const uniforms={time:{value:0},grain:{value:grain()},clearing:{value:0},screenSize:{value:new T.Vector2()}};
  firmament(scene,uniforms);
  const land=mountains(scene,uniforms,localFloor);
  clouds(scene,uniforms);
  let before=-1;
  return {
    scene,
    update(camera,t,near){
      uniforms.time.value=t;
      land.visible=camera.getWorldDirection(direction).y<.65;
      uniforms.screenSize.value.set(1/renderer.domElement.width,1/renderer.domElement.height);
      uniforms.clearing.value=.982*smoothstep(-direction.y,.69,.944);
      if(near&&t-before>1/30){
        renderer.shadowMap.needsUpdate=true;
        before=t;
      }
    },
  };
}
const direction=new T.Vector3();
