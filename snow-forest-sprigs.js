import * as T from 'three';
import {meshData} from './snow-forest-mesh.js';
import {seedStream} from './snow-forest-layout.js';

const tau=2*Math.PI;
const v=(x,y,z)=>new T.Vector3(x,y,z);
const {sin,cos}=Math;

// Only the innermost range needs individual needles. Construct in isotropic
// branch space first, then apply the height/radius ratio once per vertex.
export function crownTips(model, shoot) {
  const {spread,id}=model;
  const random=seedStream(2238+id*5951), range=(a,b)=>a+(b-a)*random();
  const fibers=meshData(), sprays=meshData();
  const point=(p,light,r,g,b)=>fibers.vertex(p.x,p.y*spread,p.z,r*light,g*light,b*light);
  function segment(a,b,r,d) {
    const k=point(a.clone().addScaledVector(d,-r),.63,.106,.063,.039);
    point(a.clone().addScaledVector(d,r),.74,.151,.081,.052);
    point(b.clone().addScaledVector(d,r*.19),1,.144,.078,.047);
    point(b.clone().addScaledVector(d,-r*.19),1,.144,.078,.047);
    fibers.quad(k,k+1,k+2,k+3);
  }
  function buds(a,b,tone,dust) {
    const axis=b.clone().sub(a),size=axis.length();
    const dir=axis.clone().normalize();
    const right=dir.clone().cross(v(0,1,0)).normalize();
    const normal=right.clone().cross(dir);
    segment(a,b,Math.min(.0026,.019*size),right);
    segment(a,b,Math.min(.0026,.019*size),normal);
    const n=13+Math.floor(63*size);
    const turn=range(0,tau), tint=range(.75,1.29)*tone;
    for(let i=0;i<n;i++) {
      const t=(i+random())/n;
      const angle=turn+2.39996*i+random()*.2;
      const radial=right.clone().multiplyScalar(cos(angle)).addScaledVector(normal,sin(angle));
      const along=right.clone().multiplyScalar(-sin(angle)).addScaledVector(normal,cos(angle));
      const len=Math.min(.035,.16*size)*range(.56,1.13)*(1-.25*t);
      const width=.047*len;
      const root=a.clone().addScaledVector(axis,t);
      const tip=root.clone().addScaledVector(radial,len*(1-.44*t)).addScaledVector(dir,len*(.49+.53*t));
      tip.y-=.09*len;
      const light=tint*range(.71,1.26)*(.71+.45*t);
      const ice=radial.y>.07&&random()<dust;
      const rgb=ice?[.45,.57,.7]:[.032,.103,.063];
      const f=point(root.clone().addScaledVector(along,-width),light*.62,...rgb);
      point(root.clone().addScaledVector(along,width),light*.62,...rgb);
      point(tip,light*1.59,...rgb);
      fibers.index.push(f,f+1,f+2);
    }
  }
  function cone(p,h) {
    const rings=10,around=7,r=h*range(.156,.23);
    const start=fibers.p.length/3;
    for(let i=0;i<=rings;i++) {
      const t=i/rings,base=r*(.125+.86*Math.pow(Math.sin(Math.PI*t),.64));
      for(let j=0;j<around;j++){
        const a=(j+.5*i)*tau/around;
        const radius=base*range(.9,1.19);
        const light=(.82+.27*cos(2.79*j-i*2.13))*(i%2?.89:1.12);
        const q=v(p.x+radius*cos(a)+.08*h*t,p.y-h*t,p.z+radius*sin(a)+.045*h*t);
        point(q,light,.18,.084,.034);
        if(!i)continue;
        const k=start+(i-1)*around+j,l=start+(i-1)*around+(j+1)%around;
        fibers.quad(k,l,l+around,k+around);
        const f=point(q,light,.13,.066,.031);
        const out=radius+.19*r;
        point(v(q.x+.29*r*sin(a),q.y-.039*h,q.z-.29*r*cos(a)),.78*light,.167,.077,.028);
        point(v(p.x+out*cos(a)+.08*h*t,q.y-.079*h,p.z+out*sin(a)+.045*h*t),light,.31,.19,.094);
        fibers.index.push(f,f+1,f+2);
      }
    }
  }
  for(const limb of model.limbs) {
    const {length:L,c,s,tile,shade}=limb;
    if(L<.15)continue;
    const count=3+Math.round(7*L), frost=(.037+.157*tile);
    for(let j=0;j<count;j++){
      const u=.24+.73*(j+random())/count,side=j%2?1:-1;
      const root=limb.at(u);
      root.y/=spread;
      const tangent=v(c,0,s),lateral=v(-s,0,c);
      const r=(.055+.305*L)*range(.59,1.06)*(1.26-.53*u);
      const branch=tangent.clone().multiplyScalar(range(.32,.75)).addScaledVector(lateral,side*range(.53,.94));
      branch.y=range(-.96,.16)+(id===1?-.19:0);
      branch.normalize().multiplyScalar(r);
      const end=root.clone().add(branch);
      segment(root,end,.004,tangent);
      const f=root.clone();f.y*=spread;
      shoot(sprays,f,branch.x,branch.y,branch.z,spread,j*2.41,shade*1.27);
      const forks=(L>.47?4:2);
      for(let k=0;k<forks;k++) {
        const t=.18+.68*(k+.5*random())/forks;
        const p=root.clone().addScaledVector(branch,t);
        const tip=p.clone().addScaledVector(branch,range(.32,.56)).addScaledVector(tangent,(k%2?1:-1)*r*range(.12,.32));
        tip.y+=r*range(-.17,.21);
        buds(p,tip,shade*1.23,frost);
        const delta=tip.clone().sub(p);
        p.y*=spread;
        shoot(sprays,p,delta.x,delta.y,delta.z,spread,k*1.85+j*1.17,shade*1.51);
      }
      buds(root.clone().lerp(end,.63),end,shade*1.4,frost*.56);
      if(L>.42&&random()<.051)cone(root.clone().lerp(end,.79),range(.047,.095));
    }
  }
  return {fibers:fibers.finish(),sprigs:sprays.finish()};
}
