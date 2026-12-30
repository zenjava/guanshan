// 成器厝 / 产墘头新厝. The facade follows 南安融媒 frames 19–22.
// Position is a candidate match in the satellite image, not a surveyed fact.
// Local +Z crosses the forecourt. All positional choices live in this row.
import {
  box,
  cut,
  markDeck,
  mats,
  origin,
  paint,
  patch,
  quad,
  ring,
  rod,
  sides,
  tint,
  tri,
} from '../../graphics/mesh-core.js';
const plot = { x: 1.2, z: -74.3, y: 14.1, yaw: -1.833 };
const { abs, max, min, sin, cos, PI } = Math;
const C = cos(plot.yaw),
  S = sin(plot.yaw);
const at = (x, y, z) => [plot.x + C * x + S * z, plot.y + y, plot.z - S * x + C * z];
const local = (x, z) => [C * (x - plot.x) - S * (z - plot.z), S * (x - plot.x) + C * (z - plot.z)];
const place = (x = 0, z = 0, r = 0) => origin(...at(x, 0, z), plot.yaw + r);
export const chengqiView = { eye: at(14.75, 2.145, 13.42), target: at(5.8, 1.97, 7.4) };
export function chengqiTerrain(x, z, h) {
  if (abs(x - plot.x) > 28 || abs(z - plot.z) > 28) return h;
  const [u, v] = local(x, z);
  const t = max(0, min(1, max(abs(u) - 16.55, -9.65 - v, v - 13.15) / 7.6));
  return plot.y + (h - plot.y) * (t * t * (3 - 2 * t));
}
export function chengqiOccupied(x, z, margin = 0) {
  const [a, b] = local(x, z);
  return abs(a) < 15.61 + margin && b > -8.67 - margin && b < 12.48 + margin;
}
export function chengqiBlocked(x, z, margin = 0) {
  const [a, b] = local(x, z),
    u = abs(a),
    m = margin;
  if (u > 15.35 + m || b < -8.28 - m || b > 12.34 + m) return false;
  if (b > 12.02 - m) return u < 13 + m;
  if (b > 7.86 + m) return false;
  if (b < -3.06 + m) return true;
  if (b < 1.91 - m) {
    if (u > 4.53 - m) return true;
    if (abs(b + 2.506) < .132 + m && abs(u - 1.624) < .132 + m) return true;
    if (abs(b - 1.853) < .132 + m && abs(u - 2.505) < .132 + m) return true;
    return abs(u - 3.66) < 0.12 + m && abs(b) < 1.89 + m && abs(b - Math.round(b / 1.78) * 1.78) < 0.14 + m;
  }
  if (b > 6.32 + m && (u < 2.55 - m || abs(u - 10.77) < 1.34 - m)) return false;
  // One open leaf of the main entrance admits the visitor to the skywell.
  if (b > 5.86 - m) return a < -0.89 + m || a > -0.014 - m;
  if (b > 5.16 - m && abs(a + .927) < .059 + m) return true;
  return u > 2.58 - m;
}

const white = 0xeee9dc,
  green = 0x87968e,
  stone = 0xb5b4aa,
  dark = 0x51412f;
const hash = (k) => {
  const q = sin(k * 12.261 + 28.174) * 23441.14;
  return q - Math.floor(q);
};
const fade = (c, k, n = 0.155) => tint(c, 1 + n * (hash(k) * 2 - 1));
function rectangle(x, y, z, w, h, col, mat = '', u = 0, v = 0, W = 1, H = 1) {
  quad(
    [x - w / 2, y - h / 2, z],
    [x + w / 2, y - h / 2, z],
    [x + w / 2, y + h / 2, z],
    [x - w / 2, y + h / 2, z],
    col,
    mat,
    W,
    H,
    u,
    v,
  );
}
// The extended walk sampler reads road triangles. Cut stone faces remain on
// their own material and meet the horizontal treads without an overlapping top.
function floor(x, y, z, w, d, c) {
  quad(
    [x - w / 2, y, z + d / 2],
    [x + w / 2, y, z + d / 2],
    [x + w / 2, y, z - d / 2],
    [x - w / 2, y, z - d / 2],
    c,
    'road',
    w / 2.35,
    d / 2.35,
    x * 0.734,
    z * 0.477,
  );
}
function platform() {
  place();
  box(0, -0.815, 1.98, 30.8, 1.62, 20.78, 0xdacbc1, 'rock');
  box(0, 0.273, -0.183, 30.57, 0.56, 15.93, 0xded6c0, 'grain');
  floor(0, 0.562, -0.183, 30.57, 15.93, 0xb1a792);
  // Individual granite pavers in staggered rows, dark mortar, inset wash line.
  box(0, 0.007, 10.12, 30.78, 0.026, 4.58, 0x5b564c, 'pave');
  for (let j = 0; j < 9; j++) {
    const d = 0.503;
    for (let i = 0; i <= 20; i++) {
      const w = 30.74 / 20,
        x0 = max(-15.37, -15.37 + (i - (j % 2) * 0.5) * w),
        x1 = min(15.37, -15.37 + (i + 1 - (j % 2) * 0.5) * w);
      if (x1 <= x0) continue;
      const x = (x0 + x1) * 0.5,
        z = 7.822 + (j + 0.5) * d;
      floor(
        x,
        0.035 + hash(i * 78 + j) * 0.006,
        z,
        x1 - x0 - 0.008,
        d - 0.009,
        fade(0xb8b2a5, i * 46 + j, 0.285),
      );
    }
  }
  for (const side of sides) {
    cut(side * 7.53, 0.455, 7.798, 14.92, 0.167, 0.17, white, 'grain');
    for (let i = 0; i < 10; i++) {
      const x = side * (i + 0.5) * 1.298;
      box(x, 0.259, 12.188, 1.294, 0.489, 0.315, fade(0xd3cbb8, x), 'stone');
      cut(x, 0.513, 12.188, 1.295, 0.1, 0.388, fade(0xd6c9b9, i + side), 'step');
    }
  }
  for (const x of [0, -10.77, 10.77]) {
    const w = x ? 1.53 : 2.04;
    // Bridge the lip of the projecting plinth. The terrain walker follows
    // the same short top landing as the visible approach to each doorway.
    floor(x, .56, 7.824, w - .12, .128, 0xb4aa98);
    for (let i = 0; i < 3; i++) {
      const z = 8.62 - 0.303 * i,
        h = 0.163 * (i + 1),
        width = w - 0.052 * i;
      box(x, h * 0.5, z, width - 0.065, h, 0.298, 0x9c9689, 'stone');
      cut(x, h - 0.016, z + 0.009, width, 0.101, 0.325, fade(0xc3baa6, i + x), 'step', 0.013);
      floor(x, h + 0.036, z + 0.01, width - 0.023, 0.309, fade(0xafa698, i - x));
      // Patina is heaviest on the lower, exposed edges.
      for (let j = 0; j < 21; j++) {
        const k = i * 32 + j + x;
        rectangle(
          x + (0.46 - hash(k) * 0.92) * width,
          h - 0.024 + hash(k + 1) * 0.042,
          z + 0.172,
          0.014 + 0.056 * hash(k + 2),
          0.012 + 0.04 * hash(k + 3),
          fade(0xb0a791, k, 0.38),
          'step',
          k,
          0.7,
          0.071,
          0.037,
        );
      }
    }
  }
}

// Lettering is drawn locally with the project's calligraphy font. The two
// stone couplets and the side door's old New Year slips are visible in the
// local TV coverage. Retain the traditional right-to-left lintel direction.
export const letteringRequests=new Map();
export function prepareLettering(text,w,h,kind) {
  const key = 'cq-' + text + kind,
    vertical = h > w;
  const greenPanel = kind === 'panel',
    paper = kind === 'paper',
    lintel = kind === 'lintel';
  if(typeof document==='undefined')letteringRequests.set(key,[text,w,h,kind]);
  else if (!mats[key])
    mats[key] = paint(
      vertical ? 144 : 768,
      vertical ? Math.round(144 * h / w) : 182,
      (c, W, H) => {
        c.fillStyle = paper ? '#b26f62' : greenPanel ? '#949e91' : lintel ? '#989683' : '#e4dcce';
        c.fillRect(0, 0, W, H);
        c.font = (vertical ? min(115, (H * 0.89) / text.length) : 154) + 'px brush,STKaiti,KaiTi,serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        const draw = (color, d) => {
          c.fillStyle = color;
          [...text].forEach((ch, i) =>
            c.fillText(
              ch,
              (vertical ? 0.5 : 1 - (i + 0.5) / text.length) * W + d,
              (vertical ? 0.046 + (0.9 * (i + 0.5)) / text.length : 0.47) * H + d,
            ),
          );
        };
        draw('#e4ddc8', 2);
        draw(paper ? '#f4e2ce' : greenPanel ? '#56655e' : lintel ? '#3f453a' : '#7c796f', 0);
        if (lintel) {
          c.strokeStyle = '#b7b49e';
          c.lineWidth = 4;
          c.strokeRect(7, 7, W - 14, H - 14);
        }
      },
      19,
    );
  return key;
}
function lettering(text, x, y, z, w, h, kind = 'pale') {
  rectangle(x,y,z,w,h,0xffffff,prepareLettering(text,w,h,kind));
}

function panel(s) {
  // Grey-green side stones in stepped recesses, with small floral reliefs.
  const x = s * 1.916,
    z = 6.172;
  box(x, 2.118, z - 0.127, 1.19, 2.922, 0.244, green, 'grain');
  for (const e of sides) {
    for (const [dx, dz, r] of [
      [0.55, 0.006, 0.082],
      [0.405, 0.013, 0.047],
      [0.362, 0.022, 0.031],
    ]) {
      box(x + e * dx, 2.18, z + dz, r, 1.96 + dx * 0.75, 0.045, fade(green, dx + e), 'grain');
      box(x, 2.18 + e * (0.98 + 0.375 * dx), z + dz, 2 * dx, r, 0.045, green, 'grain');
    }
    for (let i = 0; i < 9; i++) {
      let xx = x + e * 0.474,
        yy = 1.29 + 0.22 * i;
      for (let j = 0; j < 6; j++) {
        const p = (t) => [xx + cos(t) * 0.046, yy + sin(t) * 0.072, z + 0.018];
        tri(
          [xx, yy, z + 0.031],
          p(((j + 0.18) * PI) / 3),
          p(((j + 0.76) * PI) / 3),
          fade(0x849387, i + j, 0.08),
          'grain',
        );
      }
    }
  }
  const words = s > 0 ? ['言忠信', '行篤敬'] : ['君子有九思', '視思明聽思聰'];
  for (let i = 0; i < 2; i++)
    lettering(words[i], x + 0.129 - i * 0.258, 2.22, z + 0.008, 0.19, 1.57, 'panel');
  cut(x, 0.992, z + 0.01, 1.18, 0.58, 0.118, stone);
  cut(x, 1.291, z + 0.017, 1.201, 0.087, 0.167, white);
}

function portal(x) {
  const main = x === 0,
    half = main ? 2.64 : 1.466;
  const jamb = main ? 0.91 : 0.633,
    z = 6.108,
    top = main ? 3.925 : 3.63;
  place(x);
  for (const s of sides) {
    const edge = half * s;
    box(edge, 2.119, 6.937, 0.244, 3.14, 1.758, 0xf7e4d0, 'brick');
    box(edge, 0.953, 6.983, 0.269, 0.826, 1.777, white, 'grain');
    box(edge, 1.372, 6.976, 0.3, 0.09, 1.8, green, 'grain');
    const w = half - jamb;
    box(s * (jamb + w / 2), 2.16, z - 0.135, w, 3.28, 0.246, main ? stone : white, 'grain');
    cut(s * (jamb + 0.094), 1.923, z, 0.19, 2.774, 0.292, main ? white : stone);
    if (main) {
      panel(s);
      cut(s * 1.23, 2.179, z + 0.144, 0.223, 3.07, 0.162, white);
      lettering(s > 0 ? '古寨青嵐浮玳瑁' : '名坵朱柱響琵琶', s * 1.23, 2.17, z + 0.227, 0.196, 2.53);
      lettering(s > 0 ? '萬仞青峰蜚鷓尾' : '一泓綠水注龍潭', s * 1.005, 1.925, z + 0.148, 0.162, 2.178);
      const u = s * 0.822;
      rod([u, 3.304, z + 0.094], [u, 3.304, z + 0.324], 0.139, 0x67766e, 0.127, 8);
      ring(u, 3.304, z + 0.325, 0.104, 0.017, green, 8);
    } else {
      box(s * 1.113, 2.431, z - 0.003, 0.524, 1.869, 0.053, 0xffe9de, 'brick');
      for (let n = 0; n < 34; n++) {
        const k = n + x * 49 + s;
        rectangle(
          s * 1.113 + (hash(k) - 0.5) * 0.372,
          1.692 + 1.44 * hash(k + 1),
          z + 0.027,
          0.081 + hash(k + 2) * 0.125,
          0.052 + hash(k + 3) * 0.147,
          0xf0e2cd,
          'plaster',
          k,
          0.18,
          0.089,
          0.118,
        );
      }
    }
    if (main && s < 0) {
      for (let i = 0; i < 7; i++)
        box(-0.929, 1.893, z - 0.108 - 0.128 * i, 0.084, 2.497, 0.124, fade(0x795236, i), 'timber');
      for (let y of [0.856, 1.718, 2.814]) box(-0.88, y, z - 0.494, 0.042, 0.08, 0.903, dark, 'timber');
      continue;
    }
    const height = main ? 2.529 : 2.381;
    for (let j = 0; j < 7; j++) {
      const px = (s * (j + 0.5) * jamb) / 7;
      box(
        px,
        0.642 + height / 2,
        z - 0.128,
        jamb / 7 - 0.003,
        height,
        0.089,
        fade(main ? 0x6c462e : 0x594333, j + x + s, 0.26),
        'timber',
      );
    }
    if (!main) lettering(s === 1 ? '一帆' : '風順', s * 0.318, 2.382, z - 0.08, 0.31, 0.48, 'paper');
    const dx = s * 0.107;
    rod([dx, 1.688, z - 0.106], [dx, 1.688, z - 0.04], 0.061, 0x392f25, 0.051, 10);
    ring(dx, 1.652, z - 0.037, 0.053, 0.01, 0x766245, 14);
  }
  if (!main) {
    box(0, 1.657, z - 0.028, 0.376, 0.051, 0.037, 0x3b342f);
    cut(0.052, 1.599, z, 0.057, 0.082, 0.027, stone);
  }
  const y = main ? 3.175 : 3.025;
  cut(0, y + 0.122, z, 2 * jamb + 0.438, 0.256, 0.326, main ? white : stone);
  box(0, (top + y + 0.23) / 2, z - 0.078, 2 * half, top - y - 0.224, 0.218, 0xe8cec1, 'brick');
  cut(0, 0.604, z, jamb * 2 + 0.17, 0.1, 0.364, white);
  if (main) {
    cut(0, 3.614, z + 0.028, 1.762, 0.427, 0.176, green);
    lettering('紫氣凌雲', 0, 3.615, z + 0.118, 1.65, 0.375, 'lintel');
  }
  box(0, top - 0.143, 7.525, half * 2, 0.207, 0.226, 0x724832, 'timber');
  box(0, top - 0.049, 6.955, half * 2, 0.078, 2.261, 0x422d25, 'timber');
  for (let i = -Math.floor(half / 0.213); i <= Math.floor(half / 0.213); i++)
    box(0.213 * i, top - 0.126, 7.014, 0.079, 0.09, 2.21, fade(0x865437, i), 'timber');
  for (const s of sides) {
    for (let i = 0; i < 4; i++)
      box(
        s * (half - 0.183),
        top - 0.327 + 0.072 * i,
        7.532,
        0.17 + 0.11 * i,
        0.071,
        0.204 + 0.04 * i,
        fade(0x885a3a, i),
        'timber',
      );
    rod(
      [s * (half - 0.19), top - 0.36, 7.529],
      [s * (half - 0.19), top - 0.463, 7.529],
      0.092,
      dark,
      0.035,
      8,
    );
  }
  place();
}

// Five bays facing the apron. The outside face is broken around the narrow
// openings so the stone bars sit inside an actual reveal and cast a shadow.
function windowBay(x, w, top, k) {
  const face = 7.731,
    y = 2.434,
    ww = 0.811,
    h = 1.074;
  box(x, 1.001, 4.861, w, 0.936, 5.735, white, 'grain');
  box(x, (top + 1.402) / 2, 4.692, w, top - 1.402, 5.189, 0xf6d0b9, 'brick');
  box(x, y, 7.297, ww + 0.025, h + 0.137, 0.047, 0x29211c, 'timber');
  for (const s of sides) {
    const W = (w - ww) / 2;
    box(x + (s * (ww + W)) / 2, (top + 1.401) / 2, face - 0.228, W, top - 1.401, 0.456, 0xffece3, 'brick');
    const p = x + s * (w * 0.5 - 0.074);
    box(p, (top + 1.39) / 2, face + 0.006, 0.146, top - 1.39, 0.055, 0xffe2cf, 'smoked');
    box(p, 1.063, face + 0.011, 0.136, 1.067, 0.084, white, 'grain');
    box(p, 1.609, face + 0.017, 0.18, 0.063, 0.131, green, 'grain');
    const a = x + s * (ww / 2 - 0.058);
    const frame = k % 2 ? 0xe9e1d1 : 0xa9aba2;
    cut(a, y, face - 0.076, 0.121, h, 0.225, frame);
    cut(x, y + s * (h / 2 - 0.058), face - 0.075, ww - 0.218, 0.116, 0.223, frame);
    box(x, 1.005 + s * 0.356, face - 0.011, w - 0.159, 0.039, 0.083, stone, 'grain');
    box(x + s * (w * 0.5 - 0.178), 2.483, face + 0.016, 0.051, 1.777, 0.045, 0xf7d1b7, 'brick');
  }
  for (let i = -1; i <= 1; i++)
    box(x + 0.139 * i, y, face - 0.077, 0.055, h - 0.177, 0.086, fade(0xc0c0a9, i + x), 'grain');
  const low = y - h / 2,
    high = y + h / 2;
  box(x, (low + 1.402) / 2, face - 0.228, ww, low - 1.402, 0.456, 0xfff4e9, 'brick');
  box(x, (high + top) / 2, face - 0.228, ww, top - high, 0.456, 0xf8e6db, 'brick');
  for (const [v, b, d, color, mat] of [
    [0.232, 0.408, 0.22, white, 'grain'],
    [0.467, 0.093, 0.225, stone, 'grain'],
    [1.414, 0.114, 0.132, green, 'grain'],
    [1.517, 0.052, 0.088, 0xe3b196, 'brick'],
    [top - 0.393, 0.059, 0.083, 0xf7d7c1, 'brick'],
    [top - 0.192, 0.162, 0.154, white, 'grain'],
    [top - 0.069, 0.084, 0.197, green, 'step'],
  ])
    box(x, v, face + 0.012, w - 0.006, b, d, color, mat);
  // Remaining flakes of lime on the corner fillets and below the coping.
  for (let i = 0; i < 94; i++) {
    const r = i + 97.41 * x,
      edge = hash(r) > 0.5 ? 1 : -1;
    const X = x + (i % 3 ? (hash(r + 1) - 0.5) * w : edge * (w * 0.5 - 0.184)),
      Y = i % 3 ? top - 0.409 - 0.254 * hash(r + 2) : 1.59 + 1.72 * hash(r + 2);
    const dx = 0.007 + 0.059 * hash(r + 3),
      dy = 0.007 + 0.033 * hash(r + 4);
    if (abs(X - x) < ww * 0.55 && Y < high + 0.044) continue;
    const z = face + 0.031 + (i % 3 ? 0 : 0.017);
    tri(
      [X - dx, Y, z],
      [X + dx, Y - 0.29 * dy, z],
      [X - 0.68 * dx, Y + dy, z],
      fade(0xf9dac1, r, 0.36),
      'plaster',
    );
  }
}

// Each slope is tessellated in the direction of the water channels. The
// upturned shoulders follow the same curve as the closing hard gable.
function roof(name, x, z, w, d, eave, rise, bow, turn = 0) {
  place(x, z, turn);
  const half = w / 2,
    b = d / 2,
    major = bow > 0.28;
  const n = Math.ceil(w / 0.254),
    m = major ? 6 : 4;
  const h = (u, t) => eave + rise * (1 - t) ** 1.382 + bow * abs(u) ** 6.3 * (1 - 0.73 * t);
  for (const s of sides) {
    const pos = (u, t, dy = 0) => [u * half, h(u, t) + dy, s * t * b];
    markDeck('chengqi ' + name);
    for (let i = 0; i < n; i++) {
      const u = (j) => (2 * (i + j * 0.5)) / n - 1;
      const color = fade(0xbbb9b6, i + x + z + s * 0.318, 0.19);
      for (let k = 0; k < m; k++) {
        const P = (j, t) => pos(u(j), (k + t) / m, j === 1 ? 0 : 0.042);
        for (let j = 0; j < 2; j++) {
          const a = [P(j, 0), P(j + 1, 0), P(j + 1, 1), P(j, 1)];
          patch(
            a,
            a.map((p) => [p[0] / 2.51, p[2] / 2.54]),
            fade(color, i + k * 24.712, 0.091),
            'slateTile',
          );
        }
      }
    }
    markDeck();
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) * 2) / n - 1,
        q = h(u, 1),
        X = u * half;
      const D = 0.102 + 0.045 * hash(i + s);
      box(X, q - 0.026, s * (b - 0.038), w / n - 0.006, 0.084, D, fade(0x817871, i + x), 'step');
      if (!(i % 2)) box(X, q - 0.129, s * (b - 0.219), 0.092, 0.096, 0.46, fade(0x714735, i), 'timber');
    }
    box(0, eave - 0.108, s * (b - 0.107), w, 0.093, 0.123, 0x6a4936, 'timber');
    for (const e of sides)
      for (let i = 0; i < m; i++) {
        const A = pos(e, i / m),
          B = pos(e, (i + 1) / m),
          base = eave - 0.152;
        const q = [A, B, [B[0], base, B[2]], [A[0], base, A[2]]];
        patch(
          q,
          q.map((p) => [p[2] / 3.04, p[1] / 2.89]),
          0xf0d9c3,
          'brick',
        );
        rod(pos(e, i / m, 0.037), pos(e, (i + 1) / m, 0.037), 0.074, 0x786d60, 0.074, 6, false);
        rod(pos(e, i / m, -0.076), pos(e, (i + 1) / m, -0.076), 0.051, 0xd6c7ac, 0.051, 5, false);
      }
  }
  const nR = major ? 24 : 12,
    H = major ? 0.29 : 0.129;
  const point = (j, y = 0, t = 0) => [half * j, h(j, 0) + y, t];
  for (let i = 0; i < nR; i++) {
    const u = (i * 2) / nR - 1,
      v = ((i + 1) * 2) / nR - 1;
    for (const s of sides) {
      const q = (j, t) => point(j, t, 0.082 * s);
      quad(
        q(u, -0.025),
        q(v, -0.025),
        q(v, H),
        q(u, H),
        major ? 0xb27558 : 0x797269,
        'plaster',
        0.117,
        0.134,
        u,
        0,
      );
      if (major) rod(q(u, 0.084), q(v, 0.084), 0.035, 0xb4afa0, 0.035, 5, false);
    }
    rod(point(u, H), point(v, H), 0.109, 0x696862, 0.109, 6, false);
  }
  if (major)
    for (const e of sides) {
      const A = point(e, H);
      for (const s of sides) {
        const tip = (t) => [
          A[0] + e * (0.56 * t - 0.17 * t * t),
          A[1] + 0.26 * t + (0.266 - 0.106 * s) * t * t,
          t * s * 0.237,
        ];
        for (let j = 0; j < 5; j++)
          rod(tip(j * 0.2), tip((j + 1) * 0.2), 0.104 - j * 0.018, 0x70685e, 0.086 - j * 0.018, 7, false);
      }
    }
  place();
}

function halls() {
  // The rear hall is raised a further two small steps above the flanking rooms.
  box(0, 2.479, -5.755, 18.292, 3.815, 5.002, 0xf7e1cd, 'brick');
  box(0, 0.891, -5.756, 18.35, 0.754, 5.061, 0xb9b2a1, 'stone');
  box(0, 0.67, -2.732, 18.254, 0.218, 1.227, stone, 'grain');
  floor(0, 0.793, -2.732, 18.25, 1.227, 0xb9aa96);
  for (let i = 0; i < 2; i++) {
    box(0, 0.564 + 0.088 * i, -1.588 - i * 0.351, 5.39, 0.125, 0.359, white, 'step');
    floor(0, 0.633 + 0.088 * i, -1.588 - i * 0.351, 5.39, 0.359, 0xb7ad9c);
  }
  for (let i = -5; i <= 5; i++) {
    const x = i * 1.629;
    box(x, 2.576, -3.168, 1.548, 3.474, 0.176, fade(0x66412c, i), 'timber');
    box(x, 2.694, -3.062, 1.391, 1.921, 0.066, 0x211b16, 'timber');
    for (let j = -4; j <= 4; j++) box(x + 0.155 * j, 2.691, -3.002, 0.051, 1.915, 0.068, 0x9b6b43, 'timber');
    for (let y of [1.779, 2.03, 3.37, 3.606]) box(x, y, -2.986, 1.427, 0.061, 0.059, 0x805438, 'timber');
  }
  for (let i = 0; i < 3; i++)
    for (const s of sides) {
      const x = s * (i * 3.25 + 1.624);
      box(x, 2.639, -2.506, 0.17, 3.611, 0.183, 0x724833, 'timber');
      cut(x, 0.89, -2.506, 0.261, 0.254, 0.266, green);
    }
  box(0, 4.177, -2.515, 18.241, 0.201, 0.235, 0x7a5234, 'timber');
  box(0, 4.309, -2.61, 18.313, 0.105, 1.42, 0x513523, 'timber');
  // The two folded-back corridor roofs stop at the uncovered light well.
  for (const z of [1.921, 3.797, 5.906]) box(0, 3.813, z, 5.147, 0.23, 0.221, 0x6d4731, 'timber');
  for (const s of sides) {
    const u = s * 6.805;
    box(u, 2.02, -0.495, 4.535, 3.091, 5.454, 0xf7d3c1, 'smoked');
    box(u, 0.857, -0.517, 4.631, 0.596, 5.513, stone, 'grain');
    for (let z of [-1.782, 0, 1.782]) {
      box(s * 3.66, 2.168, z, 0.164, 2.996, 0.164, 0x886041, 'timber');
      cut(s * 3.66, 0.698, z, 0.244, 0.259, 0.244, green);
      box(s * 4.523, 2.252, z, 0.079, 1.302, 0.936, 0x35261b, 'timber');
      for (let i = -2; i <= 2; i++)
        box(s * 4.464, 2.249, z + i * 0.163, 0.089, 1.31, 0.05, 0x8d603e, 'timber');
    }
    box(s * 3.66, 3.437, 0, 0.217, 0.215, 4.237, 0x754c30, 'timber');
    box(s * 2.72, 2.086, 3.914, 0.32, 3.15, 4.343, 0xfae3d6, 'brick');
    box(s * 2.505, 2.238, 1.853, 0.187, 3.461, 0.185, 0x724634, 'timber');
    box(s * 2.505, 0.724, 1.853, 0.265, 0.309, 0.265, green, 'grain');
    box(s * 2.516, 3.682, 3.928, 0.209, 0.271, 4.24, 0x714735, 'timber');
    // Outer ranges separated from the central house by two open narrow wells.
    box(s * 13.704, 2.024, -3.018, 3.192, 2.979, 10.495, 0xf8decb, 'brick');
    box(s * 13.704, 0.948, -3.022, 3.23, 0.789, 10.562, 0xccc3b0, 'stone');
    box(s * 10.657, 2.063, -5.399, 3.102, 3.104, 5.623, 0xecd5c3, 'smoked');
    box(s * 10.66, 1.968, 3.89, 3.149, 2.883, 3.833, 0xf6d4be, 'brick');
    box(s * 10.654, 1.939, 5.904, 2.113, 2.661, 0.114, 0x423023, 'timber');
    place(s * 15.295, 0, (s * PI) / 2);
    for (const x of [-5.84, -2.77, 0.33, 3.38, 6.192]) {
      box(x, 2.158, 0.021, 0.78, 1.1, 0.105, stone, 'grain');
      box(x, 2.158, 0.086, 0.619, 0.921, 0.046, 0x261c16, 'timber');
      for (const j of [-1, 0, 1]) box(x + j * 0.151, 2.158, 0.134, 0.045, 0.91, 0.071, 0xb3ab94, 'grain');
    }
    place();
    windowBay(s * 4.381, 3.358, 3.799, 0);
    windowBay(s * 7.676, 3.232, 3.667, 1);
    windowBay(s * 13.756, 3.046, 3.498, 1);
    portal(s * 10.77);
    roof('side ' + s, s * 6.176, -0.133, 4.925, 6.089, 3.612, 1.138, 0.183, PI / 2);
    roof('outside ' + s, s * 13.77, -2.902, 11.128, 3.484, 3.512, 0.96, 0.137, PI / 2);
    roof('rear wing ' + s, s * 10.695, -5.606, 5.803, 3.534, 3.611, 0.938, 0.153, PI / 2);
    roof('wing gate ' + s, s * 10.751, 4.957, 3.419, 6.52, 3.66, 1.146, 0.178);
    roof('wing room ' + s, s * 13.789, 5.118, 6.172, 3.45, 3.515, 0.929, 0.131, PI / 2);
    roof('front end ' + s, s * 7.688, 5.021, 3.405, 6.354, 3.714, 1.372, 0.334);
    roof('front room ' + s, s * 4.329, 4.989, 3.483, 6.555, 3.844, 1.396, 0.397);
    roof('back end ' + s, s * 7.579, -5.228, 3.617, 6.461, 4.343, 1.508, 0.487);
  }
  portal(0);
  roof('first hall', 0, 4.92, 5.662, 6.823, 4.026, 1.549, 0.475);
  roof('second hall', 0, -5.258, 11.762, 6.721, 4.485, 1.812, 0.61);
}
export function buildChengqi({ ground }) {
  platform();
  halls();
  origin();
}
