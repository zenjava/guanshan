import * as T from 'three';
import { runFoot, sideStep } from '../../../player/domain/body-motion.js';
import { V, Q, up, front, TAU, D, PI, cos, sin, lerp, clamp, max, min, smooth } from './sculpt.js';
export function interp(rows, f) {
  let i = 1;
  while (i < rows.length - 1 && rows[i][0] < f) i++;
  let a = rows[i - 1],
    b = rows[i],
    l = rows[max(i - 2, 0)],
    r = rows[min(i + 1, rows.length - 1)],
    dt = b[0] - a[0],
    t = clamp((f - a[0]) / dt, 0, 1);
  const slope = (a, b) => (a * b > 0 ? (2 * a * b) / (a + b) : 0);
  return a.map((v, k) => {
    let u = (b[k] - v) / dt,
      m = slope(u, (v - l[k]) / (a[0] - l[0] || 1)),
      n = slope(u, (r[k] - b[k]) / (r[0] - b[0] || 1));
    return lerp(v, b[k], t * t * (3 - 2 * t)) + dt * t * (1 - t) * (m * (1 - t) - n * t);
  });
}
export function yaw(y) {
  return Q().setFromAxisAngle(up, D * y);
}
export const angle = (y, p = 0, r = 0) => Q().setFromEuler(new T.Euler(p * D, y * D, r * D, 'YXZ'));
export const forward = (p, x, y, z) => p.root.clone().add(V(x, y, z).applyQuaternion(angle(p.yaw, p.pitch, p.roll)));
export function armament(p, x, y, z, az, el, rot, span, type = 'pole') {
  const q = angle(az, -el, rot),
    pos = forward(p, 0, 0.523, 0).add(V(x, y, z));
  p.weapon = { pos, q, span, type, dir: front.clone().applyQuaternion(q) };
  return p;
}
function base() {
  return {
    root: V(0, 0.944, 0),
    foot: [V(-0.135, 0, -0.035), V(0.135, 0, 0.035)],
    footYaw: [-12, 12],
    toe: [0, 0],
    yaw: 0,
    pitch: 0,
    roll: 0,
    look: 0,
    nod: 0,
    tilt: 0,
    curl: 0.22,
    hand: [V(-0.304, 0.852, 0.037), V(0.304, 0.852, 0.037)],
  };
}

const armAngles = new T.Euler();
export const readyFingers = [0.552, 0.39, 0.435, 0.488, 0.526];
// phase 0 is the moment the foot on this side lands. Rotations are expressed
// in the heading frame, before the trunk twist and shoulder rotation.
export function runningArm(phase, s, upper, lower, hand) {
  const sweep = 0.5 - 0.5 * cos(TAU * (phase + 0.036));
  const shoulder = -55 + 80 * sweep,
    elbow = 79 + 19 * sweep - 5 * sin(TAU * (phase + 0.037));
  upper.setFromEuler(armAngles.set(-shoulder * D, 0, s * (7.5 + 7.2 * (1 - sweep)) * D, 'YXZ'));
  lower.setFromEuler(
    armAngles.set(-(shoulder + elbow) * D, -s * (-6 + 20 * sweep) * D, -s * (-1.3 + 5.4 * sweep) * D, 'YXZ')
  );
  hand.setFromEuler(armAngles.set(-3.8 * D, -s * 5 * D, -s * 2.8 * D, 'YXZ')).premultiply(lower);
}
export function motion(name, frame, id, rig = {}) {
  let p = base(),
    t = frame / 60,
    b = sin(t * PI * 0.5);
  p.root.y += 0.004 * b;
  p.root.x = 0.014 * b;
  p.pitch = 1.5 + 0.8 * b;
  p.yaw = 2 * b;
  p.look = 6 * sin((t * PI) / 2);
  p.nod = 1.3 * cos((t * PI) / 2);
  let walk = ['walk', 'run', 'patrol'].includes(name);
  if (walk) {
    let run = name === 'run',
      route = name === 'patrol';
    let stride = run ? 1.96 : route ? 1.12 : 1.26;
    let phase = frame / (run ? 44 : route ? 60 : 72),
      a = TAU * phase;
    let stance = run ? 0.36 : 0.59,
      shift = 0.028 * sin(a - 0.25);
    p.yaw = -sin(a + 1.25) * (run ? 17 : 10);
    p.roll = sin(a) * 2.5;
    p.pitch = run ? 15 : 5;
    p.hipTurn = sin(a + 1.31) * (run ? 10 : 6);
    p.root.set(shift, (run ? 0.825 : 0.891) - (run ? 0.067 : 0.026) * sin(a * 2 - 0.42), 0);
    p.nod = run ? 8 : 3;
    for (let j = 0; j < 2; j++) {
      let s = j ? 1 : -1,
        u = (phase + 0.5 * j) % 1,
        w = clamp((u - stance) / (1 - stance), 0, 1);
      let off = run ? -0.089 : 0;
      let z = off + stride * (stance * 0.5 - u + smooth(w, 0, 1));
      let h = sin(w * PI) * (run ? 0.324 : 0.124) * (1 + 0.43 * sin(TAU * w));
      let toe = run ? 48 * sin(PI * w) : lerp(20, -11, smooth(w, 0.13, 0.886)) + 18 * sin(PI * w);
      p.foot[j].set(s * (run ? 0.078 : 0.104), h, z);
      p.toe[j] = w ? toe : -11 * (1 - smooth(u, 0, 0.09)) + 20 * smooth(u, stance - 0.105, stance);
      p.footYaw[j] = s * 4;
      let swing = cos(TAU * (u - 0.035));
      p.hand[j].set(
        s * (run ? 0.245 : 0.28),
        p.root.y + (run ? 0.2 - 0.159 * swing : 0.018 + 0.079 * swing ** 2 - 0.05 * swing),
        0.071 - swing * (run ? 0.394 : 0.278) + (run ? 0.11 : 0)
      );
      p.curl = run ? 0.62 : 0.26;
    }
    p.walk = phase * stride;
    if (route) {
      let a = (phase * TAU) / 8,
        r = (stride * 8) / TAU;
      p.path = V(-r * cos(a), 0, r * sin(a));
      p.heading = a;
      p.look = 18 + 19 * sin(a * 3);
    }
  }
  if (name === 'run' && !rig.legacy) {
    let phase = (frame / 44) % 1,
      t = TAU * phase;
    p.pitch = 10.8 + 1.28 * cos(2 * t + 0.76);
    p.roll = 1.44 * sin(t - 0.64);
    p.yaw = -10.4 * cos(t + 0.26);
    p.hipTurn = 7.4 * cos(t + 0.35);
    p.root.set(-0.016 * cos(t - 0.54), 0.884 - 0.042 * cos(2 * t - 1.39), 0);
    p.look = -1.24 * cos(t);
    p.nod = 4.3 + 0.53 * cos(2 * t);
    p.tilt = -0.9 * sin(t);
    p.running = [];
    for (let j = 0; j < 2; j++) {
      let u = (phase + 0.5 * j) % 1,
        s = j ? 1 : -1;
      const v = runFoot(u, []);
      p.foot[j].set(s * (0.071 + 0.021 * sin(PI * u) ** 2), v[2], v[1]);
      p.toe[j] = v[3];
      p.footYaw[j] = s * 3;
      let upper = Q(),
        lower = Q(),
        hand = Q();
      runningArm(u, s, upper, lower, hand);
      p.running.push({ upper, lower, hand });
    }
    p.curl = readyFingers;
  }
  if (name === 'low' || name === 'jump') {
    const jump = name === 'jump',
      flight = jump ? clamp((frame - 28) / 39, 0, 1) : 0;
    const crouch = jump
      ? interp(
          [
            [0, 0],
            [19, 1],
            [28, 0],
            [46, 0.24],
            [67, 0],
            [76, 0.86],
            [102, 0],
          ],
          frame
        )[1]
      : smooth(frame, 4, 44) * (1 - smooth(frame, 67, 109));
    const rise = 4.905 * (39 / 60) ** 2 * flight * (1 - flight),
      tuck = sin(flight * PI);
    p.root.set(0, 0.943 - 0.345 * crouch + rise, -0.205 * crouch);
    p.pitch = 31 * crouch + 3;
    p.yaw = 0;
    p.nod = p.pitch * 0.13;
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1;
      p.foot[i].set(s * 0.172, rise + (i ? 0.27 : 0.108) * tuck, (0.22 * s - 0.08) * tuck);
      p.toe[i] = 33 * tuck;
      p.hand[i].set(
        s * (0.266 + 0.21 * tuck),
        p.root.y + 0.016 + 0.269 * crouch + 0.677 * tuck,
        0.151 + 0.327 * crouch + 0.239 * tuck
      );
    }
  }
  if (name === 'dodge') {
    const a = sideStep(frame / 84, []),
      k = smooth(frame, 3, 20) * (1 - smooth(frame, 48, 73));
    p.root.fromArray(a, 1);
    p.foot[1].fromArray(a, 4);
    p.foot[0].fromArray(a, 7);
    [p.yaw, p.pitch, p.roll] = a.slice(10);
    p.look = 10 * k;
    p.nod = 5 * k;
    p.hipTurn = -7 * k;
    p.hand[0].set(p.root.x - 0.292 + 0.051 * k, 1.012 + 0.135 * k, 0.241 + 0.133 * k);
    p.hand[1].set(p.root.x + 0.321 - 0.24 * k, 1.07 + 0.21 * k, 0.234 + 0.188 * k);
    p.curl = 0.62;
    p.evade = true;
  }
  if (name === 'hand') {
    p.hand[0].set(-0.197, 1.294, 0.384);
    p.hand[1].set(0.214, 1.32, 0.39);
    p.palms = true;
    p.nod = 19;
    p.look = 12;
    p.curl = Array.from(
      { length: 5 },
      (_, i) => smooth(frame, 19 + (4 - i) * 7, 57 + (4 - i) * 7) * (1 - smooth(frame, 98 + i * 6, 146 + i * 6))
    );
  }
  if (name === 'cast') {
    const [, a, v] = interp(
      [
        [0, 0, 0],
        [27, 1, 0],
        [43, 0.1, 1],
        [57, 0.09, 0.93],
        [93, 0, 0],
      ],
      frame
    );
    const push = smooth(frame, 27, 43) * (1 - smooth(frame, 57, 89));
    p.foot[1].z = 0.286;
    p.foot[0].z = -0.272;
    p.root.y = 0.865 - 0.15 * a - 0.1 * v;
    p.root.z = 0.185 * v - 0.098 * a;
    p.pitch = 9 + 12 * v;
    p.yaw = 24 * a - 33 * v;
    p.curl = 0.32 * a;
    p.hand[0].set(-0.295, 1.09 - 0.13 * v, 0.395 * a - 0.019);
    p.hand[1].set(0.204 - 0.116 * push, 1.224 + 0.039 * push, 0.193 + 0.696 * push);
    p.palmStrike = push;
  }
  if (name === 'watch') {
    let f = interp(
      [
        [0, 0, 0, 0],
        [42, -57, -7, -5],
        [61, -58, -6, -5],
        [125, 60, 4, 5],
        [149, 58, 3, 4],
        [181, 0, 0, 0],
        [201, 0, 23, 1],
        [228, 0, 0, 0],
        [240, 0, 0, 0],
      ],
      frame
    );
    p.look = f[1];
    p.nod = f[2];
    p.tilt = f[3];
  }
  return p;
}
