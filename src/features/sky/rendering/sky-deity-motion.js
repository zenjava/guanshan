import { Euler, MathUtils, Quaternion } from 'three';
import { animateGuideFace } from '../../tour/rendering/heritage-host-face.js';
import { tau, v } from './sky-deity-craft.js';

const { PI, abs, sin, cos, atan2, acos, sqrt, max, min } = Math;
const { clamp, lerp, smoothstep } = MathUtils;
const unit = a => clamp(a || 0,0,1);
const arc = x => acos(clamp(x,-1,1));
const pulse = (t,a,b,c,d) => smoothstep(t,a,b)*(1-smoothstep(t,c,d));

// Place the wrist from the grip target and solve a two-link elbow in the
// chest frame. The pole lies behind and outside the arm. A single wrist
// quaternion controls the fingers and the socket between the knuckles.
function armSolver(l) {
  const { arm,elbow,hand,s }=l;
  const origin=arm.userData.home, a=elbow.position.length(), b=hand.position.length();
  const upper=elbow.position.clone().normalize(), lower=hand.position.clone().normalize();
  const axis=v(), pole=v(), joint=v(), delta=v(), reach=v(), centre=v(-s*.03,-.078,0);
  const grasp=l.grasp=v();
  const turn=new Quaternion(), forearm=new Quaternion(), inv=new Quaternion(), euler=new Euler();
  const twist=new Quaternion(), wristAxis=v(0,1,0);
  return (x,y,z,pitch,yaw,roll,open,supination=0) => {
    turn.setFromEuler(euler.set(pitch,yaw,roll,'YXZ'));
    if(supination)turn.multiply(twist.setFromAxisAngle(wristAxis,supination));
    reach.set(x,y,z).sub(origin).sub(delta.copy(centre).applyQuaternion(turn));
    const d=clamp(reach.length(),abs(a-b)+.001,a+b-.001);
    axis.copy(reach).normalize();
    // Solve the *reachable* palm centre for the levitating treasure.
    // A casting arm may run out of reach before it hits the target.
    grasp.copy(origin).addScaledVector(axis,d).add(delta);
    const along=(a*a-b*b+d*d)/(2*d);
    pole.set(s*(.438+open),-1.246,-.759);
    pole.addScaledVector(axis,-pole.dot(axis)).normalize();
    joint.copy(axis).multiplyScalar(along).addScaledVector(pole,sqrt(max(0,a*a-along*along)));
    forearm.setFromUnitVectors(lower,reach.copy(axis).multiplyScalar(d).sub(joint).normalize());
    arm.quaternion.setFromUnitVectors(upper,joint.normalize());
    elbow.quaternion.copy(inv.copy(arm.quaternion).invert()).multiply(forearm);
    hand.quaternion.copy(inv.copy(forearm).invert()).multiply(turn);
    return turn;
  };
}

function gait(l,hip,step,rise,stride,stance,fall) {
  const { leg,shin,foot,s }=l;
  const lead=s<0;
  const lift=lerp(rise,lead?0:.127,fall);
  const forward=lerp(step + (lead ? .182 : -.143)*stance,lead?.391:-.357,fall);
  const spread=lerp(.041+stance*.139,.094,fall);
  const dy=(hip-.083-lift)/cos(spread);
  const a=.426,b=.418,d=min(a+b-.00015,Math.hypot(dy,forward));
  const pitch=atan2(-forward,dy)-arc((a*a+d*d-b*b)/(2*a*d));
  const knee=PI-arc((a*a+b*b-d*d)/(2*a*b));
  leg.rotation.set(pitch,0,s*spread,'ZXY');
  shin.rotation.x=knee;
  foot.rotation.set(-pitch-knee+(lead?0:1.105*fall)+stride*.19*rise,
    s*(.108+.127*stance),-s*spread,'XYZ');
  return pitch;
}

// Each action is a normalized progress parameter from the combat module.
// Recoil and greeting are weights, so animations can be interrupted safely.
export function drive(p,kit) {
  const { id, phase:offset, robe }=kit;
  const sage=!!kit.elder, spear=id==='nezha', general=id==='yang'||id==='huang', thunder=id==='lei', lady=kit.lady;
  const dual=!!p.second, casting=!!(p.bowl||p.charm), paired=dual||spear||!!p.rope;
  const salutingMage=casting||sage||lady||id==='yang';
  const crest=general||thunder||spear;
  const { hips,torso,chest,neck,head,limbs,mesh }=p;
  const solve=limbs.map(armSolver);
  const euler=new Euler(), objectQ=new Quaternion(), inverse=new Quaternion(), frame=new Quaternion();
  let stride=offset;
  return (dt,time,pose={})=>{
    const t=time+offset;
    const defeat=unit(pose.defeat), fall=smoothstep(defeat,.04,.93), free=1-fall;
    const salute=unit(pose.greet)*free;
    const attack=unit(pose.attack), cast=unit(pose.cast);
    const hit=unit(pose.hit)*free;
    const active=free*(1-salute)*(1-.49*hit);
    const wind=pulse(attack,0,.227,.257,.453)*active;
    const strike=pulse(attack,.236,.48,.523,.95)*active;
    const sweep=pulse(attack,.467,.626,.679,1)*active;
    const charge=pulse(cast,0,.343,.449,.638)*active;
    const send=pulse(cast,.442,.62,.718,1)*active;
    const braced=max(wind,strike,sweep,charge,send,hit);
    const speed=clamp(pose.speed||0,0,6);
    const walk=smoothstep(speed,.015,1.49)*free*(1-.85*braced)*(1-salute);
    const run=smoothstep(speed,1.55,5.89);
    stride=(stride+max(0,dt)*walk*(5.35+speed*1.68))%tau;
    const breath=sin(t*(thunder?2.62:sage?1.82:2.11)), breeze=sin(1.79*t+.41);
    const air=kit.float;
    const float=air*free*(1+.125*sin(2.84*t))+.055*charge+.081*send;
    const stepLength=walk*(.201+.138*run)*(air?.58:1);
    const stance=.61*wind+strike+.6*sweep+.42*charge+.72*send;
    const standing=(1-walk)*(1-braced)*free;
    const guard=standing*(robe?(dual?.38:.181):spear?.337:thunder?.539:.456);
    const balance=standing*((dual||sage?-.017:.021)+.0047*sin(1.18*t));
    const hip=lerp(.915-.011*salute-.052*walk*(.58+.42*cos(2*stride))
      -.043*run*walk-.073*stance-.042*hit+.003*breath-.014*guard,.491,fall);
    hips.position.set(balance+.012*walk*sin(stride)+.005*sin(t)*free,
      hip+float,.021*walk+.064*strike-.053*wind-.067*hit-.038*fall);
    const step=cos(stride)*stepLength;
    const height=(.127+.088*run)*walk;
    const right=gait(limbs[0],hip,step,height*max(0,-sin(stride)),walk,stance+guard,fall);
    const left=gait(limbs[1],hip,-step,height*max(0,sin(stride)),walk,stance+guard,fall);
    p.apron.rotation.x=min(-.024,min(left,right)*.95)-.024*breeze-.043*walk;
    p.train.rotation.x=max(.045,max(left,right)*.87)+.089*walk+.046*breeze;
    p.apron.scale.y=p.train.scale.y=1-(robe?.524:.337)*fall;
    const bow=salute*(sage?.131:lady?.074:.096);
    const pitch=(sage?.055:thunder?.046:.008)+.011*breath+.129*walk+.089*run*walk
      -.114*wind+.217*strike+.105*sweep-.132*charge+.142*send-.364*hit+.523*fall+bow;
    const twist=(thunder?.067:.031)*sin(.81*t)+walk*.111*cos(stride)+balance*(lady?3.7:5.2)
      -.448*wind+.323*strike+.241*sweep-.227*charge+.136*send+.224*hit-.097*fall;
    torso.rotation.set(pitch*.58,twist*.53,.014*breeze+.123*hit-.071*fall-balance*.934);
    chest.rotation.set(pitch*.42-.008*breath,twist*.47,-.023*walk*cos(stride)-.078*wind+.073*sweep);
    neck.rotation.x=.036-.239*pitch;
    head.rotation.set(-.033-.428*pitch+.014*sin(1.41*t)+.041*salute+.025*salute*sin(3.55*t)
      +.09*wind+.086*charge-.179*hit+.57*fall,
      -.829*twist-.218*salute+.042*sin(t*.91)*free*(1-braced),.019*cos(.994*t)+.133*fall);
    p.jaw.rotation.x=.004+.004*max(0,breath)+salute*(.015+.011*sin(19*t)+.007*sin(31*t))
      +.056*hit+.041*strike+.068*send;
    if (lady) animateGuideFace(mesh.geometry,time,salute,kit.seed);
    else {
      const blink=(t+.227*sin(.77*t))%4.367;
      p.lid.scale.y=1-.89*max(pulse(blink,0,.076,.093,.192),hit*.74,fall*.78);
    }

    // Character-specific guards, greeting poses and one-knee surrender.
    frame.copy(torso.quaternion).multiply(chest.quaternion).invert();
    for(let i=0;i<2;i++) {
      const l=limbs[i], s=l.s, right=s<0;
      const holding=kit.hands>=(right?1:2);
      const prop=right?p.weapon:p.second;
      const bearer=!right&&casting;
      const fingers=holding?0:salutingMage?2:1;
      const armSwing=s*walk*cos(stride);
      let x=s*(robe?.342:thunder?.374:.327);
      let y=holding?(sage?1.097:thunder?1.013:1.063):salutingMage?1.117:.889;
      let z=holding?.297:salutingMage?.272:.13;
      let bend=holding?-1.32:salutingMage?-1.348:-.463;
      let yaw=-s*(holding?.083:lady?.449:.191), roll=s*(holding?.051:lady?.678:.129);
      if(bearer){
        x=.331;y=id==='jing'?1.172:1.182;z=.356;
        bend=-1.426;yaw=-.184;roll=.051;
      }
      y+=.012*sin(2.01*t+s)+.024*walk+.082*run*walk;
      z+=.009*breath+armSwing*(holding?.074:.192);
      bend-=.143*armSwing;
      if(right) {
        x+=-.098*wind+.229*strike+.311*sweep-.047*charge+.137*send-.12*hit;
        y+=(sage||thunder?.412:.101)*wind+.267*strike+.109*sweep+.446*charge
          +(sage?.497:thunder?.6:.262)*send+.024*hit;
        z+=-.389*wind+.33*strike+.081*sweep-.19*charge+.21*send-.254*hit;
        bend+=-.483*wind+.835*strike+.152*sweep-.365*charge+(general?.677:.079)*send;
        yaw+=-.381*wind+.27*sweep;
      } else {
        x+=-.176*wind+.098*strike+.039*sweep+.167*charge+.024*send+.09*hit;
        y+=.243*wind+.103*strike+.059*sweep+.317*charge+.344*send+.124*hit;
        z+=.19*wind-.229*strike-.156*sweep+.073*charge+.314*send-.111*hit;
        bend-=.56*wind-.162*strike+.432*charge+.647*send;
        roll+=.37*charge+.48*send;
      }
      // Weapons remain outboard when greeting. A free wrist makes a
      // sword mudra or presents the floating relic above the open palm.
      if(holding){
        x=lerp(x,s*(paired?(right?.305:.368):crest?.331:.31),salute);
        y=lerp(y,(right?1.102:dual?.972:1.019)+(paired?.025:0)+.013*breath,salute);
        z=lerp(z,right?.291:.223,salute);
        bend=lerp(bend,-1.236,salute);
        yaw=lerp(yaw,-s*.176,salute);
        roll=lerp(roll,s*.128,salute);
      }else if(bearer){
        x=lerp(x,.354,salute);
        y=lerp(y,(id==='jing'?1.174:1.193)+.009*breath,salute);
        z=lerp(z,.385,salute);
        bend=lerp(bend,-1.456,salute);
        yaw=lerp(yaw,-.346,salute);
        roll=lerp(roll,.058,salute);
      }else{
        x=lerp(x,s*(salutingMage?.092:.191),salute);
        y=lerp(y,(salutingMage?1.272:1.064)+.008*breath,salute);
        z=lerp(z,salutingMage?.332:.179,salute);
        bend=lerp(bend,(salutingMage?-2.542:-1.02)+.043*breeze,salute);
        yaw=lerp(yaw,-s*(salutingMage?.669:.934),salute);
        roll=lerp(roll,s*(salutingMage?-.301:.24),salute);
      }
      x=lerp(x,s*(right?.289:.199),fall); y=lerp(y,right?1.037:.961,fall);
      z=lerp(z,right?.291:.267,fall); bend=lerp(bend,right?-1.047:-.57,fall);
      const palm=bearer?1.352*free*(1-.72*strike-.58*send):0;
      const hand=solve[i](x,y,z,bend,yaw,roll,.106*salute+.18*charge,palm);
      for(let k=0;k<l.fingers.length;k++) {
        const straight=bearer||k<fingers;
        const gesture=straight?.039+.026*k:.543+.087*k;
        const rest=lerp(.237+.099*k,gesture,bearer?1:max(salute,charge));
        const curl=holding?0:max(.024,rest+.046*breath+.526*strike-.217*send+.264*fall);
        l.fingers[k].rotation.z=-s*curl;
        if(l.tips?.[k])l.tips[k].rotation.z=-s*(curl*.9+(straight?.024:.211));
      }
      if (prop) {
        const attackArc=sage||thunder||dual;
        const ready=sage?.33:thunder?.43:spear?.497:.239;
        const aim=ready+.027*breeze+.073*armSwing+(attackArc?-.874:.421)*wind
          +(1.543-ready)*strike+.351*sweep-(.392+ready)*charge+(general?1.347:sage?.016:-.183)*send;
        const lean=(thunder?.343:.17)+.427*wind-.099*strike-.531*sweep+.14*charge-.051*send;
        // Rest long poles over the outside shoulder during conversation.
        // A raised blade toward the lens obscures the face and the crown.
        const courtesy=dual?(right?.351:.461):crest?.214:sage?.256:.282;
        const rest=general?-.831:spear?-.702:thunder?-.517:sage?-.767:dual?-.154:-.319;
        const swing=aim+(right?0:.267*wind-.473*strike+.775*sweep);
        objectQ.setFromEuler(euler.set(lerp(lerp(swing,rest,salute),1.252,fall),
          -s*(.109*strike+.188*sweep-.471*wind+.158*fall),
          -s*(lerp(lean,courtesy,salute)+.19*fall),'YXZ'));
        prop.quaternion.copy(inverse.copy(hand).invert()).multiply(frame).multiply(objectQ);
      }
      if (!right && p.rope) {
        objectQ.setFromEuler(euler.set(-.13+.142*breeze+.194*walk,.338+.147*breath,.171+.291*hit,'YXZ'));
        p.rope.quaternion.copy(inverse.copy(hand).invert()).multiply(frame).multiply(objectQ);
      }
      if (!right && p.hoop) {
        objectQ.setFromEuler(euler.set(.306+.843*charge+.781*send,.117+.263*breeze,
          .529+.192*walk+.027*salute+.536*strike,'YXZ'));
        p.hoop.quaternion.copy(inverse.copy(hand).invert()).multiply(frame).multiply(objectQ);
      }
    }
    // While walking, blocking or bowing, the treasure follows the palm.
    // Only the emission part of the cast separates it from that socket.
    const grasp=limbs[1].grasp;
    if (p.bowl) {
      p.bowl.position.set(grasp.x+.031+.012*breeze-.238*send,
        grasp.y-1.216+.193+.012*breath+.143*send,grasp.z+.019+.129*send);
      p.bowl.rotation.set(.087*breeze-.22*charge+.337*send,.689*t+tau*cast,.069*sin(t));
    }
    if (p.charm) {
      const {node,origin,speed}=p.charm;
      node.position.set(grasp.x+(origin.x-.331)*.59+.013*breeze-.16*send,
        grasp.y-(id==='jing'?1.172:1.182)+origin.y+.009*breath+.116*send+.052*charge,
        grasp.z+.012+.123*send);
      const yaw=p.shears?-.316+.17*breeze+tau*cast:speed?t*speed+tau*cast:.186*breeze;
      node.rotation.set(.041*breeze+.132*send,yaw,.037*breath);
    }
    if(p.orbits)for(const {spin,j} of p.orbits){
      spin.rotation.set(.451+.643*sin(.649*t+j),j*1.047+.394*breeze,
        t*(j%2?-1.109:.839)+tau*cast,'XYZ');
      spin.scale.setScalar(1+.177*charge+.639*send);
    }
    if(p.shears)for(const {blade,s} of p.shears)blade.rotation.z=s*(.052*sin(2.314*t)-.112*charge+.267*send);
    if (p.wings) for(const {s,root,outer} of p.wings) {
      const beat=sin(t*2.159+.61);
      root.rotation.set(.047*beat,s*(.249+.177*beat+.157*walk+.31*wind-.367*strike
        +.327*charge-.514*send+.51*fall),s*(.023+.063*breath+.18*charge+.109*send-.42*fall));
      outer.rotation.set(.031*breath,s*(.246+.167*breeze-.22*send),s*(-.056+.084*beat-.152*fall));
    }
    if(p.wheels) for(const wheel of p.wheels) {
      wheel.rotation.y=t*(3.77+speed*.84)+cast*tau*2;
      wheel.scale.setScalar((1-.65*fall)*(1+.22*charge+.518*send));
    }
    if (p.halo) {
      p.halo.rotation.z=(lady?1:-1)*.122*t+cast*tau;
      p.halo.scale.setScalar(1+.016*breath+.177*charge+.246*send-.38*fall);
    }
    for(const {root,end,phase,strength} of p.streamers) {
      const q=.19*strength*(1+.47*walk+.25*braced);
      root.rotation.set(q*(.33+.342*sin(t*2.19+phase))+.15*walk+.14*charge,
        q*.589*cos(1.84*t+phase)+.17*strike,q*.37*cos(2.08*t+phase));
      end.rotation.set(q*sin(3.09*t+phase)+.235*walk,q*1.13*sin(t*2.79+phase),
        q*.918*cos(2.476*t+phase));
      root.scale.y=1-.529*fall;
    }
    for(const {d,s,j} of p.drops) d.rotation.set(.117*sin(t*3.82+j)+.21*walk-.146*hit,
      0,s*.096*cos(2.71*t+j*.51));
    if(p.hairRoot) {
      p.hairRoot.rotation.set(.042+.079*walk+.036*breeze+.096*strike,.091*sin(t),.057*breath);
      p.hairEnd.rotation.set(.112*walk+.124*breeze,.145*breath,.125*sin(2.41*t));
      p.hairRoot.scale.y=1-.266*fall;
    }
    if(p.plume) {
      p.plume.rotation.set(.021+.093*breeze+.266*walk+.211*strike,.058*sin(t),.107*breath);
      p.plumeTip.rotation.set(.191*breeze+.164*hit,-.112*breath,.105*sin(t*3.044));
    }
    if(p.beard) {
      p.beard.rotation.set(-.042-.069*breeze-.12*walk-.14*salute,-.072*breeze,.056*breath);
      p.beardTip.rotation.set(-.051+.136*sin(t*2.23),.1*breath,.107*sin(t*2.51));
    }
  };
}
