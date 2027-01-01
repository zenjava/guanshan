import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, LineBasicMaterial, LineLoop, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { formZoneOutline } from '../domain/form-skills.js';
import { weaponWave, contactSparks } from './weapon-wave.js';
import { hammerLightning } from './hammer-lightning.js';

export function formSkillEffects(scene, floorAt) {
  const traces = [];
  function show(cast, pulse, model, strikes = []) {
    const material = new LineBasicMaterial({ color: cast.form.color, transparent: true, opacity: .98,
      blending: AdditiveBlending, depthWrite: false, toneMapped: false });
    const lines = [], waves = [];
    let lightning, arc;
    for (const [lane, zone] of pulse.zones.entries()) {
      const angle = cast.heading + (zone.angle ?? 0), s = Math.sin(angle), c = Math.cos(angle);
      function groundAt(u, v, out) {
        u += zone.side ?? 0;
        v += zone.ahead ?? 0;
        const x = cast.origin.x + u * c + v * s, z = cast.origin.z - u * s + v * c;
        const ground = floorAt(x, z);
        const y = Number.isFinite(ground) && (cast.form.goldLightning || Math.abs(ground - cast.origin.y) <= 1.55)
          ? ground : cast.origin.y;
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
      if (cast.form.basic && !cast.form.cyclone) {
        waves.push(weaponWave(scene,cast,zone,lane,groundAt));
      }
      if (cast.form.id === 'mjolnir') {
        const tip = model?.localToWorld(new Vector3(0, 0, cast.form.tip));
        lightning = hammerLightning(scene, (u, v) => groundAt(u, v, new Vector3()), zone.radius, tip, cast.form.goldLightning);
      }
      if (cast.form.cyclone) {
        const positions = [], indices = [];
        for (let i = 0; i <= 28; i++) {
          const t = i / 28, bend = Math.sin(Math.PI * t);
          const a = zone.sweep * (t - .5);
          const radius = zone.radius * (.81 + .16 * bend);
          const edge = groundAt(Math.sin(a) * radius, Math.cos(a) * radius, new Vector3());
          edge.y += .45 + bend * .85 + .29 * zone.angle * (t - .5) * 4;
          positions.push(...edge, edge.x - Math.sin(a) * bend * .77,
            edge.y - .4 * bend, edge.z - Math.cos(a) * bend * .77);
          if (i) indices.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
        }
        const geometry = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
        geometry.setIndex(indices);
        arc = new Mesh(geometry, new MeshBasicMaterial({ color: cast.form.color, side: DoubleSide,
          transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
        scene.add(arc);
      }
    }
    if (cast.form.isBasic || cast.form.basic) {
      // The damage system, not the edge animation, decides where to spark.
      for (const strike of strikes.slice(0,8)) {
        if (strike.point) waves.push(contactSparks(scene,cast.form,strike.point));
      }
    }
    const life = cast.form.goldLightning ? .8 : waves.length ? .69 : cast.form.isBasic ? .32 : .5;
    const opacity = material.opacity = cast.form.isBasic ? .46 : cast.form.basic ? .92 : .98;
    traces.push({lines,material,lightning,arc,waves,age:0,life,opacity});
  }
  function dispose({ lines, material, lightning, arc, waves }) {
    for (const wave of waves) wave.dispose();
    for (const line of lines) {
      line.removeFromParent();
      line.geometry.dispose();
    }
    material.dispose();
    lightning?.dispose();
    if (arc) {
      arc.removeFromParent();
      arc.geometry.dispose();
      arc.material.dispose();
    }
  }
  function update(dt) {
    for (let i = traces.length - 1; i >= 0; i--) {
      const trace = traces[i];
      trace.age += dt;
      if (trace.age >= trace.life) {
        dispose(trace);
        traces.splice(i, 1);
      } else {
        for (const wave of trace.waves) wave.update(trace.age);
        trace.material.opacity = trace.opacity * (1 - trace.age / trace.life) ** 1.65;
        trace.lightning?.fade(trace.age);
        if (trace.arc) trace.arc.material.opacity = trace.material.opacity;
      }
    }
  }
  function clear() {
    for (const trace of traces) dispose(trace);
    traces.length = 0;
  }
  return { show, update, clear };
}
