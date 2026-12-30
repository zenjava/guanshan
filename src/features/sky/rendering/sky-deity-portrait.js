import { MathUtils,Vector3 } from 'three';
import { beard, warriorCrown, courtCrown } from './sky-deity-crowns.js';
import { faceSculpt } from '../../tour/rendering/heritage-host-face.js';
import { tiles } from '../../../world/graphics/surfaces.js';
import { gilt, pearl, satin, sides, tau } from './sky-deity-craft.js';

const { sin, cos, abs, exp, PI, sign, max } = Math;
const { lerp, smoothstep } = MathUtils;
const bell = (x, r) => exp(-x*x/(r*r));

// Facial proportions are independent of the armour, shoulder span and
// overall height. Keep the corneas and ears registered with the skull.
//             jaw, cheeks, chin, iris spacing, lid slant, bridge, warmth
const contours = {
  ziya:  [ .96, .981, -.003,  .0004, -.0018, .003, .86 ],
  yang:  [ .957,.989, -.001, -.0003,  .0019, .003, 1.05],
  nezha: [ .871,1.034, .009,  .0011,  .0011,-.004, 1.12],
  lei:   [1.128,1.049,-.002,  .0022,  .0034, .004, .74 ],
  taiyi: [1.063,1.071, .002, -.0006, -.0011, .001, .99 ],
  jing:  [1.082,1.014,-.001,  .0012,  .0011, .002, .88 ],
  wenzhong:[1.01,.986,-.005, -.0016,  .0031, .004, .78 ],
  gongming:[1.12,1.047,.003,  .0015, -.0006, .003, .60 ],
  tuxing:[1.089,1.061, .004, -.0021,  .0007,-.002, .78 ],
  huang: [1.045,1.023,-.001,  .0013,  .0023, .002, .882],
};

function whiskers(p,kit) {
  const { bone, head, stroke } = p;
  const silver = [0xd6d1be,0xb5aea1,0xf1eede,0x9e9b91,0xe1e1db];
  const beard = p.beard = bone(head, '雪髯', 0,1.506,.089);
  const tip = p.beardTip = bone(beard, '髯梢', 0,1.365,.174);
  const hair = (x,y) => y > 1.44 ? [beard,head,smoothstep(y,1.474,1.522)]
    : [beard,tip,1-smoothstep(y,1.26,1.414)];
  // Layer the hair from the jaw to the wind-blown, bifurcated ends.
  for (let i = -13; i <= 13; i++) {
    const k = i / 13, depth = 1-k*k;
    const round=kit.id==='taiyi';
    const x = k * .056, wave = sin(1.24*i), length = round?.153+.084*depth+.024*wave:.22+.15*depth+.034*wave;
    stroke(hair, silver[(i+15)%5], [
      [x,1.506 + k*k*.039,.086 - .047*k*k],
      [x*1.01,1.476 + k*k*.022,.114 - .032*k*k],
      [x*.91+.004*wave,1.43,.153 - .019*k*k],
      [x*.7-.004,1.39-.2*length,.181 - .017*k*k+.006*wave],
      [x*.51+.007*wave,1.44-.69*length,.191 - .011*k*k+.012*wave],
      [x*(round?.79:.32)+.014*wave,1.49-length,.207+.012*wave],
    ],.009 + .004*depth,{depth:.008, start:.55, end:.013, ridges:.24, n:9, steps:18, twist:.7*wave});
  }
  for (const s of sides) {
    for (let i=0;i<7;i++) {
      stroke(hair,silver[i%5],[
        [.003*s,1.554+i*.0008,.0935], [.016*s,1.551+i*.0009,.097],
        [.032*s,1.540+i*.0013,.094],[(.038+.003*i)*s,1.499,.108-.004*i],
        [(.044+.003*i)*s,1.451+.004*i,.149-.004*i],[.072*s,1.408+.009*i,.146],
      ],.0045,{depth:.0038, start:.18, end:.02, ridges:.2, steps:14});
      stroke(head,silver[(i+2)%5],[
        [.010*s,1.619+i*.00065,.091], [.025*s,1.621+i*.00085,.088],
        [.045*s,1.622+i*.001,.078], [.061*s,1.615+i*.0016,.060],
        [(.075+.002*i)*s,1.601+.003*i,.044],
      ],.0024,{depth:.0022,start:.21,end:.02,ridges:.23,steps:10});
    }
    stroke(head,0xcfcabc,[[.070*s,1.618,.025],[.071*s,1.582,.027],
      [.063*s,1.545,.034],[.05*s,1.497,.074]],.011,{ridges:.22,end:.12,twist:.9});
  }
}

function locks(p, kit) {
  const { stroke, head, bone, egg, ring } = p;
  const { id, hair, metal, gem, lining } = kit;
  const old=kit.elder, twin=id==='nezha', lady=kit.lady, thunder=id==='lei';
  function coil(x,y,z,w,h,d) {
    egg(head,hair,x,y,z,w,h,d,satin,22,14);
    for (let i = 0; i < 17; i++) {
      const a = tau*i/17;
      const path = [];
      for (let j = 0; j <= 7; j++) {
        const t = j/7, q = t*PI, f = a + t*1.46;
        path.push([x+w*sin(f)*sin(q),y-h*cos(q),z+d*cos(f)*sin(q)]);
      }
      stroke(head,hair,path,w*.106,{ n:7,steps:12,start:.17,end:.11,ridges:.44,twist:1.5 });
    }
  }
  if (twin) {
    for (const s of sides) {
      coil(s*.074,1.73,-.033,.051,.055,.053);
      for (let i=0;i<3;i++) {
        ring(head,i===1 ? lining : metal,[s*.06,1.696+i*.006,-.031],.049,.0036,
          { a:[1,-.33*s,0], b:[0,0,1], steps:25 });
      }
      p.sash(head,'朱绦 '+s,[[s*.09,1.711,-.052],[s*.138,1.664,-.097],
        [s*.167,1.585,-.16],[s*.213,1.54,-.222]],.014,lining,metal,{phase:s*2});
    }
  } else if (thunder) {
    for (let i=-8;i<=8;i++) {
      const k=i/8, spike=.054+.047*cos(k*PI*.45)+.008*sin(i*3.6);
      stroke(head,hair,[[.059*k,1.666,.049],[.074*k,1.711-.025*k*k,.023],
        [.084*k,1.73+.46*spike,-.053],[.106*k,1.73+spike,-.158-.025*sin(i)]],
      .019,{depth:.021,n:9,start:.17,end:.005,curve:.36,ridges:.35,twist:.85*k});
    }
  } else {
    const tall=id==='qiong'||id==='yun',short=kit.beard||id==='deng';
    coil(0,tall?1.761:short?1.72:1.74,-.045,lady?.063:.047,tall?.087:short?.039:.061,lady?.064:.051);
    for (let i=0;i<3;i++) ring(head,i===1?gem:metal,[0,1.718+.008*i,-.044],lady?.068:.051,.0048,{b:[0,0,1]});
    if (old || lady&&id!=='deng') {
      stroke(head,metal,[[-.122,1.734,-.041],[0,1.756,-.039],[.137,1.781,-.031]],.0038,{mat:gilt,start:.04});
      egg(head,gem,.137,1.781,-.031,.013,.011,.011);
    }
  }
  if (!twin && !thunder) {
    const drop = p.hairRoot = bone(head,'束发',0,1.653,-.093);
    const end = p.hairEnd = bone(drop,'披发',0,1.398,-.189);
    const bind = (x,y) => y > 1.54 ? [head,drop,1-smoothstep(y,1.537,1.657)]
      : [drop,end,1-smoothstep(y,1.272,1.481)];
    for (let i = -8; i <= 8; i++) {
      const f = i/8, a = sin(i*2.675), w = (lady?.081:.052)*f;
      const length = (old?.41:id==='deng'?.51:id==='longji'?.86:lady?.69:kit.beard?.35:.53) + .052*a - .09*f*f;
      stroke(bind, hair,[[.055*f,1.691,-.062],[.062*f,1.573,-.099+.016*f*f],
        [w,1.449,-.167+.019*f*f],[w*1.12+.011*a,1.492-length*.49,-.21+.016*a],
        [w*1.31-.024,1.61-length*.85,-.256+.021*a],[w*.95+.031*a,1.56-length,-.319+.03*a]],
      lady?.017:.013,{n:10,depth:.016,start:.34,end:.009,steps:19,ridges:.39,twist:a*.77});
    }
  }
  for (const s of sides) {
    if (old) continue;
    const length = lady?(id==='deng'?.136:.216):thunder?.088:.112;
    for (let i=0;i<5;i++) {
      const k = i / 5, x = (.066+.008*k)*s;
      stroke(head,hair,[[x*.79,1.681,.041],[x,1.652,.052],[x*1.09,1.607,.032],
        [x*1.116,1.632-length*.74,.033],[x*(lady?1.17:.95),1.648-length-.017*k,.046+.022*k]],
        .0053,{start:.21, end:.02,ridges:.26,twist:-.6*s});
    }
    if (lady || twin) {
      // Swept pin curls break up the hairline above the temples.
      for (let i=0;i<7;i++) {
        const k=i/6;
        stroke(head,hair,[[s*.011,1.711-.015*k,.041],[s*(.024+.014*k),1.687-.019*k,.083],
          [s*(.056+.013*k),1.675-.023*k,.068],[s*.078,1.64-.021*k,.029],[s*.081,1.602-.032*k,-.013]],
        .0067,{depth:.005,start:.2,end:.04,steps:11,ridges:.4});
      }
    }
  }
}

function headdress(p, kit) {
  const { head, leaf, stroke, jewel, egg, ring, blossom, bone } = p;
  const { id, metal, gem, lining, trim } = kit;
  const lady=kit.lady, general=id==='yang', thunder=id==='lei';
  if(kit.beard){
    beard(p,kit);
    warriorCrown(p,kit);
    return;
  }
  if (kit.elder) {
    whiskers(p,kit);
    if(id==='taiyi')courtCrown(p,kit);
    blossom(head,[0,1.733,.013],.026,metal,gem,7);
    return;
  }
  if (id==='nezha') {
    for (let i=-1;i<=1;i++) leaf(head,lining,[0,1.638,.0904],[.011*i,1.662-.011*abs(i),.0887],
      .0039,{mat:satin,depth:.0016,bend:-.002*i,rise:.0014,steps:5});
    for (let i=-2;i<=2;i++) leaf(head,metal,[0,1.685,.089],[.022*i,1.713-.004*i*i,.071],
      .007,{rise:.007,bend:-.005*i});
    jewel(head,gem,[0,1.691,.092],.0065,metal,.01);
  }
  if(lady)courtCrown(p,kit);
  if (general || lady || thunder) {
    const crest = thunder ? 1.669 : 1.688;
    const extent=general?.169:id==='yun'?.147:id==='deng'?.102:.123;
    for (const s of sides) {
      const band = [[0,crest-.022,.092],[.046*s,crest-.012,.079],[.073*s,crest-.013,.052],
        [.085*s,crest-.024,.009],[.072*s,crest-.021,-.055],[0,crest-.025,-.106]];
      stroke(head,metal,band,.011,{depth:.005,mat:gilt,axis:[0,1,0],n:10,steps:18});
      const feathers=id==='deng'?2:id==='yun'?6:id==='bi'?3:4;
      for (let i=0;i<feathers;i++) {
        const y = crest+.02+i*(general?.024:.019);
        const x = s*(extent - i*(lady?.012:.019));
        const root = [.049*s,crest-.012,.078];
        leaf(head,i%2===0?metal:trim,root,[x,y,.003],.0123,
          {bend:.017*s,rise:.021,border:metal,steps:9});
        if (lady) egg(head,i%2?pearl:gem,x,y,.003,.0046,.0052,.0044,satin,8,5);
      }
      if (general) {
        leaf(head,metal,[.083*s,crest-.013,.035],[.086*s,1.569,-.009],.016,
          {axis:[s,0,.3], bend:.017*s,border:trim});
      }
      if (lady) {
        const pendants=id==='deng'?0:id==='bi'?1:id==='yun'?3:2;
        for(let j=0;j<pendants;j++) {
          const x=s*(.104+j*.016), y=1.731-.009*j;
          const d = bone(head,'步摇 '+s+' '+j,x,y,.016);
          p.drops.push({ d,s,j });
          stroke(head,metal,[[.065*s,1.694,.051],[x,1.728,.021],[x,y,.016]],.0014,{mat:gilt});
          const h=.107+.021*j;
          stroke(d,metal,[[x,y,.016],[x,y-h,.016]],.00082,{mat:gilt,steps:1,n:5});
          for(let k=1;k<=6;k++) egg(d,pearl,x,y-k*h/6,.016,.0027,.0029,.0027,satin,7,4);
          jewel(d,j===1?gem:pearl,[x,y-h-.011,.016],.0046,metal,.0095);
        }
      }
    }
    for (let i=-2;i<=2;i++) leaf(head,i%2===0?trim:metal,[0,crest-.026,.094],
      [.031*i,crest+(thunder?.058:id==='deng'?.067:id==='qiong'?.139:lady?.109:.145)-.023*abs(i),-.002],
      general?.016:.012,{rise:.038,bend:-.007*i, border:metal, steps:11});
    blossom(head,[0,crest+.011,.095],.032,metal,gem,lady?9:6);
    if (general) {
      // A vertical third eye, with a recessed socket and two gilt lids.
      leaf(head,0x4b291a,[0,1.623,.091],[0,1.662,.091],.0104,{mat:satin,depth:.0027});
      for (const s of sides) stroke(head,metal,[[0,1.622,.092],[.009*s,1.641,.094],
        [.004*s,1.656,.093],[0,1.664,.092]],.0016,{mat:gilt,start:.08,end:.04,steps:11});
      jewel(head,gem,[0,1.641,.095],.0051,metal,.0071);
    } else if (lady) {
      const dye=id==='longji'||id==='bi'?gem:0xb93b44;
      leaf(head,dye,[0,1.633,.091],[0,1.651,.091],.0037,{mat:satin,depth:.0014});
      if(id==='yun'||id==='longji')for(const s of sides)leaf(head,dye,[0,1.634,.091],[s*.008,1.643,.091],.0019,{mat:satin});
    }
  }
  for(const s of sides) {
    const h=thunder?.019:lady?.013:.009;
    ring(head,metal,[.084*s,1.568-h,0],h,.0019,{ry:h*1.2,steps:16});
    if(lady) jewel(head,gem,[.084*s,1.523,0],.0048,metal,.013);
    if(thunder) {
      for(let j=0;j<3;j++) stroke(head,j===1?gem:metal,[
        [.046*s,1.582-.006*j,.079],[.056*s,1.586-.006*j,.071],
        [.064*s,1.592-.006*j,.056],[.071*s,1.602-.006*j,.044]],
      .0019,{mat:gilt,start:.02,end:.05});
    }
  }
}

export function portrait(p,kit) {
  const { head, bone, point } = p;
  const { id } = kit;
  p.drops = [];
  const jaw = p.jaw = bone(head,'下颌',0,1.556,.007);
  const lid = p.lid = bone(head,'眼睑',0,1.601,.078);
  locks(p,kit);
  headdress(p,kit);
  return (x,y,z,b,c,ao,u,t) => {
    if (c < 0x300000) {
      const tone = kit.elder ? .91 + (c%16)*.023 : .74+(c%16)*.047;
      const lift = smoothstep(y,1.65,1.738);
      const width=kit.lady?1.011:lerp(1, contours[id][1],.78);
      point(x*width,y+lift*(id==='lei'?.014:.003),z,b,kit.hair,ao*tone,u,t);
      return;
    }
    const X=abs(x), j=smoothstep(1.595-y,0,.075);
    const face=smoothstep(z,.026,.059);
    const eye=bell(X-.031,.021)*bell(y-1.604,.013)*face;
    let bind=b;
    if (y<1.56) bind=[head,jaw,face*(1-smoothstep(y,1.532,1.540))];
    else if (y>1.584 && y<1.621 && !kit.lady) {
      const w=(1-smoothstep(abs(X-.0315),.014,.023))*(1-smoothstep(abs(y-1.604),.005,.016));
      bind=[head,lid,w*face];
    }
    if (kit.lady) return point(x,y,z,bind,c,ao,u,t);
    const [jawWidth,cheeks,chin,spacing,slant,nose,warmth]=contours[id];
    const cheek=bell(y-1.584,.022)*bell(X-.039,.025)*face;
    const bridge=bell(y-1.574,.02)*bell(X,.012)*face;
    const brow=bell(y-1.619,.009)*bell(X-.032,.027)*face;
    let nx=x*lerp(cheeks,jawWidth,j)+spacing*eye*sign(x);
    let ny=y+chin*j*j+slant*(X-.031)/.015*(eye+.79*brow);
    let nz=z+nose*bridge;
    if(kit.elder||id==='wenzhong') {
      const line=bell(X-(.019+(1.565-y)*.46),.002)*bell(y-1.55,.025)*face;
      const wrinkle=bell(y-1.649,.015)*bell(X,.042)*face*Math.pow(.5+.5*cos(840*y+3800*x*x),5);
      nz-=.0037*cheek+.0026*line+.00069*wrinkle;
      ao*=1-.23*line-.19*wrinkle-.14*eye;
    } else if(id==='lei') {
      nz+=.0027*cheek+.003*brow;
      ao*=1-.27*eye;
    } else if(id==='yang'||id==='jing'||id==='huang') {
      nz+=.0025*brow-.0016*bell(y-1.55,.013)*cheek;
      ao*=1-.09*eye;
    } else if(id==='nezha'||id==='tuxing'){
      ny+=(y-1.604)*.19*eye;
      nz+=.0028*cheek;
      ao*=1+.07*cheek;
    }
    // Keep the brow, mouth and nasolabial folds registered to the skin.
    // The UVs supplied by sculptHead refer to the 1254-pixel portrait.
    const grin=id==='nezha'?.0023:id==='taiyi'?.0025:id==='yang'?.00127:id==='tuxing'?.00145:.00035;
    const upturn=bell(y-1.536,.01)*bell(X-.026,.014)*face;
    ny+=grin*upturn;
    const lowerLip=bell(y-1.529,.006)*bell(X,.026)*face;
    nz-=lowerLip*(id==='nezha'?.0022:.00094);
    const tint=!tiles['walker-skin']?c:id==='nezha'?0xffefe9:id==='gongming'?0xf2d6bf:id==='yang'?0xffeee8:id==='wenzhong'?0xf7dfd6:c;
    const flush=max(0,.19*cheek-.044*eye);
    const base=id==='nezha'||id==='yang'?.95+.11*flush:1;
    const vLift=upturn*grin/(.000166*1254*6.5);
    point(nx,ny,nz,bind,tint,ao*warmth*base,u,t+vLift);
  };
}

// The skull and corneas are disjoint material groups with the ears
// interleaved in the vertex stream. Rebuild only their normals after the
// second sculpt. Recalculating the rest of the mesh would split the UV
// seams that the garment builder has already smoothed.
function soften(g,start,end) {
  const {position,normal}=g.attributes;
  const a=new Vector3(),b=new Vector3(),c=new Vector3(),n=new Vector3();
  normal.array.fill(0,start*3,end*3);
  const index=g.index.array;
  for(const m of [3,4]){
    const part=g.groups[m],last=part.start+part.count;
    for(let q=part.start;q<last;q+=3){
      a.fromBufferAttribute(position,index[q]);
      b.fromBufferAttribute(position,index[q+1]).sub(a);
      c.fromBufferAttribute(position,index[q+2]).sub(a);
      n.crossVectors(b,c);
      for(let j=q;j<q+3;j++){
        const i=index[j]*3;
        normal.array[i]+=n.x;normal.array[i+1]+=n.y;normal.array[i+2]+=n.z;
      }
    }
  }
  for(let i=start;i<end;i++){
    n.fromBufferAttribute(normal,i).normalize();
    normal.setXYZ(i,n.x,n.y,n.z);
  }
}

export function fitPortrait(mesh,kit) {
  const skin=mesh.material[3],eyes=mesh.material[4];
  skin.roughness=kit.elder?.79:.729;
  eyes.roughness=.298;
  // A warm bounce carries the albedo into the sky-facing shadows.
  if(kit.lady&&tiles['guide-faces'])skin.map=eyes.map=tiles['guide-faces'];
  if(skin.map)for(const material of [skin,eyes]){
    material.emissiveMap=material.map;
    material.emissive.setHex(kit.lady?0x49403d:kit.id==='gongming'?0x67574b:0x51473f);
  }
  if(!kit.lady||!tiles['guide-faces'])return;
  const g=mesh.geometry, first=g.index.getX(g.groups[3].start);
  const end=g.index.getX(g.groups[5].start);
  const vertices=Array.from({length:end-first},(_,i)=>first+i);
  faceSculpt(g.attributes,vertices,1.527)(g,kit.seed,kit.face);
  const {position,color}=g.attributes;
  const martial=kit.id==='deng',round=kit.id==='bi',cool=kit.id==='longji';
  for (const i of vertices){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const X=abs(x),front=smoothstep(z,.037,.069);
    const cheek=front*bell(y-1.571,.018)*bell(X-.042,.023);
    const lip=front*bell(y-1.539,.0072)*bell(X,.026);
    const contour=smoothstep(1.575-y,0,.064);
    // Keep the vertex animation band around both eyes in its rest pose.
    if(y<1.575){
      const width=martial?.997:round?.978:.951;
      position.setX(i,x*lerp(1,width,contour));
      // Ease back to the unmodified lid ring. A hard cut at 1.575 m
      // creates a bright horizontal ridge on the upper cheek in sunlight.
      position.setZ(i,z+smoothstep(1.575-y,0,.014)*(.0016*cheek-.0011*lip));
    }
    const blush=cheek*(round?.182:.129);
    color.setXYZ(i,color.getX(i)*(1+blush+.07*lip)*(martial?.963:1),
      color.getY(i)*(1-.08*cheek-.15*lip)*(martial?.92:1),
      color.getZ(i)*(1-.013*cheek-.051*lip)*(cool?1.071:martial?.901:1.02));
  }
  soften(g,first,end);
  skin.roughness=.763;
}
