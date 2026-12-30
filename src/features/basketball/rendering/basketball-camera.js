import { Box3, Matrix4, Quaternion, Vector3, MathUtils } from 'three';
import { cameraHandoff } from '../../player/rendering/camera-handoff.js';
import { courtLayout, courtToWorld } from '../domain/court-layout.js';

const {clamp, lerp, degToRad, radToDeg, smoothstep} = MathUtils;
const hoop = courtLayout.hoops.plusX, rim = hoop.center;
const up = new Vector3(0, 1, 0);
const ahead = new Vector3(0, 0, -1);
const ease = (dt, period) => 1 - Math.exp(-dt/period);
const overlap = new Vector3();

// Conservative local bounds around the white boards, posts, trusses and
// neighboring roofs. The net and the empty space inside the hoop stay clear.
function makeBounds() {
  const bounds = [];
  function add(x, y, z, w, h, d) {
    bounds.push(new Box3().setFromCenterAndSize(new Vector3(x,y,z), new Vector3(w,h,d)));
  }
  for (const end of Object.values(courtLayout.hoops)) {
    bounds.push(new Box3().setFromCenterAndSize(end.boardCenter, end.boardSize));
    const {sign, center} = end;
    add(center.x+sign*3.245, .117, 0, 1.46, .256, 1.039);
    add(center.x+sign*3.01, 1.698, 0, .245, 3.08, .241);
    add(center.x+sign*1.78, 3.20, 0, 2.59, 1.38, .7);
  }
  add(15.63, 3.7, 18.63, 34, 8.6, 12.5);
  add(-24.53, 2.55, 21.28, 23.4, 6.5, 13.4);
  add(7, 8.1, 51.28, 38, 9.8, 12.4);
  return bounds;
}
const bounds = makeBounds();
const axes = ['x','y','z'];
function obstructed(a, b, radius = 0) {
  // Slab intersection on the finite segment only. A wall beyond the point
  // being framed is scenery, not an occluder.
  overlap.subVectors(b,a);
  for (const box of bounds) {
    let low = 0, high = 1;
    for (const k of axes) {
      const min = box.min[k]-radius-a[k], max = box.max[k]+radius-a[k];
      if (Math.abs(overlap[k]) < 1e-8) {
        if (min > 0 || max < 0) { high = -1; break; }
      } else {
        const u = min / overlap[k], v = max / overlap[k];
        low = Math.max(low, Math.min(u,v));
        high = Math.min(high, Math.max(u,v));
        if (low > high) break;
      }
    }
    if (low <= high) return true;
  }
  return false;
}
function bodyBlocks(eye, target, actor) {
  if (!actor) return false;
  const root = actor.root;
  const dx = target.x-eye.x, dz = target.z-eye.z;
  const h = dx*dx+dz*dz;
  if (h < .0001) return false;
  const t = ((root.x-eye.x)*dx + (root.z-eye.z)*dz)/h;
  if (t <= 0 || t >= 1) return false;
  const x = eye.x+t*dx-root.x, z = eye.z+t*dz-root.z;
  const y = lerp(eye.y,target.y,t)-root.y;
  return x*x+z*z < .25*.25 && y > .08 && y < 1.79;
}

/**
 * Camera parameters and all samples are in the court's local frame until
 * commit. The renderer still owns a single world-space PerspectiveCamera.
 * Insets are CSS pixels, independent of the renderer's pixel ratio.
 */
export function createBasketballCamera(camera) {
  const desired = new Vector3(), look = new Vector3(), eye = new Vector3(), aim = new Vector3();
  const forward = new Vector3(), right = new Vector3(), vertical = new Vector3();
  const tmp = new Vector3(), lead = new Vector3(), priorEye = new Vector3();
  const target = new Vector3(), angles = new Matrix4();
  const pivot = {position:new Vector3(), quaternion:new Quaternion(), fov:48};
  const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const handoff = reducedMotion ? cameraHandoff(pivot) : null;
  const points = Array.from({length: 24}, () => ({p: new Vector3(), radius:0}));
  let count = 0, view = '', lens = '', hasOffset = false, lastPossession, lastMatch, lastTick;
  let liveView = null;
  let blocked = 0, clear = 0, avoidance = 0, shoulder = -1, avoidSign = -1;
  let distance = 0, fov = 48, steady = 0;
  let introX = 0, introY = 0, introTime = 0;

  function point(x, y, z, radius) {
    const entry = points[count++];
    entry.p.set(x,y,z);
    entry.radius = radius;
  }
  function body(pose, full, includeHands, bothHands = false) {
    if (!pose) return;
    const p = pose.root;
    // Fixed vertical envelope keeps dribbling and gait out of the camera.
    point(p.x, full ? .1 : .92, p.z, full ? .32 : .23);
    point(p.x, Math.max(1.87, p.y+1.79), p.z, .21);
    if (bothHands) {
      // Reserve clearance for a jump before the hands start moving. A swipe
      // can come from either side, independently of the dribbler's hand.
      point(p.x,2.55,p.z,.26);
      const left = pose.leftHand, right = pose.rightHand;
      if (left) point(left.x,left.y,left.z,.16);
      if (right) point(right.x,right.y,right.z,.16);
    } else if (includeHands) {
      const hand = pose.activeHand === 'L' ? pose.leftHand : pose.rightHand;
      if (hand) point(hand.x,hand.y,hand.z,.15);
      if (pose.phase === 'hold' || pose.phase === 'jump' || pose.phase === 'stand')
        point(p.x, 2.55, p.z, .26);
    }
  }
  function courtside(night, freeWidth, freeHeight, height) {
    // Standing at the near corner of the painted key gives the upright and
    // the lane different vanishing lines. The grey hall starts just to the
    // right of the backboard. Lower the eye a little after dark for more sky.
    desired.set(rim.x-5.85, 1.55-.17*night, -2.92);
    look.set(hoop.boardCenter.x, 2.16+.32*night, .76);
    // Compose for the unobscured rectangle only. On phones the lower part
    // of the full drawing buffer is behind the choices, not part of the shot.
    const focalLength = Math.min(freeHeight/.91, freeWidth/.83);
    return Math.min(128, 2*radToDeg(Math.atan(height/(2*focalLength))));
  }
  function live(state, ball, poses, owner, other, dt, snap, reduced) {
    const root = owner.root;
    const defending = state.attacker === 'ai' && !!other;
    const reason = state.lastResult?.reason ?? state.resultReason;
    const deflected = reason === 'blocked' || reason === 'stolen';
    const contactTick = state.lastResult?.tick ?? state.resultTick ?? state.tick;
    const loose = deflected ? smoothstep(state.tick-contactTick, 0, 22) : 0;
    lead.copy(owner.velocity).setY(0).multiplyScalar(.12).clampLength(0,.65);
    const x = root.x+lead.x, z = root.z+lead.z;
    const releaseTick = state.releaseTick ?? state.lastShot?.releaseTick ?? ball.releaseTick;
    const airborne = state.phase === 'flight' || (state.phase === 'dead' && releaseTick != null);
    const age = (state.tick-(releaseTick ?? state.tick))/120;
    const follow = airborne ? smoothstep(age, 0, .25)*(1-loose) : 0;
    const otherX = other?.root.x ?? x;
    const rear = Math.min(x,otherX);
    desired.set(rear-6, 4.10, z+.55*shoulder);
    look.set(lerp(x, rim.x, 1/3), 1.45, z*2/3);
    if (defending) {
      // A fixed shoulder for the entire possession exposes the player on
      // the far side of the dribbler. Lift smoothly at close range. Track
      // the pair's planted positions, ignoring hand changes and jump height.
      const p = other.root;
      const gap = Math.hypot(root.x-p.x,root.z-p.z);
      const pressure = reduced ? 1 : 1-smoothstep(gap,.95,3.4);
      const centerX = lerp(root.x,p.x,.45), centerZ = lerp(root.z,p.z,.45);
      desired.set(Math.min(root.x,p.x)-5.55, 5.45+.8*pressure, centerZ+2.4*shoulder);
      look.set(lerp(centerX,rim.x,.27),1.55,centerZ*.73);
    } else if (other) {
      // The player may retreat well behind the attacker during a contest.
      desired.z = lerp(desired.z, other.root.z, .24);
      look.z = lerp(look.z, other.root.z, .22);
    }
    if (follow && !reduced) {
      lead.copy(ball.v).multiplyScalar(.08).clampLength(0,.5);
      tmp.copy(ball.p).add(lead).lerp(rim,.5);
      const weight = defending ? follow*.27 : follow;
      look.lerp(tmp,weight);
      desired.y += .65*weight;
    }
    if (loose && !reduced) {
      // A tipped ball flies away from the usual shot target. Ease into
      // its outgoing path while keeping both landing spots in the frame.
      // Predict sideways motion only. Predicting through the floor would
      // make a bounce reverse the vertical framing in one simulation step.
      lead.copy(ball.v).setY(0).multiplyScalar(.10).clampLength(0,.5);
      tmp.copy(ball.p).addScaledVector(lead,loose);
      point(tmp.x,tmp.y,tmp.z,.14);
      look.lerp(tmp,.38*loose);
    }
    const contest = defending || deflected;
    const occluded = !contest && (bodyBlocks(desired,ball.p,other) || bodyBlocks(desired,rim,other)
      || (airborne && bodyBlocks(desired,ball.p,owner)));
    blocked = occluded ? blocked+dt : 0;
    clear = occluded ? 0 : clear+dt;
    if (blocked > .12 && !avoidance) {
      avoidSign = other && other.root.z < ball.p.z ? 1 : -1;
      avoidance = 1;
    } else if (clear > .3) avoidance = 0;
    if (avoidance) {
      desired.y += 1.25;
      desired.z += avoidSign*1.05;
    }
    if (reduced && !defending) {
      desired.set(Math.min(rear-6, -1), 6, z*.36);
      look.set(7, 1.65, z*.36);
    }
    const maxTurn = Math.max(0, look.x-desired.x)*Math.tan(degToRad(15));
    // Near a sideline sacrifice lateral offset before sacrificing the
    // centered view of the pair. W stays up-court and D stays screen-right.
    if (defending) desired.z = clamp(desired.z, look.z-maxTurn, look.z+maxTurn);
    else look.z = clamp(look.z, desired.z-maxTurn, desired.z+maxTurn);
    body(poses.player, contest || follow < .75, true, contest);
    body(poses.ai, contest || follow < .75, true, contest);
    if (!airborne) {
      point(root.x,.34,root.z-.6,.28);
      point(root.x,.34,root.z+.6,.28);
    }
    if (snap) {
      eye.copy(desired);
      aim.copy(look);
    } else {
      // The same damping on the eye and target preserves the heading
      // bound when the two players slide laterally in opposite directions.
      const damping = ease(dt,.14);
      eye.lerp(desired,damping);
      aim.lerp(look,defending ? damping : ease(dt,.10));
    }
  }

  // Each anchor is bounded by a small sphere. Solve for the distance along
  // the optical axis and the minimum tangent required by the available frame.
  function fit(pos, halfWidth, halfHeight, tangent) {
    let retreat = 0, required = 0;
    for (let i = 0; i < count; i++) {
      const {p, radius} = points[i];
      tmp.subVectors(p,pos);
      const depth = tmp.dot(forward)-radius;
      const x = (Math.abs(tmp.dot(right))+radius)/halfWidth;
      const y = (Math.abs(tmp.dot(vertical))+radius)/halfHeight;
      const extent = Math.max(x,y);
      retreat = Math.max(retreat, extent/tangent-depth);
      required = Math.max(required, extent/Math.max(.01, depth));
    }
    return {retreat, required};
  }
  function frameBasis() {
    forward.copy(ahead).applyQuaternion(pivot.quaternion);
    right.crossVectors(forward,up).normalize();
    vertical.crossVectors(right,forward).normalize();
  }
  function fitView(aspect, horizontal, verticalSpace, seconds, snap, close) {
    const maxFov = aspect < 1 ? 76 : 68;
    const preferred = Math.tan(degToRad(pivot.fov/2));
    const maxTangent = Math.tan(degToRad(maxFov/2));
    const halfWidth = aspect*horizontal;
    frameBasis();
    const base = fit(pivot.position,halfWidth,verticalSpace,preferred);
    const minimum = fit(pivot.position,halfWidth,verticalSpace,maxTangent).retreat;
    const wanted = Math.max(minimum, Math.min(close ? 1.15 : 2.4, base.retreat*.6));
    steady = wanted < distance-.04 ? steady+seconds : 0;
    if (snap || wanted > distance) distance = wanted;
    else if (steady > .3) distance = lerp(distance,wanted,ease(seconds,.22));
    target.copy(pivot.position).addScaledVector(forward,-distance);
    // At portrait aspect ratios a sideline dolly could back into a long
    // house. Raise the rig above the occupied area before framing instead.
    if (Math.abs(target.z) > 11.9 || obstructed(pivot.position,target,.18)) {
      const side = Math.sign(pivot.position.z) || -1;
      pivot.position.set(-5, 9, side*3.2);
      angles.lookAt(pivot.position,look,up);
      pivot.quaternion.setFromRotationMatrix(angles);
      frameBasis();
      distance = fit(pivot.position,halfWidth,verticalSpace,maxTangent).retreat;
      target.copy(pivot.position).addScaledVector(forward,-distance);
    }
    const required = fit(target,halfWidth,verticalSpace,preferred).required;
    const desiredFov = Math.max(pivot.fov, 2*radToDeg(Math.atan(required)));
    if (snap || desiredFov > fov) fov = desiredFov;
    else fov = lerp(fov,desiredFov,ease(seconds,.22));
    fov = Math.min(maxFov, fov);
  }

  function update(frame, dt = 0, options = {}) {
    const width = Math.max(1, options.width || globalThis.innerWidth || 1366);
    const height = Math.max(1, options.height || globalThis.innerHeight || 768);
    const aspect = width/height, portrait = aspect < 1;
    let seconds = clamp(dt,0,.15);
    const reduced = options.reducedMotion ?? reducedMotion?.matches;
    const state = frame?.state || frame;
    const poses = frame?.poses || frame?.actors;
    const ball = frame?.ball;
    // Ball control may be lost on contact before the next possession.
    const ownerId = state?.attacker || ball?.controllerId || 'player';
    const owner = poses?.[ownerId] || poses?.player;
    const other = poses?.[ownerId === 'player' ? 'ai' : 'player'];
    const next = !owner || !ball ? 'menu' : options.view || (frame.replay ? 'replay' : 'live');
    const menu = next === 'menu';
    const pad = menu ? 0 : Math.min(width,height)*.04;
    const insets = options.insets;
    const left = clamp((insets?.left ?? (menu && !portrait ? width*.36 : 0))+pad,0,width*(menu ? .65 : .36));
    const top = clamp((insets?.top ?? (menu ? Math.min(70,height*.085) : 0))+pad,0,height*(menu ? .2 : .36));
    const rightMargin = clamp((insets?.right || 0)+pad,0,width*(menu ? .15 : .36));
    const bottom = clamp((insets?.bottom ?? (menu && portrait ? height*.55 : 0))+pad,0,height*(menu ? .68 : .42));
    const horizontal = 1-(left+rightMargin)/width;
    const verticalSpace = 1-(top+bottom)/height;
    const replay = next === 'replay';
    const close = replay && !reduced && frame.tick >= frame.cutTick;
    // Manual replays from the pause menu preserve the live camera's damping,
    // including a partly completed retreat or a temporary shoulder change.
    if (replay && view === 'live') {
      liveView = {
        matchId:lastMatch, tick:lastTick, possession:lastPossession, eye:eye.clone(), aim:aim.clone(),
        prior:priorEye.clone(), distance, fov, steady, avoidance, blocked, clear, shoulder, avoidSign,
      };
    }
    const restore = liveView && next === 'live' && state.matchId === liveView.matchId &&
      state.possessionNo === liveView.possession && Math.abs(state.tick-liveView.tick) <= 1;
    if (restore) {
      eye.copy(liveView.eye);
      aim.copy(liveView.aim);
      priorEye.copy(liveView.prior);
      ({distance,fov,steady,avoidance,blocked,clear,shoulder,avoidSign} = liveView);
      seconds = 0;
    }
    if (!replay) liveView = null;
    const changed = next !== view || lastPossession !== state?.possessionNo || lastMatch !== state?.matchId;
    const snap = !restore && (changed || replay || !!options.snap);
    const opening = view === 'menu' && next === 'live' && !reduced && !options.snap;
    if (opening) {
      introTime = 0;
      handoff?.start(.45);
    }
    else if (snap) handoff?.cancel();
    handoff?.restore();
    if (!restore && (changed || options.snap)) {
      steady = avoidance = clear = blocked = 0;
      shoulder = owner?.activeHand === 'R' ? 1 : -1;
    }
    count = 0;
    let preferred;
    if (menu) {
      lens = 'courtside';
      preferred = courtside(clamp(Number(options.night) || 0,0,1),width*horizontal,height*verticalSpace,height);
    } else if (close && frame.kind === 'dunk') {
      lens = 'D';
      preferred = 44;
      desired.set(10.05,1.84,4.25);
      look.set(12.08,1.74,.04);
      body(owner,true,false);
      point(rim.x,3.36,0,.19);
    } else if (close) {
      lens = 'C';
      preferred = 40;
      desired.set(10.4, 3.65, (frame.side || -1)*3.35);
      // A small rack toward the dropping ball keeps the net and the rim
      // legible through the end of the shot, including while seeking.
      look.copy(rim).lerp(frame.ballFocus || ball.p,.44);
    } else if (replay) {
      lens = 'B';
      preferred = 48;
      const side = frame.side || -1;
      desired.set(6.15, 3.5, 9.1*side);
      if (portrait) desired.set(-1.5, 6.4, 7.4*side);
      look.set((owner.root.x+rim.x)*.5, 2+Math.max(0,(frame.ballFocus || ball.p).y-3.5)*.35, owner.root.z*.45);
      body(poses.player,true,false);
      body(poses.ai,true,false);
    } else {
      lens = 'A';
      preferred = 48;
      live(state,ball,poses,owner,other,seconds,snap,reduced);
    }
    if (next !== 'live') {
      eye.copy(desired);
      aim.copy(look);
    }
    point(rim.x,rim.y,rim.z,courtLayout.rimRadius+courtLayout.tubeRadius);
    if (!close) point(hoop.boardCenter.x,hoop.boardCenter.y+.525,0,.18);
    if (ball && next !== 'menu') point(ball.p.x,ball.p.y,ball.p.z,courtLayout.ballRadius);

    pivot.position.copy(eye);
    angles.lookAt(eye,aim,up);
    pivot.quaternion.setFromRotationMatrix(angles);
    pivot.fov = preferred;
    handoff?.finish(seconds);
    if (menu || handoff?.active) {
      // At the start of the reveal the players are behind the camera. Let
      // them enter the shot naturally before applying the live fit solver.
      frameBasis();
      target.copy(pivot.position);
      distance = 0;
      fov = pivot.fov;
    } else fitView(aspect,horizontal,verticalSpace,seconds,snap,close);
    const blockedPath = !snap && obstructed(priorEye,target,.18);
    if (blockedPath || obstructed(target,rim) ||
        (ball && next !== 'menu' && obstructed(target,ball.p))) {
      handoff?.cancel();
      // A miss can go behind the opaque backboard. Keep the attack axis and
      // look over or past the board instead of crossing through the support.
      pivot.position.set(-4, 10, ball?.p.z < 0 ? -5 : 5);
      angles.lookAt(pivot.position,aim,up);
      pivot.quaternion.setFromRotationMatrix(angles);
      pivot.fov = 54;
      fitView(aspect,horizontal,verticalSpace,seconds,true,false);
      lens = 'high';
    }
    priorEye.copy(target);
    camera.up.copy(up);
    camera.near = .095;
    camera.aspect = aspect;
    camera.fov = fov;
    courtToWorld(target,camera.position);
    tmp.copy(target).add(forward);
    camera.lookAt(courtToWorld(tmp,tmp));
    // Shift the optical center to the safe region without changing the
    // forward direction or the player's screen-space controls.
    let dx = (rightMargin-left)*.5, dy = (bottom-top)*.5;
    if (menu) {
      introX = dx/width;
      introY = dy/height;
    } else if (handoff?.active) {
      introTime += Math.min(.047,seconds);
      const t = clamp(introTime/.45,0,1);
      const blend = t*t*t*(10+t*(-15+6*t));
      dx = lerp(introX*width,dx,blend);
      dy = lerp(introY*height,dy,blend);
    }
    if (dx || dy) {
      camera.setViewOffset(width,height,dx,dy,width,height);
      hasOffset = true;
    } else {
      if (camera.view?.enabled) camera.clearViewOffset();
      else camera.updateProjectionMatrix();
      hasOffset = false;
    }
    camera.updateMatrixWorld();
    view = next;
    lastMatch = state?.matchId;
    lastTick = state?.tick;
    lastPossession = state?.possessionNo;
    return lens;
  }
  function reset() {
    handoff?.cancel();
    view = lens = '';
    lastPossession = lastMatch = lastTick = undefined;
    liveView = null;
    if (hasOffset && camera.view?.enabled) camera.clearViewOffset();
    hasOffset = false;
  }
  return {update, reset, get shot() {return lens;}, get active() {return !!handoff?.active;}};
}
