import * as T from 'three';
import { studioAssets } from './assets.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { V, group, TAU, PI, cos, sin, D } from '../../rendering/human/sculpt.js';
export function stage(canvas) {
  const render = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  render.shadowMap.enabled = true;
  render.shadowMap.type = T.PCFSoftShadowMap;
  render.toneMapping = T.ACESFilmicToneMapping;
  render.toneMappingExposure = 1.09;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(30, 1, 0.004, 156);
  const room = new RoomEnvironment(),
    pmrem = new T.PMREMGenerator(render);
  scene.environment = pmrem.fromScene(room, 0.032).texture;
  scene.environmentIntensity = 0.34;
  pmrem.dispose();
  room.dispose();
  const soft = new T.HemisphereLight(0xd3ecff, 0xb39b8e, 0.55);
  scene.add(soft);
  const key = new T.DirectionalLight(0xffe2c1, 2.86);
  key.position.set(3, 5, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(1536, 1536);
  key.shadow.bias = -0.00016;
  key.shadow.normalBias = 0.009;
  key.shadow.radius = 3;
  Object.assign(key.shadow.camera, { top: 3, bottom: -3, left: -3, right: 3, near: 0.1, far: 16 });
  key.shadow.camera.updateProjectionMatrix();
  const rim = new T.DirectionalLight(0xade8ff, 4.08);
  rim.position.set(-3, 3, -3);
  const fill = new T.DirectionalLight(0xccddff, 0.405);
  fill.position.set(-3, 1, 4);
  scene.add(key, key.target, rim, fill);
  const set = group(scene);
  scene.fog = new T.FogExp2(0x293338, 0.094);
  const bg = new T.Color(0x263236);
  scene.background = bg;
  const floor = new T.Mesh(
    new T.CircleGeometry(120, 100),
    new T.MeshStandardMaterial({
      map: studioAssets.granite,
      normalMap: studioAssets['granite-n'],
      normalScale: new T.Vector2(0.16, 0.16),
      roughness: 0.7,
      metalness: 0.19,
      color: 0x454748,
    })
  );
  floor.rotation.x = -PI / 2;
  floor.position.y = -0.004;
  floor.receiveShadow = true;
  scene.add(floor);
  const discs = group(set);
  let bronze = new T.MeshStandardMaterial({ color: 0xc49d6b, metalness: 0.78, roughness: 0.48 });
  for (let r of [0.69, 1.565, 1.6, 1.81, 2.9, 2.921, 3.7]) {
    const band = new T.Mesh(new T.RingGeometry(r, r + (r === 1.6 ? 0.015 : 0.004), 196), bronze);
    band.rotation.x = -PI / 2;
    discs.add(band);
  }
  const tick = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), bronze, 144);
  for (let i = 0; i < 144; i++) {
    let a = (i * TAU) / 144,
      s = i % 12 ? 0.036 : 0.138;
    tick.setMatrixAt(
      i,
      new T.Matrix4()
        .makeRotationY(a)
        .scale(V(0.011, 0.001, s))
        .setPosition(sin(a) * 1.7, 0, cos(a) * 1.7)
    );
  }
  discs.add(tick);
  const studio = new T.Mesh(
    new T.SphereGeometry(95, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 p;void main(){
 vec3 q=normalize(p);float v=clamp(q.y*1.98,0.,1.);
 vec3 c=mix(vec3(.16,.20,.22),vec3(.039,.077,.092),pow(v,.8));
 c+=.026*sin(q.x*9.+q.y*5.)*max(0.,1.-v);
 gl_FragColor=vec4(c,1.);}`,
    })
  );
  set.add(studio);
  let appSize = 0,
    last = '';
  function resize(w, h, dpr = Math.min(2, devicePixelRatio * 1.18)) {
    if (last === w + 'x' + h + 'x' + dpr || !w || !h) return;
    last = w + 'x' + h + 'x' + dpr;
    render.setPixelRatio(dpr);
    render.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  function look(target, deg, pitch, size) {
    appSize = size;
    let radius = (size * 0.5) / Math.tan((camera.fov * D) / 2),
      a = deg * D,
      b = pitch * D;
    camera.position.set(radius * cos(b) * sin(a), radius * sin(b), radius * cos(a) * cos(b)).add(target);
    camera.lookAt(target);
    camera.updateMatrixWorld();
  }
  return {
    get size() {
      return appSize;
    },
    scene,
    camera,
    render,
    resize,
    look,
    set,
    floor,
    soft,
    key,
    rim,
    fill,
    discs,
    draw: () => render.render(scene, camera),
  };
}
