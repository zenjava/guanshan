import {MathUtils,Vector3} from 'three';
import {buildVisitor} from '../../player/rendering/walker-visitor.js';

const {lerp,smoothstep}=MathUtils;
export const jetEgressDuration=2.05;

export function createJetEgress(scene){
  const {mesh,hips,torso,chest,neck,head,limbs}=buildVisitor();
  mesh.name='六代机 · 驾驶员爬出座舱';
  const seat=new Vector3(),rim=new Vector3(),outside=new Vector3();
  let destination,side,cabinYaw,exitYaw;
  const standingHip=hips.position.y;

  function pose(elapsed){
    const t=Math.min(1,elapsed/jetEgressDuration);
    const pull=smoothstep(t,.04,.35),cross=smoothstep(t,.31,.78),stand=smoothstep(t,.73,1);
    const effort=Math.sin(Math.PI*cross);
    const heading=cabinYaw+Math.atan2(Math.sin(exitYaw-cabinYaw),Math.cos(exitYaw-cabinYaw))*smoothstep(t,.02,.36);
    mesh.position.copy(seat).lerp(rim,pull).lerp(outside,cross).lerp(destination,stand);
    mesh.rotation.y=heading;
    hips.position.y=lerp(.31+.13*pull-.19*effort,standingHip,stand);
    hips.rotation.z=side*.14*effort;
    torso.rotation.set(lerp(.2+.23*pull+.73*effort,.028,stand),0,-side*.16*effort);
    chest.rotation.y=-side*.27*effort;
    neck.rotation.x=-torso.rotation.x*.6;
    head.rotation.y=side*.27*(1-pull);
    for(const {s,arm,elbow,hand,leg,shin,foot} of limbs){
      const lead=s*side;
      const reach=smoothstep(t,lead>0?.025:.11,lead>0?.2:.33);
      const step=effort*lead;
      arm.rotation.set(lerp(-.3-.98*reach+.36*step,.07,stand),s*.08,s*(.16+.17*effort)*(1-stand));
      elbow.rotation.x=lerp(-.45-.65*pull+.32*step,-.21,stand);
      hand.rotation.x=lerp(-.42*reach*(1-cross),0,stand);
      leg.rotation.set(lerp(-1.22+.55*pull+.82*effort-.53*step,0,stand),0,s*.24*effort);
      shin.rotation.x=lerp(1.59+.66*effort-.38*step,0,stand);
      foot.rotation.x=lerp(-.32-.64*effort,0,stand);
    }
  }
  function start(wreck,landing){
    ({point:destination,side,heading:exitYaw}=landing);
    cabinYaw=wreck.heading;
    wreck.point(seat,0,-.34,.98);
    wreck.point(rim,side*.78,.39,1.05);
    outside.copy(destination);
    // Plant the feet beside the wreck first, then gain the last half step
    // as the driver rises to the pose used by the normal walking rig.
    outside.x-=.36*Math.sin(exitYaw);
    outside.z-=.36*Math.cos(exitYaw);
    scene.add(mesh);
    pose(0);
  }
  return {start,pose,stop:()=>mesh.removeFromParent()};
}
