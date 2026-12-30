import {Vector3,Quaternion,Euler,MathUtils} from 'three';
import {buildVisitor} from '../../player/rendering/walker-visitor.js';
import {mountSkin,riderHead} from './ride-beast-render.js';

const {clamp,smoothstep}=MathUtils;
const {sin,cos,abs,sqrt}=Math;

// A separate instance of the walking rig keeps the equipment and walking
// state untouched. It is reused by all saddles, including the dragon in flight.
export function createRider(){
  const rig=buildVisitor();
  const {mesh,hips,torso,chest,neck,head,bag,limbs,tails,hemFront}=rig;
  const delta=new Vector3(),pole=new Vector3(),bend=new Vector3();
  const v=new Vector3(),w=new Vector3(),joint=new Vector3(),target=new Vector3();
  const spine=new Quaternion(),upper=new Quaternion(),lower=new Quaternion();
  const line=new Vector3(),rotation=new Euler();
  let seat,bike,dragon;
  mesh.name='观山 · 骑手';
  riderHead(mesh,head);
  mountSkin(mesh,.18,0,1.53);
  // Bone offsets and final hand/boot rotations are constant for a given
  // vehicle. Keep the same two-link solver and four moving targets.
  function chain(mid,tip) {
    const a=mid.position.length(),b=tip.position.length();
    return {a,diff:a*a-b*b,lo:abs(a-b)+.002,hi:a+b-.00045,
      upper:mid.position.clone().normalize(),lower:tip.position.clone().normalize(),end:new Quaternion()};
  }
  for(const limb of limbs) {
    limb.legChain=chain(limb.shin,limb.foot);
    limb.armChain=chain(limb.elbow,limb.hand);
  }
  function fit(model,id){
    mesh.removeFromParent();
    seat=model?.seat;
    if(!seat)return;
    seat.add(mesh);
    bike=id==='motorcycle';
    dragon=id==='dragon';
    for(const limb of limbs){
      const side=limb.s>0?'left':'right';
      limb.grip=model[side+'Grip'];
      limb.pedal=model[side+'Pedal'];
      limb.legChain.end.setFromEuler(rotation.set(.064,.15*limb.s,-.035*limb.s,'YXZ'));
      limb.armChain.end.setFromEuler(rotation.set(bike?-1.42:-1.23,-.135*limb.s,-.08*limb.s,'YXZ'));
      limb.fingers.rotation.set(.29,0,-limb.s*.53);
      limb.tips.rotation.set(.46,0,-limb.s*.81);
    }
  }
  function point(node,x,y,z){
    if(!node)return target.set(x,y,z);
    if(node.parent===seat)return target.copy(node.position);
    return seat.worldToLocal(node.getWorldPosition(target));
  }

  // Analytic two-link solution in the saddle frame. The bend pole keeps
  // knees outside the flanks and elbows behind the wrists when countersteering.
  function reach(root,mid,tip,parentQ,chain){
    delta.subVectors(target,joint);
    const span=delta.length();
    const d=clamp(span,chain.lo,chain.hi);
    delta.multiplyScalar(1/(span||1));
    const along=(chain.diff+d*d)/(2*d);
    pole.addScaledVector(delta,-pole.dot(delta)).normalize();
    bend.copy(delta).multiplyScalar(along).addScaledVector(pole,sqrt(Math.max(0,chain.a*chain.a-along*along)));
    upper.setFromUnitVectors(chain.upper,w.copy(bend).normalize());
    lower.setFromUnitVectors(chain.lower,w.copy(delta).multiplyScalar(d).sub(bend).normalize());
    root.quaternion.copy(parentQ).invert().multiply(upper);
    mid.quaternion.copy(upper).invert().multiply(lower);
    tip.quaternion.copy(lower).invert().multiply(chain.end);
  }

  function update(st){
    if(!seat)return;
    const t=st.time,weight=smoothstep(abs(st.speed),.2,bike?23:13);
    const stride=st.distance*(dragon?1.26:bike?2.58:2.15);
    const strideLift=(bike?.004:dragon?.009:.028)*(.5+.5*sin(stride*2+.8))*weight;
    const side=st.steer,bank=clamp(st.roll,-.68,.68);
    const bob=.003*cos(t*2.21)+strideLift;
    const tilt=(bike?.34:dragon?.16:.109)+weight*(bike?.1:dragon?.21:.17)+clamp(-st.accel*.007,-.05,.065);
    const rise=clamp(st.pitch,-.58,.58);
    hips.position.set(.012*side,.052+bob,0);
    hips.rotation.set(0,.033*side,0);
    torso.rotation.set(tilt,-side*.04,bank*.16-side*.08*weight);
    chest.rotation.set(.022*weight+.01*sin(t*3),side*.07,bank*.06);
    neck.rotation.set(-.68*tilt+.33*rise,side*.10,-.35*bank);
    head.rotation.set(-.21*tilt+.018*sin(t*2.5)+.13*rise,side*.17+.035*sin(t*.95),-.15*bank);
    bag.rotation.set(.015+.07*weight+.026*sin(stride)*weight,0,.016*cos(t*4));
    tails.rotation.set(.19+.17*weight+.057*weight*sin(t*15),0,.04*cos(t*12));
    hemFront.position.set(0,.073,.033);
    spine.copy(hips.quaternion);
    line.copy(torso.position).applyQuaternion(spine).add(hips.position);
    spine.multiply(torso.quaternion);
    line.add(v.copy(chest.position).applyQuaternion(spine));
    spine.multiply(chest.quaternion);
    for(const {s,leg,shin,foot,arm,elbow,hand,legChain,armChain,grip,pedal} of limbs){
      joint.copy(leg.position).applyQuaternion(hips.quaternion).add(hips.position);
      point(pedal,s*(bike?.195:.33),bike?-.485:-.62,bike?.045:.12);
      target.y+=bike?.079:.063;
      target.z-=.055;
      pole.set(s*(bike?.24:dragon?.64:.44),-.05,1);
      reach(leg,shin,foot,hips.quaternion,legChain);

      joint.copy(arm.position).applyQuaternion(spine).add(line);
      point(grip,s*(bike?.385:.18),bike?.255:.3,bike?.58:.45);
      target.sub(v.set(-s*.017,-.086,.004).applyQuaternion(armChain.end));
      pole.set(s*(bike?.66:.42),-1,-.23);
      reach(arm,elbow,hand,spine,armChain);
    }
  }
  return {fit,update};
}
