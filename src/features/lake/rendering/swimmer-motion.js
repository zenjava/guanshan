import {Euler,Matrix4,Quaternion,Vector3,MathUtils} from 'three';

const {sin,cos,PI,sqrt,exp}=Math;
const {smoothstep,clamp,lerp}=MathUtils;
const cycle=2*PI;
// Wrist relative to the shoulder, in metres. +Y runs towards the head,
// +Z goes into the water. Last two columns guide the high elbow and wrist.
// At phase 0 the fingers enter, at 1/2 the opposite hand enters.
const crawl=[
  [.041,.488, .001,-.28,-.04],
  [.002,.518, .067,-.36,-.09],
  [-.027,.443,.206,-.54,-.23],
  [-.05,.246, .357,-.67,-.18],
  [-.061,.03, .388,-.41,-.07],
  [-.05,-.23, .34,-.26, .06],
  [-.005,-.45,.195,-.27,.09],
  [.083,-.49,-.038,-.46,.19],
  [.217,-.32,-.153,-.93,.27],
  [.285,-.07,-.161,-1.2,.32],
  [.233,.167,-.13,-.99,.23],
  [.134,.382,-.075,-.62,.11],
];
function curve(i,t,column){
  const n=crawl.length,a=crawl[(i+n-1)%n][column],b=crawl[i][column];
  const c=crawl[(i+1)%n][column],d=crawl[(i+2)%n][column];
  return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
}

export function swimmerMotion(rig,pivot){
  const {hips,torso,chest,neck,head,limbs}=rig;
  const axis=new Vector3(),pole=new Vector3(),elbowAt=new Vector3(),lower=new Vector3();
  const lateral=new Vector3(),long=new Vector3(),forward=new Vector3(),frame=new Matrix4();
  const base=new Quaternion(),upperQ=new Quaternion(),lowerQ=new Quaternion(),bind=new Quaternion();
  const upperLength=limbs[0].elbow.position.length(),lowerLength=limbs[0].hand.position.length();
  const upperAngle=Math.atan2(Math.abs(limbs[0].elbow.position.x),-limbs[0].elbow.position.y);
  const lowerAngle=Math.atan2(Math.abs(limbs[0].hand.position.x),-limbs[0].hand.position.y);
  const rotation=new Euler();

  // Reconstruct both segment frames using the elbow flexion axis. A shortest
  // arc from the hanging arm flips as the hand goes past the head.
  function segment(q,direction,angle){
    long.copy(direction).normalize().negate();
    forward.crossVectors(lateral,long).normalize();
    frame.makeBasis(lateral,long,forward);
    q.setFromRotationMatrix(frame);
    q.multiply(bind.setFromEuler(rotation.set(0,0,angle)));
  }
  function reach(limb,x,y,z,high,relax){
    const {arm,elbow,hand,s}=limb;
    axis.set(s*x,y,z);
    const d=clamp(axis.length(),.13,upperLength+lowerLength-.003);
    axis.normalize();
    const along=(d*d+upperLength*upperLength-lowerLength*lowerLength)/(2*d);
    pole.set(s*.91,-.17,high);
    pole.addScaledVector(axis,-axis.dot(pole)).normalize();
    elbowAt.copy(axis).multiplyScalar(along)
      .addScaledVector(pole,sqrt(Math.max(0,upperLength*upperLength-along*along)));
    lower.copy(axis).multiplyScalar(d).sub(elbowAt);
    lateral.crossVectors(lower,elbowAt).normalize();
    segment(upperQ,elbowAt,-s*upperAngle);
    segment(lowerQ,lower,-s*lowerAngle);
    arm.quaternion.multiplyQuaternions(base,upperQ);
    elbow.quaternion.copy(upperQ).invert().multiply(lowerQ);
    hand.rotation.set(relax,-s*.48,-s*.12);
  }
  let stroke=0,effort=0,sprint=0,previous='';
  function update(dt,t,speed,mode){
    const diving=mode==='dive',target=smoothstep(speed,.07,2.05);
    if(mode!==previous){effort=target;sprint=0;previous=mode}
    effort=lerp(effort,target,1-exp(-dt*6.8));
    sprint=lerp(sprint,smoothstep(speed,2.3,5.7),1-exp(-dt*5));
    const rate=diving?1.86+1.06*effort+.59*sprint:2.45+2.64*effort+1.19*sprint;
    stroke=(stroke+dt*rate)%(2*cycle);
    const turn=sin(stroke),breath=sin(2.07*t);
    // Roll about the body's long axis. The shoulder on recovery rises,
    // the hip follows with smaller excursion, and only the breathing
    // stroke carries the face out of the water.
    const inhale=diving?0:effort*smoothstep(cos(stroke*.5-.725*PI),.86,.994);
    const roll=diving?.063*turn:-(.075+.42*effort)*turn;
    pivot.rotation.set(diving?1.483+.027*breath:.37+1.079*effort,0,0);
    pivot.position.y=diving?0:.043+.111*effort+.021*breath+.034*inhale;
    hips.rotation.set(0,roll*.39+.028*cos(stroke),0);
    torso.rotation.set(.046,roll*.31,0);
    chest.rotation.set(diving?-.074:-.077+.014*breath,roll*.3-.028*cos(stroke),.021*turn);
    neck.rotation.set(diving?-.35:-.21-.143*effort,.47*inhale-.38*roll,0);
    head.rotation.set(diving?-.23:-.13-.108*effort,.56*inhale-.43*roll,.114*inhale);
    base.copy(hips.quaternion).multiply(torso.quaternion).multiply(chest.quaternion).invert();
    for(const limb of limbs){
      const {s,leg,shin,foot,fingers,tips}=limb;
      const a=(stroke+(s>0?0:PI))%cycle;
      // Six-beat surface kick. Underwater the longer fins are driven
      // through one slower beat per side, with a yielding knee and ankle.
      const kick=(diving?stroke:3*stroke)+(s>0?0:PI);
      const beat=sin(kick),trailing=sin(kick-.74);
      const flex=diving?.18+.26*effort:.14+.12*effort;
      const tread=diving?0:1-effort;
      leg.rotation.set(-.113-flex*beat-tread*(.284+.264*sin(a)),s*.048,
        s*(.057+tread*(.218+.118*cos(a))));
      shin.rotation.set(.054+flex*(1-.83*trailing)+tread*(.42+.33*cos(a)),0,0);
      foot.rotation.set(1.13+.19*sin(kick-1.32)-.66*tread,s*.04,-s*(.037+.14*tread));
      if(diving){
        // A diver lets the fins do the work. Fold forearms just below
        // the regulator while hovering, then extend into a narrow glide.
        const glide=.57*effort+.43*sprint;
        reach(limb,lerp(-.115,-.07,glide)+.029*sin(a)*(1-glide),
          lerp(-.144,.516,glide),lerp(.31,.078,glide)+.021*breath,
          -.17-.24*glide,-.105*(1-glide));
      }else{
        const k=a*12/cycle,i=Math.floor(k),f=k-i;
        const idle=.23+.136*sin(2*a);
        reach(limb,lerp(idle,curve(i,f,0),effort),
          lerp(-.283+.055*sin(2*a+.7),curve(i,f,1),effort),
          lerp(.245+.095*cos(2*a),curve(i,f,2),effort),
          lerp(-.22,curve(i,f,3),effort),lerp(.165*cos(2*a),curve(i,f,4),effort));
      }
      fingers.rotation.set(0,0,-s*(diving?.38-.21*effort:.123+.052*cos(a)));
      tips.rotation.set(0,0,-s*(diving?.23:.099));
    }
    return stroke;
  }
  return {update,reset(){previous='';stroke=0}};
}
