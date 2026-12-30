import * as T from 'three';
import {kit,painted,V} from '../../../world/atlas/rendering/statues/mesh.js';
import {G} from '../../../world/water/domain/mechanics.js';
import {flights} from '../../../world/water/domain/highland.js';
import {springLip,springStart} from '../../../world/water/domain/watershed.js';
import {sectionAt,ease,mix,limit} from '../application/course.js';
import {wake} from './wake.js';
import {wetContact} from './wet-contact.js';
import {steerAngle} from '../domain/clearance.js';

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
    const since=r.lastHit?r.time-r.lastHit.time:Infinity;
    const post=1-ease((since-.18)/2.1);
    // Hold the wide airborne framing through splashdown and ease back.
    // The hull still plunges and rebounds; the lens follows the pool.
    const recover=1-ease((since-.1)/.93);
    const waterY=recover?mix(r.y,r.waterY,recover):r.y;
    const orbit=waiting?.54:a?1:max(pre,post);
    const yaw=mix(angle,-.84,orbit);
    const dist=(narrow?5.9:4.37)+orbit*1.2+max(min(r.speed*.046,.86),.86*recover);
    const behind=dist*(1-bridge*.27);
    const lift=(narrow?2.74:2.29)+orbit*1.08;
    const tilt=waiting?.16:.74;
    eye.set(r.x-sin(yaw)*behind,waterY+lift,r.z-cos(yaw)*behind);
    const ahead=tilt*(1-orbit);
    target.set(r.x+sin(angle)*ahead,waterY+.31-.16*orbit,r.z+cos(angle)*ahead);
    // Keep the camera inside the same valley on acute meanders. Do not
    // drag it through the cliff while the boat follows the airborne sheet.
    if(!a&&orbit<.75){
      const row=sectionAt(eye.x);
      const along=1-ease(orbit/.75);
      const margin=max(.32,row.w-.86/row.tx);
      const aim=mix(eye.z,row.z+r.n*.53/row.tx,along*.7);
      const clear=limit(aim,row.z-margin,row.z+margin);
      eye.z=mix(aim,clear,along);
      eye.y=max(eye.y,row.y+1.16*along)+min(.84,abs(clear-aim)*.55)*along;
      if(bridge>0){
        eye.y=mix(eye.y,row.y+.446,bridge);
        target.y=mix(target.y,r.waterY+.375,bridge);
        eye.z=mix(eye.z,row.z,bridge);
      }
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
    const fov=(narrow?61:52)+max(min(10,r.speed*.42),10*recover)+bridge*4;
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
export function spray(root,profile){
  const trail=wake(root),contact=wetContact(root,profile);
  const count=360,geo=new T.BufferGeometry();
  const pos=new Float32Array(count*3),size=new Float32Array(count),vel=new Float32Array(count*3);
  const age=new Float32Array(count),life=new Float32Array(count),radius=new Float32Array(count);
  const y0=new Float32Array(count),gradient=new Float32Array(count),foam=new Uint8Array(count);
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
  let next=0,alive=0,debt=0,hit=null,immersed=false,slopeAtBirth=0;
  let bladeSide=0,bladeTime=0,bladeX=0,bladeZ=0,bladeSpeed=0;
  function emit(x,y,z,u,v,w,s,l,onSurface=false){
    const i=next;
    next=(next+1)%count;
    if(!life[i])alive++;
    const j=i*3;
    pos[j]=x;pos[j+1]=y0[i]=y;pos[j+2]=z;
    vel[j]=u;vel[j+1]=v;vel[j+2]=w;gradient[i]=slopeAtBirth;
    life[i]=l;radius[i]=s;age[i]=0;foam[i]=onSurface?1:0;
  }
  function reset(){
    trail.reset();contact.reset();
    debt=next=alive=0;hit=null;immersed=false;bladeSide=bladeTime=bladeSpeed=0;
    life.fill(0);size.fill(0);geo.attributes.radius.needsUpdate=true;
  }
  function splashdown(r){
    hit=r.lastHit;
    const elapsed=r.time-hit.time;
    if(elapsed>=2.04)return;
    const impact=limit((hit.speed-28)/33,0,1);
    const room=r.q.width*.5-abs(r.n);
    const extent=min(.76+.5*impact,max(.54,(room-.64)/2.7));
    // The ballistic datum at the cliff is upstream of the landing. Follow
    // the receiving reach's actual wet surface, never the rebounding hull.
    const grade=r.q.x<springStart?r.q.slope:r.q.slope/r.q.tx;
    const surface=r.waterY+(r.x-hit.x)*grade;
    trail.pulse(r,hit.x,surface,hit.z,extent,hit.time);
    if(elapsed>=.3)return;
    // A short crown rakes out from the hull. The taller droplets sit to
    // either side, leaving the paddler visible through the first rebound.
    const {tx,tz}=r.q,total=132+Math.round(56*impact);
    for(let i=0;i<total;i++){
      const a=i*2.4,lateral=sin(a),forward=cos(a),p=.51+random()*.37;
      const fan=abs(lateral),scale=(1.3+random()*2.56)*extent;
      const u=tx*forward-tz*lateral,v=tz*forward+tx*lateral;
      const up=(.65+random()*(2.25+fan*2.51))*(.79+.35*impact);
      emit(hit.x+u*p,surface-u*p*grade,hit.z+v*p,u*scale+tx*.72,up,v*scale+tz*.72,
        .018+random()*(.042+.023*fan),.26+random()*.59);
    }
  }
  function blade(r,tip,grade){
    const {tx,tz,width}=r.q;
    const dx=tip.x-r.x,dz=tip.z-r.z;
    // The blade tip and the keel can be at markedly different elevations
    // on rapids. Intersect the blade with the local water plane and reject
    // dry ground, stowed paddles and a few millimetres of surface chatter.
    const cross=dz*tx-dx*tz;
    if(r.fold>.2||r.guard>.16||abs(r.n+cross)>width*.5-.07){
      immersed=false;return;
    }
    const y=r.waterY-dx*grade;
    const side=cross<0?-1:1;
    const delta=r.time-bladeTime;
    if(side===bladeSide&&delta>.0001&&delta<.22){
      const along=(tip.x-bladeX)*tx+(tip.z-bladeZ)*tz;
      bladeSpeed=limit(along/delta-r.flow,-6,6);
    }else bladeSpeed=r.brake>.5?1:-1;
    bladeSide=side;bladeTime=r.time;bladeX=tip.x;bladeZ=tip.z;
    const wet=tip.y<y+(immersed?.012:-.007);
    if(wet===immersed)return;
    immersed=wet;
    const room=width*.5-side*(r.n+cross)-.05;
    const amount=wet?.17+.019*abs(bladeSpeed)+.048*r.drive:.104;
    trail.pulse(r,tip.x,y,tip.z,amount);
    const points=wet?10:5;
    for(let i=0;i<points;i++){
      const tangent=r.flow+bladeSpeed*(.23+.28*random());
      const outward=side*min(room/.34,.1+.58*random());
      emit(tip.x,y+.012,tip.z,tx*tangent-tz*outward,(wet?1.53:.73)*random()+.3,
        tz*tangent+tx*outward,.017+.022*random(),.19+random()*.15);
    }
  }
  function step(r,tip,dt,night,light){
    shader.uniforms.intensity.value=1-night*.78;
    shader.uniforms.pixels.value=Math.min(1400,innerHeight*devicePixelRatio);
    slopeAtBirth=r.q.x<springStart?r.q.slope:r.q.slope/r.q.tx;
    if(r.lastHit&&r.lastHit!==hit)splashdown(r);
    if(r.air||r.done)immersed=false;
    if(dt&&!r.air&&!r.done){
      const grade=slopeAtBirth,{tx,tz}=r.q,w=r.water;
      const angle=steerAngle(r),c=cos(angle),s=sin(angle);
      const ax=tx*c-tz*s,az=tz*c+tx*s;
      const bias=limit(.5-r.edge*.32*Math.sign(r.n)-.16*w.sway,.06,.94);
      blade(r,tip,grade);
      // Volume swept by the two chambers and local breaking control air
      // entrainment. A boat advected with the water produces little spray.
      const crest=limit((w.froude-.36)/1.4,0,1);
      debt+=dt*min(252,w.displaced*(88+136*crest)+47*r.churn+82*r.edge);
      while(debt>=1){
        debt--;
        const side=random()>bias?1:-1;
        const z=(w.slip<0?-1:1)*(random()*1.13-.2),n=side*(.51+.12*random());
        const x=r.x+ax*z-az*n,Z=r.z+az*z+ax*n,y=r.waterY+.033-grade*(x-r.x);
        const room=max(0,r.q.width*.5-side*(r.n+z*s+n*c)-.055);
        if(room<=0)continue;
        const riding=random()<.51;
        const tangent=r.flow+(r.speed-r.flow)*(riding?.1:.46);
        const sideways=w.cross+side*min(room/.45,(.14+.6*random())*(.35+crest+.27*abs(w.sway)));
        const u=tx*tangent-tz*sideways;
        const rise=riding?0:.16+random()*(.16+.52*crest+.58*r.edge+.11*abs(w.sway));
        emit(x,y,Z,u,rise-grade*u,tz*tangent+tx*sideways,
          riding?.019+random()*.039:.015+random()*.022,.19+random()*.33,riding);
      }
    }
    contact.step(r,tip,immersed,dt,night,light);
    trail.step(r,night);
    cloud.visible=alive>0;
    if(!alive||!dt)return;
    for(let i=0;i<count;i++)if(life[i]){
      const j=i*3;
      age[i]+=dt;
      if(age[i]>life[i]||(!foam[i]&&pos[j+1]<y0[i]-.027)){size[i]=life[i]=0;alive--;continue}
      size[i]=radius[i]*Math.sqrt(1-age[i]/life[i]);
      pos[j]+=vel[j]*dt;pos[j+1]+=vel[j+1]*dt;pos[j+2]+=vel[j+2]*dt;
      y0[i]-=gradient[i]*vel[j]*dt;
      if(!foam[i]){pos[j+1]-=.5*G*dt*dt;vel[j+1]-=G*dt}
    }
    geo.attributes.position.needsUpdate=geo.attributes.radius.needsUpdate=true;
  }
  return {step,reset,get waveHeight(){return contact.peak},get paddleWet(){return immersed}};
}
