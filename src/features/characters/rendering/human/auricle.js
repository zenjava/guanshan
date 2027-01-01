import * as T from 'three';
import { group, batch, mesh, bulb, cord, surface, TAU, cos, sin, smooth } from './sculpt.js';
// The helix curls back over the conchal bowl. The long axis tilts back at the top.
export function auricle(p, s, width, id) {
  const monkey = id === 4;
  const tint = monkey ? 0xb47551 : id === 5 ? 0xd2977b : 0xbb8063;
  let ear = group(p, s * width * 0.0748, 0.095, -0.004);
  ear.rotation.y = s * 0.53;
  ear.rotation.x = -0.21;
  ear.scale.set(s, 1, 1);
  const P = (a, t) => {
    let height = cos(a),
      y = 0.032 * height * t;
    let x = 0.004 + (0.0133 + 0.0027 * height) * sin(a) * t;
    let z = 0.003 - 0.009 * t * t + 0.009 * Math.exp(-(((t - 0.823) / 0.123) ** 2));
    z += 0.0064 * Math.exp(-(((t - 0.56) / 0.146) ** 2)) * (0.65 + 0.35 * sin(a));
    z += 0.004 * smooth(-height * t, 0.44, 0.87);
    return [x, y, z];
  };
  let geo = surface(58, 35, (a, t) => P(a * TAU, t));
  const col = new T.Color(tint),
    c = new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3);
  for (let i = 0; i < c.count; i++) {
    let t = Math.floor(i / 59) / 35;
    let k = 0.59 + 0.41 * smooth(t, 0.13, 0.74) - 0.16 * Math.exp(-(((t - 0.69) / 0.05) ** 2));
    c.setXYZ(i, col.r * (0.22 + 0.83 * k), col.g * k, col.b * k);
  }
  geo.setAttribute('color', c);
  const shape = mesh(ear, geo, null, 'skin');
  shape.castShadow = shape.receiveShadow = true;
  bulb(ear, tint, 0.004, -0.003, -0.008, 0.013, 0.028, 0.008, 'skin');
  bulb(ear, tint, 0.001, -0.021, -0.001, 0.0097, 0.01, 0.008, 'skin');
  cord(
    ear,
    tint,
    [
      [-0.005, 0.014, 0.006],
      [0.003, 0.013, 0.006],
      [0.008, 0.003, 0.007],
      [0.006, -0.005, 0.007],
      [0.003, -0.01, 0.006],
    ],
    0.00175,
    'skin',
    9,
    6
  );
  bulb(ear, 0x663428, 0.001, -0.004, 0.004, 0.0035, 0.005, 0.0016, 'skin');
  bulb(ear, tint, -0.003, -0.005, 0.007, 0.003, 0.005, 0.0026, 'skin');
  batch(ear);
}
