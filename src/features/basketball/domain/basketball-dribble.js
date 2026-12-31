import { Euler, Matrix4, Quaternion, Vector3, MathUtils } from 'three';
import { courtLayout } from './court-layout.js';
import { stepCourtStride } from './basketball-footwork.js';
import { dribbleFlight } from './basketball-shot.js';
import { floorMaterial } from './basketball-collision.js';
import { defensiveMotion } from './basketball-defense.js';
import { dunkMotion } from './basketball-dunk.js';
import { crawlStroke } from '../../player/domain/ground-gait.js';

const { PI, sin, cos, abs, acos, atan2, hypot, sqrt, min, max } = Math;
const { clamp, lerp, smoothstep } = MathUtils;
const V = () => new Vector3(), Q = () => new Quaternion();
const HZ = 120, r = courtLayout.ballRadius, rim = courtLayout.hoops.plusX.center;
const sideOf = hand => hand === 'R' ? -1 : 1;
const nameOf = side => side < 0 ? 'R' : 'L';
const empty = [];
const tau = PI * 2;
const blend = u => smoothstep(u,0,1);
const bell = u => sin(PI * clamp(u,0,1));
const wrap = u => atan2(sin(u),cos(u));
function cubic(a,b,v0,v1,u,seconds) {
  return lerp(a,b,blend(u)) + seconds*u*(1-u)*((1-u)*v0-u*v1);
}

// The render group is a child of the rotated court. Work only in the
// character's rest frame and the court frame, never in camera/world space.
function bodyFrame() {
  const root = V();
  let c=1,s=0;
  function set(p,heading) { root.copy(p); c=cos(heading); s=sin(heading); }
  function court(out,p) {
    return out.set(root.x+c*p.x+s*p.z,root.y+p.y,root.z-s*p.x+c*p.z);
  }
  function local(out,p) {
    const x=p.x-root.x,z=p.z-root.z;
    return out.set(c*x-s*z,p.y-root.y,s*x+c*z);
  }
  function direction(out,v) { return out.set(c*v.x+s*v.z,v.y,c*v.z-s*v.x); }
  function across(v) {return c*v.x-s*v.z;}
  function along(v) {return s*v.x+c*v.z;}
  return {root,set,court,local,direction,across,along};
}

function localPoint(out,bone,offset) {
  if (offset) out.copy(offset);
  else out.setScalar(0);
  for (let b=bone;b?.isBone;b=b.parent) out.applyQuaternion(b.quaternion).add(b.position);
  return out;
}

// Solve two rigid links. A stored bend plane carries through near-straight
// poses. The palm / sole has its own basis instead of inheriting the elbow.
function chain(root,mid,end,rotateForearm=false) {
  const u=mid.position.length(), v=end.position.length();
  const top=mid.position.clone().normalize(), bottom=end.position.clone().normalize();
  const dir=V(), hinge=V(), bend=V(), last=V(), lo=V(), hi=V();
  const qa=Q(),qb=Q(), temp=Q(), roll=Q();
  let twist=null;
  function solve(start,goal,pole,base,orientation) {
    dir.subVectors(goal,start);
    const length=dir.length(), reach=clamp(length,abs(u-v)+.002,u+v-.00045);
    if(length<1e-7) dir.set(0,-1,0);
    else dir.divideScalar(length);
    bend.copy(pole).addScaledVector(dir,-pole.dot(dir));
    if(bend.lengthSq()<.015) bend.copy(last).addScaledVector(dir,-last.dot(dir));
    if(bend.lengthSq()<1e-6) {
      if (abs(dir.z)<.95) bend.set(0,0,1);
      else bend.set(1,0,0);
      bend.addScaledVector(dir,-bend.dot(dir));
    }
    bend.normalize();
    last.copy(bend);
    const along=(u*u+reach*reach-v*v)/(2*reach);
    hinge.copy(dir).multiplyScalar(along).addScaledVector(bend,sqrt(max(0,u*u-along*along)));
    hi.copy(hinge).normalize();
    lo.copy(dir).multiplyScalar(reach).sub(hinge).normalize();
    qa.setFromUnitVectors(top,hi);
    qb.setFromUnitVectors(bottom,lo);
    if(rotateForearm) {
      // Decompose wrist rotation about the forearm. Moving this component
      // upstream preserves both the IK endpoint and the final palm normal.
      roll.copy(orientation).multiply(temp.copy(qb).invert());
      const longitudinal=lo.x*roll.x+lo.y*roll.y+lo.z*roll.z;
      const angle=wrap(2*atan2(longitudinal,roll.w));
      twist=twist==null ? angle : twist+clamp(wrap(angle-twist),-.21,.21);
      qb.premultiply(roll.setFromAxisAngle(lo,twist*.78));
    }
    root.quaternion.copy(temp.copy(base).invert().multiply(qa));
    mid.quaternion.copy(temp.copy(qa).invert().multiply(qb));
    end.quaternion.copy(temp.copy(qb).invert().multiply(orientation));
    return abs(length-reach);
  }
  return {solve,range:u+v-.004,reset(){last.setScalar(0); twist=null;}};
}

function legMotion(l,body,hips) {
  const {leg,shin,foot,s}=l;
  const ik=chain(leg,shin,foot);
  const anchor=V(), launch=V(), target=V(), start=V(), pole=V(), ankle=V(), braking=V();
  const rotation=Q(), angles=new Euler();
  let planted=false, swing=false, yaw=0, pitch=0, bank=0, plantAge=-1, settle=0;
  function reset() { planted=swing=false; plantAge=-1; settle=0; ik.reset(); }
  function plan(actor,cycle,moving,speed,run,stance,stride,air,guard,lower,push,shuffle) {
    const {velocity,heading}=actor;
    const side=body.across(velocity), phase=(cycle+(s<0 ? .5 : 0))%1;
    const slide=abs(shuffle);
    const width=.153+.045*guard+.025*lower+.014*abs(side)+.032*slide;
    const fore=-s*lerp(.052*(1-run),.028,slide);
    const lift=clamp((phase-stance)/(1-stance),0,1);
    const toe=heading+s*.106+shuffle*.09;
    bank=0;
    if(air) {
      if(actor.shot?.kind==='dunk'){
        const lift=smoothstep(actor.jumpAge,0,34)*(1-smoothstep(actor.jumpAge,74,121));
        const knee=lift*(s<0 ? 1 : .48);
        ankle.set(s*(.14+.043*lift),.09+.294*knee,fore-(s>0?.416:.061)*lift);
        pitch=(s>0?.93:.37)*lift;
        bank=-s*.085*lift;
        yaw=toe+s*.17*lift;
        planted=swing=false;
        plantAge=-1;
        return;
      }
      const tuck=bell((actor.jumpAge+.5)/68);
      ankle.set(s*(.14+.032*tuck),.09+.078*tuck,fore-.075*tuck);
      pitch=.23*tuck; yaw=toe;
      planted=swing=false;
      plantAge=-1;
      settle=0;
      return;
    }
    target.set(s*width,.083,fore);
    body.court(target,target);
    if(!planted) {
      anchor.copy(target);
      yaw=toe;
      planted=true;
    }
    // The controller has at least ten ticks of braking left at 1.5 m/s.
    // Gather the trailing shoe under the hips before extending for a shot.
    if(actor.shot && speed<1.5) {
      if(plantAge===-1) {
        braking.copy(anchor);
        plantAge=0;
      }
      const q=clamp((plantAge++-(s<0?0:3))/6,0,1);
      const pickup=clamp(braking.distanceTo(target)*7,0,1)*bell(q);
      anchor.lerpVectors(braking,target,blend(q));
      body.local(ankle,anchor);
      pitch=.13*pickup+.19*push;
      ankle.y=.083+.042*pickup+.148*sin(pitch);
      yaw+=wrap(toe-yaw)*q;
      swing=false;
      return;
    }
    plantAge=-1;
    const changing=lift>0 && moving>.08;
    if(changing) {
      settle=0;
      if(!swing) launch.copy(anchor);
      const lead=clamp((1-phase+stance*.5)*stride,0,.32);
      target.x+=velocity.x*lead; target.z+=velocity.z*lead;
      anchor.lerpVectors(launch,target,blend(lift));
      yaw+=wrap(toe-yaw)*.23;
    } else if(speed<.12 && (settle || anchor.distanceToSquared(target)>.008)) {
      // Finish the braking step with a short heel lift instead of snapping
      // a trailing shoe back underneath a stationary player.
      if(!settle) launch.copy(anchor);
      settle=min(1,settle+1/18);
      anchor.lerpVectors(launch,target,blend(settle));
      if(settle===1) settle=0;
    } else {
      settle=0;
      const turn=clamp(wrap(toe-yaw),-.048,.048);
      anchor.x+=.115*(sin(yaw)-sin(yaw+turn));
      anchor.z+=.115*(cos(yaw)-cos(yaw+turn));
      yaw+=turn;
    }
    swing=changing;
    body.local(ankle,anchor);
    const w=bell(lift)*moving;
    const roll=smoothstep(phase,stance-.10,stance)*(1-smoothstep(lift,0,.38))*moving;
    // In a defensive slide the sole skims the floor. The trailing shoe
    // pushes from its inside edge instead of rolling into a running stride.
    pitch=lerp(.23*roll+.22*w+.19*push,.07*roll+.055*w,slide);
    bank=-s*min(0,s*shuffle)*.058*roll;
    ankle.y=.083+w*lerp(.065+.104*run,.032+.014*run,slide)+.148*sin(pitch)+.061*abs(sin(bank))+.037*bell(settle);
    // Allow lateral shuffles but never let the shins cross.
    ankle.x=s*max(.061,ankle.x*s);
  }
  function solve(heading) {
    start.copy(leg.position).applyQuaternion(hips.quaternion).add(hips.position);
    pole.set(.14*s,0,1);
    rotation.setFromEuler(angles.set(pitch,wrap(yaw-heading),bank,'YXZ'));
    ik.solve(start,ankle,pole,hips.quaternion,rotation);
  }
  return {plan,solve,reset,ankle};
}

// Index, middle, ring, little finger, thumb. The index and middle direct
// the ball while the thumb and the outside of the hand are already opening.
const padLiftAt=[-3,0,-7,-9,-12];
const padLiftAngle=[.112,.093,.173,.208,.176];
const flexAxis=new Vector3(1,0,0);
function armMotion(id,l,body) {
  const {s,arm,elbow,hand,digits}=l, ik=chain(arm,elbow,hand,true);
  const sample={
    playerId:id,hand:nameOf(s),palm:V(),normal:V(),fingertip:V(),velocity:V(),
    intent:'none',reachable:true,raised:false,blocking:false,stealing:false,detach:false,dropVy:0,
    catchTarget:V(),catchHeight:0,catchHand:null,
  };
  const palm=V(), normal=V(), finger=V(), offset=new Vector3(-s*.0195,-.077,0);
  const start=V(), wrist=V(), pole=V(), x=V(),y=V(),z=V(),p=V(),previous=V(),delta=V();
  const orient=Q(), axes=new Matrix4();
  const ballInPalm=offset.clone();
  const releaseWrist=V(),releasePose=Q(),restPose=Q(),flexion=Q();
  const carryPalm=V(),carryPose=Q();
  ballInPalm.x-=s*r;
  let previousTick=null,curl=0,spread=0,raised=0,drive=0;
  let tucked=0, extension=0, opening=null, padFit=0, storeRelease=false;
  function reset() { previousTick=null; ik.reset(); }
  function begin() {
    sample.intent='none';
    sample.detach=sample.raised=sample.blocking=sample.stealing=false;
    sample.catchHand=null;
    sample.dropVy=sample.catchHeight=0;
    curl=.43; spread=.22; raised=drive=0;
    tucked=extension=padFit=0;
    opening=null; storeRelease=false;
  }
  function free(a,b,c,nx,ny,nz,tx,ty,tz,flex=.43,fan=.24,high=0) {
    palm.set(a,b,c); normal.set(nx,ny,nz).normalize();
    finger.set(tx,ty,tz).normalize();
    curl=flex; spread=fan; raised=high;
  }
  function touch(center,intent,cupping,press=0) {
    sample.intent=intent;
    normal.normalize();
    palm.copy(center).addScaledVector(normal,-r);
    curl=cupping;
    spread=1;
    drive=press;
  }
  function poseDigits() {
    const fit=sample.intent==='hold'||sample.intent==='gather'||sample.intent==='push'||
      sample.intent==='release' ? 1 : padFit;
    for(let j=0;j<digits.length;j++) {
      const {base,tip,end,radius}=digits[j];
      if(j===4) {
        base.rotation.set(-spread*.24,s*.10*spread,-s*(.012+.065*curl));
        tip.rotation.set(.065*spread,0,-s*(.04+.16*curl));
      } else {
        const delay=j>1?drive*(j-1)*.052:0;
        const arc=curl*(1-.045*j)-delay;
        base.rotation.set((j-1.45)*.108*spread,0,-s*(.078+.49*arc),'XZY');
        tip.rotation.set(0,0,-s*(.114+.71*arc));
      }
      if(fit>0) {
        // The five rays are different lengths. Fit each pad to the same
        // sphere, leaving the ring and little fingers free as the wrist rolls.
        p.copy(end).applyQuaternion(tip.quaternion).add(tip.position)
          .applyQuaternion(base.quaternion).add(base.position);
        const gap=p.distanceTo(ballInPalm)-r-radius;
        const release=j>1 && j<4 ? drive*.005*(j-1):0;
        base.rotation.z-=s*clamp((gap-release)*12,-.14,.14)*fit;
      }
      if(opening!=null) {
        const onset=padLiftAt[j];
        const lead=smoothstep(opening,onset,onset+6);
        const lag=smoothstep(opening,onset+2,onset+8);
        base.rotation.z+=s*padLiftAngle[j]*lead*(1-smoothstep(opening,10,23));
        tip.rotation.z+=s*.162*lag*(1-smoothstep(opening,14,28));
      }
    }
  }
  function aimWrist() {
    x.copy(normal).multiplyScalar(-s);
    y.copy(finger).negate();
    z.crossVectors(x,y);
    if(z.lengthSq()<1e-6) {
      y.set(0,abs(x.y)>.95?0:1,abs(x.y)>.95?1:0);
      z.crossVectors(x,y);
    }
    z.normalize(); y.crossVectors(z,x);
    orient.setFromRotationMatrix(axes.makeBasis(x,y,z));
    wrist.copy(offset).applyQuaternion(orient);
    wrist.subVectors(palm,wrist);
  }
  function dropNeeded() {
    aimWrist();
    if(sample.intent!=='receive' && sample.intent!=='push' && sample.intent!=='gather') return 0;
    localPoint(start,arm);
    const span=(start.x-wrist.x)**2+(start.z-wrist.z)**2;
    return clamp(start.y-wrist.y-sqrt(max(0,ik.range**2-span)),0,.108);
  }
  function solve(chestQ,tick,record=true) {
    localPoint(start,arm);
    if(sample.blocking || sample.stealing || sample.raised) {
      delta.subVectors(wrist,start).clampLength(0,ik.range);
      wrist.copy(start).add(delta);
    }
    // The elbow flares outside the torso on the catch, then rotates under
    // the wrist before a shot. Both phases share the same rigid arm lengths.
    pole.set(s*lerp(.67,.32,raised),-1+.56*raised,-.52-.12*raised);
    if(tucked>0) {
      // Raise the elbow in front of the shoulder. Keep the forearm
      // underneath the ball so the wrist can unfold without a sideways snap.
      pole.x=lerp(pole.x,s*(.215-.22*extension),tucked);
      pole.y=lerp(pole.y,-.98+.27*extension,tucked);
      pole.z=lerp(pole.z,.39+.53*extension,tucked);
    }
    if(storeRelease && record) {
      releaseWrist.copy(wrist);
      releasePose.copy(orient);
    }
    const error=ik.solve(start,wrist,pole,chestQ,orient);
    poseDigits();
    if(!record) return;
    sample.reachable=error<.012;
    body.court(sample.palm,localPoint(p,hand,offset));
    body.direction(sample.normal,normal);
    const mid=digits[1];
    const tip=localPoint(p,mid.tip,mid.end);
    body.court(sample.fingertip,tip.addScaledVector(normal,mid.radius));
    if(previousTick!=null && tick>previousTick)
      sample.velocity.subVectors(sample.palm,previous).multiplyScalar(HZ/(tick-previousTick));
    else sample.velocity.setScalar(0);
    previous.copy(sample.palm);
    previousTick=tick;
  }
  function correct(chestQ,ball,tick) {
    delta.copy(ball.p).addScaledVector(sample.normal,-r).sub(sample.palm);
    if(delta.lengthSq()<1e-10 || delta.lengthSq()>.0036) return;
    body.local(palm,p.copy(sample.palm).add(delta));
    aimWrist();
    solve(chestQ,tick,false);
  }
  function collect(center,first,main,progress) {
    // The shooting button may arrive at any point in a bounce. Start with
    // the actual last wrist rotation, even if the other hand just caught it.
    if(first) {
      carryPose.copy(orient);
      body.local(carryPalm,sample.palm);
    }
    normal.set(-s*.79,.128,.605).normalize();
    finger.set(s*.075,1,.32);
    aimWrist();
    orient.slerp(carryPose,1-progress);
    normal.set(-s,0,0).applyQuaternion(orient);
    finger.set(0,-1,0).applyQuaternion(orient);
    touch(center,'gather',lerp(main ? .31 : .21,.43,progress));
    if(!main) palm.lerp(carryPalm,1-progress);
  }
  function stroke(t,shooting,peel) {
    storeRelease=t===54;
    if(shooting) {
      tucked=smoothstep(t,11,30);
      extension=smoothstep(t,31,54);
      if(t>=42) opening=t-54;
    } else {
      spread=1-.24*peel;
      padFit=1-smoothstep(peel,0,.38);
    }
  }
  function followThrough(age,shooting) {
    // The neutral pose computed this tick remains the destination. Rotate
    // about the wrist, not the palm centre, so the fingers sweep over the
    // ball without switching tangent frames when the palm points down.
    aimWrist();
    restPose.copy(orient);
    const fold=shooting ? smoothstep(age,32,95) : smoothstep(age,4,63);
    const arc=bell(fold);
    wrist.lerp(releaseWrist,1-fold);
    orient.copy(releasePose);
    if(shooting) {
      const snap=(smoothstep(age,-4,16)-.104)/.896;
      const recoil=smoothstep(age,16,34);
      const finish=smoothstep(age,0,10)*(1-fold);
      orient.premultiply(flexion.setFromAxisAngle(flexAxis,2.76*snap-.32*recoil));
      wrist.x+=s*(.016*finish+.064*arc);
      wrist.y+=(.024-.015*recoil)*finish;
      wrist.z+=.017*finish+.18*arc;
      raised=1-fold;
      tucked=1-smoothstep(age,39,74);
      extension=1-smoothstep(age,30,71);
      drive=1-smoothstep(age,0,14);
      opening=age;
      padFit=1-smoothstep(age,0,6);
      curl=lerp(.238-.135*snap+.24*recoil,curl,fold);
      spread=lerp(1,spread,fold);
    } else {
      const drift=smoothstep(age,0,16)*(1-fold);
      wrist.x+=s*(.037*drift+.036*arc);
      wrist.z+=.085*arc;
      wrist.y-=.038*drift;
      raised=.64*(1-fold);
      curl=lerp(.17,curl,fold);
      spread=lerp(.76,spread,fold);
    }
    orient.slerp(restPose,fold);
    normal.set(-s,0,0).applyQuaternion(orient);
    finger.set(0,-1,0).applyQuaternion(orient);
    palm.copy(offset).applyQuaternion(orient).add(wrist);
  }
  return {
    sample,s,palm,normal,finger,offset,begin,free,touch,dropNeeded,solve,correct,reset,
    collect,stroke,followThrough,
    elevate(amount) {raised=amount;},
  };
}

function snapshotTrack(id,model,body,arms) {
  const {group,limbs,hips,head,chest,hemFront,bones}=model;
  const pose={
    id,rigVersion:1,root:V(),velocity:V(),heading:0,pelvis:V(),chest:V(),head:V(),
    leftHand:V(),rightHand:V(),focusPoint:V(),activeHand:null,phase:'idle',
    rotations:new Float32Array(bones.length*4),translations:new Float32Array(6),
  };
  const foot=V(),back=V(),offset=new Vector3(0,0,.051);
  const headOffset=new Vector3(0,.069,.008), chestOffset=new Vector3(0,.096,0);
  function landmarks() {
    body.court(pose.pelvis,localPoint(pose.pelvis,hips));
    body.court(pose.chest,localPoint(pose.chest,chest,chestOffset));
    body.court(pose.head,localPoint(pose.head,head,headOffset));
    for(let i=0;i<limbs.length;i++) {
      const l=limbs[i], a=arms[i], shadow=l.shadow;
      const out=l.s<0 ? pose.rightHand:pose.leftHand;
      body.court(out,localPoint(out,l.hand,a.offset));
      localPoint(foot,l.foot,offset);
      localPoint(back,l.foot);
      const height=max(0,foot.y+body.root.y-.083);
      shadow.position.set(foot.x,.021-body.root.y,foot.z);
      shadow.rotation.y=atan2(foot.x-back.x,foot.z-back.z);
      shadow.material.opacity=.35*Math.exp(-height*5);
      shadow.scale.setScalar(1+.72*height);
    }
    return pose;
  }
  function capture(actor,phase,activeHand,ball) {
    pose.root.copy(actor.root); pose.heading=actor.heading;
    pose.velocity.copy(actor.velocity);
    pose.activeHand=activeHand; pose.phase=phase;
    if (actor.phase==='flight' && ball?.p) pose.focusPoint.copy(ball.p);
    else if(!actor.attacking && actor.opponent) {
      pose.focusPoint.copy(actor.opponent.root); pose.focusPoint.y+=1.2;
    } else pose.focusPoint.copy(rim);
    for(let i=0;i<bones.length;i++) bones[i].quaternion.toArray(pose.rotations,4*i);
    hips.position.toArray(pose.translations,0);
    hemFront.position.toArray(pose.translations,3);
    return landmarks();
  }
  function writePose(data) {
    pose.root.copy(data.root); pose.heading=data.heading;
    body.set(pose.root,pose.heading);
    group.position.copy(pose.root); group.rotation.y=pose.heading;
    if(data.velocity) pose.velocity.copy(data.velocity);
    if(data.focusPoint) pose.focusPoint.copy(data.focusPoint);
    else pose.focusPoint.copy(rim);
    pose.activeHand=data.activeHand; pose.phase=data.phase;
    pose.rotations.set(data.rotations); pose.translations.set(data.translations);
    for(let i=0;i<bones.length;i++) bones[i].quaternion.fromArray(data.rotations,4*i).normalize();
    hips.position.fromArray(data.translations,0);
    hemFront.position.fromArray(data.translations,3);
    return landmarks();
  }
  return {capture,writePose,snapshot:()=>pose};
}

function stanceMotion(model,body) {
  const {limbs,hips,torso,chest,neck,head,hemFront,tails}=model;
  const legs=limbs.map(l=>legMotion(l,body,hips));
  const base=Q();
  let cycle=0,move=0,lastSpeed=0,wasAir=false,landTick=-200,sideLean=0,lower=0;
  let sliding=0, shuffleBlend=0, reachX=0, reachZ=0, reachTurn=0;
  const lastVelocity=V(), load=V();
  function reset() {
    cycle=move=lastSpeed=sideLean=lower=sliding=shuffleBlend=reachX=reachZ=reachTurn=0;
    landTick=-200; wasAir=false;
    lastVelocity.setScalar(0); load.setScalar(0);
    for (const leg of legs) leg.reset();
  }
  function advance(actor,tick,ball,state,arms) {
    const {velocity,jump,shot}=actor;
    const speed=hypot(velocity.x,velocity.z);
    const run=smoothstep(speed,2.05,4.05);
    const { low: squat, prone } = actor.posture;
    const side=body.across(velocity), along=body.along(velocity);
    const marking=state.marking;
    const defense=marking?.base||0;
    // Lead with the foot on the travel side. Hysteresis keeps a diagonal
    // run from repeatedly switching gaits. In a slide one foot is always
    // planted, and the stride clock advances by actual lateral displacement.
    const lateral=defense && actor.phase==='live' && !jump && actor.guardJumpTick==null &&
      abs(side)>max(sliding ? .17 : .36,abs(along)*(sliding ? .8 : 1.15));
    const shuffle=lateral ? Math.sign(side) : 0;
    if(shuffle && !sliding && move<.18) cycle=shuffle<0 ? 0 : .5;
    sliding=shuffle;
    shuffleBlend+=clamp(shuffle-shuffleBlend,-.07,.07);
    const slide=abs(shuffleBlend);
    const sprint=smoothstep(speed,3.8,5.6);
    const stride=lerp(2/(lerp(2.36,3.64,run)+.76*sprint),clamp(.83/max(.68,abs(side)),.32,.78),slide);
    const stance=lerp(lerp(.54,.34,run)-.065*sprint,.5,slide);
    const vertical=jump ? actor.jumpAge : 0;
    const {guard,low,phase,press,facing}=state;
    const dunk=shot?.launchTick!=null;
    const leap=dunk?tick-shot.launchTick:-200;
    const dunkReach=dunk?smoothstep(leap,0,43)*(1-smoothstep(leap,70,118)):0;
    const shooting=dunk?clamp(leap+18,-1,48):shot?.T!=null ? tick-shot.T : -1;
    const jumpBlock=actor.guardJumpTick==null ? -1 : tick-actor.guardJumpTick;
    const brace=bell(shooting/18)+bell(jumpBlock/12);
    const rise=max(guard,smoothstep(shooting,10,23)*(1-smoothstep(shooting,56,83)));
    const drive=jump ? 0 : smoothstep(shooting,14,29)*(1-smoothstep(shooting,53,70));
    if(wasAir&&!jump) landTick=tick;
    wasAir=jump;
    const impact=bell((tick-landTick)/37);
    const brake=clamp((lastSpeed-speed)*5,0,1);
    lastSpeed=speed;
    move+=clamp(smoothstep(speed,0,.82)-move,-.12,.105);
    sideLean+=.11*(side/4.2-sideLean);
    // Load the push-off leg and tip the chest into a start or a cut.
    // Filter in court coordinates, so turning in place creates no impulse.
    load.x+=.075*(clamp((velocity.x-lastVelocity.x)*HZ/14,-1,1)-load.x);
    load.z+=.075*(clamp((velocity.z-lastVelocity.z)*HZ/14,-1,1)-load.z);
    lastVelocity.copy(velocity);
    const lateralLoad=body.across(load), forwardLoad=body.along(load);
    const rate=lerp(min(1,speed/.77),min(1,abs(side)/.68),slide);
    if(!jump && speed>.025) cycle=(cycle+lerp(rate/stride,speed/.66,prone)/HZ)%1;
    const counter=sin(cycle*tau)*move, wave=cos(cycle*2*tau)*move;
    state.armSwing=counter;
    const live=Number(actor.phase==='live' || actor.phase==='ready');
    const crouch=live*(.115+.093*low+.024*defense)*(1-rise)+.20*squat;
    // If braking carries the ball across the body, lead with the shoulder
    // before contact. Keep the same support through the first part of the
    // push/gather. Neither the planted feet nor the court root chase the ball.
    let rx=0, rz=0, turn=0;
    if(actor.attacking && actor.phase==='live' && (phase==='dribble' || phase==='gather')) {
      const arm=arms[state.reaching<0 ? 0 : 1];
      const dx=arm.palm.x-.188*arm.s, dz=arm.palm.z-.045;
      const span=hypot(dx,dz);
      const weight=smoothstep(span,.41,.72)/max(span,.01);
      rx=dx*weight;
      rz=dz*weight;
      turn=-arm.s*rz;
    }
    reachX+=clamp(rx-reachX,-.1,.1);
    reachZ+=clamp(rz-reachZ,-.1,.1);
    reachTurn+=clamp(turn-reachTurn,-.1,.1);
    const pelvisX=((.018+.023*defense)*counter+.024*sideLean-.023*lateralLoad+.026*facing*press)*(1-rise)+.094*reachX+(marking?.hip||0);
    const pelvisZ=-crouch*.38-.032*brace-.037*impact+.092*reachZ+(marking?.forward||0);
    let height=.916-crouch-.075*brace-.105*impact-.026*brake-lerp(.017,.006,slide)*wave-.016*press;
    height+=.014*drive-(marking?.lower||0);
    if(state.missAge>=0 && !jump) {
      height-=.027*state.exhale;
      if(state.missAge<16) height=lerp(hips.position.y,height,.2);
    }
    if(jump) height=dunk?.918+.034*dunkReach:.918-.024*bell(vertical/70);
    for(const leg of legs) {
      leg.plan(actor,cycle,move,speed,run,stance,stride,jump,defense,low,drive,shuffleBlend);
      if(!jump) {
        const {x,y,z}=leg.ankle;
        const span=(z-pelvisZ)**2+(abs(x)-.092-Math.sign(x)*.094*reachX)**2;
        height=min(height,y+sqrt(max(.21,.842**2-span)));
      }
    }
    hips.position.set(pelvisX,height,pelvisZ);
    hips.rotation.set(0,-(.064+.04*run)*counter+.17*sideLean,-.028*sideLean+.019*counter);
    const windup=.26*brace+.18*impact;
    const bend=lerp(.034+.119*dunkReach+(1-rise)*(.144*live+.13*low+.042*along+.078*press+.09*forwardLoad)+windup+
      .057*state.exhale+.38*reachZ+(marking?.tilt||0)+.15*squat,1.47,prone);
    const twist=(marking?.turn||0)+.148*dunkReach, lean=(marking?.roll||0)-.298*dunkReach;
    torso.rotation.set(bend,.078*counter+.07*facing*press+.49*reachTurn+.44*twist,
      -.095*sideLean-.074*lateralLoad-.045*facing*press-.33*reachX+.45*lean);
    chest.rotation.set(.008*sin(tick*.031)+.052*state.exhale,
      .06*counter+.083*facing*press-.068*facing*state.salute+.11*reachTurn+.56*twist,-.04*sideLean+.55*lean);
    // Anticipate a low return by bending the legs. Move the hips before
    // solving the knees, while keeping both planted soles fixed on the court.
    const desired=max(arms[0].dropNeeded(),arms[1].dropNeeded());
    lower=jump ? 0 : clamp(desired,lower-.014,lower+.026);
    hips.position.y=lerp(hips.position.y-lower,.154+.01*wave,prone);
    for(const leg of legs) leg.solve(actor.heading);
    if(prone)for(const {s,leg,shin,foot} of limbs) {
      const drive=move*crawlStroke(cycle,-s).push;
      const thigh=1.44-.21*drive, spread=s*(.14+.48*drive);
      const knee=.154-.426*cos(thigh)*cos(spread);
      const roll=1.89+.16*drive;
      const ankle=max(.18+.08*drive,.081*cos(roll)+.193*sin(roll)+.013);
      const calf=acos(clamp((knee-ankle)/.418,-1,1));
      leg.rotation.set(lerp(leg.rotation.x,thigh,prone),leg.rotation.y,lerp(leg.rotation.z,spread,prone));
      shin.rotation.x=lerp(shin.rotation.x,calf-thigh,prone);
      foot.rotation.set(lerp(foot.rotation.x,roll-calf,prone),foot.rotation.y,lerp(foot.rotation.z,-s*.14,prone));
    }
    const lift=smoothstep(max(-limbs[0].leg.rotation.x,-limbs[1].leg.rotation.x)+bend,.16,1.25);
    hemFront.position.set(0,.035+.037*lift,.031*lift);
    tails.rotation.set(.115*move+.028*sin(tick*.08),.04*counter,0);
    let look=-.07*live;
    if(dunk) look=lerp(-.39,.24,smoothstep(leap,44,89));
    else if(phase==='stand'||phase==='jump'||phase==='follow') look=-.27;
    else if(ball?.p && actor.phase==='flight') {
      const dx=ball.p.x-actor.root.x,dz=ball.p.z-actor.root.z;
      look=-clamp(atan2(ball.p.y-actor.root.y-1.59,hypot(dx,dz)), -.42,.6);
    }
    // A single exchange of nods, keyed to this possession rather than the
    // global clock. Only neck and head move while the ball is being held.
    const nod=state.readyAge-(actor.attacking ? 12 : 43);
    if(state.readyAge>=0) look+=.20*smoothstep(nod,0,17)*(1-smoothstep(nod,19,46));
    if(marking && actor.phase!=='flight') look+=.54*marking.look;
    look+=.184*state.exhale-.052*state.salute;
    neck.rotation.set(-.59*bend+.42*look-.08*prone,-.55*chest.rotation.y,.046*sideLean);
    head.rotation.set(-.36*bend+.58*look,-.5*torso.rotation.y+.026*sin(tick*.018)+.8*(marking?.lookX||0),
      .012*counter+facing*(.042*state.exhale-.034*state.salute));
    base.copy(hips.quaternion).multiply(torso.quaternion).multiply(chest.quaternion);
    return base;
  }
  return {advance,reset,landed:tick=>tick-landTick<32,
    support(side) { return crawlStroke(cycle,side); }};
}

// Independent clocks drive the feet and the ball. A bounce can start only
// from a real hand constraint. Prediction merely places the receiving palm.
export function createDribbleMotion(id,model) {
  const body=bodyFrame();
  const arms=model.limbs.map(l=>armMotion(id,l,body));
  const hands=arms.map(a=>a.sample);
  const torso=stanceMotion(model,body);
  const defenseArms=defensiveMotion(body,id);
  const driveDunk=dunkMotion();
  const track=snapshotTrack(id,model,body,arms);
  const strong=id==='ai'?1:-1;
  const state={phase:'idle',facing:strong,reaching:strong,guard:0,low:0,press:0,
    readyAge:-1,missAge:-1,exhale:0,salute:0,shield:0};
  const lastHands=arms.map(()=>({palm:V(),normal:V(),finger:V()}));
  const start=V(), center=V(), end=V(), local=V(), temp=V();
  const freeHand=V(), catchAt=V(), strideVelocity=V();
  const chestQ=Q();
  let active=null, requested=strong, switched=0, driveTick=null, getTick=null;
  let duration=22, startVy=0, dropping=false, lowBounce=false, heldStart=false;
  let pushSpeed=3.73;
  let nextLow=false, crawlBounce=false, destination=strong;
  let airborneAt=null, lastRelease=0, scoredAt=null, missedAt=null, readyAt=0, initial=false;
  let shotFollowAt=null;

  function reset(actor,tick=0) {
    torso.reset();
    defenseArms.reset();
    for(const a of arms) a.reset();
    state.guard=state.low=state.press=state.shield=state.armSwing=0;
    state.facing=requested=strong;
    switched=0; lastRelease=0; active=null;
    readyAt=tick;
    airborneAt=scoredAt=missedAt=driveTick=getTick=shotFollowAt=null;
    dropping=heldStart=lowBounce=nextLow=crawlBounce=false;
    destination=strong;
    initial=true;
    planHands(tick,actor,null);
    initial=false;
    return hands;
  }

  function neutral(a,actor,tick) {
    const {s}=a;
    const protect=actor.phase==='live';
    const wave=s===strong ? state.salute : 0;
    const shield=protect && s!==state.facing ? state.shield : 0;
    const armLift=.675*wave;
    const running=s*state.armSwing*smoothstep(hypot(actor.velocity.x,actor.velocity.z),.45,4.6);
    const x=protect ? .34-.066*shield : .287+.058*wave;
    const y=protect ? 1.019+.167*shield-.051*state.low : .852-.045*state.exhale;
    const z=protect ? .367-.121*shield+.15*running*(1-shield) : .176+.146*running-.055*state.exhale;
    a.free(
      s*lerp(x,.201,armLift), lerp(y+.013*sin(tick*.04+s),1.925,armLift),
      lerp(z,.208,armLift)+.106*bell(armLift),
      -s*lerp(.73-.84*shield,.13,armLift),lerp(-.19+.18*shield,.025,armLift),
      lerp(.51+.41*shield,1,armLift),
      s*(.35-.142*armLift+.34*shield)+(wave ? wave*.195*sin((tick-scoredAt)*.108) : 0),
      lerp(-.41+.96*shield,1,armLift),lerp(.69-.29*shield,-.064,armLift),
      lerp(.45-.26*shield,.077,armLift),lerp(.4+.53*shield,1,armLift),armLift,
    );
    if(state.missAge>=0 && state.missAge<32) {
      // A shot-clock violation can interrupt either arm mid-gesture. Relax
      // from the actual last two palms, not a canned standing pose.
      const last=lastHands[s<0?0:1];
      const carry=1-smoothstep(state.missAge,0,s===strong ? 31 : 24);
      a.palm.lerp(last.palm,carry);
      a.normal.lerp(last.normal,carry).normalize();
      a.finger.lerp(last.finger,carry);
    }
    a.sample.raised=false;
  }

  function prepare(actor,ball) {
    state.guard=clamp(state.guard+(actor.guard?1/18:-1/12),0,1);
    const across=body.across(actor.velocity);
    const speed=hypot(actor.velocity.x,actor.velocity.z);
    const defender=actor.opponent;
    let candidate=abs(across)>.9 ? Math.sign(across):state.facing;
    let pressed=false, pressure=0;
    if(defender && actor.attacking) {
      const q=body.local(local,defender.root);
      const distance=hypot(q.x,q.z);
      pressed=distance<1.24;
      pressure=(1-smoothstep(distance,.79,1.7))*smoothstep(q.z,-.1,.35);
      if(pressed && abs(q.x)>.14) candidate=-Math.sign(q.x);
    }
    const dribbling=actor.phase==='live' && ball?.phase==='dribble' &&
      ball.controllerId===id && !actor.shot;
    const shield=dribbling ? .21+.79*pressure : 0;
    state.shield+=clamp(shield-state.shield,-.115,.09);
    if(actor.shot || candidate===state.facing) switched=0;
    else switched++;
    if (switched>=10) requested=candidate;
    if (actor.shot) requested=state.facing;
    const lowContact=lowBounce && (driveTick!=null || !!ball?.catchPoint);
    // Keep the current low bounce reachable, but let the following bounce
    // return to normal height as soon as pressure or running subsides.
    nextLow=speed>2.38 || pressed || requested!==state.facing || actor.stance==='prone';
    const needLow=Number(actor.attacking && (lowContact || ball?.phase==='free' ||
      (!actor.shot && nextLow)));
    state.low+=clamp(needLow-state.low,-.049,.079);
    if (ball?.ownerId===id && (ball.hand==='L'||ball.hand==='R')) {
      const accepted=sideOf(ball.hand);
      if (accepted!==state.facing) {
        state.facing=requested=accepted;
        switched=0;
      }
    }
  }

  function shotPose(actor,tick) {
    const shot=actor.shot;
    const t=shot?.T!=null ? tick-shot.T : -1;
    const side=shot ? strong : state.facing;
    const load=smoothstep(tick-(shot?.gatheredTick ?? tick),0,42)*(1-smoothstep(t,0,20));
    const extension=clamp((t-34)/20,0,1)**2;
    const lift=.7*smoothstep(t,4,39)+.3*extension, loading=bell(t/19)**2;
    const raised=smoothstep(t,13,46);
    const staged=lerp(1.052,1.944,lift)-.072*loading;
    const forward=.352+.075*bell((t-4)/39)-.063*smoothstep(t,25,45)+.045*extension;
    // The shooting wrist cocks as the ball passes the face. Elbow
    // extension and wrist flexion overlap, ending at the same release
    // centre and tangent used by the shot solver at T + 54.
    const set=smoothstep(t,6,35);
    const cock=set*(1-smoothstep(t,38,54));
    center.set(side*(.018+.071*raised),staged,forward);
    state.phase=shot && t>=0 ? shot.kind:'hold';
    active=t>34?nameOf(side):'both';
    for (const a of arms) {
      const {s}=a, main=s===side;
      const peel=main ? 0 : smoothstep(t,34,53);
      if(main) {
        a.normal.set(-s*(lerp(.79,.085,set)-.075*load),lerp(.128,.74,set)+.186*cock+.111*load,
          lerp(.605,.673,set)-.276*cock);
        a.finger.set(.075*s,1,lerp(.32,-.13,set)-.28*cock);
        a.touch(center,t===54 ? 'release' : 'hold',
          .43+.049*load-.192*raised,smoothstep(t,46,54));
      } else {
        // The guide hand opens to the side before the shooting wrist
        // turns over. Move its palm away first, then let the elbow fall.
        a.normal.set(-s*lerp(.79,.91,raised),lerp(.128,.092,raised),lerp(.605,.39,raised));
        a.finger.set(s*(.075+.18*peel),1,lerp(.32,-.13,raised)+.34*peel);
        a.touch(center,peel>0?'none':'hold',.43-.192*raised-.068*peel);
        a.palm.lerp(temp.set(s*(.271+.047*bell(peel)),1.63+.075*bell(peel),.325),peel);
        a.normal.lerp(temp.set(-s*.89,-.088,.455),peel).normalize();
      }
      a.elevate(raised*(1-.36*peel));
      a.stroke(t,main,peel);
    }
  }

  function finishShot(age) {
    state.phase='follow';
    for(const a of arms) a.followThrough(age,a.s===strong);
  }

  function gather(tick,ball) {
    if(getTick==null) {
      getTick=tick;
      body.local(start,ball.p);
      startVy=clamp(ball.v.y,-1.1,1.6);
    }
    const t=blend((tick-getTick)/12);
    center.lerpVectors(start,end.set(.018*strong,1.052,.352),t);
    center.y+=.033*startVy*bell(t);
    state.phase='gather';
    active=nameOf(state.facing);
    for(const a of arms) a.collect(center,tick===getTick,a.s===state.facing,t);
    driveTick=null;
  }

  function launch(a,actor,tick) {
    const out=a.sample, side=destination;
    out.detach=true;
    out.catchHand=nameOf(side);
    out.dropVy=crawlBounce ? -2.92 : -pushSpeed;
    out.catchHeight=crawlBounce ? .52 : lowBounce ? .67 : .85;
    const flight=dribbleFlight(center.y+actor.root.y,out.dropVy,out.catchHeight,r,floorMaterial.e);
    const time=flight.down+flight.up;
    const x=side*(crawlBounce ? .30 : lowBounce ? .345 : .332);
    const z=crawlBounce ? .39 : lowBounce ? .263 : .29;
    // Integrate the runner's requested change of velocity only until they
    // reach it. A diagonal cut, an analog stick and a sideline all change
    // where the next foot and hand can be when the rebound comes back up.
    const target=out.catchTarget.copy(actor.root), desired=actor.targetVelocity;
    strideVelocity.copy(actor.velocity);
    for(let t=0;t<time-1e-8;t+=1/HZ)
      stepCourtStride(target,strideVelocity,desired.x,desired.z,actor.acceleration,min(1/HZ,time-t));
    const nextHeading=atan2(rim.x-target.x,rim.z-target.z);
    const yaw=actor.heading+clamp(wrap(nextHeading-actor.heading),-9*time,9*time);
    target.x=clamp(target.x+cos(yaw)*x+sin(yaw)*z,r,courtLayout.halfLength-r);
    target.z=clamp(target.z-sin(yaw)*x+cos(yaw)*z,r-courtLayout.halfWidth,courtLayout.halfWidth-r);
    target.y=out.catchHeight;
    airborneAt=tick;
    lastRelease=center.y;
    dropping=true;
  }

  function push(actor,tick,ball) {
    const side=state.facing;
    if(driveTick==null || dropping) {
      dropping=false;
      driveTick=tick;
      heldStart=ball.phase==='held';
      destination=requested;
      crawlBounce=actor.stance==='prone';
      lowBounce=nextLow || destination!==side;
      const sprint=actor.sprinting ? smoothstep(hypot(actor.velocity.x,actor.velocity.z),2.7,5.3) : 0;
      pushSpeed=lowBounce ? 3.4+1.6*sprint : 3.73;
      duration=heldStart?30:lowBounce?Math.round(18-3*sprint):22;
      body.local(start,ball.p);
      startVy=clamp(ball.v.y,-.18,1.9);
    }
    if(actor.stance==='prone')crawlBounce=true;
    const u=clamp((tick-driveTick)/duration,0,1);
    const low=Number(lowBounce);
    const turn=destination!==side;
    center.set(lerp(start.x,side*(crawlBounce ? .30 : turn ? .278 : .33),blend(u)),0,
      lerp(start.z,crawlBounce ? .39 : (turn ? .361 : .277)-low*.024,blend(u)));
    center.y=cubic(start.y,crawlBounce ? .48 : lowBounce ? .55 : .72,startVy,
      crawlBounce ? -2.92 : -pushSpeed,u,duration/HZ);
    const a=side<0?arms[0]:arms[1];
    const easing=heldStart ? smoothstep(u,0,.67):1;
    const press=smoothstep(u,.58,1);
    a.normal.set(-side*lerp(.79,turn ? .30 : .143,easing),lerp(.128,-.983,easing),
      lerp(.605,.124+.107*press,easing));
    a.finger.set(-side*.28,lerp(1,-.22*press,easing),lerp(.32,1,easing));
    a.touch(center,'push',.36-.132*press,press);
    if(heldStart && u<.4) {
      const b=side<0?arms[1]:arms[0];
      freeHand.copy(b.palm);
      b.normal.set(-b.s*.79,.128,.605);
      b.finger.set(b.s*.075,1,.32);
      b.touch(start,'none',.36);
      b.palm.lerp(freeHand,smoothstep(u,0,.4));
    }
    if(u>=1) launch(a,actor,tick);
    state.phase='dribble'; active=nameOf(side);
    getTick=null;
  }

  function receive(actor,tick,ball) {
    const missed=ball.phase==='free';
    const remaining=ball.catchTick!=null ? ball.catchTick-tick : 0;
    const since=airborneAt==null ? 18 : tick-airborneAt;
    let side=ball.catchHand ? sideOf(ball.catchHand):state.facing;
    const ready=smoothstep(since,3,19);
    const reach=1-smoothstep(remaining,3,27);
    const high=ball.catchPoint?.y ?? (crawlBounce ? .52 : lowBounce ? .67 : .85);
    if(missed) {
      body.local(center,ball.p);
      // Only a loose ball can be rescued by either hand. During a bounce
      // the receiving hand stays the one committed at the last real push.
      if(abs(center.x)>.105) side=Math.sign(center.x);
      center.y=max(lerp(.52,.36,actor.posture.prone),center.y);
      center.x=clamp(center.x,-.66,.66);
      center.z=clamp(center.z,-.23,.69);
    } else {
      const followThrough=clamp(since/12,0,1);
      const wristDrop=pushSpeed*(12/HZ)*followThrough*(1-followThrough)**2;
      center.set(side*(crawlBounce ? .30 : .331),lerp(lastRelease,high+.018,ready)-wristDrop,
        crawlBounce ? .39 : .282);
      if(ball.catchPoint) {
        catchAt.copy(ball.catchPoint);
        const look=max(0,remaining)/HZ;
        catchAt.x-=actor.velocity.x*look;
        catchAt.z-=actor.velocity.z*look;
        body.local(local,catchAt);
        center.lerp(local,reach);
      }
    }
    state.reaching=side;
    const a=arms[side<0?0:1], old=arms[state.facing<0?0:1];
    if(side!==state.facing) {
      const f=blend(since/19);
      old.palm.lerp(temp.set(state.facing*.296,lastRelease+.134,.31),1-f);
      center.y=lerp(crawlBounce ? .57 : 1.001,center.y,f);
    }
    a.normal.set(-side*.143,-.984,.11);
    a.finger.set(-side*.28,-.22*(1-ready),1);
    a.touch(center,actor.shot?'gather':'receive',.222+.102*ready);
    state.phase=actor.shot?'gather':'dribble';
    active=nameOf(state.facing);
    driveTick=getTick=null;
  }

  function planHands(tick,actor,ball) {
    body.set(actor.root,actor.heading);
    model.group.position.copy(actor.root);
    model.group.rotation.y=actor.heading;
    state.readyAge=actor.phase==='ready' && actor.opponent ? tick-readyAt : -1;
    const settled=actor.phase==='dead' && !actor.jump;
    const saluteAge=settled && scoredAt!=null && !actor.hasBall ? tick-scoredAt : -1;
    state.salute=smoothstep(saluteAge,7,39)*(1-smoothstep(saluteAge,50,95));
    state.missAge=actor.phase==='dead' && missedAt!=null ? tick-missedAt : -1;
    state.exhale=settled ? smoothstep(state.missAge,0,23)*(1-smoothstep(state.missAge,26,59)) : 0;
    if(!initial) prepare(actor,ball);
    state.reaching=state.facing;
    state.marking=actor.attacking?null:defenseArms.advance(actor,tick,ball,state.armSwing);
    for(const a of arms) {
      a.begin();
      if(state.marking) defenseArms.apply(a);
      else neutral(a,actor,tick);
    }
    active=null;
    state.phase=actor.attacking ? 'idle' : actor.stealTick!=null?'steal':actor.jump?'block':actor.guard?'contest':'defend';
    const ready=initial || actor.phase==='ready';
    if(actor.attacking) {
      if(ready) shotPose(actor,tick);
      else if(actor.shot?.approach && state.missAge<0){
        const shot=actor.shot;
        const age=tick-shot.launchTick;
        state.phase=age < -18?'hold':tick>shot.releaseTick?'finishDunk':'dunk';
        active=tick>shot.releaseTick?null:age<=-2?'both':'R';
        driveDunk(arms,shot,tick);
      }
      else if(shotFollowAt!=null && tick>shotFollowAt && tick<=shotFollowAt+95 &&
          actor.phase!=='live' && state.missAge<0 && !state.salute) finishShot(tick-shotFollowAt);
      else if(actor.phase==='live' && ball) {
        if(ball.ownerId!==id) receive(actor,tick,ball);
        else if(ball.phase==='free' || actor.shot || actor.leapTick!==null) {
          if(ball.phase==='held') shotPose(actor,tick);
          else gather(tick,ball);
        } else push(actor,tick,ball);
      }
    }
    state.press=actor.phase!=='live' || driveTick==null || actor.shot || dropping ? 0 : bell((tick-driveTick)/duration);
    if(state.salute>0) state.phase='cheer';
    else if(torso.landed(tick) && state.phase==='idle') state.phase='land';
    const prone=actor.posture.prone;
    if(prone)for(const a of arms){
      if(a.sample.intent!=='none'||a.sample.raised)continue;
      const {reach,lift}=torso.support(a.s);
      const speed=hypot(actor.velocity.x,actor.velocity.z);
      const drive=smoothstep(speed,.03,.78);
      const travel=drive*reach/max(.12,speed);
      a.palm.lerp(temp.set(.238*a.s+.34*travel*body.across(actor.velocity),
        .046+.077*drive*lift,.62+.36*travel*body.along(actor.velocity)),prone);
      a.normal.lerp(temp.set(0,-1,0),prone).normalize();
      a.finger.lerp(temp.set(0,0,1),prone).normalize();
    }
    chestQ.copy(torso.advance(actor,tick,ball,state,arms));
    for(const a of arms) a.solve(chestQ,tick);
    return hands;
  }

  function finishPose(tick,actor,ball,events=empty) {
    if(ball?.ownerId===id) {
      active=ball.hand;
      for(const a of arms)
        if((ball.hand==='both' && a.sample.intent!=='none') || ball.hand===a.sample.hand)
          a.correct(chestQ,ball,tick);
    }
    for(const event of events) {
      if(event.type==='release' && event.playerId===id && event.kind!=='dunk') shotFollowAt=tick;
      if(event.type==='basketScored' && event.scorerId===id) scoredAt=tick;
      if(event.type==='possessionEnd' && event.playerId===id && event.reason!=='scored') {
        missedAt=tick;
        for(let i=0;i<arms.length;i++) {
          const last=lastHands[i],a=arms[i];
          body.local(last.palm,a.sample.palm);
          last.normal.copy(a.normal);
          last.finger.copy(a.finger);
        }
      }
      if(event.type==='controlLost' && actor.attacking) {
        getTick=driveTick=null;
        dropping=false;
      }
    }
    return track.capture(actor,state.phase,active,ball);
  }
  return {reset,planHands,finishPose,snapshot:track.snapshot,writePose:track.writePose};
}
