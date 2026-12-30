import * as T from 'three';
import {metal} from './palace-sculpt.js';

const {sin,cos,PI,max,abs}=Math,TAU=PI*2;
const jade=0x3a9085,gold=0xe9b460,deep=0x174558;
const samples=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));

// The coil comes round the left armrest, lies across the carpet and
// turns up into a fin. Rings are equally spaced along its arc length.
export function royalTail(g){
  const spline=new T.CatmullRomCurve3([
    [-.61,2.51,-.08],[-1.441,2.269,.152],[-1.769,1.743,.747],
    [-1.715,1.419,1.851],[-1.054,1.375,2.393],[-.398,1.352,2.452],
    [.389,1.313,2.272],[1.144,1.283,2.416],[1.545,1.313,2.749],
    [1.481,1.516,3.056],[1.218,1.679,3.186],
  ].map(p=>new T.Vector3(...p)));
  const n=160,path=spline.getSpacedPoints(n);
  const up=new T.Vector3(0,1,0),frames=path.map((p,i)=>{
    const t=new T.Vector3().subVectors(path[Math.min(n,i+1)],path[max(0,i-1)]).normalize();
    const forward=t.clone().cross(up).normalize();
    const dorsal=forward.clone().cross(t);
    return {p,forward,dorsal,r:.324-.276*(i/n)**1.84};
  });
  // Reuse the transported frame for each scale vertex and fin ray.
  function at(t,a,raise=1,lean=0){
    const f=T.MathUtils.clamp(t,0,1)*n,i=Math.min(n-1,Math.floor(f)),k=f-i;
    const c=raise*cos(a),s=raise*sin(a)+lean;
    const value=(frame,key)=>frame.p[key]+frame.r*(frame.dorsal[key]*c+frame.forward[key]*s);
    const axis=key=>T.MathUtils.lerp(value(frames[i],key),value(frames[i+1],key),k);
    return [axis('x'),axis('y'),axis('z')];
  }
  g.surface(u=>cos(TAU*u)<-.41?0x956c39:deep,22,84,(u,v)=>at(v,TAU*u,.991),metal);
  const hues=[0x307b78,0x298680,0x236173,0x4a9887,0x25676d];
  const step=TAU/12;
  for(let i=0;i<45;i++){
    for(let j=-4;j<=4;j++){
      const hue=hues[(i*7+j+5)%hues.length];
      g.surface((u,v)=>v===1?(i%9===0||abs(j)===4?gold:0x88c6a0):v===0?deep:hue,
        5,3,(u,v)=>{
          const x=2*u-1,t=(i+.49*(j&1)+v*(1.56-.677*x*x))/46;
          const a=(j+.57*x*(1-v*.23))*step;
          return at(t,a,1.011+.13*sin(PI*u)*sin(PI*v*.707));
        },metal,0,true);
    }
    const t=i/46;
    if(i%2===0){
      const frill=(u,v)=>{
        const s=u*2-1;
        return at(t+.029*v+.018*s*(1-v),.069*cos(t*45),
          1.031+.596*v+.088*sin(PI*u),.093*sin(PI*u)*sin(v*PI));
      };
      g.surface((u,v)=>v>.71||u===1?gold:0x236e70,5,5,frill,metal,0,true);
      g.tube(gold,samples(5,u=>frill(0,u)),[.012,.009,.001],metal,5,6);
    }
  }
  for(const s of [-1,1])g.tube(gold,samples(66,u=>at(u,s*2.287,1.052)),[.016,.013,.009,.002],metal,6,87);
  const origin=path[n];
  for(let j=-4;j<=4;j++){
    const k=j/4,len=.451-.159*k*k;
    const tip=(u,v)=>{
      const a=TAU*u,w=(.034+.036*sin(PI*v))*(1-v**2);
      return [origin.x+.028-v*len+.127*k*v-.035*sin(v*TAU),
        origin.y-.026+(.208+.238*k)*v+.072*sin(PI*v*1.6)+w*cos(a),
        origin.z-.023+.108*sin(PI*v)+.127*k*v+w*.56*sin(a)];
    };
    g.surface((u,v)=>u>.47&&u<.75?deep:v>.82?gold:j%2?jade:0x78bd9c,8,14,tip,metal);
    g.tube(gold,samples(12,u=>tip(.21,u)),[.004,.009,.006,.0001],metal,5,13);
  }
}
