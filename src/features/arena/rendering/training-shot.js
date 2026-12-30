import * as T from 'three';
const {PI}=Math;
const V=()=>new T.Vector3();
export function makeShot(scene) {
  const root = new T.Group();
  root.name = '演武场 · 训练弹';
  const white = new T.MeshBasicMaterial({ color: 0xfff5ac, toneMapped: false });
  const glow = new T.MeshBasicMaterial({
    color: 0xff802b,
    toneMapped: false,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const streak = new T.Mesh(
    new T.CylinderGeometry(0.019, 0.002, 1.35, 6).rotateX(PI / 2).translate(0, 0, -0.66),
    glow,
  );
  const centre = new T.Mesh(new T.SphereGeometry(0.029, 7, 5), white);
  root.add(streak, centre);
  scene.add(root);
  root.visible = false;
  return { root, prev: V(), dir: V(), age: 0 };
}
