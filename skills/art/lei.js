import { Color, Vector3 } from 'three';
import { targetHeight } from '../accents.js';
import { profile } from '../strokes.js';

const { sin, cos, min, max, exp, PI } = Math;
const V = () => new Vector3();
const clamp = x => min(1, max(0, x));
function smooth(x) {
  x = clamp(x);
  return x * x * (3 - 2 * x);
}
const night = new Color('#191839'), rain = new Color('#383567'), rim = new Color('#8e97d6');
const indigo = new Color('#5035bd'), violet = new Color('#9d77ff'), blush = new Color('#f0afff');
const ice = new Color('#a3edff'), white = new Color('#f4fcff'), ember = new Color('#ffc887');
const vertical = new Vector3(0, 1, 0);

// A channel is built once. A leader, a much faster return stroke and a
// weaker aftercurrent all follow that *same* air path, even at low FPS.
function discharge(foot, previous, radius, seed, index, hostile) {
  let state = seed | 0;
  const rand = () => ((state = (Math.imul(state, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  const wind = rand() * 2 * PI;
  const overhead = !previous;
  const size = hostile ? .72 : 1;
  const end = foot.clone();
  end.y += targetHeight.lei;
  const start = previous ? previous.clone() : end.clone().add(
    new Vector3(.47 * sin(wind), (4.45 + rand() * .65) * size, .53 * cos(wind))
  );
  const span = min(1, start.distanceTo(end) / 4);
  const across = V(), rise = V(), axis = V();
  function channel(a, b, count, width) {
    const path = Array(count + 1);
    path[0] = a;
    path[count] = b;
    axis.subVectors(b, a).normalize();
    across.crossVectors(axis, vertical);
    if (across.lengthSq() < .001) across.set(1, 0, 0);
    across.normalize();
    rise.crossVectors(axis, across).normalize();
    for (let step = count / 2; step >= 1; step /= 2) {
      for (let i = step; i < count; i += 2 * step) {
        const theta = rand() * 2 * PI;
        const r = width * (.36 + .64 * rand());
        path[i] = V().lerpVectors(path[i - step], path[i + step], .43 + .14 * rand())
          .addScaledVector(across, r * cos(theta)).addScaledVector(rise, r * sin(theta));
      }
      width *= .56;
    }
    return path;
  }
  const spine = channel(start, end, 32, span * (overhead ? .82 : .52));
  if (!overhead) {
    for (let i = 1; i < 32; i++) spine[i].y += .52 * span * sin(PI * i / 32);
  }
  const branches = [], roots = [], wisps = [], veins = [];
  const forkCount = overhead ? 5 : 3;
  for (let i = 0; i < forkCount; i++) {
    const joint = 3 + Math.floor((i + .62 * rand()) * 23 / forkCount);
    const point = spine[joint];
    const theta = wind + i * 2.4;
    const r = (.64 + .85 * rand()) * span;
    const tip = point.clone().add(new Vector3(
      r * sin(theta), -r * (.46 + .68 * rand()), r * cos(theta)
    ));
    tip.y = max(tip.y, min(start.y, end.y) - .28);
    const path = channel(point, tip, 8, r * .33);
    const twig = channel(path[3], path[3].clone().add(
      new Vector3(r * .44 * cos(theta), -r * .4, -r * .44 * sin(theta))
    ), 4, r * .13);
    branches.push({ at: joint / 32, path, twig });
  }
  // Small surface currents grow out of the same impact rather than
  // introducing an extra shock ring or spilling into the next safe zone.
  for (let i = 0; i < (overhead ? 6 : 3); i++) {
    const theta = wind + (i + rand() * .6) * 2 * PI / (overhead ? 6 : 3);
    const r = min(radius, overhead ? 1.82 : .82) * (.53 + .42 * rand());
    const tip = foot.clone();
    tip.x += sin(theta) * r;
    tip.z += cos(theta) * r;
    tip.y += .085;
    const path = channel(end, tip, 8, r * .29);
    for (let j = 1; j < 8; j++) {
      const dx = path[j].x - foot.x, dz = path[j].z - foot.z;
      const dist = Math.hypot(dx, dz);
      if (dist > radius) {
        path[j].x = foot.x + dx * radius / dist;
        path[j].z = foot.z + dz * radius / dist;
      }
      path[j].y = foot.y + .065 + (targetHeight.lei - .065) * (1 - j / 8) ** 3 + .074 * rand();
    }
    roots.push({ path, delay: .038 * rand(), vx: sin(theta), vz: cos(theta), vy: 1.1 + 1.33 * rand() });
  }
  if (overhead) {
    // Upper anvils, clustered billows, then a low, dark shelf. Off-axis
    // placement and drift give the cloud parallax rather than a flat disk.
    for (let i = 0; i < 27; i++) {
      const angle = wind + i * 2.4;
      const band = Math.floor(i / 9);
      const r = (.25 + rand() * .9) * (1.55 - .35 * band);
      wisps.push({
        x: r * sin(angle), z: r * cos(angle), y: 1.18 - band * .53 + rand() * .37,
        w: (.77 + rand() * .64) * (band === 2 ? .75 : 1.18),
        h: (.62 + rand() * .58) * (band === 2 ? .49 : 1),
        phase: rand() * 2 * PI, band,
      });
    }
    for (let i = 0; i < 4; i++) {
      const angle = wind + i * PI * .5;
      const tip = start.clone().add(new Vector3(
        size * 1.69 * sin(angle), size * (.29 + .52 * rand()), size * 1.69 * cos(angle)
      ));
      veins.push(channel(start, tip, 8, size * .37));
    }
  }
  return { spine, branches, roots, wisps, veins, start, end, size, wind, overhead, index,
    strength: (hostile ? .79 : 1) * (1 - index * .18) };
}

export default function lei({ add, beam, tint, glow, camera, right, up }) {
  const a = V(), b = V(), c = V(), d = V(), p = V(), q = V(), v = V(), axis = V();
  const edges = Array.from({ length: 33 }, V);
  const flux = new Float32Array(33);
  function card(layer, center, w, h, color, alpha, shape = profile.bloom) {
    if (alpha <= .002) return;
    a.copy(center).addScaledVector(right, -w).addScaledVector(up, -h);
    b.copy(center).addScaledVector(right, w).addScaledVector(up, -h);
    c.copy(center).addScaledVector(right, w).addScaledVector(up, h);
    d.copy(center).addScaledVector(right, -w).addScaledVector(up, h);
    layer.quad(a, b, c, d, color, alpha, alpha, shape);
  }
  function fork(path, progress, width, color, alpha) {
    if (alpha < .006 || progress <= 0) return;
    const n = path.length - 1;
    for (let i = 0; i < n && i < progress * n; i++) {
      const lead = 1 - i / n;
      const f = min(1, progress * n - i);
      q.lerpVectors(path[i], path[i + 1], f);
      beam(path[i], q, width * (.28 + .72 * lead), color, alpha * lead, alpha * (lead - f / n));
    }
  }
  function cloud(row, cue, age, power) {
    const { size, start, wind, wisps, veins } = row;
    const spread = size * (.53 + .47 * cue.charge + .57 * max(0, age));
    const drift = max(age, 0) * .89;
    const depth = smooth((camera.position.distanceTo(start) - 1.15) / (2.55 * size));
    const alpha = depth * power * (1 - .5 * smooth(age / .45));
    if (alpha < .003) return;
    const sheet = .44 * sin(PI * cue.travel) ** 2 + .82 * cue.impact + .24 * exp(-((age - .14) ** 2) * 290);
    for (const w of wisps) {
      const eddy = cue.age * 2.3 + w.phase;
      p.set(start.x + (w.x + .14 * sin(eddy)) * spread + drift * sin(wind),
        start.y + size * (w.y + .11 * sin(eddy * 1.6) + drift * .51),
        start.z + (w.z + .14 * cos(eddy)) * spread + drift * cos(wind));
      const x = w.w * spread, y = w.h * spread;
      p.y += .16 * y;
      card(tint, p, x * 1.12, y * 1.09, w.band === 0 ? rim : rain, .64 * alpha, profile.smoke);
      p.y -= .19 * y;
      card(tint, p, x, y, w.band === 0 ? rain : night, .85 * alpha, profile.smoke);
      if (w.band > 0) {
        p.y -= .15 * y;
        const flicker = .48 + .42 * sin(w.phase + cue.age * 16);
        card(glow, p, x * .9, y * .72, w.band === 2 ? violet : ice, sheet * alpha * flicker * .52);
      }
    }
    for (let i = 0; i < veins.length; i++) {
      const f = cue.charge * .69 + cue.travel * .31;
      fork(veins[i], f, .033 * size, i % 2 ? ice : blush,
        alpha * (.19 + sheet) * (.65 + .29 * sin(i * 3.1 + cue.age * 21)));
    }
    card(glow, start, 1.24 * size, .83 * size, violet, alpha * (.28 + sheet * .56));
  }
  // Keep the sheath and luminous core watertight at sharp bends. Adjacent
  // segments share the same bevel on the camera plane, at all three widths.
  function ribbon(path, layer, width, color, alpha, shape) {
    for (let i = 1; i <= 32; i++) {
      if (flux[i] + flux[i - 1] < .002) continue;
      a.copy(path[i - 1]).addScaledVector(edges[i - 1], -width);
      b.copy(path[i - 1]).addScaledVector(edges[i - 1], width);
      c.copy(path[i]).addScaledVector(edges[i], width);
      d.copy(path[i]).addScaledVector(edges[i], -width);
      layer.quad(a, b, c, d, color, flux[i - 1] * alpha, flux[i] * alpha, shape);
    }
  }
  function strike(row, cue, age) {
    const { spine, overhead, branches, roots, index, strength, end } = row;
    const t = overhead ? cue.travel : clamp((cue.travel - .32 * index) / (1 - .32 * index));
    const power = strength * cue.fade * smooth(cue.age / .054);
    if (overhead) cloud(row, cue, age, power);
    if (power < .003 || (t <= 0 && age < 0)) return;
    // Progress is terraced, with brief holds between the ionisation steps.
    // A thin counter-leader rises from the target to meet it at contact.
    const x = t * 11, step = Math.floor(x);
    const down = .84 * (step + smooth((x - step) / .61)) / 11;
    const counter = .16 * smooth((t - .58) / .42);
    const release = max(0, age);
    const decay = exp(-release * 5.2);
    const afterglow = exp(-((release - .154) ** 2) * 395);
    const thickness = (overhead ? 1 : .77) * strength * min(1.62,
      .89 + camera.position.distanceTo(end) * .013);
    for (let i = 0; i <= 32; i++) {
      const u = i / 32;
      const leader = max(smooth(1 + 32 * (down - u)),
        smooth(counter * 34) * smooth(1 + 32 * (counter - 1 + u)));
      // The channel is complete on the damage tick. Its bright return
      // travels upwards, while the two lateral surges move *away* from it.
      const since = age - (overhead ? (1 - u) * .048 : (index - 1 + u) * .031);
      const current = since < 0 ? .52 * leader :
        .92 * exp(-since * 7.4) + .19 * decay + .33 * afterglow;
      flux[i] = power * current;
      axis.subVectors(spine[min(i + 1, 32)], spine[max(0, i - 1)]);
      const normal = edges[i].crossVectors(axis, v.subVectors(camera.position, spine[i]));
      if (normal.lengthSq() < .000001) normal.copy(right);
      if (i && normal.dot(edges[i - 1]) < 0) normal.negate();
      normal.setLength(thickness * (.46 + .73 * current) * (.92 + .095 * cos(37.4 * i)));
    }
    for (const branch of branches) {
      const f = (down - branch.at) / .23;
      const energy = power * (.52 + .48 * cue.impact) * exp(-release * 9);
      fork(branch.path, f, .037 * thickness, violet, energy);
      fork(branch.twig, (f - .37) * 1.3, .022 * thickness, ice, energy * .78);
    }
    ribbon(spine, tint, .083, indigo, .86, profile.fringe);
    ribbon(spine, tint, .037, violet, 1.24, profile.ribbon);
    ribbon(spine, tint, .016, white, 1.45, profile.ribbon);
    ribbon(spine, glow, .23, violet, .53, profile.fringe);
    if (age < 0) {
      const joint = Math.floor(32 * down);
      p.lerpVectors(spine[joint], spine[joint + 1], 32 * down - joint);
      card(glow, p, .26, .23, ice, power * .84);
      card(glow, end, .33, .37, blush, power * counter * 4);
      return;
    }
    for (const root of roots) {
      const k = age - root.delay;
      if (k < 0) continue;
      fork(root.path, k * 13, .047 * thickness, ice, power * exp(-k * 8.6));
      if (k <= .068) continue;
      const dt = k - .068;
      const h = .04 + dt * (root.vy - 4.905 * dt);
      if (h < 0) continue;
      const tip = root.path[8];
      p.set(tip.x + root.vx * dt, tip.y + h, tip.z + root.vz * dt);
      card(glow, p, .103, .11, ember, power * .88);
      card(tint, p, .043, .048, white, power, profile.bloom);
    }
  }
  return (skill, from, to, cue, zones, links = []) => {
    const rows = [];
    const hostile = !!zones?.length;
    const count = hostile ? zones.length : 1 + min(2, links.length);
    let previous;
    for (let i = 0; i < count; i++) {
      const zone = zones?.[i], at = zone?.origin ?? (i ? links[i - 1] : to);
      const seed = (Math.round(at.x * 37) * 73856093) ^ (Math.round(at.z * 37) * 19349663) ^
        Math.round((from.x + from.z) * 837) ^ (i + 67);
      const row = discharge(at, hostile ? null : previous, zone?.radius ?? skill.radius,
        seed, hostile ? 0 : i, hostile);
      rows.push(row);
      previous = row.end;
    }
    add(cue.duration, () => {
      const age = cue.age - cue.delay;
      for (const row of rows) strike(row, cue, age);
    });
  };
}
