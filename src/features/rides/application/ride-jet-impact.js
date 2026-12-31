import {angles,unitRotation,vec3} from '../../../engine/spatial/coordinates.js';

// Contact points along the nose, canopy, belly and swept leading/trailing edges.
const hull=[
  [0,1.91,7.9],[0,2.24,4],[0,2.46,2.35],[0,1.3,1],[0,1.24,-2.8],[0,1.8,-5.64],
  ...[-1,1].flatMap(s=>[[s*1.52,1.81,3.4],[s*3.9,1.72,-.03],[s*6.2,1.65,-3.04],
    [s*6.2,1.65,-4.18],[s*3.9,1.68,-4.66],[s*2.1,1.77,-7.1],[s*1.08,1.52,-1]]),
];

export function jetImpact(ground,deckHeight){
  const starts=hull.map(()=>vec3());
  const pose=angles(0,0,0,'YXZ'),rotation=unitRotation();
  const end=vec3(),direction=vec3(),hit=vec3(),crashPoint=vec3();
  const surface=p=>Math.max(deckHeight(p.x,p.z,p.y),ground.high(p.x,p.z));
  function orient(state){
    rotation.setFromEuler(pose.set(-state.pitch,state.heading,state.roll));
  }
  function before(state){
    orient(state);
    for(const [i,point] of hull.entries())starts[i].fromArray(point).applyQuaternion(rotation).add(state.position);
  }
  function after(state){
    orient(state);
    let earliest=Infinity;
    for(const [i,point] of hull.entries()){
      const start=starts[i];
      end.fromArray(point).applyQuaternion(rotation).add(state.position);
      direction.subVectors(end,start);
      const distance=direction.length();
      if(distance<1e-7)continue;
      let fraction=Infinity;
      if(ground.trace){
        const contact=ground.trace(start,direction.multiplyScalar(1/distance),distance);
        if(contact<distance)fraction=contact/distance;
      }
      // Sweep the heightfield as well as the detailed courtyard geometry.
      // The sweep interval is shorter than an airframe step at full speed.
      const samples=Math.ceil(distance/.42);
      for(let j=1;j<=samples;j++){
        const t=j/samples;
        if((j-1)/samples>=Math.min(fraction,earliest))break;
        hit.lerpVectors(start,end,t);
        if(hit.y>surface(hit))continue;
        let low=(j-1)/samples,high=t;
        for(let k=0;k<5;k++){
          const mid=(low+high)*.5;
          hit.lerpVectors(start,end,mid);
          if(hit.y>surface(hit))low=mid;
          else high=mid;
        }
        fraction=Math.min(fraction,high);
        break;
      }
      if(fraction<earliest){
        earliest=fraction;
        hit.lerpVectors(start,end,fraction);
        crashPoint.copy(hit);
      }
    }
    return Number.isFinite(earliest)?{fraction:earliest,point:crashPoint.clone()}:null;
  }
  return {before,after};
}
