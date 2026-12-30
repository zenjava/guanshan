import * as T from 'three';
import { roofY, hardY } from '../application/climate-flow.js';

import {G,groupSpeed} from '../../water/domain/mechanics.js';
import {rainImpact} from '../../water/application/basin.js';
import {isLake,inCreek,lake,waterHeight} from '../../water/domain/watershed.js';
import {upperJoin,lowerJoin,channel,width} from '../../water/domain/creek-course.js';
const smooth = T.MathUtils.smoothstep;
function rainLight(air) {
  return {
    uFlash: air?.uFlash ?? { value: 0 },
    uNight: air?.uNight ?? { value: 0 },
    uMoonPower: air?.uMoonPower ?? { value: 0 },
  };
}
const attribute = (geometry, name, array, stride, instanced = false) => {
  const Attribute = instanced ? T.InstancedBufferAttribute : T.BufferAttribute;
  const a = new Attribute(array, stride);
  a.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute(name, a);
  return a;
};

// A swept drop segment ends at its current world position. No camera-space scrolling.
function streaks(scene, n, air) {
  const geometry = new T.BufferGeometry();
  const point = attribute(geometry, 'position', new Float32Array(n * 6), 3);
  const alpha = attribute(geometry, 'density', new Float32Array(n * 2), 1);
  const material = new T.ShaderMaterial({
    uniforms: rainLight(air),
    transparent: true,
    depthWrite: false,
    vertexShader: `attribute float density;
   varying float strength;
   void main(){
     vec4 v=viewMatrix*vec4(position,1.);
     float d=length(v.xyz);
     strength=density*smoothstep(.4,1.7,d)*(1.-smoothstep(8.,18.,d));
     gl_Position=projectionMatrix*v;
   }`,
    fragmentShader: `varying float strength;
    uniform float uFlash,uNight,uMoonPower;
    void main(){
      vec3 tint=vec3(.698,.804,.901)*(1.+uFlash*1.65);
      if(uNight>0.)tint=mix(tint,vec3(.112,.159,.256)*(.79+uMoonPower+5.4*uFlash),uNight);
      gl_FragColor=vec4(tint,strength);
    }`,
  });
  const lines = new T.LineSegments(geometry, material);
  lines.frustumCulled = false;
  lines.visible = false;
  lines.renderOrder = 7;
  lines.name = '雨滴与檐口落水';
  scene.add(lines);
  return {
    xyz: point.array,
    density: alpha.array,
    publish(count) {
      lines.visible = count > 0;
      geometry.setDrawRange(0, 2 * count);
      if (count > 0) {
        point.needsUpdate = alpha.needsUpdate = true;
      }
    },
  };
}

// One instanced draw for expanding impact rings on paving. The ground captures energy
// even for impacts culled here, so accumulation and drainage never depend on the camera.
function impactRings(scene, n, air) {
  const base = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const geometry = new T.InstancedBufferGeometry();
  geometry.index = base.index;
  geometry.attributes = base.attributes;
  const node = attribute(geometry, 'impulse', new Float32Array(4 * n), 4, true);
  const radii = attribute(geometry, 'reach', new Float32Array(n), 1, true);
  const frontSpeed = groupSpeed(75*2.93,.0013);
  const material = new T.ShaderMaterial({
    uniforms: rainLight(air),
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `attribute vec4 impulse;
    attribute float reach;
    varying vec2 disk;
    varying float strength;
    void main(){
       disk=position.xz;
       float t=impulse.w;
       float r=.014+reach*t;
       vec3 c=impulse.xyz;
       strength=(1.-t)*(1.-t)*(.48-.28*smoothstep(1.5,11.,distance(c,cameraPosition)));
       gl_Position=projectionMatrix*viewMatrix*vec4(c+position*r,1.);
    }`,
    fragmentShader: `varying vec2 disk;
      varying float strength;
      uniform float uNight,uMoonPower,uFlash;
      void main(){
        float d=length(disk);
        float wave=1.-smoothstep(.022,.13,abs(d-.754));
        float spray=(1.-smoothstep(.08,.56,d))*.44;
        vec3 tint=vec3(.74,.865,.933);
        if(uNight>0.)tint=mix(tint,vec3(.122,.155,.211)*(.8+uMoonPower+3.3*uFlash),uNight);
        gl_FragColor=vec4(tint,(wave+spray)*strength);
      }`,
  });
  material.forceSinglePass = true;
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  mesh.visible = false;
  mesh.name = '石庭积水波纹';
  scene.add(mesh);
  let next = 0;
  const positions = node.array,
    lifetime = new Float32Array(n);
  return {
    push(x, y, z, duration) {
      const j = 4 * next;
      positions[j] = x;
      positions[j + 1] = y + 0.012;
      positions[j + 2] = z;
      positions[j + 3] = 0.001;
      radii.array[next] = frontSpeed * duration / .754;
      lifetime[next] = 1 / duration;
      next = (next + 1) % n;
    },
    tick(h) {
      for (let i = 0; i < n; i++)
        if (lifetime[i] > 0) {
          const j = i * 4 + 3;
          positions[j] += lifetime[i] * h;
          if (positions[j] >= 1) {
            positions[j] = 1;
            lifetime[i] = 0;
          }
        }
    },
    publish(active) {
      if (active && !mesh.visible) {
        for (let i = 0; i < n; i++) if (!lifetime[i]) positions[4 * i + 3] = 1;
      }
      mesh.visible = active;
      geometry.instanceCount = n;
      if (active) node.needsUpdate = radii.needsUpdate = true;
    },
    clear() {
      lifetime.fill(0);
      mesh.visible = false;
    },
  };
}

// A pooled Lagrangian sample of the rain volume, integrated by the shared 60 Hz clock.
// Air-relative quadratic drag uses a terminal velocity calibrated per representative drop.
export function rainSystem(scene, climate, { camera, ground = () => 0, air } = {}) {
  const { state, field, windAt } = climate;
  const max = innerWidth < 760 ? 3600 : 6300;
  const lines = streaks(scene, max, air),
    rings = impactRings(scene, 156, air);
  const x = new Float32Array(max),
    y = new Float32Array(max),
    z = new Float32Array(max),
    vx = new Float32Array(max),
    vy = new Float32Array(max),
    vz = new Float32Array(max),
    sizes = new Float32Array(max),
    drag = new Float32Array(max);
  const center = new T.Vector3(),
    nearCenter = new T.Vector3(),
    axis = new T.Vector3();
  let seed = 38659,
    count = 0;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const local = { x: 0, z: 0 };
  const inside = (x, y, z, c, r) =>
    Math.abs(x - c.x) < r && Math.abs(z - c.z) < r && y - c.y < 10 && y - c.y > (r < 4 ? -3.9 : -10);
  function reset(i, initial = false) {
    // Allocate more of the finite sample near the viewer and the foreground paving.
    const near = i % 3 === 0,
      c = near ? nearCenter : center,
      r = near ? 3.36 : 14;
    const px = c.x + (2 * random() - 1) * r,
      pz = c.z + (2 * random() - 1) * r;
    const py = c.y + 9.93 - (initial ? random() * (near ? 13.78 : 19.86) : 0);
    const size = (sizes[i] = 0.18 + 0.82 * random());
    // New rain has already travelled from the cloud at terminal speed.
    const terminal = 3.38 + 2.83 * size;
    drag[i] = G / (terminal * terminal);
    x[i] = px;
    y[i] = py;
    z[i] = pz;
    vx[i] = state.vx * (0.77 + 0.21 * random());
    vz[i] = state.vz * (0.77 + 0.21 * random());
    vy[i] = -terminal;
  }
  function runoff(i) {
    const axis = random();
    const p = 8.91 * (2 * random() - 1);
    const px = axis < 0.5 ? p : axis < 0.75 ? 9.06 : -9.06;
    const pz = axis >= 0.5 ? p : axis < 0.343 ? 9.06 : -9.06;
    if (!inside(px, 8.3, pz, center, 14)) return false;
    x[i] = px;
    y[i] = 8.295;
    z[i] = pz;
    vx[i] = axis < 0.5 ? 0 : Math.sign(px) * 0.176;
    vy[i] = -0.327;
    vz[i] = axis < 0.5 ? Math.sign(pz) * 0.176 : 0;
    sizes[i] = 1.12;
    drag[i] = G / (6.4 * 6.4);
    return true;
  }
  function solve(h) {
    if (state.rainRate < 0.012) {
      if (count) rings.clear();
      count = 0;
      return;
    }
    if (camera) {
      camera.getWorldDirection(axis);
      center.copy(camera.position).addScaledVector(axis, 6);
      nearCenter.copy(camera.position).addScaledVector(axis, 1.96);
    }
    const concentration = Math.min(1, 0.292 * Math.sqrt(state.rainRate) + 0.113);
    const n = Math.round(max * concentration);
    for (let i = count; i < n; i++) reset(i, true);
    count = n;
    rings.tick(h);
    let drainage = 0.135 * smooth(state.runoff, 0.014, 0.9);
    for (let i = 0; i < n; i++) {
      const near = i % 3 === 0,
        c = near ? nearCenter : center,
        r = near ? 3.36 : 14;
      let px = x[i],
        py = y[i],
        pz = z[i];
      windAt(px, py, pz, local);
      const u = vx[i] - local.x,
        v = vy[i],
        w = vz[i] - local.z;
      const a = Math.min(0.92, h * drag[i] * Math.sqrt(u * u + v * v + w * w));
      vx[i] -= a * u;
      vy[i] -= a * v + G * h;
      vz[i] -= a * w;
      px = x[i] += h * vx[i];
      py = y[i] += h * vy[i];
      pz = z[i] += h * vz[i];
      const roof = roofY(px, pz),
        hard = hardY(px, pz);
      const land = roof > -99 ? roof : hard > -99 ? hard : ground(px, pz);
      // Only do waterline work on the last part of the trajectory. Avoid
      // winding channel tests on every drop over the village.
      const basin = py<=lake.y+.2 && isLake(px,pz);
      const river = !basin && pz>18 && pz<175 && (px<upperJoin||px>lowerJoin?
        inCreek(px,pz):py< -8.9&&Math.abs(pz-channel(px))<width(px));
      const surface = basin?Math.max(land,lake.y):river?Math.max(land,waterHeight(px,pz)):land;
      if (py <= surface) {
        // Do not draw or splatter particles spawned inside masonry.
        if(basin&&py>surface-.188&&land<=lake.y){
          if(sizes[i]>.74)rainImpact(px,pz,sizes[i]);
        }else if (roof < -99 && py > surface - 0.188) {
          field.ripple(px, pz, 0.21 * sizes[i]);
          if (
            hard > -99 &&
            random() < 0.77 &&
            hardY(px - 0.073, pz) === hard &&
            hardY(px + 0.073, pz) === hard &&
            hardY(px, pz - 0.073) === hard &&
            hardY(px, pz + 0.073) === hard
          ) {
            rings.push(px, surface, pz, 0.14 + 0.19 * random());
          }
        }
        if (near || random() > drainage || !runoff(i)) reset(i);
      } else if (!inside(px, py, pz, c, r)) {
        const crossedSide = Math.abs(px - c.x) >= r || Math.abs(pz - c.z) >= r;
        reset(i, crossedSide);
        // Recycle at the upstream face of the moving sample volume.
        if (crossedSide) {
          if (Math.abs(px - c.x) >= r) x[i] = c.x - Math.sign(px - c.x) * (r - 0.08);
          else z[i] = c.z - Math.sign(pz - c.z) * (r - 0.08);
        }
      }
    }
  }
  climate.subscribe(solve);
  return () => {
    const { xyz, density } = lines;
    const alpha = Math.min(1, state.rain * 0.875 + 0.125);
    for (let i = 0; i < count; i++) {
      const k = 6 * i,
        s = sizes[i],
        exposure = 0.014 + 0.016 * s;
      // A recycled particle can land inside the solid envelope for one tick.
      // Clip its entire swept segment, including the former tail.
      if (
        y[i] <= roofY(x[i], z[i]) ||
        y[i] - vy[i] * exposure <= roofY(x[i] - vx[i] * exposure, z[i] - vz[i] * exposure)
      ) {
        density[2 * i] = density[2 * i + 1] = 0;
        continue;
      }
      xyz[k] = x[i];
      xyz[k + 1] = y[i];
      xyz[k + 2] = z[i];
      xyz[k + 3] = x[i] - exposure * vx[i];
      xyz[k + 4] = y[i] - exposure * vy[i];
      xyz[k + 5] = z[i] - exposure * vz[i];
      const opacity = alpha * (i % 3 === 0 ? 0.612 : 1.23);
      density[2 * i] = opacity * (0.135 + 0.165 * s);
      density[2 * i + 1] = 0.022 * opacity;
    }
    lines.publish(count);
    rings.publish(!!count);
  };
}
