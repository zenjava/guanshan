// 草地上的花豹和浅水伏击的鳄鱼。每个物种一套骨架，一个蒙皮。
import { Color, Vector3, MathUtils } from 'three';

const { abs, sin, cos, max, min, floor, hypot, PI, atan2 } = Math;
const { smoothstep: S, lerp } = MathUtils;
const tau = PI * 2, sides = [-1, 1];
const C = hex => new Color(hex);
const mix = (a, b, x, u, v) => [a, b, S(x, u, v)];
const grain = p => 1 + 0.092 * cos(p.x * 277 - p.y * 336 + p.z * 671);
const chain = (bones, t) => {
  const u = t * (bones.length - 1), i = min(floor(u), bones.length - 2);
  return [bones[i], bones[i + 1], S(u - i, 0, 1)];
};

// The tapered cornea, iris, rim, pupil and glint share a local lid pivot.
// The crocodile's eye faces further outwards and has a slit pupil.
function eye(g, head, s, x, y, z, r, reptile, gold) {
  const dx = reptile ? 0.893 : 0.624, dz = Math.sqrt(1 - dx * dx);
  const lid = g.joint('eye' + s, head, x, y, z * s);
  const at = (u, h, d) => [
    x + r * (d * dz - u * dx), y + r * (h + u * 0.12), s * (z + r * (d * dx + u * dz)),
  ];
  const sections = [[-1.21, 0.03], [-0.78, 0.57], [-0.15, 0.79], [0.5, 0.68], [1.16, 0.04]];
  g.loft(
    sections.map(([u, h]) => [...at(u, 0, 0.08 - 0.15 * u * u), r * h, r * h * 0.72]),
    lid,
    (t, a, b, p) => {
      const u = (t - 0.512) * 2.43, v = (p.y - y) / r - 0.12 * u;
      const pupil = hypot(u * (reptile ? 2.82 : 1), v);
      const dark = max(S(abs(a), 0.59, 0.94), S(hypot(u, v), 0.6, 0.79), 1 - S(pupil, 0.32, 0.476));
      return C(gold).lerp(C(0x7d4a20), S(v, -0.37, 0.38))
        .multiplyScalar(0.98 + 0.19 * sin(19 * atan2(v, u))).lerp(C(0x100e0c), dark);
    },
    { seg: 14, steps: 5, up: new Vector3(dz, 0, dx * s) },
  );
  g.round(...at(-0.13, 0.215, 0.63), r * 0.129, r * 0.137, r * 0.121, lid, 0xfffffa, 6);
  g.stroke(
    [at(-1.33, -0.18, -0.1), at(-0.59, 0.57, 0.225), at(-0.02, 0.768, 0.183),
      at(0.57, 0.655, 0.12), at(1.25, 0.064, -0.04)],
    [0.055 * r, 0.132 * r, 0.172 * r, 0.112 * r, 0.022 * r], lid, 0x231b15, 6,
  );
}

function blink(j, t, attention, reptile) {
  const clock = t * (reptile ? 1.04 : 1.72) + 0.47 * sin(t * 1.084);
  for (const s of sides) {
    const closure = max(0, cos(clock + 0.007 * s)) ** (reptile ? 82 : 193);
    j['eye' + s].scale.y = (1 - 0.94 * closure) * (1 + 0.054 * attention);
  }
}

// The AI supplies a 0 → 1 → 0 envelope. Close at contact, then keep the jaw
// almost shut while withdrawing instead of playing the bite backwards.
function gape(j, strike) {
  const data = j.jaw.userData;
  if (strike <= 0.001 || strike > data.strike) data.retract = false;
  if (strike < data.strike) data.retract = true;
  data.strike = strike;
  return sin(PI * strike) * (data.retract ? 0.09 : 1);
}

// Proportions differ along all three axes. Set dimensions before lofting so
// the skin normals, resting offsets and the feet all use the actual metres.
function leopardFrame(g, tiger) {
  const X = tiger ? .93 : .761, Y = tiger ? .86 : .71875, Z = tiger ? 1.04 : .631;
  const xyz = ([x, y, z]) => [x * X, y * Y, z * Z];
  return {
    lengthScale: X,
    joint: (name, parent, x, y, z = 0) => g.joint(name, parent, x * X, y * Y, z * Z),
    patch: (cols, rows, bind, surface) => g.patch(cols, rows, bind, (u,v) => {
      const [x,y,z,tint]=surface(u,v);
      return [x*X,y*Y,z*Z,tint];
    }, {wrap:true}),
    loft: (rows, ...args) => g.loft(rows.map(row => [...xyz(row), row[3] * Y, row[4] * Z]), ...args),
    round: (x, y, z, a, b, c, ...args) => g.round(x * X, y * Y, z * Z, a * X, b * Y, c * Z, ...args),
    stroke: (pts, r, ...args) => g.stroke(pts.map(xyz), Array.isArray(r) ? r.map(n => n * Y) : r * Y, ...args),
  };
}

// Pigment lives in cylindrical coat coordinates. Each rosette has a broken
// asymmetric border around an ochre centre, fading into spots on the rump.
function rosettes(t, up, side, p, angle) {
  const u = 10.2 * t + 0.19 * sin(3 * angle + t * 4);
  const v = angle * 8 / tau + 0.14 * sin(25 * t);
  const j = floor(v), i = floor(u + (j & 1) * 0.5);
  const seed = 1.13 * i + 1.71 * (j & 7) + 0.85 * cos(i * 8.13 + (j & 7) * 11);
  const x = u + (j & 1) * 0.5 - i - 0.5 + 0.047 * cos(seed);
  const y = v - j - 0.5 + 0.063 * sin(seed * 2.71);
  const a = atan2(y, x);
  const r = hypot(x, y) + 0.029 * sin(4 * a + seed) + 0.021 * sin(7 * a);
  const broken = S(cos(3 * a + seed) + 0.53 * sin(5 * a - seed), -1.22, -0.51);
  const ring = (1 - S(r, 0.34, 0.454)) * S(r, 0.091, 0.216) * (0.25 + 0.75 * broken);
  const solid = (1 - S(r, 0.18, 0.31)) * max(S(up, 0.63, 0.91), S(t, 0.66, 0.94));
  const cream = 1 - S(up, -0.86, -0.34);
  return C(0xe3a444).lerp(C(0x9c5925), 0.59 * (1 - S(r, 0.18, 0.29)))
    .lerp(C(0xffefcd), cream).lerp(C(0x1c1713), max(ring, solid)).multiplyScalar(grain(p));
}
const spots = (t, a, b, p) => {
  const u = 36 * p.x + 17 * p.y + 11 * abs(p.z);
  const v = 24 * p.y - 19 * p.x + 7 * abs(p.z);
  return C(0xd69943).lerp(C(0xffebcb), 1 - S(a, -0.79, -0.39))
    .lerp(C(0x201a14), S(sin(u * 1.83) * cos(v * 1.39), 0.22, 0.56)).multiplyScalar(grain(p));
};

function tigerStripes(t, a, b, p, angle = 0) {
  const curve = 28*p.x + 2.7*cos(7*p.x + 3*p.y) + 2.4*sin(angle + 2.3*p.x) + 3*p.y;
  const taper = .29 + .47*(1-S(a,-.72,.64));
  const main = S(cos(curve),taper,taper+.19);
  const fork = S(cos(curve+2.1*sin(3.3*p.x + 2*p.y)),.82,.97) *
    S(a,-.52,.02)*(1-S(a,.48,.86));
  return C(0xd98939).lerp(C(0xa65326),.44*S(a,.39,.94))
    .lerp(C(0xffebcf),1-S(a,-.78,-.24))
    .lerp(C(0x30221c),max(main,fork)*S(a,-.87,-.3)).multiplyScalar(grain(p));
}

function tigerSkull(g, head) {
  // Transverse sections from occiput to nose bridge. Interpolate the skin,
  // orbital relief and markings together so the eyelids follow the skull.
  const profile=[[.84,1.03,.15,.17],[.94,1.035,.235,.238],[1.045,1.035,.271,.291],
    [1.145,1.04,.266,.289],[1.23,1.027,.229,.253],[1.304,1.008,.17,.18],
    [1.37,.987,.131,.149],[1.438,.963,.092,.147],[1.493,.946,.030,.082]];
  const sections=Array.from({length:145},(_,i)=>{
    const pos=i/144*(profile.length-1), j=min(floor(pos),profile.length-2), f=pos-j;
    return profile[j].map((v,k)=>{
      const a=profile[max(0,j-1)][k], b=profile[j+1][k], c=profile[min(j+2,profile.length-1)][k];
      return v+.5*f*(b-a+f*(2*a-5*v+4*b-c+f*(3*v-3*b+c-a)));
    });
  });
  const center=.596, angle=1.19;
  const [eyeX,eyeY,h,w]=sections[Math.round(center*144)];
  const eyes=sides.map(s=>g.joint('eye'+s,head,eyeX,eyeY+h*cos(angle),s*w*sin(angle)));
  const inside=(d)=>1-S(d,.84,1.04);
  const eyeUV=(t,phi)=>[(t-center)/.069,(phi-angle-.98*(t-center))/.13];
  const weights=(u,t)=>{
    const phi=u*tau, [ex,ey]=eyeUV(t,min(phi,tau-phi));
    return [head,eyes[phi>PI ? 0 : 1],1-S(hypot(ex,ey),.82,1.78)];
  };
  g.patch(228,144,weights,(u,t)=>{
    const phi=u*tau, a=min(phi,tau-phi), up=cos(phi), side=sin(phi);
    const [x,y,h,w]=sections[Math.round(t*144)], [ex,ey]=eyeUV(t,a);
    const opening=hypot(ex,ey*(1+.48*ex*ex)), ellipse=hypot(ex,ey);
    const socket=Math.exp(-.45*ellipse*ellipse);
    const brow=Math.exp(-.70*ex*ex-((ey+1.16)/.82)**2);
    const cheek=Math.exp(-(((t-.44)/.21)**2+((a-1.68)/.48)**2));
    const relief=-.028*socket+.017*brow+.019*inside(opening)+.026*cheek;
    const whiteBrow=inside(hypot((t-.572)/.116,(a-.92-.9*(t-.572))/.171));
    const whiteCheek=S(a,1.51,1.85)*S(t,.06,.30);
    const bars=t-.155*up+.078*up*up+.019*cos(3.4*a+6*t);
    const forehead=S(cos(45*bars+.71*sin(18*t)),.39,.79)*(1-S(t,.565,.70))*S(up,-.30,.49);
    const sidebars=S(cos(30*(t+.22*a)-1.12*sin(3.7*a)),.42,.84)
      *(1-S(t,.43,.61))*S(a,1.17,1.63)*(1-S(a,2.50,2.89));
    const tear=inside(hypot((t-.643)/.112,(a-1.37-3.1*(t-.643))/.064));
    const orbital=inside(opening*.67);
    const tint=C(0xc68543).lerp(C(0xf1ba78),.57*S(t,.56,.89))
      .lerp(C(0xffebcd),max(whiteCheek,whiteBrow))
      .lerp(C(0x241c18),max(forehead*(1-whiteBrow),sidebars,tear,orbital));
    const iris=hypot(ex*1.55,ey*.65);
    const gaze=C(0xdba64f).lerp(C(0x65472b),S(iris,.47,.87))
      .lerp(C(0x131311),1-S(iris,.26,.40))
      .lerp(C(0xffedc8),inside(hypot((ex-.14)/.109,(ey+.31)/.22)));
    tint.lerp(gaze,inside(opening)).multiplyScalar(.98+.023*cos(t*237+7*sin(a*33)));
    return [x+.42*relief,y+(h+relief)*up,(w+relief)*side,tint];
  });
}

function tigerLeg(t, a, b, p) {
  const band = S(cos(34*t+.95*a+1.35*b+.46*sin(t*17)),.42,.80)
    *S(t,.04,.21)*(1-S(t,.75,.95));
  return C(0xd28a42).lerp(C(0xf2d9b6),.45*t+.29*(1-abs(b)))
    .lerp(C(0x30251e),band).multiplyScalar(grain(p));
}

function leopardHead(g, head, tiger) {
  const jaw = g.joint('jaw', head, 1.142, 0.865);
  if (tiger) tigerSkull(g, head);
  else g.loft(
    [[0.832, 1.042, 0, 0.11, 0.131], [0.941, 1.039, 0, 0.22, 0.221],
      [1.037, 1.032, 0, 0.275, 0.288], [1.163, 1.014, 0, 0.268, 0.263],
      [1.263, 1.002, 0, 0.211, 0.199], [1.343, 0.986, 0, 0.149, 0.143],
      [1.424, 0.965, 0, 0.106, 0.127], [1.477, 0.946, 0, 0.085, 0.102],
      [1.491, 0.942, 0, 0, 0]],
    head, (t, a, b, p) => {
      const cheek = S(t, 0.25, 0.66) * (1 - S(a, -0.43, 0.035));
      const tear = S(t, 0.46, 0.61) * (1 - S(t, 0.66, 0.797)) * (1 - S(abs(a - 0.26), 0.06, 0.25));
      const base = t < .62 ? spots(t, a, b, p) : C(0xd39d49);
      return base.lerp(C(0xffefcf), cheek).lerp(C(0x382318), 0.88 * tear)
        .lerp(C(0x8a542c), 0.37 * S(a, 0.57, 0.91)).multiplyScalar(grain(p));
    }, { seg: 28, steps: 4, hair: -0.006, fuzz: 0.55 },
  );
  g.loft(
    [[1.019, 0.87, 0, 0.075, 0.107], [1.167, 0.818, 0, 0.098, 0.164],
      [1.306, 0.805, 0, 0.076, 0.135], [1.405, 0.804, 0, 0.059, 0.099],
      [1.448, 0.827, 0, 0.023, 0.061], [1.453, 0.83, 0, 0, 0]],
    jaw, (t, a) => C(0xf1d7af).lerp(C(0x391d20), S(a, 0.38, 0.73)),
    { seg: 15, steps: 2, hair: 0.006 },
  );
  g.round(1.319, 0.863, 0, 0.105, 0.018, 0.079, jaw, 0xa75a56, 9);
  g.round(1.336, 0.875, 0, 0.112, 0.03, 0.111, head, 0x3d2020, 9);
  g.loft(
    [[1.454, 0.985, 0, 0.03, 0.072], [1.485, 0.976, 0, 0.042, 0.092],
      [1.506, 0.975, 0, 0.035, 0.074], [1.517, 0.968, 0, 0.021, 0.034],
      [1.52, 0.969, 0, 0, 0]],
    head, (t, a) => C(0x201918).lerp(C(0x76504a), S(a, -0.36, 0.67) * 0.64), { seg: 16, steps: 2 },
  );
  for (const s of sides) {
    const ear = g.joint('ear' + s, head, 1.015, 1.196, s * 0.177);
    g.loft(
      [[1.032, 1.18, s * 0.171, 0.041, 0.061], [1.013, 1.257, s * 0.223, 0.047, 0.094],
        [0.994, 1.33, s * 0.252, 0.031, 0.084], [0.989, 1.373, s * 0.259, 0.022, 0.053],
        [0.981, 1.386, s * 0.263, 0.001, 0.001]],
      ear, (t, a, b) => {
        const rim = max(S(abs(b), 0.67, 0.98), S(t, 0.62, 0.84));
        const inner = C(0x563020).lerp(C(0xdfb076), rim);
        return a < 0 ? inner : C(0x211a18).lerp(C(0xffefcc), 1 - S(abs(t - 0.47), 0.095, 0.21));
      }, { seg: 14, steps: 3, hair: 0.01, fuzz: 0.62, twist: 0.34 * s },
    );
    if (!tiger) eye(g, head, s, 1.305, 1.075, 0.17, 0.046, false, 0xc8b156);
    if (tiger) {
      g.loft([[.994,1.05,s*.21,.032,.027],[1.044,.978,s*.248,.091,.057],
        [1.013,.899,s*.266,.083,.059],[.954,.824,s*.273,.055,.043],[.891,.777,s*.272,.004,.005]],
        head,(t) => C(0xd49a57).lerp(C(0xffebcb),S(t,.17,.60))
          .lerp(C(0x372921),.83*(1-S(abs(t-.44),.026,.081))),{seg:16,steps:8,hair:.014});
    }
    const whiskerPad=tiger ? (t,a,b) => C(0xf4e1c4).lerp(C(0x3e3027),
      S(cos(28*t+2*a)*cos(11*a),.62,.92)*S(abs(b),.25,.75)) : 0xf4dcb7;
    g.round(1.445, 0.919, s * 0.071, 0.067, 0.062, 0.077, head, whiskerPad, tiger ? 36 : 11);
    g.round(1.505, 0.977, s * 0.057, 0.012, 0.016, 0.021, head, 0x110e0d, 7);
    g.stroke([[1.258, 0.898, 0.141 * s], [1.356, 0.859, 0.129 * s],
      [1.42, 0.852, 0.096 * s], [1.482, 0.871, 0.024 * s]],
    [0.002, 0.013, 0.009, 0.002], jaw, 0x241514, 7);
    g.stroke([[1.4, 0.881, 0.091 * s], [1.407, 0.837, 0.083 * s], [1.397, 0.79, 0.075 * s]],
      [0.018, 0.013, 0.001], head, 0xffeccc, 7);
    g.stroke([[1.42, 0.829, 0.077 * s], [1.43, 0.858, 0.067 * s], [1.426, 0.885, 0.064 * s]],
      [0.013, 0.009, 0.001], jaw, 0xf9e6c2, 6);
    for (let i = 0; i < 6; i++) {
      const x = 1.459 - (i % 3) * 0.017, y = 0.908 + floor(i / 3) * 0.015, d = (i - 2.5) * 0.028;
      g.stroke([[x, y, s * 0.141], [x - 0.009, y + d * 0.46, s * 0.205],
        [x - 0.102, y + d - 0.041, s * (0.295 + 0.049 * sin(i * 4))]],
      [0.0029, 0.00098, 0.000084], head, 0xffe3b7, 4, { up: new Vector3(0, 1, 0) });
    }
  }
  g.stroke([[1.511, 0.959, 0], [1.509, 0.917, 0], [1.492, 0.874, 0]], [0.006, 0.004, 0.002], head, 0x271a16, 6);
}

function leopardLimbs(g, spine, tiger) {
  for (const s of sides) for (const sign of sides) {
    const fore = sign > 0, id = sign + ':' + s;
    const x = fore ? 0.555 : -0.551, z = (fore ? 0.206 : 0.214) * s;
    const knee = x + (fore ? -0.16 : 0.187), h = fore ? 0.41 : 0.474;
    const ankle = fore ? 0.572 : -0.599;
    const leg = g.joint('leg' + id, spine, x, 0.791, z);
    const shin = g.joint('shin' + id, leg, knee, h, z);
    const foot = g.joint('foot' + id, shin, ankle, 0.104, z);
    g.loft(
      [[x, 1.016, z * 0.62, 0.057, 0.063], [x + sign * 0.024, 0.808, z * 0.79, fore ? 0.171 : 0.216, 0.147],
        [x + (fore ? -0.057 : 0.1), 0.615, z, fore ? 0.132 : 0.18, 0.115],
        [knee, h, z, 0.091, 0.085], [ankle - (fore ? 0.049 : 0.109), 0.229, z, 0.062, 0.063],
        [ankle - 0.011, 0.113, z, 0.057, 0.057], [ankle, 0.066, z, 0.045, 0.044]],
      t => t < 0.31 ? mix(spine, leg, t, 0.016, 0.304) :
        t < 0.72 ? mix(leg, shin, t, 0.347, 0.642) : mix(shin, foot, t, 0.742, 0.944),
      tiger ? tigerLeg : spots,
      { seg: tiger ? 20 : 13, steps: tiger ? 8 : 3, hair: -0.009, fuzz: 0.39 },
    );
    const pad = 0xd29958;
    const width = tiger && fore ? 1.20 : 1;
    g.round(ankle + 0.031, 0.063, z, 0.106, 0.063, 0.094*width, foot, pad, 9);
    for (let i = 0; i < 4; i++) {
      const u = i - 1.5;
      const toeX = ankle + 0.122 - 0.014 * u * u, toeZ = z + u * 0.041*width;
      g.round(toeX, 0.042, toeZ, 0.058, 0.042, 0.032*width,
        foot, 0xdca75c, 6);
      if (fore) g.stroke([[toeX + 0.044, 0.046, toeZ], [toeX + 0.059, 0.037, toeZ],
        [toeX + 0.066, 0.013, toeZ]], [0.009, 0.006, 0.0004], foot, 0x6a5240, 5, { steps: 1 });
    }
  }
}

function bigCat(author, tiger) {
  const g = leopardFrame(author, tiger);
  const spine = g.joint('spine', null, 0, 0.8), neck = g.joint('neck', spine, 0.448, 0.858);
  const head = g.joint('head', neck, 1.065, 1.033);
  const bind = (t, q) => {
    const x = q[0] / g.lengthScale;
    return x < 0.865 ? mix(spine, neck, x, 0.307, 0.814) : mix(neck, head, x, 0.866, 1.109);
  };
  g.loft(
    [[-0.892, 0.834, 0, 0, 0], [-0.795, 0.807, 0, 0.24, 0.208],
      [-0.587, 0.804, 0, 0.322, 0.305], [-0.386, 0.809, 0, 0.294, 0.278],
      [-0.14, 0.817, 0, 0.29, 0.269], [0.106, 0.78, 0, 0.346, 0.324],
      [0.387, 0.797, 0, 0.371, 0.33], [0.582, 0.828, 0, 0.353, 0.309],
      [0.755, 0.898, 0, 0.288, 0.246], [0.929, 0.994, 0, 0.234, 0.203],
      [1.082, 1.04, 0, 0.15, 0.18]],
    bind, tiger ? tigerStripes : rosettes, { seg: 44, steps: tiger ? 10 : 6, hair: -0.011, fuzz: 0.17 },
  );
  leopardHead(g, head, tiger);
  leopardLimbs(g, spine, tiger);
  const tail = g.joint('tail', spine, -0.768, 0.914);
  const mid = g.joint('mid', tail, -1.201, 0.594);
  const tip = g.joint('tip', mid, -1.547, 0.329);
  const end = g.joint('end', tip, -1.806, 0.274);
  const bones = [tail, mid, tip, end];
  const path = [[-0.748, 0.928, 0, 0.071], [-0.915, 0.863, 0, 0.068], [-1.112, 0.663, 0.016, 0.062],
      [-1.304, 0.475, 0.034, 0.06], [-1.544, 0.334, 0.049, 0.059], [-1.811, 0.275, 0.092, 0.056],
      [-2.034, 0.3, 0.163, 0.054], [-2.169, 0.429, 0.19, 0.046], [-2.208, 0.553, 0.18, 0]];
  g.loft(path.map(([x, y, z, r]) => [x, y, z, r, r]), t => chain(bones, min(1, t * 1.34)),
    (t, a, b, p) => {
      const bars = S(sin(71 * t + 2.14 * b * (1 - S(t, 0.34, 0.73))), -0.27, 0.35);
      return C(0xdba14e).lerp(C(0xffedcd), S(t, 0.43, 0.82)).lerp(C(0x211a18), max(bars, S(t, 0.92, 1)));
    }, { seg: 13, steps: 6, hair: 0.009, fuzz: 0.74 },
  );
}

export const leopard = author => bigCat(author, false);
export const tiger = author => bigCat(author, true);

// Re-time support for real travel, including the extra airborne part of a gallop.
function leopardPose({ joints: j, t, phase, speed, alert, feed, strike = 0, stride, placeFeet }, scale = .71875) {
  const move = S(speed, 0.014, 0.81), run = S(speed, 1.8, 5.8);
  const stretch = 1 + 1.54 * S(speed, 0.95, 3.58);
  const contact = 0.61 - 0.16 * run, stance = contact / stretch;
  const eating = feed * (1 - move) * (1 - alert) * (1 - strike);
  const low = S(0.5 + 0.5 * cos(1.64 * t + sin(0.67 * t)), 0.06, 0.72) * eating;
  const jump = max(0, cos(2 * phase - 4.51)) ** 2 * run;
  const lift = scale * (0.143 * jump + 0.112 * strike);
  const dip = scale * move * (0.061 + 0.012 * cos(2 * phase));
  const body = j.spine, breathe = sin(2.05 * t + 0.22 * cos(t));
  body.position.y = scale * (0.8 + 0.0056 * breathe) + lift - dip;
  body.scale.z = 1 + 0.015 * breathe;
  body.rotation.z = 0.094 * run * sin(phase - 1.84) + 0.097 * strike;
  body.rotation.x = move * (1 - run) * 0.037 * sin(phase);
  for (const sign of sides) for (const s of sides) {
    const suffix = sign + ':' + s;
    const leg = j['leg' + suffix], shin = j['shin' + suffix], foot = j['foot' + suffix];
    const diagonal = (s * sign < 0 ? 0.5 : 0) + 0.087 * sign;
    const gallop = (sign > 0 ? 0 : 0.5) + s * 0.049;
    const u = (phase / tau + 2 - lerp(diagonal, gallop, run)) % 1;
    const progress = u < stance ? u * stretch : contact + (1 - contact) * (u - stance) / (1 - stance);
    const reach = dip + body.rotation.x * leg.position.z - body.rotation.z * leg.position.x;
    placeFeet('pig', body, leg, shin, foot, progress * tau, move, run, stride, reach, sign);
    foot.rotation.z -= body.rotation.z;
    foot.rotation.x = -body.rotation.x;
    if (sign > 0) {
      leg.rotation.z = lerp(leg.rotation.z, 1.012 + 0.13 * s, strike);
      shin.rotation.z = lerp(shin.rotation.z, 0.068, strike);
      foot.rotation.z = lerp(foot.rotation.z, -0.946, strike);
    } else leg.rotation.z -= 0.37 * strike;
  }
  j.neck.rotation.z = -0.847 * low + 0.136 * alert - 0.231 * run - 0.227 * strike;
  j.neck.rotation.y = (0.042 + 0.106 * eating) * sin(t * 2.71);
  j.head.rotation.z = -0.14 * low + 0.027 * cos(1.87 * t) - 0.05 * run * sin(phase) - 0.14 * strike;
  j.head.rotation.y = (0.11 + 0.144 * alert) * cos(t * 1.86 + sin(t)) * (1 - 0.79 * run) * (1 - strike);
  j.jaw.rotation.z = -0.135 * low * (0.5 + 0.5 * cos(9.41 * t)) - 0.047 * run - 0.52 * gape(j, strike);
  for (const s of sides) {
    const flick = max(0, sin(3.24 * t + s * 2.18 + sin(t))) ** 17;
    j['ear' + s].rotation.z = 0.37 * run + 0.25 * strike - 0.11 * alert + 0.094 * flick;
    j['ear' + s].rotation.y = s * (0.072 * sin(1.16 * t) + 0.26 * flick - 0.085 * alert);
  }
  blink(j, t, alert, false);
  j.tail.rotation.y = 0.183 * sin(1.08 * t) + 0.106 * move * sin(phase);
  j.tail.rotation.z = -0.438 * run - 0.17 * alert + 0.052 * cos(1.91 * t);
  j.mid.rotation.y = 0.19 * sin(1.08 * t - 0.74) + 0.132 * move * sin(phase - 0.68);
  j.mid.rotation.z = 0.095 * run * cos(phase - 0.57);
  j.tip.rotation.y = 0.27 * sin(1.08 * t - 1.55) + 0.117 * move * sin(phase - 1.13);
  j.tip.rotation.z = -0.123 * cos(2.09 * t) - 0.2 * alert;
  j.end.rotation.y = 0.28 * sin(1.08 * t - 2.3) + 0.29 * sin(3 * t + 1.4);
  j.end.rotation.z = -0.13 * cos(2.16 * t - 0.58);
  return lift;
}

// Broad scutes on the back and two converging crests along the tail.
// Both follow the skin's joint interpolation, including at the tail hinge.
function scaleCoat(t, up, side, p, angle) {
  const checker = cos(20 * PI * t) * cos(angle * 9);
  const blotch = 0.49 + 0.26 * cos(p.x * 9 + p.z * 8) + 0.21 * sin(p.z * 18 - p.x * 15);
  return C(0x353d29).lerp(C(0x888958), blotch).lerp(C(0xc5ac77), 1 - S(up, -0.85, -0.06))
    .multiplyScalar((0.93 + 0.15 * checker) * grain(p));
}
function ridge(g, bone, x, y, z, length, h, width, angle, seed) {
  const side = Math.sin(angle), up = Math.cos(angle);
  const row = (t, r) => [x + t * length, y - 0.005 + r * h * up * 0.46, z + side * r * h * 0.46,
    r * h * 0.63, width * Math.sqrt(r)];
  g.loft([row(-0.65, 0.02), row(-0.31, 1), row(0.08, 0.76), row(0.48, 0.066)], bone,
    (t, a, b) => C(0x333727).lerp(C(0x969363), 0.78 * S(a, -0.37, 1))
      .multiplyScalar(0.91 + 0.13 * cos(seed) + 0.08 * t),
    { seg: 6, steps: 1, up: new Vector3(0, -side, up) });
}
function crocBody(g, spine, neck) {
  const back = t => {
    const fullness = 1 - 0.24 * Math.cos(t * tau) + 0.022 * sin(t * 4 * PI);
    return [-0.94 + 1.87 * t, 0.232 + 0.034 * t * t, 0, 0.156 * fullness, 0.273 * fullness];
  };
  const bind = t => mix(spine, neck, t, 0.777, 1);
  g.loft(Array.from({ length: 13 }, (_, i) => back(i / 12)), bind, scaleCoat, { seg: 32, steps: 4 });
  g.round(-0.83, 0.224, 0, 0.165, 0.157, 0.222, spine, scaleCoat, 12);
  for (let i = 0; i < 13; i++) {
    const u = (i + 0.53) / 13;
    const [x, y, , h, w] = back(u);
    for (const s of sides) for (let k = 0; k < 3; k++) {
      const angle = (0.17 + k * 0.318) * s;
      ridge(g, () => bind(u), x, y + h * cos(angle), w * sin(angle), 0.156, 0.048 - 0.008 * k,
        w * 0.173, angle, i * 2.7 + k * 1.45);
    }
  }
  const section = t => {
    const weight = (1 - t) ** 0.78;
    return [-0.832 - 1.609 * t, 0.059 + weight * 0.161, 0, weight * 0.145, weight * weight * 0.218];
  };
  const bones = [spine];
  for (let i = 1; i < 7; i++) {
    const [x, y] = section((i - 1) / 6);
    bones.push(g.joint(i === 1 ? 'tail' : 'tail' + i, bones[i - 1], x, y));
  }
  const tailBind = t => chain(bones, min(1, t + 0.079));
  g.loft(Array.from({ length: 13 }, (_, i) => section(i / 12)), tailBind,
    (t, a, b, p, angle) => scaleCoat(t, -a, b, p, angle)
      .lerp(C(0x262d21), 0.76 * S(sin(48 * t + a * 0.71), 0.03, 0.84)),
    { seg: 19, steps: 4 },
  );
  for (let i = 0; i < 19; i++) {
    const u = (i + 0.61) / 19, [x, y, , h, w] = section(u);
    for (const s of sides) {
      if (i > 11 && s < 0) continue;
      const a = s * 0.71 * (1 - S(u, 0.18, 0.68));
      ridge(g, () => tailBind(u), x, y + h * cos(a), w * sin(a), 0.093,
        0.068 * (1 - u ** 3), 0.032 * (1 - u) + 0.005, a, i + s);
    }
  }
}

function crocHead(g, head) {
  const jaw = g.joint('jaw', head, 0.901, 0.257);
  const width = t => 0.107 + 0.143 * (1 - S(t, 0.04, 0.75)) + 0.023 * S(t, 0.76, 0.93) - 0.124 * S(t, 0.919, 1);
  const seam = t => 0.258 + 0.024 * t + 0.009 * sin(t * 16.8);
  const skull = Array.from({ length: 15 }, (_, i) => {
    const t = i / 14, top = 0.05 + 0.046 * (1 - S(t, 0.26, 0.63)) + 0.013 * S(t, 0.65, 0.91);
    return [0.772 + t, seam(t) + top * 0.69, 0, top, width(t)];
  });
  const chin = skull.map(([x, , , , w], i) => [x - 0.009, seam(i / 14) - 0.056, 0, 0.058, w * 0.928]);
  g.loft(skull, head, (t, a, b, p, angle) => scaleCoat(t, a, b, p, angle)
    .lerp(C(0x461e1b), 1 - S(a, -0.97, -0.61)), { seg: 20, steps: 2 });
  g.loft(chin, jaw, (t, a, b, p) => C(0xbdac73).lerp(C(0x9b7650), S(a, -0.61, 0.41))
    .lerp(C(0xa66656), S(a, 0.23, 0.76)).multiplyScalar(grain(p)), { seg: 16, steps: 2 });
  g.round(1.303, 0.259, 0, 0.31, 0.025, 0.089, jaw, 0x9b6050, 10);
  for (const s of sides) {
    // Raised sockets and nostrils stay above the surface when submerged.
    g.loft([[0.806, 0.344, 0.119 * s, 0.037, 0.069], [0.932, 0.386, 0.148 * s, 0.073, 0.081],
      [1.036, 0.404, 0.149 * s, 0.071, 0.068], [1.096, 0.38, 0.132 * s, 0.041, 0.063],
      [1.219, 0.35, 0.104 * s, 0.029, 0.044], [1.378, 0.331, 0.067 * s, 0.007, 0.025]],
    head, scaleCoat, { seg: 13, steps: 3 });
    eye(g, head, s, 1.035, 0.429, 0.208, 0.041, true, 0xe5c542);
    g.round(1.681, 0.381, s * 0.053, 0.05, 0.031, 0.039, head, 0x636741, 9);
    g.round(1.694, 0.406, s * 0.053, 0.019, 0.008, 0.011, head, 0x181b12, 7);
    for (const lower of [false, true]) {
      const joint = lower ? jaw : head, dir = lower ? 1 : -1;
      const rim = [];
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        rim.push([0.77 + t, seam(t) - dir * 0.023, s * width(t) * (lower ? 0.857 : 0.936)]);
      }
      g.stroke(rim, 0.017, joint, lower ? 0x907342 : 0x535434, 5, { steps: 1 });
      // Offset lower and upper tooth rows; every fourth tooth is enlarged.
      for (let i = 0; i < 13; i++) {
        const t = 0.268 + 0.0534 * i + (lower ? 0.027 : 0);
        const x = 0.77 + t, y = seam(t) - dir * 0.033;
        const z = s * width(t) * (lower ? 0.882 : 0.954);
        const large = (i + (lower ? 3 : 0)) % 4 === 0;
        const h = large ? 0.104 : 0.059 + 0.013 * sin(4.78 * i);
        const r = large ? 0.017 : 0.011;
        g.stroke([[x, y, z], [x + 0.001, y + dir * h * 0.55, z + 0.003 * s],
          [x - 0.009, y + dir * h, z - s * 0.005]], [r, r * 0.57, 0.0003], joint,
        (u) => C(0x9a8050).lerp(C(0xfff2ce), S(u, 0, 0.73)), 6, { steps: 1 });
      }
    }
  }
}

function crocLimbs(g, spine) {
  for (const s of sides) for (const sign of sides) {
    const fore = sign === 1, key = sign + ':' + s;
    const x = fore ? 0.576 : -0.574;
    const leg = g.joint('leg' + key, spine, x, 0.216, 0.181 * s);
    const shin = g.joint('shin' + key, leg, x - sign * 0.167, 0.151, 0.431 * s);
    const foot = g.joint('foot' + key, shin, x + 0.039, 0.05, 0.492 * s);
    g.loft(
      [[x, 0.226, 0.147 * s, 0.096, 0.087], [x - sign * 0.066, 0.198, 0.307 * s, 0.104, 0.099],
        [x - sign * 0.167, 0.151, 0.431 * s, 0.071, 0.073], [x - sign * 0.056, 0.087, 0.468 * s, 0.062, 0.067],
        [x + 0.039, 0.05, 0.492 * s, 0.046, 0.049], [x + 0.087, 0.035, 0.51 * s, 0.018, 0.026]],
      t => t < 0.48 ? mix(leg, shin, t, 0.25, 0.48) : mix(shin, foot, t, 0.57, 0.906),
      scaleCoat, { seg: 12, steps: 3, up: new Vector3(0, 1, 0) },
    );
    g.round(x + 0.086, 0.033, s * 0.517, 0.078, 0.033, 0.065, foot, 0x555536, 8);
    const count = fore ? 5 : 4;
    for (let i = 0; i < count; i++) {
      const a = i / (count - 1), angle = -0.47 + a * 1.41;
      const length = 0.143 + 0.047 * sin(PI * a);
      const dx = cos(angle) * length, dz = sin(angle) * length;
      const origin = x + 0.082;
      g.stroke([[origin, 0.035, s * (0.467 + 0.092 * a)],
        [origin + 0.58 * dx, 0.024, s * (0.51 + 0.61 * dz)],
        [origin + dx, 0.022, s * (0.51 + dz)], [origin + dx * 1.13, 0.004, s * (0.51 + dz * 1.09)]],
      [0.019, 0.016, 0.009, 0.0007], foot, t => C(t > 0.69 ? 0x30291b : 0x726b41), 5, { steps: 1 });
    }
  }
}

export function croc(g) {
  const spine = g.joint('spine', null, 0, 0.234);
  const neck = g.joint('neck', spine, 0.517, 0.249);
  const head = g.joint('head', neck, 0.793, 0.282);
  crocBody(g, spine, neck);
  crocHead(g, head);
  crocLimbs(g, spine);
}

function crocPose({ joints: j, t, phase, speed, alert, feed, strike = 0, swim = 0 }) {
  const move = S(speed, 0.015, 0.53), run = S(speed, 0.89, 3.54);
  const pulse = gape(j, strike), nod = feed * (1 - swim) * (1 - move) * (1 - alert);
  const chomp = 0.5 + 0.5 * cos(5.7 * t + 0.44 * sin(3 * t));
  const sway = sin(phase) * move, breathe = sin(1.94 * t);
  j.spine.position.y = 0.234 + 0.021 * run * (1 - swim) + 0.007 * breathe * swim;
  j.spine.scale.z = 1 + 0.011 * breathe;
  j.spine.rotation.y = (0.119 - 0.061 * swim) * sway * (1 - strike);
  j.spine.rotation.x = 0.037 * sway * (1 - swim);
  j.neck.rotation.y = -0.124 * sway + 0.052 * sin(1.42 * t) * (1 - strike);
  j.neck.rotation.z = 0.11 * alert + 0.124 * pulse - 0.091 * nod;
  j.head.rotation.z = 0.28 * pulse - 0.046 * strike - 0.031 * nod * chomp;
  j.head.rotation.y = 0.056 * sin(1.36 * t + 0.64) * (1 - strike);
  j.jaw.rotation.z = -0.564 * pulse - 0.052 * nod * chomp;
  blink(j, t, alert, true);
  for (let n = 1; n <= 6; n++) {
    const tail = j[n === 1 ? 'tail' : 'tail' + n];
    const wave = sin(phase - 0.66 * n) * move;
    tail.rotation.y = (0.093 + 0.026 * n + 0.128 * swim) * wave
      + (0.019 + 0.05 * swim) * sin(1.68 * t - 0.72 * n) - 0.093 * pulse;
    tail.rotation.z = (n === 1 ? -0.094 * swim : 0) + 0.012 * swim * sin(2.4 * t - n);
  }
  for (const sign of sides) for (const s of sides) {
    const suffix = sign + ':' + s;
    const leg = j['leg' + suffix], shin = j['shin' + suffix], foot = j['foot' + suffix];
    const swing = phase + (s * sign < 0 ? PI : 0);
    const pace = cos(swing) * move, lift = max(0, -sin(swing)) * move;
    // The elbows splay while walking. In water the entire limb swings
    // behind the shoulder, the lower leg folds and the toes trail the body.
    leg.rotation.y = s * lerp(0.59 * pace, -1.01 + 0.148 * pace, swim);
    leg.rotation.x = -s * lerp(0.264 * lift, 0.38 + 0.083 * pace, swim);
    shin.rotation.y = s * lerp(-0.257 * pace, sign > 0 ? -0.718 : -0.314, swim);
    shin.rotation.x = s * 0.122 * lift * (1 - swim);
    foot.rotation.y = -leg.rotation.y - shin.rotation.y - 2.36 * swim * s;
    foot.rotation.x = -leg.rotation.x - shin.rotation.x;
  }
  return 0;
}

export const predatorMotion = {
  leopard: { stride: 1.16, pose: leopardPose },
  tiger: { stride: 1.32, pose: state => leopardPose(state,.86) },
  croc: { stride: 0.79, pose: crocPose },
};
