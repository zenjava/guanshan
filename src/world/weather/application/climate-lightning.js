import {lightningCue} from '../../../engine/resources/audio-events.js';
import * as T from 'three';
import { hardY, roofY } from './climate-flow.js';
import { cloudDensity } from '../rendering/climate-cloud.js';

const clamp = T.MathUtils.clamp;
const smooth = T.MathUtils.smoothstep;
const vector = (...args) => new T.Vector3(...args);

// Dry-air ideal gas approximation. Distances in m, time in s, temperature in °C.
export const speedOfSound = (temperature) => Math.sqrt(1.4 * 287.05 * (temperature + 273.15));

export function lightningEnvelope(age, soft = false) {
  if (age < 0) return 0;
  const attack = soft ? 0.31 : 0.067,
    hold = soft ? 0.42 : 0.125,
    fall = soft ? 1.68 : 0.93;
  const peak = smooth(age, 0, attack);
  const fade = Math.max(0, age - hold);
  return peak * Math.exp(-fade * (soft ? 1.75 : 4.38)) * (1 - smooth(age, fall * 0.63, fall));
}

// Project candidate strikes into the current view. A cloud can be overhead while
// the camera is looking into a covered arcade. The depth buffer always wins.
export function chooseStrike(
  camera,
  ground,
  random,
  first = false,
  inCloud = false,
  { state, right = 0.68 } = {},
) {
  camera.updateMatrixWorld();
  const eye = camera.getWorldPosition(vector());
  const projected = vector(),
    ray = vector(),
    root = vector(),
    head = vector();
  const high = eye.y > 225;
  let best = null,
    bestScore = -1e9;
  for (let i = 0; i < 15; i++) {
    const u = ((i + random()) / 15) * (right + 0.73) - 0.73;
    const v = high ? -0.15 : 0.54;
    ray.set(u, v, 0.2).unproject(camera).sub(eye).normalize();
    const slant = first ? 365 + random() * 211 : 340 + random() * 860;
    const radius = high
      ? Math.max(62, Math.min(slant, (eye.y * Math.hypot(ray.x, ray.z)) / Math.max(0.28, -ray.y)))
      : slant;
    ray.y = 0;
    if (ray.lengthSq() < 0.0001) ray.set(0, 0, -1);
    ray.normalize();
    const x = eye.x + ray.x * radius,
      z = eye.z + ray.z * radius;
    const bed = ground(x, z);
    const low = inCloud ? Math.max(bed + 12, 130 + random() * 10) : bed;
    const height = Math.max(159 + random() * 12, low + (inCloud ? 20 : 75));
    const drift = (random() - 0.5) * (inCloud ? 138 : 47);
    root.set(x, low, z);
    head.set(x + drift * ray.z, height, z - drift * ray.x);
    // Terrain silhouette along this ray and the compound's roof volumes.
    let silhouette = -1e9;
    for (let t = 7; t < radius; t += t < 65 ? 3.2 : 17) {
      const px = eye.x + ray.x * t,
        pz = eye.z + ray.z * t;
      const h = Math.max(ground(px, pz), hardY(px, pz), roofY(px, pz));
      silhouette = Math.max(silhouette, (h - eye.y) / t);
    }
    const visibleBase = Math.max(low, eye.y + radius * silhouette);
    const upper = projected.copy(head).project(camera);
    const top = upper.y,
      headX = upper.x,
      side = Math.abs(headX);
    const lower = projected.set(x, visibleBase, z).project(camera);
    const fraction = Math.max(0, Math.min(0.975, top) - Math.max(-0.88, lower.y));
    const fit = first ? Math.max(0, root.distanceTo(eye) - 710) * 0.008 : 0;
    // Prefer a patch of thick rain cloud in the unobstructed portion of the sky.
    const moisture = state ? cloudDensity(head.x, head.z, state) : 0.5;
    const score =
      0.74 * moisture +
      2.9 * fraction +
      0.46 * random() -
      0.3 * side -
      0.27 * Math.abs(u + 0.22) -
      fit -
      1.2 * Math.max(0, side - 0.56) -
      1.75 * Math.max(0, Math.abs(lower.x) - 0.58) -
      4.8 * Math.max(0, Math.max(lower.x, headX) - right) -
      0.012 * Math.max(0, bed - 82) -
      (visibleBase > height ? 1 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = { root: root.clone(), head: head.clone(), eye, inCloud };
    }
  }
  return best;
}

// Recursive midpoint displacement in 3D. Direction and width taper continuously
// from the shared trunk to the farthest subsidiary channel.
function leader(start, end, depth, rough, random) {
  let path = [start, end];
  for (let n = 0; n < depth; n++) {
    const points = [path[0]];
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i],
        length = a.distanceTo(b);
      const m = a.clone().lerp(b, 0.47 + 0.06 * random());
      const bend = length * rough * (0.57 + 0.81 * random());
      const theta = random() * Math.PI * 2;
      m.x += Math.cos(theta) * bend;
      m.z += Math.sin(theta) * bend;
      m.y += (random() - 0.5) * bend * 0.55;
      points.push(m, b);
    }
    path = points;
  }
  return path;
}

export function dischargePaths(strike, random) {
  const { head, root, inCloud } = strike;
  const paths = [{ points: leader(head, root, 7, 0.146, random), power: 1 }];
  function branch(path, start, span, scale, order) {
    const a = path[start],
      b = path[Math.min(path.length - 1, start + 2)];
    const theta = random() * 2 * Math.PI;
    const tip = a.clone().addScaledVector(b.clone().sub(a).normalize(), span * 0.34);
    tip.x += span * Math.cos(theta);
    tip.z += span * Math.sin(theta);
    tip.y -= span * (inCloud ? 0.17 : 0.51 + 0.59 * random());
    tip.y = Math.max(root.y + 1, tip.y);
    const points = leader(a, tip, order === 1 ? 4 : 3, 0.204, random);
    paths.push({ points, power: scale });
    if (order === 1 && random() > 0.32)
      branch(points, 3 + Math.floor(random() * 8), span * (0.27 + 0.26 * random()), scale * 0.46, 2);
  }
  const trunk = paths[0].points;
  const length = head.distanceTo(root);
  for (let i = 0; i < 11; i++) {
    const start = 5 + Math.floor((i + random()) * 9.4);
    const span = length * (0.052 + 0.193 * random()) * (1 - (0.29 * start) / 128);
    branch(trunk, start, span, 0.295 + 0.37 * random(), 1);
  }
  return paths;
}

export function shortDischarge(from, to, random = Math.random) {
  const main = leader(from, to, 4, .18, random);
  const scatter = from.distanceTo(to) * .12;
  return [
    {points:main, power:1},
    ...[4, 9].map(i => {
      const start = main[i];
      const tip = start.clone().lerp(to, .55);
      tip.x += (random() - .5) * scatter;
      tip.z += (random() - .5) * scatter;
      return {points:leader(start, tip, 3, .22, random), power:.46};
    }),
  ];
}

// Each segment is a camera-facing analytic capsule. The hot channel and the
// surrounding blue-white halo share one instanced draw, with real terrain occlusion.
export function createLightningArcs(scene, flash, {capacity = 512, tint, width = 1} = {}) {
  const base = new T.PlaneGeometry(2, 2);
  const geometry = new T.InstancedBufferGeometry();
  geometry.index = base.index;
  geometry.attributes = base.attributes;
  const create = (name) => {
    const attr = new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    attr.setUsage(T.DynamicDrawUsage);
    geometry.setAttribute(name, attr);
    return attr;
  };
  const from = create('fromPoint'),
    to = create('toPoint');
  const pixels = new T.Vector2(1, 1);
  const material = new T.ShaderMaterial({
    uniforms: {
      uFlash: flash, uSize: { value: pixels }, uWidth: {value:width},
      uTint: {value:tint ?? new T.Color(.531,.674,1)},
    },
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    vertexShader: `attribute vec4 fromPoint,toPoint;
      uniform vec2 uSize;
      uniform float uWidth;
      varying vec2 local;
      varying vec3 shape;
      void main(){
        vec4 a=projectionMatrix*viewMatrix*vec4(fromPoint.xyz,1.);
        vec4 b=projectionMatrix*viewMatrix*vec4(toPoint.xyz,1.);
        if(min(a.w,b.w)<.05){gl_Position=vec4(2.,2.,2.,1.);local=vec2(0.);shape=vec3(0.);return;}
        vec2 delta=(b.xy/b.w-a.xy/a.w)*uSize*.5;
        float reach=max(.0001,length(delta));
        vec2 dir=delta/reach;
        vec2 side=vec2(-dir.y,dir.x);
        float phase=position.y*.5+.5;
        float weight=mix(fromPoint.w,toPoint.w,phase);
        float distanceFade=exp(-.00064*max(0.,a.w-280.));
        float width=uWidth*(.39+.74*weight)*clamp(uSize.y/820.,.82,1.9);
        float extent=width*11.;
        vec4 c=mix(a,b,phase);
        vec2 offset=(position.x*side+position.y*dir)*extent;
        c.xy+=2.*offset*c.w/uSize;
        gl_Position=c;
        local=vec2(position.x*extent,phase*reach+position.y*extent);
        shape=vec3(reach,width,weight*distanceFade);
      }`,
    fragmentShader: `uniform float uFlash;
      uniform vec3 uTint;
      varying vec2 local;
      varying vec3 shape;
      void main(){
        float cap=max(0.,max(-local.y,local.y-shape.x));
        float d=length(vec2(local.x,cap))/max(.001,shape.y);
        float core=exp(-d*d*2.86);
        float fringe=(.21*exp(-d*.71)+.022*exp(-.235*d))*exp(-cap*.49);
        vec3 energy=vec3(.926,.962,1.)*core*5.26+uTint*fringe*1.83;
        gl_FragColor=vec4(energy*shape.z*uFlash,1.);
      }`,
  });
  material.forceSinglePass = true;
  const mesh = new T.Mesh(geometry, material);
  mesh.name = '雷雨 · 空间放电通道';
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 5;
  geometry.instanceCount = 0;
  mesh.onBeforeRender = (renderer) => renderer.getDrawingBufferSize(pixels);
  scene.add(mesh);
  return {
    mesh,
    write(paths) {
      let k = 0;
      for (const {points, power, level = 1, progress = 1, offset} of paths) {
        const end = Math.min(points.length - 1, Math.floor((points.length - 1) * progress));
        const trunk = power === 1;
        const dx = offset?.x ?? 0, dy = offset?.y ?? 0, dz = offset?.z ?? 0;
        const taper = i => level * (trunk
          ? (0.915 + 0.082 * Math.sin(i * 0.283)) * (.08 + .92 * smooth(i, 0, Math.min(17, points.length * .18)))
          : power * (1 - i / (points.length + 0.7)) ** 0.86);
        let strength = taper(0);
        for (let i = 1; i <= end && k < capacity; i++) {
          const a = points[i - 1], b = points[i];
          from.setXYZW(k, a.x+dx, a.y+dy, a.z+dz, strength);
          strength = taper(i);
          to.setXYZW(k++, b.x+dx, b.y+dy, b.z+dz, strength);
        }
        if (k === capacity) break;
      }
      geometry.instanceCount = k;
      if (k) {
        // Upload only visible segments. The storm shares one pool across waves.
        for (const attribute of [from, to]) {
          attribute.clearUpdateRanges();
          attribute.addUpdateRange(0, 4 * k);
          attribute.needsUpdate = true;
        }
      }
    },
  };
}

// Lightning is a short, single-peak visual event, synchronized to the listener at
// discharge time. Throttle manual and automatic events with the same refractory interval.
export function lightningSystem(
  scene,
  climate,
  air,
  {
    camera,
    danger,
    strikeEnemy,
    ground = () => 0,
    deliver = (detail) => lightningCue.emit(detail),
    clock = () => performance.now() * 0.001,
  } = {},
) {
  const { state } = climate;
  const arc = createLightningArcs(scene, air.uFlash);
  const villageView = camera || new T.PerspectiveCamera(55, 1, 0.055, 7200);
  let source = scene, view = villageView;
  const preference = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  let soft = !!preference?.matches;
  preference?.addEventListener?.('change', (e) => {
    soft = e.matches;
  });
  let seed = (175491294 ^ state.cloudSeed) >>> 0,
    active = false,
    first = true,
    last = null;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  let elapsed = 0,
    at = -100,
    scheduled = Infinity;
  let lastWall = clock();
  let needsFrame = false;
  const summonedInterval = 1;
  const gap = () => Math.max(0, (climate.stormOverride ? summonedInterval : 3.25) - (elapsed - at));
  function strike(manual = false, person = null) {
    if (!climate.conditions.storm || gap() > 0.0001) return false;
    const summoned = climate.stormOverride;
    const point = summoned ? strikeEnemy?.(source, view.position) : person;
    if (summoned && !point) {
      scheduled = elapsed + summonedInterval;
      return false;
    }
    const panel = globalThis.document?.getElementById('climate');
    const right =
      panel && !panel.hidden && innerWidth >= 760
        ? clamp((2 * panel.getBoundingClientRect().left) / innerWidth - 1.156, -0.05, 0.64)
        : 0.64;
    const channel = point ? {
      root:point.clone(),
      head:vector(point.x+19*(random()-.5),Math.max(point.y+52,157+random()*27),point.z+19*(random()-.5)),
      eye:view.getWorldPosition(vector()),
      inCloud:false,
    } : chooseStrike(
      view,
      ground,
      random,
      first || manual,
      !first && !manual && random() < 0.218,
      {
        state,
        right,
      },
    );
    const { eye, root, head } = channel;
    const distance = eye.distanceTo(root);
    const intensity = clamp(0.815 + 0.238 * random() - 0.00023 * Math.max(0, distance - 440), 0.39, 1);
    const strokes = dischargePaths(channel, random);
    if (person) {
      // At close range, thin leaders crawl over the shoulders and down
      // to the sword. Fade them with the trunk in a single discharge.
      for (let i=0;i<7;i++){
        const a=i*2.4;
        const foot=root.clone().add(vector(.42*Math.sin(a),-1.46+random()*.8,.44*Math.cos(a)));
        strokes.push({points:leader(root,foot,4,.205,random),power:.51+random()*.34});
      }
    }
    if (arc.mesh.parent !== source) source.add(arc.mesh);
    arc.write(strokes);
    air.uStrikeCloud.value.copy(head);
    air.uStrikePoint.value.copy(root);
    at = elapsed;
    needsFrame = true;
    const delay = distance / speedOfSound(state.temperature);
    last = { x: root.x, y: root.y, z: root.z, distance, delay, intensity, person:!!person, hostile:summoned };
    first = false;
    const charged = clamp(state.rainRate / 20, 0, 1);
    scheduled = elapsed + (summoned ? summonedInterval :
      7.25 - 1.55 * charged + random() * (6.6 - 1.8 * charged));
    deliver({ ...last });
    if(person)danger()?.hit();
    return true;
  }
  function begin() {
    active = true;
    first = true;
    last = null;
    scheduled = elapsed + (climate.stormOverride ? summonedInterval : 1.17);
  }
  function trigger() {
    if (!active && climate.conditions.storm) begin();
    return strike(true);
  }
  function clear() {
    if (active) danger?.()?.cancel();
    active = needsFrame = false;
    last = null;
    scheduled = Infinity;
    arc.mesh.visible = false;
    air.uFlash.value = state.flash = 0;
    if (arc.mesh.parent !== scene) scene.add(arc.mesh);
    source = scene;
    view = villageView;
  }
  function update() {
    // Let real-time sound and light stay in step on slower devices. Paused maps,
    // hidden tabs and long suspensions must never queue a burst on return.
    const now = clock(),
      wall = now - lastWall;
    elapsed += wall >= 0 && wall < 3.25 ? wall : 0;
    lastWall = now;
    if (!climate.conditions.storm) return clear();
    if (!active) begin();
    const direct=!climate.stormOverride && danger?.()?.prepare(Math.max(0,Math.min(wall,.12)),scheduled-elapsed,gap(),random);
    if (direct?.isVector3 && gap()===0) strike(false,direct);
    else if (!direct && elapsed + .0001 >= scheduled && gap() <= .0001) strike();
    // Even a slow renderer sees the first stroke. Preserve the single peak
    // instead of dropping an entire flash between the input and the next frame.
    if (needsFrame) {
      at = elapsed;
      needsFrame = false;
    }
    const power = last ? last.intensity * lightningEnvelope(elapsed - at + (soft ? 0.024 : 0.047), soft) : 0;
    air.uFlash.value = state.flash = power * (soft ? 0.157 : 1);
    arc.mesh.visible = state.flash > 0.001;
  }
  return {
    update, clear,
    stormFrame(stage, lens) {
      if (stage !== source) clear();
      source = stage;
      view = lens;
      update();
    },
    trigger,
    get remaining() {
      return gap();
    },
    get last() {
      return last;
    },
    get soft() {
      return soft;
    },
    set soft(value) {
      soft = Boolean(value);
    },
  };
}
