import * as T from 'three';
import { seedStream } from '../domain/snow-forest-layout.js';
import { meshData } from './snow-forest-mesh.js';

// The treeline texture stops below the glacier. This second, coarser sheet
// stores rock contact, lateral shadows, exposed bedding and wind-scoured snow
// in its four channels. The dark mineral seams belong to the snow surface,
// so neither an additional collision obstacle nor a hovering decal is needed.
export function glacierApron(layout, route, lift, env) {
  const random = seedStream(3171097), range = (a, b) => a + (b - a)*random();
  const blocks = [];
  const treeLimit = route.at(2410).z;
  let left = -166, right = 166, bottom = treeLimit, top = 0;
  for (const sites of layout.patches.values()) for (const p of sites) {
    if (p.kind !== 'rock' || p.z < treeLimit) continue;
    blocks.push(p);
    left = Math.min(left, p.x);
    right = Math.max(right, p.x);
    bottom = Math.min(bottom, p.z);
    top = Math.max(top, p.z);
  }
  left -= 156;
  bottom -= 44;
  const spanX = right + 156 - left, spanZ = top + 110 - bottom;
  const density = Math.min(env.compact ? .79 : 1.27, 3072 / Math.max(spanX, spanZ));
  const width = Math.ceil(spanX*density), height = Math.ceil(spanZ*density);
  const texels = new Uint8Array(4*width*height);
  function stamp(x, z, a, b, c, s, channel, strength) {
    const px = (x - left)*density - .5, pz = (z - bottom)*density - .5;
    const rx = Math.max(1.18, a*density), rz = Math.max(1.18, b*density);
    const extent = Math.max(rx, rz);
    if (px < extent || pz < extent || px > width-extent-1 || pz > height-extent-1) return;
    for (let v = Math.ceil(pz-extent); v <= pz+extent; v++) {
      for (let u = Math.ceil(px-extent); u <= px+extent; u++) {
        const i = ((u-px)*c + (v-pz)*s) / rx;
        const j = ((v-pz)*c - (u-px)*s) / rz;
        const falloff = 1 - i*i - j*j;
        if (falloff <= 0) continue;
        const key = 4*(v*width+u) + channel;
        const weight = channel === 2 ? Math.min(1, 1.6*falloff) : falloff*falloff;
        texels[key] += (255-texels[key]) * weight * strength;
      }
    }
  }

  const { sun } = env;
  const bands = new Map(), sample = {}, line = {};
  function openSlope(x, z, radius) {
    if (lift?.reserved(x, z, radius)) return false;
    if (route.nearest) route.nearest(x, z, sample);
    else route.sample(x, z, undefined, sample);
    return sample.s > 24 && sample.s < 1510 && Math.abs(sample.d) > sample.width*.5 + 5 + radius;
  }
  // Low fragments sticking through the crust. Their top vertices follow the
  // same relief as the ski surface, with a skirt down into the coarser mesh
  // on the opposite bank. Batch by depth so the saddle need not draw the toe.
  function fragment(x, z, a, b, angle, exposure) {
    // Limit each span on a convex slope. The rest of a wider seam is drawn
    // on the terrain itself, avoiding broad plates bridging a hollow.
    a = Math.min(a, 3.6);
    b = Math.min(b, a*.74);
    if (!openSlope(x, z, a * 1.23)) return;
    const band = Math.floor(z / 185);
    if (!bands.has(band)) bands.set(band, meshData());
    const data = bands.get(band);
    const c = Math.cos(angle), s = Math.sin(angle);
    const n = 5 + Math.floor(4*random()), first = data.p.length/3;
    const tint = range(.59, 1.16), rise = Math.min(.27, .045 + .098*a) * exposure;
    for (let i = 0; i < n; i++) {
      const t = 2*Math.PI*(i + .52*random()) / n;
      const u = a*Math.cos(t)*range(.66, 1.13), v = b*Math.sin(t)*range(.62, 1.14);
      const px = x + u*c - v*s, pz = z + u*s + v*c;
      const y = route.height(px, pz);
      const q = tint * range(.69, 1.18);
      data.vertex(px, y - 1.28, pz, .31, .38, .46, u*.57, v*.53 - 1);
      data.vertex(px, y + rise*range(-.37,.75), pz,
        .88*q, 1.18*q, 1.44*q, u*.57, v*.53);
    }
    const middle = data.vertex(x, sample.y + rise, z, 1.07*tint, 1.32*tint, 1.56*tint, 0, 0);
    for (let i = 0; i < n; i++) {
      const j = first + i*2, k = first + ((i+1)%n)*2;
      data.quad(j,j+1,k+1,k);
      data.index.push(j+1,middle,k+1);
    }
    stamp(x, z, a*1.46, b*1.65, c, s, 0, .62);
  }
  // A broken ledge extends along the local contour. Detached fragments get
  // smaller downhill and collect in a narrow, irregular fan.
  function seam(x, z, size, large) {
    const gx = route.height(x+1, z) - route.height(x-1, z);
    const gz = route.height(x, z+1) - route.height(x, z-1);
    const angle = Math.atan2(-gx, gz) + range(-.42,.42);
    const c = Math.cos(angle), s = Math.sin(angle);
    const count = large ? 11 : 6;
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const u = size*range(-1.76,1.76), v = size*(range(-.47,.51) - 1.33*t*t);
      const px = x + c*u - s*v, pz = z + s*u + c*v;
      const a = size * range(.25,.83) * (1 - .47*t);
      if (!openSlope(px, pz, a*1.5)) continue;
      const b = a*range(.21,.56);
      stamp(px, pz, a*1.38, b*1.48, c, s, 2, range(.45,.91));
      stamp(px, pz, a*2, b*2.6, c, s, 0, .32);
      stamp(px + 1.3*a, pz - .38*a, a*3.1, b*1.48, .952, -.306, 3, .78);
      fragment(px, pz, a*.79, b*.91, angle+range(-.35,.35), 1);
      fragment(px + range(-a,a), pz-b, a*range(.21,.47), b*.47, angle+range(-.7,.7), .84);
    }
  }
  for (const p of blocks) {
    const { x, y, z, width:w, height:h, c, s } = p;
    // Beyond the near shadow camera a projecting block still shades the
    // rising snow bank. Trace to a first estimate of its far contact point.
    const reach = h / sun.y;
    const rise = route.height(x - reach*sun.x,z - reach*sun.z) - y;
    const length = reach * Math.min(1.54, h / Math.max(.5*h, h + rise));
    stamp(x, z, 2.14*w, 1.68*w, c, -s, 0, .96);
    stamp(x, z, 1.43*w, 1.29*w, c, -s, 0, .99);
    for (let i = 1; i <= 5; i++) {
      const t = .223*i;
      stamp(x - t*length*sun.x, z - t*length*sun.z, w*(1.64-.33*t), w*(1.38-.24*t),
        c, -s, 1, .73);
    }
    stamp(x+1.46*w, z-.26*w, 3.3*w, 1.38*w, .962, -.273, 3, .92);
    if (w < 1.1 || z < treeLimit + 220) continue;
    seam(x, z, w*range(1.05,1.78), false);
  }
  // Separate seed and render-only fragments preserve the tree distribution,
  // all existing sweep hulls and both sides of the groomed piste.
  for (let d = 65; d < 1500; d += range(35,74)) {
    route.at(d, 0, undefined, line);
    const side = random() < .55 ? -1 : 1;
    const offset = side*(line.width*.5 + range(42,136));
    const x = line.x + offset*Math.cos(line.yaw), z = line.z + offset*Math.sin(line.yaw);
    const size = range(5, 13);
    if (openSlope(x, z, 1.32*size)) seam(x, z, size, true);
  }
  const texture = new T.DataTexture(texels, width, height, T.RGBAFormat);
  texture.name = '霁雪岭 · 冰川侧碛与岩隙遮蔽';
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.magFilter = T.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  const rect = new T.Vector4(left, bottom, density/width, density/height);
  return { texture, rect, bands };
}
