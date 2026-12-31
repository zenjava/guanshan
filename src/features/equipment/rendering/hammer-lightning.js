import {
  AdditiveBlending, CylinderGeometry, InstancedMesh, MeshBasicMaterial, Object3D, Vector3,
} from 'three';

function channel(start, end, count, roughness) {
  const points = [start];
  for (let i = 1; i < count; i++) {
    const point = start.clone().lerp(end, i / count);
    point.x += (Math.random() - .5) * roughness;
    point.z += (Math.random() - .5) * roughness;
    points.push(point);
  }
  points.push(end);
  return points;
}

export function hammerLightning(scene, groundAt, radius, hammerTip, gold = false) {
  const root = groundAt(0, 0);
  const source = groundAt(.65, -.3);
  source.y = root.y + (gold ? 8.8 : 5.6);
  const trunk = channel(source, root, 12, .78);
  const segments = [];
  function add(points, width) {
    for (let i = 1; i < points.length; i++) {
      segments.push([points[i - 1], points[i], width * (1 - .6 * (i - 1) / (points.length - 1))]);
    }
  }
  add(trunk, .046);
  for (const [index, u, v] of [[3, -1.45, .3], [5, 1.68, -.44], [8, -.92, -.72]]) {
    const start = trunk[index];
    const end = groundAt(u, v);
    end.y = start.y - 1.3;
    add(channel(start, end, 5, .38), .025);
  }
  const angles = gold ? Array.from({ length: 10 }, (_, i) => i * Math.PI / 5 + .15) : [.42, 2.15, 3.66, 5.12];
  for (const angle of angles) {
    const length = radius * (gold ? .96 : .72);
    const end = groundAt(length * Math.sin(angle), length * Math.cos(angle));
    const points = channel(root, end, gold ? 10 : 4, gold ? 1 : .42);
    for (let i = 1; i < points.length - 1; i++) points[i].y += .15;
    add(points, gold ? .031 : .018);
  }
  if (hammerTip) add(channel(hammerTip, root, 7, .53), .032);

  const geometry = new CylinderGeometry(1, 1, 1, 6);
  const transform = new Object3D(), up = new Vector3(0, 1, 0), direction = new Vector3();
  function layer(color, thickness, opacity) {
    const material = new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false,
      blending: AdditiveBlending, toneMapped: false });
    const mesh = new InstancedMesh(geometry, material, segments.length);
    mesh.name = '雷神之锤 · 放电通道';
    segments.forEach(([a, b, width], i) => {
      direction.subVectors(b, a);
      const length = direction.length();
      transform.quaternion.setFromUnitVectors(up, direction.normalize());
      transform.position.copy(a).lerp(b, .5);
      const r = width * thickness;
      transform.scale.set(r, length + r, r);
      transform.updateMatrix();
      mesh.setMatrixAt(i, transform.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    scene.add(mesh);
    return { mesh, material, opacity };
  }
  const layers = gold ? [layer(0xffad18, 4.2, .68), layer(0xffedab, 1.45, 1)] :
    [layer(0x469bff, 2.7, .52), layer(0xe2f7ff, 1, .98)];
  return {
    fade(age) {
      const strength = Math.max(0, 1 - age / (gold ? .76 : .42)) ** 1.7;
      for (const { material, opacity } of layers) material.opacity = opacity * strength;
    },
    dispose() {
      for (const { mesh, material } of layers) {
        mesh.removeFromParent();
        mesh.dispose();
        material.dispose();
      }
      geometry.dispose();
    },
  };
}
