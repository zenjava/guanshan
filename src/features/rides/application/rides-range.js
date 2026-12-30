import {Group, Vector3} from 'three';
import {coachwork,finish,graphite,black,steel,redLamp,light} from '../rendering/ride-auto-kit.js';

// Fictional range props exist only during a driving session. The ground
// plates and airborne targets do not affect village collision or wildlife.
function template(aerial,strike){
  const root=new Group(),body=coachwork();
  const orange=finish(0xe45a25,.49,.04),white=finish(0xf4f2db,.58,.12);
  if(aerial){
    body.rod([0,0,-2],[0,0,2.45],.52,orange,.29,12);
    body.rod([0,0,2.45],[0,0,3.1],.29,black,.02,12);
    body.rod([0,0,-2],[0,0,-2.23],.38,graphite,.33,14);
    body.rod([0,0,-2.23],[0,0,-2.28],.24,redLamp,.24,14);
    for(const k of [-1,1]){
      body.box([k*1.92,0,-.15],[4.1,.21,1.18],white,.055,[0,k*.29,k*.05]);
      body.box([k*3.46,.084,-.625],[.84,.228,1.18],orange,.035,[0,k*.29,k*.05]);
      body.box([k*1.1,.08,-1.89],[2,.14,.63],orange,.04,[0,k*.18,k*.06]);
      body.box([k*.84,.66,-1.79],[.13,1.35,.9],graphite,.03,[-.24,0,-k*.39]);
      body.box([k*3.96,.103,-.66],[.12,.17,.45],k===1?redLamp:light);
    }
  }else if(strike){
    // An oversized horizontal bullseye reads clearly from high above the
    // valley. The striped sides remain visible when skimming the ridge.
    body.rod([0,-4,0],[0,1.8,0],5.2,graphite,5.2,28);
    body.rod([0,1,0],[0,1.5,0],5.25,orange,5.25,28);
    let y=1.8;
    for(const [r,m] of [[5.2,white],[4.35,orange],[3.37,white],[2.47,orange],[1.62,white],[.9,redLamp]]){
      body.rod([0,y,0],[0,y+.072,0],r,m,r,36);y+=.08;
    }
    for(const k of [-1,1])for(const j of [-1,1]){
      body.rod([k*4.7,-3,j*4.7],[k*4.7,3.2,j*4.7],.13,steel);
      body.box([k*4.7,3.2,j*4.7],[.52,.69,.52],redLamp,.04);
    }
  }else{
    body.rod([0,-.23,0],[0,2.17,0],.097,steel,.077,10);
    body.box([0,.14,0],[1.23,.29,.67],graphite,.05);
    for(const k of [-1,1])body.rod([0,1.28,0],[k*.58,0,0],.043,graphite);
    let z=.02;
    for(const [r,m] of [[1.2,black],[1.13,white],[.93,orange],[.69,white],[.47,orange],[.28,white],[.16,redLamp]]){
      body.rod([0,2.22,z],[0,2.22,z+.037],r,m,r,44);z+=.04;
    }
  }
  body.make(root,aerial?'巡航靶机':strike?'山地靶台':'训练靶面');
  root.traverse(o=>{o.castShadow=false});
  return root;
}
export function practiceRange(scene,ground,strike=false){
  let aerial=false,targets=[],time=0,home;
  const bank=new Map(),scratch=new Vector3();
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
      bank.set(s.id,[0,1,2].map(i=>({i,root:i?prototype.clone():prototype,point:new Vector3(),
        base:new Vector3(),axis:new Vector3(),rest:0,generation:0,name:(aerial?'靶机 ':strike?'地面靶 ':'标靶 ')+(i+1)})));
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
