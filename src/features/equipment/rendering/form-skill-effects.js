import { AdditiveBlending, BufferAttribute, BufferGeometry, LineBasicMaterial, LineLoop, Vector3 } from 'three';
import { formZoneOutline } from '../domain/form-skills.js';
import { hammerLightning } from './hammer-lightning.js';

export function formSkillEffects(scene, floorAt) {
  const traces = [];
  function show(cast, pulse, model) {
    const material = new LineBasicMaterial({ color: cast.form.color, transparent: true, opacity: .98,
      blending: AdditiveBlending, depthWrite: false, toneMapped: false });
    const lines = [];
    let lightning;
    for (const zone of pulse.zones) {
      const angle = cast.heading + (zone.angle ?? 0), s = Math.sin(angle), c = Math.cos(angle);
      function groundAt(u, v, out) {
        u += zone.side ?? 0;
        v += zone.ahead ?? 0;
        const x = cast.origin.x + u * c + v * s, z = cast.origin.z - u * s + v * c;
        const ground = floorAt(x, z);
        const y = Number.isFinite(ground) && Math.abs(ground - cast.origin.y) <= 1.55 ? ground : cast.origin.y;
        return out.set(x, y + .12, z);
      }
      const point = new Vector3();
      for (const outline of formZoneOutline(zone)) {
        const vertices = new Float32Array(outline.length * 3);
        outline.forEach(([u, v], i) => groundAt(u, v, point).toArray(vertices, i * 3));
        const geometry = new BufferGeometry();
        geometry.setAttribute('position', new BufferAttribute(vertices, 3));
        const line = new LineLoop(geometry, material);
        scene.add(line);
        lines.push(line);
      }
      if (cast.form.id === 'mjolnir') {
        const tip = model?.localToWorld(new Vector3(0, 0, cast.form.tip));
        lightning = hammerLightning(scene, (u, v) => groundAt(u, v, new Vector3()), zone.radius, tip);
      }
    }
    traces.push({ lines, material, lightning, age: 0 });
  }
  function dispose({ lines, material, lightning }) {
    for (const line of lines) {
      line.removeFromParent();
      line.geometry.dispose();
    }
    material.dispose();
    lightning?.dispose();
  }
  function update(dt) {
    for (let i = traces.length - 1; i >= 0; i--) {
      const trace = traces[i];
      trace.age += dt;
      if (trace.age >= .5) {
        dispose(trace);
        traces.splice(i, 1);
      } else {
        trace.material.opacity = .98 * (1 - trace.age / .5) ** 1.65;
        trace.lightning?.fade(trace.age);
      }
    }
  }
  function clear() {
    for (const trace of traces) dispose(trace);
    traces.length = 0;
  }
  return { show, update, clear };
}
