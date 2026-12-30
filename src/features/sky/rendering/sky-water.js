import * as T from 'three';
import {channelSteps,highSection,jetPoint} from '../../../world/water/domain/highland.js';
import {cascadeAt,channelAt} from '../../../world/water/domain/channel.js';
import {G} from '../../../world/water/domain/mechanics.js';
import {springStart,springLip,falls,mouth,lake,shore,segments,TAU} from '../../../world/water/domain/watershed.js';

const {ceil,hypot,min,max,exp}=Math;
const {smoothstep}=T.MathUtils;

// One far-field draw for the complete catchment. Positions are in the
// village frame. Retain the channel sections and transit times from the
// ground-level model; no extra fluid solver runs while visiting the city.
function watershed(){
  const points=[],fields=[],index=[];
  function put(x,y,z,t,side,width,foam){
    points.push(x,y,z);
    fields.push(t,side,width,foam);
  }
  // All 384 vertices of the actual calibrated shore remain, including
  // the inlet. At kilometre range only a few interior depth bands matter.
  for(const r of [0,.38,.69,.84,.94,.98,1]){
    const k=points.length/3;
    for(let j=0;j<segments;j++){
      const {x,z}=shore(TAU*j/segments,r);
      const mixing=exp(-.004*((x-mouth.x)**2+(z-mouth.z)**2));
      put(x,lake.y,z,0,r,0,mixing);
      if(!k)continue;
      const a=k+j,b=k+(j+1)%segments;
      if(r>.38)index.push(a-segments,b-segments,b);
      index.push(a-segments,b,a);
    }
  }
  function span(i,x,y,z,w,age,foam){
    const k=points.length/3;
    for(const side of [-1,1])put(x,y,z+side*w,age,side,w,foam);
    if(i)index.push(k-2,k-1,k,k,k-1,k+1);
  }
  // Start each receiving pool on the same clock as the impacting sheet.
  function reach(a,b,at,time,impact=0){
    const n=ceil((b-a)/.98),rows=[];
    let prev,offset=0;
    for(let i=0;i<=n;i++){
      const x=i===n?b:a+(b-a)*i/n,q=at(x);
      if(prev){
        const step=hypot(x-prev.x,q.z-prev.z)*.5*(1/q.speed+1/prev.speed);
        time+=step;
        if(prev.x<a+impact)offset+=step*min(1,(a+impact-prev.x)/(x-prev.x));
      }
      const aeration=.37*smoothstep(q.froude,.72,2.3);
      const foam=impact?.83*exp(-.026*(x-a-impact)**2):0;
      rows.push({x,y:q.y,z:q.z,w:q.w,time,foam:max(aeration,foam)});
      prev={x,z:q.z,speed:q.speed};
    }
    rows.forEach(({x,y,z,w,time,foam},i)=>span(i,x,y,z,w,time-offset,foam));
    return time-offset;
  }
  let clock=0,impact=0;
  for(const run of channelSteps){
    const lip=run.end;
    clock=reach(run.start.x,lip.x,highSection,clock,impact);
    if(!lip.drop)break;
    for(let i=0;i<=20;i++){
      const p=jetPoint(lip,i/20);
      span(i,p.x,p.y,p.z,p.width*.5,clock+p.time,.84+.16*i/20);
    }
    clock+=lip.time;impact=lip.reach-.05;
  }
  clock=reach(springStart,springLip,x=>channelAt(x,true),clock);
  const fall=cascadeAt(),top=falls.y+fall.drop;
  for(let i=0;i<=20;i++){
    const f=i/20,t=f*fall.duration;
    span(i,springLip+fall.vx*t,top-(fall.down+.5*G*t)*t,falls.z+fall.vz*t,
      fall.width*.5*(1+.34*f),clock+t,.84+.16*f);
  }
  reach(falls.x,mouth.x+.9,channelAt,clock+fall.duration,fall.x);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('flow',new T.Float32BufferAttribute(fields,4));
  g.setIndex(index);
  return g;
}

const vertexShader=`
  uniform vec2 screenSize;
  attribute vec4 flow;
  varying vec3 world;
  varying vec4 surface;
  varying float coverage;
  void main(){
    world=(modelMatrix*vec4(position,1.)).xyz;
    surface=flow;
    float d=-(viewMatrix*vec4(world,1.)).z;
    // Integrate a thin, subpixel stream over a larger pixel footprint
    // with proportional attenuation. The lake perimeter stays exact.
    float pixel=2.*max(0.,d)*screenSize.y/projectionMatrix[1][1];
    float margin=flow.z>0.?clamp(.54*pixel-flow.z,0.,2.):0.;
    coverage=flow.z>0.?flow.z/(flow.z+margin):1.;
    world.z+=margin*flow.y;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }`;

const fragmentShader=`
  uniform sampler2D grain;
  uniform float time;
  varying vec3 world;
  varying vec4 surface;
  varying float coverage;
  void main(){
    vec3 ray=world-cameraPosition;
    float d=max(1.,length(ray)),slant=length(ray.xz);
    vec3 sun=normalize(vec3(.68,.465,-.68));
    float forward=pow(max(0.,dot(ray/d,sun)),4.);
    vec3 fog=mix(vec3(.277,.442,.625),vec3(.66,.754,.84),smoothstep(4000.,32000.,slant));
    fog+=vec3(.16,.094,.041)*forward;
    vec3 color;
    if(surface.z<.01){
      float wave=texture2D(grain,world.xz*.00032-vec2(.0008,.0003)*time).g;
      float shelf=smoothstep(.68,1.,surface.y);
      color=mix(vec3(.013,.087,.107),vec3(.109,.352,.322),shelf);
      color+=.049*(wave-.48)+.106*surface.w;
      float fresnel=pow(1.-abs(ray.y)/d,5.);
      color=mix(color,vec3(.29,.48,.63),.12+.58*fresnel);
    }else{
      float white=texture2D(grain,vec2((surface.x-time)*.00061,surface.y*.005)).b;
      color=mix(vec3(.065,.236,.245),vec3(.742,.898,.932),(.78+.22*white)*surface.w);
    }
    float haze=1.-exp(-1.15*(.0000102*d+.000031*slant));
    gl_FragColor=vec4(mix(color,fog,haze),coverage);
  }`;

export function aerialWater(parent,uniforms){
  const material=new T.ShaderMaterial({
    uniforms,vertexShader,fragmentShader,side:T.DoubleSide,
    transparent:true,forceSinglePass:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:0,polygonOffsetUnits:-1,
  });
  const mesh=new T.Mesh(watershed(),material);
  mesh.renderOrder=-200;
  mesh.name='观山 · 五叠泉至青潭';
  parent.add(mesh);
  return mesh;
}
