import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const sphere = new T.SphereGeometry(1, 12, 8);
const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.91 });
const fallDuration = 0.54;
const palettes = {
  masked: [[0x25272c, 0x1d2026, 0x16181c, 0xc68c70, 0x292a30]],
  civilian: [
    [0xa96c45, 0x4a5059, 0x372c26, 0xcb9274, 0x2b201b],
    [0x658181, 0x425564, 0x3a332f, 0xb47d62, 0x231b1b],
    [0x90606d, 0x575044, 0x332b29, 0xddab89, 0x372821],
  ],
};
const models = new Map();

function oval(x, y, z, width, height, depth, tint) {
  const shape = sphere.clone().scale(width, height, depth).translate(x, y, z);
  const { r, g, b } = new T.Color(tint);
  const colors = new Float32Array(shape.attributes.position.count * 3);
  const color = [r, g, b];
  for (let i = 0; i < colors.length; i += 3) colors.set(color, i);
  shape.setAttribute('color', new T.BufferAttribute(colors, 3));
  return shape;
}

function join(...shapes) {
  const geometry = mergeGeometries(shapes);
  for (const shape of shapes) shape.dispose();
  geometry.computeBoundingSphere();
  return geometry;
}

function modelFor(kind, variant) {
  const options = palettes[kind];
  const key = `${kind}-${variant % options.length}`;
  if (models.has(key)) return models.get(key);
  const [coat, trousers, shoes, skin, hair] = options[variant % options.length];
  const masked = kind === 'masked';
  const torso = join(
    oval(0, 0.25, 0, 0.224, 0.327, 0.132, coat),
    oval(0, -0.048, 0, 0.166, 0.134, 0.114, trousers),
    oval(0, 0.53, 0, 0.074, 0.096, 0.069, masked ? hair : skin),
  );
  const face = masked
    ? [oval(0, 0.102, 0, 0.115, 0.151, 0.108, hair), oval(0, 0.131, 0.08, 0.092, 0.035, 0.037, skin)]
    : [oval(0, 0.102, 0, 0.1, 0.144, 0.102, skin), oval(0, 0.169, -0.024, 0.108, 0.088, 0.109, hair),
      oval(0, 0.087, 0.092, 0.026, 0.038, 0.032, skin)];
  for (const side of [-1, 1]) face.push(oval(side * 0.039, 0.138, masked ? 0.108 : 0.087, 0.014, 0.009, 0.01, 0x2c211e));
  const head = join(...face);
  const arm = join(
    oval(0, -0.134, 0, 0.076, 0.203, 0.078, coat),
    oval(0, -0.381, 0.025, 0.058, 0.172, 0.059, coat),
    oval(0, -0.535, 0.057, 0.048, 0.078, 0.043, masked ? shoes : skin),
  );
  const leg = join(
    oval(0, -0.219, 0, 0.09, 0.282, 0.092, trousers),
    oval(0, -0.597, 0, 0.071, 0.232, 0.075, trousers),
    oval(0, -0.84, 0.059, 0.073, 0.06, 0.128, shoes),
  );
  const model = { torso, head, arm, leg };
  models.set(key, model);
  return model;
}

export function makeVillagePerson(kind, variant, position, yaw) {
  const model = modelFor(kind, variant);
  const root = new T.Group();
  const fall = new T.Group();
  const body = new T.Group();
  root.position.copy(position);
  root.add(fall);
  fall.add(body);
  body.rotation.y = yaw;
  const parts = [];
  function part(geometry, x, y, z = 0) {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    body.add(mesh);
    parts.push(mesh);
    return mesh;
  }
  part(model.torso, 0, 0);
  const head = part(model.head, 0, 0.57);
  const arms = [-1, 1].map(side => part(model.arm, side * 0.225, 0.442));
  const legs = [-1, 1].map(side => part(model.leg, side * 0.083, 0));
  const axis = new T.Vector3();
  function pose(time, downFor = -1) {
    const tipped = T.MathUtils.smoothstep(downFor, 0, fallDuration);
    const angle = tipped * Math.PI * 0.5;
    fall.position.y = 0.9 * Math.cos(angle) + 0.24 * Math.sin(angle);
    if (downFor >= 0) fall.quaternion.setFromAxisAngle(axis, angle);
    head.rotation.y = 0.25 * Math.sin(time * 0.74 + yaw) * (1 - tipped);
    for (let i = 0; i < 2; i++) {
      const side = i * 2 - 1;
      arms[i].rotation.set(0.045 * Math.sin(time * 1.8 + i + yaw) * (1 - tipped) - 0.23 * tipped,
        0, side * (0.082 + (0.38 + i * 0.14) * tipped));
      legs[i].rotation.z = side * (0.025 + 0.13 * tipped);
    }
    root.updateMatrixWorld(true);
  }
  function fell(direction) {
    axis.set(direction.z, 0, -direction.x).normalize();
    if (!axis.lengthSq()) axis.set(1, 0, 0);
  }
  return { root, parts, pose, fell, fallDuration };
}

export function makePersonTrace() {
  const ray = new T.Raycaster();
  const centre = new T.Vector3();
  const intersections = [];
  return function trace(person, origin, direction, distance) {
    centre.copy(person.root.position);
    centre.y += 0.93;
    ray.set(origin, direction);
    if (ray.ray.distanceSqToPoint(centre) > 1.05 ** 2 || origin.distanceToSquared(centre) > (distance + 1.05) ** 2)
      return null;
    ray.far = distance;
    intersections.length = 0;
    ray.intersectObjects(person.parts, false, intersections);
    return intersections[0] || null;
  };
}
