// The straight runs share one profile. The two terminal arcs are tangent to
// both runs so a detached carriage can go around without reversing in place.
export const AXIS = 50, RADIUS = 3.65, PLATFORM = 7.4, GRIP = 4.32;
const { abs, atan2, cos, hypot, max, min, PI, sin, sqrt } = Math;
const branch = { black: true, blue: true };

export function stationSites(route) {
  return [0, 2895, 4650].map((s, station) => {
    const z = route.at(s).z;
    return { s, station, x: AXIS, z, y: route.height(AXIS, z) };
  });
}

export function reserveLift(sites, x, z, r) {
  if (z > sites[0].z + 21 + r || z < sites[2].z - 21 - r) return false;
  // Keep the default trailing camera and the canopy of the closest trees
  // apart on the uphill (outboard) side of the lift.
  if (x >= AXIS - 7.3 - r && x <= AXIS + 11.6 + r) return true;
  if (x < -r || x > AXIS + 13 + r) return false;
  for (const site of sites) if (abs(z - site.z) <= 20 + r) return true;
  return false;
}

// Locate a foundation outside every piste, including the two optional lines.
// If a crossing is wider than the search window, bridge it with a longer span.
function towers(route, start, end, spacing) {
  const pts = [start], probe = {};
  function clear(z) {
    if (route.nearest) {
      const near = route.nearest(AXIS, z, probe);
      return abs(near.d) > near.width * .5 + 7;
    }
    const main = route.sample(AXIS, z, undefined, probe);
    if (abs(main.d) < main.width * .5 + 7) return false;
    const side = route.sample(AXIS, z, branch, probe);
    return abs(side.d) > side.width * .5 + 7;
  }
  const n = max(1, Math.round((end.z - start.z - 68) / spacing));
  for (let i = 0; i <= n; i++) {
    const target = start.z + 34 + i * (end.z - start.z - 68) / n;
    for (let j = 0; j <= spacing / 2; j++) {
      const z = target + (j % 2 ? j + 1 : -j);
      if (z < pts[pts.length - 1].z + 23 || z > end.z - 23 || !clear(z)) continue;
      const base = route.height(AXIS, z);
      pts.push({ z, base, y: base + 14.5 });
      break;
    }
  }
  pts.push(end);
  return pts;
}

// A shallow catenary's quadratic term is sufficient at these sag ratios.
// Enforce clearance under both ropes, including crests between the towers.
function fitSpans(route, pts) {
  const last = pts.length - 1;
  for (let i = 0; i < last; i++) {
    const a = pts[i], b = pts[i + 1], span = b.z - a.z;
    a.sag = min(5, .00023 * span * span);
    for (let k = 1, n = Math.ceil(span / 2); k < n; k++) {
      const t = k / n, z = a.z + t * span;
      let ground = -Infinity;
      for (const x of [-5, -3, 3, 5]) ground = max(ground, route.height(AXIS + x, z));
      const edge = min(z - pts[0].z, pts[last].z - z);
      const need = ground + min(10.8, GRIP + edge * .21) + 4 * a.sag * t * (1 - t);
      const extra = need - (a.y * (1 - t) + b.y * t);
      if (extra <= 0) continue;
      if (!i && i + 1 < last) b.y += extra / t;
      else if (i + 1 === last && i) a.y += extra / (1 - t);
      else if (i) { a.y += extra; b.y += extra; }
    }
  }
  // Spread large changes in grade across adjacent towers, never lowering
  // a cable that already clears a hillock.
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 1; i < last; i++) {
      const a = pts[i - 1], b = pts[i], c = pts[i + 1];
      const mean = a.y + (c.y - a.y) * (b.z - a.z) / (c.z - a.z);
      b.y = max(b.y, mean - 3);
    }
  }
}

function profile(route, low, high, spacing) {
  const pts = towers(route, { y: low.y, z: low.z + PLATFORM },
    { y: high.y, z: high.z - PLATFORM }, spacing);
  fitSpans(route, pts);
  const path = [low, pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], span = b.z - a.z;
    const steps = Math.ceil(span / 3.5);
    for (let k = 1; k < steps; k++) {
      const t = k / steps;
      path.push({ z: a.z + span * t, y: a.y + (b.y - a.y) * t - 4 * a.sag * t * (1 - t) });
    }
    path.push(b);
  }
  path.push(high);
  low.s = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    b.s = a.s + hypot(b.z - a.z, b.y - a.y);
    a.pitch = atan2(b.y - a.y, b.z - a.z);
    a.prevPitch = i > 1 ? path[i - 2].pitch : 0;
  }
  return { path, pylons: pts.slice(1, -1) };
}

export function makeLine(route, sites, from) {
  const cabin = from === 1;
  function wheel(station, offset) {
    const z = sites[station].z + offset;
    return { station, z, y: route.height(AXIS, z) + GRIP };
  }
  const low = wheel(from, cabin ? 7 : -9), high = wheel(from - 1, cabin ? 8 : -7);
  const { path, pylons } = profile(route, low, high, cabin ? 98 : 78);
  const cruise = cabin ? 6 : 5, slow = cabin ? .76 : .94;
  const length = high.s, ramp = cabin ? 19 : 15;
  const platformTime = PLATFORM / slow, rampTime = 2 * ramp / (cruise + slow);
  const acceleration = (cruise - slow) / rampTime;
  const turn = PI * RADIUS / slow;
  const leg = 2 * (platformTime + rampTime) + (length - 2 * (PLATFORM + ramp)) / cruise;
  const loop = 2 * (leg + turn);
  const count = Math.round(loop / (cabin ? 17 : 11.5));

  // Invert the speed curve analytically. A single clock spaces all carriers
  // in time, which naturally packs them together on the slower terminal rail.
  function distance(t) {
    if (t > leg / 2) return length - distance(leg - t);
    if (t < platformTime) return t * slow;
    t -= platformTime;
    if (t < rampTime) return PLATFORM + t * (slow + .5 * acceleration * t);
    return PLATFORM + ramp + (t - rampTime) * cruise;
  }
  function timeAt(s) {
    if (s > length / 2) return leg - timeAt(length - s);
    if (s < PLATFORM) return s / slow;
    if (s < PLATFORM + ramp)
      return platformTime + (sqrt(slow * slow + 2 * acceleration * (s - PLATFORM)) - slow) / acceleration;
    return platformTime + rampTime + (s - PLATFORM - ramp) / cruise;
  }
  for (const p of pylons) p.time = timeAt(p.s);
  function sample(t, out) {
    const down = t >= leg + turn;
    if (down) t -= leg + turn;
    out.time = t;
    out.down = down;
    if (t >= leg) {
      const end = down ? low : high;
      const angle = (down ? PI : 0) + PI * (t - leg) / turn;
      out.x = AXIS + RADIUS * cos(angle);
      out.y = end.y;
      out.z = end.z + RADIUS * sin(angle);
      out.heading = -angle;
      out.pitch = 0;
      out.s = down ? 0 : length;
      return;
    }
    const s = distance(down ? leg - t : t);
    let lo = 0, hi = path.length - 1;
    while (hi > lo + 1) {
      const mid = (lo + hi) >> 1;
      if (path[mid].s <= s) lo = mid;
      else hi = mid;
    }
    const a = path[lo], b = path[hi], f = (s - a.s) / (b.s - a.s);
    out.x = AXIS + (down ? -RADIUS : RADIUS);
    out.y = a.y + (b.y - a.y) * f;
    out.z = a.z + (b.z - a.z) * f;
    out.heading = down ? -PI : 0;
    out.s = s;
    const before = a.prevPitch, after = b.pitch ?? 0;
    const pitch = a.pitch + .5 * (before - a.pitch) * max(0, 1 - (s - a.s) / .88)
      + .5 * (after - a.pitch) * max(0, 1 - (b.s - s) / .88);
    out.pitch = down ? -pitch : pitch;
  }
  return { from, to: from - 1, cabin, kind: cabin ? 'cabin' : 'chair',
    low, high, path, pylons, length, cruise, slow, leg, loop, turn, count,
    interval: loop / count, platformTime, sample, clock: 0 };
}
