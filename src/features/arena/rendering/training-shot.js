import * as T from 'three';
const {PI}=Math;
const V=()=>new T.Vector3();
export function makeShot(scene, kind='rifle') {
  const root = new T.Group();
  if(kind==='bow'){
    root.name='天庭 · 羽箭';
    const bamboo=new T.MeshBasicMaterial({color:0xf0d3a0});
    const gold=new T.MeshBasicMaterial({color:0xf9cb69});
    const shaft=new T.Mesh(new T.CylinderGeometry(.016,.015,.74,6).rotateX(PI/2).translate(0,0,-.36),bamboo);
    const point=new T.Mesh(new T.ConeGeometry(.04,.14,4).rotateX(PI/2).translate(0,0,.04),gold);
    root.add(shaft,point);
    for(let i=0;i<3;i++){
      const feather=new T.Mesh(new T.BoxGeometry(.01,.053,.18).translate(0,.025,-.61),bamboo);
      feather.rotation.z=i*PI*2/3;
      root.add(feather);
    }
    scene.add(root);
    root.visible=false;
    return {root,kind,prev:V(),dir:V(),velocity:V(),age:0};
  }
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
  return { root, kind, prev: V(), dir: V(), age: 0 };
}
