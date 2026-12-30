// Large herbivores, authored at metre scale with +X facing forward.
// Shoulders, knees, ankles and toes share a continuous skinned surface.
import { Color, Vector3, MathUtils } from 'three';

const { PI, sin, cos, abs, acos, atan2, hypot, max, floor, exp } = Math;
const { smoothstep: S, clamp, lerp } = MathUtils;
const tau = 2 * PI, sides = [-1, 1];
const V = (...args) => new Vector3(...args);
const C = (rgb, k = 1) => new Color(rgb).multiplyScalar(k);
const bind = (a, b, f, start, end) => [a, b, S(f, start, end)];

// Each limb is [hip X/Y, knee X/Y, ankle X/Y, lateral offset, foot radius].
const bull = {
  height: 1.96, stride: 1.88, top: 0x938779, flank: 0x76716e, dust: 0x9c7c5b,
  front: [0.983, 2.04, 0.715, 1.134, 1.041, 0.207, 0.487, 0.237],
  rear: [-1.038, 2.083, -0.722, 1.181, -1.09, 0.218, 0.482, 0.219],
};
const tank = {
  height: 1.22, stride: 1.42, top: 0x968775, flank: 0x716b64, dust: 0x886548,
  front: [0.875, 1.209, 0.617, 0.679, 0.902, 0.135, 0.343, 0.183],
  rear: [-0.83, 1.28, -0.558, 0.685, -0.889, 0.138, 0.353, 0.164],
};

// Ochre on the underside and legs, larger irregular patches on the flanks.
// These colour variations are baked per vertex, not evaluated every frame.
function hide(d, p, top) {
  const { x, y, z } = p;
  const patch = sin(3.7 * x - 1.9 * y + 3.1 * z) * cos(5.2 * y + 2.3 * x);
  const crease = sin(x * 42 + y * 23 + sin(11 * y + 13 * z));
  const low = 1 - S(y / d.height + 0.06 * patch, 0.12, 0.55);
  return C(d.flank).lerp(C(d.top), S(top + 0.13 * patch, -0.46, 0.93))
    .lerp(C(d.dust), low * 0.62)
    .multiplyScalar(0.98 + 0.082 * patch + 0.045 * crease + 0.034 * sin(81 * y + 63 * z));
}

export function elephant(g) {
  const body = g.joint('spine', null, 0, bull.height);
  const head = g.joint('head', body, 1.324, 2.24);
  g.loft([
    [-1.777, 2.011, 0, 0, 0], [-1.725, 2.012, 0, 0.379, 0.324],
    [-1.58, 2.027, 0, 0.691, 0.611], [-1.346, 2.038, 0, 0.842, 0.746],
    [-1.069, 2.029, 0, 0.926, 0.782], [-0.796, 2.005, 0, 0.948, 0.788],
    [-0.512, 1.987, 0, 1.004, 0.851], [-0.239, 1.972, 0, 1.076, 0.913],
    [0.102, 1.947, 0, 1.092, 0.925], [0.424, 1.969, 0, 1.021, 0.865],
    [0.729, 2.021, 0, 0.969, 0.816], [1.016, 2.046, 0, 0.946, 0.797],
    [1.285, 2.043, 0, 0.842, 0.677], [1.466, 2.073, 0, 0.692, 0.548],
    [1.661, 2.116, 0, 0.491, 0.368], [1.822, 2.181, 0, 0.141, 0.122],
  ], body, (t, a, b, p) => {
    const ripple = sin(31 * p.x + 1.85 * sin(3.9 * p.y) + 4 * abs(b));
    const line = S(ripple, 0.32, 1) * abs(b) * (0.23 + 0.77 * S(abs(p.x), 0.2, 0.93));
    p.z *= 1 - 0.014 * line;
    return hide(bull, p, a).multiplyScalar(1 - 0.19 * line);
  }, {seg: 24, steps: 3, uv: 0.66});
  g.loft([
    [1.127, 2.209, 0, 0.386, 0.401], [1.312, 2.262, 0, 0.529, 0.507],
    [1.411, 2.293, 0, 0.54, 0.533], [1.49, 2.316, 0, 0.589, 0.553],
    [1.578, 2.32, 0, 0.678, 0.574], [1.76, 2.356, 0, 0.739, 0.569],
    [1.93, 2.342, 0, 0.769, 0.517], [2.091, 2.318, 0, 0.721, 0.461],
    [2.223, 2.277, 0, 0.633, 0.407], [2.296, 2.25, 0, 0.531, 0.363],
    [2.335, 2.23, 0, 0.408, 0.324], [2.399, 2.21, 0, 0.332, 0.302],
    [2.478, 2.176, 0, 0.24, 0.21], [2.547, 2.111, 0, 0.069, 0.064],
  ], (t) => bind(body, head, t, 0, 0.28), (t, a, b, p) => {
    // Paired cranial domes and a subtle groove above the bridge of the nose.
    const crown = S(a, 0.61, 0.96) * S(t, 0.22, 0.43);
    p.y += crown * (0.067 * S(abs(b), 0, 0.38) - 0.031);
    const socket = exp(-((p.x - 2.135) ** 2 * 76 + (p.y - 2.404) ** 2 * 102));
    const temple = S(sin(p.x * 69 + p.y * 16 + 8 * b * b), 0.34, 1);
    return hide(bull, p, a).multiplyScalar(1 - 0.39 * socket - 0.121 * temple);
  }, {seg: 22, steps: 3, uv: 0.38});
  const jaw = g.joint('jaw', head, 1.778, 1.897);
  g.loft([
    [1.592, 1.885, 0, 0.16, 0.19], [1.782, 1.763, 0, 0.223, 0.366],
    [1.99, 1.715, 0, 0.207, 0.332], [2.159, 1.639, 0, 0.131, 0.238],
    [2.273, 1.599, 0, 0.095, 0.132], [2.308, 1.599, 0, 0.022, 0.046],
  ], jaw, (t, a, b, p) => hide(bull, p, a).lerp(C(0x38231e), S(t, 0.35, 0.72) * S(a, 0.1, 0.91)),
  {seg: 12, steps: 2, hair: (t) => t > 0.58 ? 0.027 : 0, fuzz: 0.28});
  trunk(g, head);
  for (const s of sides) {
    elephantEar(g, head, s);
    eye(g, head, s, 2.138, 2.395, 0.431, 0.048);
    g.loft([
      [1.96, 1.988, 0.235, 0.128, 0.155], [2.113, 1.894, 0.296, 0.161, 0.121],
      [2.273, 1.764, 0.328, 0.124, 0.112], [2.35, 1.701, 0.347, 0.107, 0.092],
      [2.401, 1.662, 0.358, 0.083, 0.079], [2.639, 1.533, 0.397, 0.072, 0.071],
      [2.899, 1.495, 0.407, 0.059, 0.057], [3.119, 1.547, 0.404, 0.042, 0.041],
      [3.338, 1.699, 0.369, 0.023, 0.022], [3.45, 1.827, 0.327, 0.003, 0.003],
    ].map(([x, y, z, a, b]) => [x, y, z * s, a, b]), head,
    (t, a, b, p) => hide(bull, p, a).lerp(C(0xab885e).lerp(C(0xfff2cf), S(t, 0.37, 0.84)),
      S(t, 0.331, 0.345)).multiplyScalar(0.98 + 0.049 * sin(b * 41 + t * 8)),
    {seg: 12, steps: 2, uv: 0.49});
  }
  limbs(g, body, bull);
  switchTail(g, body, bull);
}

// Eight equal vertical spans. Their rest inclinations are subtracted during
// animation so a curled tip can return to the mouth without scaling the skin.
function centre(i) {
  const u = i / 8;
  return [2.34 + 0.24 * (1 - (1 - u) ** 4) - 0.048 * u * u, 2.32 - 2.218 * u];
}
const rest = Array.from({length: 8}, (_, i) => {
  const [x, y] = centre(i), [xx, yy] = centre(i + 1);
  return atan2(xx - x, y - yy);
});
const curl = [0.4, 0.58, 0.72, 0.25, -0.8, -1.79, -2.81, -3.35];
function trunk(g, head) {
  const bones = [];
  for (let i = 0; i < 8; i++)
    bones.push(g.joint('trunk' + i, bones[i - 1] || head, ...centre(i)));
  const rows = [];
  for (let i = 0; i <= 72; i++) {
    const t = i / 72, [x, y] = centre(8 * t);
    const r = (0.067 + 0.168 * (1 - t) ** 1.68 + 0.046 * exp(-t * 17))
      * (1 + 0.038 * sin(i * tau / 3) + 0.021 * cos(i * 0.95));
    rows.push([x, y, 0, r * 0.92, r]);
  }
  g.loft(rows, (t) => {
    const u = 8 * t + 0.5, k = floor(u);
    return bind(bones[k - 1] || head, bones[k] || bones[7], u - k, 0.105, 0.895);
  }, (t, a, b, p) => {
    const furrow = 1 - S(sin(48 * PI * t + 0.78 * a + 0.5 * b), -0.87, 0.27);
    return hide(bull, p, a).lerp(C(0xb08c7a), S(t, 0.74, 1) * 0.61)
      .multiplyScalar(1.016 - 0.24 * furrow);
  }, {seg: 14, steps: 1, uv: 0.175});
  const tip = bones[7];
  const [x, y] = centre(8);
  g.round(x, y, 0, 0.062, 0.023, 0.067, tip, 0x87685d, 10);
  g.round(x + 0.047, y - 0.013, 0, 0.017, 0.041, 0.029, tip, 0x9e7964, 8);
  for (const s of sides)
    g.round(x - 0.002, y - 0.017, s * 0.026, 0.029, 0.008, 0.016, tip, 0x332523, 8);

  // A small tuft is held between the lip and finger during the lift.
  // It retracts inside the tip as the jaw closes, in the same draw call.
  const tuft = g.joint('forage', tip, x + 0.012, y);
  for (let i = -4; i <= 4; i++) {
    const side = i % 2 ? -1 : 1;
    const z = side * (0.159 + 0.048 * cos(i * 3.7));
    const length = 0.067 + 0.031 * i;
    g.loft([
      [x, y, 0, 0.003, 0.002], [x + 0.017, y - 0.029, 0.052 * side, 0.005, 0.002],
      [x + length * 0.51, y - 0.021, z * 0.72, 0.013, 0.002],
      [x + length, y + 0.056 + sin(i * 1.9) * 0.044, z, 0, 0],
    ], tuft, (t) => C(0x688429).lerp(C(0xbdba63), t ** 2), {seg: 5, steps: 2, up: V(0, 1, 0)});
  }
}

function elephantEar(g, head, s) {
  const ear = g.joint('ear' + s, head, 1.83, 2.47, s * 0.51);
  const rim = g.joint('rim' + s, ear, 1.36, 2.41, s * 0.861);
  g.loft([
    [1.996, 2.317, 0.387, 0.075, 0.071], [1.888, 2.365, 0.513, 0.417, 0.105],
    [1.739, 2.325, 0.636, 0.601, 0.11], [1.581, 2.263, 0.744, 0.672, 0.077],
    [1.424, 2.319, 0.839, 0.626, 0.053], [1.247, 2.38, 0.921, 0.57, 0.067],
    [1.067, 2.421, 0.982, 0.495, 0.053], [0.906, 2.467, 1.031, 0.42, 0.045],
    [0.767, 2.492, 1.023, 0.287, 0.042], [0.703, 2.493, 0.986, 0.108, 0.027],
    [0.696, 2.49, 0.981, 0, 0],
  ].map(([x, y, z, a, b]) => [x, y, s * z, a, b]),
  (t) => bind(ear, rim, t, 0.29, 0.72), (t, a, b, p) => {
    const margin = S(abs(a) + t ** 4, 0.75, 1.14);
    const ripple = sin(26 * t + 5 * a * s) * cos(p.y * 15);
    p.z += s * ripple * (0.008 + 0.022 * margin);
    return hide(bull, p, 0.1).lerp(C(0xaa806e), margin * 0.63 + 0.13 * ripple)
      .multiplyScalar(0.71 + 0.29 * S(t, 0.06, 0.45) + 0.066 * ripple);
  }, {seg: 14, steps: 2, up: V(0.58, 0, s), uv: 0.33});
}

export function rhino(g) {
  const body = g.joint('spine', null, 0, tank.height);
  const head = g.joint('head', body, 1.007, 1.433);
  // A single closed hide. Paired lips on either side of each deep crease
  // form the rump armour, shoulder shield and thick collar.
  g.loft([
    [-1.384, 1.221, 0, 0, 0], [-1.348, 1.209, 0, 0.331, 0.312],
    [-1.254, 1.213, 0, 0.521, 0.503], [-1.056, 1.269, 0, 0.647, 0.622],
    [-0.866, 1.303, 0, 0.681, 0.64], [-0.706, 1.277, 0, 0.683, 0.624],
    [-0.639, 1.247, 0, 0.628, 0.57], [-0.598, 1.228, 0, 0.673, 0.613],
    [-0.453, 1.193, 0, 0.702, 0.651], [-0.109, 1.174, 0, 0.746, 0.703],
    [0.196, 1.17, 0, 0.779, 0.717], [0.416, 1.212, 0, 0.773, 0.679],
    [0.478, 1.234, 0, 0.711, 0.606], [0.532, 1.263, 0, 0.804, 0.693],
    [0.697, 1.301, 0, 0.851, 0.717], [0.911, 1.328, 0, 0.816, 0.661],
    [1.071, 1.313, 0, 0.73, 0.562], [1.109, 1.3, 0, 0.652, 0.51],
    [1.153, 1.284, 0, 0.67, 0.54], [1.232, 1.266, 0, 0.608, 0.481],
    [1.285, 1.252, 0, 0.384, 0.291], [1.378, 1.231, 0, 0.054, 0.05],
  ], (t) => bind(body, head, t, 0.76, 1), (t, a, b, p) => {
    const r = 21 * t;
    const gap = Math.min(abs(r - 6), abs(r - 12), abs(r - 17));
    const fold = 1 - S(gap, 0.02, 0.73);
    p.x += (0.115 * a + 0.081 * b * b) * (1 - S(gap, 0.95, 3.05));
    const grain = sin(p.x * 52 + abs(p.z) * 5) * sin(p.y * 43 + 3 * p.x);
    p.z *= 1 + 0.016 * grain;
    return hide(tank, p, a).lerp(C(0x39332c), 0.72 * fold)
      .multiplyScalar(1.01 + 0.089 * grain + 0.133 * (1 - S(abs(gap - 1), 0, 0.6)));
  }, {seg: 26, steps: 3, uv: 0.47});
  g.loft([
    [0.982, 1.386, 0, 0.472, 0.445], [1.155, 1.338, 0, 0.56, 0.529],
    [1.253, 1.322, 0, 0.499, 0.477], [1.295, 1.297, 0, 0.529, 0.494],
    [1.376, 1.277, 0, 0.457, 0.437], [1.463, 1.25, 0, 0.465, 0.425],
    [1.587, 1.212, 0, 0.448, 0.406], [1.724, 1.131, 0, 0.403, 0.388],
    [1.829, 1.065, 0, 0.368, 0.351], [1.97, 0.994, 0, 0.306, 0.303],
    [2.088, 0.941, 0, 0.262, 0.264], [2.201, 0.894, 0, 0.272, 0.263],
    [2.331, 0.847, 0, 0.225, 0.266], [2.425, 0.813, 0, 0.172, 0.209],
    [2.488, 0.783, 0, 0.099, 0.143], [2.519, 0.75, 0, 0.032, 0.068],
    [2.508, 0.727, 0, 0, 0],
  ], (t) => bind(body, head, t, 0, 0.21), (t, a, b, p) => {
    const furrow = 1 - S(abs(t - 0.128), 0.004, 0.054);
    const eyeSocket = exp(-((p.x - 1.835) ** 2 * 123 + (p.y - 1.182) ** 2 * 165));
    return hide(tank, p, a).lerp(C(0x514640), S(t, 0.64, 0.98))
      .multiplyScalar(1 - 0.41 * furrow - 0.38 * eyeSocket);
  }, {seg: 22, steps: 3, uv: 0.29});
  const jaw = g.joint('jaw', head, 1.605, 1.011);
  g.loft([
    [1.442, 1.024, 0, 0.221, 0.258], [1.61, 0.912, 0, 0.204, 0.333],
    [1.825, 0.809, 0, 0.156, 0.273], [2.089, 0.703, 0, 0.109, 0.211],
    [2.309, 0.622, 0, 0.092, 0.217], [2.425, 0.622, 0, 0.064, 0.143],
    [2.457, 0.641, 0, 0.006, 0.013],
  ], jaw, (t, a, b, p) => hide(tank, p, a).lerp(C(0x2a241f), S(a, 0.09, 0.76)),
  {seg: 16, steps: 2, uv: 0.28});
  // Single keratin horn, broad knobbly base, slightly swept tip.
  g.loft([
    [2.213, 0.971, 0, 0.201, 0.184], [2.235, 1.068, 0, 0.208, 0.186],
    [2.24, 1.101, 0, 0.199, 0.176], [2.236, 1.139, 0, 0.158, 0.151],
    [2.231, 1.23, 0, 0.119, 0.112], [2.197, 1.384, 0, 0.086, 0.078],
    [2.146, 1.538, 0, 0.048, 0.042], [2.087, 1.655, 0, 0.019, 0.016],
    [2.068, 1.679, 0, 0.002, 0.002],
  ], head, (t, a, b, p, theta) => C(0x514335)
    .lerp(C(0xc6a577), S(t, 0.24, 0.91))
    .multiplyScalar(0.94 + 0.116 * sin(8 * theta + 0.42 * sin(7 * t)) + 0.048 * cos(t * 52)),
  {seg: 19, steps: 3, uv: 0.22});
  for (const s of sides) {
    eye(g, head, s, 1.833, 1.186, 0.368, 0.043);
    const nostril = g.joint('nostril' + s, head, 2.364, 0.851, s * 0.229);
    g.round(2.356, 0.861, s * 0.232, 0.107, 0.087, 0.066, nostril, 0x5c5148, 12);
    g.round(2.369, 0.855, s * 0.28, 0.066, 0.046, 0.031, nostril, 0x231d1b, 10);
    g.stroke([[2.305, 0.837, s * 0.281], [2.311, 0.892, s * 0.28],
      [2.357, 0.913, s * 0.281], [2.413, 0.895, s * 0.269], [2.43, 0.874, s * 0.258]],
    [0.01, 0.021, 0.023, 0.017, 0.004], nostril, 0x806b57, 7);
    const ear = g.joint('ear' + s, head, 1.48, 1.569, s * 0.248);
    g.loft([
      [1.469, 1.51, s * 0.225, 0.043, 0.052], [1.487, 1.628, s * 0.27, 0.062, 0.065],
      [1.489, 1.74, s * 0.305, 0.077, 0.073], [1.483, 1.82, s * 0.352, 0.123, 0.067],
      [1.461, 1.917, s * 0.392, 0.117, 0.051], [1.411, 1.983, s * 0.423, 0.066, 0.031],
      [1.367, 2.022, s * 0.44, 0, 0],
    ], ear, (t, a, b, p) => {
      const hollow = S(b, 0.19, 1) * S(t, 0.26, 0.53) * (1 - S(t, 0.78, 0.97));
      p.x -= 0.068 * hollow;
      p.z -= s * 0.032 * hollow;
      return C(0x887563).lerp(C(0x30251d), hollow + 0.3 * t);
    }, {seg: 12, steps: 3, up: V(0.88, 0, s * 0.51),
      hair: (t) => t > 0.73 ? 0.034 : 0, fuzz: 0.8});
  }
  limbs(g, body, tank);
  switchTail(g, body, tank);
}

function eye(g, head, s, x, y, z, r) {
  const local = (u, v, w) => [x + u * r, y + v * r, s * (z + w * r)];
  const lid = g.joint('eye' + s, head, ...local(0, 0, 0.16));
  const glance = g.joint('glance' + s, lid, ...local(0, 0, 0.16));
  g.round(...local(0, 0, -0.13), 1.34 * r, 1.17 * r, 0.68 * r, head, 0x46392f, 10);
  g.round(...local(0, 0, 0.19), r, 0.804 * r, 0.6 * r, lid, 0x221b18, 10);
  g.round(...local(0.09, 0, 0.587), 0.68 * r, 0.68 * r, 0.315 * r, glance, 0x955a2c, 10);
  g.round(...local(0.115, 0, 0.73), 0.496 * r, 0.52 * r, 0.236 * r, glance, 0x100e0c, 8);
  g.round(...local(0.28, 0.298, 0.92), 0.167 * r, 0.132 * r, 0.12 * r, glance, 0xfff9de, 6);
  for (const v of sides) {
    const brow = v > 0;
    g.stroke([local(-2, 0.21 * v, -0.41), local(-1.02, 0.87 * v, 0.095),
      local(0.05, 1.08 * v, 0.27), local(1.17, 0.79 * v, -0.04), local(1.84, 0, -0.89)],
    [0.08, 0.31, brow ? 0.48 : 0.27, 0.26, 0.062].map((n) => n * r),
    head, brow ? 0x78685a : 0x66584e, 7);
  }
}

function switchTail(g, body, d) {
  const big = d === bull, scale = big ? 1 : 0.625;
  const x = big ? -1.628 : -1.271, y = big ? 2.464 : 1.62;
  const at = (dx, dy, z = 0) => [x + dx * scale, y + dy * scale, z * scale];
  const tail = g.joint('tail', body, x, y);
  const end = g.joint('brush', tail, ...at(-0.308, -0.892));
  g.stroke([at(0, 0), at(-0.15, -0.226), at(-0.23, -0.524), at(-0.308, -0.892),
    at(-0.339, -1.245), at(-0.291, -1.569)],
  [0.113, 0.075, 0.062, 0.057, 0.042, 0.025].map((r) => r * scale),
  (t) => bind(tail, end, t, 0.41, 0.72), d.flank, 9);
  g.loft([[-0.31, -1.292, 0.034], [-0.293, -1.484, 0.07],
    [-0.259, -1.642, 0.084], [-0.28, -1.833, 0.058], [-0.29, -1.963, 0]]
    .map(([a, b, r]) => [...at(a, b), r * scale, 0.42 * r * scale]), end,
  (t) => C(d.flank).lerp(C(0x312721), S(t, 0, 0.35)),
  {seg: 10, steps: 3, hair: scale * 0.097, fuzz: 0.93});
}

function limbs(g, body, d) {
  const big = d === bull;
  for (const sign of sides) for (const s of sides) {
    const front = sign > 0;
    const key = sign + ':' + s;
    const [x, y, kx, ky, fx, fy, span, r] = front ? d.front : d.rear;
    const z = span * s;
    const shoulder = g.joint('leg' + key, body, x, y, z);
    const knee = g.joint('shin' + key, shoulder, kx, ky, z);
    const foot = g.joint('foot' + key, knee, fx, fy, z);
    // Broad shoulders taper into weight-bearing columns. The knee ring is
    // darker and recessed, and both halves bend about its actual centre.
    const contour = [
      [-0.63, 0.01], [-0.49, 1.21], [-0.22, 1.71], [0, 1.79],
      [0.31, big ? 1.52 : 1.64], [0.53, 1.34], [0.73, 1.18],
      [0.855, 1.125], [0.918, 1.036], [0.987, 1.13], [1.065, 1.013],
      [1.139, 1.023], [1.271, 0.956], [1.5, 0.862], [1.71, 0.823],
      [1.86, 0.865], [1.9, 0.793], [1.981, 0.868], [2.055, 0.731],
    ];
    const rows = contour.map(([u, radius]) => {
      const xx = u < 1 ? lerp(x, kx, max(0, u)) : lerp(kx, fx, u - 1);
      const yy = u < 1 ? lerp(y, ky, u) : lerp(ky, fy, u - 1);
      return [xx, yy, z * (0.916 + 0.084 * S(u, 0, 1)), r * radius, r * radius * 0.897];
    });
    g.loft(rows, (t) => {
      const f = t * (rows.length - 1);
      if (f < 6) return bind(body, shoulder, f, 0.8, 5.04);
      return f < 13 ? bind(shoulder, knee, f, 6.09, 11.27) : bind(knee, foot, f, 14, 18);
    }, (t, a, b, p) => {
      const f = (rows.length - 1) * t;
      const depth = Math.min(abs(f - 8), abs(f - 10), abs(f - 16));
      const wrinkle = 0.19 * (1 - S(depth, 0, 0.81));
      return hide(d, p, 0.2).multiplyScalar((1 - wrinkle) * (0.87 + 0.13 * b * s));
    }, {seg: 13, steps: 2, uv: big ? 0.34 : 0.23});
    g.loft([[1.48, 0.58], [1.07, 0.897], [0.75, 0.978], [0.33, 1.035],
      [0.082, 0.986], [0.02, 0.72], [0.015, 0]]
      .map(([h, w]) => [fx + 0.137 * r * (1 - S(h, 0.1, 1.4)), h * fy, z, w * r, 0.95 * w * r]),
    foot, (t, a, b, p) => hide(d, p, 0.07).multiplyScalar(1 - 0.43 * S(t, 0.58, 0.93)),
    {seg: 14, steps: 1, uv: 0.23});

    // Five / four toenails on the large padded foot, three more prominent
    // hooves on the rhinoceros. Keep their bases just above the flat sole.
    const count = big ? front ? 5 : 4 : 3;
    for (let j = 0; j < count; j++) {
      const u = 2 * j / (count - 1) - 1;
      const a = u * (big ? 1.07 : 0.742);
      const width = (big ? 0.218 : 0.387) * (1 - 0.18 * abs(u));
      const size = (big ? 0.69 : 0.96) * (1 - 0.2 * abs(u));
      const cx = fx + 0.117 * r;
      g.loft([[1, 0.85, 0.02, 0.1], [0.84, 0.94, 0.113, 0.86],
        [0.43, 0.99, big ? 0.119 : 0.23, 1], [0.12, 0.971, big ? 0.136 : 0.26, 0.96],
        [0.046, 0.938, 0.086, 0.72], [0.032, 0.921, 0.01, 0.05]]
        .map(([h, off, depth, w]) => [cx + off * r * cos(a), fy * h * size,
          z + 0.94 * off * r * sin(a), r * depth, r * width * w]),
      foot, (t, top, b) => C(big ? 0xc6af87 : 0x99866a)
        .lerp(C(0x4b392d), 0.37 + 0.24 * S(t, 0.73, 1) + 0.09 * sin(8 * b)),
      {seg: 7, steps: 1, up: V(-sin(a), 0, cos(a))});
    }
  }
}

// A two-link inverse solve in each sagittal plane. The contact interval
// translates the foot backward by the exact world displacement. A Hermite
// swing keeps that same horizontal velocity at toe-off and touch-down.
function footstep(j, d, front, side, phase, duty, stride, move, run, dip, pitch) {
  const key = (front ? 1 : -1) + ':' + side;
  const [x, y, kx, ky, fx, fy] = front ? d.front : d.rear;
  const a = hypot(kx - x, ky - y), b = hypot(fx - kx, fy - ky);
  const swing = phase > duty;
  const u = swing ? (phase - duty) / (1 - duty) : phase / duty;
  const step = swing ? S(u, 0, 1) - 0.5 - (1 - duty) / duty * (2 * u * u - 3 * u + 1) * u : 0.5 - u;
  const clearance = swing ? move * sin(PI * u) ** 2 : 0;
  const raise = clearance * (d === bull ? 0.141 + 0.087 * run : 0.115 + 0.11 * run);
  const dx = fx + step * stride * duty * move - x * cos(pitch) + (y - d.height) * sin(pitch);
  const dy = fy + raise - d.height + dip - x * sin(pitch) - (y - d.height) * cos(pitch);
  const L = clamp(hypot(dx, dy), abs(a - b) + 1e-5, a + b - 1e-5);
  const bend = acos(clamp((L * L + a * a - b * b) / (2 * a * L), -1, 1));
  const thigh = atan2(dy, dx) + (front ? -bend : bend);
  const shin = atan2(dy - a * sin(thigh), dx - a * cos(thigh));
  const hipAngle = thigh - atan2(ky - y, kx - x) - pitch;
  const kneeAngle = shin - atan2(fy - ky, fx - kx) - hipAngle - pitch;
  j['leg' + key].rotation.z = hipAngle;
  j['shin' + key].rotation.z = kneeAngle;
  j['foot' + key].rotation.z = -hipAngle - kneeAngle - pitch + (u - 0.61) * 0.62 * clearance;
}

function gait(d) {
  const big = d === bull;
  function pose({joints: j, t, phase, speed, feed, alert, stride}) {
    const move = S(speed, 0.04, big ? 0.82 : 0.69);
    const run = S(speed, 1.54, big ? 4.68 : 5.56);
    const span = stride * (1 + 0.72 * S(speed, 1.2, 5.3));
    const duty = big ? 0.682 - 0.172 * run : 0.654 - 0.23 * run;
    const breathing = sin((big ? 1.32 : 1.67) * t + 0.17 * sin(0.79 * t));
    const pitch = move * (big ? 0.012 * sin(phase * 2 + 0.55) :
      0.011 * sin(2 * phase) + 0.047 * run * sin(phase - 0.93));
    const dip = move * (big ? 0.049 + 0.026 * run + 0.015 * cos(2 * phase) :
      0.043 + 0.022 * run + 0.012 * cos(2 * phase) + 0.031 * run * cos(phase));
    j.spine.position.y = d.height - dip;
    j.spine.rotation.z = pitch;
    j.spine.scale.z = 1 + 0.008 * breathing;
    // Elephant keeps a lateral four-beat gait even at speed. The rhinoceros
    // draws each pair closer together in time as its stride lengthens.
    for (const sign of sides) for (const s of sides) {
      const front = sign > 0;
      const lag = (front ? big ? 0.23 : 0.25 + 0.18 * run : 0)
        + (s > 0 ? big ? 0.5 : 0.5 - 0.351 * run : 0);
      const p = phase / tau - lag;
      footstep(j, d, front, s, p - floor(p), duty, span, move, run, dip, pitch);
    }
    const browse = feed * (1 - move) * (1 - alert);
    const watch = sin(0.857 * t + 0.57 * sin(1.54 * t));
    const nod = move * cos(2 * phase + 1.1);
    const chew = 0.5 + 0.5 * sin(5.84 * t + 0.77 * sin(1.76 * t));
    if (big) {
      const cycle = (0.137 * t) % 1;
      const raised = browse * S(cycle, 0.22, 0.55) * (1 - S(cycle, 0.73, 0.99));
      const probe = browse * (1 - raised);
      const angle = 0.026 + 0.124 * alert + 0.097 * run + 0.019 * nod
        + 0.013 * breathing - 0.06 * probe;
      j.head.rotation.z = angle - pitch;
      j.head.rotation.y = 0.105 * watch * (1 - 0.75 * run);
      j.jaw.rotation.z = -0.14 * raised * chew - 0.036 * run;
      const carrying = browse * S(cycle, 0.196, 0.246) * (1 - S(cycle, 0.61, 0.702));
      j.forage.scale.setScalar(max(0.001, carrying));
      let before = 0;
      for (let i = 0; i < 8; i++) {
        const bone = j['trunk' + i];
        const lag = 0.17 * i;
        const sweep = 0.116 * sin(t * 1.47 - lag) + move * 0.183 * sin(phase - lag);
        const loose = rest[i] + sweep * (1 - probe * 0.89) + 0.21 * run
          - (0.68 + 2.18 * run) * S(i, 3, 7) * (1 - probe);
        const rotation = lerp(loose, curl[i], raised) - rest[i] - angle;
        bone.rotation.z = rotation - before;
        bone.rotation.x = (0.019 * sin(t * 1.84 - lag) + 0.035 * probe * sin(2.8 * t - lag))
          * (1 - raised);
        before = rotation;
      }
    } else {
      const graze = browse * S(sin(1.04 * t + 0.43 * sin(1.84 * t)), -0.83, 0.27);
      const up = 0.037 + 0.066 * alert - 0.207 * run + 0.026 * nod + 0.024 * breathing;
      j.head.rotation.z = lerp(up, -0.414 + 0.019 * chew, graze) - pitch;
      j.head.rotation.y = (0.084 + 0.069 * alert) * watch * (1 - 0.67 * run);
      j.jaw.rotation.z = -0.067 * chew * browse - 0.009 * run;
    }
    const blink = max(0, cos(t * 1.53 + 0.38 * sin(0.63 * t))) ** 177;
    for (const s of sides) {
      const ear = j['ear' + s];
      const flick = max(0, sin(t * 2.07 + 0.38 * sin(t * 1.7) + s * (big ? 0.33 : 1.51))) ** 6;
      if (big) {
        ear.rotation.y = s * (0.136 + 0.424 * flick + 0.221 * alert + 0.081 * move * sin(phase));
        ear.rotation.x = s * (0.082 * cos(2.38 * t + s) - 0.093 * flick);
        j['rim' + s].rotation.y = s * (0.117 * sin(3.73 * t + 0.34 * s) - 0.249 * flick);
      } else {
        ear.rotation.x = s * (0.171 * sin(2.75 * t + s) + 0.31 * flick);
        ear.rotation.z = 0.08 + 0.23 * flick + 0.34 * run - 0.245 * alert;
        j['nostril' + s].scale.y = 1 + 0.063 * breathing + 0.112 * run;
      }
      j['eye' + s].scale.y = 1 - 0.974 * blink;
      j['glance' + s].position.x = 0.004 * watch;
    }
    const swat = max(0, sin(1.98 * t + 0.61 * sin(1.36 * t))) ** 6;
    j.tail.rotation.x = 0.175 * sin(t * 2.58) + 0.44 * swat + 0.117 * move * sin(phase);
    j.tail.rotation.z = -0.098 - 0.14 * swat - 0.32 * run;
    j.brush.rotation.x = 0.28 * sin(t * 2.51 - 0.93) + 0.46 * swat;
    return 0;
  }
  return {stride: d.stride, pose};
}

export const giantMotion = {elephant: gait(bull), rhino: gait(tank)};
