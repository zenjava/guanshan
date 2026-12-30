import * as T from 'three';
import {parcel,plungeImpact,sprayBands,sprayGLSL,ejection} from '../domain/plunge.js';
import {fallClock} from '../domain/fall-profile.js';

// Sixteen floats for the pool plus fixed spray cohorts. Reuse all buffers,
// update once per water tick, including when several passes render a fall.
export function drivePlunge(lip,profile,depth,water) {
  const hit={},impact={},band={}, start=water.flowTime.value;
  const clock=fallClock(lip,start);
  const dynamics=new T.Vector4(),roller=new T.Vector4(),tangent=new T.Vector2();
  const flights=new Float32Array(sprayBands*4),phases=new Float32Array(sprayBands);
  const cycles=new Float64Array(sprayBands);
  const uniforms={
    collision:{value:dynamics},roller:{value:roller},skimming:{value:tangent},
    trajectories:{value:flights},ejectPhase:{value:phases},pulse:{value:0},
    flightPhase:clock.flight, lensPixels:{value:760},
  };
  let last=start, initialized=false;
  function advance(){
    const time=water.flowTime.value;
    if(initialized&&time===last)return;
    const dt=Math.max(0,time-last);
    last=time;initialized=true;
    const scale=water.riverSpeed.value,wind=water.flowWind.value;
    parcel(lip,1,scale,wind.x,wind.y,profile,hit);
    plungeImpact(hit,depth,lip.grade||0,impact);
    clock.update(time,scale,hit.duration,hit.speed);
    dynamics.set(hit.duration,impact.normalSpeed,impact.head,impact.radius);
    roller.set(impact.spread,impact.amplitude,impact.sprayFraction,hit.discharge);
    tangent.set(impact.tangentX,impact.tangentZ);
    uniforms.pulse.value=(uniforms.pulse.value+dt*impact.omega)%(2*Math.PI);
    for(let j=0;j<sprayBands;j++){
      ejection(impact,j,band);
      const i=j*4;
      flights[i]=band.lift;flights[i+1]=band.radial;flights[i+2]=band.drag;flights[i+3]=band.life;
      cycles[j]=(cycles[j]+dt/Math.max(.001,band.life))%1;
      phases[j]=cycles[j];
    }
  }
  advance();
  const dimensions=new T.Vector2();
  function tick(renderer,scene,camera){
    advance();
    uniforms.lensPixels.value=.5*renderer.getDrawingBufferSize(dimensions).y*camera.projectionMatrix.elements[5];
  }
  return {uniforms,tick};
}

export const poolGLSL=`
  uniform vec4 collision,roller;
  uniform vec2 skimming;
  uniform float pulse;
  // Treat the impact as a line, so the ends expand radially and the middle
  // expands transversely. Align the downstream wake with incident momentum.
  vec2 fromSheet(vec2 p){
    float core=.375*width*sheetScale(1.);
    return vec2(p.x,p.y-clamp(p.y,-core,core));
  }
  float poolRadius(vec2 p){
    vec2 d=fromSheet(p);
    vec2 n=skimming/max(.05,length(skimming));
    return max(0.,length(d)-.136*dot(n,d));
  }
  float timeAcross(float r){
    // u(r) = u0/(1+r/R) for a spreading wall jet. Integrate dr/u.
    return (r+.5*r*r/max(.12,collision.w))/max(.12,roller.x);
  }
  float breakers(float r){
    return 4.35*r/max(.35,collision.z)-pulse;
  }
  float churn(vec2 p){
    float r=poolRadius(p),q=r/max(.21,collision.w);
    float attenuation=1./(1.+q*q);
    float rim=exp(-6.*(q-.67)*(q-.67));
    return roller.y*(rim+.37*sin(breakers(r))*attenuation-.24*exp(-9.*q*q));
  }
`;

export const sprayVertex=`
  ${sprayGLSL}
  uniform vec4 trajectories[${sprayBands}];
  uniform float ejectPhase[${sprayBands}],lensPixels;
  varying vec4 streak;
  varying vec2 droplet;
  void main(){
    vec3 v=position;
    int index=min(int(v.z*${sprayBands}.),${sprayBands-1});
    vec4 band=trajectories[index];
    float phase=fract(v.y+ejectPhase[index]);
    float t=phase*band.w;
    float angle=(v.z*3.726+v.y)*6.283185;
    vec2 radial=vec2(cos(angle),sin(angle));
    float mist=step(2.5,band.z);
    // Droplets and aerosol share a launch zone but have distinct inertia.
    vec2 rim=vec2(.24*radial.x,(v.x-.5)*width*sheetScale(1.));
    vec2 origin=trajectory(duration())+rim;
    vec2 velocity0=band.y*radial+.43*skimming;
    vec2 airSpeed=gust()*mix(.24,.54,mist);
    vec3 stepDrop=sprayArc(t,band.z,band.x,velocity0,airSpeed,tailGrade);
    vec3 pos=vec3(origin.x,.012-origin.x*tailGrade,origin.y)+stepDrop;
    vec4 mv=modelViewMatrix*vec4(pos,1.);
    float drag=exp(-band.z*t);
    vec2 v2=mix(airSpeed,velocity0,drag);
    vec3 speed=mat3(modelViewMatrix)*vec3(v2.x,(band.x+g/band.z)*drag-g/band.z-tailGrade*v2.x,v2.y);
    float distanceToEye=max(.05,-mv.z);
    vec2 tangent=(speed.xy+mv.xy*speed.z/distanceToEye)*vec2(1.,-1.);
    float size=mix(.011+.022*v.x,.39+1.17*v.y,mist);
    float exposure=length(tangent)*.009*(1.-mist);
    float pixels=(size+exposure)*lensPixels/distanceToEye;
    gl_PointSize=clamp(pixels,1.,136.);
    gl_Position=projectionMatrix*mv;
    float cover=smoothstep(.04,1.18,pixels)*smoothstep(.004,.073,phase)*(1.-smoothstep(.76,1.,phase));
    float entrained=clamp(roller.z*roller.w*3.51,.38,1.82);
    streak=vec4(tangent/max(.001,length(tangent)),min(5.4,1.+exposure/size),mist);
    droplet=vec2(cover*entrained*mix(.79,.036,mist),angle);
  }
`;
export const sprayFragment=`
  uniform sampler2D noiseMap;
  uniform float uNight,uTwilight,uCloud,uFlash,uSunPower;
  varying vec4 streak;
  varying vec2 droplet;
  void main(){
    vec2 p=gl_PointCoord-.5;
    float crosswise=dot(p,vec2(-streak.y,streak.x));
    float r=sqrt(dot(p,p)+crosswise*crosswise*(streak.z*streak.z-1.));
    float core=1.-smoothstep(.05,.48,r);
    float fleck=texture2D(noiseMap,p*.53+droplet.y*.313).y;
    float mist=(.26+fleck)*(1.-smoothstep(.0,.5,length(p)+.16*(fleck-.5)));
    float alpha=droplet.x*mix(core,mist,streak.w);
    vec3 color=mix(vec3(.56,.79,.86),vec3(1.,1.,.97),core*.72);
    color*=.63+.43*uSunPower-.19*uCloud;
    color=color*(1.-uNight*.92)*(1.-.48*uTwilight)+.75*uFlash;
    gl_FragColor=vec4(color,min(.94,alpha));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
