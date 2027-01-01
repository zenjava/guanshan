import { mapFromPixels } from '../../rendering/human/resources.js';
import { readPack, decodeImage } from '../../../../engine/resources/pack-reader.js';

export const studioAssets = {};
// Studio mode does not start the world material stream.
export async function floorMaps() {
  const materials = JSON.parse(document.getElementById('materials').textContent);
  const keys = ['granite', 'granite-n'];
  const images = materials.terrain
    ? Object.fromEntries(
        (
          await Promise.all(
            materials.terrain.filter(([, rows]) => rows.some(([id]) => keys.includes(id))).map(readPack)
          )
        ).flat()
      )
    : materials;
  await Promise.all(
    keys.map(async name => {
      studioAssets[name] = mapFromPixels(await decodeImage(images[name]), name === 'granite', 78);
    })
  );
}
