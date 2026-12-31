import * as T from 'three';
import {peachBud,peachFlower} from './spring-peach-flower.js';
import {youngLeaf,shootU} from './spring-peach-branch.js';
import {distantShootTiles} from './spring-peach-distance.js';
import {randomStream} from '../domain/spring-blossom-plots.js';

const {sin,cos,PI}=Math;
const tau=PI*2;
const v=(...xyz)=>new T.Vector3(...xyz);
const up=v(0,1,0);
const offset=(p,a,d,h)=>p.clone().add(v(cos(a)*d,h,sin(a)*d));
const mix=(a,b,t)=>a.clone().lerp(b,t);
const pigment=(rgb,k)=>new T.Color(rgb).multiplyScalar(k);

function distantShoot(buf,curve,span,side,phase,bloom){
  const tile=Math.floor(phase/tau*distantShootTiles);
  const tint=pigment(0xfff6f7,bloom);
  for(let plane=0;plane<2;plane++)for(let j=0;j<=2;j++){
    const t=j*.5, point=curve.getPoint(t),dir=curve.getTangent(t);
    const width=span*.32;
    const wing=side.clone().applyAxisAngle(dir,.28+phase*.25+plane*PI/2);
    const k=buf.put(point.clone().addScaledVector(wing,-width),tint,(tile+.016)/distantShootTiles,t);
    buf.put(point.clone().addScaledVector(wing,width),tint,(tile+.984)/distantShootTiles,t);
    if(j)buf.index.push(k-2,k-1,k,k,k-1,k+1);
  }
}

// Side view, node spacing and colour: Flora of China, Amygdalus persica.
// https://www.iplant.cn/z/frps/19953
// A fruiting shoot grows away from older bark. Its flowers sit close to
// the wood where one or two flower buds flank the vegetative bud.
function fruitingShoot(buf,p,axis,span,seed,detail){
  const r=randomStream(seed);
  const side=v(-axis.z,0,axis.x).normalize();
  const end=p.clone().addScaledVector(axis,span);
  const way=mix(p,end,.49).addScaledVector(side,span*r(-.22,.22)).addScaledVector(up,span*r(-.17,.10));
  const curve=new T.QuadraticBezierCurve3(p,way,end);
  const phase=r(0,tau),bias=r(.72,1.16),bloom=r(.86,1.17),nodes=Math.floor(span*r(26,35));
  if(detail==='distant')return distantShoot(buf,curve,span,side,phase,bloom);
  const fine=detail==='atlas',middle=detail==='middle';
  const sides=middle?3:4,rings=middle?2:fine?7:4;
  for(let j=0;j<=rings;j++){
    const t=j/rings,point=curve.getPoint(t),dir=curve.getTangent(t);
    const normal=side.clone().cross(dir),rad=.0039*(span/.34)**.6*(1-.8*t);
    for(let i=0;i<sides;i++){
      const a=tau*i/sides;
      const q=point.clone().addScaledVector(side,sin(a)*rad).addScaledVector(normal,cos(a)*rad);
      const k=buf.put(q,pigment(i===2?0xc0efbe:0xffe7cc,bias+.11*cos(a)),shootU(a),.035+.38*(j%2));
      const prev=i?k-1:k+sides-1;
      if(j)buf.index.push(prev-sides,k-sides,k,prev-sides,k,prev);
    }
  }
  for(let j=0;j<nodes;j++){
    const t=.11+.86*(j+r(.13,.87))/nodes,point=curve.getPoint(t),dir=curve.getTangent(t);
    const normal=side.clone().cross(dir);
    const theta=phase+2.39996*j+r(-.21,.21);
    const radial=a=>normal.clone().multiplyScalar(cos(a)).addScaledVector(side,sin(a));
    if(j===nodes-1||r()<.19){
      const leaf=radial(theta).addScaledVector(dir,j===nodes-1?1.73:.57).normalize();
      const length=r(.019,.047),width=r(.003,.0061),roll=r(-.8,.7);
      youngLeaf(buf,point,leaf,length,width,roll,middle?2:3);
    }
    if(j===nodes-1)continue;
    const pair=r()<.71;
    for(let k=0;k<(pair?2:1);k++){
      const facing=radial(theta+(pair?(k?1.04:-1.04):r(-.51,.51)))
        .addScaledVector(dir,r(-.19,.48)).normalize();
      const base=point.clone().addScaledVector(facing,.0034*(1-.8*t));
      const bud=r()<.085+.12*t+.14*k;
      const size=bud?r(.0045,.0071):bloom*r(.017,.0275);
      const opening=r(.55,1),flowerSeed=(r()*4294967296)>>>0,keep=r();
      if(middle&&keep<.24)continue;
      const flowerRandom=randomStream(flowerSeed);
      const shape=detail==='light'&&keep>.22?'canopy':detail;
      if(bud)peachBud(buf,base,facing,size,flowerRandom,{detail:shape});
      else peachFlower(buf,base,facing,size*(middle?1.15:1),flowerRandom,{detail:shape,opening});
    }
  }
  return curve.getPoint(.5);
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
    const crown=r(2.26,2.98)+(j===0?.13:0)+(variant===2&&j===2?.32:0);
    const rise=crown-start.y;
    const axis=[start,offset(start,a+bend,.19*spread,.29*rise),
      offset(start,a+bend*.73,.50*spread,.45*rise),offset(start,a-.123*bend,.82*spread,.72*rise),
      offset(start,a,spread,rise)];
    const forks=[];
    for(let i=0;i<4;i++){
      const foot=axis[i+1],turn=a+(i%2?1:-1)*r(.51,1.28);
      const reach=r(.58,1.02),climb=r(.28,.81)+(1-i/3)*.22;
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
  const near=level===0,far=level===2,detail=['light','middle','distant'][level];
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
    const thickness=[1,.89,.64,.34][k];
    const trace=new T.CatmullRomCurve3(rail,false,'centripetal').getPoints(6);
    const radii=[.043*thickness,.027*thickness,.006+.006*thickness,.0037];
    const profile=near?radii:trace.map((_,i)=>(radii[i>>1]+radii[(i+1)>>1])*.5);
    wood(woodBuf,near?rail:trace,profile,near?5:3,.87);
    const nodes=k===3?5:6;
    for(let j=0;j<nodes;j++){
      const f=randomStream(seed+41941*k+787*j);
      const s=(.13+.86*(j+f(.14,.82))/nodes)*(trace.length-1),i=Math.floor(s);
      const base=mix(trace[i],trace[i+1],s-i);
      const hand=j%2?1:-1,angle=turn+hand*f(.29,1.48);
      const inclination=f(-.09,.94)+.22*j/nodes;
      const aim=direction(angle,inclination),reach=f(.13,.34);
      fruitingShoot(buf,base,aim,f(.28,.59),f(0,4294967296)>>>0,detail);
      if(f()<.91){
        // A shorter second-year fork breaks up the outline of each branch.
        const fork=base.clone().addScaledVector(direction(angle-hand*.91,inclination*.46),reach);
        if(!far)wood(woodBuf,[base,fork],[.0078,.0035],3,1.04);
        const twig=direction(angle-hand*f(1.02,1.92),inclination+f(-.43,.44));
        fruitingShoot(buf,fork,twig,f(.27,.48),f(0,4294967296)>>>0,detail);
        if(j%2===0){
          const second=mix(base,fork,.64),fan=direction(angle+hand*f(1.61,2.64),f(-.24,.65));
          fruitingShoot(buf,second,fan,f(.25,.41),f(0,4294967296)>>>0,detail);
        }
      }
    }
  }
  const r=randomStream(171141+seed);
  for(let j=1;j<4;j++){
    const foot=axis[j];
    const azimuth=arm.a+(j%2?1:-1)*r(1.25,2.17);
    const branch=foot.clone().addScaledVector(direction(azimuth,r(.07,.47)),r(.27,.55));
    if(!far)wood(woodBuf,[foot,branch],[.013,.0039],4,.88);
    for(let i=0;i<4;i++){
      const root=mix(foot,branch,.37+i*.21);
      fruitingShoot(buf,root,direction(azimuth+(i-1.5)*.69,r(.24,1.04)),r(.26,.43),r(0,4294967296)>>>0,detail);
    }
  }
  wood(woodBuf,lateral,[.032,.019,.011,.0048],near?5:3,.91);
  for(let j=0;j<11;j++){
    const segment=j<5?1:2;
    const root=mix(lateral[segment],lateral[segment+1],.09+(j%5)*.22);
    const tip=direction(b+(j%2?1:-1)*r(.23,1.72),r(-.24,.69));
    fruitingShoot(buf,root,tip,r(.27,.5),r(0,4294967296)>>>0,detail);
  }
}

export function peachPortraitJoint(variant){
  return vase(variant).arms[0].lateral[3];
}

export function peachTree(variant,level,buffer,wood){
  const {trunk,arms}=vase(variant);
  const bark=buffer(),canopy=buffer(),details=buffer(),study=buffer(),buds=[];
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
    crown(canopy,bark,wood,arm,level,53131+variant*55381+6427*j);
    if(!level){
      const {lateral,b}=arm;
      // Both detail levels draw from the same seeds. The finer surface is
      // shared by the entire cultivar and selected for one nearby tree.
      for(const [p,angle,tilt] of [[lateral[3],b-.23,r(-.14,.37)],[lateral[2],b-1.55,r(-.34,.49)]]){
        const seed=(r()*4294967296)>>>0;
        const aim=direction(angle,tilt),span=r(.23,.32);
        buds.push(fruitingShoot(details,p,aim,span,seed,'light'));
        fruitingShoot(study,p,aim,span,seed,'atlas');
      }
    }
  }
  const parts=[bark.done(),canopy.done()];
  const lowSpurs=level?null:{buds,regular:details.done(),fine:study.done()};
  return {parts,lowSpurs};
}
