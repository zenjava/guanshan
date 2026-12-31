import { vec3, spatialRay, bounds3 } from '../../../engine/spatial/coordinates.js';
// Fictional airsoft field. The boxes below are shared by pathfinding, the
// camera boom, projectiles, and the visible stonework and timber.
import { box, cut, ring, disk, rod, origin, quad, tint, flush } from '../../../world/graphics/model.js';
import { arenas, HEAVEN, mapFor, WORLD } from '../domain/arena-layouts.js';
import { villageRadius } from '../../../world/terrain/domain/terrain-grid.js';
import { buildCover, buildPlaza } from '../rendering/arena-buildings.js';
import { buildHeaven } from '../rendering/arena-heaven.js';
import { SKY_HEIGHT } from '../../sky/rendering/sky-aether.js';
let plan=arenas[0],level=null,blocks=new Map();
export const arenaSite = Object.freeze({ x: 424, z: -226, get wide(){return plan.wide},get deep(){return plan.deep},
  get spawn(){return plan.spawn},get plan(){return plan},get custom(){return level!==null},
  get heaven(){return plan.id===HEAVEN},get whole(){return plan.id===WORLD}});
const { x: X, z: Z } = arenaSite;
const { abs, max, min, hypot, sin, cos, PI } = Math;
const V = vec3;
const wall = (id, u, v, w, d, h, kind) => ({
  id,
  x: X + u,
  z: Z + v,
  w,
  d,
  h,
  kind,
  left: X + u - w / 2,
  right: X + u + w / 2,
  near: Z + v - d / 2,
  far: Z + v + d / 2,
});
const classic = [
  wall('a', -6.75, 12.1, 4.4, 0.62, 1.12, 'stones'),
  wall('b', 5.65, 12.35, 3.1, 1.06, 1.08, 'cases'),
  wall('c', 10.3, 7.6, 0.67, 5.2, 2.17, 'screen'),
  wall('d', -12.4, 6.65, 1.13, 2.35, 2.11, 'cases'),
  wall('e', -3.85, 4.13, 3.24, 1.1, 2.14, 'cases'),
  wall('f', 3.95, 2.65, 4.31, 0.72, 1.09, 'stones'),
  wall('g', 14.17, -0.85, 4.27, 1.17, 1.09, 'cases'),
  wall('h', -13.1, -2.42, 4.6, 0.71, 1.36, 'stones'),
  wall('i', -7.32, -6.22, 0.65, 4.1, 2.29, 'screen'),
  wall('j', 7.21, -5.84, 0.91, 3.3, 2.08, 'cases'),
  wall('k', -2.2, -10.99, 5.2, 0.73, 1.12, 'stones'),
  wall('l', 11.53, -13.1, 3.39, 1.24, 1.17, 'cases'),
  wall('m', -12.63, -14.21, 3.27, 1.12, 1.09, 'cases'),
  wall('n', 3.15, -15.7, 4.02, 0.54, 2.07, 'screen'),
];
let obstacles=classic;
plan.blocks=classic.map(p=>({...p,u:p.x-X,v:p.z-Z}));
const cell=(x,z)=>Math.floor(x/5)*65536+Math.floor(z/5);
const empty=[];
export const fieldFloor=(x,z)=>level!==null&&atField(x,z,1.2)?level:null;
export const atField = (x, z, m = 0) => arenaSite.whole ? hypot(x,z) < villageRadius+m :
  abs(x - X) < arenaSite.wide + m && abs(z - Z) < arenaSite.deep + m;
// Stop only the outward component, before either the foot or jump solver
// samples the terrain. Tangential motion along a flag line stays available.
export function confineStep(p, velocity, dt, radius) {
  if (arenaSite.whole) {
    const limit = villageRadius - radius;
    const x = p.x + velocity.x * dt, z = p.z + velocity.z * dt;
    const d = hypot(x,z);
    if (d > limit) {
      velocity.x = (x * limit / d - p.x) / dt;
      velocity.z = (z * limit / d - p.z) / dt;
    }
    return;
  }
  const w = arenaSite.wide - radius, d = arenaSite.deep - radius;
  velocity.x = max((X - w - p.x) / dt, min(velocity.x, (X + w - p.x) / dt));
  velocity.z = max((Z - d - p.z) / dt, min(velocity.z, (Z + d - p.z) / dt));
}
export function inCover(x, z, r = 0.255) {
  if (!atField(x, z)) return false;
  const near=level===null||r>1.1?obstacles:blocks.get(cell(x,z))||empty;
  for (const p of near)
    if (!p.overhead && x > p.left - r && x < p.right + r && z > p.near - r && z < p.far + r) return true;
  return false;
}
export function flightClearance(x, z, r, feet = -Infinity) {
  let top = -Infinity;
  for (const p of obstacles) {
    if (p.bound && (!p.overhead || p.kind==='roof'&&feet>=p.bound.min.y) &&
        x > p.left-r && x < p.right+r && z > p.near-r && z < p.far+r) {
      top = max(top, p.bound.max.y);
    }
  }
  return top;
}
export function flightCeiling(x,z,r,feet) {
  let bottom=Infinity;
  for(const p of obstacles)
    if(p.kind==='roof'&&feet<p.bound.min.y&&x>p.left-r&&x<p.right+r&&z>p.near-r&&z<p.far+r)
      bottom=min(bottom,p.bound.min.y);
  return bottom;
}
export function fieldExtent() {
  return arenaSite.whole ? { x:0, z:0, radius:villageRadius, heading:PI/4 } :
    { x:X, z:Z, radius:hypot(arenaSite.wide,arenaSite.deep), heading:Math.atan2(arenaSite.wide,arenaSite.deep) };
}
const ray = spatialRay(),
  contact = V();
export function coverDepth(origin, dir, far) {
  if (!atField(origin.x, origin.z, far)) return far;
  ray.set(origin, dir);
  let t = far;
  const endX=origin.x+dir.x*far,endZ=origin.z+dir.z*far,
    x0=min(origin.x,endX),x1=max(origin.x,endX),z0=min(origin.z,endZ),z1=max(origin.z,endZ);
  for (const item of obstacles) {
    if(level!==null&&(item.left>x1||item.right<x0||item.near>z1||item.far<z0))continue;
    if (!item.bound) continue;
    const pos = ray.intersectBox(item.bound, contact);
    if (pos) t = min(t, pos.distanceTo(origin));
  }
  return t;
}
export function openPath(a, b, r = 0.39) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    n = Math.ceil(hypot(dx, dz) / 0.36);
  if(level!==null){
    // Clip the entire path against expanded rectangles, including thin ends
    // between two waypoints. Only the local route planner uses this shortcut.
    const x0=min(a.x,b.x)-r,x1=max(a.x,b.x)+r,z0=min(a.z,b.z)-r,z1=max(a.z,b.z)+r;
    const ix=dx?1/dx:0,iz=dz?1/dz:0;
    for(const item of obstacles){
      if(item.overhead||item.left>x1||item.right<x0||item.near>z1||item.far<z0)continue;
      const t0=(item.left-r-a.x)*ix,t1=(item.right+r-a.x)*ix;
      const u0=(item.near-r-a.z)*iz,u1=(item.far+r-a.z)*iz;
      if(max(0,dx?min(t0,t1):0,dz?min(u0,u1):0)<=min(1,dx?max(t0,t1):1,dz?max(u0,u1):1))return false;
    }
    return true;
  }
  for (let j = 1; j <= n; j++) if (inCover(a.x + (dx * j) / n, a.z + (dz * j) / n, r)) return false;
  return true;
}

const seed = (i) => {
  const k = Math.sin(i * 1.718394 + 61.3) * 45134.219;
  return k - Math.floor(k);
};
const iron = 0x453f34,
  wood = 0x947452;
function shippingCase(x, y, z, w, h, d, k) {
  const brass = 0x83765b,
    tone = tint([0xb69463, 0x8b744a, 0x787357, 0x9e6747, 0xb9a377][k % 5], 0.8 + seed(k) * 0.37);
  cut(x, y, z, w - 0.046, h - 0.04, d - 0.046, tone, 'timber', 0.019);
  for (const sign of [-1, 1]) {
    for (let n = 0; n < 5; n++) {
      const yy = y + ((n - 2) * (h - 0.09)) / 5;
      box(
        x,
        yy,
        z + sign * (d / 2 - 0.02),
        w - 0.09,
        (h - 0.09) / 5 - 0.006,
        0.026,
        tint(tone, 0.86 + 0.24 * seed(k + n)),
        'timber',
      );
      box(
        x + sign * (w / 2 - 0.02),
        yy,
        z,
        0.027,
        (h - 0.09) / 5 - 0.008,
        d - 0.09,
        tint(tone, 1.05 - 0.21 * seed(k + n)),
        'timber',
      );
    }
    for (const edge of [-1, 1]) {
      cut(x, y + edge * (h / 2 - 0.064), z + sign * (d / 2 - 0.01), w, 0.113, 0.063, wood, 'timber');
      cut(x + sign * (w / 2 - 0.009), y + edge * (h / 2 - 0.064), z, 0.061, 0.113, d, wood, 'timber');
      box(x + edge * (w / 2 - 0.124), y, z + (sign * d) / 2, 0.078, h, 0.036, iron);
      box(x + (sign * w) / 2, y, z + edge * (d / 2 - 0.123), 0.035, h, 0.076, iron);
      for (const y0 of [-1, 1])
        box(
          x + edge * (w / 2 - 0.125),
          y + y0 * (h * 0.5 - 0.066),
          z + sign * (d / 2 + 0.024),
          0.042,
          0.043,
          0.018,
          brass,
        );
    }
    const stripe = sign * (d * 0.5 + 0.004);
    const tint1 = k % 3 === 1 ? 0xad5140 : 0xd5c7a2;
    box(x, y + 0.068, z + stripe, w * 0.31, 0.068, 0.013, tint1, 'plaster');
    box(x - 0.034, y - 0.031, z + stripe, w * 0.22, 0.028, 0.01, tint1, 'plaster');
  }
}
function barrier(p, local) {
  const flip = p.d > p.w,
    l = max(p.w, p.d),
    w = min(p.w, p.d),
    h = p.h;
  origin(p.x, p.y, p.z, flip ? PI / 2 : 0);
  if (p.kind === 'cases') {
    const rows = h > 1.7 ? 2 : 1,
      n = Math.round(l / 1.08);
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < n; i++) {
        shippingCase(
          l * ((i + 0.5) / n - 0.5),
          (h * (j + 0.5)) / rows,
          0,
          l / n - 0.021,
          h / rows - 0.03,
          w - 0.012,
          local * 5 + j * 4 + i,
        );
      }
    box(0, -0.19, 0, l - 0.14, 0.426, w - 0.11, 0x736955, 'timber');
  } else if (p.kind === 'stones') {
    const length = l / 5;
    box(0, h * 0.45 - 0.18, 0, l - 0.036, h + 0.36, w - 0.04, 0xaaa392, 'rock');
    for (let j = -1; j < 5; j++) {
      for (let i = 0; i < 6; i++) {
        const a = max(-l * 0.5, (-2.5 + i - 0.5 * (j & 1)) * length),
          b = min(l * 0.5, (-1.5 + i - 0.5 * (j & 1)) * length);
        if (b <= a + 0.015) continue;
        const shade = tint(0xb9b4a8, 0.64 + 0.45 * seed(i + 7 * j + local));
        cut(
          (a + b) * 0.5,
          (h * (j + 0.5)) / 5,
          0,
          b - a - 0.01,
          h * 0.2 - 0.009,
          w + 0.01 * seed(i),
          shade,
          j === 4 ? 'grain' : 'rock',
          0.024,
        );
      }
    }
  } else {
    const n = Math.ceil(l / 0.195);
    for (let k = 0; k < n; k++) {
      const tall = h + 0.073 * seed(local * 72 + k);
      cut(
        l * ((k + 0.5) / n - 0.5),
        tall * 0.5 - 0.139,
        0,
        l / n - 0.008,
        tall + 0.277,
        0.153,
        tint(wood, 0.66 + 0.52 * seed(k * 2.7 + local)),
        'timber',
      );
    }
    for (const s of [-1, 1]) {
      for (let k = 0; k < 3; k++)
        cut(l * (k - 1) * 0.467, h * 0.5 - 0.11, s * 0.153, 0.178, h + 0.318, 0.181, 0x795238, 'timber');
      for (const j of [0.21, 0.8]) box(0, h * j, s * 0.228, l, 0.117, 0.084, 0x704533, 'timber');
      ring(0, 1.29, 0.081 * s, 0.34, 0.047, 0xf1dec1, 40);
      ring(0, 1.29, 0.081 * s, 0.21, 0.044, 0xeee4d3, 36);
      disk(0, 1.29, 0.081 * s, 0.09, 0xab4731);
    }
  }
}
function marker(x, y, z, colour, angle, fi) {
  origin(x, y, z, angle);
  rod([0, -0.23, 0], [0, 3.34, 0], 0.043, 0xa77c58, 0.032, 8);
  for (let j = 0; j < 2; j++) rod([0, 2.5 + j * 0.68, 0], [0, 2.58 + j * 0.68, 0], 0.054, 0xdfcca0);
  const p = (u, v) => [
    0.024 + 1.14 * u,
    3.18 - 0.64 * v - 0.16 * u + 0.048 * sin(8 * u + fi + v),
    0.1 * sin(10 * u + fi + 0.7 * v) + 0.031 * sin(18 * u),
  ];
  for (let i = 0; i < 11; i++)
    for (let j = 0; j < 5; j++) {
      const a = i / 11,
        b = (i + 1) / 11,
        q = j / 5,
        r = (j + 1) / 5;
      quad(p(a, q), p(b, q), p(b, r), p(a, r), j === 2 ? 0xe5d5b3 : colour, 'plaster', 0.1, 0.1);
    }
}
export function prepareField(terrain) {
  const y = (x, z) => terrain.ground(x, z);
  for (const [i, p] of obstacles.entries()) {
    p.y = y(p.x, p.z);
    p.bound = bounds3(V(p.left, p.y - 0.4, p.near), V(p.right, p.y + p.h, p.far));
    barrier(p, i);
  }
  const frame = [
    [-3, 22],
    [-19, 22],
    [-19, -22],
    [19, -22],
    [19, 22],
    [3, 22],
  ];
  origin();
  for (let n = 1; n < frame.length; n++) {
    const [u, v] = frame[n - 1],
      [a, b] = frame[n];
    const count = Math.ceil(hypot(u - a, v - b) / 3.18);
    let last = null;
    for (let k = 0; k <= count; k++) {
      const x = X + u + ((a - u) * k) / count,
        z = Z + v + ((b - v) * k) / count,
        Y = y(x, z),
        red = z < Z;
      const colour = red ? 0xae402a : 0x126e78;
      if (k < count || n === 5) {
        if (k === 0 || (n === 5 && k === count)) {
          marker(x, Y, z, colour, x > X ? PI - 0.3 : 0.31, k + n);
          origin();
        }
        rod([x, Y - 0.21, z], [x, Y + 1.19, z], 0.073, 0x755d46, 0.052, 7);
        rod([x, Y + 1.02, z], [x, Y + 1.16, z], 0.056, colour, 0.055, 7);
      }
      if (last)
        for (let j = 0; j < 8; j++) {
          const f = (j) => {
            const r = j / 8;
            return [
              last.x + (x - last.x) * r,
              last.y + (Y - last.y) * r + 0.88 - 0.108 * sin(PI * r),
              last.z + (z - last.z) * r,
            ];
          };
          rod(f(j), f(j + 1), 0.02, j % 2 ? 0xe9dabb : colour, 0.02, 5, false);
        }
      last = { x, y: Y, z };
    }
  }
  origin();
  flush();
}

// Optional fields use a level terrace above the sampled ridge. Restore both
// the original mesh visibility and the original height sampler on exit.
export function fieldSelector(scene,terrain){
  const cache=new Map();
  const index=scene.children.length;
  prepareField(terrain);
  const home=scene.children.slice(index);
  function create(next){
    const heaven=next.id===HEAVEN;
    let y=SKY_HEIGHT;
    if(!heaven){
      y=-Infinity;
      for(let u=-next.wide-2;u<=next.wide+2;u+=2)
        for(let v=-next.deep-2;v<=next.deep+2;v+=2)y=max(y,terrain.ground(X+u,Z+v));
      y=Math.ceil(y+1.6);
    }
    const start=scene.children.length,grid=new Map();
    let animate;
    if(heaven)animate=buildHeaven(scene,X,y,Z,next);
    else{
      buildPlaza(X,y,Z,next);
      origin();flush();
      for(const mesh of scene.children.slice(start))mesh.userData.arenaGround=true;
    }
    const walls=next.blocks.map(({kind,u,v,w,d,h,bottom},i)=>{
      const p=wall(next.id+'-'+i,u,v,w,d,h,kind);
      p.y=y;
      p.bound=bounds3(V(p.left,y+(bottom||-.3),p.near),V(p.right,y+h,p.far));
      if(bottom){p.overhead=true;return p}
      for(let a=Math.floor((p.left-1.1)/5);a<=Math.floor((p.right+1.1)/5);a++)
        for(let b=Math.floor((p.near-1.1)/5);b<=Math.floor((p.far+1.1)/5);b++){
          const key=a*65536+b;
          if(!grid.has(key))grid.set(key,[]);
          grid.get(key).push(p);
        }
      if(!heaven){
        if(kind==='stones'||kind==='cases')barrier(p,i);
        else buildCover(p,i);
      }
      return p;
    });
    if(next.id==='wharf')for(const v of [-16,16]){
      // Only raised gantries, never a wall across the walkable opening.
      walls.push({left:X-32,right:X+32,near:Z+v-1.14,far:Z+v+1.14,overhead:true,
        bound:bounds3(V(X-32,y+8.1,Z+v-1.14),V(X+32,y+9.01,Z+v+1.14))});
    }
    origin();flush();
    const meshes=scene.children.slice(start);
    if(!heaven)for(const item of meshes)item.name='真人 CS · '+next.name;
    return {meshes,walls,y,grid,animate};
  }
  function select(id){
    const next=mapFor(id);
    if(next===plan)return;
    const prev=cache.get(plan.id);
    if(prev)for(const m of prev.meshes)m.visible=false;
    level=null;
    if(next===arenas[0]||next.id===WORLD){
      obstacles=classic;
      blocks=emptyGrid;
    }else{
      if(!cache.has(next.id))cache.set(next.id,create(next));
      const {meshes,walls,y,grid}=cache.get(next.id);
      for(const m of meshes)m.visible=true;
      obstacles=walls;level=y;blocks=grid;
    }
    plan=next;
    for(const item of home)item.visible=level===null;
  }
  return {select,update:time=>cache.get(plan.id)?.animate?.(time)};
}
const emptyGrid=new Map();
