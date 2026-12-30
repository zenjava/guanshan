import {
  DataTexture, RedFormat, LinearFilter, LinearMipmapLinearFilter, DynamicDrawUsage,
  BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector3, MathUtils
} from 'three';

const {clamp,smoothstep,lerp}=MathUtils;
const {sin,cos,abs,max,min}=Math;
const count=128;

// A small alpha-only density map. Four octaves of seeded value noise break
// up the billows, while a soft perimeter keeps them from outlining a square.
function dustMap(){
  const n=64,alpha=new Uint8Array(n*n);
  function pixel(x,y){
    let v=Math.imul(x,374761393)+Math.imul(y,668265263);
    v=Math.imul(v^(v>>>13),1274126177);
    return ((v^(v>>>16))>>>0)/4294967296;
  }
  function fog(x,y){
    const i=Math.floor(x),j=Math.floor(y);
    const a=smoothstep(x-i,0,1),b=smoothstep(y-j,0,1);
    return lerp(lerp(pixel(i,j),pixel(i+1,j),a),lerp(pixel(i,j+1),pixel(i+1,j+1),a),b);
  }
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=(i+.5)/n-.5,y=(j+.5)/n-.5;
    let density=0;
    for(let k=1;k<=8;k*=2)density+=fog((x+1)*5*k,(y+2)*5*k)/k;
    const edge=1-smoothstep(Math.hypot(x,y),.07,.49);
    alpha[j*n+i]=Math.round(255*edge*clamp((density-.33)*.98,0,1));
  }
  const map=new DataTexture(alpha,n,n,RedFormat);
  map.magFilter=LinearFilter;
  map.minFilter=LinearMipmapLinearFilter;
  map.generateMipmaps=map.needsUpdate=true;
  return map;
}

function batch(air){
  const start=new InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(DynamicDrawUsage);
  const motion=new InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(DynamicDrawUsage);
  const shape=new InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(DynamicDrawUsage);
  const geo=new InstancedBufferGeometry();
  const plane=new Float32Array([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0]);
  geo.setAttribute('position',new BufferAttribute(plane,3));
  geo.setAttribute('seedPoint',start);
  geo.setAttribute('impulse',motion);
  geo.setAttribute('wakeStyle',shape);
  geo.setIndex([0,1,2,2,3,0]);
  geo.instanceCount=0;
  const time={value:0};
  const mat=new ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{clock:time,brush:{value:dustMap()},
      uVelocity:air.uVelocity,uNight:air.uNight,uFlash:air.uFlash,uSunPower:air.uSunPower},
    vertexShader:`
      uniform float clock,uNight,uFlash,uSunPower;
      uniform vec2 uVelocity;
      attribute vec4 seedPoint,impulse,wakeStyle;
      varying vec2 patchUV;
      varying vec4 light;
      void main(){
        float t=max(0.,clock-seedPoint.w);
        float life=t/impulse.w;
        if(life>=1.){
          gl_Position=vec4(2.,2.,2.,1.);
          return;
        }
        float spray=wakeStyle.z;
        float drop=step(wakeStyle.w,0.);
        float spin=abs(wakeStyle.w);
        vec3 at=seedPoint.xyz;
        float drift=(1.-exp(-3.6*t))/3.6;
        at+=impulse.xyz*mix(drift,t,drop);
        at.xz+=uVelocity*(t-drift)*mix(.39,.12,spray);
        at.y+=mix(.26*t-.19*t*t,-4.905*t*t,drop);
        vec4 view=viewMatrix*vec4(at,1.);
        vec2 corner=position.xy;
        float angle=spin+(spin-3.)*t*.37;
        vec2 spread=corner;
        if(drop>.5){
          vec2 d=(viewMatrix*vec4(impulse.xyz-vec3(0.,9.81*t,0.),0.)).xy;
          vec2 tangent=d/max(.0001,length(d));
          spread=mat2(tangent.y,-tangent.x,tangent.x,tangent.y)*vec2(.3*corner.x,corner.y);
        }else{
          float c=cos(angle),s=sin(angle);
          spread=mat2(c,s,-s,c)*corner;
          spread.y*=mix(.78,.94,spray);
          spread*=.27+.87*sqrt(life);
        }
        view.xy+=spread*wakeStyle.x;
        vec3 colour=mix(vec3(.592,.434,.273),vec3(.65,.738,.767),spray);
        colour*=mix(.38+.67*uSunPower,.076,uNight)+.66*uFlash;
        float opacity=smoothstep(.0,.095,life)*(1.-smoothstep(.084,1.,life));
        opacity*=smoothstep(.22,1.7,-view.z);
        light=vec4(colour,wakeStyle.y*opacity);
        patchUV=corner+.5;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      uniform sampler2D brush;
      varying vec2 patchUV;
      varying vec4 light;
      void main(){
        float a=texture2D(brush,patchUV).r*light.a;
        if(a<.003)discard;
        gl_FragColor=vec4(light.rgb,a);
      }`,
  });
  const mesh=new Mesh(geo,mat);
  mesh.name='山道 · 车辙扬尘与湿地飞沫';
  mesh.frustumCulled=false;
  mesh.renderOrder=3;
  mesh.matrixAutoUpdate=false;
  return {mesh,start,motion,shape,time};
}

// A single ring buffer shared by wheels, tracks and hooves. Motion is solved
// on the GPU after emission. Once faded out, the batch leaves the scene.
export function rideWake(scene,ground,air){
  let particles,seed=62137,clock=0,expire=0,cursor=0,budget=0,phase=0,prevHeading=0;
  const previous=new Vector3();
  function random(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  function reset(){
    particles?.mesh.removeFromParent();
    if(particles)particles.mesh.geometry.instanceCount=0;
    clock=expire=cursor=phase=budget=0;
  }
  function emit(x,y,z,birth,vx,vy,vz,life,r,alpha,spray,spin){
    particles.start.setXYZW(cursor,x,y,z,birth);
    particles.motion.setXYZW(cursor,vx,vy,vz,life);
    particles.shape.setXYZW(cursor,r,alpha,spray,spin);
    particles.mesh.geometry.instanceCount=min(count,max(cursor+1,particles.mesh.geometry.instanceCount));
    cursor=(cursor+1)%count;
    expire=max(expire,birth+life);
  }
  function update(dt,spec,st){
    const pos=st.position,v=abs(st.speed),horse=st.id==='horse',tank=st.id==='tank';
    const bike=st.id==='motorcycle',mount=horse||st.id==='dragon';
    if(clock===0){previous.copy(pos);prevHeading=st.heading}
    clock+=dt;
    const turning=tank?abs(st.steer)*2.5:0;
    const amount=st.grounded?smoothstep(v+turning,1.15,mount?8:12):0;
    const before=budget;
    const pulses=!mount&&amount>0?min(24,(v+turning)*1.91)*dt:0;
    budget+=pulses;
    const feet=st.footfalls;
    const hits=mount&&amount>0&&feet&&(feet[0]>=0||feet[1]>=0||feet[2]>=0||feet[3]>=0);
    if(hits||budget>=1){
      const wet=clamp(max(air.uWet.value,air.uRain.value*.85),0,1);
      const spray=smoothstep(wet,.09,.72);
      const pull=smoothstep(abs(st.accel),1,9);
      const force=(.51+.89*amount+.47*pull+.32*abs(st.steer))*(tank?1.2:1);
      const density=lerp(st.surface==='earth'?1:st.surface==='road'?.56:.28,1,spray);
      particles??=batch(air);
      if(!particles.mesh.parent)scene.add(particles.mesh);
      for(let index=1;index<=(mount?4:budget);index++){
        const foot=index-1;
        const fraction=mount?st.footfalls[foot]:clamp((index-before)/pulses,0,1);
        if(fraction<0)continue;
        const heading=lerp(prevHeading,st.heading,fraction);
        const fx=sin(heading),fz=cos(heading),direction=st.speed<0?-1:1;
        const x0=lerp(previous.x,pos.x,fraction),z0=lerp(previous.z,pos.z,fraction);
        const birth=clock-dt*(1-fraction);
        const back=mount?(foot<2?1:-1)*spec.axle+direction*(horse?.46:.51):-direction*spec.axle;
        phase++;
        const pair=!bike&&!mount;
        for(let i=0;i<(pair?2:1);i++){
          const side=mount?(foot%2?-1:1):pair?(i?1:-1):phase%2?1:-1;
          const across=(bike?0:side*spec.track)+(random()-.5)*(tank?.39:.12);
          const x=x0+fz*across+fx*back,z=z0-fx*across+fz*back;
          const y=ground.at(x,z)+.064;
          if(!Number.isFinite(y))continue;
          const lateral=side*(.14+random()*.61)*force;
          const along=(random()-.39)*v*.12;
          const upward=(.34+random()*.72)*force;
          const vx=fx*along+fz*lateral,vz=fz*along-fx*lateral;
          const life=(.92+random()*.44)*(1-.51*spray);
          const size=(.71+random()*.59)*force*(1-.33*spray);
          emit(x,y,z,birth,vx,upward,vz,life,size,density*amount*(pair?.154:.196),spray,.05+random()*6);
          if(spray>.21){
            emit(x,y,z,birth,vx*1.51,upward*1.7,vz*1.51,.29+random()*.17,
              .061+.092*random(),spray*.72*amount,1,-1);
          }
        }
      }
      budget-=Math.floor(budget);
      particles.start.needsUpdate=particles.shape.needsUpdate=particles.motion.needsUpdate=true;
    }
    if(particles?.mesh.parent){
      particles.time.value=clock;
      if(clock>=expire)reset();
    }
    previous.copy(pos);prevHeading=st.heading;
  }
  return {update,reset,get count(){return particles?.mesh.geometry.instanceCount||0}};
}
