import * as T from 'three';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { buildVisitor, contactMap } from '../../player/rendering/walker-visitor.js';
import { createDribbleMotion } from '../domain/basketball-dribble.js';

const { PI, sin, cos, exp } = Math;
const { smoothstep, lerp } = T.MathUtils;
const chalk = 0xfff6db;
const kits = {
  player: { name: '你', number: '7', cloth: 0x214ba3, dark: 0x132757, trim: 0x7cd8ed, skin: 0xc98c67 },
  ai: { name: '阿榕', number: '23', cloth: 0xf26a26, dark: 0x9e341e, trim: 0xffcc70, skin: 0xab6b48 },
};
const sides = [-1, 1];
const cache = new Map();

// The embroidery, number and contrast panels travel on the same surface as
// the vest. Their weights are evaluated at each vertex, including the waist.
function jersey({ trunk, point, connect, profile, neck, hips }, kit) {
  const { cloth, dark, trim, skin } = kit;
  profile(hips, dark, [
    [.848,.061,.055], [.866,.119,.093,-.008], [.918,.155,.111,-.004],
    [.965,.155,.114], [1.002,.14,.10], [1.007,0,0],
  ], { power:.88, folds:.016 });
  profile(neck, skin, [
    [1.34,.119,.083], [1.397,.113,.086], [1.439,.086,.069], [1.468,.059,.062],
    [1.50,.054,.056,.006,0,.72], [1.554,.053,.057,.014,0,.58],
  ], { mat:1 });
  const rows = [
    [.916,.163,.118], [.924,.17,.126], [.952,.169,.123], [1.017,.151,.112],
    [1.062,.154,.109], [1.127,.157,.113], [1.184,.16,.119], [1.244,.177,.132],
    [1.303,.191,.133], [1.348,.198,.122], [1.389,.202,.108], [1.415,.199,.094],
    [1.432,.168,.082], [1.449,.083,.074], [1.452,.067,.069],
  ];
  function stitch(angle, h, col, offset) {
    let k = 1;
    while (k < rows.length - 1 && rows[k][0] < h) k++;
    const l = rows[k-1], r = rows[k], f = (h-l[0]) / (r[0]-l[0]);
    const s = sin(angle), c = cos(angle), high = smoothstep(h,1.35,1.452);
    const y = h - high * (.086 * Math.max(0,c) ** 5 + .018 * Math.max(0,-c) ** 3)
      + .005 * sin(3*angle + 7*h) * (1 - smoothstep(h,.95,1.05));
    const wrinkle = (.009*sin(9*angle + h*20) + .008*sin(15*angle - h*16)) *
      (1 - .76*smoothstep(h,1.045,1.23));
    const x = s * (lerp(l[1],r[1],f) * (1+wrinkle) + offset);
    const z = c * (lerp(l[2],r[2],f) * (1+wrinkle) + offset);
    const shade = (1+wrinkle*3) * (1-.18*s**6) * (1-.14*high);
    point(x,y,z,trunk,col,shade,.18*angle,h);
  }
  function panel(t0,t1,y0,y1,col,depth,cols=6,lines=4,slant=0) {
    for (let j=0;j<=lines;j++) {
      const v=j/lines;
      for(let i=0;i<=cols;i++) stitch(lerp(t0,t1,i/cols)+slant*v,lerp(y0,y1,v),col,depth);
    }
    connect(cols,lines);
  }
  for (const [h] of rows)
    for(let i=0;i<=72;i++) stitch(2*PI*i/72,h,cloth,0);
  connect(72,rows.length);
  panel(0,2*PI,.924,.937,dark,.002,72,1);
  panel(0,2*PI,.939,.944,trim,.002,72,1);
  panel(0,2*PI,1.444,1.452,chalk,.002,72,2);
  panel(0,2*PI,1.438,1.444,trim,.002,72,1);
  for(const s of sides) {
    const t=s*PI/2;
    panel(t-.205,t+.205,.945,1.344,dark,.003,7,22);
    panel(t-.212,t-.172,.945,1.341,trim,.004,2,22);
    panel(t+.172,t+.212,.945,1.341,trim,.004,2,22);
    panel(t-.675,t+.675,1.409,1.437,chalk,.003,18,8);
    panel(t-.64,t+.64,1.4,1.407,trim,.003,18,3);
  }
  // Block numerals on both sides, with a contrasting stitched outline.
  for (const face of [0,PI]) {
    const size = face ? 1 : .74, baseline = face ? 1.082 : 1.119;
    for(let i=0;i<kit.number.length;i++) {
      const digit = kit.number[i];
      const at = face + (i-(kit.number.length-1)/2)*.615*size;
      for (const border of [true,false]) {
        const w=border ? .017 : 0, h=border ? .004 : 0;
        const paint = (x,y,dx,dy,skew=0) => panel(
          at+(x-w)*size, at+(x+dx+w)*size,
          baseline+(y-h)*size,baseline+(y+dy+h)*size,
          border ? dark : chalk,border ? .004 : .006,6,Math.max(2,Math.ceil(dy*85)),skew*size,
        );
        paint(-.23,.155,.46,.034);
        if (digit === '7') {
          paint(-.19,0,.157,.159,.263);
        } else {
          paint(-.23,0,.46,.033);
          paint(-.23,.077,.46,.033);
          paint(.071,.095,.159,.08);
          paint(digit==='2'?-.23:.071,.016,.159,.075);
        }
      }
    }
    // Two stitched ridgelines echo the foothills around the village.
    for (const s of sides) {
      const x=face+(s===1?.04:-.18);
      panel(x-.027,x+.027,1.296,1.319,chalk,.004,2,3,-s*.116);
      panel(x+.205-.027,x+.205+.027,1.296,1.319,trim,.004,2,3,-s*.116);
    }
  }
}

function lowerBody({ profile, blend, cord, hips }, { s, leg, shin, foot }, kit) {
  const x = s * .092;
  const { skin, cloth, dark, trim } = kit;
  // A flexible patella, calf belly and taper to the achilles.
  const knee = blend(shin,leg,.437,.561);
  profile(knee,skin,[
    [.135,.032,.037], [.206,.035,.044,-.006], [.262,.043,.052,-.01],
    [.328,.052,.063,-.013], [.379,.054,.063,-.01], [.434,.048,.052,.001],
    [.464,.05,.052,.005], [.491,.054,.059,.009], [.512,.054,.061,.011],
    [.535,.056,.058,.004], [.589,.066,.072], [.656,.073,.086], [.728,.075,.084],
  ],{x,mat:1,n:22});
  const shorts=(x,y)=>[leg,hips,smoothstep(y,.812,.969)];
  profile(shorts,cloth,[
    [.56,.078,.087,.003], [.566,.084,.097,.004], [.58,.083,.096,.002],
    [.612,.08,.093], [.701,.08,.098], [.778,.088,.105,-.003,-s*.002],
    [.833,.093,.111,-.009,-s*.009], [.887,.091,.116,-.01,-s*.02],
    [.94,.079,.105,-.005,-s*.024], [.955,.058,.075,0,-s*.025],
  ],{x,power:.88,folds:.03});
  profile(leg,dark,[[.563,.085,.099,.003],[.588,.085,.098,.002]],{x,power:.89});
  profile(leg,chalk,[[.588,.084,.097,.002],[.595,.084,.097,.002]],{x,power:.89});
  for (const sign of sides) cord(shorts, sign===1 ? chalk:trim, [
    [s*.174,.582,.011*sign], [s*.17,.664,.011*sign],
    [s*.179,.784,.011*sign], [s*.171,.858,.011*sign], [s*.157,.922,.011*sign],
  ], .0055,0);
  profile(shin,chalk,[
    [.099,.041,.046], [.15,.039,.046], [.177,.039,.048,-.003], [.184,.037,.046,-.005],
    [.214,.038,.048,-.006], [.244,.044,.053,-.008], [.27,.046,.056,-.01],
    [.278,.044,.054,-.01],
  ],{x,folds:.017});
  for (const [h,c] of [[.239,cloth],[.255,dark]]) {
    const w = .045+(h-.239)*.12;
    profile(shin,c,[[h,w,w+.01,-.009],[h+.007,w+.0006,w+.011,-.009]],{x});
  }
  const shoe = { x, power:.78, mat:1, warp(u,a,b) {u.y+=Math.max(0,b-.57)**2*.065;} };
  profile(foot,dark,[[.001,0,0,.06],[.002,.057,.136,.06],[.009,.062,.14,.06],[.017,.064,.14,.06]],shoe);
  profile(foot,chalk,[[.016,.064,.141,.06],[.032,.064,.141,.06],[.039,.062,.14,.06]],shoe);
  profile(foot,kit===kits.ai?dark:0xe5ede5,[
    [.035,.063,.14,.06], [.054,.062,.135,.058], [.073,.057,.117,.042],
    [.09,.054,.086,.022], [.106,.056,.074,.011], [.129,.052,.064,.006],
    [.135,.046,.052,.005], [.121,.031,.03,.002],
  ],shoe);
  for(const side of sides) {
    cord(foot,cloth,[[x+side*.047,.073,-.043],[x+side*.059,.062,.02],
      [x+side*.063,.042,.093],[x+side*.051,.054,.141]],.0075);
    cord(foot,trim,[[x+side*.041,.031,-.06],[x+side*.061,.03,.042],
      [x+side*.063,.03,.086]],.003);
  }
  for (let i=0;i<5;i++) {
    const z=.112-.014*i,y=.081+.007*i;
    cord(foot,kit===kits.ai?chalk:dark,[[x-.032,y-.013,z],[x,y+.0025,z],[x+.032,y-.01,z-.006]],.0027,1,5);
  }
  cord(foot,cloth,[[x,.079,-.071],[x,.126,-.058],[x,.144,-.048],[x,.13,-.042]],.0055);
}

function upperBody({ bone, profile, cord, egg, blend, chest }, limb, kit) {
  const { arm, elbow, hand, s } = limb;
  const { skin, cloth, trim } = kit;
  profile(blend(arm,chest,1.389,1.448),skin,[
    [1.139,.041,.046,0,.231*s],[1.182,.048,.052,.001,.224*s],
    [1.228,.054,.062,.003,.216*s],[1.272,.055,.069,.003,.209*s],
    [1.32,.056,.065,-.001,.202*s],[1.356,.062,.069,0,.198*s],
    [1.389,.063,.073,0,.191*s],[1.411,.055,.062,0,.182*s],
    [1.432,.037,.047,0,.17*s],[1.436,0,0,0,.165*s],
  ],{mat:1});
  const forearm=(x,y)=>y<.93?[hand,elbow,smoothstep(y,.82,.895)]:[elbow,arm,smoothstep(y,1.052,1.15)];
  profile(forearm,skin,[
    [.829,.022,.029,0,.246*s], [.889,.026,.031,0,.248*s], [.949,.03,.038,0,.247*s],
    [1.002,.039,.046,0,.244*s], [1.061,.043,.05,0,.241*s], [1.093,.039,.043,-.003,.236*s],
    [1.111,.038,.043,-.002,.234*s], [1.154,.045,.051,0,.229*s], [1.2,.046,.049,0,.221*s],
  ],{mat:1,n:22});
  if ((kit===kits.ai) === (s<0)) {
    profile(elbow,cloth,[[.9,.027,.035],[.905,.029,.036],[.952,.033,.041],[.959,.031,.04]],{x:.247*s});
    profile(elbow,trim,[[.944,.033,.041],[.95,.034,.042]],{x:.247*s});
  }
  profile(hand,skin,[
    [.756,.012,.033], [.773,.019,.041], [.79,.021,.043,.001],
    [.818,.021,.037,.004], [.843,.023,.031], [.86,.023,.031],
  ],{x:.246*s,mat:1,n:18});
  const digits = limb.digits = [];
  for (let j=0;j<5;j++) {
    const thumb=j===4;
    const len=[.072,.079,.073,.059,.068][j];
    const x = s*(thumb ? .234 : .246), y=thumb ? .809 : .773, z=thumb ? .031 : .028-.0185*j;
    const mid=[x-(thumb ? .006 : .002)*s,y-len*.52,z+(thumb ? .016 : 0)];
    const end=[x-(thumb ? .015 : .005)*s,y-len,z+(thumb ? .017 : 0)];
    const suffix=(j===1?'':['index','','ring','little','thumb'][j]+' ')+s;
    const base=bone(hand,'Knuckles '+suffix,x,y,z);
    const tip=bone(base,'Fingertips '+suffix,...mid);
    const bend=(x,h)=>h>mid[1]+.011
      ? [base,hand,smoothstep(h,y-.01,y+.012)]
      : [tip,base,smoothstep(h,mid[1]-.01,mid[1]+.011)];
    const radius=thumb ? .011 : .0092-j*.00046;
    cord(bend,skin,[[x,y+.01,z],[x,y-.005,z],mid,end],radius,1,9);
    egg(tip,skin,...end,radius,radius,radius,1,9,6);
    digits.push({base,tip,end:new T.Vector3(...end).sub(tip.userData.home),radius});
  }
}

function uniform(parts, kit) {
  const { bone, hips, chest, limbs, profile, head, point } = parts;
  jersey(parts,kit);
  for(const s of sides) {
    const leg=bone(hips,'Thigh '+s,.092*s,.927);
    const shin=bone(leg,'Calf '+s,.092*s,.501);
    const foot=bone(shin,'Boot '+s,.092*s,.083);
    const arm=bone(chest,'Upper arm '+s,.188*s,1.382);
    const elbow=bone(arm,'Elbow '+s,.235*s,1.098);
    const hand=bone(elbow,'Wrist '+s,.246*s,.85);
    const limb={s,leg,shin,foot,arm,elbow,hand};
    limbs.push(limb);
    lowerBody(parts,limb,kit);
    upperBody(parts,limb,kit);
  }
  if (kit===kits.ai) {
    profile(head,chalk,[
      [1.634,.08,.095,-.003],[1.637,.082,.097,-.003],
      [1.654,.081,.096,-.003],[1.656,.078,.094,-.003],
    ],{n:46,warp(u,s,f){u.y+=.005*f;}});
    profile(head,kit.cloth,[[1.64,.083,.098,-.003],[1.644,.083,.098,-.003]],
      {n:46,warp(u,s,f){u.y+=.005*f;}});
  }
  // Deform the skull, eyes and overlying hair together, retaining UVs. The
  // player's swept crest and Arong's cropped temples have different profiles.
  return (x,y,z,b,c,ao,u,v) => {
    const hair=c<0x300000, lift=smoothstep(y,1.646,1.734);
    if (kit===kits.ai) {
      x*=1+.088*exp(-((y-1.55)**2)/.0017);
      z+=.005*smoothstep(z,.04,.095)*exp(-((y-1.523)**2)/.0011);
      if(hair) {
        x*=.99;
        y-=.006*lift;
        z-=.005*lift;
      } else ao*=.79;
    } else if(hair) {
      x+=.011*lift*lift;
      y+=lift*(.01+.009*smoothstep(z,-.02,.09));
      z-=.007*lift;
    }
    point(x,y,z,b,c,ao,u,v);
  };
}

// Replay clones share immutable geometry, texture atlases and materials only.
// Bone transforms, foot locks, hand samples and the skeleton texture are private.
function resources(id) {
  let entry=cache.get(id);
  if (!entry) {
    const template=buildVisitor(parts=>uniform(parts,kits[id]));
    const plane=new T.PlaneGeometry(.34,.49);
    const texture=contactMap();
    entry={template,plane,texture,users:0};
    cache.set(id,entry);
  }
  entry.users++;
  return entry;
}

export const rigVersion=1;
export function createBasketballRig(id='player') {
  if (!Object.hasOwn(kits,id)) throw new Error('Unknown basketball player '+id);
  const resource=resources(id), src=resource.template;
  const group=new T.Group(), mesh=cloneSkeleton(src.mesh);
  group.name='球场 · '+kits[id].name+' '+kits[id].number;
  mesh.name=group.name+' · 球衣';
  group.add(mesh);
  const bones=mesh.skeleton.bones;
  const copy=(b)=>bones[b.userData.id];
  const limbs=src.limbs.map(l=>{
    const shadow=new T.Mesh(resource.plane,new T.MeshBasicMaterial({
      map:resource.texture,color:0x171714,transparent:true,depthWrite:false,opacity:.34,
      polygonOffset:true,polygonOffsetFactor:-1,
    }));
    shadow.rotation.order='YXZ';
    shadow.rotation.x=-PI/2;
    group.add(shadow);
    return {
      s:l.s,leg:copy(l.leg),shin:copy(l.shin),foot:copy(l.foot),arm:copy(l.arm),
      elbow:copy(l.elbow),hand:copy(l.hand),shadow,
      digits:l.digits.map(d=>({...d,base:copy(d.base),tip:copy(d.tip)})),
    };
  });
  const model={group,mesh,limbs,bones};
  for(const key of ['hips','torso','chest','neck','head','tails','hemFront']) model[key]=copy(src[key]);
  const motion=createDribbleMotion(id,model);
  let disposed=false;
  return {
    id,group,mesh,rigVersion,...motion,
    dispose() {
      if (disposed) return;
      disposed=true;
      group.removeFromParent();
      for(const l of limbs) l.shadow.material.dispose();
      mesh.skeleton.dispose();
      if(--resource.users) return;
      cache.delete(id);
      resource.texture.dispose();
      resource.plane.dispose();
      src.mesh.skeleton.dispose();
      src.mesh.geometry.dispose();
      // The face atlas belongs to the village, the woven texture to this kit.
      src.mesh.material[0].map.dispose();
      for (const m of src.mesh.material) m.dispose();
    },
  };
}
