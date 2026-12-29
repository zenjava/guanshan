import * as T from 'three';
import {kit,painted,V} from '../atlas/mesh.js';
import {G} from '../hydro/mechanics.js';
import {flights} from '../hydro/highland.js';
import {springLip} from '../watershed.js';
import {sectionAt,ease,mix} from './course.js';
import {wake} from './wake.js';

const {min,max,abs,sin,cos,atan2,exp,random,PI}=Math;
const lips=[...flights.map(f=>f.x),springLip];
const local=V(),rotation=new T.Quaternion(),world=new T.Matrix4(),unit=V(1,1,1);

export function chase(camera){
  const eye=V(),focus=V(),target=V();
  let aspect=0;
  function pose(r,dt,snap=false,waiting=false){
    const a=r.air,angle=atan2(r.q.tx,r.q.tz);
    const narrow=camera.aspect<.83;
    const bridge=ease((r.x+44)/9)*(1-ease((r.x+24)/6));
    const lip=lips[r.upcoming];
    const pre=r.upcoming>=0?ease((r.x-lip+10)/10):0;
    const post=r.lastHit?1-ease((r.time-r.lastHit.time-.18)/2.1):0;
    const orbit=waiting?.54:a?1:max(pre,post);
    const yaw=mix(angle,-.84,orbit);
    const dist=(narrow?5.9:4.37)+orbit*1.2+min(r.speed*.046,.86);
    const behind=dist*(1-bridge*.27);
    const lift=(narrow?2.74:2.29)+orbit*1.08;
    const tilt=waiting?.16:.74;
    eye.set(r.x-sin(yaw)*behind,r.y+lift,r.z-cos(yaw)*behind);
    const ahead=tilt*(1-orbit);
    target.set(r.x+sin(angle)*ahead,r.y+.31-.16*orbit,r.z+cos(angle)*ahead);
    // Keep the camera inside the same valley on acute meanders. Do not
    // drag it through the cliff while the boat follows the airborne sheet.
    if(!a&&orbit<.75){
      const row=sectionAt(eye.x);
      const along=1-ease(orbit/.75);
      eye.z=mix(eye.z,row.z+r.n*.53/row.tx,along*.7);
      eye.y=max(eye.y,row.y+1.16*along);
    }
    if(bridge>0){
      const row=sectionAt(eye.x);
      eye.y=mix(eye.y,row.y+.446,bridge);
      target.y=mix(target.y,r.waterY+.375,bridge);
      eye.z=mix(eye.z,row.z,bridge);
    }
    if(a){
      eye.y+=1.8*sin(PI*a.age/a.duration);
      target.y-=.51*sin(PI*a.age/a.duration);
    }
    if(r.route==='raft'&&r.time<.78){
      // Keep the ready camera over the clear slot at the junction. Show
      // the upstream shoulder of the boat and the route down to the lip.
      const blend=1-ease(r.time/.78);
      eye.x=mix(eye.x,r.x-(narrow?4.77:4.12),blend);
      eye.y=mix(eye.y,r.y+(narrow?3.2:2.72),blend);
      eye.z=mix(eye.z,r.z+(narrow?1.27:1.55),blend);
      target.x=mix(target.x,r.x+.03,blend);
      target.y=mix(target.y,r.y-(narrow?.31:.42),blend);
      target.z=mix(target.z,r.z,blend);
    }
    if(snap||a){
      camera.position.copy(eye);focus.copy(target);
    }else{
      // Damp heading oscillation without lagging at a vertical impact.
      camera.position.lerp(eye,1-exp(-dt*(10+bridge*8)));
      focus.lerp(target,1-exp(-dt*16));
    }
    camera.up.set(0,1,0);
    camera.lookAt(focus);
    const fov=(narrow?61:52)+min(10,r.speed*.42)+bridge*4;
    if(abs(fov-camera.fov)>.08||snap||aspect!==camera.aspect){
      aspect=camera.aspect;camera.fov=fov;camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld(true);
  }
  return pose;
}

// All route gates share the same two draws. Only nearby gates are
// submitted, so no poles float over distant village rooftops.
export function markers(root){
  const flags=[0x37d5b4,0xff6e32].map((c,i)=>{
    const b=kit(),s=i?-1:1;
    b.oval(0,.072,0,.151,.152,.151,c);
    b.ring(0,.073,0,.147,.016,0xfff2d0,[PI/2,0,0],16,6);
    b.pole([0,.1,0],[0,.91,0],.023,0xeae6c8,8);
    b.pole([0,.43,0],[0,.563,0],.024,c,8);
    b.oval(0,.917,0,.033,.03,.033,0xffe6a3);
    b.sheet(5,2,(u,v)=>[u*.277*s,.88-v*.225*(1-u)-.11*u,.038*sin(u*5)],c);
    const m=b.make(painted({roughness:.45,emissive:c,emissiveIntensity:.08}));
    const poles=new T.InstancedMesh(m.geometry,m.material,4);
    root.add(poles);poles.name='双旗门';poles.frustumCulled=false;
    return poles;
  });
  return r=>{
    let n=0;
    for(let i=r.next;i<r.gates.length&&n<4;i++){
      const g=r.gates[i];
      if(g.x-r.x>68)break;
      const {q}=g;
      rotation.setFromAxisAngle(T.Object3D.DEFAULT_UP,atan2(q.tx,q.tz));
      for(let j=0;j<2;j++){
        const side=j?1:-1;
        local.set(q.x,q.y+.03+.025*sin(i+2.8*r.time+j),q.z+(g.offset+side*g.half)/q.tx);
        flags[j].setMatrixAt(n,world.compose(local,rotation,unit));
      }
      n++;
    }
    for(const m of flags){m.count=n;m.instanceMatrix.needsUpdate=true}
  };
}

// One point buffer for the diverging crest foam, blade droplets and
// ballistic touchdown plume. Birth points are world-space, never tied to the
// boat once emitted. Depth testing against the bow hides the far wake.
export function spray(root){
  const trail=wake(root);
  const count=360,geo=new T.BufferGeometry();
  const pos=new Float32Array(count*3),size=new Float32Array(count),vel=new Float32Array(count*3);
  const age=new Float32Array(count),life=new Float32Array(count),radius=new Float32Array(count);
  const y0=new Float32Array(count),foam=new Uint8Array(count);
  const attr=(k,array,item)=>geo.setAttribute(k,new T.BufferAttribute(array,item).setUsage(T.DynamicDrawUsage));
  attr('position',pos,3);attr('radius',size,1);
  const shader=new T.ShaderMaterial({
    depthWrite:false,transparent:true,
    uniforms:{intensity:{value:1},pixels:{value:520}},
    vertexShader:[
      'attribute float radius;',
      'uniform float pixels;',
      'void main(){vec4 p=modelViewMatrix*vec4(position,1.);',
      'gl_Position=projectionMatrix*p;',
      'if(radius<=0.) gl_Position=vec4(2.,2.,2.,1.);',
      'gl_PointSize=clamp(radius*pixels*projectionMatrix[1][1]/max(.1,-p.z),1.,44.);}'
    ].join('\n'),
    fragmentShader:[
      'uniform float intensity;',
      'void main(){vec2 p=gl_PointCoord*2.-1.;',
      'p.x*=1.62;float a=1.-smoothstep(.04,1.,dot(p,p));',
      'gl_FragColor=vec4(vec3(.78,.99,1.)*intensity,.69*a);',
      '#include <tonemapping_fragment>',
      '#include <colorspace_fragment>',
      '}'
    ].join('\n')
  });
  const cloud=new T.Points(geo,shader);
  cloud.name='艇艏水花与回流';cloud.renderOrder=5;cloud.frustumCulled=false;root.add(cloud);
  let next=0,debt=0,hit=null;
  function emit(x,y,z,u,v,w,s,l,onSurface=false){
    const i=next;
    next=(next+1)%count;
    const j=i*3;
    pos[j]=x;pos[j+1]=y0[i]=y;pos[j+2]=z;
    vel[j]=u;vel[j+1]=v;vel[j+2]=w;
    life[i]=l;radius[i]=s;age[i]=0;foam[i]=onSurface?1:0;
  }
  function reset(){
    trail.reset();
    debt=next=0;hit=null;
    life.fill(0);size.fill(0);geo.attributes.radius.needsUpdate=true;
  }
  function step(r,tip,dt,night){
    trail.step(r,night);
    shader.uniforms.intensity.value=1-night*.78;
    shader.uniforms.pixels.value=Math.min(1400,innerHeight*devicePixelRatio);
    if(r.lastHit&&r.lastHit!==hit&&r.time-r.lastHit.time<.3){
      hit=r.lastHit;
      for(let i=0;i<196;i++){
        const a=i*2.4,p=.44+random()*.64,scale=2.1+random()*3.25;
        emit(hit.x+cos(a)*p,hit.y,hit.z+sin(a)*p,cos(a)*scale,random()*5.5+1,sin(a)*scale,
          .019+random()*.092,.3+random()*.62);
      }
    }
    if(dt&&!r.air&&!r.done){
      debt+=dt*min(285,28*r.speed+50*r.churn+90*r.edge);
      const {tx,tz,slope}=r.q;
      while(debt>=1){
        debt--;
        const s=random()>.5?1:-1,z=random()*1.2-.31,n=s*(.51+.141*random());
        const x=r.x+tx*z-tz*n,side=r.z+tz*z+tx*n,y=r.waterY+.047-slope*z*tx;
        const tangent=.55*r.flow+random()*.36,w=s*(.26+random()*.42);
        const riding=random()<.46;
        emit(x,y,side,tx*tangent-tz*w,riding?-slope*tangent*tx:.29+random()*(.58+.76*r.edge),tz*tangent+tx*w,
          riding?.019+random()*.036:.018+random()*.023,.15+random()*.32,riding);
        if(tip.y<r.y+.015&&random()<.36)emit(tip.x,r.y+.055,tip.z,random()-.5,random()*2.42,random()-.5,.034,.28);
      }
    }
    for(let i=0;i<count;i++)if(life[i]){
      const j=i*3;
      age[i]+=dt;
      if(age[i]>life[i]||(!foam[i]&&pos[j+1]<y0[i]-.027)){size[i]=life[i]=0;continue}
      size[i]=radius[i]*Math.sqrt(1-age[i]/life[i]);
      pos[j]+=vel[j]*dt;pos[j+1]+=vel[j+1]*dt;pos[j+2]+=vel[j+2]*dt;
      if(!foam[i])vel[j+1]-=G*dt;
    }
    geo.attributes.position.needsUpdate=geo.attributes.radius.needsUpdate=true;
  }
  return {step,reset};
}
