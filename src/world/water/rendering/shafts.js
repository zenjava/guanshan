import * as T from 'three';
import {lake} from '../domain/watershed.js';
import {hydroUniforms,sampleGLSL} from '../application/basin.js';

// One instanced draw for shafts in the upper, sunlit water. The sampling
// lattice is fixed in the world, so light does not stick to the swimmer.
export function lightShafts(scene,air){
  const geometry=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1,1,6));
  const tiles=[];
  for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++)tiles.push(i,j);
  geometry.setAttribute('site',new T.InstancedBufferAttribute(new Float32Array(tiles),2));
  geometry.instanceCount=tiles.length/2;
  const material=new T.ShaderMaterial({
    uniforms:{...air,...hydroUniforms},depthWrite:false,transparent:true,
    side:T.DoubleSide,forceSinglePass:true,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec2 site;
      uniform vec3 uLight;
      uniform float uSunPower,uCloud;
      varying vec2 v;
      varying float strength;
      ${sampleGLSL}
      void main(){
        v=uv;
        vec2 cell=floor(cameraPosition.xz/5.)+site;
        vec3 seed=fract(cell.xyx*vec3(.1031,.1393,.0913));
        seed+=dot(seed,seed.yxz+18.13);
        vec3 randoms=fract((seed.xxy+seed.yzz)*seed.zyx);
        vec2 p=(cell+randoms.xy)*5.;
        vec4 h=waveField(p,6.);
        vec3 n=normalize(vec3(-h.y,1.,-h.z));
        vec3 path=refract(-uLight,n,.75019);
        float t=1.-uv.y;
        float distanceToTop=t*(23.+randoms.z*22.);
        vec3 origin=vec3(p.x,${lake.y}+h.x,p.y);
        vec3 ray=origin+distanceToTop*path;
        vec3 tangent=cross(path,cameraPosition-ray);
        tangent/=max(.0001,length(tangent));
        ray+=tangent*(uv.x-.5)*(.84+randoms.x*2.48+distanceToTop*.124);
        float fade=1.-smoothstep(13.6,19.6,length(cameraPosition.xz-p));
        float focusing=clamp(.63+2.8*dot(h.yz,uLight.xz)+.32*randoms.z,.12,1.31);
        strength=fade*focusing*(1.-.93*uCloud)*clamp(uSunPower,0.,1.2);
        strength*=exp(-.106*distanceToTop)*smoothstep(0.,1.7,length(cameraPosition-ray));
        gl_Position=projectionMatrix*viewMatrix*vec4(ray,1.);
      }`,
    fragmentShader:`
      varying vec2 v;
      varying float strength;
      void main(){
        float side=1.-smoothstep(.03,.5,abs(v.x-.5));
        float edges=(1.-smoothstep(.76,1.,v.y))*smoothstep(0.,.24,v.y);
        gl_FragColor=vec4(.47,.89,.97,strength*side*edges*.063);
      }`,
  });
  const shafts=new T.Mesh(geometry,material);
  shafts.name='青潭 · 随波折射的日光';shafts.frustumCulled=false;
  scene.add(shafts);
  return shafts;
}
