import { Texture, SRGBColorSpace, RepeatWrapping } from 'three';
import { readPack, decodeImage, inflate } from '../../../../engine/resources/pack-reader.js';

// Shared by the village and the studio. Publish only a complete set.
// The village awaits this same promise before constructing detailed actors.
export const humanAssets = { ready: false, face: null, hand: null, palm: null, ears: null };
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

// Both actors and stage share the templates. Keep the packed millimetre
// coordinates as views until the head is fitted. See tools/build-human-ear.cjs.
function decodeEars(buffer) {
  const bytes = new DataView(buffer);
  let offset = 0;
  function level() {
    const count = bytes.getUint16(offset, true),
      size = bytes.getUint16(offset + 2, true),
      quads = bytes.getUint32(offset + 4, true);
    offset += 8;
    if (!count || !size || !quads || size > count || offset + 2 * size + 8 * quads + 9 * count > buffer.byteLength)
      throw Error('耳廓网格长度不符');
    const loop = new Uint16Array(size);
    for (let i = 0; i < size; i++, offset += 2) {
      loop[i] = bytes.getUint16(offset, true);
      if (loop[i] >= count) throw Error('耳根边界越界');
    }
    const indices = new Uint16Array(quads * 6);
    for (const lane of [0, 1, 2, 5]) {
      let vertex = 0;
      for (let i = 0; i < quads; i++) {
        vertex = (vertex + bytes.getUint8(offset + i) + (bytes.getUint8(offset + i + quads) << 8)) & 65535;
        if (vertex >= count) throw Error('耳廓索引越界');
        indices[i * 6 + lane] = vertex;
      }
      offset += 2 * quads;
    }
    for (let i = 0; i < indices.length; i += 6) {
      indices[i + 3] = indices[i];
      indices[i + 4] = indices[i + 2];
    }
    const shape = new DataView(buffer, offset, count * 9);
    offset += shape.byteLength;
    return { shape, indices, loop, count };
  }
  const field = level(),
    close = level();
  if (offset !== buffer.byteLength) throw Error('耳廓网格尾部数据不符');
  return { field, close };
}

export function loadHumanAssets(pack) {
  if (!pack) return Promise.resolve(false);
  if (!pending)
    pending = readPack(pack)
      .then(async rows => {
        const sources = Object.fromEntries(rows);
        const [face, hand, palm, ear] = await Promise.all([
          decodeImage(sources['face.webp']),
          decodeImage(sources['hand.webp']),
          inflate(sources['palm.gz']),
          inflate(sources['ear.gz']),
        ]);
        const [vertices, indices] = new Uint32Array(palm, 0, 2);
        if (
          !vertices ||
          !indices ||
          indices % 3 ||
          8 + vertices * 6 + indices * (vertices >= 65536 ? 4 : 2) !== palm.byteLength
        )
          throw Error('手部网格长度不符');
        const ears = decodeEars(ear);
        Object.assign(humanAssets, { ears, face: mapFromPixels(face), hand: mapFromPixels(hand), palm, ready: true });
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
