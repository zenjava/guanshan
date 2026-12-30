import * as T from 'three';
import { tiles } from '../../graphics/surfaces.js';

// Cut out the individual petioles along with the blades. Bounds are recorded
// on a 512px reference grid. The full-resolution scan is used for sampling.
const leaves = {
  'sapling-leaves': [
    [4, 5, 79, 205, 47],
    [80, 6, 177, 196, 140],
    [180, 16, 251, 182, 211],
    [260, 20, 338, 182, 305],
    [351, 4, 422, 210, 384],
    [5, 315, 97, 499, 46],
    [105, 289, 187, 502, 161],
    [208, 300, 293, 505, 251],
  ],
  shrub_02: [
    [264, 154, 320, 429, 292],
    [349, 203, 411, 424, 397],
    [426, 197, 487, 424, 468],
    [430, 12, 466, 192, 452],
  ],
  shrub_03: [
    [23, 18, 138, 153, 86],
    [158, 57, 265, 180, 216],
    [12, 156, 161, 333, 96],
    [231, 193, 306, 298, 271],
    [23, 341, 128, 463, 79],
    [242, 306, 386, 478, 318],
  ],
};
function cutouts(key) {
  const image = tiles[key].image,
    mask = tiles[key + '-alpha'].image;
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(mask, 0, 0);
  const a = ctx.getImageData(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0);
  const rgb = ctx.getImageData(0, 0, canvas.width, canvas.height);
  for (let p = 3; p < rgb.data.length; p += 4) rgb.data[p] = a.data[p - 2];
  ctx.putImageData(rgb, 0, 0);
  return leaves[key].map(([x, y, r, b, stem]) => ({
    canvas,
    x: x * 2,
    y: y * 2,
    w: (r - x) * 2,
    h: (b - y) * 2,
    stem: (stem - x) / (r - x),
  }));
}

// Material for a single connected, leafy shoot, never a whole shrub. The
// parent bough is built in 3D. The smaller forks are assembled once at load
// time using scanned foliage and bark, with a deterministic local seed.
export function shootTexture() {
  const groups = Object.keys(leaves).map(cutouts);
  const wood = tiles.bark.image;
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const g = canvas.getContext('2d');
  g.imageSmoothingQuality = 'high';
  let seed = 71982;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const between = (a, b) => a + rand() * (b - a);
  function stem(x, y, u, v, w) {
    const dx = u - x,
      dy = v - y;
    g.save();
    g.translate(x, y);
    g.rotate(Math.atan2(dy, dx) - Math.PI * 0.5);
    g.drawImage(wood, 294, 38, 19, 394, -w * 0.5, 0, w, Math.hypot(dx, dy) + 0.6);
    g.restore();
  }
  function leaf(choices, x, y, angle, len) {
    const part = choices[Math.floor(rand() * choices.length)];
    const w = ((len * part.w) / part.h) * between(0.84, 1.32);
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    if (rand() < 0.5) g.scale(-1, 1);
    g.drawImage(part.canvas, part.x, part.y, part.w, part.h, -part.stem * w, -len, w, len + 0.65);
    g.restore();
  }
  for (let j = 0; j < 16; j++) {
    const choices = groups[j % 3],
      sign = rand() > 0.5 ? 1 : -1;
    g.save();
    g.translate((j % 8) * 256, Math.floor(j / 8) * 512);
    g.beginPath();
    g.rect(2, 3, 252, 508);
    g.clip();
    const trunk = (t) => [128 + sign * 11 * Math.sin(t * 6.07), 510 - 446 * t];
    const count = 13 + (j % 5);
    for (let i = 1; i <= count; i++) {
      const t = i / count;
      const [x, y] = trunk(t);
      stem(...trunk((i - 1) / count), x, y, 6 - 4 * t);
      const side = i % 2 ? sign : -sign;
      const reach = (side > 0 ? 252 - x : x - 4) * (0.6 + 0.21 * Math.sin(3 * t)) * between(0.56, 0.92);
      const rise = between(22, 67) * (1.12 - t * 0.48);
      const size = between(29, 41) * (j % 3 === 1 ? 1.32 : 1);
      const leaves = 4 + Math.floor(4 * rand());
      for (let m = 1; m <= leaves; m++) {
        const u = m / leaves,
          v = (m - 1) / leaves;
        const at = (p) => [x + side * reach * p, y - rise * (p * 0.56 + p * p * 0.44)];
        const [X, Y] = at(u);
        stem(...at(v), X, Y, 2.7 - u * 1.4);
        const angle = side * ((m % 2 ? 0.12 : 1.43) + between(-0.34, 0.28));
        leaf(choices, X, Y, angle, size * between(0.71, 1.23) * (1 - 0.16 * t));
      }
      leaf(choices, x, y, between(-0.54, 0.54), size * between(0.87, 1.35));
    }
    g.restore();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.name = 'shrub-shoots';
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
