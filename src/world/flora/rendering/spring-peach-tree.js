import * as T from 'three';
import {peachBud,peachFlower} from './spring-peach-flower.js';
import {youngLeaf,shootU} from './spring-peach-branch.js';
import {randomStream} from '../domain/spring-blossom-plots.js';

const {sin,cos,abs,PI}=Math;
const tau=PI*2;
const v=(...xyz)=>new T.Vector3(...xyz);
const up=v(0,1,0);
const offset=(p,a,d,h)=>p.clone().add(v(cos(a)*d,h,sin(a)*d));
const mix=(a,b,t)=>a.clone().lerp(b,t);
const pigment=(rgb,k)=>new T.Color(rgb).multiplyScalar(k);

// Side view, node spacing and colour: Flora of China, Amygdalus persica.
// https://www.iplant.cn/z/frps/19953
// A fruiting shoot grows away from older bark. There are no hanging stalks.
// A central vegetative bud is flanked by one or two separate flower buds.
function fruitingShoot(buf,p,azimuth,lift,seed,detail){
  const r=randomStream(seed);
  const span=r(.23,.31),count=7;
  const end=offset(p,azimuth,span,lift);
  const way=offset(mix(p,end,.51),azimuth+PI/2,r(-.038,.038),r(-.022,.012));
  const curve=new T.QuadraticBezierCurve3(p,way,end);
  let normal=up.clone();
  const phase=r(0,tau),bias=r(.75,1);
  for(let j=0;j<=count;j++){
    const t=j/count,point=curve.getPoint(t),dir=curve.getTangent(t);
    const wing=dir.clone().cross(normal).normalize();
    normal=wing.clone().cross(dir);
    const rad=.00435-.00312*t;
    for(let i=0;i<4;i++){
      const a=tau*i/4;
      const q=point.clone().addScaledVector(wing,sin(a)*rad).addScaledVector(normal,cos(a)*rad);
      const k=buf.put(q,pigment(i===2?0xc0efbe:0xffe7cc,bias+.09*cos(a)),shootU(a),.025+.42*(j%2));
      const prev=i?k-1:k+3;
      if(j)buf.index.push(prev-4,k-4,k,prev-4,k,prev);
    }
    if(!j)continue;
    const theta=phase+2.39996*j+r(-.21,.21);
    const radial=a=>normal.clone().multiplyScalar(cos(a)).addScaledVector(wing,sin(a));
    if(j===count||r()<.32){
      const leaf=radial(theta).addScaledVector(dir,j===count?1.73:.57).normalize();
      youngLeaf(buf,point,leaf,r(.013,.036),r(.0021,.0041),r(-.8,.7),3);
    }
    if(j===count)continue;
    const pair=j%3===2&&r()<.79;
    for(let k=0;k<(pair?2:1);k++){
      const axis=radial(theta+(pair?(k?1.14:-1.14):r(-.51,.51)))
        .addScaledVector(dir,r(-.09,.45)).normalize();
      const base=point.clone().addScaledVector(axis,rad*.88);
      if(k||r()<.11)peachBud(buf,base,axis,r(.0038,.0052),r,{detail});
      else peachFlower(buf,base,axis,r(.013,.0172),r,{detail,opening:r(.54,.99)});
    }
  }
  return curve.getPoint(.5);
}

// The central column follows the actual stem drawn in spring-peach-sprays.
// Wings cup forwards around that line and twist up towards the light. The
// base is welded to its parent, with depth variation across and along the fan.
function fruitingFan(buf,base,axis,reach,width,roll,level,tone,r){
  const col=(3*r())|0;
  const curve=[-.12,.045,.15][col];
  const wing=axis.clone().cross(abs(axis.y)>.95?v(0,0,1):up).normalize().applyAxisAngle(axis,roll);
  const bend=axis.clone().cross(wing),twist=r(-.79,.79),curl=r(-.21,.22),cupping=r(.24,.52);
  const rows=level===0?3:2;
  // Shorten one side of each spray and alternate which shoulder is lit.
  // Changing these coefficients must not move the next shoot in the group.
  const variation=sin(base.z*16+base.y*.73+roll*6.2);
  const tint=variation<-.48?0xfff1f5:variation<.32?0xfffcfc:0xffe6ed;
  const lean=.31*cos(roll*1.6+base.x*3.5);
  for(let j=0;j<=rows;j++){
    const t=j/rows,mid=.5+curve*t*t+.037*sin(4.3*t);
    const pivot=base.clone().addScaledVector(axis,reach*t)
      .addScaledVector(wing,(mid-.5)*width).addScaledVector(bend,width*curl*sin(t*PI));
    const lateral=wing.clone().applyAxisAngle(axis,t*twist);
    const face=axis.clone().cross(lateral);
    for(let i=-1;i<=1;i++){
      const u=i===0?mid:i<0?.01:.99,side=u-mid;
      const span=width*side*(.81+.305*sin(PI*t)+.073*variation*i);
      const q=pivot.clone().addScaledVector(lateral,span).addScaledVector(face,
        width*(cupping*side*side+.088*side*sin(PI*t)+.16*sin(PI*t)*variation*side))
        .addScaledVector(axis,reach*side*(lean-.39*side*t));
      const shade=tone*(.60+.46*t-.034*i*i+.06*variation*i);
      const k=buf.put(q,pigment(tint,shade),(col+u)/3,(2-level+(4+366*t)/384)/3);
      if(j&&i!==-1)buf.index.push(k-4,k-3,k,k-4,k,k-1);
    }
  }
}
function direction(a,elevation){
  return v(cos(a)*cos(elevation),sin(elevation),sin(a)*cos(elevation));
}

// Three low, open-centred tree forms. These coordinates are shared across
// all viewing distances so a fork never migrates as a visitor gets closer.
// https://news.fznews.com.cn/fzxw/20230322/SR0Tn5JX63.shtml
// https://news.fznews.com.cn/fzxw/20230321/z1749vr7r7.shtml
function vase(variant){
  const r=randomStream(38197+variant*1289);
  const height=[.92,1.06,.81][variant],sweep=[.23,-.24,.13][variant],lean=r(-.18,.19);
  const trunk=[v(0,-.62,0),v(0,.014,0),v(-.083,.26,lean*.52),
    v(sweep*.17,height*.61,lean*.79),v(sweep*.73,height*.88,lean),v(sweep,height*1.11,lean+.07)];
  const sectors=[[.035,1.49,3.56,5.06],[-.17,1.19,2.53,3.85,5.31],[.12,1.77,3.14,4.27]][variant];
  const arms=sectors.map((angle,j)=>{
    const a=angle+r(-.119,.148),spread=(j?1:.91)*r(1.53,2.12),bend=r(-.64,.56);
    const node=[3,4,5,3,5][j],start=trunk[node];
    const heel=mix(trunk[node-1],start,.35);
    const crown=r(2.39,3.23)+(j===0?.18:0)+(variant===2&&j===2?.42:0);
    const rise=crown-start.y;
    const axis=[start,offset(start,a+bend,.19*spread,.29*rise),
      offset(start,a+bend*.73,.50*spread,.45*rise),offset(start,a-.123*bend,.82*spread,.72*rise),
      offset(start,a,spread,rise)];
    const forks=[];
    for(let i=0;i<4;i++){
      const foot=axis[i+1],turn=a+(i%2?1:-1)*r(.51,1.28);
      const reach=r(.65,1.08),climb=r(.39,1.07)+(1-i/3)*.27;
      const twist=r(-.38,.35);
      forks.push({turn,rail:[foot,offset(foot,turn+twist,.28*reach,.31*climb),
        offset(foot,turn+.32*twist,.67*reach,.62*climb),offset(foot,turn,reach,climb)]});
    }
    // A fruit-laden arm has settled lower than the previous season's
    // whips. Its tip places the low buds around an adult visitor's eye line.
    const b=j?a+r(-.53,.51):a*.8;
    const mid=offset(axis[1],b-.22,.72,r(-.03,.16));
    const end=offset(mid,b+.39,r(.31,.48),r(.14,.33));
    const lateral=[axis[1],offset(axis[1],b+.13,.32,.18),mid,end];
    return {a,axis,forks,b,lateral,heel};
  });
  return {trunk,arms};
}

function crown(buf,woodBuf,wood,arm,level,seed){
  const near=level===0,far=level===2;
  const {axis,forks,lateral,b,heel}=arm;
  // The branch collar begins inside the trunk and rises with its grain
  // before bending towards the crown. Avoid a flat cut across every fork.
  if(near){
    const collar=mix(axis[0],axis[1],.12);
    const shoulder=mix(axis[0],axis[1],.51);
    shoulder.y+=.031;
    wood(woodBuf,[heel,collar,shoulder,...axis.slice(1)],
      [.047,.117,.091,.078,.052,.029,.0093],9,.89);
  }else wood(woodBuf,axis,[.105,.078,.052,.029,.0093],far?3:5,.89);
  for(let k=0;k<forks.length;k++){
    const {rail,turn}=forks[k];
    const r=randomStream(seed+k*5411);
    const tone=r(.86,1.09),tilt=r(.28,.82),hand=k%2?1:-1;
    if(far){
      const stem=rail[3].clone().sub(rail[0]);
      const side=turn-hand*r(.6,1.87);
      fruitingFan(buf,rail[0],stem.normalize(),r(1.54,2.08),r(1.50,1.93),hand*r(-.41,1.46),2,tone,r);
      if(k!==0||r()<.17){
        fruitingFan(buf,rail[0],direction(side,r(.19,1.18)),r(1.41,1.94),r(1.28,1.84),
          hand*r(-1.68,-.14),2,tone*r(.78,1.08),r);
      }
      continue;
    }
    const thickness=[1,.89,.64,.34][k];
    const trace=wood(woodBuf,rail,[.043*thickness,.027*thickness,.006+.006*thickness,.0037],near?5:3,.82);
    for(let j=0;j<5;j++){
      if(!near&&j===2)continue;
      const f=randomStream(seed+41941*k+787*j);
      const s=(.18+(j+f(.09,.73))*.165)*(trace.length-1),i=Math.floor(s);
      const base=mix(trace[i],trace[i+1],s-i);
      const angle=turn+(j%2?1:-1)*f(.17,1.29);
      const inclination=tilt+f(-.38,.51);
      if(!near){
        fruitingFan(buf,base,direction(angle,inclination),f(.87,1.22),f(.81,1.03),
          hand*f(-1.46,1.47),1,tone,f);
        continue;
      }
      const owner=base.clone().addScaledVector(direction(angle,inclination),f(.22,.41));
      wood(woodBuf,[base,owner],[.0085,.0029],3,.93);
      for(let n=-1;n<=1;n++){
        const joint=n===0?owner:mix(base,owner,f(.43,.84));
        const shoot=direction(angle+n*f(.61,1.09),inclination+f(-.54,.41));
        fruitingFan(buf,joint,shoot,f(.49,.68),f(.38,.52),f(-1.49,1.48),0,tone*f(.87,1.13),f);
      }
    }
  }
  const r=randomStream(171141+seed);
  if(far){
    fruitingFan(buf,axis[1],direction(b,.47),1.61,1.41,r(-1.23,1.27),2,.97,r);
    return;
  }
  wood(woodBuf,lateral,[.032,.019,.011,.0048],near?5:4,.91);
  for(let j=0;j<3;j++){
    const root=j===2?lateral[3]:lateral[2];
    const tip=direction(b+(j-1)*1.15,r(.19,.91));
    fruitingFan(buf,root,tip,r(.49,.65),r(.38,.49),r(-1.09,1.18),0,.95,r);
  }
}

export function peachTree(variant,level,buffer,wood){
  const {trunk,arms}=vase(variant);
  const bark=buffer(),sprays=buffer(),details=buffer(),study=buffer(),buds=[];
  bark.peach=true;
  const r=randomStream(710913+variant*377);
  const radius=[.178,.191,.153][variant];
  wood(bark,trunk,[.92,1.34,1.04,.88,.71,.37].map(f=>radius*f),[14,7,4][level],.93);
  if(!level)for(let i=0;i<6;i++){
    const a=i*tau/6+r(-.23,.19),reach=r(.41,.74),turn=r(-.5,.27),p=trunk[1];
    wood(bark,[trunk[2],offset(p,a,.17,r(.048,.094)),offset(p,a+turn,.65*reach,-.11),
      offset(p,a+turn*.73,reach,-.45)],[.068,.096,.058,.014],6,.76);
  }
  for(let j=0;j<arms.length;j++){
    const arm=arms[j];
    crown(sprays,bark,wood,arm,level,53131+variant*55381+6427*j);
    if(!level){
      const {lateral,b}=arm;
      // Both detail levels draw from the same seeds. The finer surface is
      // shared by the entire cultivar and selected for one nearby tree.
      for(const [p,angle,h] of [[lateral[3],b-.23,r(-.04,.12)],[lateral[2],b-1.55,r(-.11,.17)]]){
        const seed=(r()*4294967296)>>>0;
        buds.push(fruitingShoot(details,p,angle,h,seed,'light'));
        fruitingShoot(study,p,angle,h,seed,'atlas');
      }
    }
  }
  const parts=[bark.done(),sprays.done()];
  const lowSpurs=level?null:{
    joint:arms[0].lateral[3], buds, regular:details.done(), fine:study.done()
  };
  return {parts,lowSpurs};
}
