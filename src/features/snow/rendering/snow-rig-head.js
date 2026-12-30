import * as T from 'three';
import { skullPoint } from '../../player/rendering/walker-head.js';

const { PI, sin, cos, exp, abs, max, sqrt } = Math;
const { lerp, smoothstep } = T.MathUtils;
const ivory = 0xecece3, ink = 0x0e1a29, rubber = 0x27354a, steel = 0x7893a6;
const flame = 0xff4b22, sun = 0xffb83d;
const H = .615, Z = .025;

function face({ vertex, join }, head) {
  // Reuse the village visitor's sculpted cheeks, jaw and nose without the
  // crown, hair and eyes concealed under the helmet and opaque visor.
  const skin = new T.Color(0xe3a477), lip = new T.Color(0xb55744);
  const warm = new T.Color(0xdd7957), beard = new T.Color(0x765746);
  const tint = new T.Color();
  const gaussian = (x, r) => exp(-(x * x) / (r * r));
  const steps = 64, rows = 52;
  for (let j = 0; j <= rows; j++) {
    const v = lerp(1242, 405, j / rows);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps * 2 - 1;
      const a = Math.sign(t) * (abs(t) < .72 ? Math.asin(abs(t) / .72) : PI * (.5 + (abs(t) - .72) / .56));
      const p = skullPoint(a, v), x = abs(p.x), front = smoothstep(cos(a), 0, .38);
      const cold = gaussian(v - 741, 108) * (.6 * gaussian(x - .041, .022) + .7 * gaussian(x, .013));
      const mouth = v - 957 - 4 * sin(x * 218) + 3 * smoothstep(x, .014, .022);
      const width = 1 - smoothstep(x, .016, .025);
      const stubble = smoothstep(v + 260 * smoothstep(x, .022, .06), 997, 1165);
      tint.copy(skin).lerp(warm, cold * front).lerp(beard, stubble * .32);
      tint.lerp(lip, front * width * gaussian(mouth, 41));
      const nostril = .85 * gaussian(v - 799, 18) * gaussian(x - .0115, .0041);
      const ao = .9 - front * (.59 * width * gaussian(mouth, 11) + nostril);
      vertex(head, tint, 1.025 * p.x, H + p.y - 1.543, Z + p.z, ao);
    }
  }
  join(steps, rows + 1, 1);
}

function helmet({ shell, oval, cord, ribbon }, head) {
  const dome = [
    [.001,.088,.103], [.009,.103,.118], [.02,.107,.123],
    [.046,.109,.126], [.078,.11,.127], [.107,.108,.124],
    [.131,.101,.117], [.156,.088,.104], [.179,.068,.084],
    [.194,.046,.059], [.203,.025,.035], [.206,0,0],
  ];
  function lift(y, f) {
    return (.018 * (f + 1) + .072 * max(0, f) ** 1.6) * (1 - y / .206);
  }
  shell(head, ivory, dome.map(([h,w,d]) => [H+h,w,d,-.01]), {
    z: Z, n: 44, mat: 1,
    warp(p, s, f, a, j) {
      p.y += lift(p.y - H, f);
      if (j < 2) p.color = ink;
      if (j === 2) p.color = steel;
      if (j > 5 && f < -.42 && abs(s) > .5) p.color = 0xc5d2d6;
    },
  });
  for (const side of [-1,1]) {
    // Crown channels for air inlets with a contrasting raised lip.
    for (const [a, b] of [[.34, .31],[.73,.72],[2.68,2.56],[2.34,2.23]]) {
      const route = [];
      for (let i = 6; i <= 9; i++) {
        const angle = side * lerp(a,b,(i-6)/3), f = cos(angle);
        const [h,w,d] = dome[i];
        route.push([sin(angle)*w, H+h+lift(h,f), Z-.01+f*d]);
      }
      cord(head, steel, route, .006, 1);
      cord(head, ink, route.map(([x,y,z]) => [x+.001*side,y+.002,z+.002*Math.sign(cos(a))]), .0044, 1);
    }
    oval(head, ink, side*.086,H+.008,Z-.011,.017,.055,.053,0,18,9);
    oval(head, rubber, side*.096,H+.003,Z-.012,.012,.041,.046,0,16,9);
    oval(head, steel, side*.106,H+.012,Z-.019,.004,.012,.012,1);
    oval(head, ink, side*.109,H+.012,Z-.019,.003,.008,.008,1);
    // Anatomical straps run in front of each ear, under the jaw.
    cord(head, ink, [[side*.087,H+.015,Z+.029],[side*.074,H-.019,Z+.034],
      [side*.037,H-.055,Z+.052],[0,H-.062,Z+.052]], .0062, 1);
    cord(head, ink, [[side*.081,H+.021,Z-.029],[side*.074,H-.024,Z-.018],[side*.048,H-.046,Z+.038]],.005,1);
    oval(head, flame, side*.055,H-.04,Z+.04,.011,.006,.009,1);
    const strap = [];
    for (let i = 0; i <= 15; i++) {
      const t = side * lerp(1.22,PI,i/15);
      strap.push([sin(t)*.114, H+.064+.014*cos(t), Z-.01+cos(t)*.134, 0,.019,0]);
    }
    ribbon(head,ink,strap,0,side<0);
    ribbon(head,flame,strap.map(([x,y,z]) => [1.009*x,y+.009,Z+1.012*(z-Z),0,.003,0]),0,side<0);
    oval(head, rubber, side*.113,H+.065,Z+.008,.006,.023,.025,1);
    for (let k = 0; k < 3; k++) {
      const z = Z+.008+.01*(k-1);
      cord(head, k === 1 ? sun : ivory, [[side*.12,H+.056,z+.008],[side*.12,H+.074,z]],.0026,1);
    }
  }
  // Rear retention tab, loop and size adjuster show above the jacket collar.
  ribbon(head,rubber,[[0,H+.015,Z-.14,.014],[0,H+.057,Z-.15,.015],[0,H+.099,Z-.139,.013]],1,true);
  oval(head, ink,0,H+.031,Z-.146,.024,.022,.007,1);
  oval(head, steel,0,H+.031,Z-.151,.017,.016,.006,1);
  oval(head, flame,0,H+.031,Z-.155,.012,.012,.004,1);
}

function goggles({ vertex, join, cord }, head) {
  // Cylindrical wrap with a toric vertical section, rounded ends and a
  // cutout over the nose. The gasket and lens share their outline.
  function lens(u, v, layer = 0) {
    const a = 1.32 * u, corner = sqrt(max(0, 1 - abs(u) ** 9));
    const bridge = .024 * exp(-u*u*38);
    const height = lerp(-.044 + bridge, .044, v) * corner;
    return [
      (.106 + layer) * sin(a),
      H + .063 + .004 * u * u + height,
      Z + (.134 + layer) * cos(a) - height * height * 4.4,
    ];
  }
  const light = new T.Color(0xaaf7ff), deep = new T.Color(0x043075);
  const dusk = new T.Color(0x67539a), tint = new T.Color();
  const n = 44, m = 15;
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
    const u = 2*i/n - 1, v = j/m;
    const horizon = .44 - .3*u*u + .061*sin(13*u) + .024*sin(27*u);
    const h = smoothstep(v, horizon, horizon+.069);
    tint.copy(deep).lerp(light,.19 + .77*h).lerp(dusk,smoothstep(v,.58,1)*.94);
    vertex(head,tint,...lens(u,v),.93+.13*cos(PI*u));
  }
  join(n,m+1,2);
  for (const v of [0,1]) {
    const gasket = [], edge = [];
    for (let i = 0; i <= 28; i++) {
      const u = 2*i/28 - 1;
      gasket.push(lens(u,v,-.009));
      edge.push(lens(u,v,.0004));
    }
    cord(head,ink,gasket,.012,1,8);
    cord(head,rubber,edge,.0036,1,7);
  }
  for (const s of [-1,1]) {
    cord(head,steel,[.52,.65,.79,.85].map(u => lens(u*s,.89,.0009)),.0013,2);
  }
}

export function snowHead(parts) {
  const head = parts.bone('头部 · 雪镜与头盔', 0, H, Z);
  face(parts, head);
  helmet(parts, head);
  goggles(parts, head);
  return head;
}
