// The course is surveyed in metres. Arc length s is a race coordinate even
// on a detour. h is horizontal arc length, y is relative to the valley floor.
import {surveyPark} from './snow-park.js';
const M = Math, PI = M.PI, TAU = PI * 2;
const markers = [0, 540, 1530, 2130, 2895, 3870, 4650];
const levels = [1330, 1200, 875, 645, 430, 140, 0];
export { levels as gateHeights };
const gradients = [.155, .257, .265, .285, .207, .19, .045];
const defaultPlan = {};
const mix = (a, b, t) => a + (b - a) * t;
const bound = (x, lo, hi) => M.max(lo, M.min(x, hi));
function ease(a, b, x) {
  const t = bound((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
function span(points, t) {
  const u = bound(t, 0, 1) * (points.length - 1);
  const i = M.min(points.length - 2, u | 0);
  return mix(points[i], points[i + 1], ease(0, 1, u - i));
}

// The shapes are odd about each midpoint, so each leg comes back to
// x=0 with an exact north-facing tangent. In the forks the free heading
// amplitude is solved against the other lane's landing point.
const shapes = [
  {width: [55, 54, 49, 53, 70], turn: -.46, ripple: [.155, .26, .21, .30, .24]},
  {width: [70, 82, 78, 84, 75, 44], turn: -.80, ripple: [.25, .40, .30, .355, .36, .33, .27]},
  {width: [44, 39, 32, 46, 37, 48], ripple: [.27, .395, .48, .46, .37, .28]},
  {width: [48, 55, 48, 56, 41], turn: -.72, ripple: [.29, .29, .37, .27, .35, .235, .205]},
  {width: [41, 31, 39, 28, 40, 33, 38, 30, 42], turn: -.77,
    ripple: [.21, .31, .38, .315, .34, .28, .37, .27, .19]},
  {width: [42, 48, 57, 43, 31, 46, 54, 49, 50], turn: -.53,
    ripple: [.19, .23, .20, .24, .17, .18, .15, .145, .045]},
];
// The two gates pin the footprint of both runs. A new vertical profile on
// the black line must not shift the main trail, lift spans or lower forest.
const rockGateSpan = 416.3468809169176;
export const chuteProfile = {
  start: markers[2], end: markers[3], drop: levels[2] - levels[3],
  length: 490, angle: 49, target: 120
};
const chute = {width: [16, 19, 24, 27, 29, 34, 39, 46],
  ripple: [.265, .37, .47, .53, .49, .48, .43, .285]};
const glade = {width: [45, 53, 56, 65, 55, 47, 61, 50, 45],
  ripple: [.207, .24, .20, .31, .245, .21, .28, .19]};

// [first, last, side] in reference metres. Keep the collision limits and
// the physical mesh on the same stakes, including the timber guardrails.
const fences = {
  main: [[14, 79, -1], [26, 96, 1], [204, 284, -1], [505, 587, 1],
    [710, 815, -1], [990, 1065, 1], [1190, 1257, -1], [1427, 1502, 1],
    [1642, 1722, 1], [1784, 1864, -1], [1910, 1986, -1],
    [2180, 2244, 1], [2450, 2566, -1], [2750, 2812, 1],
    [3083, 3139, 1], [3244, 3292, -1], [3470, 3530, -1], [3616, 3664, 1],
    [4060, 4130, 1], [4468, 4540, -1], [4588, 4684, -1], [4596, 4644, 1]],
  black: [[1615, 1687, -1], [1808, 1878, 1], [1998, 2049, -1]],
  blue: [[2980, 3050, -1], [3285, 3346, 1], [3511, 3595, 1], [3708, 3770, -1]],
};

function headingShape(i, lane, t) {
  const a = t * TAU;
  if (lane === 'blue') return M.sin(a) + .115 * M.sin(3 * a);
  if (i === 1) return M.sin(2 * a) + .073 * M.sin(4 * a);
  if (i === 2 && lane === 'main') return M.sin(a) - .108 * M.sin(3 * a);
  if (i === 4) return M.sin(4 * a + .54 * M.sin(2 * a) - .22 * M.sin(a));
  if (i === 5) return M.sin(a) * ease(.055, .16, M.abs(t - .5));
  return M.sin(a);
}

function survey(i, zStart, lane = 'main', targetZ) {
  const first = markers[i], last = markers[i + 1], steps = last - first;
  const length = lane === 'black' ? chuteProfile.length : lane === 'blue' ? 1230 : steps;
  const spec = lane === 'black' ? chute : lane === 'blue' ? glade : shapes[i];
  const drop = levels[i] - levels[i + 1], fork = i === 2 || i === 4;
  const n = steps * 2, make = () => new Float64Array(n + 1);
  const bend = make(), grade = make(), core = make(), camber = make(), yaw = make();
  const x = make(), y = make(), z = make(), distance = make();
  let H = M.sqrt(length * length - drop * drop), amplitude = spec.turn;
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    bend[k] = headingShape(i, lane, t) * ease(0, 11, H * M.min(t, 1 - t));
  }
  const cliff = M.tan(chuteProfile.angle * PI / 180);
  function integrate() {
    if (targetZ !== undefined) {
      let lo = 0, hi = 1.59;
      for (let j = 0; j < 26; j++) {
        const a = (lo + hi) * .5;
        let cosines = 1;
        for (let k = 1; k < n; k++) cosines += M.cos(a * bend[k]);
        if (H * cosines / n > zStart - targetZ) lo = a;
        else hi = a;
      }
      amplitude = (lane === 'main' ? -1 : 1) * (lo + hi) * .5;
    }
    const dh = H / n;
    let raw = 0, free = 0;
    for (let k = 0; k <= n; k++) {
      const t = k / n, h = k * dh;
      yaw[k] = amplitude * bend[k];
      const middle = M.min(h, H - h);
      const w = fork ? ease(77, 122, middle) : ease(0, 76, middle);
      // Both branches share a real plane over the entry and run-out fans.
      // This keeps the ski edges on one surface even with a sideways skid.
      const end = t < .5 ? gradients[i] : gradients[i + 1];
      // Roll over a smooth shoulder, keep a short straight pitch at the
      // centre and blend out over a longer compression at the foot.
      const centre = h - H * .48;
      const steep = lane === 'black' ? 1 - ease(10, centre < 0 ? 66 : 78, M.abs(centre)) : 0;
      let g = span(spec.ripple, t);
      if (i === 3) g += .071 * M.sin(h * TAU / 52) * ease(185, 235, h) * ease(548, 485, h);
      if (i === 0) g += .052 * M.sin((h - 40) * TAU / 131);
      grade[k] = mix(end * M.cos(yaw[k]), mix(g, cliff, steep), w);
      core[k] = w * (1 - steep);
      const weight = k === 0 || k === n ? .5 : 1;
      raw += grade[k] * weight;
      free += core[k] * weight;
      camber[k] = (1 - w) * end * M.sin(yaw[k]);
    }
    const offset = (drop / dh - raw) / free;
    y[0] = levels[i]; z[0] = zStart;
    for (let k = 0; k <= n; k++) {
      grade[k] += core[k] * offset;
      if (!k) continue;
      const dy = (grade[k] + grade[k - 1]) * .5 * dh;
      x[k] = x[k - 1] + dh * .5 * (M.sin(yaw[k]) + M.sin(yaw[k - 1]));
      z[k] = z[k - 1] - dh * .5 * (M.cos(yaw[k]) + M.cos(yaw[k - 1]));
      y[k] = y[k - 1] - dy;
      distance[k] = distance[k - 1] + M.sqrt(dh * dh + dy * dy);
    }
    return distance[n];
  }
  // The supplied lengths include the irregular vertical profile. Solve H,
  // then invert the arc integral to give the runtime a 1 m lookup table.
  for (let iteration = 0; iteration < 8; iteration++) {
    const error = length - integrate();
    if (M.abs(error) < 1e-7) break;
    H += error * length / H;
  }
  const tab = () => new Float64Array(steps + 1);
  const line = {i, lane, first, last, zStart, zEnd: targetZ ?? z[n],
    scale: length / steps, x: tab(), y: tab(), z: tab(), sin: tab(), cos: tab(),
    yaw: tab(), grade: tab(), bank: tab(), curvature: tab(), width: tab()};
  let k = 0;
  for (let j = 0; j <= steps; j++) {
    const s = j * distance[n] / steps;
    while (k < n - 1 && distance[k + 1] < s) k++;
    const t = (s - distance[k]) / (distance[k + 1] - distance[k]);
    const read = a => mix(a[k], a[k + 1], t);
    line.x[j] = read(x); line.y[j] = read(y); line.z[j] = read(z);
    line.yaw[j] = read(yaw);
    line.sin[j] = M.sin(line.yaw[j]); line.cos[j] = M.cos(line.yaw[j]);
    line.grade[j] = read(grade); line.width[j] = span(spec.width, j / steps);
    const dh = H / n;
    const curve = (yaw[M.min(n, k + 1)] - yaw[M.max(0, k - 1)]) / (2 * dh);
    const mid = M.min(k, n - k) * dh;
    const crown = (fork ? ease(77, 122, mid) : ease(0, 76, mid));
    line.curvature[j] = curve;
    line.bank[j] = read(camber) + crown * (bound(-curve * 3.85, -.084, .084) +
      .013 * M.sin((first + j) * .037));
  }
  line.x[steps] = 0; line.z[steps] = line.zEnd; line.y[steps] = levels[i + 1];
  line.curvature[0] = line.curvature[steps] = 0;
  line.yaw[steps] = line.sin[steps] = 0; line.cos[steps] = 1;
  return line;
}

const cell = 16;
// A narrow, coarse Voronoi strip seeds Newton's orthogonal projection. It
// also disambiguates the two inside edges of a tight S on a single leg.
function indexLine(l) {
  const n = l.last - l.first;
  const x0 = M.floor(M.min(...l.x) / cell) - 9;
  const z0 = M.floor(-l.zStart / cell) - 2;
  const nx = M.ceil(M.max(...l.x) / cell) + 10 - x0;
  const nz = M.ceil(-l.zEnd / cell) + 3 - z0;
  const seed = new Uint16Array(nx * nz), dist = new Float32Array(nx * nz).fill(Infinity);
  l.left = M.min(...l.x) - 128; l.right = M.max(...l.x) + 128;
  for (let k = 0; k <= n; k += 4) {
    const x = l.x[k] / cell - x0 - .5, z = -l.z[k] / cell - z0 - .5;
    for (let row = M.max(0, M.round(z) - 9); row <= M.min(nz - 1, M.round(z) + 9); row++) {
      for (let col = M.max(0, M.round(x) - 9); col <= M.min(nx - 1, M.round(x) + 9); col++) {
        const key = row * nx + col, r = (x - col) ** 2 + (z - row) ** 2;
        if (r < dist[key]) {dist[key] = r; seed[key] = k + 1;}
      }
    }
  }
  l.seed = seed; l.nx = nx; l.nz = nz; l.x0 = x0; l.z0 = z0;
}

function project(l, x, z) {
  const col = M.floor(x / cell) - l.x0, row = M.floor(-z / cell) - l.z0;
  const n = l.last - l.first;
  let k = col < 0 || row < 0 || col >= l.nx || row >= l.nz ? -1 : l.seed[row * l.nx + col] - 1;
  if (k < 0) {
    let min = Infinity;
    for (let j = 0; j <= n; j += 12) {
      const d2 = (x - l.x[j]) ** 2 + (z - l.z[j]) ** 2;
      if (d2 < min) {min = d2; k = j;}
    }
    if ((x - l.x[n]) ** 2 + (z - l.z[n]) ** 2 < min) k = n;
  }
  for (let j = 0; j < 5; j++) {
    const dx = x - l.x[k], dz = z - l.z[k];
    const cross = dx * l.cos[k] + dz * l.sin[k];
    const along = dx * l.sin[k] - dz * l.cos[k];
    const g = l.grade[k];
    const u = along * M.sqrt(1 + g * g) / (l.scale * M.max(.18, 1 - l.curvature[k] * cross));
    if (M.abs(u) < 1.2) {
      // One secant against the linear centre samples removes residual
      // discretisation error on the outer edge of the steepest bends.
      const b = u > 0 ? k + 1 : k - 1;
      if (b < 0 || b > n || M.abs(u) < 1e-7) return k;
      const other = (x - l.x[b]) * l.sin[b] - (z - l.z[b]) * l.cos[b];
      const denom = along - other;
      return bound(k + (b - k) * (M.abs(denom) < 1e-7 ? 0 : along / denom), 0, n);
    }
    const next = bound(k + M.round(bound(u, -18, 18)), 0, n);
    if (next === k) break;
    k = next;
  }
  return k;
}

function readLine(l, local, out) {
  const j = bound(local | 0, 0, l.last - l.first - 1), t = bound(local - j, 0, 1);
  out.s = local + l.first; out.segment = l.i; out.scale = l.scale; out.lane = l.lane;
  out.x = mix(l.x[j], l.x[j + 1], t);
  out.y = mix(l.y[j], l.y[j + 1], t);
  out.z = mix(l.z[j], l.z[j + 1], t);
  out.yaw = mix(l.yaw[j], l.yaw[j + 1], t);
  out.curvature = mix(l.curvature[j], l.curvature[j + 1], t);
  out.width = mix(l.width[j], l.width[j + 1], t);
  out._sn = M.sin(out.yaw); out._cs = M.cos(out.yaw);
  out._grade = mix(l.grade[j], l.grade[j + 1], t);
  out._bank = mix(l.bank[j], l.bank[j + 1], t);
  out._twist = (l.bank[j + 1] - l.bank[j]) * M.sqrt(1 + out._grade ** 2) / l.scale;
  if (local < 0 || out.s > 4650) {
    const u = local < 0 ? local : out.s - 4650;
    const r = 1 / M.sqrt(1 + out._grade ** 2);
    out.z -= u * r; out.y -= u * r * out._grade;
  }
  return out;
}

function closest(l, x, z, out) {
  let s;
  if (z > 0) s = -z * M.sqrt(1 + gradients[0] ** 2);
  else if (l.i === 5 && z < l.zEnd) s = l.last - l.first + (l.zEnd - z) * M.sqrt(1 + gradients[6] ** 2);
  else s = project(l, x, z);
  readLine(l, s, out);
  out.d = (x - out.x) * out._cs + (z - out.z) * out._sn;
  out.x = x; out.z = z;
  return out;
}

// Outside the groomed run, let the crossfall settle into low windrows.
// Compress the blending zone on the inside of turns to stay inside their
// evolute (there is no unique perpendicular beyond the radius of a turn).
function dress(p, vertex = false) {
  const d = p.d, u = M.abs(d), s = p.s, edge = u - p.width * .5;
  const open = ease(89, 138, M.min(M.abs(s - 1530), M.abs(s - 2130),
    M.abs(s - 2895), M.abs(s - 3870)));
  const off = ease(-3.5, 1.5, edge) * open;
  const rim = ease(-2.5, 3.5, edge);
  const crown = .18 * open * (1 + .42 * M.sin(.207 * s + d * .17));
  p.y += d * p._bank + crown * rim;
  if (!vertex) {
    const lateral = (edge <= -2.5 || edge >= 3.5 ? 0 :
      crown * ((edge + 2.5) / 6) * ((3.5 - edge) / 6) * M.sign(d));
    p.bank = M.atan(p._bank + lateral);
    p.slope = M.atan((p._grade - p._twist * d) / M.max(.26, 1 - p.curvature * d));
  }
  const ice = p.segment === 4 ? ease(2940, 2951, s) * ease(3008, 2996, s) *
    ease(-9, -4, d) * ease(7, 2, d) : 0;
  const soft = p.lane === 'blue' ? .10 : p.lane === 'black' ? .14 : 0;
  const powder = ease(.47, .88, u * 2 / p.width);
  p.depth = .045 + soft * .35 + .08 * powder + .15 * off - .029 * ice;
  p.packed = bound(.86 - soft - .34 * powder - .32 * off + .12 * ice, .08, .99);
  return p;
}

export function createSnowRoute() {
  let park;
  const main = [], spur = [], ends = [0];
  for (let i = 0; i < 6; i++) {
    if (i === 2) {
      spur[i] = survey(i, ends[i], 'black', ends[i] - rockGateSpan);
      main[i] = survey(i, ends[i], 'main', spur[i].zEnd);
    } else main[i] = survey(i, ends[i]);
    ends.push(main[i].zEnd);
    if (i === 4) spur[i] = survey(i, ends[i], 'blue', ends[i + 1]);
    indexLine(main[i]);
    if (spur[i]) indexLine(spur[i]);
  }
  const fromS = s => s < 540 ? 0 : s < 1530 ? 1 : s < 2130 ? 2 : s < 2895 ? 3 : s < 3870 ? 4 : 5;
  const fromZ = z => z > ends[1] ? 0 : z > ends[2] ? 1 : z > ends[3] ? 2 :
    z > ends[4] ? 3 : z > ends[5] ? 4 : 5;
  const line = (i, plan) => (i === 2 && plan.black) || (i === 4 && plan.blue) ? spur[i] : main[i];
  const other = {}, work = {}, scratch = {};
  function apron(y, x, z) {
    if (x < 27 || x > 88) return y;
    const i = z > ends[2] ? 0 : z > ends[5] ? 4 : 6;
    const dz = M.abs(z - ends[i]);
    return mix(y, levels[i], ease(27, 37, x) * ease(88, 63, x) * ease(46, 17, dz));
  }
  function valley(x, z) {
    const i = fromZ(z), t = (z - ends[i]) / (ends[i + 1] - ends[i]);
    const grade = i === 5 && z < ends[6] ? (ends[6] - z) * -.04 :
      mix(levels[i], levels[i + 1], t);
    const a = M.sin(x * .0101 - z * .012) + .54 * M.cos(z * .023 + x * .017);
    const b = M.sin(.066 * x + z * .051) + .63 * M.cos(.091 * z - .073 * x);
    const high = ease(80, 650, grade);
    const flank = ease(70, 530, M.abs(x)) * (42 + 140 * high);
    return grade + (3.1 + 7 * high) * a + (1.3 + high) * b +
      flank * (.67 + .28 * a + .16 * M.cos(.009 * z)) +
      ease(24, 106, z) * (24 + 7 * a);
  }
  function terrain(p) {
    const edge = M.abs(p.d) - p.width * .5;
    const fan = M.min(M.abs(p.s - 2895), M.abs(p.s - 3870), M.abs(p.s - 2130), M.abs(p.s - 1530));
    const inside = M.max(0, M.sign(p.d) * p.curvature);
    const start = 3 + 14 * ease(63, 8, fan);
    const tight = p.segment === 4 && p.lane === 'main' ? ease(55, 125, fan) : 0;
    const end = M.max(start + 10, M.min(82 - 56 * tight, .88 / M.max(.002, inside) - p.width * .5));
    let w = ease(start, end, edge);
    if (p.s < -25) w = M.max(w, ease(-25, -86, p.s));
    if (p.s > 4810) w = M.max(w, ease(4810, 4930, p.s));
    if (w > 0) {
      const rough = valley(p.x, p.z);
      p.y = mix(p.y, rough, w);
    }
    // The winter crossing has a groomed deck. Only cut the gully outside
    // its timber abutments so contact, the guardrails and the deck agree.
    if (p.s > 4228 && p.s < 4332) {
      p.y -= 13.5 * ease(4228, 4262, p.s) * ease(4332, 4296, p.s) *
        ease(1.52, 6.8, edge) * ease(86, 49, edge);
    }
    p.y = apron(p.y, p.x, p.z);
    return p;
  }
  // Blend the two cuts where the slopes of adjacent pistes meet. Switching
  // on the nearest centre alone would leave a vertical seam in the rocks
  // even though the player never crosses it. The prepared snow is unchanged.
  function linkedHeight(a, b) {
    const da = M.max(0, M.abs(a.d) - a.width * .5 - 1.5);
    const db = M.max(0, M.abs(b.d) - b.width * .5 - 1.5);
    const band = M.min(38, da + db);
    if (da - db <= -band) return a.y;
    if (da - db >= band) return b.y;
    return mix(a.y, b.y, ease(-band, band, da - db));
  }
  function finish(p) {
    dress(p);
    if (M.abs(p.d) > p.width * .5 + 1.5 || p.s < -25 || p.s > 4810) {
      // The snow outside both lanes is a single terrain, no matter which
      // route the ski controller has selected.
      terrain(p);
      if (spur[p.segment]) {
        const l = p.lane === 'main' ? spur[p.segment] : main[p.segment];
        terrain(dress(closest(l, p.x, p.z, scratch)));
        p.y = linkedHeight(p, scratch);
      }
      return p;
    }
    p.y = apron(p.y, p.x, p.z);
    return park?park.dress(p,false):p;
  }
  function at(s, d = 0, plan = defaultPlan, out = {}) {
    const l = line(fromS(s), plan);
    readLine(l, s - l.first, out);
    out.x += d * out._cs; out.z += d * out._sn; out.d = d;
    return finish(out);
  }
  function sample(x, z, plan = defaultPlan, out = {}) {
    return finish(closest(line(fromZ(z), plan), x, z, out));
  }
  function nearest(x, z, out = {}, vertex = false) {
    const i = fromZ(z);
    terrain(dress(closest(main[i], x, z, out), vertex));
    if (spur[i]) {
      terrain(dress(closest(spur[i], x, z, other), vertex));
      const y = linkedHeight(out, other);
      if (M.abs(other.d) < M.abs(out.d)) {
        // Rendering reads the sample immediately, so a borrowed temporary
        // avoids copying every track field on the secondary run.
        if (vertex) out = other;
        else Object.assign(out, other);
      }
      out.y = y;
    }
    return park?park.dress(out,vertex):out;
  }
  function height(x, z) {
    return ground(x, z, work).y;
  }
  // Most of the outer clipmap is kilometres from a run. It needs only the
  // uncut relief, and no expensive projection onto a distant spline.
  function ground(x, z, out, vertex = false) {
    const i = fromZ(z), a = main[i], b = spur[i];
    if (z > 86 || z < ends[6] - 280 ||
        ((x < a.left || x > a.right) && (!b || x < b.left || x > b.right))) {
      out.x = x; out.y = valley(x, z); out.z = z;
      out.width = 0; out.d = 500; out.s = -100; out.packed = .08;
      return out;
    }
    return nearest(x, z, out, vertex);
  }
  function barrier(s, side, plan = defaultPlan) {
    if (s >= 4240 && s <= 4320) return at(s, 0, plan, work).width * .5 + 1.4;
    const spans = fences[line(fromS(s), plan).lane];
    for (let j = 0; j < spans.length; j++) {
      const span = spans[j];
      if (span[0] > s) break;
      if (span[1] >= s && span[2] === side) return at(s, 0, plan, work).width * .5 + 3;
    }
    return Infinity;
  }
  const route={at, sample, nearest, height, valley, ground, barrier, fences};
  park=surveyPark(route);
  route.park=park;
  return route;
}
