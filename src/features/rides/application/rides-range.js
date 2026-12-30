import { vec3 } from '../../../engine/spatial/coordinates.js';
import {template} from '../rendering/range-targets.js';
export function practiceRange(scene,ground,strike=false){
  let aerial=false,targets=[],time=0,home;
  const bank=new Map(),scratch=vec3();
  function place(t,s,near=false){
    const sign=t.i===1?-1:1;
    const offset=strike?[.13,-.28,.37][t.i]:t.i===0?0:sign*(aerial?.32:.36);
    const a=s.heading+offset,forward=Math.sin(a),north=Math.cos(a);
    let d=aerial?97+t.i*44:26+t.i*8;
    if(aerial&&s.flying)d+=Math.min(148,Math.abs(s.speed)*1.5);
    const base=t.base;
    base.set(s.position.x+d*forward,0,s.position.z+d*north);
    if(strike){
      const span=135+t.i*49+Math.min(295,Math.max(s.altitude*.78,Math.abs(s.speed)*1.8));
      let best=-Infinity;
      for(const side of [0,-.105,.11,-.22,.24,-.36,.35]){
        const dx=Math.sin(a+side),dz=Math.cos(a+side);
        for(let n=span+45;n>=78;n-=23){
          const x=s.position.x+n*dx,z=s.position.z+n*dz;
          if(ground.obstacle(x,z)||Math.abs(x)<115&&Math.abs(z)<120)continue;
          const y=ground.at(x,z);
          const rough=Math.abs(y-ground.at(x+5,z))+Math.abs(y-ground.at(x-5,z))+
            Math.abs(y-ground.at(x,z-5))+Math.abs(y-ground.at(x,z+5));
          const score=-rough*4-Math.abs(n-span)*.11-Math.abs(side)*45;
          if(score<=best)continue;
          best=score;base.set(x,y,z);
          if(score>-.8)break;
        }
      }
      if(!Number.isFinite(best)){
        t.root.visible=false;t.rest=.8;t.generation++;return;
      }
    }else if(aerial){
      base.y=Math.max(ground.at(base.x,base.z)+24,s.position.y+(near?17:13)+t.i*7);
    }else{
      // Keep targets off roofs and out of streams. Prefer an unobstructed
      // stretch of earth with a clear line of sight to the start position.
      let best=-Infinity;
      for(const side of [0,-.09,.09,-.19,.19]){
        const dx=Math.sin(a+side),dz=Math.cos(a+side);
        for(let n=d;n>=11;n-=2){
          const x=s.position.x+n*dx,z=s.position.z+n*dz;
          if(ground.obstacle(x,z))continue;
          const y=ground.at(x,z);
          let clear=true;
          for(let j=4;j<n-1;j+=1.8){
            if(ground.high(s.position.x+j*dx,s.position.z+j*dz)>s.position.y+1.97+(y-s.position.y)*j/n){
              clear=false;break;
            }
          }
          const score=(clear?120:0)+n*.72-Math.abs(side)*21-Math.abs(y-s.position.y)*.8;
          if(score>best){best=score;base.set(x,y,z)}
          if(clear)break;
        }
      }
    }
    t.axis.set(north,0,-forward);
    t.root.position.copy(base);t.root.rotation.set(0,a+Math.PI,0);
    t.root.visible=true;t.rest=0;t.generation++;
    t.point.copy(base);if(!aerial)t.point.y+=2.22;
  }
  function reset(){
    for(const t of targets){t.root.removeFromParent();t.root.visible=false;t.pending=false}
    targets=[];home=null;
  }
  function enter(s){
    reset();time=0;aerial=s.id==='jet'&&!strike;home=s;
    if(!bank.has(s.id)){
      const prototype=template(aerial,strike);
      bank.set(s.id,[0,1,2].map(i=>({i,root:i?prototype.clone():prototype,point:vec3(),
        base:vec3(),axis:vec3(),rest:0,generation:0,name:(aerial?'靶机 ':strike?'地面靶 ':'标靶 ')+(i+1)})));
    }
    targets=bank.get(s.id);
    for(const t of targets){scene.add(t.root);place(t,s)}
    return targets[0];
  }
  function update(dt){
    if(!home)return;
    time+=dt;
    for(const t of targets){
      if(t.rest>0){
        t.rest-=dt;
        if(t.rest<=0)place(t,home,true);
        else if(!aerial&&!strike){
          t.root.rotation.x=-1.49*Math.min(1,(3.2-t.rest)*3.2);
          if(t.rest<2.7)t.root.visible=false;
        }
        continue;
      }
      if(!aerial)continue;
      const phase=time*.55+t.i*2.15;
      t.point.copy(t.base).addScaledVector(t.axis,Math.sin(phase)*16);
      t.point.y+=Math.sin(phase*.6)*3.5;
      t.root.position.copy(t.point);
      t.root.rotation.z=.27*Math.cos(phase);
      t.root.rotation.x=.08*Math.sin(phase);
    }
  }
  function pick(previous,force=false){
    if(!targets.length)return null;
    const start=previous?previous.i+1:0;
    for(let j=0;j<targets.length;j++){
      const t=targets[(start+j)%targets.length];
      if(t.rest>0||t.pending)continue;
      const d=scratch.subVectors(t.point,home.position);
      if(force&&(aerial||strike)&&(d.lengthSq()>(strike?800000:260000)||aerial&&Math.abs(d.y)>115||
        d.x*Math.sin(home.heading)+d.z*Math.cos(home.heading)<(strike?60:16)))
        place(t,home,true);
      if(t.rest>0)continue;
      return t;
    }
    return null;
  }
  function hit(t,version,impact){
    if(!t||t.rest>0||t.generation!==version||t.point.distanceToSquared(impact)>2.9)return false;
    t.rest=3.2;
    if(aerial||strike)t.root.visible=false;
    return true;
  }
  return {enter,update,reset,pick,hit,get targets(){return targets}};
}
