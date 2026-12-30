import * as T from 'three';
import {tiles} from '../../../world/graphics/surfaces.js';
import {waterY,halls,SHAFT,springDrops,descentTime} from '../domain/survey.js';

export function field(){
  return {
    tick:{value:0},origin:{value:0},mist:{value:new T.Color()},accent:{value:new T.Color()},
    wash:{value:new T.Color()},lamp:{value:1},beam:{value:new T.Vector3()},
    gate:{value:new T.Vector3()},run:{value:new T.Vector3()},section:{value:0},
    rock:{value:tiles.rock},bump:{value:tiles['rock-n']},salt:{value:tiles.granite},
    fluid:{value:waterY},wake:{value:Array.from({length:6},()=>new T.Vector4(0,0,-5,0))}
  };
}
export function tintField(f,l){
  const room=halls[l];
  f.origin.value=-room.depth;
  f.accent.value.set(room.tone);f.wash.value.set(room.wall);
  f.mist.value.set(room.fog);f.section.value=l;
}
const vary=`
  varying vec3 p,n,local;
  uniform float tick,origin,section,lamp,fluid;
  uniform vec3 mist,accent,wash,beam,gate,run;
  vec3 lightAt(vec3 point,vec3 norm){
    vec3 v=point-cameraPosition;
    float radius=length(v);
    float cone=smoothstep(.926,.994,dot(normalize(v),beam));
    float fall=1./(1.+radius*radius*.015);
    return vec3(1.,.92,.74)*lamp*(cone*2.6+.09)*fall*
      (.28+.74*max(0.,dot(norm,normalize(-v))));
  }
  float power(vec3 d){return 1./(1.+dot(d,d));}
  vec3 haze(vec3 col,float distanceToEye){
    float t=1.-exp(-.0086*max(distanceToEye-4.,0.));
    return mix(col,mist,t);
  }
`;
const basic=`
  varying vec3 p,n,local;
  void main(){
    local=position;
    vec4 wp=modelMatrix*vec4(position,1.);
    p=wp.xyz;n=mat3(modelMatrix)*normal;
    gl_Position=projectionMatrix*viewMatrix*wp;
  }`;
const convert=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;
export function mineral(f,colors=false){
  return new T.ShaderMaterial({
    uniforms:f,vertexColors:colors,side:T.DoubleSide,
    vertexShader:colors?basic.replace('void main(){','varying vec3 tint;void main(){tint=color;'):basic,
    fragmentShader:`
      ${vary}
      ${colors?'varying vec3 tint;':''}
      uniform sampler2D rock,bump,salt;
      void main(){
        vec3 N=normalize(n);
        if(!gl_FrontFacing)N=-N;
        vec3 q=vec3(p.x,p.y-origin,p.z);
        vec3 eye=cameraPosition-p;
        float d=length(eye);
        eye/=max(.001,d);
        float horizontal=abs(N.y);
        vec2 slate=q.xz+vec2(.42,-.19)*q.y;
        vec2 face=vec2(q.x-q.z*.82+.21*q.y,q.y+.142*q.x+.165*q.z);
        vec2 band=vec2(q.x+q.z*.34,face.y+.3*sin(q.z*.81));
        vec3 a=texture2D(rock,slate*.21).rgb;
        vec3 b=texture2D(rock,face*vec2(.173,.287)).rgb;
        vec3 c=texture2D(salt,band*.098).rgb;
        vec3 body=mix(b,a,smoothstep(.45,.85,horizontal));
        vec3 fine=texture2D(rock,(slate+face)*.737).rgb;
        vec3 micro=texture2D(bump,(slate*.57+face)*.284).rgb*2.-1.;
        N=normalize(N+micro*.24);
        float ridge=abs(sin(3.89*face.y+2.46*c.r+5.43*b.r+sin(q.z*1.35)));
        float scum=.106*(1.-smoothstep(.01,.19,ridge));
        float lamina=.94+.22*sin(face.y*3.62+cos(q.z*.78)+b.b*6.);
        vec3 diffuse=(.031+body*2.21+.26*c+scum)*(.63+fine*1.15)*lamina;
        diffuse*=${colors?'tint':'wash'};
        float down=1.-smoothstep(2.,13.,q.y);
        // Cool secondary bounce from pools, warm falloff from alternating lanterns.
        float side=abs(q.x);
        float nearest=mod(-q.z-6.56+3.,6.)-3.;
        vec3 strand=vec3((side-1.62)*.92,q.y-1.41,nearest);
        float lamps=power(strand)*smoothstep(2.,7.,-q.z)*(1.-smoothstep(-gate.z,-gate.z+6.,-q.z));
        vec3 cold=vec3(q.x+8.,q.y-2.,q.z+18.);
        vec3 warm=vec3(q.x-9.8,q.y-4.4,q.z+24.);
        float washA=power(cold*.171)*1.93;
        float washB=power(warm*.19)*1.71;
        float nearWell=power((q-vec3(0.,1.,0.))*.122);
        vec3 light=vec3(.132,.149,.171)*(.81+.26*N.y)+.114*accent;
        vec3 direction=normalize(vec3(-.8,.41,.6));
        light+=vec3(.37,.44,.51)*max(0.,dot(N,direction));
        light+=accent*(.35+max(0.,dot(N,normalize(-cold))))*(washA+.19*nearWell);
        light+=vec3(1.,.47,.16)*(lamps*3.56+washB*(.41+.73*max(0.,dot(N,normalize(-warm))))+.2*nearWell);
        light+=lightAt(p,N);
        float pearl=power((q-gate)*.36);
        light+=accent*pearl*1.59;
        float night=.34+.19*sin(.31*q.z+section)+.13*sin(.5*q.x-.26*q.z);
        light+=accent*night*max(0.,dot(N,normalize(vec3(.73,.54,-.32))));
        float ceiling=smoothstep(8.,27.,q.y);
        light*=1.-.52*ceiling;
        float wet=1.-smoothstep(fluid,fluid+1.77,q.y)+smoothstep(.49,.89,c.g)*.33;
        float caustic=abs(sin(q.x*2.9+2.*sin(q.z*1.73+tick*.83))+
          cos(q.z*2.56+.42*sin(q.x*6.2)+tick*.67));
        light+=accent*.29*wet*down*(1.-smoothstep(.02,.21,caustic));
        float glint=pow(max(0.,dot(N,normalize(eye+direction))),27.);
        vec3 col=diffuse*light*(1.-.23*wet)+vec3(.38,.55,.57)*glint*(.18+wet);
        col*=.99-.09*min(1.,d/160.);
        gl_FragColor=vec4(haze(col,d),1.);
        ${convert}
      }`
  });
}

export function spring(f){
  // The aperture of the lift remains dry. Gravity-capillary waves obey
  // finite-depth dispersion. Impacts have a moving front and decay in
  // space and time, phase-locked to the particles falling above them.
  const g=new T.RingGeometry(SHAFT+1.4,112,96,30);
  g.rotateX(-Math.PI/2);
  const m=new T.ShaderMaterial({uniforms:f,transparent:true,depthWrite:false,
    vertexShader:basic,
    fragmentShader:`
      ${vary}
      uniform vec4 wake[6];
      vec2 wave(vec2 q,vec2 dir,float k,float amp,float phase){
        float omega=sqrt((9.81*k+.0000721*k*k*k)*tanh(k*.255));
        return dir*k*amp*cos(dot(q,dir)*k-tick*omega+phase);
      }
      vec2 ripple(vec2 q,vec2 center,float start){
        vec2 delta=q-center;
        float r=max(.01,length(delta));
        float t=mod(tick+start,3.7);
        float offset=r-t*.883;
        float fade=exp(-2.8*r-4.*abs(offset));
        return delta/r*cos(offset*35.)*.38*fade;
      }
      void main(){
        vec2 q=p.xz;
        vec2 grad=wave(q,vec2(.8,.6),9.3,.003,.56)
          +wave(q,vec2(-.6,.8),16.1,.0018,2.93)
          +wave(q,vec2(.28,-.96),23.2,.00086,1.41)
          +wave(q,vec2(-.8,-.6),36.4,.00038,1.89);
        ${springDrops.map(([x,z,t])=>'grad+=ripple(q,vec2('+x.toFixed(3)+','+z.toFixed(3)+'),'+t.toFixed(3)+');').join('\n')}
        if(distance(q,run.xy)<14.&&run.z>.0){
          for(int i=0;i<6;i++){
            vec4 impact=wake[i];
            float age=tick-impact.z;
            if(age>=0.&&age<2.1){
              vec2 radial=q-impact.xy;
              float r=max(.013,length(radial));
              float head=r-1.55*age;
              float decay=exp(-1.44*age-6.4*abs(head));
              grad+=radial/r*.17*impact.w*sin(18.*head)*decay;
            }
          }
        }
        vec3 N=normalize(vec3(-grad.x,1.,-grad.y));
        vec3 view=cameraPosition-p;
        float d=length(view);
        view/=max(d,.01);
        vec3 reflected=reflect(-view,N);
        float fr=.02037+.97963*pow(1.-clamp(dot(view,N),0.,1.),5.);
        vec2 v=q+reflected.xz*(7./max(.17,reflected.y));
        float shelves=.28+.13*sin(v.x*.89+cos(v.y*.77))+.09*cos(.53*v.y+.9);
        float streaks=.11+.085*cos(v.x*.48+sin(v.y*.21));
        vec3 body=accent*(.14+power(vec3(q.x*.17,0.,(q.y+14.)*.19))*.61);
        vec3 glint=vec3(.97,.46,.14)*power(vec3(abs(q.x)-1.65,0.,mod(-q.y-6.58+3.,6.)-3.));
        // Intersect the reflected ray with the elevation of each pair of
        // wick lamps. Interpolate the same bridge centre as the handrail.
        vec2 lit=q+reflected.xz*(1.51/max(.026,reflected.y));
        float station=clamp(floor((-lit.y-6.58)/6.+.5),0.,floor((-gate.z-5.)/6.));
        float s=station*6.+6.58;
        float railCenter=clamp((s-6.5)*.25,.0,1.)*(.63+.24*section)*
          sin((s-6.5)*.225)*(1.+.35*sin(section*7.+.08*s));
        vec2 delta=(vec2(abs(lit.x-railCenter)-1.61,lit.y+s))*vec2(2.7,1.2);
        float shimmer=power(vec3(delta,0.))*smoothstep(.02,.075,reflected.y);
        vec3 shine=vec3(1.,.58,.18)*(shimmer*.91+shimmer*shimmer*1.81);
        vec3 reflectedRock=.37*accent*shelves+vec3(.16,.18,.19)*streaks;
        vec3 col=mix(body,reflectedRock,fr)+glint*.24+shine*(.27+fr)+lightAt(p,N)*.15;
        gl_FragColor=vec4(haze(col,d),.47+.46*fr);
        ${convert}
      }`
  });
  const mesh=new T.Mesh(g,m);mesh.position.y=waterY;mesh.name='洞泉 · 涟漪';
  return mesh;
}

export function moteCloud(f){
  const count=1342,data=new Float32Array(count*3);
  let seed=712;
  function rand(){return (seed=(1664525*seed+1013904223)>>>0)/4294967296}
  for(let i=0;i<count;i++)data.set([rand(),rand(),rand()],3*i);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(data,3));
  const m=new T.ShaderMaterial({
    uniforms:f,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float tick,origin,section;
      varying float alpha;
      void main(){
        vec3 delta=position-.5;
        float r=position.x*27.;
        delta*=vec3(46.,24.,46.);
        delta.x+=tick*.071+sin(tick*.25+r);
        delta.y+=tick*.116;
        vec3 absP=mod(delta-cameraPosition+vec3(23.,12.,23.),vec3(46.,24.,46.))+cameraPosition-vec3(23.,12.,23.);
        absP.y+=.28*sin(tick*.62+r);
        vec4 eye=viewMatrix*vec4(absP,1.);
        alpha=(.24+.17*sin(r+tick*.56))*(1.-smoothstep(9.,24.,length(eye.xyz)));
        if(section>3.5)alpha*=2.21;
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(12./max(1.,-eye.z),1.6,4.2);
      }`,
    fragmentShader:`
      varying float alpha;
      uniform vec3 accent;
      void main(){
        float a=1.-smoothstep(.06,.5,length(gl_PointCoord-.5));
        gl_FragColor=vec4(mix(vec3(.93,.78,.56),accent,.56),a*alpha);
        ${convert}
      }`
  });
  const cloud=new T.Points(g,m);cloud.frustumCulled=false;
  return cloud;
}

export function dripping(f){
  const xyz=[];
  for(const [x,z,start] of springDrops){
    for(let j=0;j<3;j++)xyz.push(x,z,start-j*.051);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  const m=new T.ShaderMaterial({uniforms:f,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float tick,fluid;
      varying float a;
      void main(){
        float age=mod(tick+position.z,3.7);
        float falling=${descentTime};
        float t=falling-(3.7-age);
        float y=fluid+4.905*(falling*falling-t*t);
        vec4 eye=modelViewMatrix*vec4(position.x,y,position.y,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(23./max(-eye.z,1.),1.4,4.);
        a=step(0.,t)*.88;
      }`,
    fragmentShader:`
      varying float a;
      void main(){
        gl_FragColor=vec4(.67,.91,1.,a*(1.-smoothstep(.12,.5,distance(vec2(.5),gl_PointCoord))));
        ${convert}
      }`
  });
  const drops=new T.Points(g,m);drops.frustumCulled=false;
  return drops;
}
