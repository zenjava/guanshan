import * as T from 'three';
import { V, group, PI, smooth } from '../../rendering/human/sculpt.js';
import { thrusts as beats } from '../../../equipment/domain/erlang-sequence.js';
import { erlangSpear } from '../../../equipment/domain/forms.js';
import { formZoneOutline } from '../../../equipment/domain/form-skills.js';

// Approximate the unarmoured centre of mass. The hand, foot and head use
// landmarks in this rig. Segment shares use de Leva's male reference table.
export function centerOfMass(r) {
  const p = V();
  const section = (a, b, w, t) => p.addScaledVector(r.at(a).lerp(r.at(b), t), w);
  section(r.neck[0], r.hips, 0.4346, 0.4486);
  p.addScaledVector(V(0, 0.112, -0.008).applyMatrix4(r.face.matrixWorld), 0.0694);
  for (let l of r.sides) {
    section(l.thigh, l.calf, 0.1416, 0.4095);
    section(l.calf, l.foot, 0.0433, 0.4459);
    section(l.upper, l.lower, 0.0271, 0.5772);
    section(l.lower, l.wrist, 0.0162, 0.4574);
    section(l.foot, l.toe, 0.0137, 0.45);
    section(l.wrist, l.fingers[2][0], 0.0061, 0.885);
  }
  return p;
}

const material = (color, a = 1) =>
  new T.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: a,
    toneMapped: false,
    depthWrite: false,
    side: T.DoubleSide,
  });
function ruler(p) {
  let lines = [];
  for (let i = -2; i <= 9; i++) {
    for (let x of [-1.04, 1.04])
      for (let j = 0; j < 10; j++) {
        let z = i + j * 0.1,
          s = Math.sign(x);
        lines.push(x, 0.002, z, x + s * (j ? 0.038 : 0.139), 0.002, z);
      }
    if (i >= 0 && i <= 5) lines.push(-1.05, 0.001, i, 1.05, 0.001, i);
  }
  const geo = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(lines, 3));
  let o = new T.LineSegments(
    geo,
    new T.LineBasicMaterial({ color: 0xf7dba8, transparent: true, opacity: 0.33, toneMapped: false, depthWrite: false })
  );
  p.add(o);
}
export function instruments(scene, camera) {
  const bounds = group(scene),
    rail = group(scene),
    balance = group(scene);
  ruler(rail);
  const zones = erlangSpear.skill.pulses.map((e, i) => {
    const zone = e.zones[0],
      tint = beats[i].color;
    const plate = group(bounds),
      points = formZoneOutline(zone)[0].map(([x, z]) => V(x, 0.003, z));
    const sheet = new T.Mesh(new T.PlaneGeometry(zone.width * 2, zone.length), material(tint, 0.046));
    sheet.rotation.x = -PI / 2;
    sheet.position.set(0, 0.002, zone.length * 0.5);
    const line = new T.LineLoop(
      new T.BufferGeometry().setFromPoints(points),
      new T.LineBasicMaterial({ color: tint, opacity: 0.54, transparent: true, depthWrite: false, toneMapped: false })
    );
    const edge = new T.Mesh(new T.PlaneGeometry(zone.width * 2, 0.018), material(tint));
    edge.rotation.x = -PI / 2;
    edge.position.set(0, 0.004, zone.length);
    plate.add(line, sheet, edge);
    return { plate, sheet, line, edge, zone };
  });
  const p = new T.BufferAttribute(new Float32Array(6), 3);
  let line = new T.Line(
    new T.BufferGeometry().setAttribute('position', p),
    new T.LineDashedMaterial({
      color: 0xffde9a,
      dashSize: 0.026,
      gapSize: 0.021,
      transparent: true,
      opacity: 0.92,
      toneMapped: false,
      depthWrite: false,
      depthTest: false,
    })
  );
  line.frustumCulled = false;
  line.renderOrder = 103;
  const point = new T.Mesh(new T.SphereGeometry(0.025, 12, 8), material(0xffebba));
  const halo = new T.Mesh(new T.RingGeometry(0.043, 0.048, 40), material(0xf3c573));
  const floorPoint = new T.Mesh(new T.RingGeometry(0.061, 0.079, 40), material(0xffc774));
  floorPoint.rotation.x = -PI / 2;
  for (const o of [point, halo, floorPoint]) {
    o.material.depthTest = false;
    o.renderOrder = 105;
  }
  balance.add(point, halo, floorPoint, line);
  return function update(r, f, j, s, combat) {
    const state = {};
    rail.visible = combat || s.steps || (s.tab === 'combo' && s.zone);
    bounds.visible = s.tab === 'combo' && s.zone;
    balance.visible = s.steps && s.tab !== 'cast';
    if (balance.visible) {
      let c = centerOfMass(r);
      point.position.copy(c);
      halo.position.copy(c);
      halo.quaternion.copy(camera.quaternion);
      floorPoint.position.set(c.x, 0.006, c.z);
      p.setXYZ(0, c.x, c.y, c.z);
      p.setXYZ(1, c.x, 0.006, c.z);
      p.needsUpdate = true;
      line.computeLineDistances();
      state.centroid = c;
    }
    if (bounds.visible) {
      for (let [i, z] of zones.entries()) {
        z.plate.visible = i === j;
        if (i !== j) continue;
        let t = f - beats[i].contact,
          v = t < 0 ? 0 : 1 - smooth(t, 1, 8);
        z.line.material.opacity = 0.55 + 0.4 * v;
        z.sheet.material.opacity = 0.055 + 0.184 * v;
        z.edge.material.opacity = 0.46 + 0.54 * v;
        state.zone = z.zone;
      }
    }
    return state;
  };
}
