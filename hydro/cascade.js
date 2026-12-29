import * as T from 'three';
import {air} from '../weather.js';
import {tiles} from '../surfaces.js';
import {springLip,falls} from '../watershed.js';
import {hydroUniforms} from './basin.js';
import {BASE_Q,cascadeAt} from './channel.js';
import {G,angularFrequency} from './mechanics.js';
import {mountainSheet,villageSheet,sheetGLSL,fallClock,sheetScale,
  sheetDrag,mistDrag,windLimit,peakFactor} from './fall-profile.js';

const mainFall=cascadeAt();
const shared=`
  uniform vec2 flowWind;
  uniform float flowTime,riverSpeed,sprayClock,flightPhase;
  const float g=${G},Q=${BASE_Q};
  uniform float lipX,drop,down,width,initialSpeed,tailGrade;
  uniform vec2 velocity;
  ${sheetGLSL}
  float duration(){
    float dy=down*riverSpeed;
    return 2.*drop/(sqrt(dy*dy+2.*drop*g)+dy);
  }
  vec2 gust(){
    return clamp(flowWind,vec2(-${windLimit}.),vec2(${windLimit}.));
  }
  vec2 trajectory(float t){
    return vec2(lipX,0.)+t*velocity*riverSpeed+${sheetDrag}*t*t*gust();
  }
  float impactSpeed(){
    return length(vec3(velocity*riverSpeed,down*riverSpeed+g*duration()));
  }
`;

// Use the same release phase, shear and moving split for the surface and
// the airborne drops. Offsets are transverse launch velocities, so they
// vanish on the rock lip. The bulk trajectory remains the hydraulic one.
const strands=`
  vec2 strand(float s,float across,float seed,float f,float t,float released){
    float peel=smoothstep(.08,.62,f);
    float shear=.141*sin(1.38*s+seed*5.)+.052*cos(3.81*s+seed*12.)-.33*pow(abs(s/(width*.55)),3.);
    float swirl=sin(3.24*released+.76*s+seed*2.7);
    vec2 path=trajectory(t);
    path.x+=velocity.x*t*shear+f*(.39*swirl+.15*sin(8.7*released+3.8*s));
    path.y+=s*sheetScale(f)+f*(.68*cos(seed*17.)+.52*swirl)
      +smoothstep(0.,1.,f)*(.31*sin(8.9*released+s*2.1)+.34*sin(5.9*released+s*1.6)
        +.19*cos(13.75*released+4.21*s+10.*seed));
    float pulse=sin(released*7.2+seed*57.);
    float wing=across-.26*pulse;
    float fork=smoothstep(-.24,.24,wing)-.5;
    float flutter=sin(released*17.3+seed*77.+across*2.6);
    path+=peel*t*(vec2(.11*pulse,.136+.078*pulse)*fork+
      vec2(.031*flutter,.061+.028*flutter)*across);
    return path;
  }
`;

// Free jets and their splash zone share a datum, a launch velocity, a
// flight time and a wind offset. Texture phase is the parcel's launch time.
export function fallWater(parent,rand,fall=mainFall){
  const head=fall!==mainFall,x0=head?0:springLip-falls.x;
  const profile=head?mountainSheet:villageSheet;
  const clock=fallClock(fall,hydroUniforms.flowTime.value);
  const tick=()=>clock.update(hydroUniforms.flowTime.value,hydroUniforms.riverSpeed.value);
  // The GPU moves the droplets far beyond the random unit cube in the
  // position buffer. Include rain, wind and the full vertical rebound in
  // the bounds so close lateral views do not cull the spray prematurely.
  const drift=Math.SQRT2*windLimit,reach=Math.hypot(fall.vx,fall.vz)*fall.duration;
  const side=.5*fall.width*sheetScale(1,profile);
  const rim=side+reach*(peakFactor-1)+sheetDrag*drift*fall.duration**2;
  const impact=Math.hypot(peakFactor*Math.hypot(fall.vx,fall.vz,fall.down),Math.sqrt(2*G*fall.drop));
  const lift=.368*impact,apex=lift*lift/(2*G);
  const landing=new T.Vector3(x0+fall.duration*fall.vx,0,fall.duration*fall.vz);
  const middle=new T.Vector3(.5*(x0+landing.x),fall.drop*.5,landing.z*.5);
  const vertices=[],coords=[],index=[],seeds=[];
  const layout=[-1,-.91,-.78,-.54,.037,.28,.616,.706,.93,1];
  for(let row=0;row<layout.length-1;row++){
    const offset=.5*(layout[row]+layout[row+1]);
    const half=.5*(layout[row+1]-layout[row]);
    const seed=rand();if(row)rand();
    seeds.push(seed);
    for(let i=0;i<=81;i++)for(let j=0;j<=22;j++){
      const f=i/81,s=j/11-1,k=vertices.length/3;
      const lateral=(offset+half*s*1.049)*fall.width*.5;
      const flight=f*fall.duration;
      vertices.push(x0+flight*fall.vx,fall.drop-fall.down*flight-.5*G*flight**2,lateral);
      coords.push(s,f,seed);
      if(i&&j)index.push(k-24,k-23,k,k-24,k,k-1);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('flow',new T.Float32BufferAttribute(coords,3));geo.setIndex(index);
  geo.boundingSphere=new T.Sphere(middle,Math.hypot(middle.y,rim+reach+4));
  const uniforms={...hydroUniforms,...air,noiseMap:{value:tiles['valley-river-n']},
    lipX:{value:x0},drop:{value:fall.drop},down:{value:fall.down},width:{value:fall.width},
    sheetProfile:{value:new T.Vector4(...profile)},
    flightPhase:clock.flight,sprayClock:head?clock.spray:hydroUniforms.sprayClock,
    initialSpeed:{value:fall.speed},tailGrade:{value:head?0:.01475},
    velocity:{value:new T.Vector2(fall.vx,fall.vz)}};
  const mat=new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,depthWrite:false,transparent:true,forceSinglePass:true,
    vertexShader:`
      ${shared}
      ${strands}
      attribute vec3 flow;
      varying vec4 V;
      varying vec2 sheet;
      void main(){
        float f=flow.y,t=duration()*f;
        float released=t-flowTime;
        float s=position.z;
        float speed=length(vec3(velocity*riverSpeed,down*riverSpeed+g*t));
        float spread=sheetScale(f);
        float thickness=Q*pow(riverSpeed,2.5)/(width*speed*spread);
        V=vec4(flow.x,f,flow.z,released);
        sheet=vec2(s,thickness);
        vec2 path=strand(s,flow.x,flow.z,f,t,released);
        float h=drop-(down*riverSpeed+.5*g*t)*t;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(path.x,h,path.y,1.);
      }`,
    fragmentShader:`
      uniform sampler2D noiseMap;
      uniform float uNight,uTwilight,uFlash;
      varying vec4 V;
      varying vec2 sheet;
      float pore(vec2 v){
        vec3 a=fract(v.xyx*vec3(.101,.091,.0973));
        a+=dot(a,a.yzx+25.19);
        return fract((a.x+a.z)*a.y);
      }
      float eddy(vec2 v){
        vec2 i=floor(v),w=fract(v);
        w=w*w*(3.-2.*w);
        return mix(mix(pore(i),pore(i+vec2(1,0)),w.x),
          mix(pore(i+vec2(0,1)),pore(i+vec2(1)),w.x),w.y);
      }
      void main(){
        float s=sheet.x,t=V.w;
        // Combine metric coordinates with a per-jet frame so even the
        // narrow outer strands resolve separate tendrils and torn edges.
        float closeup=smoothstep(.009,.036,gl_FragCoord.w);
        float breakup=smoothstep(.05,.52,V.y)*(1.-.53*smoothstep(.038,.16,sheet.y));
        float detail=closeup*breakup;
        float dist=eddy(vec2(s*1.17,t*1.36))- .5;
        vec2 coord=vec2(s+.51*dist,t-.14*dist);
        float broad=eddy(coord*vec2(1.85,2.5)+3.41);
        float branch=V.x-.26*sin(t*7.2+V.z*57.);
        float u=branch+V.z*23.;
        float broken=eddy(coord*vec2(4.6,6.3)+broad*.86+vec2(u*1.52,t*2.8));
        float wisps=eddy(coord*vec2(12.7,16.)+vec2(u*4.42,t*4.)-.95*broken);
        vec2 grain=texture2D(noiseMap,vec2(s*.36+u*.061,t*.54)+vec2(.042*broken,.063*wisps)).rg-.5;
        float fine=clamp(.5+grain.x*2.8+grain.y,0.,1.);
        float fluid=.46*broad+.30*broken+.12*wisps+.12*fine;
        float crest=.31+.69*eddy(vec2(s*1.4,13.1+V.z));
        float column=crest*mix(.83,1.26,eddy(vec2(s*3.4,8.3)))*smoothstep(.0,.64,4.23-abs(s));
        float rough=.46*(broken-.5)+.39*(wisps-.5)+.23*(fine-.5);
        float brokenEdge=abs(V.x)+dist*(.138+.41*V.y)+(.21+.38*V.y)*(broken-.5)-detail*rough;
        float edge=(1.-smoothstep(.64,1.04,brokenEdge))*(1.-smoothstep(.89,1.,abs(V.x)));
        float tear=1.-smoothstep(.022,.207,abs(branch+.16*rough));
        float gaps=smoothstep(-.19,.095,rough+.23*(broad-.5)-.23*tear);
        float aerated=smoothstep(.16,.89,fluid+V.y*.19+.24*(wisps-.45));
        float spray=smoothstep(.217,.582,fluid+.136*column-V.y*.128+V.y*.26*(wisps-.42));
        float opacity=1.-exp(-sheet.y*(5.+185.*aerated)*column);
        vec3 col=mix(vec3(.063,.176,.169),vec3(.75,.894,.934),aerated);
        col+=vec3(.08,.09,.1)*wisps;
        col*=1.+detail*(.55*rough-.085);
        col*=1.-.45*uTwilight-.5*uNight+uFlash*.77;
        float coverage=mix(1.,.09+.91*gaps,detail);
        gl_FragColor=vec4(col,coverage*edge*min(.956,opacity+.21*aerated)*mix(.54,1.,column)*spray);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const curtain=new T.Mesh(geo,mat);
  curtain.name='泉幕 · 九股落水';curtain.renderOrder=3;parent.add(curtain);

  const foam=new T.Mesh(new T.PlaneGeometry(31,22),new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      ${shared}
      varying vec2 p;
      void main(){
        p=vec2(position.x+1.5,-position.y);
        vec2 impact=trajectory(duration())+p;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(impact.x,.046-tailGrade*impact.x,impact.y,1.);
      }`,
    fragmentShader:`
      ${shared}
      varying vec2 p;
      uniform sampler2D noiseMap;
      uniform float uNight,uTwilight;
      void main(){
        float core=.34*width*sheetScale(1.);
        vec2 rad=vec2(p.x,p.y-clamp(p.y,-core,core));
        float r=length(rad*vec2(.74,1.));
        // Turbulent spreading jet: speed decreases with radius. At the end
        // of the scour pool the returning current rejoins the main channel.
        float travel=(r+.21*r*r)/(.152*impactSpeed());
        vec2 drift=rad/max(.15,r);
        drift.x+=.14+.31*smoothstep(.1,3.7,p.x);
        vec2 coord=vec2(travel-flowTime,p.y*.14+dot(drift,vec2(.061,.24)));
        vec2 grain=texture2D(noiseMap,p*.28+vec2(.07,-.04)*flowTime).xy-.5;
        float froth=texture2D(noiseMap,coord*vec2(.27,.8)+grain*.22).x;
        // Bound the shear of the turning current after long sessions.
        float cycle=fract(flowTime*.5);
        vec2 tc=p*.73+grain*.1;
        float left=texture2D(noiseMap,tc-drift*(cycle-.5)*.116).y;
        float right=texture2D(noiseMap,tc+.319-drift*(fract(cycle+.5)-.5)*.116).y;
        froth+=mix(left,right,abs(cycle*2.-1.))-.91;
        float ring=sin(6.74*r-${angularFrequency(6.74,.51)}*flowTime+froth*2.2);
        float life=exp(-travel*.94);
        float weight=life*(.72+.68*froth+.074*ring)*smoothstep(-6.5,-1.46,p.x);
        weight*=(1.-smoothstep(3.1,8.9,r))*(1.-smoothstep(5.6,9.42,abs(p.y)));
        gl_FragColor=vec4(vec3(.68,.847,.85)*(1.-.89*uNight)*(1.-.53*uTwilight),clamp(weight,0.,.88));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  foam.frustumCulled=false;foam.name='落潭 · 回流';foam.renderOrder=3;parent.add(foam);
  const points=[];
  for(let i=0;i<(head?1340:3360);i++)points.push(rand(),rand(),rand());
  const sprayGeo=new T.BufferGeometry();
  sprayGeo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  landing.y=.5*apex;
  const spraySpread=rim+1+.222*impact/1.39+.29*drift*2*lift/G;
  sprayGeo.boundingSphere=new T.Sphere(landing,Math.hypot(landing.y,spraySpread));
  const spray=new T.Points(sprayGeo,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:`
      ${shared}
      varying float amount;
      void main(){
        vec3 v=position;
        float speed=impactSpeed();
        float lift=speed*(.053+.315*v.z*v.z);
        float life=2.*lift/g;
        float reference=2.*initialSpeed*(.053+.315*v.z*v.z)/g;
        float age=fract(v.y+sprayClock/reference)*life;
        float angle=(v.y+v.z*.37)*6.283185;
        vec2 start=trajectory(duration())+vec2(.37*v.z,(v.x-.5)*width*sheetScale(1.));
        vec2 launch=vec2(.093+.129*cos(angle),.117*sin(angle))*speed;
        float decay=(1.-exp(-1.39*age))/1.39;
        vec2 path=start+launch*decay+gust()*(age-decay)*.29;
        vec3 p=vec3(path.x,(lift-.5*g*age)*age,path.y);
        amount=(1.-age/life)*mix(.54,.021+.026*v.y,step(.39,v.z));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_PointSize=clamp((v.z>.39?1380.+v.z*2160.:24.+41.*v.x)/max(.3,-mv.z),1.,166.);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`uniform float uNight,uTwilight;varying float amount;
      uniform sampler2D noiseMap;
      void main(){
        vec2 tc=gl_PointCoord-.5;
        float air=texture2D(noiseMap,tc*.72).y;
        float edge=(1.-smoothstep(.02,.49,length(tc)+.22*(air-.5)))*(.18+air);
        gl_FragColor=vec4(vec3(.72,.93,.97)*(1.-uNight*.94)*(1.-.63*uTwilight),amount*edge);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  spray.renderOrder=4;parent.add(spray);

  // Broken strands leave the curtain with different transverse velocities.
  // Uniform emission in time produces fewer drops per metre near the bottom.
  // Distribute breakup over all nine perimeters. Reuse the same random
  // stream and particle budget, including the soft entrained mist.
  const grains=[],origins=[];
  for(let i=0;i<(head?2300:7400);i++){
    const phase=rand(),u=rand()*seeds.length,row=Math.min(seeds.length-1,Math.floor(u));
    const across=(u-row)*2-1,half=(layout[row+1]-layout[row])*.5;
    grains.push(phase,across,rand());
    origins.push((layout[row]+half*(1+across*1.049))*fall.width*.5,seeds[row]);
  }
  const mist=new T.BufferGeometry();
  mist.setAttribute('position',new T.Float32BufferAttribute(grains,3));
  mist.setAttribute('originJet',new T.Float32BufferAttribute(origins,2));
  const mistSpread=rim+.5*reach+2.2*fall.duration+(mistDrag-sheetDrag)*drift*fall.duration**2;
  mist.boundingSphere=new T.Sphere(middle,Math.hypot(middle.y,mistSpread));
  const filaments=new T.Points(mist,new T.ShaderMaterial({
    uniforms,depthWrite:false,transparent:true,
    vertexShader:`
      ${shared}
      ${strands}
      attribute vec2 originJet;
      varying vec4 plume;
      void main(){
        float q=fract(position.x+flightPhase);
        float age=duration()*q;
        float haze=step(.82,position.z);
        vec2 xz=strand(originJet.x,position.y,originJet.y,q,age,age-flowTime);
        // Lighter spray leaves the parent strand gradually and is swept
        // further by wind. The integrated extra drag begins at separation.
        float freeTime=max(0.,age-.18-.67*fract(position.z*37.1));
        float angle=position.z*1309.;
        float impulse=sin(angle);
        float spread=.086+.49*position.z*position.z+.13*abs(position.y);
        xz+=vec2(.88*impulse,cos(angle))*spread*freeTime
           +${mistDrag-sheetDrag}*freeTime*freeTime*gust()*(.32+.68*position.z);
        float y=drop-(down*riverSpeed+.5*g*age)*age;
        vec4 mv=modelViewMatrix*vec4(xz.x,y,xz.y,1.);
        float depth=max(1.,-mv.z);
        float px=(50.+91.*abs(impulse))/depth;
        gl_PointSize=mix(clamp(px,1.,11.),clamp((255.+260.*abs(impulse))/depth,1.,64.),haze);
        gl_Position=projectionMatrix*mv;
        // Project the falling velocity into the image plane. A drop seen
        // down its own axis foreshortens instead of staying screen-vertical.
        vec3 v=mat3(modelViewMatrix)*vec3(velocity.x*riverSpeed,-down*riverSpeed-g*age,velocity.y*riverSpeed);
        vec2 tangent=(v.xy+mv.xy*(v.z/depth))*vec2(1.,-1.);
        float opacity=mix((.26+.67*position.z)*smoothstep(.42,1.68,px),
          (.064+.087*abs(impulse))*(1.-smoothstep(35.,96.,depth)),haze);
        plume=vec4(tangent/max(.001,length(tangent)),haze,
          opacity*smoothstep(.02,.68,freeTime)*smoothstep(.66,2.6,depth)*(1.-smoothstep(.976,1.,q)));
      }`,
    fragmentShader:`
      varying vec4 plume;
      uniform float uNight,uTwilight;
      uniform sampler2D noiseMap;
      void main(){
        vec2 d=gl_PointCoord-.5;
        float side=dot(d,vec2(-plume.y,plume.x));
        float bead=1.-smoothstep(.05,.49,sqrt(dot(d,d)+5.8*side*side));
        float grain=texture2D(noiseMap,d*.37+plume.xy*.21).y-.5;
        float cloud=(1.-smoothstep(.04,.49,length(d)))*clamp(.64+2.3*grain,.1,1.);
        gl_FragColor=vec4(vec3(.78,.91,.92)*(1.-.84*uNight)*(1.-.62*uTwilight),
          plume.w*mix(bead,cloud,plume.z));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  filaments.renderOrder=4;filaments.name='泉幕 · 离散水珠';parent.add(filaments);
  curtain.onBeforeRender=spray.onBeforeRender=filaments.onBeforeRender=tick;
  return {curtain,spray,foam,filaments};
}
