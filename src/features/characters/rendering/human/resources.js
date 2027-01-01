import { Texture, SRGBColorSpace, RepeatWrapping } from 'three';
import { readPack, decodeImage, inflate } from '../../../../engine/resources/pack-reader.js';

// A single immutable set per document. The world can render its lightweight
// character during download. Never swap a half-decoded head into a running pose.
export const humanAssets = { ready: false, face: null, hand: null, palm: null };
let pending;
export function mapFromPixels(pixels, color = true, repeat = 1) {
  const tex = new Texture(pixels);
  if (color) tex.colorSpace = SRGBColorSpace;
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.anisotropy = 4;
  tex.repeat.set(repeat, repeat);
  tex.needsUpdate = true;
  return tex;
}

export function loadHumanAssets(pack) {
  if (!pack) return Promise.resolve(false);
  if (!pending)
    pending = readPack(pack)
      .then(async rows => {
        const sources = Object.fromEntries(rows);
        const [face, hand, palm] = await Promise.all([
          decodeImage(sources['face.webp']),
          decodeImage(sources['hand.webp']),
          inflate(sources['palm.gz']),
        ]);
        const [vertices, indices] = new Uint32Array(palm, 0, 2);
        if (
          !vertices ||
          !indices ||
          indices % 3 ||
          8 + vertices * 6 + indices * (vertices >= 65536 ? 4 : 2) !== palm.byteLength
        )
          throw Error('手部网格长度不符');
        Object.assign(humanAssets, { face: mapFromPixels(face), hand: mapFromPixels(hand), palm, ready: true });
        return true;
      })
      .catch(error => {
        pending = undefined;
        throw error;
      });
  return pending;
}
let info;
export function humanManifest() {
  if (!info && typeof document !== 'undefined') {
    const node = document.getElementById('human-assets');
    if (node) info = JSON.parse(node.textContent);
  }
  return info;
}
export function ensureHumanAssets() {
  if (!pending)
    loadHumanAssets(humanManifest()?.body).catch(error => {
      console.warn('数字人材质未加载，保留基础人物', error);
    });
  return humanAssets.ready;
}
