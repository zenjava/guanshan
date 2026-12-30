import { Vector3, Vector4, MathUtils } from 'three';

// A meteor moves along a fixed great-circle arc. Generate a direction once
// at ignition, so a camera pan can leave it behind or catch up with it.
export function meteorUniforms(air) {
  air.uMeteorHead ??= { value: new Vector4(0,0,0,0) };
  air.uMeteorWake ??= { value: new Vector4(0,0,0,0) };
}
export function meteorShower(camera, air) {
  const head=air.uMeteorHead.value,wake=air.uMeteorWake.value;
  const from=new Vector3(),tangent=new Vector3(),at=new Vector3(),along=new Vector3();
  let time=0, duration=0, speed=0, strength=0, waiting=0, gazing=false, count=0;
  let seed=0x227166;
  const random=()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
  function ignite(special) {
    const f=Math.min(1.25,Math.tan(camera.fov*Math.PI/360));
    const span=Math.min(1.03,f*camera.aspect);
    const sign=random()<.5?-1:1;
    // Select a point in the visible patch while looking up. Below the
    // horizon use a natural high radiant rather than a streak on the ground.
    from.set(-sign*(.11+.56*random())*span,(.24+.58*random())*f,-1)
      .normalize().applyQuaternion(camera.quaternion);
    from.y=Math.max(.32,from.y);
    from.normalize();
    tangent.set(sign*(.48+.39*random()),-.39-.46*random(),0).applyQuaternion(camera.quaternion);
    tangent.addScaledVector(from,-tangent.dot(from)).normalize();
    duration=.81+.68*random();
    strength=(special?1.45:.97)*(.83+.78*random());
    speed=Math.min(.62,.13+.63*Math.min(.78,f,span*1.6))/duration;
    time=0;count++;
  }
  function update(dt,state) {
    const looking=!!air.uStargazing.value;
    if(air.uStarlight.value<.07 || state.reducedSkyMotion || !camera) {
      head.w=0;gazing=false;duration=0;waiting=0;return;
    }
    if(looking!==gazing){
      gazing=looking;
      if(looking){waiting=.96;duration=0;head.w=0}
    }
    if(!duration){
      if(!waiting)waiting=looking?3.4+random()*5.8:8+random()*23;
      waiting-=dt;
      if(waiting>0)return;
      waiting=0;ignite(looking);
    }
    time+=Math.min(.083,dt);
    const u=time/duration;
    if(u>=1){duration=head.w=0;return}
    const angle=time*speed*(1.06-.095*u);
    const s=Math.sin(angle),c=Math.cos(angle);
    at.copy(from).multiplyScalar(c).addScaledVector(tangent,s);
    along.copy(tangent).multiplyScalar(c).addScaledVector(from,-s);
    const smooth=MathUtils.smoothstep;
    const light=strength*smooth(u,0,.15)*(1-smooth(u,.59,1))*(1+.58*Math.exp(-((u-.53)**2)*470));
    head.set(at.x,at.y,at.z,light);
    wake.set(along.x,along.y,along.z,Math.min(.235,angle,.395*speed)*(1-.47*smooth(u,.76,1)));
  }
  return {update,get count(){return count}};
}

// The tail, white-hot head and blue ionization halo all pass behind the moon,
// cirrus and volumetric cloud layers in the same render as the stars.
export const meteorShader=`
 uniform vec4 uMeteorHead,uMeteorWake;
 vec3 shootingStar(vec3 d, float pixel){
   vec3 axis=uMeteorHead.xyz;
   float front=dot(axis,d);
   if(uMeteorHead.w<=0. || front<.958)return vec3(0.);
   vec3 tangent=uMeteorWake.xyz;
   float trail=-dot(d,tangent);
   float span=max(.0001,uMeteorWake.w);
   if(trail<-.022 || trail>span+.011)return vec3(0.);
   float crossTrack=dot(d,cross(axis,tangent));
   float run=clamp(trail/span,0.,1.);
   float width=max(.00032,pixel*.82)*(1.-run*.59);
   float q=length(vec2(crossTrack,min(0.,trail)))/width;
   float core=exp(-1.32*q*q);
   float train=exp(-q*.58)*.196;
   float taper=(1.-run)*(1.-run);
   float p=length(vec2(crossTrack,trail))/max(.00053,pixel);
   float glow=.29*exp(-p*.34)+2.9*exp(-.8*p*p);
   return uMeteorHead.w*uStarlight*smoothstep(.024,.19,d.y)*
     (taper*(vec3(.69,.92,1.)*core+vec3(.26,.57,1.)*train)+vec3(1.,.964,.885)*glow);
 }
`;
