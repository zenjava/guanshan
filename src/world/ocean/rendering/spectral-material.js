import * as T from 'three';
import {atlasWidth,waveTiles} from '../domain/spectral-field.js';
import {eastX,eastZ,northX,northZ} from '../../village/domain/site.js';
import {outer} from '../domain/geography.js';

const spectrumSampling=`
uniform sampler2D pastWaves,futureWaves;
uniform vec4 tiles[4];
uniform float blend,hs,scaleY,scaleXZ,waterline;
uniform vec2 east,south;
vec4 waveTile(vec2 p, vec4 tile, float size){
  vec2 uv=(tile.xy+mod(p*tile.z,size)) / ${atlasWidth.toFixed(1)};
  return ((mix(texture2D(pastWaves,uv),texture2D(futureWaves,uv),blend)*255.-128.)/126.)
    *vec4(tile.w,1./1.92,1./1.92,.5);
}
float coastalGain(float d){
  return min(1.+.28*exp(-d*.18),.39*d/max(.01,hs*.55));
}
`;
const vertex=spectrumSampling+`
attribute float floorY;
varying vec3 world;
varying vec2 rest;
varying float depth;
void main(){
  world=position;
  depth=max(0.,waterline-floorY);
  rest=vec2(dot(position.xz,east),dot(position.xz,south))/scaleXZ;
  float dist=distance(cameraPosition.xz,position.xz)/scaleXZ;
  float y=0.;
  if(hs>0. && depth>.001){
    y=waveTile(rest,tiles[0],128.).x
      +waveTile(rest,tiles[1],128.).x*(1.-smoothstep(160.,580.,dist))
      +waveTile(rest,tiles[2],128.).x*(1.-smoothstep(38.,110.,dist))
      +waveTile(rest,tiles[3],64.).x*(1.-smoothstep(12.,34.,dist));
  }
  world.y=waterline+y*scaleY*coastalGain(depth);
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}
`;
const fragment=spectrumSampling+`
varying vec3 world;
varying vec2 rest;
varying float depth;
uniform vec3 uLight,uHorizon,uSunColor;
uniform vec2 windDir;
uniform float uCloud,uRain,uNight,uSunPower,seaTime,wind,limit;
uniform sampler2D waveNoise;
float noise(vec2 p){return texture2D(waveNoise,p/256.).r;}
void main(){
  if(depth<=.001||length(world.xz)<3800.||length(world.xz)>limit
    ||dot(world.xz,east)<0.||dot(world.xz,south)<0.)discard;
  vec3 V=normalize(cameraPosition-world);
  float d=distance(cameraPosition,world);
  float footprint=max(length(dFdx(rest)),length(dFdy(rest)));
  float gain=scaleY/scaleXZ*coastalGain(depth);
  vec4 a=waveTile(rest,tiles[0],128.);
  vec4 b=waveTile(rest,tiles[1],128.);
  vec4 c=waveTile(rest,tiles[2],128.);
  vec4 e=waveTile(rest,tiles[3],64.);
  vec2 fine=c.yz*(1.-smoothstep(.13,.81,footprint))+e.yz*(1.-smoothstep(.023,.163,footprint));
  float gust=noise(rest*.14+windDir*seaTime*.12);
  vec2 ripples=texture2D(waveNoise,(rest*15.-windDir*seaTime*2.6)/256.).gb-.5;
  vec2 bGrad=b.yz*(1.-smoothstep(1.,4.,footprint));
  vec2 slope=gain*(a.yz*(1.-smoothstep(5.,24.,footprint))+bGrad+fine*(.72+.62*gust)
    +ripples*(.021+.002*wind)*(1.-smoothstep(.013,.14,footprint)));
  vec2 worldSlope=slope.x*east+slope.y*south;
  vec3 N=normalize(vec3(worldSlope.x,1.,worldSlope.y));
  bool underwater=V.y<0.;
  if(underwater)N=-N;
  vec3 R=reflect(-V,N),L=normalize(uLight),H=normalize(V+L+vec3(0.,.00001,0.));
  float nv=clamp(dot(N,V),.001,1.),nl=max(0.,dot(N,L)),nh=max(0.,dot(N,H));
  float windAmount=smoothstep(2.,14.,wind);
  float rough=mix(.036,.066+.039*windAmount+.038*smoothstep(.07,.7,footprint),min(1.,gain))
    +.031*uRain;
  float a2=rough*rough;
  float denom=nh*nh*(a2-1.)+1.;
  float distribution=a2/(3.14159*denom*denom);
  float visibility=.5/max(.013,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
  float F=.02035+.97965*pow(1.-clamp(dot(L,H),0.,1.),5.);
  float reflection=.02035+(.94-rough)*pow(1.-nv,5.);
  float sunlight=nl*distribution*visibility*F*2.33*uSunPower*(1.-.8*uCloud)*(1.-.8*uRain);
  vec3 sky=mix(uHorizon*.89,vec3(.076,.225,.41),1.-exp(-max(0.,R.y)*4.9));
  sky=mix(sky,uHorizon*.75,uCloud*.68);
  sky+=uSunColor*uSunPower*.13*pow(max(0.,dot(R,L)),12.);
  float waveY=world.y-waterline;
  float crest=smoothstep(-.14,2.6,waveY)*min(1.,gain);
  vec3 deep=mix(vec3(.0021,.018,.043),vec3(.005,.078,.115),smoothstep(-1.6,1.86,waveY));
  vec3 body=mix(deep,vec3(.033,.29,.227),exp(-depth*.069));
  vec3 path=exp(-vec3(.31,.135,.093)*depth/max(.3,abs(V.y)));
  body=mix(body,vec3(.62,.56,.36),path)*(.52+.58*nl*uSunPower);
  body+=vec3(.006,.13,.117)*crest*pow(1.-nv,1.5)*(.3+.7*uSunPower);
  float compression=gain*(a.w+b.w+.49*c.w+.21*e.w);
  float birth=smoothstep(.115,.31,compression)*smoothstep(-.65,.65,waveY);
  float swell=smoothstep(3.,14.,hs);
  float wool=.65*noise(rest*.98+seaTime*.31)+.35*noise(rest*3.4-seaTime*.19);
  float surfaceFoam=birth*(.27+.52*windAmount+.21*swell)*smoothstep(.25,.72,wool+.23*birth);
  float shoreFoam=(1.-smoothstep(.16,1.35,depth))
    *smoothstep(.29,.78,wool+waveY*.31)*smoothstep(.0,.6,hs);
  vec3 col=mix(body,sky,reflection)+uSunColor*(sunlight/(1.+.39*sunlight));
  col=mix(col,vec3(.76,.89,.92)*(.54+.46*uSunPower),min(.83,surfaceFoam+shoreFoam));
  col*=1.-.91*uNight;
  if(underwater)col=mix(col,vec3(.012,.098,.138),.56);
  gl_FragColor=vec4(mix(col,uHorizon,smoothstep(190.,4750.,d)),
    smoothstep(0.,.15,depth)*(.76+.24*smoothstep(0.,1.75,depth)));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

function noiseTexture(){
  let seed=9057;
  const pixels=new Uint8Array(256*256*4);
  for(let i=0;i<pixels.length;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    pixels[i]=seed>>>24;
  }
  const texture=new T.DataTexture(pixels,256,256,T.RGBAFormat);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.generateMipmaps=true;
  texture.magFilter=T.LinearFilter;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.needsUpdate=true;
  return texture;
}

export function spectralMaterial(waves,air,line){
  const atlases=[0,1].map(()=>{
    const tex=new T.DataTexture(new Uint8Array(atlasWidth*atlasWidth*4),atlasWidth,atlasWidth,T.RGBAFormat);
    tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true;
    return tex;
  });
  const uniforms={...air,waterline:line,hs:{value:0},limit:{value:outer},blend:{value:0},
    scaleY:{value:0},scaleXZ:{value:1},seaTime:{value:0},wind:{value:0},waveNoise:{value:noiseTexture()},
    east:{value:new T.Vector2(eastX,eastZ)},south:{value:new T.Vector2(-northX,-northZ)},
    tiles:{value:waveTiles.map(tile=>new T.Vector4(...tile))},windDir:{value:new T.Vector2()},
    pastWaves:{value:atlases[0]},futureWaves:{value:atlases[1]},
  };
  const material=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,
    transparent:true,side:T.DoubleSide,forceSinglePass:true});
  const revisions=[0,0];
  function update(){
    const q=waves.state;
    uniforms.hs.value=q.hs;
    if(!q.hs){uniforms.scaleY.value=0;return}
    const {frames,blend}=waves.frame();
    for(const [i,frame] of frames.entries()){
      const slot=frame.index%2,tex=atlases[slot];
      if(revisions[slot]!==frame.revision){
        tex.image.data=frame.atlas;
        tex.needsUpdate=true;
        revisions[slot]=frame.revision;
      }
      uniforms[i?'futureWaves':'pastWaves'].value=tex;
    }
    uniforms.blend.value=blend;
    uniforms.scaleY.value=q.scaleY;
    uniforms.scaleXZ.value=q.scaleXZ;
    uniforms.seaTime.value=q.time;
    uniforms.wind.value=q.wind;
    uniforms.windDir.value.set(-Math.sin(q.windAngle),Math.cos(q.windAngle));
  }
  return {material,update};
}
