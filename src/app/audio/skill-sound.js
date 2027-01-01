import { createCombatMaterials, randomSource } from './combat-materials.js';

const { sin, min, max } = Math;
const TAU = 2 * Math.PI;
const clamp = (value, low, high) => max(low, min(high, value));
// Swing inertia and the first flexural mode in Hz. A staff changes register
// across its five hits. The Thor lightning cue has its own spatial arrival.
const weapon = {
  dao: [0.96, 868],
  qiang: [0.86, 1182],
  jian: [0.71, 1437],
  ji: [1.12, 575],
  fu: [1.22, 523],
  yue: [1.25, 483],
  gou: [0.82, 1044],
  cha: [0.92, 858],
  bian: [0.71, 1264],
  mace: [1.06, 639],
  chui: [1.56, 308],
  zhua: [0.69, 1471],
  tang: [1.05, 805],
  gun: [1.17, 258],
  shuo: [1.31, 438],
  bang: [1.54, 347],
  guai: [0.93, 415],
  liuxing: [1.34, 418],
  jingubang: [1.22, 450],
  mjolnir: [1.52, 326],
  erlang: [1.06, 914],
  knife: [0.68, 1240],
};

// Trim recorded and generated transients before the shared limiter. Short
// blades and the shield otherwise disappear beneath footsteps and wind.
const trim = {
  dao: 1.28,
  qiang: 1.55,
  jian: 1.43,
  ji: 1.31,
  fu: 0.79,
  gou: 1.34,
  mace: 1.34,
  zhua: 1.46,
  tang: 1.5,
  mjolnir: 0.57,
  erlang: 1.31,
  palm: 1.34,
  xianglong: 1.36,
  yang: 1.56,
  lei: 1.33,
  yun: 1.37,
  wenzhong: 1.49,
  gongming: 1.46,
  qiong: 1.48,
  bi: 1.41,
  tuxing: 0.8,
  deng: 1.89,
  blade1: 2.23,
  blade2: 2.32,
  knife: 1.64,
  bow: 1.66,
  clones: 1.55,
  transform: 1.8,
  fist: 1.42,
};

// Event time is authoritative. A sword's three distinct flight durations
// affect only its approach. A cancelled strike can never play a landing.
function voice({ real, air, body }, rng, detail) {
  const { form, skill: spell, basic, index = 1, pulse: j = 0, hit, ultimate, impact } = detail;
  const id = form || spell || 'blade' + index;
  const first = detail.delay ?? (form || spell ? 0.22 : ([0.21, 0.58, 0.96][index - 1] ?? 0.21));
  const choice = (lo, hi) => lo + (hi - lo) * rng();
  function swing(t, p, heft = 1, scale = 1, len = 0.182) {
    let d = min(t + 0.011, len),
      u = max(0, t - d);
    const edge = spell ? 0.21 : heft < 0.85 ? 0.58 : heft > 1.25 ? 0.81 : 1;
    real('wind', u, d + 0.136, 8.3 * scale, -p, 1.2 / heft, 0.48 + rng() * 1.3, 1900, 0, d * 0.71, 0.49, p);
    real(
      'bow',
      max(0, t - 0.119 * heft),
      0.36 * heft,
      0.78 * scale * edge,
      -p,
      0.85 / heft,
      0.023,
      3800,
      0,
      0.021,
      0.62,
      p
    );
    air(u, d + 0.045, 0.245 * scale, -p, 184 / heft, 1350 / heft, 1.13, 0.56, 0.44, 0, p);
    air(u + 0.03, d + 0.058, 0.531 * scale, -p, 435 / heft, 101 / heft, 1.17, 0.64, 0.34, 0, p);
    air(t - 0.039, 0.063, 0.091 * scale * edge, p, 2600 / heft, 644 / heft, 1.8, 0.095, 0.92, 0);
  }
  function thrust(t, p, scale = 1, long = false) {
    const d = long ? 0.266 : 0.157;
    const delay = long ? 0.169 : 0.094;
    real('wind', t - delay, d + 0.094, 10 * scale, -p, 1.39, 1.352, 3700, 0, 0.65 * delay, 0.64, p);
    air(t - delay, d + 0.053, 0.354 * scale, -p, 248, 721, 1.65, 0.43, 0.572, 0, p);
    air(t - delay * 0.76, d * 0.87, 0.184 * scale, -p, 1515, 3725, 2.45, 0.445, 0.611, 0, p);
    real('knife', t - 0.062, d * 1.09, 0.47 * scale, -p, 1.13, 0.122, 7320, 0, 0.011, 0.54, p);
    air(t, 0.364, 0.28 * scale, p, 1080, 279, 2.41, 0.019, 0.89, 2, -p * 0.87);
  }
  function thud(t, p, g = 1, heavy = false) {
    real('boots', t - 0.011, 0.285, (heavy ? 2.8 : 1.96) * g, p, heavy ? 0.796 : 1.12, 1.098, 3300, 1, 0.005, 0.72);
    air(t, 0.095, 0.35 * g, p, 1631, 343, 0.67, 0.012, 0.954);
    air(
      t + 0.005,
      heavy ? 0.432 : 0.24,
      (heavy ? 2.08 : 1.38) * g,
      p,
      heavy ? 131 : 195,
      heavy ? 38 : 74,
      0.79,
      0.028,
      0.91
    );
    body(t + 0.009, heavy ? 83 : 122, 0.22 * g, p, heavy ? 0.517 : 0.251, 'skin');
  }
  function steel(t, p, hz, vol = 1, d = 0.58) {
    const speed = clamp(0.45 + hz / 1526, 0.58, 1.58);
    // The knife transient peaks 200 ms into the supplied source; trim silence and align it to contact.
    real('knife', t - 0.087 / speed, 0.239 / speed, vol * 0.97, p, speed, 0.116, 11800, 1, 0.004, 0.39);
    body(t + 0.002, hz, 0.187 * vol, p, d, 'metal', 2);
    body(t + 0.003, hz * 1.018, 0.139 * vol, p * 0.45, d * 0.86, 'metal', 2);
    body(t + 0.001, hz * 2.39, 0.145 * vol, p, 0.127, 'shard');
    air(t, 0.061, 0.125 * vol, p, 5570, 2130, 0.79, 0.029, 0.97);
  }
  function grit(t, p, num = 12, scale = 1) {
    for (let j = 0; j < num; j++) {
      const a = rng() ** 2,
        x = t + 0.018 + a * 0.408;
      air(
        x,
        0.047 + choice(0, 0.076),
        scale * choice(0.06, 0.21) * (1 - a * 0.6),
        choice(-0.81, 0.81),
        choice(555, 4960),
        633,
        choice(0.49, 2.3),
        0.017,
        0.92,
        2
      );
      if (j % 4 === 0) body(x, choice(297, 1136), 0.069 * scale, p + choice(-0.4, 0.4), 0.14, 'wood', 2);
    }
  }
  function stone(t, p, g = 1) {
    real('thunder', t, 0.77, 0.93 * g, p, 0.88, 0.425, 580, 2, 0.008, 0.76);
    air(t + 0.026, 0.73, 1.06 * g, p, 121, 52, 0.68, 0.04, 0.89, 2, -p);
    grit(t, p, 17, g);
  }
  function water(t, p, g = 1) {
    real('water', t, 0.91, 3.87 * g, p, choice(0.83, 1.19), 1.34 + rng() * 5, 8130, 2, 0.019, 0.65, -p);
    real('water', t + 0.06, 0.814, 2.72 * g, -p, 0.663, 5.27, 4230, 2, 0.06, 0.78, p);
    real('rain', t + 0.17, 0.658, 9.54 * g, p * 0.5, 1.21, 0.14, 9200, 2, 0.068, 0.812, -p);
    air(t + 0.021, 0.51, 0.182 * g, -p, 471, 2453, 1.56, 0.27, 0.69, 2, p);
    for (let j = 0; j < 11; j++)
      air(
        t + 0.04 + rng() * 0.49,
        0.04 + choice(0.02, 0.104),
        0.085 * g,
        p + choice(-0.45, 0.45),
        choice(1345, 4950),
        713,
        choice(1, 2.99),
        0.013,
        0.88,
        2
      );
  }
  function electric(t, p, g = 1) {
    air(t, 0.087, 0.41 * g, p, 7114, 1646, 0.62, 0.003, 0.95);
    for (let j = 0; j < 7; j++)
      air(
        t + rng() * 0.115,
        0.032 + choice(0.009, 0.058),
        0.27 * g,
        p + choice(-0.47, 0.47),
        choice(3221, 8203),
        1250,
        1.31,
        0.014,
        0.92
      );
    real('thunder', t + 0.021, 1.53, 2.01 * g, p, 1.22, 0.422, 8110, 2, 0.004, 0.48);
    air(t + 0.083, 0.61, 1.26 * g, -p, 165, 47, 0.71, 0.09, 0.87, 2, p);
  }
  function chain(t, p, g) {
    for (let j = 0; j < 8; j++) {
      let at = max(0, t - 0.251) + j * 0.025 + rng() * 0.021;
      body(at, choice(1276, 2670), choice(0.073, 0.146) * g, -p + j * p * 0.22, choice(0.047, 0.167), 'shard', 0);
      air(at, 0.038, 0.064 * g, p, 2851, 7020, 1, 0.027, 0.97, 0);
    }
  }
  function palm(t, p, g, heavy = false, echo = false) {
    const bus = echo ? 2 : 1;
    real('bow', t - 0.021, 0.139, 0.86 * g, p, 1.47, 0.087, 6500, bus, 0.003, 0.69);
    air(t, 0.048, 0.48 * g, p, 3347, 448, 0.56, 0.028, 0.97, bus);
    air(t + 0.006, 0.086, 0.69 * g, p, 762, 132, 0.63, 0.057, 0.93, bus);
    air(t + 0.013, heavy ? 0.48 : 0.206, 1.62 * g, -p * 0.32, 178, heavy ? 39 : 88, 0.63, 0.016, 0.91, bus);
    body(t + 0.008, heavy ? 96 : 143, 0.19 * g, p, 0.262, 'skin', bus);
  }
  function fist(t, p, g) {
    real('boots', t - 0.012, 0.24, 1.57 * g, p, 1.44, 1.09, 3020, 1, 0.011, 0.79);
    body(t + 0.002, 128, 0.32 * g, p, 0.231, 'skin');
    body(t + 0.019, 177, 0.16 * g, -0.08, 0.149, 'skin');
    air(t, 0.025, 0.36 * g, p, 1257, 463, 0.66, 0.052, 0.83);
    air(t + 0.005, 0.083, 0.73 * g, p, 549, 162, 0.83, 0.061, 0.882);
    air(t + 0.015, 0.198, 1.31 * g, 0.05, 144, 62, 0.84, 0.057, 0.904);
    air(t + 0.056, 0.225, 0.21 * g, -p, 1608, 261, 0.82, 0.081, 0.91, 2);
  }
  function flare(t, p, weight) {
    const r = choice(0.48, 0.93);
    air(t, 0.056, 0.28 * weight, p, 6774, 3218, 1.41, 0.017, 0.78);
    body(t + 0.008, 1322 * r, 0.137 * weight, p, 0.79, 'shard', 2);
    air(t + 0.042, 0.571, 0.21 * weight, p, 1156, 427, 1.47, 0.021, 0.819, 2, -p);
    for (let i = 0; i < 9; i++) {
      const a = rng(),
        at = t + 0.025 + a * 0.253;
      body(at, choice(1572, 2764), 0.063 * weight * (1 - 0.55 * a), p + choice(-0.49, 0.49), 0.291, 'shard', 2);
    }
  }
  function fire(t, p, g) {
    real('wind', t, 0.814, 18 * g, p, 2.7, 1.32, 4120, 2, 0.007, 0.75, -p);
    air(t, 0.59, 0.89 * g, p, 186, 1043, 0.87, 0.158, 0.86, 2, -p);
    for (let j = 0; j < 23; j++)
      air(
        t + rng() * 0.49,
        choice(0.012, 0.073),
        choice(0.051, 0.178) * g,
        choice(-0.69, 0.69),
        choice(2406, 7734),
        942,
        1.07,
        0.012,
        0.936,
        2
      );
  }
  if (id === 'clones' || id === 'transform') {
    const count = id === 'clones' ? 7 : 2;
    real('wind', 0, 0.51, 15, 0.12, 1.72, 2.1, 3410, 0, 0.053, 0.74);
    for (let i = 0; i < count; i++) {
      const p = (i / (count - 1)) * 1.25 - 0.625;
      air(0.016 * i, 0.256, 0.34, -p, 417 + i * 106, 194, 1.41, 0.21, 0.76, 0, p);
      body(0.029 * i, 537 + i * 86, 0.108, p, 0.241, 'wood', 2);
    }
    return;
  }
  if (id === 'bow') {
    if (!impact) {
      real('bow', 0, 0.63, 1.24, 0.04, 1, 0.011, 9980, 0, 0.004, 0.58);
      body(0.012, 338, 0.18, -0.07, 0.217, 'wood', 0);
      air(0.02, 0.23, 0.22, -0.27, 2932, 683, 0.76, 0.11, 0.86, 0, 0.26);
    } else if (hit) thud(0, 0.04, 0.62);
    return;
  }
  if (form) {
    let [heft, hz] = weapon[id] || weapon.knife;
    if (id === 'jingubang') {
      hz = detail.formSound?.[1] || hz;
      heft = clamp(475 / hz, 0.85, 1.61);
    }
    const skill = !basic && id !== 'knife';
    const vol = skill ? 1 : 0.81,
      wood = ['gun', 'guai'].includes(id);
    if (!impact) {
      if (ultimate) {
        air(0, 0.61, 0.77, -0.43, 149, 571, 1.22, 0.5, 0.54, 0, 0.41);
        real('wind', 0, 0.81, 21, 0.23, 1.46, 1.45, 3840, 0, 0.147, 0.7, -0.33);
      }
      if (id === 'liuxing' || id === 'bian') chain(first, 0.45, id === 'liuxing' ? 1 : 0.56);
      if (skill && ['jian', 'dao', 'zhua', 'shuo'].includes(id))
        real('knife', 0, 0.151, 1.41, -0.43, 0.75, 0.103, 6880, 0, 0.006, 0.43);
      if (['qiang', 'jian', 'shuo', 'cha', 'erlang'].includes(id))
        thrust(first, 0.51, vol, id === 'shuo' || id === 'cha');
      else if (id === 'bian' || id === 'zhua' || id === 'gou') {
        swing(first, 0.48, heft, vol * 0.58, first * 0.63);
        air(first - 0.107, 0.132, 0.163, -0.45, 833, 4910, 2.23, 0.714, 0.29, 0, 0.43);
        real('bow', first - 0.07, 0.232, 1.21, -0.43, 1.702, 0.015, 8341, 0, 0.03, 0.69, 0.56);
      } else {
        swing(first, 0.54, heft, vol, first * 0.87);
        if (heft > 1.21) {
          real('boots', first * 0.24, 0.34, 2.57, 0.16, 0.75, 0.045, 1160, 0, 0.017, 0.724);
          air(first * 0.13, first * 0.86, 0.68, -0.32, 123, 391, 1.12, 0.73, 0.27, 0, 0.42);
          real('bow', first * 0.21, 0.37, 0.71, -0.39, 0.443, 0.056, 1261, 0, 0.053, 0.61);
        }
      }
      return;
    }
    const t = 0,
      p = detail.pulses > 1 ? (j % 2 ? 0.43 : -0.43) : 0.17,
      g = vol * (j ? 0.81 : 1);
    if (j && id !== 'jian') swing(0.045, -0.48, heft, g * 0.54, 0.11);
    if (hit) {
      if (wood) {
        body(t, hz, 0.5 * g, p, 0.352, 'wood');
        real('bow', t - 0.036, 0.27, 1.71 * g, p, 1.28, 0.062, 7400);
      } else
        steel(
          t,
          p,
          hz,
          g * (heft > 1.21 ? 0.58 : 1),
          skill ? (id === 'jian' ? 1.09 : id === 'dao' ? 0.68 : 0.716) : 0.281
        );
      thud(t, p, (wood ? 0.81 : heft > 1.2 ? 0.89 : id === 'jian' ? 0.28 : 0.47) * g, heft > 1.2);
    }
    if (!skill) return;
    switch (id) {
      case 'erlang':
        if (ultimate) {
          stone(t, p, 0.95);
          thud(t, p, 1.12, true);
        } else air(t, 0.21, 0.56, p, 2710, 420, 1.29, 0.06, 0.89, 2, -p);
        break;
      case 'jingubang':
        if (ultimate || detail.heavy) stone(t, p, ultimate ? 1.25 : 0.86);
        else air(t, 0.27, 0.51, -p, 460, 131, 1.13, 0.11, 0.88, 2, p);
        break;
      case 'mjolnir':
        body(t, 215, 0.19, p, 0.68, 'metal');
        grit(t, p, 12, 0.78);
        thud(t, p, 1.03, true);
        break;
      case 'dao':
        air(t, 0.411, 0.39 * g, p, 3190, 298, 1.7, 0.052, 0.91, 2, -p);
        break;
      case 'jian':
      case 'qiang':
      case 'shuo':
        air(t, 0.29, 0.28 * g, p, 4773, 644, 1.32, 0.045, 0.879, 2, p * 0.48);
        air(t + 0.016, 0.487, 0.64 * g, p, 518, 116, 1.51, 0.08, 0.88, 2, p * 0.43);
        if (id === 'shuo') stone(t + 0.148, p, 0.83);
        if (id === 'jian') {
          body(t + 0.023, 1870 + j * 116, 0.087, p, 0.928, 'shard', 2);
          air(t + 0.041, 0.662, 0.12, p, 1271, 398, 5.6, 0.062, 0.841, 2, -p);
        }
        break;
      case 'ji':
      case 'bang':
      case 'chui':
      case 'liuxing':
      case 'mace':
        stone(t, p, g * (id === 'mace' ? 0.43 : id === 'ji' ? 0.53 : 1));
        break;
      case 'fu':
      case 'cha':
        water(t, p, id === 'fu' ? 1.18 : 1);
        if (id === 'cha') for (let s of [-1, 1]) water(t + 0.031, s * 0.61, 0.6);
        break;
      case 'bian':
        electric(t, p, 0.86);
        break;
      case 'gou':
        if (hit) steel(t + 0.049, -0.52, 1468, 0.79, 0.41);
        air(t, 0.177, 0.18, -0.55, 6500, 2878, 2, 0.05, 0.88, 2, 0.57);
        break;
      case 'zhua':
        for (let k = 0; k < 5; k++) {
          let q = k * 0.276 - 0.552;
          air(t + k * 0.019, 0.168, 0.193, q, 1587, 5986, 1.5, 0.14, 0.81, 2);
          body(t + k * 0.019, choice(1564, 2338), 0.05, q, 0.229, 'shard', 2);
        }
        break;
      case 'gun':
      case 'guai':
        air(t, 0.219, 0.61, -p, 625, 132, 1.07, 0.016, 0.98, 2, p);
        break;
      case 'tang':
        for (let q of [-0.64, 0.64]) air(t, 0.419, 0.54, 0.015, 330, 1305, 1.06, 0.29, 0.67, 2, q);
        break;
      case 'yue':
        air(t, 0.441, 0.79, p, 279, 927, 1.29, 0.273, 0.72, 2, -p);
        break;
    }
    return;
  }
  if (!spell) {
    // Immortal sword slash, volley and the falling greatsword.
    if (!impact) {
      if (index === 1) swing(first, 0.49, 0.74, 0.93, 0.17);
      if (index === 2) {
        for (const p of [-0.54, 0.54]) thrust(first - 0.09 + p * 0.075, p, 0.68, true);
      }
      if (index === 3) {
        real('wind', 0, first + 0.139, 23, -0.37, 0.86, 2.08, 3880, 0, first * 0.77, 0.36, 0.42);
        air(0.018, first, 0.81, -0.22, 115, 853, 2.46, 0.79, 0.21, 0, 0.21);
        body(0.051, 567, 0.148, 0.17, 0.93, 'metal', 0);
      }
    } else if (index === 1) {
      air(0, 0.28, 0.41, -0.53, 3010, 313, 1.5, 0.06, 0.91, 2, 0.61);
      body(0, 1512, 0.18, 0.31, 0.65, 'shard', 2);
    } else if (index === 2) {
      for (let i = 0; i < 6; i++) body(i * 0.026, 947 + i * 207, 0.127, i * 0.22 - 0.55, 0.477, 'shard', 2);
      air(0, 0.37, 0.65, 0.22, 1102, 212, 1.11, 0.04, 0.94, 2, -0.28);
    } else {
      steel(0, 0.03, 425, 0.81, 0.94);
      stone(0, -0.18, 1);
      thud(0, 0.21, 0.86, true);
    }
    return;
  }
  const hand = ['palm', 'rulai', 'xianglong', 'fist'].includes(id);
  if (!impact) {
    const heft = hand ? 1.18 : ['ziya', 'jing', 'tuxing'].includes(id) ? 1.54 : 0.84;
    if (first > 0.05) {
      if (hand) {
        real('bow', max(0, first - 0.164), 0.256, 0.86, -0.24, 0.81, 0.021, 1840, 0, 0.011, 0.72, 0.29);
        air(max(0, first - 0.183), 0.214, 0.24, -0.24, 380, 830, 1.07, 0.641, 0.341, 0, 0.33);
        real('boots', max(0, first - 0.197), 0.35, 1.32, -0.17, 1.08, 0.05, 1210, 0, 0.015, 0.736);
      } else if (['yang', 'qiong', 'huang', 'bi'].includes(id)) thrust(first, 0.39, 0.75);
      else if (['ziya', 'jing', 'tuxing'].includes(id)) {
        real('thunder', 0.026, first, 0.51, 0.11, 0.75, 0.111, 442, 0, 0.48 * first, 0.436);
        air(0.03, first, 0.65, -0.39, 624, 152, 1.71, 0.61, 0.34, 0, 0.32);
      } else if (['longji', 'gongming'].includes(id)) {
        real('water', 0, first + 0.081, 2.14, -0.56, 0.826, 2.71, 7340, 0, first * 0.67, 0.34, 0.41);
      } else if (['lei', 'wenzhong'].includes(id)) {
        air(0, first, 0.163, -0.46, 1723, 6783, 3.61, 0.65, 0.37, 0, 0.27);
        real('thunder', 0, first + 0.19, 0.651, -0.27, 1.21, 0.203, 6870, 0, 0.042, 0.56);
      } else swing(first, 0.39, heft, 0.71, min(0.43, first * 0.95));
      real('wind', 0, first + 0.11, 16.9, -0.29, 1.19, 1.91, 3100, 0, first * 0.74, 0.24, 0.46);
      if (first > 0.26) air(0, first + 0.032, hand ? 0.153 : 0.227, -0.4, 307, 1275, 1.13, 0.83, 0.16, 0, 0.42);
    } else air(0, 0.267, 0.38, -0.5, 738, 2640, 0.99, 0.16, 0.72, 0, 0.61);
    // An instant shield has no queued damage or landing event.
    if (id !== 'yun' || first > 0) return;
  }
  const t = 0;
  const p = j % 2 ? 0.42 : -0.35;
  switch (id) {
    case 'fist':
      if (hit) fist(t, 0.04, 1.2);
      break;
    case 'palm':
      palm(t, 0.04, 1.23);
      break;
    case 'rulai':
      palm(t, p, j ? 0.66 : 1, true);
      thud(t, p, j ? 0.58 : 0.87, true);
      stone(t, p, j ? 0.58 : 0.89);
      break;
    case 'xianglong':
      if (j) swing(t, -p, 1.18, 0.63, 0.183);
      for (let k = 0; k < 6; k++) {
        const at = t + [0.0, 0.042, 0.108, 0.167, 0.227, 0.311][k] + rng() * 0.011;
        const g = [0.97, 0.164, 0.118, 0.251, 0.155, 0.314][k] * (0.855 + 0.113 * j);
        if (k === 0 || k === 5) palm(at, p * (k % 2 ? 1 : -1), g, k === 0, k > 0);
        else {
          air(at, 0.108, g * 1.36, p * (k % 2 ? 1 : -1), 489, 123, 0.84, 0.038, 0.86, 2);
          body(at, choice(113, 236), g * 0.57, p, 0.145, 'skin', 2);
        }
      }
      air(t + 0.03, 0.563, 0.58, p, 287, 86, 1.36, 0.15, 0.81, 2, -p);
      if (j === 2) stone(t + 0.248, p, 1.09);
      break;
    case 'ziya':
    case 'jing':
      steel(t, p, id === 'ziya' ? 428 : 316, 0.87, 1.21);
      thud(t, p, 1, true);
      stone(t, p, 0.94);
      if (id === 'jing') body(t + 0.05, 808, 0.14, -p, 1.18, 'shard', 2);
      break;
    case 'yang':
    case 'qiong':
      if (id === 'yang') flare(t, 0.15, 1.08);
      for (let sign of [-1, 1]) {
        let q = id === 'qiong' ? sign * 0.43 : sign * 0.154;
        air(t, 0.433, 0.264, q, 4136, 861, 1.62, 0.005, 0.986, 1, q * 0.31);
        body(t + 0.021, 1746 + sign * 291, 0.154, q, 0.73, 'shard', 2);
        if (id === 'qiong') steel(t + (sign + 1) * 0.026, q, 1217 + sign * 59, 0.7);
      }
      thud(t, p, 0.46);
      break;
    case 'nezha':
    case 'taiyi':
      fire(t, p, id === 'nezha' ? 1.28 : 0.93);
      thud(t, p, 0.62, true);
      if (id === 'nezha') steel(t, p, 781, 0.47, 0.422);
      break;
    case 'lei':
    case 'wenzhong':
      electric(t, p, id === 'lei' ? 1 : 0.72);
      if (id === 'wenzhong') chain(t, p, 0.72);
      break;
    case 'yun':
      body(t + 0.061, 547, 0.23, p, 1.68, 'metal');
      body(t + 0.137, 949, 0.14, -p, 1.45, 'shard', 2);
      air(t, 0.94, 0.71, -0.71, 188, 614, 1.45, 0.2, 0.82, 2, 0.73);
      break;
    case 'gongming':
      for (let k = 0; k < 12; k++) {
        const q = sin((k * TAU) / 12) * 0.61;
        body(t + k * 0.019 + rng() * 0.021, choice(868, 2312), choice(0.066, 0.107), q, 0.437, 'shard', k ? 2 : 1);
      }
      water(t, p, 0.73);
      thud(t, p, 0.47);
      break;
    case 'bi':
      steel(t, p, 803, 0.94, 0.35);
      steel(t + 0.022, -p, 1126, 0.74, 0.349);
      thud(t, p, 0.55);
      break;
    case 'longji':
      water(t, p, 1.14 + 0.29 * j);
      air(t, 0.514, 0.76, p, 322, 83, 1.25, 0.164, 0.83, 1, -p);
      break;
    case 'tuxing':
      stone(t, p, 1.26);
      thud(t, -p, 1.27, true);
      break;
    case 'huang':
      if (j) stone(t, p, 0.95);
      else steel(t, p, 721, 1, 0.76);
      thud(t, p, 0.73, !!j);
      break;
    case 'deng':
      body(t, choice(526, 944), 0.31, p, 0.136, 'wood');
      thud(t, p, 0.58);
      grit(t, p, 4, 0.6);
      break;
  }
}

// One shared sound bank per active game. Reusing it avoids per-cast impulse
// responses and makes pause, mute, focus loss and resume deterministic.
export function createSkillSound(mixer) {
  const bank = createCombatMaterials(mixer);
  let sequence = 0;
  function play(detail) {
    const rng = randomSource(15391 + sequence++ * 173);
    const id = detail.form || detail.skill || 'blade' + (detail.index ?? 1);
    const gain = (detail.hostile ? 0.71 : 1) * (trim[id] || 1);
    const materials = bank.at(mixer.ctx.currentTime, gain, detail.pan || 0, rng);
    voice(materials, rng, detail);
  }
  return {
    play,
    clear: bank.clear,
    get active() {
      return bank.active;
    },
  };
}
