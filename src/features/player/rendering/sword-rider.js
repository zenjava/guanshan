import {Quaternion, Euler, MathUtils} from 'three';

const {sin,cos,atan2,acos,hypot,abs,exp} = Math;
const {clamp,lerp,smoothstep} = MathUtils;
const follow=(a,b,rate,dt)=>lerp(a,b,1-exp(-rate*dt));

// A staggered stance on a narrow blade. Targets are in blade coordinates,
// independent of the rider's centre of mass and upper-body counterrotation.
export function swordRider({hips,torso,chest,head,neck,limbs,bag,tails},ankleY){
  const thigh=new Quaternion(),inverse=new Quaternion(),angles=new Euler();
  const upper=limbs[0].shin.position.length(),lower=limbs[0].foot.position.length();
  let previousSpeed=0,previousYaw=0,previousRoll=0;
  let accel=0,turn=0,rollRate=0,drive=0,brace=0,lean=0,weight=0;

  function plant({s,leg,shin,foot}){
    // Solve the knee in the direction of the toes. Rotating the pelvis
    // must not rotate the soles or change the length of either leg.
    const step=s>0?.209:-.293, toe=s>0?.052:-.181;
    const dx=s*.036-hips.position.x-leg.position.x*cos(hips.rotation.y);
    const dz=step-hips.position.z+leg.position.x*sin(hips.rotation.y);
    const x=dx*cos(toe)-dz*sin(toe),z=dz*cos(toe)+dx*sin(toe);
    const down=hips.position.y-ankleY,vertical=hypot(down,x);
    const distance=Math.min(upper+lower-.0001,hypot(vertical,z));
    const bend=acos(clamp((distance*distance-upper*upper-lower*lower)/(2*upper*lower),-1,1));
    const swing=-atan2(z,vertical)-atan2(lower*sin(bend),upper+lower*cos(bend));
    const tilt=atan2(x,down);
    thigh.setFromEuler(angles.set(swing,toe,tilt,'YZX'));
    leg.quaternion.copy(inverse).multiply(thigh);
    shin.rotation.set(bend,0,0);
    foot.rotation.set(-swing-bend,0,-tilt,'XZY');
  }

  return function balance(dt,time,yaw,bank,pitch,speed,wind){
    // Start/rejoin with the current speed as baseline. A restored view must
    // not produce a fake acceleration, braking impulse or turn at ±π.
    if(dt<=0){
      previousSpeed=speed;previousYaw=yaw;previousRoll=bank;
      turn=accel=rollRate=0;
      weight=0;drive=smoothstep(speed,0,22);brace=lean=0;
    }
    const h=clamp(dt,0,.12),step=Math.max(dt,1/120);
    accel=follow(accel,clamp((speed-previousSpeed)/(step*14),-1,1),8,h);
    turn=follow(turn,clamp(atan2(sin(yaw-previousYaw),cos(yaw-previousYaw))/step,-1.9,1.9),10,h);
    rollRate=follow(rollRate,clamp((bank-previousRoll)/step,-2,2),10,h);
    previousSpeed=speed;previousYaw=yaw;previousRoll=bank;
    const glide=smoothstep(speed,0,14),dash=smoothstep(speed,24,160);
    const breath=sin(time*2.14),sideWind=clamp(wind.x*cos(yaw)-wind.z*sin(yaw),-7,7);
    drive=follow(drive,.64*glide+.36*dash,6,h);
    brace=follow(brace,clamp(.33*abs(accel)+.95*abs(bank)+.14*abs(turn)+.49*abs(pitch),0,1),12,h);
    lean=follow(lean,.105+.27*drive+.105*accel+.16*pitch+.04*brace,8,h);
    weight=follow(weight,.027*accel-.026*drive-.043*pitch,8,h);

    // Loading the front knee on launch and the rear knee under braking
    // leaves room for the spine to carry the heavier backpack forward.
    const sway=clamp(.053*bank-.009*turn+.002*breath-.0015*sideWind,-.043,.043);
    hips.position.set(sway,.842-.061*drive-.074*brace+.0035*breath,-.039+weight);
    hips.rotation.set(0,-.245-.073*drive+.052*turn,0);
    inverse.copy(hips.quaternion).invert();
    torso.rotation.set(.76*lean,.092+.045*turn,-.34*bank);
    chest.rotation.set(.24*lean+.012*breath,-.041+.087*turn+.092*drive,
      -.21*bank-.036*rollRate-.006*sideWind);
    // Gaze leads the turn. Cancel most of the board's roll and the
    // forward fold at the neck so the eyes keep looking down the line.
    neck.rotation.set(-.62*lean+.45*pitch,.11+.057*turn,-.18*bank);
    head.rotation.set(-.32*lean+.34*pitch,.079+.11*turn+.021*sin(time*1.39),-.13*bank);
    bag.rotation.set(.086*drive-.06*accel+.008*breath,0,.053*rollRate+.006*sideWind);
    tails.rotation.set(.105+drive*(.31+.072*sin(time*15)),.037*sideWind,
      (.021+.054*drive)*cos(time*11)+.06*rollRate);
    for(const limb of limbs){
      const {s,arm,elbow,hand,shadow,fingers,tips}=limb;
      shadow.visible=false;
      plant(limb);
      // The front arm reaches into the line, the rear arm trims balance.
      // Elbows give first during a bank, wrists follow the changing load.
      const reach=s>0,trim=clamp(-s*(bank+.19*rollRate),-.52,.52);
      const open=clamp((reach?.36:.44)+.18*brace+.12*glide-.18*dash+.53*trim,.18,.96);
      arm.rotation.set((reach?-.23-.35*drive:.27+.29*drive)-.51*lean+.083*accel+.019*breath,
        -s*(.18+.128*drive)+.078*turn,s*open,'YXZ');
      elbow.rotation.set(reach?-.75-.26*brace+.3*drive:-.43-.23*brace,0,-s*.042);
      hand.rotation.set(.056+.09*accel,-s*(reach?.76:.41),-s*(.11+.17*trim));
      fingers.rotation.set(0,0,-s*(.31-.14*drive+.092*brace));
      tips.rotation.set(0,0,-s*(.205-.083*drive+.06*brace));
    }
  };
}
