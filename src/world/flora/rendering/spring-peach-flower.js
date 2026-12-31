import * as T from 'three';
import {randomStream} from '../domain/spring-blossom-plots.js';
import {peachPetalMap,peachPetalShader} from './spring-peach-petals.js';
export {peachPetalMap,peachPetalShader};

// Prunus persica. Lengths below are normalised to the open flower's radius.
// Flower diameter 25–35 mm, receptacle 3–5 mm, approximately 20–30 stamens.
// https://www.iplant.cn/z/frps/19953
// https://www.iplant.cn/fsz/info/Amygdalus%20persica
const {PI,sin,cos,abs,pow,max}=Math, tau=2*PI;
const v=(...args)=>new T.Vector3(...args);
const pigment=(hex,light=1)=>new T.Color(hex).multiplyScalar(light);
const radial=(a,d,z=0,s=0)=>v(d*cos(a)-s*sin(a),d*sin(a)+s*cos(a),z);
const axisX=v(1,0,0),axisY=v(0,1,0);

// The shared tree batch accepts positions in tree space. All parts of one
// blossom are built in a common frame with +Z pointing out of the calyx.
function frame(buf,base,axis,radius){
  const z=axis.clone().normalize();
  const x=(abs(z.y)<.98?axisY:axisX).clone().cross(z).normalize(),y=z.clone().cross(x);
  const put=(p,col,u=0,w=0)=>buf.put(base.clone().addScaledVector(x,p.x*radius)
    .addScaledVector(y,p.y*radius).addScaledVector(z,p.z*radius),col,u,w);
  const tri=(a,b,c)=>buf.index.push(a,b,c);
  function grid(rows,cols,at){
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const k=at(j/rows,i/cols,i,j);
      if(i&&j)buf.index.push(k-cols-2,k-1,k, k-cols-2,k,k-cols-1);
    }
  }
  function body(profile,n,phase,flutes=0){
    for(let j=0;j<profile.length;j++){
      const [z,d,c]=profile[j];
      for(let i=0;i<n;i++){
        const a=phase+i*tau/n,fold=cos(5*(a-phase));
        const k=put(radial(a,d*(1+flutes*fold),z),pigment(c,.94+.095*fold));
        if(j){
          const next=i===n-1?k-n+1:k+1;
          buf.index.push(k-n,next-n,next,k-n,next,k);
        }
      }
    }
  }
  return {put,tri,grid,body};
}

function petalUV(sheet,t,x){
  return [((sheet===1?0:1)+.5+.454*x)*.5,((sheet===0?0:1)+.04+.92*t)*.5];
}

function corolla(f,r,phase,opening,macro,light,atlas){
  const sheet=r()<.31?1:r()<.2?2:0;
  const breadth=r(.383,.462),length=r(.82,.897);
  for(let j=0;j<5;j++){
    const angle=phase+j*tau/5+r(-.055,.055);
    const len=length*r(.938,1.074),w=breadth*r(.89,1.079);
    const lean=r(-.084,.105),tilt=r(-.071,.124),twist=r(-.039,.122);
    const ripple=r(0,tau),colour=pigment(0xfff7f8,r(.9,1.064));
    const tile=r()<.78?sheet:(sheet+1)%3;
    function petal(t,u){
      const flare=pow(max(0,sin(PI*pow(t,1.24))),.49);
      const edge=.008+.17*pow(1-t,4)+flare*(.82+.17*t);
      const rim=macro?u*u*u*u*flare:0;
      const span=w*edge*u*(1+.038*sin(12*t+u*1.97+ripple)+.01*sin(24*t+ripple)
        +.017*rim*sin(27*t+4*u+ripple));
      const side=span+lean*t*t;
      const fold=u*flare, wave=sin(7*fold+6*t+ripple);
      const out=.131+len*t*(.45+.55*opening)-.036*fold*fold
        +.008*wave*t*t+.003*sin(13*fold+11*t+ripple)*t;
      const curl=.121*fold*fold+twist*fold+.015*wave*flare*t
        +.008*sin(13*fold+4*t+ripple)*t*t
        +rim*(.011*sin(29*t+1.71*u+ripple)+.014*sin(11*t+.5*ripple));
      const rise=.228+.128*(1-Math.exp(-5*t))+.189*t-.145*t*t+curl+
        t*(tilt+.78*(1-opening))+.018*sin(phase+j*2.4+t*5);
      const [x,y]=petalUV(tile,t,u*edge);
      return f.put(radial(angle,out,rise,side),colour,x,y);
    }
    if(light){
      const mid=petal(.56,0),edge=[petal(0,0),petal(.42,-1),petal(.72,-1),petal(.945,-1),
        petal(1,0),petal(.93,1),petal(.63,1),petal(.32,1)];
      for(let i=0;i<8;i++)f.tri(mid,edge[i],edge[(i+1)%8]);
    }else{
      // More samples at the curved rim and at the narrow claw.
      f.grid(macro?32:atlas?8:4,macro?10:atlas?4:2,(q,u)=>petal(.5-.5*cos(PI*q),2*u-1));
    }
  }
}

// Short, pale hairs catch the light on the backs and margins of the sepals.
// The samples have a separate sequence so they cannot change flower colour.
function down(f,surface,a,bud){
  const r=randomStream(Math.floor(928321*a)),s=bud?2.6:1;
  for(let i=0;i<49;i++){
    const t=r(.18,.96),u=i%3?r(-1,1):r()<.5?-1:1;
    const p=surface(t,u),h=s*r(.009,.025),w=s*r(.00065,.00165);
    const left=radial(a,0,0,w);
    const tip=p.clone().add(radial(a,h*r(.53,1),h*(bud?r(.25,.86):r(-1,-.28)),h*(u+.34*r(-1,1))));
    const base=pigment(bud?0xb87c69:0xd5877c,r(.64,.98));
    const k=f.put(p.clone().add(left),base);
    f.put(p.clone().sub(left),base);
    f.put(tip,pigment(0xffefde,r(.72,1.11)));
    f.tri(k,k+1,k+2);
  }
}

function calyx(f,phase,macro,light){
  if(light){
    f.body([[0,.055,0x784135],[.235,.192,0x972d41],[.229,.003,0xa83744]],5,phase);
    return;
  }
  f.body(macro?[
    [0,.001,0x644433],[0,.063,0x683f2e],[.043,.091,0x897145],[.12,.147,0x8e4a35],[.196,.179,0x973142],
    [.252,.205,0xb53d57],[.264,.146,0xba4356],[.222,.104,0x9e303d],[.211,.031,0xbb6939],[.21,.001,0xc68552]
  ]:[[0,.06,0x694331],[.24,.196,0xae3645],[.215,.001,0xa23743]],macro?25:7,phase,.042);
  for(let i=0;i<5;i++){
    const a=phase+(i+.5)*tau/5;
    const surface=(t,u)=>{
      const width=.1*pow(max(.001,sin(PI*(.14+.859*t))),.63);
      const z=.106+.093*sin(PI*.96*t)+(.009+.031*sin(a*7))*t+
        (.023*u*u+.007*cos(8*u))*sin(PI*t);
      return radial(a,.118+(.286+.032*cos(a*3))*t,z,width*u+.022*t*sin(a*4));
    };
    const sep=(t,u)=>{
      const colour=pigment(0x7d3436).lerp(pigment(0xa82a44),sin(PI*t))
        .lerp(pigment(0xbc8153),t*t*t*.8);
      return f.put(surface(t,u),colour.multiplyScalar(.98+.11*cos(9*u)-.12*u*u));
    };
    if(macro){
      f.grid(9,8,(t,u)=>sep(t,2*u-1));
      down(f,surface,a,false);
    }
    else{
      const a=sep(0,0),b=sep(.5,-1),c=sep(1,0),d=sep(.5,1);
      f.tri(a,b,c);f.tri(a,c,d);
    }
  }
}

// Taper each filament along a bowed axis. The paired anther sacs sit
// across its end, with a dark split and a few grains on their outer faces.
function style(f,path,thick,base,tip,rows,n){
  let right;
  for(let j=0;j<=rows;j++){
    const t=j/rows,mid=path(t),dir=path(t+.001).sub(path(t-.001)).normalize();
    right??=(abs(dir.y)<.96?axisY:axisX).clone();
    const side=dir.clone().cross(right).normalize();
    right=side.clone().cross(dir).normalize();
    const color=pigment(base).lerp(pigment(tip),t*t);
    for(let i=0;i<n;i++){
      const a=tau*i/n,h=thick*(1-.32*t);
      const k=f.put(mid.clone().addScaledVector(right,h*cos(a)).addScaledVector(side,h*sin(a)),color);
      if(j){
        const next=i===n-1?k-n+1:k+1;
        f.tri(k-n,next-n,next);f.tri(k-n,next,k);
      }
    }
  }
}

function pollen(f,p,a,r){
  const x=radial(a+PI/2,1),y=radial(a,-1),up=v(0,0,1);
  x.applyAxisAngle(y,r(-.52,.43));y.applyAxisAngle(x,.63*sin(5*a));up.crossVectors(x,y);
  const ripe=r(),sep=r(.0061,.0097)*(ripe<.24?.5:1);
  const halfLength=.025+.004*sin(a*3)+.005*ripe;
  const colour=ripe<.31?0xb73d34:ripe<.69?0xd16b28:0xe99136;
  for(const side of [-1,1]){
    const centre=p.clone().addScaledVector(y,side*sep);
    const cleft=side*(ripe<.24?.0014:.0038);
    const length=halfLength*(1+side*.083*cos(8*a));
    f.grid(4,6,(q,u)=>{
      const t=PI*(q-.5),w=tau*u;
      const pos=centre.clone().addScaledVector(x,length*sin(t))
        .addScaledVector(y,(.0113*cos(w)+cleft)*cos(t))
        .addScaledVector(up,.013*sin(w)*cos(t)-.004*cos(2*t));
      const tint=sin(w)>.29&&ripe>.31?0xffc553:colour;
      return f.put(pos,pigment(tint,1-.21*abs(q-.5)+.064*sin(11*a+5*t+w)));
    });
    for(let i=0;i<3;i++){
      const t=r(-.82,.82),w=r(.69,2.45);
      const q=centre.clone().addScaledVector(x,length*sin(t))
        .addScaledVector(y,(.01*cos(w)+cleft)*cos(t))
        .addScaledVector(up,.01*sin(w)*cos(t)-.004*cos(2*t));
      const c=pigment(r()>.32?0xffcf6c:0xffb22b);
      if(ripe<.23)continue;
      const k=f.put(q.clone().addScaledVector(x,-.005),c);
      f.put(q.clone().addScaledVector(y,-.005),c);
      f.put(q.clone().addScaledVector(x,.005),c);
      f.put(q.clone().addScaledVector(up,.007),c);
      f.tri(k,k+1,k+3);f.tri(k+1,k+2,k+3);f.tri(k+2,k,k+3);
    }
  }
}

function stamens(f,phase,r,opening,macro,light){
  const count=macro?22+Math.floor(r(0,8)):light?6:19;
  for(let j=0;j<count;j++){
    const a=phase+2.399963*j+r(-.16,.16);
    const ring=j%3, d=(.212+.084*ring+r(-.048,.06))*(.5+.5*opening);
    const high=.24+r(.36,.56)-.044*ring;
    const sway=r(-.054,.051), bend=r(-.053,.024);
    const path=t=>radial(a,.115*(1-t)+d*t+bend*sin(PI*t),.224+(high-.224)*t, sway*t*t);
    const tip=path(1);
    if(macro){
      style(f,path,r(.0047,.0073),0xa22646,r()<.36?0xffd5d2:0xe76a86,4,4);
      pollen(f,tip,a+r(-.36,.36),r);
    }else{
      const k=f.put(path(0),pigment(0x9a2545));
      f.put(tip.clone().add(radial(a+.96,.015)),pigment(0xf49ba1));
      f.put(tip.clone().add(radial(a+.96,-.015)),pigment(0xed8094));
      f.tri(k,k+1,k+2);
      const gold=pigment(r()<.39?0xc4542c:0xffac32);
      const l=f.put(tip.clone().add(radial(a+PI/2,-.04,.014)),gold);
      f.put(tip.clone().add(radial(a+PI/2,.04,.022)),gold);
      f.put(tip.clone().add(radial(a,.018,-.032)),gold);
      f.tri(l,l+1,l+2);
      if(!light){f.put(tip.clone().add(radial(a,-.019,.04)),gold);f.tri(l,l+3,l+1)}
    }
  }
  if(!light){
    const path=t=>v(.018*sin(2.52*t),.015*t*t,.209+.526*t);
    if(macro)f.body([[.208,.046,0x823832],[.23,.049,0x996341],
      [.252,.038,0xa9734a],[.275,.017,0xb78952]],11,phase,.054);
    style(f,path,.0144,0x987e34,0xc9dd83,macro?5:1,macro?8:3);
    const p=path(1);
    if(macro)f.grid(5,8,(t,u)=>f.put(p.clone().add(radial(u*tau,.022*sin(PI*t),.016*cos(PI*t))),
      pigment(t<.5?0xe1d974:0x9fac54)));
  }
}

// The near silhouette keeps five cupped petals. As the flower approaches
// pixel size, keep its throat and rim with fewer vertices.
function canopyFlower(f,r,phase,opening,middle){
  const sheet=r()<.3?1:r()<.35?2:0;
  const tint=pigment(0xfff6f7,r(.86,1.08));
  if(middle){
    const [u,w]=petalUV(sheet,.28,0);
    const centre=f.put(v(0,0,.23),tint,u,w);
    const [rimU,rimV]=petalUV(sheet,.79,0);
    const sides=10;
    const reach=.83+.19*opening;
    for(let i=0;i<sides;i++){
      const outer=i%2===0;
      const radius=reach*(outer?r(.91,1.1):r(.59,.69));
      f.put(radial(phase+i*tau/sides,radius,outer?.39+.42*(1-opening):.33),tint,rimU,rimV);
    }
    for(let i=0;i<sides;i++)f.tri(centre,centre+1+i,centre+1+(i+1)%sides);
    return;
  }
  for(let i=0;i<5;i++){
    const angle=phase+i*tau/5+r(-.09,.09);
    const reach=(.52+.48*opening)*r(.86,1.03),rise=.41+.56*(1-opening)+r(-.07,.08);
    const width=r(.28,.41);
    const put=(t,x,z,side)=>f.put(radial(angle,t*reach,z,side),tint,...petalUV(sheet,t,x));
    const root=put(.12,0,.20,0);
    const left=put(.53,-.78,rise+.04,-width);
    const leftRim=put(.81,-.59,rise+.06,-width*.74);
    const tip=put(1,0,rise+.01,.028);
    const rightRim=put(.85,.58,rise-.012,width*.77);
    const right=put(.59,.78,rise-.035,width);
    const fold=put(.65,0,rise-.11,0);
    f.tri(root,left,fold);f.tri(left,leftRim,fold);f.tri(leftRim,tip,fold);
    f.tri(tip,rightRim,fold);f.tri(rightRim,right,fold);f.tri(right,root,fold);
  }
  f.body([[0,.065,0x78503c],[.22,.15,0xa93c51]],4,phase);
}

export function peachFlower(buf,base,axis,radius,r,options={}){
  // Spend one draw from the branch generator regardless of level. Changing
  // petal tessellation cannot change where the next flower grows.
  const rand=randomStream((r()*4294967296)>>>0);
  const macro=options.detail==='macro',atlas=options.detail==='atlas',light=!macro&&!atlas&&options.detail!=='near';
  const opening=T.MathUtils.clamp(options.opening??rand(.68,1),.38,1);
  const f=frame(buf,base,axis,radius),phase=rand(0,tau);
  if(options.detail==='canopy'||options.detail==='middle'){
    canopyFlower(f,rand,phase,opening,options.detail==='middle');
    return;
  }
  calyx(f,phase,macro,light);
  corolla(f,rand,phase,opening,macro,light,atlas);
  stamens(f,phase,rand,opening,macro,light);
}

// Bud radius refers to the bud itself. Narrow outer scales clasp five
// overlapping, slightly helical petals whose tips turn back into the seam.
export function peachBud(buf,base,axis,radius,r,options={}){
  const rand=randomStream((r()*4294967296)>>>0),phase=rand(0,tau);
  const f=frame(buf,base,axis,radius),macro=options.detail==='macro';
  const atlas=options.detail==='atlas',near=options.detail==='near';
  const opened=T.MathUtils.clamp(options.opening??rand(.11,.58),0,1);
  if(options.detail==='canopy'||options.detail==='middle'){
    f.body([[0,.24,0x674334],[.65,.86,0x9b3c4c],[2,.018,0xe6a4ac]],3,phase);
    return;
  }
  // All five scales clasp the SAME silhouette as the wrapped petals. This
  // keeps the red scales outside even as the pink throat starts to swell.
  const height=1.945+.266*opened;
  function envelope(z){
    const s=z/height;
    return .173*pow(1-s,5)+(.814+.33*s)*pow(max(0,sin(PI*s)),.576);
  }
  f.body(macro?[
    [0,.001,0x784236],[0,.18,0x5f4934],[.14,.35,0x684631],[.42,.55,0x862e35],
    [.68,.71,0x962e40],[1.08,.796,0xb43955],[1.55,.56,0xd2506c],[1.78,.263,0xdf688c],
    [height-.091,.177,0xde5578],[height-.029,.002,0xec7991]
  ]:[[0,.18,0x5f4934],[.55,.78,0x862e35],[1.08,.855,0xb43955],[1.82,.03,0xe47791]],
    macro?25:atlas?10:6,phase,.042);
  for(let j=0;j<5;j++){
    const a=phase+j*tau/5,lean=rand(-.068,.073),h=rand(.982,1.035);
    f.grid(macro?17:atlas?6:near?3:2,macro?10:atlas?4:near?2:1,(s,q)=>{
      const t=.5-.5*cos(PI*s),u=2*q-1, z=.292+(height-.292)*t;
      const round=sin(PI*t),seam=(.048*u+.017*sin(7*u+a))*round;
      const curled=macro?.029*pow(abs(u),4)*sin(6*t+a):0;
      const reach=envelope(z)+.087*opened*t*t+seam-.131*pow(1-t,8)+curled*round;
      const p=radial(a+.61*t+u*(.738+.047*round-.031*t),reach,
        z+(h-1+lean*u-.086*u*u)*t*t);
      const [x,y]=petalUV(2,.08+.752*t,u*(.77-.39*t*t));
      const overlap=.21*pow((1-u)*.5,4)*round;
      return f.put(p,pigment(0xffc6d2,.78+.23*t+.092*u-overlap+.046*cos(2*a)),x,y);
    });
    const surface=(t,u)=>{
      const z=(.975+.126*sin(3*a))*t+.043-.12*u*u*sin(PI*t);
      const w=.703*pow(1-t,.643)+.008;
      const d=envelope(z)+.085+.023*t+.013*cos(8*u)*sin(PI*t)-.21*pow(1-t,9);
      return radial(a+.54+u*w+.097*t,d,z);
    };
    f.grid(macro?11:atlas?4:1,macro?8:atlas?3:1,(t,q)=>{
      const u=2*q-1,colour=pigment(0x745138).lerp(pigment(0xa62d46),t)
        .multiplyScalar(1+.126*cos(9*u)-.085*u*u);
      return f.put(surface(t,u),colour);
    });
    if(macro)down(f,surface,a+.55,true);
  }
}

export function createPeachSpecimen({seed=93713,opening=.94,bud=false,radius=bud?.0046:.0167,detail='macro'}={}){
  const p=[],c=[],uv=[],index=[];
  const buf={index,put(point,color,x=0,y=0){
    p.push(point.x,point.y,point.z);c.push(color.r,color.g,color.b);uv.push(x,y);
    return p.length/3-1;
  }};
  (bud?peachBud:peachFlower)(buf,v(),v(0,0,1),radius,randomStream(seed),{detail,opening});
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(c,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({map:peachPetalMap(),vertexColors:true,side:T.DoubleSide,roughness:.83});
  mat.onBeforeCompile=peachPetalShader;
  const mesh=new T.Mesh(g,mat);mesh.name=bud?'桃花 · 花蕾':'桃花 · 单花';
  mesh.receiveShadow=mesh.castShadow=true;
  return mesh;
}
