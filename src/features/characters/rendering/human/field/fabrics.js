import * as T from 'three';
import { material, seed, sin, cos, TAU, lerp, clamp } from '../sculpt.js';
function finish(bytes, n) {
  let t = new T.DataTexture(bytes, n, n);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.generateMipmaps = true;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
export function camouflage(id) {
  const key = 'camo' + id,
    m = material(key);
  if (m.map) return key;
  let n = 256,
    rand = seed(id + 985),
    data = new Uint8Array(n * n * 4);
  const pal = (
    id === 1
      ? [0x434337, 0x756d51, 0x878460, 0xb7a77d, 0x534834, 0x605f49]
      : [0x232e35, 0x475661, 0x687478, 0x858b87, 0x374049, 0x404248]
  ).map(k => [k >> 16, (k >> 8) & 255, k & 255]);
  const tables = [5, 11, 19, 39, 83, 163].map(k => {
    let t = Array.from({ length: k * k }, rand);
    return (x, y) => {
      let a = (x * k) / n,
        b = (y * k) / n,
        i = Math.floor(a),
        j = Math.floor(b),
        f = a - i,
        g = b - j;
      f = f * f * (3 - 2 * f);
      g = g * g * (3 - 2 * g);
      const read = (p, q) => t[((p + k) % k) + ((q + k) % k) * k];
      return lerp(lerp(read(i, j), read(i + 1, j), f), lerp(read(i, j + 1), read(i + 1, j + 1), f), g);
    };
  });
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let X = x - (x % 2),
        Y = y - (y % 2);
      const a = tables[0](X, Y) * 0.43 + tables[1](X, Y) * 0.35 + tables[2](X, Y) * 0.22;
      const pre = tables[3](X, Y),
        p = pre * 0.54 + tables[4](X, Y) * 0.27 + tables[5](X, Y) * 0.19;
      const s = a * 0.79 + p * 0.21;
      let idx = s < 0.36 ? 0 : s < 0.435 ? 1 : s < 0.521 ? 2 : s < 0.605 ? 5 : s < 0.683 ? 3 : 4;
      if (p < 0.211) idx = 4;
      if (pre > 0.916 && p > 0.7) idx = 3;
      if (pre < 0.105 && a < 0.56) idx = 0;
      const rgb = pal[idx],
        lum = 1 + 0.038 * sin(((x + y) * TAU) / 4) + 0.115 * (rand() - 0.5);
      for (let c = 0; c < 3; c++) data[(y * n + x) * 4 + c] = rgb[c] * lum;
      data[(y * n + x) * 4 + 3] = 255;
    }
  let map = finish(data, n);
  map.repeat.set(0.46, 0.49);
  Object.assign(m, { map, bumpMap: material('woven').map, bumpScale: 0.00022, roughness: 0.9 });
  return key;
}

export function ash() {
  const m = material('ash');
  if (m.map) return;
  let n = 256,
    data = new Uint8Array(n * n * 4),
    rng = seed(732);
  for (let x = 0; x < n; x++)
    for (let y = 0; y < n; y++) {
      let a = (x * TAU) / n,
        b = (y * TAU) / n;
      let o =
        29 * a + 2 * sin(b + 3 * a) + 3.7 * cos(2 * b + 2 * a) + 0.36 * sin(b * 3 + a * 14) + 0.16 * rng();
      let value = 0.89 + 0.094 * cos(o) + 0.055 * sin(3 * o) + 0.056 * cos(3 * a) + 0.04 * rng();
      let i = (y * n + x) * 4;
      data.set([clamp(255 * value, 0, 255), clamp(246 * value, 0, 255), clamp(236 * value, 0, 255), 255], i);
    }
  let map = finish(data, n);
  Object.assign(m, { map, bumpMap: map, bumpScale: 0.00021, roughness: 0.48, metalness: 0.026 });
}
