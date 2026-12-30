import * as T from 'three';
const { cos, sin, hypot, min, max, PI, abs } = Math;
const { clamp, smoothstep } = T.MathUtils;
const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const up=V(0,1,0);
function stainMap() {
  const side = 192,
    pixels = new Uint8Array(side * side * 4);
  let seed = 98473;
  const rnd = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  const spots = [];
  for (let i = 0; i < 87; i++) {
    const angle = rnd() * PI * 2,
      d = 0.31 + 0.57 * rnd();
    spots.push([cos(angle) * d, sin(angle) * d, (0.011 + 0.092 * rnd() ** 2) * (1.21 - d)]);
  }
  for (let i = 0; i < side * side; i++) {
    const x = (((i % side) + 0.5) * 2) / side - 1,
      z = ((Math.floor(i / side) + 0.5) * 2) / side - 1;
    const a = Math.atan2(z, x),
      grain = rnd(),
      r = 0.42 + 0.04 * sin(a * 7) + 0.055 * sin(a * 5.2) + 0.03 * sin(a * 17) + 0.065 * grain;
    let shade = r - hypot(x, z * 1.18);
    for (const [ox, oz, s] of spots) if (abs(x - ox) < s) shade = max(shade, s - hypot(x - ox, z - oz));
    const j = i * 4,
      l = 0.76 + grain * 0.24;
    pixels[j] = 255 * l;
    pixels[j + 1] = pixels[j + 2] = 174 * l;
    pixels[j + 3] = (149 + 96 * grain) * smoothstep(shade, -0.005, 0.015);
  }
  const map = new T.DataTexture(pixels, side, side);
  map.needsUpdate = true;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  return map;
}

// 命中时保持原来的关节姿态，倒下时逐渐松开腿、颈和耳朵。
export function relaxLimbs(object, side, large) {
  const keys = [];
  function target(bone, x, y, z) {
    const goal = new T.Quaternion().setFromEuler(new T.Euler(x, y, z));
    keys.push([bone.quaternion, bone.quaternion.clone(), goal]);
  }
  for (const bone of object.skeleton.bones) {
    const n = bone.name,
      near = n.endsWith('-1') ? side < 0 : side > 0;
    const fore = n.includes('1:') && !n.includes('-1:');
    if (n === 'head') target(bone, 0, -side * (large ? 0.151 : 0.116), large ? -0.109 : -0.32);
    if (n.startsWith('wing') || n.startsWith('wrist')) target(bone,0,0,0);
    if (n === 'tail') target(bone, side * 0.13, side * 0.38, -0.61);
    if (n.startsWith('ear')) target(bone, -side * 0.214, 0, large ? 0.49 : 0.92);
    if (n.startsWith('leg'))
      target(
        bone,
        -side * (near ? (large ? 0.078 : -0.014) : 0.34),
        0,
        (fore ? 1 : -1) * (near ? 0.26 : 0.035),
      );
    if (n.startsWith('shin')) target(bone, -side * 0.1, 0, fore ? (near ? -0.38 : -0.61) : 0.34);
    if (n.startsWith('foot')) target(bone, 0, 0, fore ? -0.3 : 0.41);
  }
  return (t) => {
    for (const [bone, initial, end] of keys) bone.slerpQuaternions(initial, end, t);
  };
}

export function createHarvestEffects(scene,support,ttl){
  const root = new T.Group();
  root.name = '狩猎 · 落体与地面痕迹';
  scene.add(root);
  const marks = [],
    splashes = [];
  const particle = new T.IcosahedronGeometry(1, 1),
    pose = new T.Object3D(),
    axis = V();
  let stain;
  function makePivot(object,center,name){
    const pivot = new T.Group();
    object.updateWorldMatrix(true, false);
    pivot.position.copy(center || object.getWorldPosition(V()));
    object.getWorldQuaternion(pivot.quaternion);
    pivot.name = '落体 · ' + name;
    root.add(pivot);
    pivot.attach(object);
    return pivot;
  }
  // 地面贴花的顶点重新采样人能踩到的表面。坡边和屋沿处限制倾斜，避免拉成长条。
  function addMark(d) {
    const { x, y, z } = d.pivot.position,
      size = d.size,
      a = Math.random() * PI;
    const cx = x + size * 0.26 * cos(a),
      cz = z + size * 0.26 * sin(a);
    const geometry = new T.PlaneGeometry(size * 1.95, size * 1.95, 7, 7);
    geometry.rotateX(-PI / 2);
    geometry.rotateY(a);
    const pos = geometry.attributes.position,
      ground = y - d.radius;
    for (let i = 0; i < pos.count; i++) {
      const px = cx + pos.getX(i),
        pz = cz + pos.getZ(i);
      pos.setY(i, clamp(support(px, pz, ground + size * 0.45) - ground, -size * 0.4, size * 0.4));
    }
    if (!stain) stain = stainMap();
    const mat = new T.MeshBasicMaterial({
      color: 0x78120e,
      map: stain,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const mark = new T.Mesh(geometry, mat);
    mark.position.set(cx, ground + 0.006, cz);
    mark.name = d.data.name + ' · 地面痕迹';
    mark.renderOrder = 5;
    mark.raycast = () => {};
    root.add(mark);
    const record = { mark, life: ttl, age: 0 };
    marks.push(record);
    return record;
  }
  function splash(point, direction, size) {
    const count = size > 0.33 ? 26 : 14;
    const mat = new T.MeshStandardMaterial({
      color: 0x990e09,
      roughness: 0.43,
      transparent: true,
      depthWrite: false,
      opacity: 0.92,
    });
    const mesh = new T.InstancedMesh(particle, mat, count);
    mesh.name = '击中 · 飞沫';
    mesh.position.copy(point);
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const info = [];
    for (let i = 0; i < count; i++) {
      const r = Math.random,
        t = r() * 2 * PI;
      const vel = V(cos(t), 0.25 + 1.8 * r(), sin(t))
        .multiplyScalar(0.46 + r() * 1.24)
        .addScaledVector(direction, r() * 1.64 - 0.95)
        .multiplyScalar(0.48 + size);
      info.push({
        v: vel,
        r: (0.004 + 0.013 * r()) * (0.47 + size),
        life: 0.18 + 0.29 * r(),
        stretch: 1.05 + 2.1 * r(),
      });
      mesh.setColorAt(i, new T.Color(i % 3 ? 0xffdfdf : 0x9e8787));
    }
    const s = { mesh, info, t: 0 };
    splashes.push(s);
    root.add(mesh);
    scatter(s, 0);
  }
  function scatter(s, dt) {
    const t = (s.t += dt);
    let count = 0;
    for (const { v, r, life, stretch } of s.info) {
      if (t >= life) continue;
      pose.position.copy(v).multiplyScalar(t);
      pose.position.y -= 4.905 * t * t;
      axis.copy(v);
      axis.y -= 9.81 * t;
      axis.normalize();
      pose.quaternion.setFromUnitVectors(up, axis);
      const radius = r * (1 - smoothstep(t, life * 0.4, life));
      pose.scale.set(radius, radius * stretch, radius);
      pose.updateMatrix();
      s.mesh.setMatrixAt(count++, pose.matrix);
    }
    s.mesh.instanceMatrix.needsUpdate = true;
    s.mesh.count = count;
    return count > 0;
  }
  function update(dt){
    for (let i = splashes.length - 1; i >= 0; i--) {
      const s = splashes[i];
      if (scatter(s, dt)) continue;
      s.mesh.removeFromParent();
      s.mesh.dispose();
      s.mesh.material.dispose();
      splashes.splice(i, 1);
    }
    for (let i = marks.length - 1; i >= 0; i--) {
      const m = marks[i];
      m.age += dt;
      m.life -= dt;
      m.mark.scale.setScalar(0.68 + 0.32 * smoothstep(m.age, 0, 1.2));
      m.mark.material.opacity = (0.95 - 0.24 * smoothstep(m.age, 3, 28)) * smoothstep(m.life, 0, 12);
      if (m.life > 0) continue;
      m.mark.removeFromParent();
      m.mark.material.dispose();
      m.mark.geometry.dispose();
      marks.splice(i, 1);
    }
  }
  return {makePivot,addMark,splash,update,
    get splashes(){return splashes.length},
    get stains(){return marks.length}};
}
