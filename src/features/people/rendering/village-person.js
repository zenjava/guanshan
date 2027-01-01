import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { air } from '../../../world/weather/application/weather.js';
import { styleFor } from './village-detail.js';
import { patrolWalk } from './patrol-walk.js';

const sphere = new T.SphereGeometry(1, 12, 8);
const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.91 });
const fallDuration = 0.54;
const { sin, cos, PI, atan2, acos, hypot } = Math;
const { clamp, smoothstep } = T.MathUtils;
const D = PI / 180;
const palettes = {
  masked: [[0x242834, 0x222732, 0x2c2726, 0xc68c70, 0x191e27]],
  civilian: [[0x40605e, 0x3e494b, 0x493a2e, 0xb67b58, 0x655b55]],
  dummy: [[0xe4bd89, 0xbb8b58, 0x594337, 0x241f1c, 0x594337]],
};
const models = new Map();

function paint(shape, tint) {
  const { r, g, b } = new T.Color(tint),
    colors = new Float32Array(shape.attributes.position.count * 3);
  for (let i = 0; i < colors.length; i += 3) {
    colors[i] = r;
    colors[i + 1] = g;
    colors[i + 2] = b;
  }
  shape.setAttribute('color', new T.BufferAttribute(colors, 3));
  return shape;
}
function oval(x, y, z, width, height, depth, tint) {
  return paint(sphere.clone().scale(width, height, depth).translate(x, y, z), tint);
}
function taper(x, y, z, top, base, height, depth, tint) {
  return paint(new T.CylinderGeometry(top, base, height, 12).scale(1, 1, depth).translate(x, y, z), tint);
}
function join(...shapes) {
  const geometry = mergeGeometries(shapes);
  for (const shape of shapes) shape.dispose();
  geometry.computeBoundingSphere();
  return geometry;
}

// The distant tier shares geometry and follows the same stride, height and
// fall clock. Its joints and clothing silhouettes also remain ray targets.
function modelFor(kind, variant) {
  const options = palettes[kind];
  const key = kind + '-' + (variant % options.length);
  if (models.has(key)) return models.get(key);
  const [coat, trousers, shoes, skin, hair] = options[variant % options.length];
  const masked = kind === 'masked',
    dummy = kind === 'dummy';
  const trim = masked ? 0x3b414a : dummy ? 0x594337 : 0x253e3e;
  const torso = [
    taper(0, 0.243, 0, 0.181, 0.151, 0.35, 0.744, coat),
    oval(0, 0.449, 0, 0.216, 0.137, 0.122, coat),
    oval(0, 0.013, 0, 0.176, 0.121, 0.124, trousers),
    taper(0, 0.549, 0, 0.061, 0.078, 0.12, 0.95, masked ? hair : dummy ? trim : skin),
  ];
  const face = [];
  if (masked) {
    torso.push(
      taper(0, 0.066, 0, 0.179, 0.185, 0.073, 0.78, 0x4a3429),
      taper(0, 0.49, 0, 0.12, 0.245, 0.137, 0.8, trim),
      oval(0.103, 0.455, 0.147, 0.031, 0.031, 0.018, 0xbe8743)
    );
    face.push(
      oval(0, 0.103, -0.034, 0.136, 0.166, 0.13, hair),
      oval(0, 0.114, 0.081, 0.086, 0.038, 0.036, skin),
      taper(0, 0.02, 0.011, 0.099, 0.116, 0.15, 1.09, 0x242d37),
      oval(0, 0.18, 0.036, 0.122, 0.056, 0.094, hair)
    );
  } else if (dummy) {
    face.push(
      oval(0, 0.114, 0, 0.083, 0.12, 0.098, coat),
      oval(0, 0.125, 0.095, 0.021, 0.021, 0.003, 0xad3b27)
    );
    torso.push(oval(0, 0.249, 0, 0.145, 0.047, 0.115, trim));
    for (let i = 4; i > 0; i--)
      torso.push(oval(0, 0.398, 0.16 - i * 0.009, 0.026 * i, 0.026 * i, 0.021, i % 2 ? 0xb33523 : 0xf6e7c0));
  } else {
    face.push(
      oval(0, 0.107, 0.004, 0.081, 0.116, 0.094, skin),
      oval(0, 0.164, -0.022, 0.091, 0.076, 0.102, hair),
      oval(0, 0.09, 0.092, 0.019, 0.03, 0.025, skin)
    );
    torso.push(
      taper(0, 0.26, -0.22, 0.179, 0.101, 0.37, 0.72, 0x916237),
      taper(0, 0.446, -0.22, 0.188, 0.19, 0.027, 0.72, 0xc1945c),
      oval(0, 0.469, -0.22, 0.164, 0.075, 0.111, 0x58703e)
    );
    for (let i = 0; i < 6; i++)
      torso.push(
        taper(0, 0.116 + i * 0.055, -0.22, 0.12 + i * 0.013, 0.117 + i * 0.013, 0.013, 0.76, 0xbf915d)
      );
    for (const s of [-1, 1]) torso.push(oval(s * 0.123, 0.391, 0.093, 0.018, 0.161, 0.034, 0x966d42));
  }
  if (!dummy)
    for (const side of [-1, 1])
      face.push(oval(side * 0.034, 0.117, masked ? 0.111 : 0.09, 0.011, 0.006, 0.008, 0x211c1b));
  const model = {
    torso: join(...torso),
    head: join(...face),
    upper: join(
      oval(0, -0.028, 0, 0.077, 0.087, 0.078, dummy ? trim : coat),
      taper(0, -0.175, 0, 0.074, 0.055, 0.286, 1.04, coat)
    ),
    lower: join(
      oval(0, 0, 0, 0.054, 0.055, 0.057, dummy ? trim : coat),
      taper(0, -0.142, 0, 0.058, 0.039, 0.268, 1.04, dummy ? trousers : coat),
      taper(0, -0.222, 0, 0.051, 0.046, 0.077, 1.1, trim),
      oval(0, -0.215, 0.057, 0.048, 0.078, 0.043, masked ? shoes : skin)
    ),
    thigh: join(
      oval(0, -0.015, 0, 0.091, 0.096, 0.099, dummy ? trim : trousers),
      taper(0, -0.237, 0, 0.1, 0.068, 0.388, 1.125, dummy ? coat : trousers)
    ),
    calf: join(
      oval(0, 0, 0, 0.074, 0.08, 0.08, dummy ? trim : trousers),
      taper(0, -0.219, 0, 0.072, 0.051, 0.396, 1.1, trousers),
      taper(0, -0.343, 0, 0.064, 0.06, 0.125, 1.12, trim)
    ),
    foot: join(
      oval(0, -0.021, 0.057, 0.064, 0.059, 0.134, dummy ? coat : shoes),
      oval(0, -0.066, 0.06, 0.067, 0.019, 0.14, 0x292323)
    ),
  };
  models.set(key, model);
  return model;
}

export function makeVillagePerson(kind, variant) {
  const model = modelFor(kind, variant);
  const root = new T.Group(),
    fall = new T.Group(),
    turn = new T.Group(),
    base = new T.Group();
  root.add(fall);
  fall.add(turn);
  turn.add(base);
  const parts = [];
  function part(parent, geo, x = 0, y = 0, z = 0) {
    const mesh = new T.Mesh(geo, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    parts.push(mesh);
    return mesh;
  }
  const chest = part(base, model.torso),
    head = part(chest, model.head, 0, 0.58);
  const limbs = [-1, 1].map(s => {
    const upper = part(chest, model.upper, s * 0.192, 0.5);
    const lower = part(upper, model.lower, 0, -0.32);
    const thigh = part(base, model.thigh, s * 0.102, 0);
    const calf = part(thigh, model.calf, 0, -0.446);
    const foot = part(calf, model.foot, 0, -0.436);
    return { s, upper, lower, thigh, calf, foot };
  });
  const axis = new T.Vector3(),
    contacts = [{}, {}],
    id = styleFor(kind);
  let actor;
  function show(next) {
    actor?.root.removeFromParent();
    actor = next;
    base.visible = !actor;
    if (actor) turn.add(actor.root);
    contacts[0].cur = contacts[1].cur = null;
    contacts[0].next = contacts[1].next = null;
  }
  function pose(person, time, downFor, at) {
    const { position, patrol } = person;
    root.position.copy(position);
    const tipped = smoothstep(downFor, 0, fallDuration),
      angle = tipped * PI * 0.5;
    fall.position.y = 0.9 * cos(angle) + 0.236 * sin(angle);
    if (downFor >= 0) fall.quaternion.setFromAxisAngle(axis, angle);
    turn.position.y = -0.9;
    turn.rotation.y = patrol.yaw;
    const p = patrolWalk(person, id, time, contacts, at, !!actor, tipped);
    base.position.copy(p.root);
    chest.rotation.set(p.pitch * D, p.yaw * D, p.roll * D, 'YXZ');
    head.rotation.set((p.nod - p.pitch) * D, (p.look - p.yaw) * D, p.tilt * D, 'YXZ');
    for (let j = 0; j < 2; j++) {
      const { s, upper, lower, thigh, calf, foot } = limbs[j];
      const swing = p.hand[j].z - 0.066;
      upper.rotation.set(-swing * 1.74 + 0.11, 0, s * (0.085 + 0.31 * tipped));
      lower.rotation.x = -0.265 - Math.max(0, swing) * 0.77;
      const f = p.foot[j],
        dy = p.root.y - f.y - 0.085;
      const length = clamp(hypot(dy, f.z), 0.22, 0.881);
      const bend = acos(clamp((length * length - 0.446 ** 2 - 0.436 ** 2) / (2 * 0.446 * 0.436), -1, 1));
      thigh.rotation.set(-atan2(f.z, dy) - 0.49 * bend, 0, s * (0.018 + tipped * 0.14));
      calf.rotation.x = bend;
      foot.rotation.x = p.toe[j] * D - bend - thigh.rotation.x;
    }
    root.updateMatrixWorld(true);
    if (actor)
      actor.pose(p, (time + 0.19 * patrol.offset) * 60, {
        x: clamp((p.look - p.yaw) * 0.4, -12, 12),
        y: -0.28 * p.nod,
        sun: air.uMainLight.value,
        reflect: 0.83 - 0.4 * air.uNight.value,
      });
  }
  function fell(direction) {
    axis.set(direction.z, 0, -direction.x).normalize();
    if (!axis.lengthSq()) axis.set(1, 0, 0);
  }
  return {
    root,
    parts,
    id,
    show,
    pose,
    fell,
    fallDuration,
    get actor() {
      return actor;
    },
  };
}

export function makePersonTrace() {
  const ray = new T.Raycaster();
  const centre = new T.Vector3(),
    prior = new T.Vector3(),
    heading = new T.Vector3(),
    delta = new T.Vector3();
  const intersections = [];
  const probe = mesh => {
    if (mesh.isMesh && !mesh.material?.transparent) mesh.raycast(ray, intersections);
  };
  return function trace(person, origin, direction, distance, start, end) {
    const { position, previous, model } = person;
    // Move the projectile into the current body frame for this sub-step.
    delta.subVectors(position, previous);
    prior.copy(origin).addScaledVector(delta, 1 - start);
    heading
      .copy(direction)
      .multiplyScalar(distance)
      .addScaledVector(delta, start - end);
    const length = heading.length();
    if (length < 0.00001) return null;
    ray.set(prior, heading.multiplyScalar(1 / length));
    centre.copy(position);
    centre.y += 0.93;
    if (ray.ray.distanceSqToPoint(centre) > 1.05 ** 2 || prior.distanceToSquared(centre) > (length + 1.05) ** 2)
      return null;
    ray.far = length;
    intersections.length = 0;
    if (model.actor) model.actor.root.traverseVisible(probe);
    else for (const part of model.parts) probe(part);
    let best = Infinity;
    for (const hit of intersections) best = Math.min(best, hit.distance);
    if (!Number.isFinite(best)) return null;
    const along = (best * distance) / length;
    return { distance: along, point: origin.clone().addScaledVector(direction, along) };
  };
}
