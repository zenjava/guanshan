import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clone as copySkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { createVisitor } from '../../player/rendering/walker-visitor.js';
import { runBlend, strideLength } from '../../player/domain/ground-gait.js';
import { crowdRifle } from '../../equipment/rendering/equipment-models.js';
import { prepareContact } from './arena-contact.js';

const { sin, cos, PI } = Math;
const { smoothstep, clamp, lerp } = T.MathUtils;
const uniform = [
  [0x797655, 0x55553c, 0xa53a2a, 0x484935, 0x998e70],
  [0x53636d, 0x373f4b, 0x9a3028, 0x30383e, 0x778587],
];
let shared;

// Trim the close-up portrait mesh for distant characters. Keep the face
// albedo coordinates and the full skeleton; reuse every vertex buffer except
// the per-uniform colours. Clothing, bands and webbing share one draw.
function tailor(mesh, far = false) {
  const g = mesh.geometry,
    a = g.attributes;
  const bones = new Map(mesh.skeleton.bones.map((b, i) => [b.name, i]));
  const bag = bones.get('Rucksack'),
    head = bones.get('Head');
  const xyz = [],
    normals = [],
    uv = [],
    ids = [],
    weights = [];
  const colours = uniform.map(() => []);
  const body = [],
    face = [],
    mapped = new Int32Array(a.position.count).fill(-1),
    cells = new Map();
  const dyes = uniform.map((p) => p.map((h) => new T.Color(h)));
  const c = new T.Color();
  function colour(hex, slot = -1, light = 1) {
    c.setHex(hex);
    for (let k = 0; k < colours.length; k++) {
      const col = slot < 0 ? c : dyes[k][slot];
      colours[k].push(col.r * light, col.g * light, col.b * light);
    }
  }
  function vertex(i, material) {
    if (mapped[i] >= 0) return mapped[i];
    const x = a.position.getX(i),
      y = a.position.getY(i),
      z = a.position.getZ(i);
    const bone = a.skinIndex.getX(i);
    if (bone === bag) return -1;
    // Remove the canvas pack's shoulder cords as well as its bag. The
    // shoulder cords on the visitor are weighted to the torso, not the bag.
    if (material === 0 && y > 1 && Math.abs(x) > 0.055 && a.color.getX(i) > a.color.getY(i) * 1.48) return -1;
    const headPart = material === 3 || material === 4;
    // Merge only points belonging to the same surface and skin region.
    const size = far
      ? headPart
        ? 0.014
        : 0.023
      : material === 4
        ? 0.0029
        : material === 3
          ? 0.0068
          : material === 5
            ? 0.009
            : 0.008;
    const key =
      Math.round(x / size) +
      512 * (Math.round(y / size) + 1024 * (Math.round(z / size) + 512 * (material + 8 * bone)));
    const known = cells.get(key);
    if (known !== undefined) return (mapped[i] = known);
    const j = xyz.length / 3;
    mapped[i] = j;
    cells.set(key, j);
    xyz.push(x, y, z);
    normals.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i));
    uv.push(a.uv.getX(i), a.uv.getY(i));
    for (let l = 0; l < 4; l++) {
      ids.push(a.skinIndex.array[4 * i + l]);
      weights.push(a.skinWeight.array[4 * i + l]);
    }
    const r = a.color.getX(i),
      green = a.color.getY(i),
      b = a.color.getZ(i);
    if (far && headPart) colour(material === 4 ? 0x34231d : 0xc38664, -1, 0.88 + 0.105 * sin(180 * y));
    else if (!headPart && bone !== head && b > r * 1.145 && green > r * 1.08) {
      const textile = y > 0.904 && b > 0.085;
      // Clustered dye variation remains visible beyond the detailed ripstop.
      const cell = Math.floor(x * 29) + 31 * Math.floor(y * 22) + 137 * Math.floor(z * 21);
      const speckle = sin(cell * 31.73 + 0.45);
      const tone = speckle < -0.76 ? 0.56 : speckle > 0.84 ? 1.34 : 0.97;
      colour(0, textile ? 0 : 1, tone * clamp(b / (textile ? 0.475 : 0.061), 0.31, 1.29));
    } else {
      for (const colors of colours) colors.push(r, green, b);
    }
    return j;
  }
  for (const range of g.groups) {
    const mat = range.materialIndex,
      out = !far && (mat === 3 || mat === 4) ? face : body;
    // The scalp already carries the cropped hairstyle. The 1040 separate
    // fine hair locks used for the portrait are invisible at combat distance.
    const end = range.start + (mat === 5 ? Math.min(range.count, 112 * 27 * 6) : range.count);
    for (let i = range.start; i < end; i += 3) {
      const u = vertex(g.index.array[i], mat),
        v = vertex(g.index.array[i + 1], mat),
        w = vertex(g.index.array[i + 2], mat);
      if (u >= 0 && v >= 0 && w >= 0 && u !== v && v !== w && w !== u) out.push(u, v, w);
    }
  }
  // Rows describe the stitched edge of a textile strip, in metres.
  function band(bone, rows, count, slot, shade = 0x302f28, warp = 0) {
    if (far) count = Math.ceil(count * 0.56);
    const start = xyz.length / 3;
    rows.forEach(([x, y, z, w, d, light = 1], row) => {
      for (let i = 0; i < count; i++) {
        const angle = (2 * PI * i) / count,
          s = sin(angle),
          f = cos(angle),
          seam = 0.0014 * sin(9 * angle + 0.4 * row);
        const profile = bone === head ? Math.sign(f) * Math.pow(Math.abs(f), 0.68) : f;
        xyz.push(x + (w + seam) * s, y + warp * (s + 0.5 * sin(2 * angle)), z + (d + seam) * profile);
        normals.push(s, 0, f);
        uv.push(i / count, row / 5);
        ids.push(bone, 0, 0, 0);
        weights.push(1, 0, 0, 0);
        colour(shade, slot, light * (1 + 0.055 * sin(angle * 13 + row)));
        if (row) {
          const q = start + (row - 1) * count + i,
            r = start + (row - 1) * count + ((i + 1) % count);
          body.push(q, r, r + count, q, r + count, q + count);
        }
      }
    });
  }
  // Contoured helmet, visor rim, ear defenders, carrier and pack. Keep these
  // on the corresponding skin joints so the distant gear has real contacts.
  band(head, [
    [0, 1.622, -0.008, 0.09, 0.101, 0.46],
    [0, 1.63, -0.008, 0.106, 0.124, 0.57],
    [0, 1.639, -0.008, 0.109, 0.125, 0.97],
    [0, 1.676, -0.01, 0.102, 0.12, 1.15],
    [0, 1.708, -0.014, 0.081, 0.102, 1.03],
    [0, 1.728, -0.016, 0.055, 0.077, 0.94],
    [0, 1.74, -0.016, 0, 0, 1.21],
  ], 24, 0);
  band(head, [
    [0, 1.59, 0.005, 0.09, 0.109, 0.48],
    [0, 1.617, 0.005, 0.094, 0.113, 1.05],
    [0, 1.621, 0.005, 0.095, 0.115, 0.67],
  ], 22, -1, 0x34444a);
  const chest = bones.get('Chest');
  band(chest, [
    [0, 1.092, 0, 0.154, 0.122, 0.65],
    [0, 1.112, 0, 0.169, 0.14, 0.9],
    [0, 1.317, 0, 0.184, 0.139, 1],
    [0, 1.383, 0, 0.136, 0.117, 1.13],
    [0, 1.403, 0, 0.126, 0.086, 0.96],
  ], 18, 3);
  band(chest, [
    [0, 1.119, -0.123, 0.081, 0.037, 0.53],
    [0, 1.15, -0.151, 0.118, 0.081, 0.8],
    [0, 1.359, -0.145, 0.12, 0.085, 1],
    [0, 1.39, -0.119, 0.101, 0.039, 1.15],
    [0, 1.398, -0.107, 0.078, 0, 0.94],
  ], 14, 3);
  for (const s of [-1, 1]) {
    band(head, [
      [0.094 * s, 1.54, 0, 0.012, 0.021, 0.63],
      [0.101 * s, 1.561, 0, 0.024, 0.041, 0.84],
      [0.1 * s, 1.619, 0, 0.021, 0.04, 1.08],
      [0.096 * s, 1.64, 0, 0.014, 0.023, 0.9],
    ], 12, 3);
    const upper = bones.get('Upper arm ' + s);
    band(
      upper,
      [
        [0.213 * s, 1.227, 0, 0.062, 0.068, 0.66],
        [0.213 * s, 1.232, 0, 0.065, 0.072, 0.97],
        [0.211 * s, 1.252, 0, 0.067, 0.074, 0.87],
        [0.209 * s, 1.258, 0, 0.068, 0.075, 0.76],
        [0.207 * s, 1.279, 0, 0.069, 0.076, 1],
        [0.206 * s, 1.283, 0, 0.065, 0.072, 0.51],
      ],
      20,
      2,
      0,
      s * 0.009,
    );
    band(
      bones.get('Chest'),
      [
        [0.085 * s, 1.188, 0.135, 0.034, 0.029, 0.65],
        [0.085 * s, 1.198, 0.138, 0.04, 0.03, 0.89],
        [0.085 * s, 1.272, 0.141, 0.039, 0.031, 1],
        [0.085 * s, 1.278, 0.145, 0.041, 0.034, 0.62],
        [0.085 * s, 1.3, 0.143, 0.041, 0.034, 1],
        [0.085 * s, 1.31, 0.139, 0.034, 0.027, 0.78],
      ],
      16,
      0,
    );
    // Broad woven straps run over each shoulder and meet the chest pouches.
    for (const d of [-1, 1])
      band(
        bones.get('Chest'),
        [
          [0.09 * s, 1.204, 0.086 * d, 0.024, 0.013, 0.62],
          [0.096 * s, 1.295, 0.112 * d, 0.022, 0.011, 0.76],
          [0.109 * s, 1.354, 0.105 * d, 0.024, 0.01, 0.89],
          [0.116 * s, 1.403, 0.083 * d, 0.023, 0.012, 1],
          [0.121 * s, 1.433, 0.062 * d, 0.023, 0.012, 1],
          [0.121 * s, 1.447, 0.032 * d, 0.023, 0.016, 0.96],
          [0.121 * s, 1.449, 0, 0.023, 0.024, 0.88],
          [0.121 * s, 1.443, 0, 0.024, 0.02, 0.86],
        ],
        12,
        4,
      );
  }
  const base = new T.BufferGeometry();
  base.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  base.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  base.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  base.setAttribute('skinIndex', new T.Uint16BufferAttribute(ids, 4));
  base.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4));
  base.setIndex([...body, ...face]);
  return colours.map((color) => {
    const data = new T.BufferGeometry();
    for (const [key, value] of Object.entries(base.attributes)) data.setAttribute(key, value);
    data.setAttribute('color', new T.Float32BufferAttribute(color, 3));
    data.setIndex(base.index);
    if (!far) {
      data.addGroup(0, body.length, 0);
      data.addGroup(body.length, face.length, 1);
    }
    return data;
  });
}

function resources() {
  const grip = new T.Group();
  // This hidden pose source is copied into the squad meshes. Keep it geometry-only.
  const sampler = createVisitor(floor, grip, false);
  const { mesh } = sampler;
  const guns = uniform.map((_, k) => {
    const rifle = crowdRifle(k === 1);
    return {
      geometry: mergeGeometries(rifle.children.map(m => m.geometry), false),
      barrel: new T.Vector3(...rifle.userData.fx),
    };
  });
  const steel = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.53,
    metalness: 0.22,
    side: T.DoubleSide,
  });
  const suits = tailor(mesh),
    distant = tailor(mesh, true),
    materials = [mesh.material[0], mesh.material[3]];
  mesh.geometry.dispose();
  mesh.geometry = suits[0];
  for (const m of mesh.material) if (!materials.includes(m)) m.dispose();
  mesh.material = materials;
  const template = copySkeleton(mesh);
  return {
    sampler,
    template,
    grip,
    suits,
    distant,
    materials,
    guns,
    steel,
    flare: new T.IcosahedronGeometry(0.046, 0),
    glow: new T.MeshBasicMaterial({
      color: 0xffca62,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  };
}

// All positions supplied by the arena are foot contacts. A private, flat
// support frame lets the original visitor gait lock planted boots to that
// moving frame; the arena owns terrain, collision and elevation.
const floor = { floorAt: () => 0, onRoof: false };
const wind = { x: 0, z: 0 };
const zero = new T.Vector3();
export function makeRival({ scene, index = 0 }) {
  const k = Math.abs(Math.trunc(index)) % uniform.length;
  const root = new T.Group(),
    grip = new T.Group(),
    group = new T.Group();
  root.name = '山村训练场 · 红队 ' + (index + 1);
  shared ||= resources();
  const mesh = copySkeleton(shared.template);
  const bones = mesh.skeleton.bones,
    source = shared.sampler.mesh.skeleton.bones;
  mesh.geometry = shared.suits[k];
  mesh.material = shared.materials;
  mesh.frustumCulled = true;
  mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 0.79, 0), 1.43);
  mesh.name = '红队队员 ' + (index + 1);
  const far = new T.SkinnedMesh(shared.distant[k], shared.materials[0]);
  far.bind(mesh.skeleton, mesh.bindMatrix);
  far.boundingSphere = mesh.boundingSphere;
  far.castShadow = far.receiveShadow = true;
  far.visible = false;
  prepareContact(mesh);
  prepareContact(far);
  const detail = new T.LOD();
  detail.addLevel(mesh, 0);
  detail.addLevel(far, 16, 0.12);
  // Preserve facial detail through a zoomed scope. Use angular size and
  // hysteresis so a character cannot flicker at the switching distance.
  detail.update = function (camera) {
    const a = this.matrixWorld.elements,
      b = camera.matrixWorld.elements;
    const metres = Math.hypot(a[12] - b[12], a[13] - b[13], a[14] - b[14]);
    const projected = (metres * Math.tan(((camera.fov || 62) * PI) / 360)) / 0.601;
    far.visible = projected > (far.visible ? 14 : 16);
    mesh.visible = !far.visible;
  };
  group.add(detail, grip);
  const { geometry, barrel } = shared.guns[k];
  const rifle = new T.Mesh(geometry, shared.steel);
  rifle.name = k === 1 ? '长镜训练枪' : '训练步枪';
  rifle.castShadow = rifle.receiveShadow = true;
  const flash = new T.Mesh(shared.flare, shared.glow);
  flash.visible = false;
  flash.position.copy(barrel);
  flash.position.z += 0.036;
  grip.add(rifle, flash);
  group.name = '队员动作';
  root.add(group);
  scene.add(root);
  const bone = (name) => mesh.getObjectByName(name);
  const hip = bone('Pelvis'),
    spine = bone('Spine'),
    chest = bone('Chest'),
    neck = bone('Neck'),
    head = bone('Head');
  const arms = [-1, 1].map((s) => ({
    s,
    arm: bone('Upper arm ' + s),
    elbow: bone('Elbow ' + s),
    wrist: bone('Wrist ' + s),
    fingers: bone('Knuckles ' + s),
    tips: bone('Fingertips ' + s),
  }));
  const style = k === 1 ? -1 : 1;
  const finalGrip = new T.Vector3(-0.465, 0.051, 0.304 + 0.04 * k);
  const laid = new T.Quaternion().setFromEuler(new T.Euler(0.013, -0.58 - 0.16 * k, PI * 0.5, 'YXZ'));
  const posture = {
    kind: 'rifle',
    aim: 1,
    pitch: 0,
    kick: 0,
    low: 0,
    prone: 0,
    locked: true,
    forward: 1,
    side: 0,
    watch: 0,
  };
  const gait = { posture };
  let avatar;
  let wasDown = 0,
    elapsed = 0.49 * k,
    phase = (index * 0.381966) % 1;
  function fall(amount) {
    // Progress is absolute, so a skipped frame or a late first update
    // still arrives at the same resting pose without a physics explosion.
    const sink = smoothstep(amount, 0.46, 0.9),
      settle = smoothstep(amount, 0.34, 0.88);
    const impact = sin(PI * smoothstep(amount, 0.67, 0.91));
    hip.position.y += 0.003 * sink;
    hip.position.x += style * 0.035 * sink;
    spine.rotation.x = lerp(spine.rotation.x, 1.681 + 0.05 * impact, sink);
    chest.rotation.x = lerp(chest.rotation.x, -0.1, settle);
    chest.rotation.y *= 1 - settle;
    neck.rotation.x = lerp(neck.rotation.x, -0.047, settle);
    head.rotation.set(
      lerp(head.rotation.x, 0.017, settle),
      lerp(head.rotation.y, style * 1.34, settle),
      head.rotation.z * (1 - settle),
    );
    for (const { s, arm, elbow, wrist, fingers, tips } of arms) {
      const t = s === style ? 1 : 0;
      // One arm comes forward to break the fall while the other folds to
      // the outside. The weapon is released before ground contact.
      arm.rotation.set(
        lerp(arm.rotation.x, -2.61 - 0.09 * t, settle),
        lerp(arm.rotation.y, 0.035 * s, settle),
        lerp(arm.rotation.z, s * (0.44 + 0.42 * t), settle),
      );
      elbow.rotation.set(
        lerp(elbow.rotation.x, -0.55 + 0.11 * t, settle),
        lerp(elbow.rotation.y, 0, settle),
        lerp(elbow.rotation.z, -s * (0.14 + 0.37 * t), settle),
      );
      wrist.rotation.set(
        lerp(wrist.rotation.x, 0.07, settle),
        lerp(wrist.rotation.y, 0, settle),
        lerp(wrist.rotation.z, -s * 1.19, settle),
      );
      fingers.rotation.z *= 1 - 0.72 * settle;
      tips.rotation.z *= 1 - 0.72 * settle;
    }
    const release = smoothstep(amount, 0.4, 0.72);
    grip.position.lerp(finalGrip, release);
    grip.position.y += 0.046 * sin(PI * smoothstep(amount, 0.69, 0.865));
    grip.quaternion.slerp(laid, release);
  }
  function pose(dt, { position, yaw = 0, pitch = 0, speed = 0, fire = 9, hit = 9, defeat = 0, crouch = 0 }) {
    const d = clamp(defeat, 0, 1);
    const dx = position.x - root.position.x,
      dz = position.z - root.position.z;
    root.position.copy(position);
    root.rotation.y = yaw;
    if (d === 1 && wasDown === 1) return;
    dt = clamp(dt, 0, 0.15);
    wasDown = d;
    elapsed += dt;
    const flinch = hit >= 0 && hit < 0.34 ? sin((PI * hit) / 0.34) * Math.exp(-hit * 4) * (1 - d) : 0;
    const shot = fire >= 0 && fire < 0.195 ? sin((PI * fire) / 0.195) * Math.exp(-fire * 8) * (1 - d) : 0;
    const pace = Math.abs(speed) * (1 - smoothstep(d, 0, 0.34));
    posture.low = clamp(Math.max(crouch, smoothstep(d, 0, 0.31)) + 0.2 * flinch, 0, 1);
    posture.prone = smoothstep(d, 0.27, 0.78);
    posture.kick = shot;
    posture.pitch = clamp(pitch, -1.36, 1.3) * (1 - smoothstep(d, 0.05, 0.45)) - 0.22 * flinch;
    posture.watch = smoothstep(-posture.pitch, 0.14, 1.26);
    // A rival may track the player while circling or backing into cover.
    // Express travel in the chest's current frame, independent of aiming.
    const travel = Math.hypot(dx, dz);
    if (pace < 0.045 || dt === 0 || travel > 1.4) {
      posture.forward = speed < 0 ? -1 : 1;
      posture.side = 0;
    } else if (travel > 0.00001) {
      const x = sin(yaw),
        z = cos(yaw),
        mix = 1 - Math.exp(-dt * 18);
      posture.forward = lerp(posture.forward, (dx * x + dz * z) / travel, mix);
      posture.side = lerp(posture.side, (dx * z - dz * x) / travel, mix);
    }
    const sprint = pace > 2.12;
    const run = runBlend(pace, sprint) * (1 - posture.low);
    phase = (phase + dt * pace / strideLength(pace, run, posture.low, posture.prone)) % 1;
    Object.assign(gait, { pace, phase, run, elapsed, flinch });
    shared.sampler.animate(
      elapsed,
      zero,
      0,
      pace,
      wind,
      true,
      sprint,
      0.145 * style * flinch,
      0,
      posture,
      phase,
    );
    for (let i = 0; i < bones.length; i++) {
      bones[i].position.copy(source[i].position);
      bones[i].quaternion.copy(source[i].quaternion);
    }
    grip.position.copy(shared.grip.position);
    grip.quaternion.copy(shared.grip.quaternion);
    group.rotation.y = style * (0.105 * flinch + 0.24 * smoothstep(d, 0.3, 0.9));
    head.rotation.z += flinch * 0.16 * style;
    head.rotation.x += flinch * 0.082;
    if (d > 0) fall(d);
    flash.visible = fire >= 0 && fire < 0.068 && d === 0;
    if (flash.visible) {
      const f = (1 - fire / 0.068) * (0.98 + 0.08 * sin(elapsed * 90));
      flash.scale.set(f * 0.75, f * 0.82, f * 2.32);
      flash.rotation.z = fire * 60 + index;
    }
  }
  // Keep a single visible surface tree for rendering, exact gear ray tests
  // and the emitter. Detaching the close-up rig restores the current gait
  // and the original articulated fall, with no reset of the combat clock.
  function show(next) {
    avatar?.root.removeFromParent();
    avatar = next;
    group.visible = !avatar;
    if (avatar) root.add(avatar.root);
    (avatar?.weapon ?? grip).add(flash);
    flash.position.copy(avatar?.muzzle ?? barrel);
    flash.position.z += 0.036;
  }
  function muzzle(out = new T.Vector3()) {
    return avatar ? avatar.weapon.localToWorld(out.copy(avatar.muzzle)) : grip.localToWorld(out.copy(barrel));
  }
  pose(0, { position: root.position });
  return { root, pose, muzzle, show, gait, uniform: k + 1 };
}
