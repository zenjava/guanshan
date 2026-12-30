import * as T from 'three';
import { seedStream } from '../domain/snow-forest-layout.js';
import { meshData } from './snow-forest-mesh.js';
import { crownTips } from './snow-forest-sprigs.js';
import { crownSlices } from './snow-forest-profiles.js';

const tau = 2 * Math.PI;
const point = (x, y, z) => new T.Vector3(x, y, z);

// Coordinates are normalized by crown radius in X/Z and by leader height
// in Y. Per-site width and height are independent, including for saplings.
function grow(id, seed, spread, trunk, levels, bottom, lean) {
  const random = seedStream(seed);
  const range = (a, b) => a + (b - a) * random();
  const wind = id === 0, spruce = id === 1;
  const leanAngle = wind ? .28 : range(0, tau);
  function leader(t) {
    const d = Math.max(0, t);
    const curve = lean * d * d;
    return point(curve * Math.cos(leanAngle) + .044 * d * Math.sin(9 * d),
      t, curve * Math.sin(leanAngle) + .056 * d * Math.cos(8 * d));
  }
  const path = [leader(-.66), leader(.004), leader(.052)];
  for (let i = 1; i <= 12; i++) path.push(leader(.052 + .945 * i / 12));
  const limbs = [];
  for (let k = 0; k < levels; k++) {
    const t = k / (levels - 1);
    const elevation = bottom + (.983 - bottom) * t;
    const count = (wind ? 4 : 5) + Math.floor(range(0, 4));
    const ring = k * 2.4 + range(-.5, .5);
    const width = (.81 + .16 * Math.sin((t + .063) * Math.PI * 1.37)) *
      (.082 + .93 * Math.pow(1 - t, wind ? .49 : spruce ? .76 : .61)) * range(.86, 1.14);
    const load = random();
    for (let j = 0; j < count; j++) {
      const a = ring + tau * j / count + range(-.33, .33);
      const c = Math.cos(a), s = Math.sin(a);
      if (random() < (wind && c < -.36 ? .42 : .085)) continue;
      const length = width * range(.61, 1.27) * (wind ? 1 + .21 * c : 1);
      const root = leader(Math.min(.981, elevation + range(-.031, .038)));
      const tile = Math.min(3, Math.floor(1.48*load + 2.68*random() + (wind ? .18 : 0)));
      const slope = range(-.33, .085) + .31 * t - (spruce ? .055 : 0) - .026 * tile;
      const curve = range(-.26, .24), sag = range(.043, spruce ? .228 : .147);
      const up = range(.01, .089) + (wind ? .068 : 0);
      function at(u) {
        const bend = curve * u * u;
        const y = slope * u - sag * Math.sin(Math.PI * u) + up * u ** 4;
        return point(root.x + length * (c*u - s*bend), root.y + spread * length * y,
          root.z + length * (s*u + c*bend));
      }
      const snow = tile > 1 && random() < (wind ? .68 : spruce ? .41 : .57) ? range(.051, .11) : 0;
      limbs.push({ c, s, length, at, tile,
        path:[root, at(.33), at(.68), at(1)], snow,
        start:range(.06, .41), stop:range(.58, .95),
        shade:range(.83, 1.34) * (.68 + .41 * t),
        roll:range(-.56, .51) });
    }
  }
  return { id, spread, trunk, path, limbs, leader, top:1, count:0 };
}

function tube(mesh, path, radius, tip, sides, spread, phase) {
  let v = phase;
  for (let j = 0; j < path.length; j++) {
    const p = path[j], t = j / (path.length - 1);
    const tangent = path[Math.min(path.length - 1, j + 1)].clone().sub(path[Math.max(0, j - 1)]);
    tangent.y /= spread;
    tangent.normalize();
    const side = (Math.abs(tangent.y) > .91 ? point(1, 0, 0) : point(0, 1, 0)).cross(tangent).normalize();
    const binormal = tangent.clone().cross(side).normalize();
    const root = sides > 5 && p.y < .11;
    const r = sides > 5 ? radius * Math.max(.022, 1 - .975 * Math.max(0, p.y)) :
      radius + t * (tip - radius);
    if (j) v += Math.min(2, p.distanceTo(path[j - 1]) * (sides > 5 ? 6.9 : 1.7));
    for (let i = 0; i <= sides; i++) {
      const a = tau * i / sides;
      const f = r * (1 + .056 * Math.sin(3 * a + t * 8) + (root ? .14 + .17*Math.cos(5*a) : 0));
      const c = f * Math.cos(a), s = f * Math.sin(a);
      const q = (root ? .49 : .72) + .16 * Math.cos(5 * a + t * 1.7);
      const k = mesh.vertex(p.x + side.x*c + binormal.x*s, p.y + spread * (side.y*c + binormal.y*s),
        p.z + side.z*c + binormal.z*s, 1.08*q, 1.06*q, 1.18*q,
        phase + i / sides * (sides > 5 ? 1 : .16), v);
      // A UV cut down the back of the stem is not a break in the bark.
      // Share radial directions across it, correcting the normalized height.
      mesh.normal.push((side.x*c + binormal.x*s)/f,
        (side.y*c + binormal.y*s)/(spread*f), (side.z*c + binormal.z*s)/f);
      if (i && j) mesh.quad(k - sides - 2, k - sides - 1, k, k - 1);
    }
  }
}

// Each bough carries an inclined fan and a separate drooping curtain. Their
// curved spine is also the attachment point for the snow pillows and sprays.
function sprays(mesh, limb, spread, hanging) {
  const roll = limb.roll + (hanging ? Math.PI / 2 : 0);
  const { c, s, path, length } = limb;
  const step = hanging ? .424 : .388;
  for (let i = 0; i < path.length; i++) {
    const u = i / (path.length - 1), p = path[i];
    const angle = roll + .32 * Math.sin(u * Math.PI - .18);
    const shade = limb.shade * (.49 + .86 * u);
    for (const sign of [-1, 1]) {
      const offset = (sign * step - (hanging ? .202 : 0)) * length;
      const side = offset * Math.cos(angle);
      const v = (hanging ? .25 : .75) + sign * .242;
      const k = mesh.vertex(p.x - s * side, p.y + spread * offset * Math.sin(angle), p.z + c * side,
        .97 * shade, 1.045 * shade, 1.095 * shade,
        .5 * (limb.tile % 2 + .01 + .98 * u), .5 * (1 - (limb.tile >> 1) + v));
      const nz = .53 * u * s + sign * .42 * c;
      const nx = .53 * u * c - sign * .42 * s;
      mesh.normal.push(nx, (hanging ? .53 : .89) / spread, nz);
      if (i && sign > 0) mesh.quad(k - 3, k - 2, k, k - 1);
    }
  }
}

function drift(mesh, limb, spread, random, offset = 0) {
  const { length, c, s, start, stop } = limb;
  const rings = offset ? 4 : 8;
  const beginning = mesh.p.length / 3;
  const width = length * limb.snow * (offset ? .62 : 1);
  const n=width>.049?10:5;
  const bulge = .5 + random();
  for (let i = 0; i < rings; i++) {
    const t = i / (rings - 1);
    const u = offset ? .39 + .42 * t : start + (stop - start) * t;
    const p = limb.at(u);
    const lobe = Math.pow(Math.max(0, Math.sin(t * Math.PI)), .45);
    const r = width * (.013 + lobe * (.49 + .76 * random()));
    const side = width * (.34 * Math.sin(8 * t + bulge) + offset * (.45 + t));
    const lift = width * (offset ? .01 : .26);
    const ring=[];
    for (let j = 0; j < 5; j++) {
      const theta = (j + .25) * tau / 5;
      const lateral = r * Math.cos(theta) * (.79 + .46 * random()) + side;
      const rise = r * Math.sin(theta) * (.29 + .29 * random()) + lift;
      const value = (.69 + .22 * Math.sin(theta)) * (.53 + .54 * u);
      const x=p.x-s*lateral,z=p.z+c*lateral;
      // Layout and lift clearance still refer to the five measured support
      // points. Smoothing the deposited snow must never reseed the forest.
      mesh.support=Math.max(mesh.support||0,Math.hypot(x,z));
      ring.push([x,p.y+rise*spread,z,value]);
    }
    function place([x,y,z,value]) {
      mesh.vertex(x,y,z,value*.815,value*.909,value*.998);
    }
    for(let j=0;j<5;j++) {
      const A=ring[(j+4)%5],B=ring[j],C=ring[(j+1)%5],D=ring[(j+2)%5];
      place(B);
      // Smooth only the wide load-bearing pads, not every tiny frost flake.
      if(n===10) place(B.map((b,k)=>(9*(b+C[k])-A[k]-D[k])*.0625));
    }
    if (i) for (let j = 0; j < n; j++) {
      const a = beginning + n * (i - 1) + j, b = beginning + n * (i - 1) + (j + 1) % n;
      mesh.quad(a, a + n, b + n, b);
    }
  }
}

// The project already embeds the Poly Haven pine_tree_01 scan. Follow the
// first spray's narrowing UV island (as in conifers.js), keeping terminal
// needles around the flanks visible against bright snow even from below.
const needleUV = [[139, 448, 29], [130, 221, 94], [122, 33, 78]];
const tipUV = [needleUV[0],[137,330,73],needleUV[1],[124,99,96],needleUV[2]];
function shoot(mesh, root, dx, dy, dz, spread, roll, shade, fine=false) {
  const axis = point(dx, dy, dz);
  const len = axis.length();
  const side = axis.clone().cross(Math.abs(dy) > .92 * len ? point(1,0,0) : point(0,1,0)).normalize();
  side.applyAxisAngle(axis.clone().normalize(), roll);
  const rows=fine&&len>.145?tipUV:needleUV;
  for (let j = 0; j < rows.length; j++) {
    const [x, y, w] = rows[j], t = (448 - y) / 415;
    const tone = shade * (.7 + .41 * t);
    for (const sign of [-1, 1]) {
      const r = sign * w * len / 415;
      const k = mesh.vertex(root.x + dx*t + r*side.x, root.y + spread*(dy*t + r*side.y - .063*len*t*t),
        root.z + dz*t + r*side.z, .49*tone, 1.24*tone, 1.17*tone, (x + sign * w)/1024, 1 - y/1024);
      if (j && sign > 0) mesh.quad(k - 3, k - 2, k, k - 1);
    }
  }
}

function buildTree(model) {
  const { spread, trunk, path, limbs, id } = model;
  const random = seedStream(551239 + id * 233);
  const wood = meshData(), green = meshData(), snow = meshData();
  const limbsNear = meshData(), shoots = meshData(), tips = meshData();
  tube(wood, path, trunk, .001, 12, spread, random());
  for (let i = 0; i < 11; i++) {
    const low = model.leader(.038 + .164 * random());
    const a = i * 2.399 + .26 * random(), r = trunk * (1.4 + 3.7 * random());
    const tip = point(low.x + Math.cos(a)*r, low.y + (.5 - random())*.037, low.z + Math.sin(a)*r);
    tube(wood, [low, tip], .011 + .006 * random(), .003, 4, spread, random());
  }
  for (const limb of limbs) {
    const { c, s, length } = limb;
    sprays(green, limb, spread, false);
    sprays(green, limb, spread, true);
    if (limb.snow) {
      drift(snow, limb, spread, random);
      if (length > .38 && random() < .72) drift(tips, limb, spread, random, random() < .5 ? -1 : 1);
    }
    const bough=length>.54 ? [limb.path[0],limb.at(.175),limb.path[1],
      limb.path[2],limb.at(.87),limb.path[3]] : limb.path;
    tube(limbsNear, bough, .007 + length * .015, .0016, length>.54 ? 5 : 4, spread, random());
    for (let i = 1; i <= 7; i++) {
      const t = i / 8 + .054 * random(), root = limb.at(t);
      const sign = i % 2 ? -1 : 1;
      const len = (.07 + .34 * length) * (.72 + .39 * random()) * (1.15 - .4*t);
      const across = sign * len * (.44 + .38 * random());
      const forward = len * (.18 + .44 * random());
      const down = len * (.06 + random() * (id === 1 ? .94 : .76));
      shoot(shoots, root, c*forward - s*across, -down, s*forward + c*across, spread,
        random()*Math.PI, limb.shade);
    }
    const p = limb.at(.82);
    shoot(shoots, p, c*length*.29, length*.09, s*length*.29, spread, random()*Math.PI, 1.19);
  }
  // Close the leader with upright new growth, not a pointed cone.
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    shoot(shoots, model.leader(.924 + .005 * i), .071 * Math.cos(a), .043/spread,
      .071 * Math.sin(a), spread, i*.57, 1.18);
  }
  let extent = snow.support||0;
  for (const { p } of [wood, green, shoots]) {
    for (let i = 0; i < p.length; i += 3) extent = Math.max(extent, Math.hypot(p[i], p[i + 2]));
  }
  model.extent = extent * 1.13;
  return { spread, trunk, extent:model.extent, top:model.top, count:0, id, card:crownSlices(model.extent),
    wood:wood.finish(), green:green.finish(), snow:snow.finish(), limbs:limbsNear.finish(),
    shoots:shoots.finish(), tips:tips.finish(), ...crownTips(model,shoot) };
}

export function treeModels() {
  return [
    buildTree(grow(0, 40028, .267, .057, 14, .112, .383)),
    buildTree(grow(1, 62401, .171, .065, 21, .172, .127)),
    buildTree(grow(2, 90051, .214, .066, 17, .125, .194)),
  ];
}
