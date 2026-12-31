import { AdditiveBlending, BufferGeometry, Color, DoubleSide, Float32BufferAttribute,
  Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Vector3, Vector4 } from 'three';
import { projectileLayers } from '../../rides/rendering/rides-projectile-batch.js';
import { arenaCraters, craterDepthAt, craterLimit, craterRadius } from '../domain/arena-craters.js';

const tau = 2 * Math.PI;
const skyBlue = [1.15, 2.2, 3.5], gold = [3.2, 1.52, .24], fire = [2.9, .53, .07];
const earth = new Set(['field', 'grass', 'road', 'valley-earth', 'valley-slab', 'valley-gravel']);

function waveGeometry(width, thickness) {
  const positions = [], index = [];
  for (let i = 0; i <= 32; i++) {
    const u = i / 16 - 1, taper = Math.max(0, 1 - u * u);
    const y = .57 * (1 - taper);
    positions.push(u * width, y - thickness * taper, -.38 * u * u,
      u * width, y + thickness * taper, -.38 * u * u);
    const k = i * 2;
    if (k) index.push(k - 2, k, k - 1, k - 1, k, k + 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  return geometry;
}

function craterMesh(center, floor, carveGround) {
  const positions = [], colors = [], index = [];
  const color = new Color(), slices = 80, rings = 12;
  for (let ring = 0; ring <= rings; ring++) {
    const r = craterRadius * ring / rings;
    for (let i = 0; i < slices; i++) {
      const a = i * tau / slices, x = r * Math.cos(a), z = r * Math.sin(a);
      const y = floor(center.x + x, center.z + z) - (carveGround ? craterDepthAt(r) : 0);
      positions.push(x, y - center.y + .018, z);
      const seam = Math.sin(6 * a + 2.3 * r) * Math.sin(11 * a - 1.14 * r);
      color.setHex(seam > .75 ? 0x865034 : r > 4.4 ? 0x4c362a : 0x271d19)
        .multiplyScalar(.74 + .25 * Math.sin(4.3 * r + 7.9 * a) ** 2 + .23 * seam);
      colors.push(color.r, color.g, color.b);
      if (!ring) continue;
      const at = ring * slices + i, next = ring * slices + (i + 1) % slices;
      index.push(at - slices, next, at, at - slices, next - slices, next);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, new MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  mesh.position.copy(center);
  mesh.name = '法天象地 · 陨坑';
  mesh.receiveShadow = true;
  return mesh;
}

export function erlangEffects(scene, terrain, craters = arenaCraters, carveGround = true) {
  const group = new Group();
  group.name = '法天象地';
  scene.add(group);
  const projectiles = projectileLayers(group);
  const { light, vapor } = projectiles;
  const blue = waveGeometry(1.55, .28), white = waveGeometry(1.33, .083);
  const glow = new MeshBasicMaterial({color:0x37bfff, opacity:.72, transparent:true,
    blending:AdditiveBlending, depthWrite:false, side:DoubleSide, toneMapped:false});
  const core = new MeshBasicMaterial({color:0xd9fcff, side:DoubleSide, toneMapped:false});
  const centers = { value: Array.from({length:craterLimit}, () => new Vector4()) };
  const count = { value: 0 };
  const patched = new WeakSet();
  const p = new Vector3(), q = new Vector3();
  const floor = terrain.baseGround ?? terrain.ground;

  function patchMaterial(material, fragment, origin) {
    const compile = material.onBeforeCompile, originalKey = material.customProgramCacheKey();
    const key = Object.hasOwn(material, 'customProgramCacheKey')
      ? material.customProgramCacheKey.bind(material) : () => originalKey;
    material.customProgramCacheKey = () => key() + (origin ? '-crater-bowl' : '-crater-cut');
    material.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer);
      // Some road materials build on another terrain material's shader hook.
      if (shader.vertexShader.includes('varying vec3 erlangWorld;')) return;
      shader.uniforms.erlangCenters = centers;
      shader.uniforms.erlangCount = count;
      if (origin) shader.uniforms.erlangOrigin = { value:origin };
      shader.vertexShader = 'varying vec3 erlangWorld;\n' + shader.vertexShader.replace(/void main\s*\(\s*\)\s*\{/, match =>
        match + '\nerlangWorld = (modelMatrix * vec4(position, 1.0)).xyz;');
      shader.fragmentShader = `varying vec3 erlangWorld;
        uniform vec4 erlangCenters[${craterLimit}];
        uniform int erlangCount;
        ${origin ? 'uniform vec3 erlangOrigin;' : ''}
      ` + shader.fragmentShader.replace(/void main\s*\(\s*\)\s*\{/, match => match + fragment);
    };
    material.needsUpdate = true;
  }

  function cutGround() {
    const meadow = scene.getObjectByName('观山 · 山田草地');
    for (const mesh of [...scene.children, ...(meadow?.children ?? [])]) {
      if (!mesh.isMesh || mesh.isInstancedMesh || !mesh.visible || patched.has(mesh.material)) continue;
      if (!mesh.userData.arenaGround && !earth.has(mesh.material.name) && !mesh.name.startsWith('真实高程 ·')) continue;
      patched.add(mesh.material);
      patchMaterial(mesh.material, `
        for (int i = 0; i < ${craterLimit}; i++) {
          if (i >= erlangCount) break;
          vec3 center = erlangCenters[i].xyz;
          if (abs(erlangWorld.y - center.y) < 3.4 &&
              distance(erlangWorld.xz, center.xz) < ${craterRadius - .012}) discard;
        }`);
    }
  }

  function syncCuts() {
    count.value = craters.length;
    craters.forEach(({ center }, i) => centers.value[i].set(center.x, center.y, center.z, 0));
  }
  function crater(center) {
    if (carveGround) cutGround();
    const mesh = craterMesh(center, floor, carveGround);
    patchMaterial(mesh.material, `
      float here = distance(erlangWorld.xz, erlangOrigin.xz);
      for (int i = 0; i < ${craterLimit}; i++) {
        if (i >= erlangCount) break;
        if (distance(erlangWorld.xz, erlangCenters[i].xz) + .004 < here) discard;
      }`, center);
    group.add(mesh);
    return mesh;
  }
  function wave() {
    const mesh = new Group();
    mesh.name = '法天象地 · 剑气';
    mesh.add(new Mesh(blue, glow), new Mesh(white, core));
    group.add(mesh);
    return mesh;
  }
  function fly(shot) {
    shot.mesh.position.copy(shot.position);
    q.copy(shot.position).add(p.subVectors(shot.position, shot.previous));
    if (shot.position.distanceToSquared(shot.previous) > 1e-6) shot.mesh.lookAt(q);
    light.line(shot.previous, shot.position, .31, skyBlue, .12, .78, .72);
    light.sprite(shot.position, 1.23, skyBlue, .42);
  }
  function burn({ center, age }) {
    const fade = Math.min(1, Math.max(0, (7 - age) / 2));
    if (!fade) return;
    for (let i = 0; i < 24; i++) {
      const angle = i * 2.399963, r = craterRadius * (.17 + .73 * Math.sqrt(i / 24));
      const x = center.x + r * Math.cos(angle), z = center.z + r * Math.sin(angle);
      const flicker = .66 + .34 * Math.sin(11 * age + 5 * angle);
      p.set(x, terrain.ground(x,z) + .06, z);
      q.set(x + .19 * Math.sin(age * 5 + i), p.y + .55 + flicker * 1.25, z + .21);
      light.flame(p,q,.23 + .26 * flicker,.095,i%3 ? fire : gold,fade * .83,age * 3 + i);
      const rise = (age * .59 + i / 24) % 1;
      p.y += .55 + 2.8 * rise;
      if (i % 2 === 0) vapor.smoke(p, .56 + rise * .86, [.17,.12,.09], fade * .36 * (1 - rise), angle);
      if (age < .42) {
        p.y = q.y + (.42 - age) * 2;
        light.sprite(p, .6, gold, .97 * (1 - age / .42));
      }
    }
    if (age < .4) {
      p.copy(center); p.y += .6;
      light.fireball(p, 1.6 + 8 * age, gold, (1 - age / .4) ** 2, age);
    }
  }
  function flush() {
    light.flush();
    vapor.flush();
  }
  function removeCrater(mesh) {
    mesh.removeFromParent();
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
  function dispose() {
    group.removeFromParent();
    projectiles.dispose();
    for (const resource of [blue,white,glow,core]) resource.dispose();
  }
  return { syncCuts, crater, removeCrater, wave, fly, burn, flush, dispose };
}
