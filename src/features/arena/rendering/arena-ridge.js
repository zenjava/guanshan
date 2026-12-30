import { Box3, DoubleSide, Matrix4, StaticDrawUsage } from 'three';
import { shared } from '../../../world/graphics/surfaces.js';
import { arenaTerrain } from './arena-terrain.js';

// The arena overlooks a ridge between it and the original courtyard. Use
// vertical cross sections of the actual opaque mountain mesh. Each 4 m bin
// stores a LOWER bound for every triangle crossing it, never an average.
const firstX = 176, step = 16, bins = 168, span = 4, z0 = -360;
const bin = z => Math.floor((z - z0) / span);
const { min, max } = Math;
function sections(geometry) {
  const p = geometry.attributes.position.array, ix = geometry.index.array;
  const strips = Array.from({length: 11}, (_, i) => ({
    x: firstX + step * i, floor: new Float32Array(bins).fill(Infinity)
  }));
  let slope = 0;
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i]*3, b = ix[i+1]*3, c = ix[i+2]*3;
    const right = max(p[a],p[b],p[c]);
    if (right < firstX) continue;
    const left = min(p[a],p[b],p[c]);
    const back = min(p[a+2],p[b+2],p[c+2]), front = max(p[a+2],p[b+2],p[c+2]);
    // Upper bound on the slope under the near plane, including triangle seams.
    if (right >= 384 && left <= 464 && back <= -186 && front >= -266) {
      const x = p[b]-p[a], y = p[b+1]-p[a+1], z = p[b+2]-p[a+2];
      const u = p[c]-p[a], v = p[c+1]-p[a+1], w = p[c+2]-p[a+2];
      slope = max(slope, Math.hypot(y*w-z*v,x*v-y*u)/Math.abs(x*w-z*u));
    }
    const start = max(0,Math.ceil((left-firstX)/step));
    const stop = min(strips.length-1,Math.floor((right-firstX)/step));
    if (stop < start) continue;
    const y = min(p[a+1],p[b+1],p[c+1]);
    const low = max(0,bin(back)), high = min(bins-1,bin(front));
    for (let j = start; j <= stop; j++) {
      const {floor} = strips[j];
      for (let k = low; k <= high; k++) floor[k] = min(floor[k], y);
    }
  }
  return {strips, slope};
}

function hiddenByRidge(eye, box, strips) {
  const a = box.min, b = box.max;
  const dy = b.y-eye.y, low = a.z-eye.z, high = b.z-eye.z;
  for (const {x,floor} of strips) {
    // Project all eight box corners onto this slice. The whole interval
    // must be behind the terrain, even at the highest corner.
    const t0 = (eye.x-x)/(eye.x-a.x), t1 = (eye.x-x)/(eye.x-b.x);
    const top = eye.y + dy*(dy>0?t1:t0) + 0.5;
    const l = bin(eye.z + low*(low>0?t0:t1) - 0.25);
    const r = bin(eye.z + high*(high>0?t1:t0) + 0.25);
    if (l < 0 || r >= bins) continue;
    let i = l;
    while (i <= r && floor[i] !== Infinity && floor[i] > top) i++;
    if (i > r) return true;
  }
  return false;
}

// Capture only static village batches, before actors and scenery at the
// arena are created. They remain in the scene graph for all physics queries.
function candidates(village) {
  const materials = new Set(shared.values()), boxes = new WeakMap(), list = [];
  for (const m of village) {
    if (!m.isMesh || m.isSkinnedMesh || !m.frustumCulled || m.children.length ||
        !m.material?.depthTest || m.material.transparent || m.material.isShaderMaterial ||
        m.geometry.isInstancedBufferGeometry || m.userData.frondBounds) continue;
    if (m.matrixAutoUpdate && !materials.has(m.material) && m.name !== '毛石墙 · 攀缘草本') continue;
    let box;
    if (m.isInstancedMesh) {
      if (m.instanceMatrix.usage !== StaticDrawUsage || !m.boundingSphere) continue;
      box = m.boundingSphere.getBoundingBox(new Box3());
    } else {
      const p = m.geometry.attributes.position;
      if (!p || p.usage !== StaticDrawUsage) continue;
      if (!boxes.has(p)) boxes.set(p, m.geometry.boundingBox || new Box3().setFromBufferAttribute(p));
      box = boxes.get(p).clone();
    }
    box.applyMatrix4(m.matrixWorld);
    // Allow for wind, tree-specific crown asymmetry and numerical error.
    box.expandByScalar(m.customDepthMaterial ? 6 : 0.5);
    if (box.max.x < firstX-8 && box.min.y > -80 && !box.isEmpty()) {
      list.push({m, box, matrix:m.matrixWorld.clone(), position:m.geometry.attributes.position,
        revision:m.geometry.attributes.position.version, version:m.instanceMatrix?.version, count:m.count});
    }
  }
  return list;
}

export function arenaRidge(scene, terrain, sun) {
  const hills = scene.getObjectByName('真实高程 · 观山村山脊与林地');
  const village = scene.children.slice();
  const restore = [];
  const grid=hills?.geometry, material=hills?.material, identity=new Matrix4();
  const vertices=grid?.attributes.position, index=grid?.index;
  const initialVertices=vertices?.version, initialIndex=index?.version;
  let data, list, tiles;
  return function draw(camera, render) {
    const eye = camera.position;
    const near = camera.near * Math.hypot(1,1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5]);
    // An unverified view, a different shadow volume, or a camera inside
    // the terrain always uses the normal draw path.
    if (!hills?.visible || hills.castShadow || !hills.layers.test(camera.layers) ||
        hills.geometry!==grid || hills.material!==material || !hills.matrixWorld.equals(identity) ||
        !index || grid.index!==index || index.version!==initialIndex ||
        vertices!==grid.attributes.position || vertices.version!==initialVertices ||
        !material.visible || !material.depthWrite || material.transparent || material.side!==DoubleSide ||
        !camera.isPerspectiveCamera || !(near < 1) || Math.abs(eye.x-424)>36 || Math.abs(eye.z+226)>36 ||
        sun.target.position.x<360 || sun.shadow.camera.far>100 ||
        sun.position.distanceToSquared(sun.target.position)>60*60) return render();
    data ??= sections(grid);
    // All accepted boxes are at least 220 m away along X. As long as the
    // ray begins above the surface and passes below it before the box, it
    // necessarily intersects the continuous, double-sided mountain mesh.
    const height = terrain.ground(eye.x,eye.z);
    if (!(eye.y-height > near*(data.slope+1)+0.05)) return render();
    list ??= candidates(village);
    tiles ??= arenaTerrain(grid,material);
    try {
      if (tiles) {
        tiles.select(camera);
        hills.material=tiles.material;
        hills.geometry=tiles.geometry;
      }
      for (const {m,box,matrix,position,revision,version,count} of list) {
        if (!m.visible || m.geometry.attributes.position !== position ||
            position.version!==revision || m.count!==count || m.instanceMatrix?.version !== version ||
            !m.matrixWorld.equals(matrix)) continue;
        if (hiddenByRidge(eye,box,data.strips)) {
          restore.push(m);
          m.visible=false;
        }
      }
      return render();
    } finally {
      hills.geometry=grid;
      hills.material=material;
      for (const m of restore) m.visible=true;
      restore.length=0;
    }
  };
}
