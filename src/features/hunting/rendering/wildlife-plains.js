// 草原有蹄类。所有颜色在创建网格时固化到顶点，运动时只更新各自的骨架。
// 与村庄中的动物共用 author，+X 朝前，单位为米。
import * as T from 'three';

const { sin, cos, acos, atan2, hypot, abs, min, max, floor, sqrt, PI } = Math;
const { smoothstep: S, clamp } = T.MathUtils;
const TAU = 2 * PI, sides = [-1, 1];
const C = n => new T.Color(n);
const mix = (a,b,t) => a + (b-a)*t;
const bind = (a,b,t,start,end) => [a,b,S(t,start,end)];
const fract = t => t-floor(t);

// 躯干截面从臀端排到胸前，由位置、垂直半径和侧面半径定义。
// 颈部四个锚点同时决定肌肉、鬃毛、颈椎和枕骨的转动中心。
const tall = {
  height: 2.113, stride: 2.82, face: .674, hoof: .194,
  rear: [-.754,2.058, -.453,1.193, -.82,.168,.272],
  front: [.668,2.163, .457,1.284, .758,.175,.241],
  body: [
    [-1.236,2.022,.008,.008],[-1.174,2.036,.262,.221],[-1.043,2.071,.394,.34],
    [-.814,2.101,.476,.379],[-.592,2.102,.489,.389],[-.34,2.113,.501,.382],
    [-.108,2.124,.543,.404],[.15,2.153,.593,.432],[.409,2.19,.625,.421],
    [.673,2.226,.649,.386],[.846,2.183,.537,.32],[1.033,2.192,.309,.222],
    [1.107,2.23,0,0],
  ],
  neck: [[.768,2.35],[1.109,3.026],[1.39,3.719],[1.691,4.391]],
  throat: [.467,.325,.268,.198,.16,.144,.137],
  dark: 0x40271f, pale: 0xffe2b1, ear: .189, gait: 1.23,
};
const striped = {
  height: 1.094, stride: 1.83, face: .571, hoof: .138,
  rear: [-.52,1.1, -.281,.702, -.579,.118,.197],
  front: [.475,1.129, .316,.669, .536,.119,.18],
  body: [
    [-.903,1.101,.006,.003],[-.86,1.117,.193,.16],[-.746,1.136,.325,.25],
    [-.592,1.144,.387,.285],[-.414,1.126,.384,.299],[-.232,1.091,.366,.29],
    [-.054,1.08,.391,.31],[.085,1.077,.422,.329],[.236,1.083,.436,.322],
    [.402,1.107,.445,.295],[.551,1.112,.41,.263],[.676,1.119,.322,.227],
    [.766,1.114,.18,.162],[.791,1.108,0,0],
  ],
  neck: [[.511,1.179],[.647,1.401],[.811,1.598],[.979,1.752]],
  throat: [.348,.281,.237,.201,.167,.137,.127],
  dark: 0x201e1c, pale: 0xf7efe0, ear: .164, gait: .98,
};
const swift = {
  height: .695, stride: 1.18, face: .273, hoof: .076,
  rear: [-.309,.704, -.179,.421, -.348,.074,.094],
  front: [.305,.702, .199,.398, .321,.072,.081],
  body: [
    [-.524,.709,0,0],[-.501,.72,.097,.087],[-.438,.729,.155,.121],
    [-.316,.725,.193,.144],[-.184,.707,.172,.132],[-.046,.694,.175,.132],
    [.084,.692,.198,.147],[.211,.703,.214,.146],[.309,.713,.208,.127],
    [.385,.71,.161,.116],[.424,.714,.098,.081],[.45,.72,0,0],
  ],
  neck: [[.333,.721],[.403,.861],[.475,.992],[.565,1.096]],
  throat: [.148,.108,.089,.079,.069,.058,.054],
  dark: 0x342622, pale: 0xffeed0, ear: .118, gait: .83,
};

// 以定长角坐标围成无缝圆柱。相邻两颗种子的距离差决定浅色网纹粗细。
// 身体、颈部和腿按实际周长选不同的列数，以免长颈上出现被拉长的斑点。
function coatCells(u, phi, columns) {
  const v = columns * phi/TAU;
  let nearest = 99, second = 99, shade = .5;
  for (let i = floor(u)-1; i <= floor(u)+1; i++) {
    for (let j = floor(v)-1; j <= floor(v)+1; j++) {
      const k = ((j%columns)+columns)%columns;
      const a = i*57.71+k*74.63;
      const x = u-i-.5-.275*sin(a+1.37);
      const y = v-j-.5-.259*cos(a*1.4+.103);
      const radius = x*x+y*y;
      if (radius < nearest) {
        second = nearest;
        nearest = radius;
        shade = .48+.37*sin(2.23*a+1.7);
      } else second = min(second,radius);
    }
  }
  const edge = sqrt(second)-sqrt(nearest);
  const umber = C(0x773520).lerp(C(0xad5830), shade).multiplyScalar(.94 + .21*nearest);
  return C(0xffe8bb).lerp(umber, S(edge,.027,.142));
}

function band(phase, strength = 1) {
  const edge = cos(phase*TAU);
  return C(striped.pale).lerp(C(striped.dark), S(edge,-.24,.19) * strength);
}

function colour(d, t, a, b, p, phi) {
  if (d === tall) {
    const tint = coatCells(7.84*t+.091*b,phi,9);
    return tint.lerp(C(d.pale), .74*(1-S(a,-.94,-.66)));
  }
  if (d === striped) {
    // 臀部为张开的宽斜带，中腹为细直条，靠近肩胛时顺着肌肉向前拐。
    const rump = 1-S(t,.18,.54), shoulder = S(t,.54,.91);
    const skew = (1-a) * (.32*shoulder - 1.43*rump) + .116*b;
    const phase = 12.4*t - .45*sin(5.4*t) + skew + .114*sin(35*t + a*3 + b);
    return band(phase, .44+.56*S(a,-1,-.628)).lerp(C(d.dark), .87*S(a,.947,.998));
  }
  // 羚羊的侧腹深带紧贴白腹，背部渐变成赭黄色，臀镜与黑尾形成反差。
  const border = -.237+.053*cos(p.x*8+.23);
  const stripe = (1-S(abs(a-border),.142,.203))*S(t,.094,.19)*(1-S(t,.74,.89));
  const base = C(0xe3af67).lerp(C(0x9c6339),S(a,-.08,.91));
  const rump = (1-S(t,.13,.276))*S(-a,-.36,.301);
  return base.lerp(C(d.pale),max(1-S(a,border-.252,border-.11),rump)).lerp(C(d.dark),stripe);
}

function torso(g, spine, d) {
  const rows = d.body.map(([x,y,h,w])=>[x,y,0,h,w]);
  g.loft(rows,spine,(t,a,b,p,phi)=>colour(d,t,a,b,p,phi), {
    steps: d === tall ? 9 : d === striped ? 7 : 4,
    seg: d === tall ? 88 : d === striped ? 28 : 34,
    hair: d === tall ? -.022 : d === striped ? -.013 : -.011, fuzz: .146, uv: d.face*.39,
  });
}

function neckLine(d,t) {
  const i = clamp(floor(t*3),0,2), u = t*3-i;
  const a = d.neck[i], b = d.neck[i+1];
  return [mix(a[0],b[0],u),mix(a[1],b[1],u)];
}
function neck(g, spine, d) {
  const [base, lower, upper, poll] = d.neck;
  const n0 = g.joint('neck',spine,...base);
  const n1 = g.joint('neckMid',n0,...lower);
  const n2 = g.joint('neckTop',n1,...upper);
  const skull = g.joint('head',n2,...poll);
  const skin = t => {
    if (t<.234) return bind(spine,n0,t,.068,.211);
    if (t<.53) return bind(n0,n1,t,.274,.49);
    if (t<.806) return bind(n1,n2,t,.545,.784);
    return bind(n2,skull,t,.861,1);
  };
  const profile = [-.21,-.077,0,1/6,2/6,3/6,4/6,5/6,1,1.076];
  const rows = profile.map((t,i) => {
    const [x,y] = neckLine(d,t);
    const r = (i===0 || i===9) ? .004 : d.throat[max(0,i-2)];
    return [x,y,0,r,r*(d===striped ? .667 : .815)];
  });
  const pattern = (t,a,b) => 7.26*t + .51*a + .108*sin(21*t+2*a+b);
  g.loft(rows,skin,(t,a,b,p,phi)=>{
    if (d===tall) return coatCells(t*8.41+.102*b+11,phi,5);
    if (d===striped) return band(pattern(t,a,b));
    return C(0xb37d48).lerp(C(d.pale),1-S(a,-.824,-.131));
  },{seg:d===tall ? 56 : 18,steps:d===tall ? 12 : d===swift ? 3 : 6,hair:-.012,fuzz:.118,uv:d.face*.316});
  if (d!==swift) {
    // 鬃毛根随颈部截面移动。头颈弯曲时各段脊线与皮肤使用相同权重。
    const mane = rows.map(([x,y,z,r],i)=>{
      const f = i/(rows.length-1);
      const prev=rows[max(0,i-1)], next=rows[min(i+1,rows.length-1)];
      const dx=next[0]-prev[0], dy=next[1]-prev[1];
      const tip = S(f,.06,.38)*(1-S(f,.836,1));
      const h = (d===tall ? .061 : .084)*tip;
      const offset = (.885*r+h*.691)/hypot(dx,dy);
      return [x-dy*offset,y+dx*offset,z,h,.026*tip];
    });
    g.loft(mane,skin,(t,a,b)=> d===tall ? C(0x623824).multiplyScalar(1+.18*cos(88*t))
      : band(pattern(t,1,b*.15),.88).lerp(C(d.dark),.31+.6*S(a,-.36,.894)),{
      seg:7,steps:5,hair:(t)=>t>.14 && t<.94 ? .071 : 0,fuzz:.87,
    });
  }
  return skull;
}

function shankColour(d, front, t, a, b, p, phi) {
  if (d===tall) {
    const spots = coatCells(7*t+.27*front,phi,3);
    return spots.lerp(C(0xf5deb0), S(t+.03*a,.42,.707)).lerp(C(0x9d6a43), .61*S(t,.84,.985));
  }
  if (d===striped) {
    const cuff = 7.37*t+.184*a+.123*b + .275*sin(t*13.41+a*.816);
    const dark = S(t,.72,.956);
    return band(cuff,1-dark).lerp(C(0x4f4235),.73*dark);
  }
  return C(0xba8652).lerp(C(swift.pale), S(-a,-.244,.63))
    .lerp(C(0x3a2820),.61*S(a,.49,.86)*(1-S(t,.47,.72)));
}

function hooves(g,d,foot,x,z) {
  const all = d===striped;
  const scale = d.hoof;
  for (const s of all ? [0] : sides) {
    const rows = [
      [-.46,.32,.012,.012],[-.336,.331,.281,.304],[-.128,.362,.362,.427],
      [.157,.321,.322,.472],[.403,.238,.238,.421],[.602,.113,.111,.35],[.666,.068,.008,.009],
    ].map(([dx,y,h,w])=>[
      x+dx*scale,y*scale,z+s*scale*(.218+.032*dx),h*scale,w*scale*(all?1:.453),
    ]);
    g.loft(rows,foot,(t,a,b,p)=>{
      const wall = S(p.y/scale,.069,.143);
      return C(0x191616).lerp(C(all?0x5d5045:0x42342b),wall*(.786+.128*sin(t*47)));
    },{seg:all?12:8,steps:1});
    if (!all) {
      g.stroke([[x-.21*scale,.983*scale,z+.185*scale*s],
        [x-.32*scale,.82*scale,z+.18*scale*s],[x-.37*scale,.71*scale,z+.162*scale*s]],
      [.084*scale,.097*scale,.002],foot,0x40332b,5,{steps:1});
    }
  }
}

function limb(g,d,spine,sign,s) {
  const front = sign>0;
  const [x,y,kx,ky,fx,fy,spread] = front?d.front:d.rear;
  const k=sign+':'+s, z=spread*s;
  const leg=g.joint('leg'+k,spine,x,y,z);
  const shin=g.joint('shin'+k,leg,kx,ky,z);
  const foot=g.joint('foot'+k,shin,fx,fy,z);
  const h=d.hoof, thigh=d===tall ? .261 : d===striped ? .211 : .096;
  const calf = front ? .104 : -.437;
  const muscle = thigh * (front ? .688 : 1);
  // 后腿飞节略向后方突出，前腿腕部下方以细长的管骨接到球节。
  const rows=[
    [x-thigh*.18,y+thigh*1.35,z*.78,thigh*.17,thigh*.156],
    [x-thigh*.11,y+thigh*.57,z*.81,muscle*.97,thigh*.551],
    [x,y-.098*(y-ky),z*.94,muscle*1.06,thigh*.657],
    [mix(x,kx,.48),mix(y,ky,.48),z,muscle*.786,thigh*.525],
    [mix(x,kx,.78),mix(y,ky,.78),z,muscle*.51,thigh*.369],
    [kx,ky,z,h*(front ? .49 : .672),h*.416],
    [mix(kx,fx,.198)+calf*h*.4,mix(ky,fy,.198),z,h*.436,h*.325],
    [mix(kx,fx,.384)+calf*h,mix(ky,fy,.384),z,h*.387,h*.326],
    [mix(kx,fx,.619)+calf*h*.61,mix(ky,fy,.619),z,h*.269,h*.246],
    [fx-h*.059,fy+h*.514,z,h*.281,h*.245],
    [fx-h*.073,fy+h*.123,z,h*.354,h*.318],
    [fx+h*.129,fy-h*.36,z,h*.31,h*.29],
    [fx+h*.208,h*.31,z,0,0],
  ];
  g.loft(rows,(t,p) => {
    if (p[1]>y-.22*thigh) return bind(leg,spine,p[1],y-.22*thigh,y+thigh*1.19);
    if (p[1]>ky-h) return bind(shin,leg,p[1],ky-h*.939,ky+h);
    return bind(foot,shin,p[1],fy-h*.42,fy+h*.71);
  },(t,a,b,p,phi)=>shankColour(d,front,t,a,b,p,phi),{
    seg:d===swift?12:10,steps:d===tall?3:d===striped?4:2,uv:d.face*.334,
  });
  hooves(g,d,foot,fx,z);
}

function tail(g,d,spine) {
  const [x,y] = d.body[1];
  const bx = x + d.hoof*.197, by = y+d.hoof*.803;
  const L = d===tall ? 1.122 : d===striped ? .847 : .216;
  const tail = g.joint('tail',spine,bx,by);
  const tassel = g.joint('plume',tail,bx-.224*L,by-.557*L);
  const rows=[
    [0,0,.031],[.129,.074,.039],[.211,.22,.032],[.228,.412,.024],
    [.226,.57,.023],[.25,.69,.047],[.263,.852,.045],[.288,1,.009],
  ].map(([x,y,r],i)=>{
    const radius = r * (d===tall ? 1.13 : d===swift ? .414 : 1);
    return [bx-x*L,by-y*L,0,radius,radius*.917];
  });
  g.loft(rows,t=>bind(tail,tassel,t,.44,.743),(t,a,b)=>{
    const root = d===tall ? C(0xba8049) : d===striped ? band(t*4) : C(0x433128);
    return root.lerp(C(0x211a18), S(t,.372,.703)).multiplyScalar(.97+.148*b);
  },{seg:10,steps:3,hair:t=>t>.644?min(.115,L*.147):0,fuzz:.85});
}

const portraits = new Map([
  [tall, {
    skull:[[-.232,.064,.022,.032],[-.158,.072,.186,.149],[-.038,.048,.239,.186],
      [.104,.023,.246,.206],[.227,-.012,.212,.183],[.348,-.081,.18,.158],
      [.506,-.159,.171,.138],[.664,-.241,.143,.132],[.777,-.271,.133,.154],
      [.865,-.282,.092,.127],[.918,-.291,0,0]],
    eye:[.218,.046,.182,.056],lip:[.868,-.316,.164],
  }],
  [striped, {
    skull:[[-.172,.052,.011,.016],[-.112,.049,.18,.171],[.009,.006,.231,.2],
      [.126,-.043,.259,.21],[.225,-.078,.224,.19],[.322,-.137,.197,.158],
      [.445,-.222,.162,.141],[.553,-.334,.144,.132],[.658,-.413,.137,.134],
      [.757,-.484,.124,.139],[.827,-.537,0,0]],
    eye:[.248,-.034,.188,.044],lip:[.791,-.501,.155],
  }],
  [swift, {
    skull:[[-.222,.048,.019,.034],[-.156,.046,.17,.177],[.016,.019,.257,.232],
      [.146,-.006,.284,.249],[.295,-.049,.248,.208],[.435,-.116,.213,.184],
      [.571,-.201,.172,.147],[.724,-.274,.13,.137],[.831,-.321,.119,.119],
      [.926,-.318,.086,.102],[.963,-.333,0,0]],
    eye:[.276,.068,.211,.077],lip:[.925,-.34,.117],
  }],
]);

function eye(g,d,bone,x,y,z,r,s) {
  const socket = g.joint('eye'+s,bone,x,y,z);
  const pupil = g.joint('pupil'+s,socket,x,y,z);
  g.round(x,y,z,r*1.18,r*.904,r*.574,socket,0x271a16,11);
  g.round(x+r*.102,y,z+s*r*.29,r*.911,r*.742,r*.521,pupil,0x704126,10);
  g.round(x+r*.12,y,z+s*r*.572,r*.764,r*.545,r*.36,pupil,0x100f11,10);
  g.round(x+r*.391,y+r*.219,z+s*r*.845,.162*r,.127*r,.119*r,pupil,0xfff6e6,6);
  const point=(u,v,w)=>[x+r*u,y+v*r,z+w*r*s];
  g.stroke([point(-1.144,.023,0),point(-.651,.759,.137),point(.311,.816,.267),point(1.198,.056,.098)],
    [.055*r,.205*r,.184*r,.087*r],socket,0x241b18,6);
  g.stroke([point(-1.459,.628,-.201),point(-.352,1.131,.037),
    point(.788,.887,.073),point(1.453,.215,-.212)],
  [.08*r,.3*r,.242*r,.035*r],bone,d===striped?0x262121:d.pale,6);
  if (d===tall) {
    for(let j=0;j<6;j++) {
      const u = j*.271-.806, v = .828-.355*u*u;
      g.stroke([point(u,v,.248),point(u-.114,v+.108,.545),point(u-.169,v+.43,.771)],
        [r*.066,r*.043,r*.004],socket,0x221914,4,{steps:1});
    }
  }
}

function auricle(g,d,bone,x,y,s,L) {
  const start = [x-.061*L,y+.143*L,L*.127*s];
  const ear = g.joint('ear'+s,bone,...start);
  const outward = d===striped ? .449 : d===swift ? .813 : 1.016;
  const upright = d===striped ? 1.046 : d===swift ? .666 : .351;
  const section = [[0,.113,.081],[.255,.233,.105],[.603,.266,.095],[.889,.157,.056],[1,0,0]];
  g.loft(section.map(([t,w,r])=>[
    start[0]-(.426*t+.103*sin(PI*t))*d.ear,
    start[1]+upright*d.ear*t,
    start[2]+s*outward*d.ear*t,
    w*d.ear*(d===striped ? .797 : 1),r*d.ear,
  ]),ear,(t,a,b)=>{
    const back=d===striped?C(d.pale):C(0xb87f4d);
    const cup=S(t,.14,.411)*(1-S(t,.764,.93))*S(b,.212,.711);
    return back.lerp(C(d.dark),S(t,.68,.956)).lerp(C(d.pale),S(b,-.106,.195))
      .lerp(C(0x805843),cup);
  },{seg:11,steps:3,hair:d.ear*.078,fuzz:.34,up:new T.Vector3(1,0,0)});
}

function horns(g,d,head,x,y,s,L) {
  if (d===tall) {
    const path = [[-.041,.184,.107,.078],[-.024,.244,.119,.077],
      [-.045,.331,.154,.051],[-.071,.434,.176,.044],[-.091,.516,.193,.067],
      [-.096,.557,.192,.042],[-.102,.579,.19,0]];
    g.loft(path.map(([u,v,w,r])=>[x+u*L,y+v*L,w*L*s,r*L,r*L*.914]),head,
      (t)=>C(0xa16a3b).lerp(C(0x38211b),S(t,.468,.863)),{
        seg:11,steps:2,hair:t=>t>.61 ? .019 : 0,fuzz:.794,
      });
  }
  if (d===swift) {
    const rows=[];
    for (let i=0;i<=44;i++) {
      const t=i/44, arc=sin(PI*t);
      const raised = i%3===1 ? .0037*(1-S(t,.58,.93)) : 0;
      const r=.021*(1-t)**.746+raised;
      rows.push([x+.028-.157*t-.043*arc+.052*t**6,y+.054+.399*t,
        s*(.033+.043*t+.037*arc),r,r*.908]);
    }
    g.loft(rows,head,t=>C(0x302725).multiplyScalar(1.09+.21*cos(t*TAU*14)),
      {seg:10,steps:1,uv:.075});
  }
}

function face(g,head,d) {
  const [x,y]=d.neck[3], L=d.face;
  const {skull,eye: [ex,ey,ez,r],lip: [mx,my,mw]} = portraits.get(d);
  const at = (u,v,w=0) => [x+u*L,y+v*L,w*L];
  g.loft(skull.map(([u,v,h,w])=>[...at(u,v),h*L,w*L]),head,(t,a,b,p,phi)=>{
    if (d===tall) return coatCells(4.34*t+8,phi,6).lerp(C(0xd3a467),.23+.74*S(t,.372,.707));
    if (d===striped) {
      const lines=band(6.51*t+.873*a-.122*cos(6*phi)+.114*sin(16*t+b));
      return lines.lerp(C(0x3c302b),S(t,.664,.853));
    }
    const tint=C(0xc58f4e).lerp(C(d.pale),1-S(a,-.402,.306));
    return tint.lerp(C(d.dark),.943*S(a,.832,.968));
  },{seg:20,steps:d===striped?5:3,uv:L*.24});
  const jaw=g.joint('jaw',head,...at(.193,-.109));
  const nose=g.joint('nose',head,...at(mx,my));
  g.loft([[.128,-.118,.063,.091],[.286,my*.469-.087,.082,.137],
    [mx*.62,my*.589-.121,.068,.11],[mx*.8,my*.818-.119,.073,mw*.743],
    [mx-.011,my-.109,.066,mw*.683],[mx+.064,my-.107,0,0]]
    .map(([u,v,h,w])=>[...at(u,v),h*L,w*L]),jaw,
  (t,a)=>C(d===striped?0x443835:0xf2daba).lerp(C(d.dark),S(a,.161,.851)),{seg:12,steps:2});
  g.loft([[-.141,.038,.086,.754],[-.058,.023,.121,.944],[.026,.004,.118,1],
    [.091,-.021,.071,.891],[.108,-.041,0,0]]
    .map(([u,v,h,w])=>[...at(mx+u,my+v),h*L,mw*w*L]),nose,
  (t,a)=>C(d===tall?0x654739:0x271f21).lerp(C(d===tall?0xb38c65:0x615047),S(a,.021,.867)),
  {seg:14,steps:2});
  for(const s of sides) {
    eye(g,d,head,...at(ex,ey,ez*s),L*r,s);
    auricle(g,d,head,x,y,s,L);
    horns(g,d,head,x,y,s,L);
    const w=mw*s;
    g.round(...at(mx+.047,my+.018,w*.91),L*.043,L*.027,L*.021,nose,0x181417,8);
    g.stroke([at(mx-.166,my-.069,.744*w),at(mx-.073,my-.092,.807*w),
      at(mx+.012,my-.097,.773*w),at(mx+.061,my-.099,.521*w)],
    [.002,L*.011,L*.009,.001],jaw,0x271917,5);
    if (d===swift) {
      g.stroke([at(.171,.028,.231*s),at(.33,-.005,.201*s),at(.494,-.121,.168*s),
        at(.673,-.192,.144*s),at(.771,-.223,.114*s)],
      [.013,.057,.045,.032,.003].map(v=>v*L),head,0x492d1e,7);
    }
  }
  if (d===tall) g.round(...at(.201,.181),L*.083,L*.069,L*.078,head,0xba8959,10);
}

function build(g,d) {
  const spine=g.joint('spine',null,0,d.height);
  torso(g,spine,d);
  for(const sign of sides) for(const side of sides) limb(g,d,spine,sign,side);
  tail(g,d,spine);
  face(g,neck(g,spine,d),d);
}

export function giraffe(g) { build(g,tall); }
export function zebra(g) { build(g,striped); }
export function gazelle(g) { build(g,swift); }

// 支撑相的落蹄位置由实走路程决定。摆动相解锁支撑点并卷起蹄尖，
// 饮水时长颈鹿向外叉开前腿，先消去外展角再解膝部两段链长。
function step(j,key,sign,s,f,duty,move,stride,pitch,dip,clearance,spread) {
  const leg=j['leg'+key], shin=j['shin'+key], foot=j['foot'+key];
  const a=shin.position, b=foot.position;
  const swing=f>duty;
  const u=swing ? (f-duty)/(1-duty) : f/duty;
  const lift=swing ? move*sin(PI*u) : 0;
  const offset=(swing ? S(u,0,1)-.5 : .5-u)*stride*duty*move;
  const x=leg.position.x+a.x+b.x+offset;
  const y=leg.position.y+a.y+b.y+dip+lift*clearance;
  const dx=x*cos(pitch)+y*sin(pitch)-leg.position.x;
  const dy=(y*cos(pitch)-x*sin(pitch)-leg.position.y)/cos(spread);
  const upper=hypot(a.x,a.y), lower=hypot(b.x,b.y);
  const dist=clamp(hypot(dx,dy), abs(upper-lower)+1e-6, upper+lower-1e-6);
  const knee=atan2(dy,dx)-sign*acos(clamp((upper*upper+dist*dist-lower*lower)/(2*dist*upper),-1,1));
  const ankle=atan2(dy-upper*sin(knee),dx-upper*cos(knee));
  leg.rotation.x=-s*spread;
  leg.rotation.z=knee-atan2(a.y,a.x);
  shin.rotation.z=ankle-atan2(b.y,b.x)-leg.rotation.z;
  foot.rotation.x=s*spread;
  foot.rotation.z=-pitch-leg.rotation.z-shin.rotation.z-.593*lift*(1-u);
}

// 每节颈椎独立延迟与回正，头部俯仰在世界的矢状面内保持稳定。
function look(j,d,move,run,alert,graze,drink,phase,t,pitch) {
  const scan = sin(t*1.147+sin(t*.883)*.517)*cos(.654*t);
  const nod = move*sin(phase*2+.25);
  const chew = sin((d===swift?9.2:6.4)*t + .52*sin(t*2.15));
  let a,b,c,aim;
  if (d===tall) {
    const branch = graze-drink;
    a=.027*sin(t*.849)+.137*alert-.48*run+.078*move*sin(phase)-.736*branch-1.965*drink;
    b=.021*sin(t*1.26)+.067*move*sin(phase-.727)-.523*branch-.228*drink;
    c=.033*sin(t*1.46)+.047*move*sin(phase-1.26)-.277*branch-.19*drink;
    aim=.26*alert-.137*run-.124*branch+.086*drink+.052*nod;
    if (drink>0) {
      // 鼻尖接近草地时收敛闲置摆动，让上唇沿着地面，小幅咀嚼。
      a=mix(a,-1.965,drink);
      b=mix(b,-.228,drink);
      c=mix(c,-.19,drink);
    }
  } else {
    const horse=d===striped;
    a=mix(.19*alert-.25*run+nod*.041,horse?-1.526:-1.965,graze);
    b=mix(.069*alert+.045*move*sin(phase-.72),horse?-.277:-.207,graze);
    c=mix(-.09*run+.039*nod,horse?-.242:-.277,graze);
    aim=mix(.189*alert-.138*run+.097*nod,horse?-.737:-.853,graze);
  }
  j.neck.rotation.z=a-pitch;
  j.neckMid.rotation.z=b;
  j.neckTop.rotation.z=c;
  j.head.rotation.z=aim-a-b-c+.043*sin(1.47*t)*(1-graze)+.018*chew*graze;
  j.neck.rotation.y=.063*scan*(1-run);
  j.neckMid.rotation.y=.047*scan*(1-run);
  j.neckTop.rotation.y=.068*scan;
  j.head.rotation.y=(.159+.271*alert)*scan*(1-.88*run);
  j.head.rotation.x=.037*cos(t*2.4)*(1-move);
  j.nose.scale.z=1+.052*sin(2.68*t)+run*.078;
  j.jaw.rotation.z=-.061*(.5+.5*chew)*graze-.022*run;
  const blink=1-S(abs(fract(t*.241+.023*sin(2.32*t))-.5),.002,.027);
  for (const s of sides) {
    j['eye'+s].scale.y=1-blink*.949;
    const pupil=j['pupil'+s].position;
    pupil.x=d.face*.006*scan;
    pupil.y=d.face*(.0017*sin(t*2.09)-.003*graze);
    const ear=j['ear'+s];
    const flick=max(0,sin(3.74*t+1.5*s+.771*sin(t)))**13;
    ear.rotation.y=s*(.192*sin(t*1.624+s*.711)-.183*run+.114*alert+.35*flick);
    ear.rotation.x=s*(.054*cos(t*2.88+s)+.205*flick-.196*alert);
    ear.rotation.z=.088*sin(t*2.2+s)+.356*run;
  }
}

function walk(d) {
  const long=d===tall, spring=d===swift;
  return function pose({joints:j,t,phase,speed,alert,feed,stride}) {
    const move=S(speed,.018,d.gait), trot=S(speed,d.gait,2.92);
    const run=S(speed,2.8,long?6.85:5.61);
    const pace=stride*(1+.72*S(speed,1.2,5.3));
    const rest=feed*(1-move)*(1-alert);
    const browse=S(.5+.5*sin(t*(long ? .62 : 1.02)+.25*sin(t*1.63)),.093,.811);
    const drink=long ? rest*S(sin(t*.288+.31),.665,.927) : 0;
    const graze=drink+(rest-drink)*browse;
    const duty=mix(mix(.588,.416,trot),spring ? .213 : .264,run);
    const p=phase/TAU;
    const fore=spring ? .218 : .346, split=spring ? .045 : .097;
    const end=fore+split+duty, flight=run>0 ? clamp((p-end)/(1-end),0,1) : 0;
    const hop=4*flight*(1-flight)*run*(spring ? .15 : long ? .093 : .102);
    const breath=sin(t*(long?1.68:2.296)+.387*sin(t*1.39));
    const bounce=mix(.011*cos(phase*2+.46),.031*cos(phase+1.14),run);
    const dip=(long ? .178 : d===striped ? .126 : .068)*move + (bounce*move-.003*breath)*d.height + .112*drink;
    const pitch=move*(.013*(1-run)*sin(phase-.24)+run*.059*sin(phase+.517))-.032*drink;
    j.spine.position.y=d.height-dip+.674*hop;
    j.spine.rotation.z=pitch;
    j.spine.scale.z=1+breath*.008;
    // 长颈鹿同侧迈步，斑马步行转对角快步，羚羊奔行时前后蹄相继离地。
    for (const sign of sides) for (const s of sides) {
      const lateral=s>0 ? .5 : 0;
      const walkStart=lateral+(sign>0 ? (long ? .081 : .246) : 0);
      const trotStart=lateral+(sign>0 ? (long ? .017 : .5) : 0);
      const gallopStart=(s>0?split:0)+(sign>0?fore:0);
      const offset=mix(mix(walkStart,trotStart,trot),gallopStart,run);
      const clearance=d.hoof*(.817+run*.874);
      step(j,sign+':'+s,sign,s,fract(p-offset),duty,move,pace,pitch,dip,clearance,sign>0?drink*.291:0);
    }
    look(j,d,move,run,alert,graze,drink,phase,t,pitch);
    const flick=max(0,sin(t*2.396+.31*sin(t*1.31)))**7;
    j.tail.rotation.x=.133*sin(t*2.11)+.206*move*sin(phase)+.34*flick;
    j.tail.rotation.z=-.14*move-.381*run-.471*alert;
    j.plume.rotation.x=.219*sin(t*2.11-.721)+.273*move*sin(phase-.87)+.46*flick;
    j.plume.rotation.z=.073*sin(phase*1.59)*move-.067*cos(t*1.83);
    return hop;
  };
}

export const plainsMotion = {
  giraffe: {stride:tall.stride,pose:walk(tall)},
  zebra: {stride:striped.stride,pose:walk(striped)},
  gazelle: {stride:swift.stride,pose:walk(swift)},
};
