import { CatmullRomCurve3, Group, Vector3 } from 'three';
import { globalPoint, local, TAU } from '../../../world/ocean/domain/geography.js';
import { air } from '../../../world/weather/application/weather.js';
import { plumage, swallowRig } from '../../hunting/rendering/bird-rigs.js';
import { makeAnimal } from '../../hunting/rendering/wildlife-mesh.js';

const { sin, cos, atan2, hypot, max, abs } = Math;
const pools = new WeakMap();

// Only the nearest island owns this world's close-up animals. Keep one set of
// wing buffers and materials, but independent joints and morph weights.
function makePool() {
  const root = new Group();
  root.name = '海岛 · 河岸鸟群';
  const first = swallowRig(root, plumage(air.uWet), 0, false);
  const swallows = [first];
  for (let i = 1; i < 4; i++) {
    const copy = first.root.clone();
    const body = copy.getObjectByName(first.body.name);
    const wings = first.wings.map(w => {
      const joint = body.getObjectByName(w.joint.name);
      return { s: w.s, joint, wing: joint.getObjectByName(w.wing.name) };
    });
    copy.name = '海岛 · 家燕 ' + (i + 1);
    root.add(copy);
    swallows.push({ root: copy, body, wings });
  }
  return { root, swallows, pheasants: [] };
}

// Check the entire walking circuit before admitting a pair. A narrower circuit
// or a site upstream can avoid a cut bank, even on the smaller wet islands.
function findBank(profile, focus) {
  const { ground, center, river, length } = profile;
  for (const offset of [0, .04, .09, .16, .24]) {
    const x = focus - 2 - length * offset;
    for (const scale of [1, .7, .5]) for (const side of [-1, 1]) {
      const z = center(x) + side * (river(x).width * .9 + 8);
      let safe = true;
      for (let j = 0; j < 64 && safe; j++) {
        const angle = j * TAU / 64;
        for (const i of [0, 1]) {
          const u = x + cos(angle) * (3.7 + 1.7 * i) * scale;
          const v = z + sin(angle) * (2.8 + i) * scale;
          const { width, level } = river(u);
          const slope = hypot(ground(u+.5,v)-ground(u-.5,v), ground(u,v+.5)-ground(u,v-.5));
          if (abs(v - center(u)) < width * .6 + .8 || ground(u,v) < max(.95, level + .15) || slope > .46) {
            safe = false;
            break;
          }
        }
      }
      if (safe) return { x, z, scale };
    }
  }
  return null;
}

function circuit(island, profile, focus, bank, i, dry) {
  const points = [];
  for (let j = 0; j < 64; j++) {
    const angle = j * TAU / 64;
    const x = bank ? bank.x + cos(angle) * (3.7 + 1.7*i) * bank.scale : focus + cos(angle) * (20 + i*3);
    const z = bank ? bank.z + sin(angle) * (2.8 + i) * bank.scale : profile.center(x) + sin(angle) * (8 + i*2);
    const p = globalPoint(island.e + x, island.s + z);
    const h = profile.ground(x, z);
    const y = bank ? h : max(0, h, profile.river(x).level) + (dry ? 3.1 : 15.2) + i*.74 + .55*sin(2*angle);
    points.push(new Vector3(p.x, y, p.z));
  }
  return new CatmullRomCurve3(points, true);
}

export function islandAnimals(group, geo, island, profile) {
  const dry = profile.dry ?? island.scale < 150;
  const focus = profile.source + profile.length * .88;
  let bank = dry ? null : undefined;
  const center = globalPoint(island.e + focus, island.s + profile.center(focus));
  const height = geo.seaLevel + profile.river(focus).level;
  const flight = [], walk = [];
  const tangent = new Vector3();
  function follow(root, path, cycle, camera, range) {
    const u = cycle % 1;
    const point = path.getPointAt(u, root.position);
    path.getPointAt((u + .001) % 1, tangent).sub(point);
    point.y += geo.seaLevel;
    root.visible = point.distanceToSquared(camera) < range * range;
    if (!root.visible) return false;
    root.rotation.set(0, -atan2(tangent.z, tangent.x), atan2(tangent.y, hypot(tangent.x, tangent.z)), 'YZX');
    return true;
  }

  return function update(t, camera, habitat) {
    let pool = pools.get(geo);
    const count = habitat?.animals ?? 0;
    const eye = camera?.position ?? camera;
    if (!count || !eye || hypot(eye.x - center.x, eye.z - center.z, eye.y - height) > 155) {
      if (pool?.owner === update) pool.root.visible = false;
      return;
    }
    if (!pool) pools.set(geo, pool = makePool());
    if (pool.owner !== update) {
      group.add(pool.root);
      pool.owner = update;
    }
    pool.root.visible = true;
    if (count >= 3 && bank === undefined) bank = findBank(profile, focus);
    const groundCount = bank ? Math.min(2, Math.floor(count / 3)) : 0;
    for (let i = 0; i < pool.swallows.length; i++) {
      const rig = pool.swallows[i];
      rig.root.visible = i < count - groundCount;
      if (!rig.root.visible) continue;
      const path = flight[i] ??= circuit(island, profile, focus, null, i, dry);
      const phase = t * .48 + i * 1.55;
      if (!follow(rig.root, path, phase / TAU, eye, 115)) continue;
      rig.body.rotation.x = -.24 * cos(phase);
      const beat = t * (8.1 + i * .21) * TAU - i;
      for (const w of rig.wings) {
        w.wing.morphTargetInfluences[0] = .98;
        w.joint.rotation.x = w.s * (.10 + .62 * sin(beat));
        w.joint.rotation.y = .15 * w.s * cos(phase);
      }
    }
    for (let i = 0; i < 2; i++) {
      let bird = pool.pheasants[i];
      if (i >= groundCount) {
        if (bird) bird.root.visible = false;
        continue;
      }
      const path = walk[i] ??= circuit(island, profile, focus, bank, i, dry);
      const distance = .45 * t + i * path.getLength() * .25;
      const cycle = distance / path.getLength();
      if (!bird) {
        path.getPointAt(cycle % 1, tangent);
        tangent.y += geo.seaLevel;
        if (tangent.distanceToSquared(eye) > 65 * 65) continue;
        bird = pool.pheasants[i] = makeAnimal('ringneck');
        bird.root.name = '海岛 · 环颈雉 ' + (i + 1);
        pool.root.add(bird.root);
      }
      if (!follow(bird.root, path, cycle, eye, 65)) continue;
      // Match the collision surface exactly across sharp relief transitions.
      const p = bird.root.position;
      const { e, s } = local(p.x, p.z);
      p.y = geo.seaLevel + profile.ground(e - island.e, s - island.s);
      bird.pose(t, distance * TAU / bird.stride, .45, .08, .37);
    }
  };
}
