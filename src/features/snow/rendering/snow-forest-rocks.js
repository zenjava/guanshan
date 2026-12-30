import { meshData } from './snow-forest-mesh.js';
import { seedStream } from '../domain/snow-forest-layout.js';
import { fractureStone } from './snow-forest-relief.js';

// Project the portions of both meshes above a given board height. Include
// intersections with the cut plane, so the outer rim of a sloped slab also
// contributes when its bottom vertices are hidden under the snow.
function section(parts, y) {
  const points = [];
  for (const { p, index } of parts) {
    for (let i = 0; i < p.length; i += 3) {
      if (p[i + 1] >= y) points.push({ x:p[i], z:p[i + 2] });
    }
    for (let i = 0; i < index.length; i++) {
      const a = 3 * index[i], b = 3 * index[i % 3 === 2 ? i - 2 : i + 1];
      if (p[a + 1] >= y || p[b + 1] < y) continue;
      const t = (y - p[a + 1]) / (p[b + 1] - p[a + 1]);
      points.push({ x:p[a] + t * (p[b] - p[a]), z:p[a + 2] + t * (p[b + 2] - p[a + 2]) });
    }
  }
  points.sort((a, b) => a.x - b.x || a.z - b.z);
  function chain(list) {
    const row = [];
    for (const p of list) {
      while (row.length > 1) {
        const a = row[row.length - 2], b = row[row.length - 1];
        if ((b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x) > 1e-8) break;
        row.pop();
      }
      row.push(p);
    }
    row.pop();
    return row;
  }
  const hull = chain(points).concat(chain(points.reverse()));
  const edges = hull.map((a, i) => {
    const b = hull[(i + 1) % hull.length];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    return { x:a.x, z:a.z, length, nx:(b.z - a.z) / length, nz:(a.x - b.x) / length };
  });
  return { y, edges };
}

function erratic(seed, aspect, strata, slope, roughness) {
  const random = seedStream(seed);
  const rock = meshData(), snow = meshData();
  const sides = 8 + Math.floor(random() * 4);
  const base = [];
  // Joints cut across the locally parallel beds. Each principal face gets
  // an extra pair of points in its interior to carry a recessed vertical seam.
  for (let i = 0; i < sides; i++) {
    const a = (i + .48 * random()) * Math.PI * 2 / sides;
    const r = .76 + .32 * random();
    base.push({ x:Math.cos(a) * r, z:Math.sin(a) * r * aspect });
  }
  const rim = [];
  for (let i = 0; i < sides; i++) {
    const a = base[i], b = base[(i + 1) % sides];
    const joint = .26 + .4 * random();
    const cuts = random() < .52 ? [0, joint - .062, joint, joint + .034] : [0, joint];
    for (const t of cuts) {
      const x = a.x + t * (b.x - a.x), z = a.z + t * (b.z - a.z);
      const seam = cuts.length > 2 && t === joint;
      rim.push({ x, z, seam, tone: .73 + random() * .36, lean: .07 * random(),
        notch: random() * roughness, slip: random() - .5,
        bed:slope * x + .057 * z + .028 * Math.sin(10 * x - 3 * z),
        snow:.079 + random() * .117 + .097 * Math.sin(3.42 * x + 5.29 * z) });
    }
  }
  const n = rim.length, crest = [];
  let last = -1;
  // Actual undercuts break the broad silhouette. AO is deepest on the
  // receding fracture plane and immediately below the snow overhang.
  function ledge(h, scale, tone, top = false) {
    const start = rock.p.length / 3;
    let u = 0;
    for (let i = 0; i <= n; i++) {
      const v = rim[i % n], prev = rim[(i + n - 1) % n];
      if (i) u += Math.hypot(v.x - prev.x, v.z - prev.z);
      const radius = scale - .08 * Math.max(0, h) + v.lean * h + (v.seam ? -.094 : 0) +
        v.notch * Math.sin(5 * h + v.slip) + .011 * random();
      // The UV seam has two vertices, but they must occupy the same place.
      const x = i === n ? rock.p[3 * start] : v.x * radius - .105 * h;
      const z = i === n ? rock.p[3 * start + 2] : v.z * radius + .062 * h;
      const y = h + v.bed + v.slip * .028;
      // Short broken fracture traces read more naturally in side light than
      // a dark ring running around an entire glacial boulder.
      const abrasion = .5 + .5*Math.sin(5.29*x + 3.1*z + 2.8*h);
      const band = tone < .46 ? tone + .31*abrasion : tone;
      const k = band * v.tone * (v.seam ? .34 + .23*abrasion : 1);
      const id = rock.vertex(x, y, z, 1.17*k, 1.37*k, 1.65*k, .87 * u, 1.01 * y);
      if (i && last >= 0) rock.quad(last + i - 1, id - 1, id, last + i);
      if (top && i < n) crest.push({ x, y, z });
    }
    last = start;
  }
  ledge(-1.65, .93, .41);
  ledge(-.19, 1.04, .66);
  for (let i = 0; i < strata; i++) {
    const h = (.42 + i + .19 * random()) / strata;
    const r = 1 - .071 * h + .052 * random();
    ledge(h - .029, r, .85);
    ledge(h, r - .054, .29);
    ledge(h + .014, r - .018, .44);
    ledge(h + .042, r + .012, .99);
  }
  ledge(.89, .86, .84);
  ledge(.95, .78, .55, true);
  const peak = rock.vertex(-.1, .989, .04, .74, .87, 1.1);
  for (let i = 0; i < n; i++) rock.index.push(last + i, peak, last + i + 1);

  // The wind abrades the exposed lip. On the lee side the crust turns over
  // the edge into irregular lobes. The inner skirt starts inside the stone.
  const cap = [[.69, -.13, .46], [.96, -.086, .62], [1.035, -.007, .78],
    [1, .059, .91], [.854, .102, .97], [.58, .157, 1], [.22, .195, 1]];
  for (let j = 0; j < cap.length; j++) {
    const [t, h, light] = cap[j];
    for (let i = 0; i < n; i++) {
      const a = crest[i], v = rim[i];
      const lee = Math.max(0, -v.x);
      const lip = .6 * lee + .26 * v.snow;
      const scale = t * (1 + .15 * lip + .13 * v.snow);
      const x = (a.x + .1) * scale - .1 - .04 * (1 - t);
      const z = (a.z - .04) * scale + .04;
      const y = .95 + v.bed * t + h - (j < 4 ? (1 - j / 4) * (v.snow + .09 * lee) : 0) +
        .043 * lip + .017 * Math.cos(6 * x + 3 * z);
      snow.vertex(x, y, z, .76*light, .858*light, .944*light);
    }
    if (j) for (let i = 0; i < n; i++) {
      const a = n * (j - 1) + i, b = n * (j - 1) + (i + 1) % n;
      snow.quad(a, a + n, b + n, b);
    }
  }
  const centre = snow.vertex(-.14, 1.164, .04, .76, .858, .944);
  const begin = centre - n;
  for (let i = 0; i < n; i++) snow.index.push(begin + i, centre, begin + (i + 1) % n);
  let top = 0, extent = 0;
  for (const { p } of [rock, snow]) for (let i = 0; i < p.length; i += 3) {
    top = Math.max(top, p[i + 1]);
    extent = Math.max(extent, Math.hypot(p[i], p[i + 2]));
  }
  const sections = [-2, 0, .47, .77, .94, 1.04, top * .97].map(y => section([rock, snow], y));
  // Recess joints locally instead of extruding an identical lip all the
  // way around each bed. Stop the highest bed crossing the tapered crest.
  for(let i=0;i<=n;i++){
    const v=rim[i%n];
    for(let j=0;j<strata;j++){
      const start=(2+4*j)*(n+1)+i;
      const t=.5+.5*Math.sin(4.8*v.x+2.4*v.z+seed+1.87*j);
      const topY=rock.p[3*(last-n-1+i)+1]-.056;
      const cut=Math.max(0,rock.p[3*(start+3*(n+1))+1]-topY);
      for(let k=0;k<4;k++){
        const q=3*(start+k*(n+1));
        const inset=k===1?.046*t:k===2?.016*t:k===3?-.034*t:0;
        rock.p[q]+=inset*v.x;
        rock.p[q+2]+=inset*v.z;
        rock.p[q+1]+=.039*(t-.47)-cut;
      }
    }
  }
  const body=rock.finish(),ice=snow.finish();
  return {rock:body,cap:ice,nearBody:fractureStone(body,seed),nearCap:fractureStone(ice,seed,true),
    top,extent,sections,count:0};
}

export function stoneModels() {
  return [erratic(23671, .77, 3, -.21, .084), erratic(400019, .58, 2, .18, .064),
    erratic(50218, .86, 3, .086, .113), erratic(8999, .72, 2, -.13, .151)];
}
