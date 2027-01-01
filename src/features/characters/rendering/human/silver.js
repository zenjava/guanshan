import { Matrix4, DynamicDrawUsage } from 'three';
import { sampleThrust, thrustFrame } from '../../../equipment/domain/erlang-sequence.js';
import { V, PI, smooth, clamp, min, max, sin, cos, surface, group, mesh, bulb, cord, batch } from './sculpt.js';
const steel = 0xb5c6d6,
  silver = 0xe1ebed,
  cloud = 0x8dabc0,
  ink = 0x1c344d,
  thread = 0xf7d897,
  jade = 0x407f85,
  gold = 0xcd964c;
export function silverHarness(actor) {
  const body = group(actor.body);
  body.name = '银甲 · 云纹护心';
  // Joined, fluted cuirass. Every inset follows the curvature of the breastplate.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const wrap = (u, v) => {
        const a = 0.06 + 1.42 * u,
          dy = 0.028 * i,
          dr = 0.014 * sin(PI * u) * sin(PI * v);
        const y = 0.363 + dy + 0.062 * u + 0.013 * sin(2.3 * u) + v * (0.042 - 0.016 * u);
        return [side * (0.224 + dr) * sin(a), y, (0.17 + dr) * cos(a) + 0.004, u, v];
      };
      mesh(body, surface(30, 9, wrap), i === 1 ? cloud : steel, 'steel');
      for (let line of [0.004, 0.24, 0.985])
        cord(
          body,
          line === 0.24 ? ink : line > 0.5 ? gold : silver,
          Array.from({ length: 18 }, (_, j) => wrap(j / 17, line).slice(0, 3)),
          line === 0.24 ? 0.001 : 0.0024,
          'glint'
        );
    }
    const clasp = [
      [0.026, 0.457, 0.169],
      [0.057, 0.507, 0.151],
      [0.092, 0.532, 0.123],
      [0.142, 0.555, 0.066],
      [0.188, 0.532, -0.006],
    ];
    cord(
      body,
      ink,
      clasp.map(([x, y, z]) => [side * x, y, z]),
      0.017,
      'leather'
    );
    for (let edge of [-1, 1])
      cord(
        body,
        edge === 1 ? thread : steel,
        clasp.map(([x, y, z]) => [side * (x + 0.009 * edge), y + 0.01, z + 0.009]),
        0.0026,
        'glint'
      );
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3 + 0.24;
      let arc = Array.from({ length: 19 }, (_, j) => {
        let t = j / 18,
          k = a - 0.5 + 1.63 * PI * t;
        return [
          side * (0.143 + 0.024 * cos(a) + 0.018 * (1 - t) * cos(k)),
          0.428 + 0.029 * sin(a) + 0.013 * (1 - t) * sin(k),
          0.154 - 0.013 * cos(a) - 0.012 * cos(k) * (1 - t),
        ];
      });
      // Trim set into the two high feather plates.
      for (let p of arc) {
        p[2] = 0.178 * Math.sqrt(max(0, 1 - (p[0] / 0.235) ** 2)) + 0.011;
      }
      cord(body, gold, arc, 0.0014, 'glint', 4, 1);
    }
    const o = group(actor.sides[side > 0 ? 1 : 0].upper);
    o.name = '银甲 · 叠片吞肩';
    for (let j = 0; j < 3; j++) {
      const fn = (u, t) => {
        const a = PI * (u - 0.5) * 1.46,
          b = 0.083 - j * 0.048,
          r = 0.06 + 0.048 * t + j * 0.002;
        return [
          side * (0.021 + r * cos(a)),
          b - 0.064 * t + 0.021 * cos(a) - 0.026 * cos(a) * t + 0.007 * cos(6 * a) * t * t,
          r * 1.085 * sin(a),
          u,
          t,
        ];
      };
      mesh(o, surface(46, 9, fn), [steel, cloud, steel][j], 'steel');
      for (const t of [0.72, 0.89, 1])
        cord(
          o,
          t === 1 ? gold : t === 0.89 ? ink : silver,
          Array.from({ length: 34 }, (_, i) => fn(i / 33, t).slice(0, 3)),
          t === 1 ? 0.0033 : 0.0014,
          'glint',
          5,
          1
        );
    }
    for (const k of [0, 1]) {
      let r = 0.117 + k * 0.007;
      cord(
        o,
        k ? gold : ink,
        [
          [side * r, 0.018, 0.039],
          [side * (r + 0.019), 0.033, 0.016],
          [side * (r + 0.02), 0.041, -0.021],
          [side * r, 0.034, -0.058],
        ],
        k ? 0.003 : 0.005,
        'glint'
      );
    }
    bulb(o, jade, side * 0.148, 0.018, 0, 0.008, 0.015, 0.015, 'glint');
    batch(o);
  }
  const halo = group(actor.face, 0, 0.157, 0.097);
  halo.name = '银甲 · 天眼额饰';
  for (const side of [-1, 1]) {
    cord(
      halo,
      thread,
      [
        [0, -0.019, 0.001],
        [side * 0.008, -0.004, 0.003],
        [side * 0.012, 0.013, 0.002],
        [side * 0.026, 0.022, -0.003],
      ],
      0.0015,
      'glint'
    );
    cord(
      halo,
      gold,
      [
        [0, 0.015, 0.002],
        [side * 0.024, 0.021, -0.001],
        [side * 0.061, 0.013, -0.021],
        [side * 0.083, 0.021, -0.054],
      ],
      0.0026,
      'glint'
    );
    for (let n = 0; n < 4; n++) {
      let u = 0.032 + n * 0.009;
      bulb(
        halo,
        n === 0 ? jade : silver,
        u * side,
        0.018 - 0.003 * n,
        -0.005 - n * 0.005,
        0.0018,
        0.002,
        0.0014,
        'glint'
      );
    }
  }
  batch(halo);
  batch(body);
  actor.fabric = streamers(actor);
}

// Each shoulder carries a double-edged silk ribbon. The embroidery and cloth
// share a parameterization, so their seams stay together through a turn.
// Batch the eight patches into one silk and one metal draw.
function streamers(actor) {
  const ribbons = group(actor.root);
  ribbons.name = '银甲 · 双飘带';
  for (const side of [-1, 1]) {
    for (const [band, from, width, color] of [
      [0, 0, 1, 0x29677a],
      [1, 0.075, 0.043, 0xdebd78],
      [2, 0.885, 0.024, 0xaecfdb],
      [3, 0.185, 0.02, 0x93b5ba],
    ]) {
      const cloth = surface(band ? 1 : 8, 30, (u, v) => [
        side * 0.109,
        0.532 - v * 0.92,
        -0.107,
        side * (1 + from + u * width),
        v,
      ]);
      mesh(ribbons, cloth, color, band ? 'glint' : 'silk');
    }
  }
  batch(ribbons);
  for (const o of ribbons.children) {
    o.frustumCulled = false;
    o.geometry.attributes.position.setUsage(DynamicDrawUsage);
  }
  const local = new Matrix4(),
    anchors = [V(), V()];
  const rows = Array.from({ length: 31 }, () => new Float32Array(22));
  return (t, p = {}, speed = 0) => {
    // The cloth can be sampled out of order in slow motion or by scrubbing.
    // Recover the previous 6.3 animation frames from the same authored track.
    const f = p.weapon?.frame ?? (p.form?.id === 'erlang' && p.phase >= 0 ? thrustFrame(p.phase) : -1);
    if (f >= 0) for (let i = 0; i < rows.length; i++) sampleThrust(max(0, f - i * 0.21), rows[i]);
    actor.body.updateWorldMatrix(true, false);
    local.copy(actor.root.matrixWorld).invert().multiply(actor.body.matrixWorld);
    for (let j = 0; j < 2; j++) anchors[j].set(j ? 0.109 : -0.109, 0.532, -0.107).applyMatrix4(local);
    const advance = p.walk != null ? -0.26 : -0.26 * smooth(Math.abs(speed), 0, 3.6);
    for (const o of ribbons.children) {
      const g = o.geometry,
        { position, uv } = g.attributes,
        trim = o.material.metalness > 0.5;
      for (let i = 0; i < position.count; i++) {
        const u = uv.getX(i),
          v = uv.getY(i),
          edge = Math.abs(u) - 1;
        const side = u > 0 ? 1 : -1,
          anchor = anchors[side > 0 ? 1 : 0];
        const delayed = rows[Math.round(30 * v)];
        const flowX = f >= 0 ? clamp((delayed[1] - rows[0][1]) * 0.83, -0.18, 0.18) : 0.03 * sin(t * 3) * v;
        const flowZ = f >= 0 ? clamp((delayed[3] - rows[0][3]) * 1.7, -0.46, 0.015) : advance * v;
        const h = 0.064 * (edge - 0.5) * (1 - 0.24 * v);
        const fall = min(anchor.y - 0.039, 0.91 + side * 0.13);
        const x = anchor.x + side * 0.088 * v + 0.06 * v * sin(7 * v - 6 * t + side * 2) + h + flowX * 0.74;
        const y =
          anchor.y -
          fall * v +
          0.18 * v * v +
          0.12 * v * Math.abs(flowZ) +
          0.023 * v * sin(t * 7 + v * 6 + side) +
          h * side * v * v * v;
        const z =
          anchor.z -
          0.163 * smooth(v, 0.0, 0.235) -
          (0.236 - 0.053 * sin(4 * t - 5 * v + side * 1.9)) * v * v +
          flowZ * 0.75 +
          h * sin(t * 3 + v * 6) +
          0.012 * sin(edge * 5) * v;
        position.setXYZ(i, x, y, z - (trim ? 0.002 : 0));
      }
      position.needsUpdate = true;
      g.computeVertexNormals();
    }
  };
}
