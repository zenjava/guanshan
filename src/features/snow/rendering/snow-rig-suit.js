import * as T from 'three';
import { tailor, ripstop } from './snow-rig-mesh.js';
import { snowHead } from './snow-rig-head.js';

const { sin, cos, PI, abs, atan2 } = Math;
const { smoothstep } = T.MathUtils;
const shellRed = 0xed3215, vermilion = 0xff5219, ember = 0xb52316;
const ink = 0x101929, navy = 0x1c324d, blue = 0x2b4b69, bright = 0x3b637f, rubberBlue = 0x263c52;
const ivory = 0xf2f2e6, amber = 0xffb137, metal = 0x9baeb7;
export const legUpper = .43, legLower = .414, hipWidth = .101;
export const shoulder = .207, shoulderY = .463, upper = .309, lower = .309;
export const soleDrop = .096, soleFore = .043;

function jacket({ shell, cord, oval, blend }, hips, chest) {
  const trunk = blend(hips, chest, -.014, .305);
  shell(hips, navy, [
    [-.118,.065,.08,0,0,.6],[-.089,.156,.113,-.004],[-.057,.179,.131,-.009],
    [.012,.184,.137,-.008],[.074,.173,.129],[.077,0,0],
  ],{ n: 28, folds: .018, power: .85 });
  // Underarm gussets, waterproof zippers and a dropped tail over the seat.
  shell(trunk, shellRed, [
    [-.028,.172,.131],[-.023,.198,.148],[-.012,.201,.149],[.008,.193,.144],
    [.03,.203,.154],[.054,.196,.151],[.07,.187,.147],[.084,.194,.148],
    [.105,.189,.147],[.147,.174,.14],[.182,.181,.145],[.21,.182,.149],
    [.26,.194,.155],[.317,.205,.151],[.359,.214,.156],[.393,.217,.149],
    [.433,.222,.139],[.466,.223,.122],[.486,.203,.11],[.511,.149,.097],[.52,.089,.077],
  ], { n: 40, power: .88, folds: .035,
    warp(p, s, f, a, i) {
      p.y += .006 * sin(3*a + 12*p.y) - .034 * smoothstep(-f,0,1) * (1-smoothstep(p.y,0,.14));
      p.z -= .008 * (1 - smoothstep(p.y,.23,.41));
      if (i < 2) p.color = ember;
      if (i > 14 || f < -.76) p.color = vermilion;
      if (abs(s) > .94 && i < 14) p.color = i < 7 ? ember : 0xca2913;
      p.shade *= 1 - .4 * (i === 6 || i === 9 ? abs(s)**4 : 0);
    },
  });
  // Folded storm hood and a soft neck gaiter under the helmet.
  shell(chest, ink, [[.466,.088,.092],[.516,.096,.092],[.552,.085,.081,.008],[.585,.063,.069,.012]], { n:24, folds:.034 });
  shell(chest, ember, [[.39,.103,.038,-.13],[.433,.148,.069,-.132],[.475,.165,.071,-.117],
    [.502,.158,.078,-.094],[.524,.126,.057,-.081],[.534,.092,.035,-.076]], { n: 24, folds:.063 });
  shell(chest, vermilion, [[.472,.142,.127,-.031],[.491,.139,.129,-.033],[.51,.126,.119,-.025],
    [.534,.13,.119,-.018],[.546,.111,.111,-.011],[.541,.09,.09,-.008]], { n:28, folds:.047,
    warp(p,s,f) { p.y += .025*s*s - .028*f; } });
  const zip = [[0,-.017,.144],[0,.048,.153],[0,.105,.146],[0,.15,.141],[0,.212,.144],
    [0,.315,.155],[0,.37,.158],[0,.429,.143],[0,.466,.126],[0,.51,.105]];
  cord(trunk, ink, zip, .007);
  cord(trunk, amber, zip.map(([x,y,z]) => [x+.006,y,z+.003]), .002);
  oval(chest, metal,0,.469,.13,.009,.015,.006,1);
  cord(chest, ink, [[0,.474,.132],[-.012,.445,.146],[-.008,.432,.151]], .003);
  for (const s of [-1,1]) {
    cord(trunk, ember, [[s*.147,.008,.115],[s*.116,.128,.114],[s*.118,.225,.121],[s*.169,.338,.102],[s*.202,.435,.074]], .004);
    cord(trunk, ink, [[s*.112,.072,.126],[s*.137,.133,.095],[s*.159,.214,.083]], .006);
    cord(trunk, ivory, [[s*.114,.072,.129],[s*.14,.132,.098],[s*.161,.209,.086]], .0017);
    oval(trunk, metal,s*.153,.2,.089,.008,.012,.007,1);
    cord(trunk, amber, [[s*.157,.2,.09],[s*.154,.183,.098],[s*.143,.174,.104]], .0032);
  }
}

function pack({ shell, ribbon, cord, oval, blend }, hips, chest) {
  const strap = blend(hips,chest,.044,.31);
  for (const s of [-1,1]) {
    const path = [
      [s*.175,.101,.07,.019,0,-s*.031],[s*.16,.213,.105,.019,0,-s*.021],
      [s*.131,.314,.138,.026,0,-s*.013],[s*.125,.41,.13,.027,0,-s*.009],
      [s*.141,.479,.097,.027,0,-s*.006],[s*.157,.525,.022,.027,-s*.01,0],
      [s*.153,.521,-.088,.026,-s*.015,0],[s*.116,.451,-.158,.024,0,0],
      [s*.097,.334,-.168,.024,0,0],
    ];
    ribbon(strap, ink, path);
    ribbon(strap, bright, path.slice(1,5).map(([x,y,z,w,a,d]) => [x,y,z+.003,w*.6,a,.6*d]));
    cord(strap, metal, [[s*.119,.284,.146],[s*.129,.366,.147],[s*.129,.423,.133]], .002);
    oval(chest,ink,s*.13,.326,.142,.029,.017,.011,1);
    oval(chest,amber,s*.13,.327,.153,.017,.004,.003,1);
    cord(strap, ink, [[s*.108,.158,-.205],[s*.172,.103,-.111],[s*.198,.103,.001],[s*.166,.122,.094]], .013);
  }
  ribbon(chest, ink, [[0,.315,.158,.135],[0,.335,.158,.135]]);
  oval(chest, blue,0,.324,.161,.029,.017,.009,1);
  oval(chest, amber,.013,.324,.171,.009,.01,.003,1);
  // Low-profile avalanche pack with tapered corners, a shovel pocket,
  // shock cord, embroidered ridge and high-visibility grab loop.
  const back = blend(hips,chest,-.066,.22);
  shell(back, ink, [
    [.052,.054,.018,-.137],[.081,.118,.054,-.143],[.119,.137,.059,-.15],
    [.265,.146,.061,-.161],[.366,.137,.058,-.156],[.41,.116,.052,-.143],[.427,.056,.037,-.139],
  ], { power:.68,n:24 });
  shell(back, blue, [
    [.075,.065,.021,-.187],[.101,.108,.047,-.189],[.143,.118,.049,-.197],
    [.255,.125,.054,-.209],[.334,.118,.053,-.202],[.382,.096,.037,-.196],[.401,0,0,-.184],
  ],{ power:.8,folds:.017,n:26,
    warp(p,s,f,a,i) { if (i < 2 || f > .2 || abs(s) > .91) p.color = navy; } });
  cord(chest, amber, [[-.04,.383,-.208],[-.034,.424,-.209],[.034,.424,-.209],[.04,.383,-.208]],.006);
  for (const s of [-1,1]) {
    cord(back,ink,[[s*.06,.083,-.207],[s*.116,.123,-.211],[s*.122,.26,-.227],[s*.11,.342,-.221],[s*.078,.385,-.215],[0,.393,-.207]],.0055);
    cord(back,metal,[[s*.103,.2,-.241],[s*.106,.257,-.244],[s*.103,.32,-.235]],.0025);
    ribbon(back,vermilion,[[s*.117,.13,-.218,.012,0,s*.011],[s*.126,.214,-.215,.011,0,s*.012],
      [s*.133,.29,-.208,.01,0,s*.011],[s*.105,.367,-.201,.009,0,s*.011]],0,true);
    cord(back,amber,[[s*.055,.114,-.237],[0,.16,-.256],[-s*.079,.207,-.253]],.0034);
    oval(back,ink,s*.079,.208,-.25,.009,.01,.006,1);
    oval(back,ink,s*.056,.115,-.236,.009,.009,.006,1);
  }
  cord(back, ivory, [[-.06,.274,-.259],[-.019,.327,-.258],[.015,.282,-.265]], .0054);
  cord(back, ivory, [[-.002,.264,-.266],[.035,.307,-.26],[.061,.275,-.258]], .0054);
  cord(back, amber, [[-.045,.244,-.266],[.047,.244,-.266]], .003);
}

function trousers({ shell, blend, cord, oval }, hips, { s, thigh, shin, foot }) {
  const x = hipWidth*s;
  const cuff = blend(foot,shin,-.735,-.571);
  const knee = blend(shin,thigh,-.528,-.335), upperHip = blend(thigh,hips,-.086,.062);
  const leg = (u,y,z) => y < -.546 ? cuff(u,y,z) : y < -.18 ? knee(u,y,z) : upperHip(u,y,z);
  shell(leg, navy, [
    [-.735,.065,.067],[-.708,.079,.08],[-.676,.084,.084],[-.659,.078,.081],
    [-.632,.085,.089,-.005],[-.606,.079,.084,-.006],[-.565,.081,.086,-.005],
    [-.533,.079,.085],[-.505,.074,.077],[-.485,.08,.088,.008],[-.455,.08,.09,.009],
    [-.426,.079,.092,.008],[-.398,.085,.094,.003],[-.365,.088,.092],
    [-.347,.084,.089],[-.317,.092,.109],[-.29,.093,.107],[-.24,.095,.11],
    [-.183,.102,.118],[-.132,.106,.12,-.003,-s*.006],[-.08,.112,.127,-.011,-s*.012],
    [-.047,.115,.131,-.014,-s*.019],[.014,.113,.123,-.003,-s*.029],[.051,.073,.091,0,-s*.034],
  ],{ x, n: 24, folds:.047, power:.88,
    warp(p,a,f,t,i) {
      if ((i<3 && a*s < 0) || (f > .44 && i > 7 && i < 14)) p.color = ink;
      if (i > 14 && a*s > .86) p.color = blue;
      p.z += .024 * (1-smoothstep(p.y,-.69,-.57));
      p.y += (i<8 ? .006 : .011) * sin(2*t + 13*p.y);
      p.shade *= 1 - .16 * (i === 3 || i === 8 || i === 14 ? 1 : 0);
    },
  });
  cord(leg, blue, [[x+s*.077,-.641,0],[x+s*.081,-.532,0],[x+s*.083,-.446,-.004],
    [x+s*.091,-.331,-.007],[x+s*.101,-.215,-.011],[x+s*.107,-.138,-.007]], .0038);
  shell(cuff, ink, [[-.731,.081,.079],[-.71,.085,.083],[-.692,.083,.082]], { x, z:.024, folds:.024 });
  shell(cuff, bright, [[-.713,.086,.085],[-.705,.086,.085]], { x, z:.024 });
  const pocket = [[x+s*.079,-.271,-.067],[x+s*.104,-.27,0],[x+s*.079,-.264,.072]];
  cord(thigh,ink,pocket,.006);
  oval(thigh,metal,x+s*.092,-.268,.051,.007,.009,.012,1);
  cord(thigh,vermilion,[[x+s*.094,-.27,.049],[x+s*.102,-.292,.039]],.0032);
}

function boot({ shell, oval, cord }, { s, foot }) {
  const x = s*hipWidth, y = -legUpper - legLower - soleDrop;
  const leather = (color,rows) => shell(foot,color,rows.map(([h,w,d,z]) => [y+h,w,d,z]),
    { x,power:.64,mat:1,n:20 });
  leather(ink,[[0,0,0,soleFore],[0,.063,.149,soleFore],[.031,.066,.151,soleFore]]);
  leather(ivory,[[.03,.066,.151,soleFore],[.04,.066,.151,soleFore],[.049,.064,.146,soleFore]]);
  leather(rubberBlue,[[.048,.065,.145,.043],[.078,.066,.14,.04],[.094,.063,.13,.033],
    [.111,.064,.096,.016],[.138,.064,.073,.007],[.171,.067,.073,.016],[.198,.072,.076,.023],
    [.222,.074,.076,.025],[.226,.06,.064,.025]]);
  for (const h of [.117,.163,.204]) {
    const z = h > .15 ? .024 : .004;
    leather(ink,[[h-.011,.071,.079,z],[h+.009,.073,.081,z]]);
    oval(foot,metal,x+s*.063,y+h,z+.037,.009,.009,.025,1);
    oval(foot,amber,x+s*.072,y+h,z+.037,.004,.006,.017,1);
  }
  for (const z of [.098,.14]) {
    cord(foot, ink, [[x-.059,y+.062,z],[x-.045,y+.094,z-.007],[x,y+.104,z-.011],
      [x+.045,y+.094,z-.007],[x+.059,y+.062,z]],.008,1);
  }
  oval(foot, ink,x+s*.065,y+.095,-.01,.009,.022,.021,1);
  oval(foot, metal,x+s*.074,y+.095,-.01,.004,.014,.014,1);
  cord(foot,vermilion,[[x,y+.062,-.103],[x,y+.118,-.078],[x,y+.203,-.059]],.009,1);
}
function sleeve({ shell, blend, cord, oval, vertex, join }, chest, { s, arm, fore, hand }) {
  const x = s*shoulder, grip = shoulderY-upper-lower;
  const elbow = blend(fore,arm,.079,.23), cap = blend(arm,chest,.432,.555);
  const cloth = (a,y,z) => y < .29 ? elbow(a,y,z) : cap(a,y,z);
  shell(cloth, shellRed, [
    [-.11,.052,.055],[-.093,.06,.062],[-.066,.06,.064],[-.049,.056,.06],
    [-.026,.062,.065],[.013,.067,.071],[.065,.07,.077],[.101,.072,.076],
    [.128,.069,.077,-.006],[.161,.074,.083,-.007],[.185,.077,.08],
    [.21,.074,.078],[.237,.078,.079],[.266,.076,.079],[.291,.078,.082],
    [.323,.081,.086],[.372,.081,.089],[.422,.083,.094],[.46,.082,.091],
    [.49,.071,.078,0,-s*.007],[.513,.052,.061,0,-s*.017],[.527,0,0,0,-s*.025],
  ],{ x,n:22,power:.92,folds:.039,
    warp(p,a,f,t,i) {
      if (i>15 || (a*s>.74 && i>5)) p.color = vermilion;
      if (i<3 || (i<11 && i>5 && f<-.5)) p.color = ember;
      if (i>14 && f<-.42) p.color = 0xff641f;
      p.y += .005*sin(t*3+17*p.y);
    },
  });
  for (const [h,w,c] of [[.277,.025,ink],[.301,.016,ivory],[.319,.009,amber]]) {
    shell(arm,c,[[h,.081,.086],[h+w,.083,.089]], { x,warp(p,a,f) { p.y += .04*f; } });
  }
  cord(arm, ember, [[x+s*.049,.477,.072],[x+s*.08,.43,.035],[x+s*.079,.351,.026]],.0032);
  if (s>0) {
    // A small stitched red-and-gold Chinese flag patch on the upper arm.
    const badge = (u,v) => [x+.089-.007*u*u, .374+.024*v, -.036*u];
    for (const v of [-1,1]) for (const u of [-1,-.5,0,.5,1]) {
      vertex(arm,0xde2910,...badge(u,v));
    }
    join(4,2);
    for (const [u,v,r] of [[5,5,3],[10,2,1],[12,4,1],[12,7,1],[10,9,1]]) {
      const start = r === 3 ? 0 : atan2(5-u,v-5);
      for (const outer of [0,1]) for (let j=0;j<=10;j++) {
        const theta = start+j*PI/5, radius = outer*r*(j%2 ? .382 : 1);
        const [a,b,c] = badge((u+sin(theta)*radius)/15-1,1-(v-cos(theta)*radius)/10);
        vertex(arm,0xffde00,a+.0013,b,c);
      }
      join(10,2);
    }
  }
  shell(fore, ink, [[-.125,.049,.051],[-.105,.063,.065],[-.071,.065,.067]], { x,mat:1 });
  shell(fore, bright, [[-.077,.066,.068],[-.066,.064,.065]], { x,mat:1 });
  // Four independently curved padded fingers around the pole and opposing thumb.
  oval(hand,ink,x,grip,-.014,.045,.065,.052,1,16,10);
  oval(hand,blue,x+s*.029,grip,-.023,.023,.048,.042,1);
  for (let i = 0; i < 4; i++) {
    const y = grip + .038 - i*.023;
    cord(hand, ink, [[x+s*.029,y,-.018],[x+s*.031,y,.017],[x+s*.013,y,.043],
      [x-s*.017,y,.037],[x-s*.024,y,.019]], .014-i*.0007,1,7);
  }
  cord(hand,rubberBlue,[[x-s*.037,grip+.011,-.033],[x-s*.044,grip+.037,.012],
    [x-s*.021,grip+.04,.047],[x,grip+.03,.042]],.018,1,8);
  cord(hand,ivory,[[x+s*.05,grip+.014,-.034],[x+s*.051,grip+.007,-.009]],.003,1);
}

export function createSnowSuit() {
  const parts = tailor(), { bone, finish } = parts;
  const hips = bone('骨盆',0,0), chest = bone('胸背',0,.24), limbs = [];
  jacket(parts,hips,chest);
  pack(parts,hips,chest);
  const head = snowHead(parts);
  for (const s of [1,-1]) {
    const side = s>0 ? '左' : '右';
    const limb = {
      s, thigh:bone(side+'大腿',s*hipWidth,0), shin:bone(side+'小腿',s*hipWidth,-legUpper),
      foot:bone(side+'雪靴',s*hipWidth,-legUpper-legLower), arm:bone(side+'上臂',s*shoulder,shoulderY),
      fore:bone(side+'前臂',s*shoulder,shoulderY-upper), hand:bone(side+'手套',s*shoulder,shoulderY-upper-lower),
    };
    trousers(parts,hips,limb);
    sleeve(parts,chest,limb);
    boot(parts,limb);
    limbs.push(limb);
  }
  const weave = ripstop();
  const materials = [
    { bumpMap: weave, bumpScale: .00038, roughness: .84 },
    { roughness: .53, metalness: .06 },
    { roughness: .135, metalness: .63, envMapIntensity: 1.8 },
  ].map(options => new T.MeshStandardMaterial({ vertexColors:true,side:T.DoubleSide,...options }));
  const mesh = finish('霁雪岭 · 滑雪者', materials);
  // The rig stays inside this local volume in a deep fall or a chair sit.
  // Avoid the first-frame CPU skinning pass used for an automatic bound.
  mesh.boundingSphere = new T.Sphere(new T.Vector3(0,.48,0),2.14);
  mesh.frustumCulled = true;
  function dispose() {
    mesh.skeleton.dispose();
    mesh.geometry.dispose();
    for (const mat of materials) mat.dispose();
    weave.dispose();
  }
  return { mesh, hips, chest, head, limbs, dispose };
}
