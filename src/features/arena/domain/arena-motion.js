// Speeds in m/s. Arena input uses the same unit stick vector as the village.
// Only movement intent is converted. The walker still resolves the capsule,
// contacts, ground heights, steps and landings on the shared physics tick.
const { max, min, hypot, exp } = Math;
export function combatSpeed(dir, pose, walk, brisk, run) {
  const input = dir.length();
  if (input < 0.00001) return;
  const forward = dir.y / input;
  const intent = min(1, input / walk);
  const sprint = max(0, min(1, (input - brisk) / (run - brisk)));
  const jog = 4.8 + (forward > 0 ? 0.46 : 0.61) * forward;
  const dash = 6.55 + (forward > 0 ? 1.18 : 1.12) * forward;
  const stance = 1 - 0.44 * pose.low - 0.35 * pose.prone;
  // Hold aim to take precedence over a continuing sprint input. Each weapon
  // has its own sidestep speed. Full thumbstick throw remains usable in ADS.
  const sight = pose.kind === 'sniper' ? 2.53 : pose.kind === 'bow' ? 3.12 : 3.62;
  const pace = jog + (dash - jog) * sprint * (1 - pose.low);
  const target = pace + (sight * (1 + 0.075 * forward) - pace) * pose.aim;
  dir.multiplyScalar((intent * target * stance) / input);
}

// Measure velocity along the requested direction. Braking, reversing and
// turning have distinct limits. Components outside the requested line decay
// quickly on the ground. Input without a direction never picks an arbitrary axis.
export function combatStep(v, x, z, target, grip, dt) {
  const speed = hypot(v.x, v.z);
  if (target < 0.00001) {
    if (speed < 0.00001) {
      v.x = v.z = 0;
      return 0;
    }
    const ratio = max(0, 1 - (dt * grip * max(62, 14 * speed)) / speed);
    v.x *= ratio;
    v.z *= ratio;
    return 0;
  }
  let along = x * v.x + z * v.z;
  const cross = x * v.z - z * v.x;
  let time = dt * grip;
  if (along < 0) {
    const braking = min(-along / 81, time);
    along += braking * 81;
    time -= braking;
  }
  if (along < target) along = min(target, along + max(35, target * 8.9) * time);
  else along = max(target, along - 46 * time);
  const side = Math.sign(cross) * max(0, Math.abs(cross) * exp(-dt * grip * 22) - dt * grip * 13);
  const cap = max(target, speed - 46 * dt * grip);
  const scale = min(1, cap / max(0.000001, hypot(along, side)));
  v.x = (x * along - z * side) * scale;
  v.z = (z * along + x * side) * scale;
  return min(0.145, max(-0.145, cross * 0.045));
}
