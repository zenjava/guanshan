// 两种有蹄类共享截面建模和步态解算，肩高、骨长、头角与毛色分别制作。
// 长度单位为米，动物朝 +X。所有细节随同一张蒙皮运动。
import * as T from 'three';

const { PI, sin, cos, acos, atan2, hypot, abs, max, floor } = Math;
const { smoothstep: S, clamp } = T.MathUtils;
const tau = 2 * PI, sides = [-1, 1];
const V = (...v) => new T.Vector3(...v);
const C = n => new T.Color(n);
const mix = (a, b, t) => a + (b - a) * t;
const bridge = (a, b, f, lo, hi) => [a, b, S(f, lo, hi)];

const stag = {
  height: .724, stride: 1.19, neck: [.359, .738], skull: [.615, 1.184],
  // 髋或肩、膝、踝（各自的 X、Y），最后是腿离脊柱的侧向距离。
  rear: [-.332, .727, -.189, .432, -.355, .078, .116],
  front: [.317, .715, .212, .406, .344, .078, .106],
  chest: 0x95502d, dark: 0x48281d, leg: 0x8d5737, cream: 0xf2dfbb,
};
const buck = {
  height: .625, stride: 1.02, neck: [.301, .645], skull: [.526, .975],
  rear: [-.297, .639, -.166, .389, -.324, .073, .127],
  front: [.263, .62, .166, .345, .282, .073, .112],
  chest: 0x897058, dark: 0x302621, leg: 0x514033, cream: 0xe0ceb0,
};

// 鹿斑直接染入截面顶点。按斑列错开，越靠腹部越稀，左右两侧略有差别。
function rosettes(x, angle, sign) {
  const row = Math.round((angle - .59) / .355);
  if (row < 0 || row > 4 || x < -.473 || x > .352) return 0;
  const step = .094 + row * .008, u = x + .029 * (row % 2) + .012 * sign;
  const col = Math.round(u / step);
  const phase = row * 23.73 + col * 8.65 + sign * 2.63;
  if (row > 1 && sin(phase * .71) > .76) return 0;
  const dx = (u - step * col - .009 * sin(phase)) / (.032 + .005 * sin(phase * 5));
  const dy = (angle - .59 - row * .355 - .06 * cos(phase)) / (.126 + .023 * cos(phase * 2));
  return 1 - S(dx * dx + dy * dy, .013, 1.85);
}

function torso(g, d, spine) {
  const spotted = d === stag;
  const silhouette = spotted ? [
    [-.574,.724,0,.005,.004],[-.549,.738,0,.112,.115],[-.5,.752,0,.179,.156],
    [-.427,.757,0,.212,.18],[-.321,.752,0,.227,.186],[-.205,.743,0,.21,.169],
    [-.098,.726,0,.211,.172],[.024,.723,0,.225,.19],[.146,.728,0,.24,.198],
    [.242,.737,0,.251,.19],[.319,.731,0,.255,.17],[.398,.721,0,.218,.143],
    [.464,.712,0,.137,.108],[.493,.726,0,.003,.003],
  ] : [
    [-.536,.627,0,.006,.003],[-.498,.639,0,.153,.133],[-.403,.646,0,.216,.186],
    [-.303,.642,0,.223,.192],[-.191,.627,0,.226,.184],[-.071,.622,0,.239,.201],
    [.083,.626,0,.248,.212],[.201,.639,0,.257,.206],[.279,.646,0,.259,.19],
    [.376,.625,0,.209,.161],[.454,.609,0,.132,.116],[.476,.621,0,.004,.002],
  ];
  g.loft(silhouette, spine, (t, a, s, p) => {
    const flank = S(a, -.58, .74);
    const c = C(d.chest).lerp(C(spotted ? 0xc27840 : 0xb39c7c), 1 - flank);
    // 浅色腹线、深色背鬃。鹿尾白镜上缘为一圈深色马蹄形。
    const belly = 1 - S(a + .055 * sin(13 * p.x), -.753, -.51);
    c.lerp(C(d.cream), belly * .89);
    c.lerp(C(d.dark), S(a, spotted ? .946 : .886, .997) * .88);
    if (spotted) {
      const border = p.x + .472 - .097 * max(0, -a) + .052 * a;
      c.lerp(C(0x42241b), 1 - S(abs(border), .008, .049));
      c.lerp(C(0xffeed2), 1 - S(border, -.044, -.011));
      const fleck = rosettes(p.x, acos(clamp(a, -1, 1)), Math.sign(s));
      c.lerp(C(0xffefcc), .98 * fleck);
    } else {
      const sash = S(p.x, .153, .251) * (1 - S(p.x, .316, .409));
      c.lerp(C(0x453327), sash * .61 * S(a, -.73, -.19));
      c.lerp(C(0xccb698), .56 * S(a, -.32, .23) * (1 - S(p.x, -.22, .14)));
    }
    return c.multiplyScalar(.99 + .072 * sin(p.y * 108 + p.x * 43) * cos(p.z * 151));
  }, {
    seg: spotted ? 44 : 28, steps: spotted ? 5 : 4, fuzz: spotted ? .32 : .62,
    hair: (t, a) => -(spotted ? .013 : .026) * (1 + 1.31 * S(a, .73, 1)),
  });

  const x = spotted ? -.508 : -.47, y = d.height + .081;
  const tail = g.joint('tail', spine, x, y);
  g.loft(spotted ? [
    [x,y,0,.014,.014],[x-.052,y-.023,0,.039,.045],[x-.084,y-.081,0,.041,.052],
    [x-.091,y-.132,0,.026,.034],[x-.094,y-.166,0,0,0],
  ] : [
    [x,y,0,.016,.021],[x-.057,y+.038,0,.046,.043],[x-.111,y+.061,0,.04,.041],
    [x-.164,y+.071,0,.023,.026],[x-.192,y+.059,0,0,0],
  ], tail, (t, a) => C(d.dark).lerp(C(d.cream), S(a, -.32, .68) * (spotted ? 1 : .32)),
  { seg: 13, steps: 2, hair: spotted ? .017 : .036 });
}

function legs(g, d, spine) {
  const deer = d === stag;
  for (const sign of sides) for (const s of sides) {
    const front = sign > 0, k = sign + ':' + s;
    const [x, y, kx, ky, fx, fy, spread] = front ? d.front : d.rear;
    const z = spread * s;
    const leg = g.joint('leg' + k, spine, x, y, z);
    const shin = g.joint('shin' + k, leg, kx, ky, z);
    const foot = g.joint('foot' + k, shin, fx, fy, z);
    const hock = mix(kx, fx, .42) + (front ? .019 : -.064);
    // 从肩胛、肘或股肌过渡到膝与飞节。关节以外的小腿保持挺直。
    g.loft([
      [x-.041,y+.153,.77*z,.025,.029],
      [x-.038,y+.066,.82*z,front ? .113 : .146,front ? .062 : .081],
      [x,y-.052,.91*z,front ? .093 : .147,front ? .068 : .094],
      [mix(x,kx,.57),mix(y,ky,.57),z,front ? .064 : .106,front ? .052 : .074],
      [kx,ky,z,front ? .047 : .061,front ? .038 : .052],
      [mix(kx,hock,.68),mix(ky,fy,.271),z,front ? .036 : .054,.034],
      [hock,mix(ky,fy,.42),z,.037,.032],
      [mix(hock,fx,.73),fy+.055,z,.024,.021],
      [fx-.006,fy+.012,z,.029,.028],
      [fx+.012,fy-.026,z,.025,.024],
      [fx+.016,.028,z,.004,.005],
    ], (t, p) => {
      if (p[1] > y-.055) return bridge(leg, spine, p[1], y-.06, y+.129);
      if (p[1] > ky-.077) return bridge(shin, leg, p[1], ky-.076, ky+.082);
      return bridge(foot, shin, p[1], fy-.028, fy+.062);
    }, (t, a, b, p) => {
      const tint = C(d.leg).lerp(C(d.chest), S(p.y, ky-.01, y+.04));
      if (!front) tint.lerp(C(d.cream), S(-a, .26, .97) * (.37 + .39 * S(p.y, ky, y)));
      if (!deer) tint.lerp(C(0x201a19), S(a, .19, .91) * (1-S(p.y, ky, y)));
      return tint.lerp(C(0x312723), .69 * (1 - S(p.y, .05, .245)));
    }, { seg: 12, steps: 2, hair: t => t < .6 ? (deer ? .012 : .024) : 0, fuzz: .56 });
    // 左右分瓣的蹄壳，中缝收窄；距蹄位于球节后方。
    for (const toe of sides) {
      const qz = z + toe * .016;
      g.loft([
        [fx-.027,.034,qz,0,0],[fx-.012,.03,qz,.027,.013],
        [fx+.016,.032,qz,.032,.016],[fx+.046,.023,qz,.022,.015],
        [fx+.069,.014,qz+.002*toe,.013,.012],[fx+.076,.011,qz+.002*toe,0,0],
      ], foot, (t, a) => C(0x211d1a).lerp(C(0x6c5745), .6 * S(a, -.13, .92)),
      { seg: 8, steps: 1 });
      g.stroke([[fx-.019,fy+.023,qz],[fx-.032,fy+.007,qz],[fx-.039,fy-.008,qz]],
        [.007,.01,.001], foot, 0x493a31, 5, {steps:1});
    }
  }
}

function antler(g, head, x, y, s) {
  const path = (rows, seg) => {
    const limb = rows.map(([u, v, w, r]) => [x + u, y + v, s * w, r, r * .93]);
    g.loft(limb, head, (t, a, b, p, az) => {
      const grain = .91 + .106 * sin(az * 4 + t * 1.8) + .067 * sin(az * 8 - t * 1.5);
      const top = S(t, .41, .98);
      return C(0x654328).lerp(C(0xc09d70), .22 + .51 * top)
        .lerp(C(0xf5dfb1), S(t, .85, 1) * .84).multiplyScalar(grain);
    }, { seg, steps: 2, uv: .087 });
    return limb;
  };
  // 眉枝、主干、第二枝及上部分叉均以同一主干截面为起点。
  const beam = path([
    [.006,.06,.041,.031], [.006,.111,.06,.027], [-.004,.163,.092,.025],
    [-.052,.248,.152,.022], [-.108,.313,.194,.019], [-.163,.396,.223,.016],
    [-.179,.464,.237,.014], [-.19,.531,.242,.009], [-.206,.608,.231,.001],
  ], 10);
  for (const [j, tips] of [
    [2, [[.059,.203,.105,.016],[.111,.242,.113,.011],[.157,.308,.108,.001]]],
    [4, [[-.067,.371,.203,.014],[-.026,.409,.202,.009],[.001,.501,.188,.001]]],
    [6, [[-.147,.495,.246,.011],[-.097,.532,.258,.008],[-.075,.597,.252,.001]]],
  ]) {
    const [u, v, w, r] = beam[j];
    path([[u-x,v-y,w*s,.83*r], ...tips], 7);
  }
  g.loft([[.078,.025],[.096,.034],[.103,.037],[.11,.029],[.12,.026]].map(
    ([h,r]) => [x+.004,y+h,s*(.04+.43*(h-.06)),r,r]),
  head, (t, a, b, p, az) => C(0x866444).multiplyScalar(.87+.29*cos(7*az + t*.58)),
  {seg:16,steps:1});
}

function horn(g, head, x, y, s) {
  // 角沿额骨向上再回钩，前缘角节与角干在同一连续网格内。
  const rings = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60, a = t * 2.92;
    const dy = .365 * cos(a), dx = -.262 * sin(a) + .078 * cos(a);
    const lump = (i % 4 === 1 ? .0078 : i % 4 === 2 ? .0027 : 0) *
      S(t, .00, .054) * (1 - S(t, .55, .87));
    const r = .055 * (1 - t) ** .73;
    const shift = lump / hypot(dx, dy);
    rings.push([
      x+.013+.262*(cos(a)-1)+.078*sin(a)+dy*shift,
      y+.066+.365*sin(a)-dx*shift,
      s*(.043+.162*S(t,0,.63)+.027*t),r+lump,r*.75+lump*.31,
    ]);
  }
  g.loft(rings, head, (t, a, b, p, az) => {
    const ridge = max(0, -a) * sin(15*tau*t);
    const grain = .91 + .18 * ridge + .067 * cos(4*az + 5*t);
    return C(0xa48862).lerp(C(0x352b28), .16 + .79*S(t,.13,.95)).multiplyScalar(grain);
  }, {seg:12,steps:1,uv:.096});
}

function glance(g, d, head, x, y, s) {
  const deer = d === stag, z = s * .079;
  const socket = g.joint('eye' + s, head, x, y, z);
  const iris = g.joint('gaze' + s, socket, x, y, z);
  g.round(x,y,z,.023,.015,.012,socket,0x2a1914,11);
  g.round(x+.002,y,z+.006*s,.017,.012,.009,iris,deer?0x724524:0xbc8c4a,11);
  // 山羊的瞳孔近水平，鹿眼为较宽的深色椭圆。
  g.round(x+.003,y,z+.012*s,.013,deer ? .009 : .004,.005,iris,0x130e0d,10);
  g.round(x+.008,y+.0047,z+.016*s,.0031,.0027,.0018,iris,0xfff5e4,7);
  g.stroke([
    [x-.024,y,z-.0006*s],[x-.011,y+.013,z+.004*s],[x+.007,y+.014,z+.004*s],
    [x+.018,y+.009,z+.002*s],[x+.026,y-.002,z-.004*s],
  ], [.001,.0036,.0042,.003,.0006], socket, 0x2f1f1a, 6);
  g.stroke([
    [x-.034,y+.018,z-.004*s],[x-.008,y+.027,z-.001*s],
    [x+.016,y+.023,z-.004*s],[x+.038,y+.003,z-.011*s],
  ], [.002,.008,.007,.001], head, deer?0xe7c59b:0xdac8a9, 7);
  g.stroke([
    [x+.015,y-.002,z],[x+.025,y-.011,z-.004*s],[x+.04,y-.028,z-.011*s],
  ], [.004,.004,.001], head, d.dark, 5);
}

function ears(g, d, head, x, y, s) {
  const ear = g.joint('ear' + s, head, x-.033, y+.038, .057*s);
  const deer = d === stag;
  const rise = deer ? .152 : .076, length = deer ? .144 : .112;
  const shape = [[0,.02,.013],[.27,.042,.023],[.56,.049,.019],[.82,.032,.012],[1,0,0]];
  g.loft(shape.map(([t,w,r])=>[
    x-.031-(deer ? .086 : .081)*t-.015*sin(t*PI), y+.037+rise*t,
    s*(.053+length*t), w*(deer?1:.77), r,
  ]), ear, (t,a,b) => {
    const inside = S(b,.19,.64) * S(t,.06,.29) * (1-S(t,.8,.98));
    const base = C(d.chest).lerp(C(d.dark), S(t,.56,.99));
    return base.lerp(C(d.cream), S(b,-.08,.24)).lerp(C(0x9b7260), inside*.88);
  }, {up:V(1,0,0),seg:12,steps:3,hair:.009,fuzz:.41});
}

function headAndNeck(g, d, spine) {
  const deer = d === stag, [u, v] = d.neck, [x, y] = d.skull;
  const neck = g.joint('neck', spine, u, v);
  const head = g.joint('head', neck, x, y);
  const skin = [[-.19,.046,.049],[-.056,.161,.141],[.09,.161,.145],[.33,.125,.111],
    [.62,.093,.09],[.84,.079,.074],[.968,.067,.062],[1.08,.01,.013]];
  g.loft(skin.map(([t,a,b])=>[
    mix(u,x,t)-.022*sin(PI*t),mix(v,y,t),0,a*(deer?1:1.13),b*(deer?1:1.12),
  ]), t => t<.67 ? bridge(spine,neck,t,.025,.266) : bridge(neck,head,t,.81,1),
  (t,a) => C(d.chest).lerp(C(d.dark), S(a,.35,.98)*.88)
    .lerp(C(d.cream), (1-S(a,-.87,-.37))*S(t,.3,.82)),
  {seg:20,steps:3,fuzz:.56,hair:(t,a)=>-(deer ? .019 : .031)*(1+S(a,.72,.96))});

  // 鹿的口吻较尖，山羊的角根下加厚额骨，鼻背略隆起。
  const skull = deer ? [[-.084,.021,.007,.006],[-.062,.012,.069,.054],[-.014,.01,.091,.078],
    [.044,.001,.098,.087],[.095,-.008,.089,.082],[.135,-.027,.069,.068],
    [.163,-.049,.056,.052],[.208,-.082,.045,.042],[.245,-.102,.034,.037],[.263,-.109,.009,.015]]
    : [[-.083,.011,.008,.009],[-.061,.008,.071,.062],[-.014,.01,.096,.087],
    [.042,.002,.106,.094],[.096,-.007,.091,.084],[.138,-.024,.077,.068],
    [.168,-.046,.066,.058],[.206,-.073,.055,.045],[.243,-.098,.037,.038],[.264,-.109,.009,.015]];
  g.loft(skull.map(([a,b,h,w])=>[x+a,y+b,0,h,w]),head, (t,a,b) => {
    const cheek = S(t,.24,.48) * (1 - S(t,.63,.83)) * (1 - S(a,-.26,.35));
    return C(d.chest).lerp(C(d.dark), .7*S(a,.37,1))
      .lerp(C(d.cream), .43*cheek + .48*(1-S(a,-.86,-.51)))
      .lerp(C(d.dark), .57*S(t,.56,.87)*S(a,-.36,.76));
  }, {seg:20,steps:3,hair:.007,fuzz:.26});
  const muzzle = g.joint('nose', head, x+.242, y-.108);
  g.loft([[.2,-.081,.013,.011],[.229,-.098,.028,.035],[.247,-.106,.03,.041],
    [.266,-.109,.026,.033],[.276,-.112,.019,.024],[.28,-.115,0,0]]
    .map(([a,b,h,w])=>[x+a,y+b,0,h,w]), muzzle,
  (t,a) => C(0x21191a).lerp(C(0x574743),.6*S(a,.29,.96)), {seg:14, steps:2});
  const jaw = g.joint('jaw', head, x+.088, y-.056);
  g.loft([[.044,-.05,.021,.041],[.109,-.076,.038,.054],[.158,-.105,.026,.042],
    [.214,-.128,.024,.035],[.247,-.14,.016,.025],[.265,-.144,0,0]]
    .map(([a,b,h,w])=>[x+a,y+b,0,h,w]), jaw,
  (t,a) => C(d.cream).lerp(C(d.dark), S(a,.36,.94)*.81), {seg:13,steps:2});
  for (const s of sides) {
    g.round(x+.264,y-.107,.032*s,.01,.006,.0047,muzzle,0x110e0d,8);
    g.stroke([[x+.153,y-.093,s*.042],[x+.197,y-.118,s*.036],
      [x+.231,y-.133,s*.032],[x+.259,y-.136,s*.023]],
    [.001,.002,.0027,.001],jaw,0x2c1d19,5);
    glance(g,d,head,x+.107,y+.009,s);
    ears(g,d,head,x,y,s);
    if (deer) antler(g,head,x,y,s);
    else horn(g,head,x,y,s);
  }
  if (!deer) {
    const beard = g.joint('beard',jaw,x+.159,y-.121);
    for (let i=-2;i<=2;i++) {
      const a = x+.163-.009*abs(i), b = y-.116, c = i*.011;
      g.loft([[a,b,c,.024,.012],[a+.006,b-.043,c,.026,.011],
        [a-.007,b-.092,c*1.3,.017,.01],[a-.032,b-.162+.025*abs(i),c*1.52,0,0]],
      beard,(t)=>C(0x49352a).lerp(C(0x251e1b),t),{seg:7,steps:2,hair:.032,fuzz:.67});
    }
  }
}

function build(g, proportions) {
  const spine = g.joint('spine', null, 0, proportions.height);
  torso(g,proportions,spine);
  legs(g,proportions,spine);
  headAndNeck(g,proportions,spine);
}
export function deer(g) { build(g, stag); }
export function ibex(g) { build(g, buck); }

// 蹄落地时在世界中尽量保持位置。用肩胛到踝的实际骨长解两段关节链，
// 再反向补偿躯干起伏和转角。前肢肘关节后屈，后肢膝关节前屈。
function hoofStep(leg, shin, foot, sign, f, move, run, duty, stride, dip, pitch) {
  const swing = f > duty;
  const u = swing ? (f-duty)/(1-duty) : f/duty;
  const slide = swing ? S(u,0,1)-.5 : .5-u;
  const lift = swing ? sin(PI*u) * move : 0;
  const a = shin.position, b = foot.position;
  const upper = hypot(a.x,a.y), lower = hypot(b.x,b.y);
  const x = leg.position.x + a.x + b.x + slide * stride * duty * move;
  const y = leg.position.y + a.y + b.y + dip + lift * (.073 + .079*run);
  const dx = x*cos(pitch)+y*sin(pitch)-leg.position.x;
  const dy = y*cos(pitch)-x*sin(pitch)-leg.position.y;
  const l = clamp(hypot(dx,dy),abs(upper-lower)+1e-6,upper+lower-1e-6);
  const h = atan2(dy,dx) - sign*acos(clamp((upper*upper+l*l-lower*lower)/(2*upper*l),-1,1));
  const k = atan2(dy - upper*sin(h), dx - upper*cos(h));
  leg.rotation.z = h - atan2(a.y,a.x);
  shin.rotation.z = k - atan2(b.y,b.x) - leg.rotation.z;
  foot.rotation.z = -pitch - leg.rotation.z - shin.rotation.z - .46*lift*(1-u);
}

function gait(d) {
  const deer = d === stag;
  return function pose({joints:j,t,phase,speed,alert,feed,stride}) {
    const body = j.spine;
    const move = S(speed,.012,deer ? .81 : .67);
    const trot = S(speed,.95,2.36), run = S(speed,2.47,4.82);
    const stretch = 1 + .72*S(speed,1.2,5.3);
    const duty = mix(mix(.601,.446,trot),.258,run);
    const p = phase/tau;
    const flight = S(p,.744,.864) * (1-S(p,.864,1));
    const hop = (deer ? .096 : .069) * run * flight;
    const breath = sin(t*(deer?2.64:2.29) + .35*sin(t*1.1));
    const bounce = mix(.011*cos(phase*2+.73),.033*cos(phase+1.11),run);
    const dip = ((deer ? .067 : .061) + bounce) * move - breath*.0029;
    const pitch = move*((1-run)*.011*sin(phase+.48)+run*.057*sin(phase+.78));
    body.position.y = d.height - dip + hop*.58;
    body.rotation.z = pitch;
    body.scale.z = 1 + .008*breath;
    // 慢行四拍，小跑时对角同步，奔行时后足领先，前足离地后腾空。
    for (const sign of sides) for (const s of sides) {
      const key = sign + ':' + s;
      const fore = sign>0;
      const walkStart = (s>0 ? .5 : 0) + (fore ? .25 : 0);
      const trotStart = (s>0 ? .5 : 0) + (fore ? .5 : 0);
      const gallopStart = (s>0 ? .108 : 0) + (fore ? .378 : 0);
      const start = mix(mix(walkStart,trotStart,trot),gallopStart,run);
      const f = p-start;
      hoofStep(j['leg'+key],j['shin'+key],j['foot'+key],sign,f-floor(f),
        move,run,duty,stride*stretch,dip,pitch);
    }

    // 采食时先转动颈根，再反向旋转颅骨。鼻端保持向下，角尖不会刺入地面。
    const nibble = sin(9.29*t + sin(2.91*t));
    const browse = S(.5 + .5*sin(t*(deer?1.13:.94) + .24*cos(2.74*t)),.096,.79);
    const graze = browse * feed * (1-alert) * (1-move);
    const nod = sin(phase*2+.44) * move;
    const neck = mix(.029*sin(t*1.31)+.131*alert-.4*run+.047*nod,
      (deer?-2.014:-1.989)+.023*nibble,graze);
    const head = mix(.069*sin(t*1.93)+.164*alert-.088*run+.046*nod,
      (deer?-.671:-.79) + .016*nibble,graze);
    const watch = sin(t*1.34+.4*sin(t*.77)) * cos(t*.94);
    j.neck.rotation.z = neck - pitch;
    j.head.rotation.z = head - neck;
    j.neck.rotation.y = (.062+.125*alert)*watch;
    j.head.rotation.y = (.107+.23*alert)*watch*(1-.84*run);
    j.head.rotation.x = .042*sin(2.11*t) * (1-move);
    j.nose.scale.z = 1 + .043*breath + .041*alert;
    j.jaw.rotation.z = -.055*feed*(.5+.5*nibble)-.023*run;
    if (j.beard) j.beard.rotation.z = -.68*head-1.15*graze + .134*move*cos(phase*2);
    const blinkPhase = t*(deer ? .233 : .262) + .024*sin(t*1.87);
    const close = 1-S(abs(blinkPhase-floor(blinkPhase)-.5),.002,.026);
    for (const s of sides) {
      const ear = j['ear'+s], glance = j['gaze'+s];
      const flick = max(0,sin(t*3.85+s*1.71+.67*sin(t*2.15)))**18;
      ear.rotation.y = s*(.093*sin(t*2.43+s)-.44*run+.23*alert+.26*flick);
      ear.rotation.x = s*(.075*sin(t*2.66+s)-.184*alert+.27*flick);
      ear.rotation.z = .094*sin(t*2.46+s)+.16*run;
      j['eye'+s].scale.y = 1-.946*close;
      glance.position.x = .0024*watch;
      glance.position.y = .00077*sin(t*2.12+s)-.001*graze;
    }
    j.tail.rotation.y = .17*sin(t*2.6)+.19*move*sin(phase+.43) + .49*max(0,sin(t*3.1))**12;
    j.tail.rotation.z = (deer?-.93:-.19)*alert - .18*move + .066*sin(t*3.53);
    return hop;
  };
}

export const hoofMotion = {
  deer: {stride: stag.stride, pose: gait(stag)},
  ibex: {stride: buck.stride, pose: gait(buck)},
};
