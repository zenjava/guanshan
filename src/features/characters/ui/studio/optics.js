import * as T from 'three';
import { group, V, sin, PI, clamp } from '../../rendering/human/sculpt.js';
import { $ } from './controls.js';
// An inspection view of the very same eye geometries. The gap is only a display offset.
export function inspect(app) {
  let root = group(app.scene, 0, 1, 0),
    parts = [],
    last;
  root.visible = false;
  let dots = [];
  const layers = new WeakMap();
  function setParts(actor) {
    if (actor === last) return;
    last = actor;
    root.clear();
    if (layers.has(actor)) {
      parts = layers.get(actor);
      root.add(...parts);
      return;
    }
    parts = actor.face.eyes[1].children.map((mesh, j) => {
      const o = mesh.clone();
      o.position.set(0, 0, 0);
      if (j === 0) o.material = new T.MeshStandardMaterial({ color: 0xe5d8c9, roughness: 0.4 });
      if (j === 1)
        o.material = new T.MeshStandardMaterial({ map: mesh.material.map, roughness: 0.64, side: T.DoubleSide });
      if (j === 2) {
        const gloss = new T.Mesh(
          o.geometry,
          new T.MeshPhysicalMaterial({
            color: 0x98d5ea,
            roughness: 0.14,
            metalness: 0.1,
            transparent: true,
            opacity: 0.155,
            depthWrite: false,
            side: T.DoubleSide,
            clearcoat: 0.86,
          })
        );
        o.add(gloss);
        const edge = new T.Mesh(
          new T.TorusGeometry(0.01495, 0.000114, 8, 82),
          new T.MeshStandardMaterial({ color: 0x9bcbd5, roughness: 0.23 })
        );
        edge.position.z = -0.00091;
        o.add(edge);
      }
      let stand = group(root);
      stand.add(o);
      return stand;
    });
    layers.set(actor, parts);
  }
  return (actor, enabled, spread, ctl) => {
    root.visible = enabled;
    if (!enabled) {
      if (dots.length) {
        $('tags').replaceChildren();
        dots = [];
      }
      return;
    }
    setParts(actor);
    actor.root.visible = false;
    if (!dots.length) {
      const names = ['巩膜 · 眼白', '虹膜与瞳孔', '透明角膜'];
      dots = names.map(name => {
        let q = document.createElement('div');
        q.className = 'eyeTag';
        q.textContent = name;
        $('tags').append(q);
        return q;
      });
    }
    let amount = spread * 0.01;
    let angle = actor.face.eyes[1].quaternion;
    let offset = [-0.0315, -0.011, 0.022];
    let target = V(0, 1, 0.005);
    ctl.camera(target, 0.061 + 0.019 * amount, 0.064 + 0.052 * amount);
    root.updateMatrixWorld();
    parts.forEach((o, i) => {
      o.quaternion.copy(angle);
      o.position.z = offset[i] * amount;
      o.updateMatrixWorld();
      let pt = o
        .localToWorld(V(0, i === 1 ? 0.011 : -0.019, i === 0 ? 0 : i === 1 ? 0.014 : 0.009))
        .project(app.camera);
      let t = dots[i];
      t.style.left = clamp((1 + pt.x) * 50, 12, 88) + '%';
      t.style.top = clamp((1 - pt.y) * 50, 23, 79) + '%';
      t.style.visibility = amount < 0.61 || Math.abs(sin((ctl.S.az * PI) / 180)) < 0.71 ? 'hidden' : 'visible';
    });
  };
}
