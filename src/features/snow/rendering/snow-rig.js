import * as T from 'three';
import {
  createSnowSuit, legUpper, legLower, hipWidth, shoulder, shoulderY, upper, lower, soleDrop, soleFore,
} from './snow-rig-suit.js';
import { createSnowGear, soleHeight } from './snow-rig-gear.js';
import { snowBalance } from './snow-balance.js';

const { PI, sin, cos, abs, sqrt, max, min, atan2 } = Math;
const { lerp, clamp, smoothstep } = T.MathUtils;
const sat = n => clamp(n,0,1);
const plant = step => step <= .5 ? 0 : step >= 5.5 ? 1 : step/6;
const vec = () => new T.Vector3();
const quat = () => new T.Quaternion();

// Solve the elbow or knee on the circle formed by the two limb segments.
// The hint chooses the flexion plane, independently of where the body faces.
function limbSolver() {
  const joint = vec(), axis = vec(), normal = vec(), from = vec(), to = vec();
  function aim(part, start, end, orientation, length) {
    part.position.copy(start);
    from.set(0,1,0).applyQuaternion(orientation);
    to.subVectors(start,end);
    const distance = to.length();
    to.divideScalar(max(distance,.00001));
    part.quaternion.setFromUnitVectors(from,to).multiply(orientation);
    part.scale.y = distance / length;
  }
  return function solve(a, b, start, end, hint, faceA, faceB, l1, l2) {
    axis.subVectors(end,start);
    const distance = max(.0001,axis.length());
    axis.divideScalar(distance);
    const projection = clamp((l1*l1 - l2*l2 + distance*distance) / (2*distance),0,l1);
    normal.copy(hint).addScaledVector(axis,-hint.dot(axis));
    if (normal.lengthSq() < .00001) {
      normal.set(0,0,1).addScaledVector(axis,-axis.z);
      if (normal.lengthSq() < .00001) normal.set(1,0,0);
    }
    joint.copy(start).addScaledVector(axis,projection)
      .addScaledVector(normal.normalize(),sqrt(max(0,l1*l1-projection*projection)));
    aim(a,start,joint,faceA,l1);
    aim(b,joint,end,faceB,l2);
  };
}

export function createSnowRig({ scene, env }) {
  // In the rider's frame +Z is forward and +X is anatomical left. The group
  // absorbs world translation/yaw to avoid precision loss on the 4.8 km run.
  const group = new T.Group();
  group.name = '霁雪岭 · 主角与雪具';
  const suit = createSnowSuit(), gear = createSnowGear(group);
  group.add(suit.mesh);
  scene.add(group);
  const { hips, chest, head, limbs } = suit;
  const basis = new T.Matrix4(), euler = new T.Euler(), inverse = quat(), surface = quat();
  const local = quat(), ref = quat(), normal = vec(), hint = vec(), offset = vec();
  const anchor = vec(), goal = vec(), center = vec(), restore = vec(), direction = vec();
  const solve = limbSolver(), body = snowBalance();
  const foothold = vec(), release = vec(), startPosition = vec(), footRotation = quat();
  const plantedRotation = quat(), releaseRotation = quat();
  let planted = false, previousPhase = 0, endPush = 0, returning = 0;
  let fallenSide = 1, wasDown = false, disposed = false, clock = 0;
  function pose(bone, pitch, yaw, roll) {
    local.setFromEuler(euler.set(pitch,yaw,roll,'ZYX'));
    bone.quaternion.multiplyQuaternions(surface,local);
  }

  function bindFoot(foot, deck, binding) {
    foot.quaternion.multiplyQuaternions(deck.quaternion,binding.quaternion);
    foot.position.set(0,soleHeight+soleDrop,-soleFore).applyQuaternion(foot.quaternion);
    foot.position.add(offset.copy(binding.position).applyQuaternion(deck.quaternion)).add(deck.position);
  }

  function skatingStep(foot, state, front, dt) {
    const phase = state.polePhase || 0;
    const strap = gear.straps[front === 1 ? 1 : 0];
    if (phase > 0) {
      if (phase < previousPhase) planted = false;
      returning = 0;
      const contact = .26;
      if (phase < contact) {
        const swing = sat(phase/contact);
        const extend = smoothstep(swing,.09,1);
        const ground = goal.set(front*.28,soleDrop+.004,-.106).applyQuaternion(surface);
        foot.position.lerp(ground,extend).addScaledVector(normal,.16*sin(PI*swing)**2);
        foot.quaternion.slerp(surface,extend);
      } else {
        if (!planted) {
          // The pulse advances at 1.14 cycles/s. At higher speeds release
          // earlier to stay within a comfortable stride and recover the boot.
          endPush = contact+min(.46,.49*1.14/max(1,state.speed+.36));
          release.set(front*.28,soleDrop+.004,-.106).applyQuaternion(surface);
          foothold.copy(release).applyQuaternion(group.quaternion).add(group.position);
          releaseRotation.copy(surface);
          plantedRotation.multiplyQuaternions(group.quaternion,surface);
          planted = true;
        }
        if (phase <= endPush) {
          release.copy(foothold).sub(group.position).applyQuaternion(inverse);
          releaseRotation.multiplyQuaternions(inverse,plantedRotation);
          foot.position.copy(release);
          foot.quaternion.copy(releaseRotation);
        } else {
          const swing = sat((phase-endPush)/(1-endPush));
          const retract = smoothstep(swing,.14,.94);
          foot.position.lerp(release,1-retract).addScaledVector(normal,.176*sin(PI*swing)**2);
          foot.quaternion.slerp(releaseRotation,1-retract);
        }
      }
      startPosition.copy(foot.position);
      footRotation.copy(foot.quaternion);
    } else {
      if (previousPhase > 0) returning = 1;
      planted = false;
      if (returning > 0 && state.grounded && !state.fallen && state.pose === 'ski') {
        // Let a released key or the speed cut-off finish the return stroke.
        returning = max(0,returning-dt/.19);
        const t = smoothstep(returning,0,1);
        foot.position.lerp(startPosition,t).addScaledVector(normal,.094*sin(PI*t));
        foot.quaternion.slerp(footRotation,t);
        strap.morphTargetInfluences[0] = smoothstep(returning,0,.28);
      } else returning = 0;
    }
    previousPhase = phase;
  }

  // Each planted sole is stationary in the moving cabin. Reconstruct the
  // foothold in cabin coordinates, then express it in the turning seat frame.
  // Traversing the same steps in reverse also handles disembarking.
  function cabinStep(foot, s, seat, floor) {
    const { walk = 0, blend, yaw } = seat;
    const phase = 6*walk, odd = s > 0 ? 0 : 1;
    const start = 2*Math.floor((phase-odd)/2)+odd;
    const stride = sat(phase-start), swing = smoothstep(stride,0,1);
    const at = lerp(plant(start-.5),plant(start+1.5),swing);
    const bearing = Math.sign(yaw) * (1-at)*PI*.5;
    const dx = (walk-at)*1.697 - s*.136*cos(bearing);
    const dz = (at-walk)*.308 - s*.136*sin(bearing);
    const lift = sin(PI*stride)**2;
    foot.position.set(-dx*cos(yaw)-dz*sin(yaw),floor+soleDrop+.083*lift,
      dx*sin(yaw)-dz*cos(yaw)+.015+.414*blend);
    foot.rotation.set(.15*lift*sin(2*PI*stride),yaw-bearing+s*.083,0,'YXZ');
  }

  function rideEquipment(single, front, seat, time) {
    const { blend, clearance = 2 } = seat;
    const cabin = seat.kind === 'cabin', free = sat(clearance / 1.2) * blend;
    const walk = cabin ? seat.walk ?? 0 : 0;
    const floor = -.91 + .37 * blend - .028 * sin(4*PI*walk) ** 2;
    for (let i = 0; i < 2; i++) {
      const { s, foot } = limbs[i];
      const swing = sin(time*1.68 + s*.84) * free;
      if (cabin) {
        cabinStep(foot,s,seat,floor);
      } else if (single && s !== front) {
        // The free foot on the chair stays above the hanging board's tail.
        foot.position.set(s*.145, floor+soleDrop+.105, .015+blend*.385);
        foot.rotation.set(.12*free,s*.095,0,'YXZ');
      } else if (single) {
        const board = gear.board;
        board.rotation.set(-(.72+.037*swing)*free,front*1.19,0,'YXZ');
        board.position.set(s*.157,floor,.055+.429*blend).sub(
          offset.copy(gear.straps[i].position).applyQuaternion(board.quaternion));
        gear.bend(board);
        bindFoot(foot,board,gear.straps[i]);
      } else {
        const ski = gear.skis[i];
        ski.rotation.set(-.074*free+.037*swing,-s*.032*blend,0,'YXZ');
        ski.position.set(s*.151,floor,.119+.44*blend+.045*swing);
        gear.bend(ski);
        bindFoot(foot,ski,gear.clamps[i]);
      }
    }
  }

  function ride(seat, single, front, time) {
    const { position, right, up, forward, blend, bar, kind } = seat;
    group.position.copy(position);
    if (right && up && forward) {
      group.quaternion.setFromRotationMatrix(basis.makeBasis(offset.copy(right).negate(),up,forward));
    } else group.rotation.set(0,PI-seat.yaw,0);
    surface.identity();
    rideEquipment(single,front,seat,time);
    hips.position.set(0,0,0);
    hips.quaternion.identity();
    chest.rotation.set(.102+.117*blend+.007*sin(time*2),.033*sin(.87*time),0,'YXZ');
    head.rotation.set(.132+.086*sin(time*.73),.34*sin(time*.45)+.086*sin(time*1.42),0,'YXZ');
    torso();
    for (let i = 0; i < 2; i++) {
      const limb = limbs[i], { s, hand } = limb;
      const clasp = kind === 'chair' ? smoothstep(bar,.76,1) : 0;
      const walking = sin((seat.walk ?? 0)*6*PI);
      // Hands rest on the thighs until the restraint comes within reach.
      goal.set(s*lerp(.295,.161,blend),lerp(-.06,.114,blend),lerp(.14-.104*s*walking,.299,blend));
      goal.lerp(offset.set(s*.22,.247,.412),clasp);
      hand.rotation.set(-.46*blend,s*.19,-s*1.51*clasp,'YXZ');
      arm(limb,goal);
      const pole = gear.poles[i];
      pole.position.copy(hand.position).add(offset.set(s*.038,-.005,.005));
      pole.rotation.set(-.61-.71*blend,0,s*.021,'YXZ');
    }
    legs(0);
  }

  function snowEquipment(state, single, yaw, front, dt) {
    group.position.set(state.x,state.y,state.z);
    group.rotation.set(0,PI-yaw,0);
    inverse.copy(group.quaternion).invert();
    let pitch = 0, bank = 0;
    const count = single ? 1 : 2;
    for (let i = 0; i < count; i++) {
      const blade = state.boards[i], deck = single ? gear.board : gear.skis[i];
      deck.position.set(blade.x,blade.y,blade.z).sub(group.position).applyQuaternion(inverse);
      deck.rotation.set(blade.slope,yaw-blade.yaw,blade.edge,'YXZ');
      gear.bend(deck,blade);
      pitch += blade.slope / count;
      bank += blade.edge / count;
    }
    // Blade roll already contains the terrain bank. Remove only the athlete's
    // edging, then use the resulting tangent frame for the entire pose.
    bank -= (state.grounded ? 1 : .35) * state.edge;
    surface.setFromEuler(euler.set(pitch,0,bank,'YXZ'));
    normal.set(0,1,0).applyQuaternion(surface);
    for (let i = 0; i < 2; i++) {
      const { foot, s } = limbs[i];
      if (!single) bindFoot(foot,gear.skis[i],gear.clamps[i]);
      else {
        bindFoot(foot,gear.board,gear.straps[i]);
        if (s !== front) skatingStep(foot,state,front,dt);
      }
    }
  }

  function torso() {
    chest.position.set(0,.079,0).applyQuaternion(hips.quaternion).add(hips.position);
    chest.position.add(offset.set(0,.161,0).applyQuaternion(chest.quaternion));
    head.position.set(0,.341,.025).applyQuaternion(chest.quaternion).add(chest.position);
    head.position.add(offset.set(0,.034,0).applyQuaternion(head.quaternion));
  }

  function legs(fall) {
    for (const { s, thigh, shin, foot } of limbs) {
      anchor.set(s*hipWidth,0,0).applyQuaternion(hips.quaternion).add(hips.position);
      ref.copy(hips.quaternion).slerp(foot.quaternion,.69);
      hint.set(s*.083,0,1).applyQuaternion(ref);
      hint.lerp(offset.set(s*.23,1,.32).applyQuaternion(surface),fall);
      solve(thigh,shin,anchor,foot.position,hint,ref,foot.quaternion,legUpper,legLower);
    }
  }

  function arm({ s, arm, fore, hand }, grip, racing = 0) {
    anchor.set(s*shoulder,shoulderY-.24,0).applyQuaternion(chest.quaternion).add(chest.position);
    hand.position.subVectors(grip,anchor).clampLength(.18,upper+lower-.008).add(anchor);
    hint.set(s*.68,-.47,-.91).applyQuaternion(chest.quaternion);
    // With the back low, direct the elbows towards the knees in slope space.
    if (racing) hint.lerp(direction.set(s*.19,-.94,-.44).applyQuaternion(surface),racing);
    solve(arm,fore,anchor,hand.position,hint,chest.quaternion,chest.quaternion,upper,lower);
  }

  // Pull the pelvis into the intersection of the two leg-reach spheres.
  // In a hard turn the long outside leg limits travel, the inside knee folds.
  function limitReach() {
    for (let pass = 0; pass < 2; pass++) for (const { s, foot } of limbs) {
      offset.set(s*hipWidth,0,0).applyQuaternion(hips.quaternion).add(hips.position).sub(foot.position);
      const d = offset.length();
      if (d > legUpper+legLower-.006) hips.position.addScaledVector(offset,(legUpper+legLower-.006-d)/d);
    }
  }

  function poleAxis(pole, hand, s, speed, fall, thrust, air, tuck, racing) {
    pole.position.copy(hand.position);
    const h = max(0,hand.position.dot(normal)-.009);
    const raised = max(.21*speed*(1-thrust),.29*air,.76*tuck,.79*racing) * (1-fall);
    const down = clamp((h - raised)/1.158,.025,.99);
    const back = sqrt(1-down*down);
    direction.set(-s*(.29-.092*racing)*back,down,(.957+.023*racing)*back).normalize().applyQuaternion(surface);
    pole.quaternion.setFromUnitVectors(offset.set(0,1,0),direction);
    hand.quaternion.copy(pole.quaternion);
  }

  function ski(state, single, front, time, dt) {
    const left = state.boards[0], right = single ? left : state.boards[1];
    const yaw = single ? left.yaw : atan2(sin(left.yaw)+sin(right.yaw),cos(left.yaw)+cos(right.yaw));
    snowEquipment(state,single,yaw,front,dt);
    const moving = smoothstep(state.speed,.12,6.5), speed = sat(state.speed/22);
    const air = state.grounded ? 0 : smoothstep(state.airTime,0,.19) * sat(.24+(state.clearance ?? .3)/.32);
    const phase = state.polePhase || 0, push = state.pole || 0;
    const takeoff = (state.takeoff || 0)*smoothstep(state.airTime,0,.058), press = state.charge || 0;
    const tuck = state.tuck || 0, brake = state.brake || 0, drive = state.drive || 0;
    const impact = state.impact || 0, shake = state.unstable || 0;
    const skate = single ? sin(PI*phase) : 0;
    const skid = clamp(state.skidAngle || 0,-1.4,1.4);
    const turn = clamp(state.lean,-1,1);
    const motion = body.sample(state,dt,turn,single);
    const lean = clamp(motion.transfer,-.98,.98);
    const toe = single ? front*lean : 0, heel = max(0,-toe);
    const stanceYaw = single ? -front*(1.345-.085*heel)+.079*skid : .18*skid-.055*motion.lead;
    const breathing = sin(time*2.13);
    const bounce = .003*breathing-.012*abs(motion.brace)-.023*motion.retract;
    const f = state.fallen ? state.fallTime : 0;
    if (state.fallen && !wasDown) fallenSide = Math.sign(lean || state.edge || 1);
    wasDown = state.fallen;
    const fall = smoothstep(f,0,.49)*(1-smoothstep(f,1.71,2.8));
    const getUp = smoothstep(f,1.65,2.29)*(1-smoothstep(f,2.3,2.8));
    const collapse = .32*sin(PI*smoothstep(f,0,.52));
    // Follow speed through the black run and its run-out. The measured blade
    // pitch controls how far the upper back may fold on the steepest pitch.
    const fast = state.lane !== 'black' && state.plan?.black === false ? 0 : smoothstep(state.speed,25,100/3);
    const steep = smoothstep(.5*(left.slope+right.slope),.47,.855);
    const recover = max(state.takeoff || 0,air,impact,fall,getUp);
    const balance = max(brake,-drive,.81*abs(turn),.57*abs(state.edge),abs(skid),shake);
    const low = fast*(1-smoothstep(recover,.02,.71))*(1-smoothstep(balance,.08,.96));
    const racing = low*(1-smoothstep(press,.06,.87));
    // As the arms open for a jump, the legs keep loading from the current
    // tuck. Shift and landing compression retain their full range.
    // Tuck after take-off. Open the legs before touching down, then absorb
    // the measured impact instead of holding a crouch through the landing.
    const compression = sat(state.crouch+.167*moving+.083*press+.13*impact+.31*air
      +.4*getUp+collapse-takeoff*.34-.26*motion.settle+.11*heel);
    const bend = compression + low*max(0,.667+.04*steep+.077*tuck+.145*press-compression);
    const gripTuck = (tuck + .89*racing*(1-tuck))*(1-.81*air)*(1-.54*abs(lean));
    const length = .832-.32*bend-.025*abs(turn)-.025*push+bounce;
    const load = (left.front+right.front-left.rear-right.rear) / max(.45,left.pressure+right.pressure);
    const shift = (single ? .097*drive-.064*brake+.085*skate : -.046-.192*bend+.046*drive-.037*brake)
      + .043*clamp(load||0,-1,1)-.042*motion.brace+.022*motion.plant;
    center.copy(limbs[0].foot.position).lerp(limbs[1].foot.position,.5);
    // A snowboarder sits back over the heels, but drives the shins into
    // the bindings on the toe edge. Reversing the front boot mirrors both.
    const seatBack = single ? front*(.078*bend+.062*heel-.042*max(0,toe)) : 0;
    offset.set(-sin(lean)*length+seatBack,cos(lean)*length,shift);
    offset.y -= (single ? .017 : 0) + .011*shake;
    hips.position.copy(offset).applyQuaternion(surface).add(center);
    hips.position.lerp(restore.set(-fallenSide*.34,.154,-.527).applyQuaternion(surface),fall);
    const hipRoll = single ? .39*lean : .13*lean-.084*motion.load;
    pose(hips,lerp(.07+.076*bend,-.61,fall),stanceYaw,lerp(hipRoll,fallenSide*.55,fall));
    limitReach();
    const yawTorso = single ? -front*(.978-.172*moving-.107*racing)+.27*skid-.14*motion.lead
      : .48*skid-.127*motion.lead+.052*motion.load;
    const pitch = .5*(left.slope+right.slope);
    const fold = clamp((single ? .156+.29*bend+.087*heel : .139+.225*moving+.294*bend+.318*tuck)
      +.105*press+.128*motion.plant+.053*drive+.009*breathing-.11*takeoff
      +.073*motion.brace-.14*max(0,pitch)
      +racing*(single ? .245+.048*tuck-.046*steep : .282*(1-tuck)-.069*steep),
      -.04,max(.36,1.49-pitch));
    const shoulderRoll = (single?.42:.34)*motion.upper-.107*motion.load+.04*shake*sin(time*9);
    pose(chest,lerp(fold,single ? -.48 : -.972,fall),lerp(yawTorso,-fallenSide*.27,fall),
      lerp(shoulderRoll,fallenSide*1.03,fall));
    const gaze = (single ? -.143*front : 0)+.77*skid-.34*motion.lead+(1-moving)*.121*sin(.87*time);
    const look = yawTorso + clamp(gaze-yawTorso,-1.17,1.17);
    const chin = .076+.081*speed+.045*tuck-.255*pitch+.11*motion.settle-.049*racing;
    pose(head,lerp(chin,-.244,fall),lerp(look,-fallenSide*.32,fall),
      lerp(.105*motion.upper,fallenSide*.91,fall));
    torso();
    legs(fall);
    for (let i = 0; i < 2; i++) {
      const limb = limbs[i], { s, hand } = limb;
      const inside = -s*lean, pressure = s*motion.load;
      const rear = -s*front, swing = sin(phase*2*PI)*(1-smoothstep(state.speed,4.1,5.3));
      if (single) {
        goal.set(s*(.353+.147*moving+.125*air+.057*shake-.046*tuck+.057*motion.retract),
          -.494+.166*moving+.183*air-.114*inside+.077*rear*skate+.102*shake*sin(time*12+s),
          .106+.107*moving+.088*toe-.087*rear-.133*rear*skate-.11*rear*motion.lead);
        // Keep the leading glove ahead of the front knee and let the rear
        // arm trail the hip. Mirroring the stance also swaps those roles.
        if (racing) goal.lerp(restore.set(s*(.321-.034*tuck),-.27-.038*rear,.192-.131*rear),racing);
      } else {
        goal.set(s*(.354+.078*moving+.098*air+.059*abs(turn)+.048*motion.retract),
          -.342+.067*moving+.114*air-.119*inside-.114*motion.plant+.034*pressure,
          .23+.142*moving+.178*swing+.076*inside-.109*motion.plant+.043*motion.brace);
      }
      // Keep free hands forward in the snow frame, even as the chest
      // folds into the turn. A shoulder-relative reach would put the
      // skier's hands behind the knees under a strong forward hinge.
      if (single) goal.applyQuaternion(chest.quaternion);
      else goal.applyQuaternion(surface);
      goal.add(chest.position);
      goal.add(offset.set(0,shoulderY-.24,0).applyQuaternion(chest.quaternion));
      if (!single && gripTuck > 0) {
        // Fold the elbows under the rib cage while the grips stay in front
        // of the goggles. The shafts stream nearly parallel to the snow.
        restore.set(s*.134,-.047+.093*s*turn,.403).applyQuaternion(surface)
          .add(chest.position).add(offset);
        goal.lerp(restore,gripTuck);
      }
      // The near hand braces on the snow as the shoulder rolls down. Both
      // hands can then support the transition back through a deep crouch.
      restore.set(-fallenSide*.596+.303*s,.073,-.701+.113*s).applyQuaternion(surface);
      goal.lerp(restore,fall);
      goal.lerp(restore.set(s*.392,.106,-.087).applyQuaternion(surface),getUp*.72);
      const height = goal.dot(normal);
      if (height < .066) goal.addScaledVector(normal,.066-height);
      arm(limb,goal,single ? .54*racing : racing);
      if (single) hand.quaternion.copy(limb.fore.quaternion);
      else poleAxis(gear.poles[i],hand,s,moving,fall,push,air,tuck,racing);
    }
  }

  function update(dt, state, seat = null) {
    if (disposed) return;
    clock += dt;
    const time = env?.time ?? clock;
    const single = state.board === 'snowboard', front = state.foot === -1 ? -1 : 1;
    const phase = state.polePhase || 0;
    const released = seat ? 1 : smoothstep(phase,0,.074)*(1-smoothstep(phase,.93,1));
    if (!single || seat || (dt === 0 && state.pose === 'ready')) {
      planted = false;
      previousPhase = returning = 0;
    }
    gear.configure(single,front,seat?.kind === 'cabin',released);
    if (seat) {body.reset();ride(seat,single,front,time)}
    else ski(state,single,front,time,dt);
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    group.removeFromParent();
    gear.dispose();
    suit.dispose();
  }
  return { group, update, dispose, body:suit.mesh, gear };
}
