// A rim sensor observes the same uninterrupted parabolas as the collision
// solver. It never changes a score or pulls the ball into the basket.
const faces = Array.from({ length: 24 }, (_, i) => {
  const angle = (i + .5) * Math.PI / 12;
  return [Math.cos(angle), Math.sin(angle)];
});
const netRadii = [.222, .189, .148, .141];

export function createSensors(layout) {
  const radius = layout.ballRadius, tube = radius + layout.tubeRadius;
  const apothem = layout.rimRadius * Math.cos(Math.PI / 24);
  const gates = Object.values(layout.hoops).map(({ id, center }) => ({ id, center }));
  let netGate = null, netVelocity = 0;

  function reset() {
    for (const gate of gates) {
      gate.above = gate.entered = gate.passed = gate.fromBelow = false;
    }
    netGate = null;
    netVelocity = 0;
  }
  reset();

  function inside(gate, x, z, depth) {
    x -= gate.center.x;
    z -= gate.center.z;
    const bound = apothem - Math.sqrt(Math.max(0, tube * tube - depth * depth)) + .0001;
    if (Math.abs(x) > layout.rimRadius || Math.abs(z) > layout.rimRadius) return false;
    for (const [nx, nz] of faces) if (nx * x + nz * z > bound) return false;
    return true;
  }

  function observe({ p, v }, dt, g) {
    if (!g || !dt) return null;
    const peakT = Math.max(0, Math.min(dt, v.y / g));
    const peakY = p.y + peakT * (v.y - g * peakT / 2);
    const endY = p.y + dt * (v.y - g * dt / 2);
    for (const gate of gates) {
      if (gate.passed || gate.fromBelow) continue;
      const h = gate.center.y, low = h - tube;
      if (peakY >= h + tube) gate.above = true;
      if (peakY < low || Math.min(p.y, endY) > h) continue;
      const crossingSpeed = Math.sqrt(Math.max(0, v.y * v.y + 2 * g * (p.y - h)));
      if (p.y < h && peakY >= h && crossingSpeed > 1e-8) {
        const t = (v.y - crossingSpeed) / g;
        if (inside(gate, p.x + v.x * t, p.z + v.z * t, 0)) {
          if (!gate.entered) {
            gate.fromBelow = true;
            continue;
          }
          // A downward entry rebounded above the ring. It may fall back in.
          gate.entered = false;
        }
      }
      if (gate.above && peakY >= h && endY <= h && crossingSpeed > 1e-8) {
        const t = (v.y + crossingSpeed) / g;
        gate.entered = inside(gate, p.x + v.x * t, p.z + v.z * t, 0);
      }
      if (!gate.entered || endY > h) continue;
      if (endY > low) {
        if (!inside(gate, p.x + v.x * dt, p.z + v.z * dt, h - endY)) gate.entered = false;
        continue;
      }
      const t = Math.max(0, Math.min(dt,
        (v.y + Math.sqrt(Math.max(0, v.y * v.y + 2 * g * (p.y - low)))) / g));
      gate.entered = false;
      if (!inside(gate, p.x + v.x * t, p.z + v.z * t, tube)) continue;
      gate.passed = true;
      netGate = gate;
      netVelocity = Math.min(31, 13 + 3 * Math.abs(v.y - g * t));
      return { time: t, hoopId: gate.id };
    }
    return null;
  }

  // Only an already completed passage can move the net. Its contact response
  // dissipates energy, while a damped oscillator drives the recorded mesh.
  function updateNet(ball, dt) {
    if (netGate) {
      const b = netGate.center, { p, v } = ball;
      const offset = Math.hypot(p.x - b.x, p.z - b.z);
      let overlap = 0;
      for (let i = 0; i < netRadii.length; i++) {
        const dy = p.y - b.y + .128 * i;
        if (Math.abs(dy) < radius) {
          const section = Math.sqrt(radius * radius - dy * dy);
          overlap = Math.max(overlap, offset + section - netRadii[i]);
        }
      }
      const load = Math.min(1, overlap / radius);
      if (load > 0) {
        v.x *= Math.exp(-8 * load * dt);
        v.z *= Math.exp(-8 * load * dt);
        if (v.y < 0) v.y *= Math.exp(-3 * load * dt);
        netVelocity += 80 * load * dt;
      }
      if (p.y < b.y - .384 - radius || p.y > b.y || offset > .55) netGate = null;
    }
    if (!netVelocity && !ball.net) return;
    netVelocity -= (650 * ball.net + 18 * netVelocity) * dt;
    ball.net += netVelocity * dt;
    if (ball.net < 0) {
      netVelocity *= -.42;
      ball.net = 0;
    }
    if (ball.net >= 1) {
      ball.net = 1;
      netVelocity = 0;
    }
    if (ball.net < .001 && Math.abs(netVelocity) < .03) netVelocity = ball.net = 0;
  }

  return { reset, observe, updateNet };
}
