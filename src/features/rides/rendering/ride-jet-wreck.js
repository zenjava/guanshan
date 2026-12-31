import {Euler,ExtrudeGeometry,Group,Quaternion,Shape,TorusGeometry,Vector3} from 'three';
import {coachwork,finish,graphite,steel,black,glass} from './ride-auto-kit.js';

const burnt=finish(0x29272a,.86,.26),skin=finish(0x636b70,.69,.39),edge=finish(0x9a7f61,.74,.4);
const yawOnly=new Vector3(0,1,0);

function panel(b,outline,depth,shade){
  const shape=new Shape();
  outline.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));
  shape.closePath();
  b.append(new ExtrudeGeometry(shape,{depth,bevelEnabled:false}).rotateX(-Math.PI*.5),shade);
}

function fuselage(){
  const b=coachwork();
  b.loft([[-3.35,0,1.43,.37],[-1.65,0,1.86,.53],[-.37,0,1.44,.49]],skin);
  b.loft([[2.32,.04,.7,.4],[2.85,.06,.5,.34],[4.4,.02,.04,.07]],skin);
  b.box([0,-.31,.97],[1.45,.18,2.7],burnt);
  b.box([0,-.19,.65],[.53,.21,.61],black);
  b.box([0,.04,.34],[.49,.54,.18],graphite,0,[.16,0,0]);
  b.rod([-.72,.28,2.23],[.72,.28,2.23],.075,graphite);
  b.rod([-1.61,.09,-3.52],[1.23,-.12,-3.11],.19,edge,.09);
  for(const s of [-1,1]){
    b.rod([s*1.07,.01,-.48],[s*.75,.04,2.4],.41,skin,.24,12);
    b.rod([s*.72,.39,-.41],[s*.63,.3,2.3],.058,graphite,.033);
    b.rod([s*.65,.35,2.3],[s*.42,.58,2.11],.039,edge,.022);
    panel(b,[[s*.65,2.27],[s*.44,2.2],[s*.58,1.79]],.31,glass);
    for(const z of [-2.76,-2.26,-1.53]){
      b.rod([s*.38,-.18,z],[s*1.51,.14,z+.29],.105,burnt,.055);
    }
    panel(b,[[s*.82,-3.33],[s*2.14,-2.68],[s*1.68,-1.87],[s*2.27,-1.2],[s*1.42,-.18]],.13,burnt);
  }
  return b.make(null,'六代机残骸 · 焦黑前机身');
}

function wing(side){
  const b=coachwork();
  panel(b,[[side*-1.8,2.4],[side*2,0],[side*2.18,-1.04],[side*.78,-2.02],
    [side*-.59,-1.39],[side*-1.73,-2.05],[side*-1.24,-.37],[side*-2.05,.34]],.18,skin);
  panel(b,[[side*-1.8,2.4],[side*-.36,.24],[side*-1.24,-.37],[side*-2.05,.34]],.207,burnt);
  b.rod([side*-1.26,.19,-.31],[side*1.75,.19,-.81],.068,graphite,.028);
  return b.make(null,'六代机残骸 · 断翼');
}

function engine(){
  const b=coachwork();
  for(const x of [-.63,.63]){
    b.rod([x,0,-1.12],[x,0,1.23],.51,burnt,.44,14);
    for(const z of [-1.17,.48]){
      b.shape(new TorusGeometry(.42,.075,6,14),steel,[x,0,z]);
    }
    b.oval([x,0,-1.17],[.37,.37,.06],black);
  }
  b.rod([-1.02,.19,.96],[1.17,.34,.52],.14,graphite);
  return b.make(null,'六代机残骸 · 发动机');
}

export function createJetWrecks(scene,floor){
  const wrecks=[];
  function add(state){
    const group=new Group();
    group.name='六代机 · 坠机残骸';
    const orientation=new Quaternion().setFromEuler(new Euler(-state.pitch,state.heading,state.roll,'YXZ'));
    const yaw=new Quaternion().setFromAxisAngle(yawOnly,state.heading);
    const forward=state.velocity.clone().multiplyScalar(.16).clampLength(0,18);
    const pieces=[];
    function scatter(mesh,x,z,dx,dz,up,clearance,spin){
      mesh.position.set(x,1.66,z).applyQuaternion(orientation).add(state.position);
      mesh.quaternion.copy(orientation);
      group.add(mesh);
      pieces.push({mesh,clearance,spin,settled:false,
        velocity:new Vector3(dx,up,dz).applyQuaternion(yaw).add(forward)});
    }
    scatter(fuselage(),0,1,0,-2,5.2,.58,.74);
    scatter(wing(-1),-3.9,-1,-7,-1,8,.13,-2.6);
    scatter(wing(1),3.9,-1,7.7,1,9.2,.13,2.2);
    scatter(engine(),0,-3.9,1.6,-8,6,.55,2.3);
    for(let i=0;i<9;i++){
      const phase=i*2.399963,size=.25+i*.063,b=coachwork();
      panel(b,[[-size,-size*.42],[size,-size*.71],[size*.36,size],[-size*.8,size*.39]],.07,i%3?burnt:edge);
      scatter(b.make(null,'六代机残骸 · 碎片'),Math.sin(phase)*2,Math.cos(phase)*2,
        Math.sin(phase)*(5+i),Math.cos(phase)*(5+i),5+i*.88,.08,3.4+i*.31);
    }
    scene.add(group);
    const main=pieces[0];
    const wreck={group,pieces,position:main.mesh.position,settled:false,
      point(out,x,y,z){return main.mesh.localToWorld(out.set(x,y,z))},
      get heading(){return main.mesh.rotation.y},
      get mainLanded(){return main.settled}};
    wrecks.push(wreck);
    // Bound the cost of repeated crashes while leaving recent wrecks in the world.
    if(wrecks.length>8){
      const old=wrecks.shift();
      old.group.removeFromParent();
      for(const {mesh} of old.pieces)mesh.geometry.dispose();
    }
    return wreck;
  }
  function update(dt){
    if(dt<=0)return;
    for(const wreck of wrecks){
      if(wreck.settled)continue;
      const steps=Math.max(1,Math.ceil(dt/.022));
      const step=dt/steps;
      for(const part of wreck.pieces){
        if(part.settled)continue;
        const {mesh,velocity,clearance,spin}=part;
        for(let i=0;i<steps;i++){
          velocity.y-=24*step;
          mesh.position.addScaledVector(velocity,step);
          mesh.rotateX(spin*step);
          mesh.rotateZ(spin*step*.58);
          const y=floor(mesh.position.x,mesh.position.z)+clearance;
          if(mesh.position.y>y)continue;
          mesh.position.y=y;
          if(velocity.y< -4){
            velocity.y*=-.22;velocity.x*=.42;velocity.z*=.42;
            continue;
          }
          mesh.rotation.set(0,mesh.rotation.y,0,'YXZ');
          part.settled=true;
          break;
        }
      }
      wreck.settled=wreck.pieces.every(part=>part.settled);
    }
  }
  return {add,update,get status(){
    return wrecks.map(w=>({position:w.position.toArray(),settled:w.settled,fragments:w.pieces.length}));
  }};
}
