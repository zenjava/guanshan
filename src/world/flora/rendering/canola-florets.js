import * as T from 'three';

// Cross sections of loose sprays, generated entirely from stems, leaflets,
// axillary shoots and individual flowers. The four columns hold side and
// upper views of single and grouped racemes. Side views have tall, narrow
// texels in the same proportions as the real sprays projecting above the soil.
// The alpha channel preserves both pinholes between petals and the much
// larger openings under the heads when the texture is minified.
export function floretAtlas() {
  const size = 256, width = 4 * size, pixels = new Uint8Array(width * size * 2 * 4);
  const { sin, cos, PI, floor, ceil, max, min, sqrt } = Math;
  const tile = new Uint8Array(size * size * 4);
  let seed = 76463;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const range = (a, b) => a + (b - a) * random();
  function stroke(x, y, rx, ry, angle, r, g, b) {
    const c = cos(angle), s = sin(angle);
    const dx = Math.hypot(rx * c, ry * s), dy = Math.hypot(rx * s, ry * c);
    const left = max(3, floor(x - dx)), right = min(size - 4, ceil(x + dx));
    const low = max(3, floor(y - dy)), high = min(size - 4, ceil(y + dy));
    for (let v = low; v <= high; v++) {
      const h = v - y;
      let i = (v * size + left) * 4;
      for (let u = left; u <= right; u++, i += 4) {
        const k = u - x, a = (k * c + h * s) / rx, w = (h * c - k * s) / ry;
        if (a * a + w * w > 1) continue;
        const shade = 0.94 + 0.12 * a - 0.065 * w;
        tile[i] = min(255, r * shade);
        tile[i + 1] = min(255, g * shade);
        tile[i + 2] = min(255, b * shade);
        tile[i + 3] = 255;
      }
    }
  }
  function stem(x, y, u, v, thickness, k) {
    stroke((x + u) * 0.5, (y + v) * 0.5, 0.55 * Math.hypot(x - u, y - v), thickness,
      Math.atan2(v - y, u - x), 50 * k, 99 * k, 17 * k);
  }
  function flower(x, y, r, k, squash) {
    const turn = range(0, PI);
    const yellow = range(158, 215);
    for (let i = 0; i < 4; i++) {
      const a = turn + i * PI / 2, size = r * range(0.89, 1.13);
      const u = size * cos(a), v = size * sin(a) * squash;
      const t = k * range(0.81, 1.09);
      stroke(x + 0.56 * u, y + 0.56 * v, 0.565 * Math.hypot(u, v), size * 0.377 * sqrt(squash),
        Math.atan2(v, u), 265 * t, yellow * t, range(2, 17) * t);
    }
    stroke(x, y, r * 0.17, r * 0.17, turn, 242 * k, 112 * k, 1);
  }
  function head(x, y, radius, light, side, aspect = 1) {
    const spread = side ? aspect : 1;
    const num = side ? 13 : 17;
    for (let i = 0; i < num; i++) {
      const t = i / num, d = sqrt(1 - t) * radius, a = i * 2.39996 + x;
      const u = x + cos(a) * d, v = y + sin(a) * d * spread;
      const k = light * (0.59 + t * 0.54);
      if (side) stem(x, y - radius * spread, u, v, 0.97, k);
      flower(u, v, radius * range(0.296, 0.56), k, spread);
    }
    for (let i = 0; i < 5; i++) {
      const u = x + radius * range(-0.18, 0.18), v = y + radius * range(-0.07, 0.26);
      stroke(u, v, 0.125 * radius, 0.067 * radius, range(0, PI), 139, 164, 14);
    }
  }
  // The individual stalk spans about 24 cm horizontally for a metre of
  // height. In these source coordinates a lower leaf runs across most of
  // the tile, but only droops a few pixels. Older leaves have broad lobes,
  // younger ones clasp the stem and point up towards the axillary flowers.
  function blade(x, y, direction, age, group, light) {
    const width = group ? 0.52 : 1;
    const reach = min(direction > 0 ? 242 - x : x - 14, width * range(61, 103) * (0.67 + 0.52 * age));
    if (reach < 12) return;
    const drop = range(-13, 11) + 22 - 29 * age;
    const arch = range(5, 14), depth = range(3.5, 8.1) * (0.68 + 0.58 * age);
    const wax = range(0.71, 1.23) * light;
    const dx = direction * reach / 7;
    let a = x, b = y;
    for (let j = 1; j <= 7; j++) {
      const t = j / 7, u = x + j * dx, v = y + drop * t + arch * sin(t * PI);
      const angle = Math.atan2(v - b, dx), length = Math.hypot(dx, v - b);
      const lobe = [0, 0.22, 0.59, 0.43, 0.84, 1.08, 0.98, 0.58][j];
      const k = wax * (0.68 + 0.41 * t);
      stroke((a + u) / 2, (b + v) / 2, length * 0.89, depth * lobe, angle,
        (19 + 9 * age) * k, (69 - 10 * age) * k, (31 - 12 * age) * k);
      stroke((a + u) / 2, (b + v) / 2, length * 0.68, 0.69, angle, 46 * k, 87 * k, 31 * k);
      a = u; b = v;
    }
  }
  function side(group) {
    const count = group ? 4 : 1;
    const heads = [];
    for (let i = 0; i < count; i++) {
      const t = (i + range(0.12, 0.88)) / count;
      const x = group ? 33 + 190 * t : range(96, 155);
      const tipX = group ? 45 + 165 * t + range(-22, 22) : range(88, 163);
      const tipY = group ? range(189, 229) : range(209, 229);
      const light = range(0.78, 1.14), bend = range(-29, 29);
      const axis = q => x + (tipX - x) * q + sin(PI * q) * bend;
      const stalkWidth = group ? 1.94 : 3.62;
      for (let n = 0; n < 4; n++) {
        const q = n / 4;
        stem(axis(q), tipY * q, axis(q + 0.25), tipY * (q + 0.25),
          stalkWidth * (1.19 - 0.78 * q), light * (0.58 + 0.41 * q));
      }
      const leaves = group ? 5 : 6, side = random() < 0.5 ? -1 : 1;
      for (let n = 0; n < leaves; n++) {
        const q = 0.088 + 0.67 * (n + random()) / leaves;
        blade(axis(q), tipY * q, n % 2 ? side : -side, 1 - q, group, light * (0.7 + 0.39 * q));
      }
      const joint = range(0.35, 0.59), dir = tipX < 128 ? 1 : -1;
      const u = tipX + dir * (group ? range(27, 65) : range(48, 84));
      const v = tipY - range(29, 63), elbow = axis(joint) * 0.36 + u * 0.64;
      stem(axis(joint), tipY * joint, elbow, v - 26, stalkWidth * 0.64, light * 0.82);
      stem(elbow, v - 26, u, v, stalkWidth * 0.46, light);
      heads.push([u, v, group ? range(13, 21) : range(21, 31), light * 0.91]);
      heads.push([tipX, tipY, group ? range(18, 27) : range(38, 54), light]);
    }
    for (const args of heads) head(...args, true, group ? 0.56 : 0.32);
  }
  function crown(group) {
    if (!group) {
      head(128, 128, 77, 1.013, false);
      return;
    }
    for (let n = 0; n < 13; n++) {
      const a = n * 2.39996, r = 93 * sqrt(1 - n / 13);
      const light = range(0.71, 1.08) * (0.85 + 0.019 * n);
      head(128 + cos(a) * r, 128 + sin(a) * r, range(25, 38), light, false);
    }
  }
  // Filter only across the width. A 64 × 256 stalk and a 128 × 256
  // bunch now pick the right mip in side views. The free space accommodates
  // different stems, without enlarging the atlas or adding a texture lookup.
  for (let v = 0; v < 2; v++) for (let c = 0; c < 4; c++) {
    const slots = [4, 1, 2, 1][c];
    for (let slot = 0; slot < slots; slot++) {
      tile.fill(0);
      if (c % 2) crown(c === 3);
      else side(c === 2);
      for (let j = 0; j < size; j++) {
        const row = j * size * 4, dest = 4 * ((v * size + j) * width + c * size + slot * size / slots);
        if (slots === 1) {
          pixels.set(tile.subarray(row, row + 4 * size), dest);
          continue;
        }
        for (let i = 0; i < size / slots; i++) for (let channel = 0; channel < 4; channel++) {
          const k = row + i * slots * 4 + channel;
          let sum = tile[k] + tile[k + 4];
          if (slots === 4) sum += tile[k + 8] + tile[k + 12];
          pixels[dest + 4 * i + channel] = (sum + 0.5 * slots) / slots;
        }
      }
    }
  }
  const texture = new T.DataTexture(pixels, width, size * 2);
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = texture.needsUpdate = true;
  return texture;
}
