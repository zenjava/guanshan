import * as T from 'three';
const { sin, cos, PI, abs, pow, exp, max, min } = Math;
const { smoothstep, lerp, clamp } = T.MathUtils;
const tau = 2 * PI;
const G = (x, s) => exp((-x * x) / (s * s));
const size = 1254;
// Skull sections, from crown to mandible. Dimensions in mm except the first
// and last columns, which give the corresponding landmarks in the diffuse map.
const sections = [
  [-185, 0, -6, -6, -6, 15],
  [-162, 20, 20, -5, -26, 125],
  [-108, 39, 45, -5, -53, 210],
  [-33, 57, 67, -5, -72, 304],
  [56, 66, 79, -5, -83, 355],
  [159, 72, 85, -4, -90, 385],
  [274, 75, 88, -3, -94, 400],
  [394, 76, 88, -2, -96, 407],
  [466, 75, 89, -2, -95, 407],
  [534, 74, 88, -2, -94, 412],
  [621, 74, 89, -1, -91, 415],
  [702, 72.5, 88, 0, -86, 410],
  [780, 70, 88, 0, -79, 399],
  [875, 67.5, 90, -1, -71, 381],
  [947, 65.5, 91, 0, -60, 370],
  [1003, 64.5, 90, 3, -48, 357],
  [1049, 61, 88, 9, -35, 341],
  [1099, 54, 90, 21, -16, 305],
  [1145, 44, 91, 37, 5, 257],
  [1189, 32, 89, 53, 26, 187],
  [1214, 23, 86, 63, 44, 128],
  [1231, 13, 81, 69, 58, 70],
  [1242, 0, 71, 71, 71, 0],
];
function section(v) {
  let i = 1;
  while (i < sections.length - 1 && v > sections[i][0]) i++;
  const a = sections[i - 1],
    b = sections[i],
    left = sections[max(i - 2, 0)],
    right = sections[min(i + 1, sections.length - 1)];
  const len = b[0] - a[0],
    t = clamp((v - a[0]) / len, 0, 1);
  const out = [];
  for (let k = 1; k < 6; k++) {
    const d0 = ((b[k] - left[k]) * len) / (b[0] - left[0]),
      d1 = ((right[k] - a[k]) * len) / (right[0] - a[0]);
    out.push(lerp(a[k], b[k], t * t * (3 - 2 * t)) + t * (1 - t) * (d0 * (1 - t) - d1 * t));
  }
  return out;
}
function eyelids(X) {
  const e = (X - 175) / 81;
  const arc = Math.pow(max(0, 1 - e * e), 0.68);
  const mid = 552 - e * 4 + 12 * e * e;
  return [mid - 27 * arc, mid + 21 * arc];
}
function facialRelief(x, v) {
  const X = abs(x),
    eye = X - 175;
  // Brows and orbital rims enclose an inset, convex cornea.
  let d = 3.1 * G(X - 155, 145) * G(v - 463, 59) - 7.7 * G(eye, 109) * G(v - 554, 73);
  d += 5.7 * G(eye, 81) * G(v - 553, 54);
  if (abs(eye) < 98 && v > 480 && v < 617) {
    const [upper, lower] = eyelids(X);
    d +=
      G(eye, 92) *
      (1.7 * G(v - upper + 3, 8) +
        1.22 * G(v - lower - 5, 8) -
        0.78 * G(v - upper + 18, 9) -
        0.64 * G(v - lower - 18, 10));
  }
  // The malar eminence tapers into the buccal hollow.
  d += 4.9 * G(X - 243, 134) * G(v - 670, 109) - 2.4 * G(X - 294, 103) * G(v - 846, 91);
  d -= 3 * G(X - 337, 78) * G(v - 486, 103);
  // Radix, bridge, cartilaginous tip and paired alae. Extra resolution
  // around the nostrils keeps a recessed opening in the profile view.
  const bridge = smoothstep(v, 409, 696) * (1 - smoothstep(v, 759, 826));
  d += 15.3 * bridge * G(X, 57 + 18 * smoothstep(v, 537, 781));
  d += 7.5 * G(X, 69) * G(v - 742, 56);
  d += 11.2 * G(X - 84, 37) * G(v - 780, 42) + 4.7 * G(X, 28) * G(v - 802, 29);
  d -= 5.9 * G(X - 61, 21) * G(v - 799, 12);
  d -= 1.35 * G(X - 114, 15) * G(v - 793, 37);
  // Paired philtral ridges, vermilion, labiomental crease and chin.
  d += 1.8 * G(X - 25, 14) * G(v - 875, 56) - 0.76 * G(X, 13) * G(v - 884, 39);
  const part = 957 + 4 * sin(X / 25) + X * 0.014;
  d += G(X, 134) * (3.95 * G(v - part + 20, 22) + 5.07 * G(v - part - 28, 27) - 1.4 * G(v - part, 6.8));
  d -= 1.71 * G(X - 153, 20) * G(v - 961, 19);
  d += 3.14 * G(X, 135) * G(v - 1136, 72) - 2.15 * G(X, 97) * G(v - 1045, 28);
  return d;
}
function centre(v) {
  return 633 + 9 * smoothstep(v, 500, 947) - 3 * smoothstep(v, 1030, 1220);
}
function surface(t, v, relief = true, row = section(v)) {
  const [width, fore, side, back, uvWidth] = row;
  const c = cos(t),
    s = sin(t),
    x = uvWidth * s;
  let z = side + (c >= 0 ? (fore - side) * pow(c, 0.81) : (back - side) * pow(-c, 0.94));
  if (relief && c > 0 && v > 315) z += facialRelief(x, v) * smoothstep(c, 0, 0.28);
  return new T.Vector3(s * width * 0.001, 1.492 + (1228 - v) * 0.000166, z * 0.001);
}
function hairline(t) {
  const c = cos(t),
    s = sin(t);
  return (
    143 +
    37 * abs(s) +
    74 * smoothstep(abs(s), 0.54, 0.9) +
    251 * (1 - smoothstep(c, 0.015, 0.55)) +
    137 * G(c - 0.245, 0.089) +
    516 * smoothstep(-c, 0.06, 0.84) +
    23 * sin(t * 5) +
    12 * sin(t * 8) +
    6 * sin(t * 31) +
    3.7 * sin(t * 57)
  );
}
function hairPoint(angle, t, extra = 0) {
  const v = lerp(hairline(angle), -185, sin(t * PI * 0.5));
  const p = surface(angle, v, false);
  const front = max(0, cos(angle));
  const lift = sin(t * PI * 0.5);
  const volume = lerp(
    -0.0013,
    0.0038 +
      0.003 * sin(PI * t) +
      0.006 * front * sin(PI * t) +
      0.0012 * sin(angle * 6 + t * 3) * sin(PI * t),
    smoothstep(t, 0, 0.051),
  );
  const r = volume + extra;
  p.x += sin(angle) * r * cos(t * PI * 0.5) + 0.008 * lift * lift;
  p.z += cos(angle) * r * cos(t * PI * 0.5) - 0.003 * lift;
  p.y += lift * (0.009 + extra * (1 - smoothstep(t, 0.875, 1))) + 0.003 * sin(angle * 2 + 0.2) * sin(PI * t);
  return p;
}
export function sculptHead({ head, point, connect, positions, seamPairs, hasSkin }) {
  const tint = hasSkin ? 0xffeee0 : 0xc48a67;
  function facePoint(p, u, v, ao, material = tint) {
    point(p.x, p.y, p.z, head, material, ao, u / (size * 6.5), (1 - v / size) / 6.5);
  }
  // The albedo is flat. The nose, lips, eyelids, cheeks and silhouette are
  // geometric volumes, lit by the same moving sun as the rest of the scene.
  const levels = [];
  for (let v = 1242; v > -185; v -= v > 438 && v < 1044 ? 5 : 16) levels.push(v);
  levels.push(-185);
  const sideN = 58,
    rearN = 34,
    n = sideN * 2 + rearN;
  for (const v of levels) {
    const row = section(v);
    const start = positions.length / 3;
    seamPairs.push(start, start + n);
    for (let i = 0; i <= n; i++) {
      let t;
      if (i < rearN / 2) t = -PI + (i * PI) / rearN;
      else if (i <= rearN / 2 + sideN * 2) t = Math.asin((i - rearN / 2) / sideN - 1);
      else t = PI - ((n - i) * PI) / rearN;
      const c = cos(t),
        s = sin(t);
      const p = surface(t, v, true, row);
      let u = centre(v) + s * row[4],
        y = v;
      const edge = smoothstep(-c, -0.27, 0.27);
      u = lerp(u, (s < 0 ? 337 : 925) + sin(t) * 56, edge);
      y = lerp(y, 703 + v * 0.097, edge);
      const ao = (0.87 + 0.13 * smoothstep(c, -0.23, 0.75)) * (1 - 0.23 * smoothstep(v, 1160, 1245));
      facePoint(p, clamp(u, 4, size - 4), clamp(y, 4, 1227), ao);
    }
  }
  connect(n, levels.length, 3);
  for (const s of [-1, 1]) {
    // The wet corneal layer is a separate convex almond under both lid rims.
    const cols = 26,
      rows = 10;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const x = s * 175 + (i / cols - 0.5) * 154;
        const [top, bottom] = eyelids(abs(x));
        const v = lerp(bottom - 2, top + 2, j / rows);
        const row = section(v),
          p = surface(Math.asin(x / row[4]), v, true, row);
        p.z += 0.00051 + 0.00092 * sin((i / cols) * PI) * sin((j / rows) * PI);
        facePoint(p, centre(v) + x, v, 1.03);
      }
    connect(cols, rows + 1, 4);
    // Helix, antihelix, concha and lobe. The pinna has real surface relief
    // over a rounded posterior shell and its own region of the skin atlas.
    const rings = 18,
      count = 38,
      back = 9;
    for (let j = 0; j <= rings + back; j++) {
      const bend = max(0, j - rings) / back;
      const r = j <= rings ? j / rings : cos(bend * PI * 0.5);
      const underside = sin(bend * PI * 0.5);
      const first = positions.length / 3;
      seamPairs.push(first, first + count);
      for (let i = 0; i <= count; i++) {
        const a = (tau * i) / count,
          ex = sin(a) * r,
          ey = cos(a) * r;
        const lobe = G(ey + 0.72, 0.31);
        const helix = G(r - 0.82, 0.135);
        const antihelix = G(r - 0.48, 0.105) * smoothstep(ex, -0.55, 0.1);
        const h =
          0.0032 * helix +
          0.0021 * antihelix -
          0.002 * G(r, 0.31) +
          0.0018 * lobe -
          0.003 * smoothstep(r, 0.93, 1);
        const span = (0.0159 + 0.0022 * ey) * ex - 0.003 * lobe;
        const depth = lerp(h, -0.003, smoothstep(underside, 0, 0.24));
        const p = new T.Vector3(
          s * (0.08 + 0.445 * span + depth * 0.86 - 0.014 * underside),
          1.582 + 0.0282 * ey,
          -0.0006 - 0.89 * span + 0.455 * depth - 0.005 * underside,
        );
        const earX = (s < 0 ? 176 : 1095) + s * (38 * ex - 4 * lobe);
        const shade = smoothstep(underside, 0, 0.38);
        facePoint(
          p,
          lerp(earX, (s < 0 ? 298 : 953) + ex * 27, shade),
          lerp(688 - 151 * ey, 788 - 65 * ey, shade),
          0.94 - 0.16 * shade,
        );
      }
    }
    connect(count, rings + back + 1, 3, s < 0);
  }
  // Layer the swept quiff over a continuous tapered scalp. Each clump
  // follows the local curvature, with a narrow root and a lifted, forked tip.
  const scalpN = 112,
    scalpM = 27;
  for (let j = 0; j <= scalpM; j++) {
    const start = positions.length / 3;
    seamPairs.push(start, start + scalpN);
    for (let i = 0; i <= scalpN; i++) {
      const t = (tau * i) / scalpN,
        f = j / scalpM;
      const p = hairPoint(t, f, 0.001 * sin(t * 36 + 4 * f));
      point(p.x, p.y, p.z, head, 0x191412, 0.77 + 0.18 * sin(t * 37 + 6 * f), 0, 0);
    }
  }
  connect(scalpN, scalpM + 1, 5);
  let seed = 32785;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const tones = [0x211b19, 0x181516, 0x211b18, 0x211a16, 0x141212, 0x241f1b];
  for (let i = 0; i < 1040; i++) {
    const t = rand() * tau,
      front = max(0, cos(t));
    const start = i < 395 ? 0 : rand() * 0.79;
    const length = 0.088 + rand() * 0.17 + front * 0.124;
    const width = 0.004 + rand() * 0.025;
    const wave = rand() * 0.13 - 0.063;
    const colour = tones[Math.floor(rand() * tones.length)];
    for (let j = 0; j <= 5; j++) {
      const q = j / 5;
      const f = clamp(start + length * q, 0, 0.994);
      const a = t + q * (0.21 * front + 0.06 + wave);
      const arc = sin(q * PI);
      const w = width * (1 - q * 0.97);
      for (let k = -1; k <= 1; k++) {
        const p = hairPoint(a + w * k, f, 0.00028 + 0.0014 * arc + 0.00059 * (1 - abs(k)) + 0.0013 * q);
        p.y += front * 0.003 * q * q;
        point(p.x, p.y, p.z, head, colour, 0.79 + 0.23 * arc + 0.1 * k, 0, 0);
      }
    }
    connect(2, 6, 5);
  }
}

// Reuse the skull surface when fitting the independent guide hairstyles.
export {surface as skullPoint};

// Sample the same anatomical landmarks for vertex-painted character portraits.
export { surface as skullSurface, section as skullSection, eyelids };
