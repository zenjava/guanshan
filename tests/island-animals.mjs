import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Group, Vector3 } from 'three';
import { elevationGrid } from '../src/world/terrain/domain/elevation-grid.js';
import { geography, islands, globalPoint, local } from '../src/world/ocean/domain/geography.js';
import { ecosystem } from '../src/world/ocean/domain/ecosystem.js';
import { islandAnimals } from '../src/features/ocean/rendering/island-animals.js';

test('islands share one wildlife pool, respect living counts and keep ringnecks on safe ground', () => {
  const relief = elevationGrid(Uint8Array.from(gunzipSync(readFileSync(new URL('../assets/relief.gz', import.meta.url)))).buffer);
  const geo = geography({ ground: () => 11, isBlocked: () => false }, { relief });
  const { habitats } = ecosystem();
  let pool, previous;
  for (const [i, island] of islands.entries()) {
    const group = new Group(), profile = geo.islandTerrain(island);
    const update = islandAnimals(group, geo, island, profile);
    const x = profile.source + profile.length * .88;
    const p = globalPoint(island.e + x, island.s + profile.center(x));
    const camera = { position: new Vector3(p.x, geo.seaLevel + profile.river(x).level + 3, p.z) };
    update(0, new Vector3(), habitats[i]);
    assert.equal(group.children.length, 0, 'no rigs for distant islands');
    update(0, camera, habitats[i]);
    pool ??= group.children[0];
    assert.equal(group.children[0], pool);
    if (previous) assert.equal(previous.children.length, 0);
    previous = group;
    assert.ok(pool.children.length <= 6);
    const birds = pool.children.filter(b => b.visible);
    assert.equal(birds.length, profile.dry ? 4 : 6, island.name);
    for (let j = 0; j < 160; j++) {
      update(j * .42, camera, habitats[i]);
      for (const bird of birds) {
        const { x, y, z } = bird.position;
        assert.ok(bird.visible && Number.isFinite(bird.rotation.y));
        if (bird.name.includes('环颈雉')) {
          const { e, s } = local(x, z);
          const u = e - island.e, v = s - island.s;
          const { width, level } = profile.river(u);
          assert.ok(Math.abs(y - geo.bed(x, z)) < .001);
          assert.ok(Math.abs(v - profile.center(u)) > width / 2);
          assert.ok(y > geo.seaLevel + level);
        } else assert.ok(y > geo.bed(x, z) + 2);
      }
    }
    update(70, camera, { animals: 1 });
    assert.equal(pool.children.filter(b => b.visible).length, 1);
    update(71, camera, { animals: 0 });
    assert.equal(pool.visible, false);
    update(72, camera.position, habitats[i]);
    assert.equal(pool.visible, true);
    update(73, null, null);
    assert.equal(pool.visible, false);
  }
});
