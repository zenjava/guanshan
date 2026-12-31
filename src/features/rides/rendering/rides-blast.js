import { smoothstep } from '../../../engine/core/scalars.js';
import { vec3 } from '../../../engine/spatial/coordinates.js';

const { cos, sin, exp, max, sqrt } = Math;
const goldenAngle = Math.PI * (3 - sqrt(5));
const flash = [3.2, 2.51, 1.36];
const orange = [1.95, .32, .032];
const flameEdge = [.93, .109, .012];
const ember = [1.5, .21, .026];
const soot = [.055, .048, .044];
const smoke = [.115, .102, .089];
const earth = [.23, .167, .107];

// Length and time are visual scales. A crash throws a wider, longer plume.
const profiles = {
  tank:   { radius: 2.25, duration: 1.75, jets: 7, clouds: 15, sparks: 32, bias: .16 },
  ground: { radius: 3.55, duration: 2.25, jets: 9, clouds: 21, sparks: 44, bias: .20 },
  air:    { radius: 3.05, duration: 1.95, jets: 8, clouds: 18, sparks: 38, bias: .27 },
  crash:  { radius: 4.45, duration: 3.10, jets: 12, clouds: 29, sparks: 60, bias: .48 },
};

export function rideBlastDuration(kind) {
  return profiles[kind].duration;
}

export function rideBlastRadius(kind, scale) {
  return (kind === 'qi' ? 2.68 : profiles[kind].radius) * scale;
}

export function createRideBlastPainter(vapor, light) {
  const origin = vec3(), impulse = vec3(), axis = vec3(), head = vec3(), tail = vec3();
  const tint = [0, 0, 0];
  let seed = 713;
  const roll = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const samples = Array.from({ length: profiles.crash.sparks }, (_, i) => ({
    angle: i * goldenAngle + roll() * .53, elevation: roll(), speed: roll(),
    delay: roll(), size: roll(), life: roll(),
  }));

  function direction(sample, spin, grounded, bias) {
    const angle = sample.angle + spin;
    const y = grounded ? .12 + sample.elevation * .84 : sample.elevation * 1.76 - .83;
    const flat = sqrt(1 - y * y);
    return axis.set(flat * cos(angle), y, flat * sin(angle)).addScaledVector(impulse, bias).normalize();
  }

  return function paint(s, age) {
    const kind = s.burst ? 'crash' : s.kind;
    const { duration, jets, clouds, sparks, bias } = profiles[kind];
    const size = rideBlastRadius(kind,s.scale);
    const grounded = s.groundImpact;
    const slow = s.burst ? 1.22 : 1;
    impulse.copy(s.dir);
    if (grounded) impulse.y = 0;
    impulse.normalize();
    origin.copy(s.end);
    if (grounded) origin.y += size * .065;

    // A compact flash starts immediately. The individual flame fronts
    // peel away from it and lose their bright core within a few frames.
    const blink = 1 - smoothstep(age, .012, .112 * slow);
    if (blink > 0) {
      light.sprite(origin, size * (.28 + age * 5), flash, blink * 1.18);
      light.sprite(origin, size * (.54 + age * 4), orange, blink * .46);
    }
    for (let i = 0; i < jets; i++) {
      const sample = samples[i];
      const t = age / slow - (i ? sample.delay * .095 : 0);
      const life = .24 + sample.life * .17;
      if (t < 0 || t >= life) continue;
      direction(sample, s.spin, grounded, bias);
      const reach = .13 + (1 - exp(-t * 14)) * (.58 + sample.speed * .97);
      const heat = 1 - smoothstep(t, .035, life);
      head.copy(origin).addScaledVector(axis, size * reach);
      tail.copy(origin).addScaledVector(axis, size * reach * smoothstep(t, .04, .31) * .62);
      const width = size * (.11 + sample.size * .17) * (.58 + .42 * heat);
      light.flame(tail, head, width, width * .18, orange, heat * 1.35, sample.angle + t * 2);
    }

    const smokeFade = 1 - smoothstep(age, duration * .39, duration);
    for (let i = 0; i < clouds; i++) {
      const sample = samples[i];
      const t = age - sample.delay * .18 * slow;
      if (t < 0) continue;
      direction(sample, s.spin, grounded, bias);
      const travel = (1 - exp(-t * 4.5)) * (.26 + sample.speed * .77);
      head.copy(origin).addScaledVector(axis, size * travel);
      head.addScaledVector(impulse, size * bias * t * .34);
      head.y += size * (t * (.20 + sample.elevation * .18) + .06 * t * t);
      head.x += size * .08 * sin(sample.angle + t * 3) * t;
      const radius = size * (.13 + sample.size * .19 + sqrt(t) * .27);
      const density = smoothstep(t, .045, .30) * smokeFade;
      const glow = 1 - smoothstep(t, .035, (.17 + sample.life * .17) * slow);
      const ash = i % 4 ? soot : smoke;
      tint[0] = ash[0] + glow * .17;
      tint[1] = ash[1] + glow * .049;
      tint[2] = ash[2] + glow * .009;
      vapor.smoke(head, radius, tint, density * (.54 + sample.size * .35), sample.angle + t * .43);
      if (glow > 0) {
        const ignition = .52 + .48 * smoothstep(t, 0, .057);
        light.fireball(head, radius * .92, flameEdge, glow * ignition * .59, sample.angle + t * 2.1);
      }
    }

    if (grounded) {
      // Low dust is kicked out along the ground while the hot smoke rises.
      const dust = smoothstep(age, .035, .21) * (1 - smoothstep(age, .46, duration * .82));
      if (dust > 0) for (let i = 0; i < jets; i++) {
        const sample = samples[i + jets];
        const angle = sample.angle + s.spin, spread = (1 - exp(-age * 3.8)) * (1.02 + sample.speed * .78);
        head.copy(origin).addScaledVector(impulse, size * spread * bias);
        head.x += size * spread * cos(angle);
        head.z += size * spread * sin(angle);
        head.y += size * (.03 + age * .086) * sample.elevation;
        const radius = size * (.18 + sample.size * .16 + age * .27);
        vapor.smoke(head, radius, earth, dust * .63, angle + age * .39);
      }
    }

    for (let i = 0; i < sparks; i++) {
      const sample = samples[i];
      const t = age - sample.delay * .077;
      const life = (.24 + sample.life * .95) * slow;
      if (t <= 0 || t >= life) continue;
      direction(sample, s.spin + 1.8, grounded, bias * .75);
      const velocity = size * (1.22 + sample.speed * 4.3);
      const before = max(0, t - (.027 + sample.size * .035));
      head.copy(origin).addScaledVector(axis, velocity * t / (1 + t * 1.6));
      tail.copy(origin).addScaledVector(axis, velocity * before / (1 + before * 1.6));
      head.y -= size * .86 * t * t;
      tail.y -= size * .86 * before * before;
      if (grounded && head.y < s.end.y) continue;
      const fade = (1 - t / life) ** 1.28;
      light.line(tail, head, size * .005, t < life * .3 ? flash : ember,
        fade * .14, fade * 1.68, size * (.009 + sample.size * .012));
    }
  };
}
