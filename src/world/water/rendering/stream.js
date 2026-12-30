import * as T from 'three';
import {scene} from '../../graphics/model.js';
import {tiles} from '../../graphics/surfaces.js';
import {air} from '../../weather/application/weather.js';
import {skyVariant} from '../../weather/rendering/climate-sky.js';
import {wetOptics} from './optics.js';
import {channelAt,lateralSpeed,balanceSection} from '../domain/channel.js';
import {mixingGLSL} from '../domain/jet.js';
import {mouth,outlet} from '../domain/watershed.js';
import {hydroUniforms} from '../application/basin.js';

// Project protruding stones into channel coordinates once, not every tick.
// Roughness and transverse deflection peak beside each obstruction. The
// slower separated wake decays downstream over several stone diameters.
function obstacles(rocks,head){
  return rocks.map(({x,z,r})=>{
    const q=channelAt(x,head);
    return {s:q.distance+(z-q.z)*q.tz,y:(z-q.z)*q.tx,r};
  });
}
function deflection(row,f,rocks){
  let slow=0,across=0,white=0;
  for(const rock of rocks){
    const lateral=f*row.width*.5;
    const ds=(row.distance+lateral*row.tz/row.tx-rock.s)/rock.r;
    if(ds< -2.9||ds>11)continue;
    const v=(lateral-rock.y)/rock.r;
    if(Math.abs(v)>4.1)continue;
    const r2=Math.max(1,ds*ds+v*v);
    const separation=Math.exp(-Math.abs(ds)*.29-.64*v*v);
    slow+=(v*v-ds*ds)/(r2*r2)-(ds>0?.67:0)*separation;
    across+=-2*v*ds/(r2*r2);
    white+=separation+.41/r2;
  }
  const clamp=T.MathUtils.clamp;
  return [clamp(slow,-.86,.38),clamp(across,-.66,.66),Math.min(1,white)];
}

// The travel-time coordinate is shared across all three river draws. A mark
// moving one second along it covers U metres in each local cross section.
export function streamSurface(positions,coordinates,indices,fading=null,head=false,rocks=[],reach=null){
  const hydro=[],basis=[],banks=[];
  const stones=obstacles(rocks,head);
  let station,previous,start=0;
  for(let k=0;k<positions.length;k+=3){
    const x=positions[k],f=coordinates[k/3*2+1];
    if(x!==previous){
      if(k)balanceSection(banks,start,k/3);
      start=k/3;
      station=reach?reach[k/3]:channelAt(x,head);
    }
    previous=x;
    const {speed,depth,froude,travel,tx,tz,bend,distance,width}=station;
    const [slow,swerve,foam]=deflection(station,f,stones);
    const profile=lateralSpeed(Math.min(1,Math.abs(f))*Math.sign(f),bend*2.5)*(1+slow);
    hydro.push(travel,speed,depth,froude);
    basis.push(tx,tz,distance,width*.5);
    banks.push(profile,swerve,Math.max(foam,station.impactFoam||0),Math.abs(bend));
  }
  balanceSection(banks,start,positions.length/3);
  const g=new T.BufferGeometry();
  for(const [key,data,n] of [['position',positions,3],['uv',coordinates,2],['hydraulic',hydro,4],['basis',basis,4],['banks',banks,4]]){
    g.setAttribute(key,new T.Float32BufferAttribute(data,n));
  }
  if(fading)g.setAttribute('mouthFade',new T.Float32BufferAttribute(fading,2));
  g.setIndex(indices);
  const mat=new T.ShaderMaterial({
    name:'valley-water',side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
    defines:fading?{STREAM_MOUTH:1}:{},
    uniforms:{...air,...hydroUniforms,stones:{value:tiles['valley-river-n']||null}},
    vertexShader:`
      attribute vec4 hydraulic,basis,banks;
      uniform float riverClock,riverSpeed;
      varying vec3 world;
      varying vec4 crossSection,river,local;
      #ifdef STREAM_MOUTH
      attribute vec2 mouthFade;
      varying vec2 riverWeight;
      #endif
      void main(){
        world=position;
        river=vec4(hydraulic.x,hydraulic.y*riverSpeed,hydraulic.z*pow(riverSpeed,1.5),hydraulic.w*pow(riverSpeed,.25));
        crossSection=vec4(basis.xy,uv.y,basis.w);
        local=banks;
        float amplitude=min(.043,.0125*river.w+.018*local.z);
        float phase=hydraulic.x-riverClock;
        float f=uv.y;
        float depthRatio=1.-smoothstep(.56,1.,abs(f));
        float lift=amplitude*(sin(2.7*phase+f*2.65)+.49*sin(5.64*phase-3.1*f));
        world.y+=depthRatio*(lift+min(.069,river.z-hydraulic.z));
        #ifdef STREAM_MOUTH
        riverWeight=mouthFade;
        world.y=mix(max(world.y,position.y+.009),world.y,1.-riverWeight.y);
        #endif
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
  });
  skyVariant(scene,mat,streamLight);
  const mesh=new T.Mesh(g,mat);
  mesh.name=mat.name;mesh.renderOrder=2;scene.add(mesh);
  return mesh;
}

function streamLight(material,night){
  material.fragmentShader=`
    #ifdef STREAM_MOUTH
    varying vec2 riverWeight;
    ${mixingGLSL}
    #endif
    uniform sampler2D stones,cloudMap;
    uniform vec3 uLight;
    uniform vec2 flowDrift;
    uniform float flowTime,riverClock,riverSpeed,uCloud,uWind,uSunPower,uRain,uTwilight;
    ${night?`uniform vec3 uMoonDir,uNightZenith,uHorizon;
      uniform float uNight,uMoonPower,uFlash;`:''}
    varying vec3 world;
    varying vec4 crossSection,river,local;
    ${wetOptics}
    vec2 readSlope(vec2 p){return texture2D(stones,p).xy-.5;}
    // Stagger two advections, fading only at reset, to bound UV shear.
    vec2 follow(vec2 p,vec2 slip,float phase,vec2 scale){
      float a=fract(phase);
      float b=fract(phase+.5);
      vec2 left=readSlope((p-slip*(a-.5))*scale);
      vec2 right=readSlope((p-slip*(b-.5))*scale+vec2(.376,.411));
      return mix(left,right,abs(a*2.-1.));
    }
    void main(){
      vec3 eye=normalize(cameraPosition-world);
      float f=crossSection.z;
      float side=abs(f);
      vec2 tangent=normalize(crossSection.xy);
      mat2 axes=mat2(tangent,vec2(-tangent.y,tangent.x));
      float depth=river.z*min(1.,max(0.,(1.-side)/.44));
      float Fr=river.w*local.x;
      vec2 marker=vec2(river.x-riverClock,f*2.5);
      vec2 slip=vec2(local.x-1.,2.5*local.y*river.y/(riverSpeed*max(.6,crossSection.w)));
      vec2 a=follow(marker,slip*1.98,riverClock/1.98,vec2(.186,.271));
      vec2 b=follow(marker+.11*a,slip*1.34,riverClock/1.34,vec2(.552,.493));
      vec2 wind=readSlope((world.xz-flowDrift)*.494);
      vec2 rain=rainfall(world.xz,flowTime,uRain);
      float rough=smoothstep(.43,1.97,Fr)+local.z*.81+local.w*.42;
      vec2 ripple=axes*(a*.16+b*(.083+.17*rough))*min(1.44,river.y*.71+.33);
      ripple+=wind*min(.13,.012*uWind)+rain;
      vec3 n=normalize(vec3(ripple.x,1.,ripple.y));
      vec3 ray=reflect(-eye,n);
      float facing=max(0.,dot(eye,n));
      float fresnel=fresnelWater(facing);
      float canopy=smoothstep(.03,.49,ray.y);
      vec3 sky=mix(vec3(.38,.62,.88),vec3(.54,.62,.66),uCloud);
      vec3 reflection=mix(vec3(.035,.096,.054)*(1.+.58*wind.x),sky,canopy);
      float plank=abs((world.x+30.5)*.99339+(world.z-43.)*.11475);
      float lit=smoothstep(.981,2.58,plank);
      float sun=pow(max(0.,dot(ray,uLight)),312.)*uSunPower*lit*(1.-uCloud*.93);
      float weight=1.-exp(-depth*3.86);
      // Fast shallows entrain air even when the pebble bed is exposed.
      // Draw the larger tongues of white water in travel time, so their
      // motion stays visible at aerial scales as the small ripples filter out.
      vec2 streak=texture2D(cloudMap,marker*vec2(.103,.135)+.12*a).rg-.5;
      float churn=smoothstep(-.036,.228,streak.x*1.7+.62*streak.y+.37*b.x+.19*a.y);
      float rapids=smoothstep(.92,2.59,Fr)*smoothstep(.08,.42,1.-side);
      vec3 water=mix(vec3(.082,.194,.149),vec3(.018,.107,.099),weight)*(1.+.225*streak.x);
      float foam=clamp(rough*.84+.41*local.z,0.,1.)*smoothstep(.126,.557,b.x+a.y*.65+local.z*.17);
      foam+=(.073+.67*churn)*rapids;
      vec3 result=mix(water,reflection,.064+.92*fresnel);
      result*=mix(.38,1.,lit)*mix(.64,1.,smoothstep(.0,.47,1.-side));
      result+=vec3(1.,.92,.72)*sun*3.47+vec3(.686,.822,.772)*(.62*foam+.44*length(rain));
      result*=mix(1.,.26,uTwilight)*(1.-uCloud*.246);
      ${night?`
      if(uNight>0.){
        vec3 moonSky=mix(uHorizon,uNightZenith,smoothstep(.05,.7,ray.y));
        float glimmer=pow(max(0.,dot(ray,uMoonDir)),470.)*uMoonPower*lit;
        vec3 night=mix(water*vec3(.047,.086,.132),moonSky,canopy*lit*(.21+.79*fresnel));
        night+=vec3(.57,.76,1.)*(glimmer*.91+.075*foam+.036*length(rain)+uFlash*.44*lit);
        result=mix(result,night,uNight);
      }`:''}
      float pathLength=length(cameraPosition-world);
      float far=smoothstep(7.,76.,pathLength);
      float alpha=clamp(.209+.575*weight+fresnel+.77*foam+sun+.233*far+.21*rapids,.135,.984);
      #ifdef STREAM_MOUTH
      vec2 junction=world.xz-vec2(${mouth.x},${mouth.z});
      vec2 outlet=vec2(${outlet.x},${outlet.z});
      float s=dot(junction,outlet);
      vec4 fan=mixingLayer(s,dot(junction,vec2(-outlet.y,outlet.x)),riverClock);
      float jump=smoothstep(-8.,-4.6,s)*(1.-smoothstep(-1.2,6.,s));
      float ridge=smoothstep(-.21,.59,1.81*streak.x+.76*a.x+.72*b.y);
      float froth=jump*(1.-smoothstep(.58,.96,side))*(.105+.75*ridge);
      froth+=.34*fan.z*fan.w*smoothstep(.05,.57,readSlope(fan.xy*vec2(.23,.48)).x+.61*streak.y);
      vec3 estuary=mix(vec3(.03,.152,.131),vec3(.024,.113,.089),weight);
      estuary*=mix(1.,.26,uTwilight)*(1.-uCloud*.246);
      ${night?'estuary*=mix(1.,.076,uNight);':''}
      result=mix(result,estuary*(1.+.23*streak.x),.76*riverWeight.y*(1.-smoothstep(.15,.77,foam)));
      result=mix(result,vec3(.65,.83,.795)*mix(1.,.27,uTwilight)${night?'*mix(1.,.055,uNight)':''},clamp(froth,0.,.92));
      alpha=mix(alpha,1.,max(jump,riverWeight.y))*riverWeight.x*(1.-smoothstep(.46,1.,side)*smoothstep(-.54,2.6,s));
      #endif
      gl_FragColor=vec4(result,alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
}

