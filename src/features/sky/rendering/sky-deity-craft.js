import * as T from 'three';

const { PI, cos, sin, abs } = Math;
const { lerp, clamp, smoothstep } = T.MathUtils;
export const sides = [-1, 1];
export const tau = 2 * PI;
export const silk = 0, satin = 1, gilt = 2;
export const pearl = 0xfff1cd;
export const v = (...p) => new T.Vector3(...p);

// All ornaments go into the same indexed, skinned batches as the garment.
// The coordinates are metres in the bind pose, including on weapons.
export function loom(parts) {
  const { point, connect, egg, bone } = parts;
  function vertex(p, bind, color, shade = 1, u = 0, t = 0) {
    point(p.x, p.y, p.z, bind, color, shade, u, t);
  }
  function grid(width, height, mat, sample, reverse = false) {
    for (let j = 0; j <= height; j++)
      for (let i = 0; i <= width; i++) sample(i / width, j / height, i, j);
    connect(width, height + 1, mat, reverse);
  }
  // Parallel sections keep curved blades, locks of hair, phoenix quills
  // and the edges of the silk sashes continuous through bends.
  function stroke(bind, color, path, width, options = {}) {
    const {
      depth = width, axis = [0, 0, 1], start = 1, end = 1, curve = .6,
      mat = satin, steps = (path.length - 1) * 2, n = 7, ridges = 0, twist = 0,
      shape, shade,
    } = options;
    const spline = new T.CatmullRomCurve3(path.map(p => v(...p)));
    const d = v(), up = v(...axis), lat = v(), normal = v(), centre = v(), p = v(), prev = v();
    let r;
    grid(n, steps, mat, (u, t, i) => {
      if (!i) {
        spline.getPoint(t, centre);
        spline.getTangent(t, d);
        lat.crossVectors(up, d);
        if (lat.lengthSq() < 1e-6) {
          if (t > 0) lat.copy(prev);
          else lat.crossVectors(abs(d.y) > .7 ? v(1, 0, 0) : v(0, 1, 0), d);
        }
        lat.normalize();
        if (lat.dot(prev) < 0) lat.negate();
        prev.copy(lat);
        normal.crossVectors(d, lat).normalize();
        r = shape ? shape(t) : lerp(start, 1, smoothstep(t, 0, .29)) * lerp(1, end, smoothstep(t, curve, 1));
      }
      const a = tau * u + t * twist;
      p.copy(centre).addScaledVector(lat, width * r * cos(a)).addScaledVector(normal, depth * r * sin(a));
      const tone = shade ? shade(t, u) : 1 + ridges * sin(5 * tau * u + t * 2.6) + .06 * sin(a);
      vertex(p, bind, color, tone, u * width * tau, t * .3);
    });
  }

  // A relieved, bevelled leaf. The outer rim and the ridge catch light at
  // different angles. Used for repoussé metalwork and inlaid enamel.
  function leaf(bind, color, from, to, width, options = {}) {
    const { axis = [0, 0, 1], mat = gilt, bend = 0, rise = 0, depth = width * .39,
      steps = 7, shape, border, vein = false } = options;
    const a = v(...from), b = v(...to), length = a.distanceTo(b);
    const d = b.clone().sub(a).normalize(), lat = v(...axis).cross(d).normalize();
    const f = d.clone().cross(lat).normalize(), p = v();
    const sample = (k, t, front, offset = 0) => {
      const r = shape ? shape(t) : Math.pow(Math.max(0, sin(PI * t)), .66) * (1.22 - .51 * t);
      const ridge = r * depth * (front ? 1 - .93 * abs(k) : -.29 * (1 - abs(k)));
      p.copy(a).lerp(b, t).addScaledVector(lat, width * r * k + bend * sin(t * PI))
        .addScaledVector(f, rise * sin(t * PI) + ridge + offset);
    };
    for (const front of [true, false]) {
      grid(4, steps, mat, (u, t) => {
        sample(2 * u - 1, t, front);
        vertex(p, bind, color, front ? .8 + .35 * u + .08 * sin(t * PI) : .72, u * width * 2, t * length);
      }, !front);
    }
    if (border || vein) {
      for (const k of border ? (vein ? [-1, 0, 1] : sides) : [0]) {
        grid(1, steps, gilt, (u, t) => {
          sample(k ? k * (.83 + .17 * u) : (u - .5) * .13, t, true, .00068);
          vertex(p, bind, border || vein);
        });
      }
    }
  }

  function ring(bind, color, centre, radius, gauge, options = {}) {
    const { a = [1,0,0], b = [0,1,0], ry = radius, start = 0, sweep = tau,
      n = 6, steps = 36, mat = gilt, wave = 0, count = 8 } = options;
    const x = v(...a).normalize(), y = v(...b).normalize(), z = x.clone().cross(y).normalize();
    const c = v(...centre), p = v();
    grid(n, steps, mat, (u, t) => {
      const phi = start + t * sweep, r = gauge * cos(tau * u) + wave * sin(count * phi);
      p.copy(c).addScaledVector(x, cos(phi) * (radius + r)).addScaledVector(y, sin(phi) * (ry + r))
        .addScaledVector(z, gauge * sin(tau * u));
      vertex(p, bind, color, .89 + .11 * sin(tau * u));
    });
  }

  function jewel(bind, c, p, r, metal, h = r) {
    ring(bind, metal, p, r * 1.03, r * .17, { ry: h * 1.03, steps: 16 });
    egg(bind, c, ...p, r, h, r * .67, satin, 12, 6);
    egg(bind, pearl, p[0] - .26 * r, p[1] + .32 * h, p[2] + r * .61, .12*r, .12*r, .12*r, satin, 6, 4);
  }

  function blossom(bind, p, radius, metal, inlay, count = 8, tilt = 0) {
    const [x,y,z] = p;
    for (let i = 0; i < count; i++) {
      const t = i * tau / count + tilt;
      leaf(bind, metal, p, [x + radius * sin(t), y + radius * cos(t), z - .08 * radius],
        radius * 1.26 / count, { bend: radius * .077, steps: 5 });
    }
    jewel(bind, inlay, [x, y, z + radius * .095], radius * .238, metal);
  }

  // A pair of successive pivots with skin interpolation on *path length*.
  // The same construction works for a curved scarf and a vertical pendant.
  function sash(anchor, name, controls, width, color, edge, options = {}) {
    const { twist = .7, phase = 0, fold = .4, steps = 25, taper = .54,
      axis = [0,0,1], strength = 1, mat = silk } = options;
    const spline = new T.CatmullRomCurve3(controls.map(p => v(...p)));
    const origin = v(), d = v(), lat = v(), prev = v(), normal = v(), up = v(...axis), p = v();
    const root = bone(anchor, name, ...controls[0]);
    const end = bone(root, name + ' · 梢', ...spline.getPoint(.55).toArray());
    parts.streamers.push({ root, end, phase, strength });
    const draw = (u0, u1, c, m, layer) => {
      prev.set(0,0,0);
      grid(layer ? 1 : 6, steps, m, (u,t,i) => {
        if (!i) {
          spline.getPoint(t, origin);
          spline.getTangent(t, d);
          lat.crossVectors(up, d);
          if (lat.lengthSq() < 1e-6) lat.copy(prev);
          lat.normalize();
          if (lat.dot(prev) < 0) lat.negate();
          prev.copy(lat);
          lat.applyAxisAngle(d, twist * sin(5 * t + phase));
          normal.crossVectors(d, lat);
        }
        const k = lerp(u0, u1, u);
        const r = width * lerp(.44, 1, smoothstep(t,0,.15)) * lerp(1, taper, smoothstep(t,.74,1));
        const wave = sin(k * 5.33 + sin(t * 9)) * .144+.054*sin(k*10+t*6.92);
        const ripple=.046*sin(t*19+phase)*k;
        p.copy(origin).addScaledVector(lat, r * (k+ripple))
          .addScaledVector(normal, r * fold * (wave - k * k) + layer);
        p.addScaledVector(d, smoothstep(t,.88,1) * r * (.6 * k + .35 * k*k));
        const lustre=.92+wave*1.144+.084*cos(t*12+2*phase);
        vertex(p, [root,end,smoothstep(t,.26,.83)], c, lustre, k * width, t * .69);
      });
    };
    draw(-1,1,color,mat,0);
    if (edge) for (const s of sides) draw(.84 * s, s, edge, gilt, .00085);
    return root;
  }
  return Object.assign(parts, { grid, vertex, stroke, leaf, ring, jewel, blossom, sash, streamers: [] });
}

// Metric silk weave. The raised repeat is read as both albedo and bump.
// Village portrait maps stay shared and immutable.
export function brocade(map,kit) {
  const { data, width, height } = map.image;
  const water=['longji','bi','gongming'].includes(kit.id);
  const lotus=kit.lady||kit.id==='nezha';
  const scale=kit.id==='lei'||kit.id==='huang'||kit.id==='wenzhong';
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const u = x / width, t = y / height;
    const l = abs(u - .5) + abs(t - .5);
    const edge = Math.min(abs(l - .47), abs(l - .42), abs(l - .53), abs(l - .58));
    const side = t > .5 ? -1 : 1;
    const a = (u - .5) * side, b = abs(t - .5) - .145;
    const curl = Math.hypot(a, b) - .077 - .017 * Math.atan2(b, a);
    let wave = Math.min(edge, abs(curl), abs(l - .17) * 1.5);
    if(water||scale) {
      // Staggered scallops with a second line just inside each crest.
      const d=Math.hypot(u-.5,Math.min(t,1-t));
      const e=Math.hypot(Math.min(u,1-u),t-.5);
      const r=Math.min(d,e);
      wave=scale?Math.min(abs(r-.334),abs(r-.294)):
        Math.min(abs(r-.342),abs(r-.281),abs(r-.213),abs(r-.154));
    }else if(lotus){
      const r=Math.hypot(u-.5,t-.5);
      const a=Math.atan2(t-.5,u-.5);
      const petal=.107+.264*Math.pow(.5+.5*cos(8*a),.45);
      wave=Math.min(abs(r-.071),abs(r-.435),abs(r-petal));
    }
    const pattern = 1 - smoothstep(wave, .004, .018);
    const k = 4 * (y * width + x);
    const grey = clamp(data[k] * (.877 + .047 * sin((u + t) * tau * 3)) + pattern * 57, 0, 255);
    data[k] = data[k+1] = data[k+2] = grey;
  }
  map.needsUpdate = true;
}
