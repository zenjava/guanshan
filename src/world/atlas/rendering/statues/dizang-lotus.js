// Dayuan's pedestal reads as rows of short, overlapping, very convex
// lotus leaves. Keep the foot plane horizontal over the whole platform.
import {PI,TAU,cos,sin,metal as m,span,stroke,abs,L} from './gold-craft.js';
import {tint} from './mesh.js';

function ranks(base,detail,y,height,offset,count,maxRadius,down=false){
  for(let i=0;i<count;i++){
    const phi=TAU*(i+offset)/count;
    function relief(u,v,inset=0){
      const d=2*u-1,bell=sin(v*PI);
      const w=(.831+.375*bell)*(1-.882*v**4.4);
      const a=phi+w*d*PI/count;
      const vein=(1-d*d)*(.46+.23*(1-abs(d))**4);
      const r=maxRadius-1.2+(.51+vein)*bell-.27*d*d+inset;
      return [r*sin(a),y+(down?-1:1)*height*(v-.091*d**2*bell),r*cos(a)];
    }
    base.sheet(detail?10:4,detail?11:4,(u,v)=>relief(u,v),
      detail?(u,v)=>tint(m.raised,.63+.25*sin(PI*u)+.104*sin(v*PI)):m.hem,down);
    if(!detail)continue;
    const rim=(u)=>span(10,s=>relief(u,s,.028));
    for(const edge of [.083,.917])
      stroke(base,rim(edge),[.087,.092,.07,.041],m.raised,5,12);
    const vein=span(8,t=>relief(.5,.18+t*.69,.015));
    stroke(base,vein,[.031,.082,.066,.006],m.sun,5,9);
  }
}

export function dais(base,detail){
  const steps=detail?92:32;
  base.revolve([[-.38,17.9],[.38,17.9],[.66,17.71],[.71,17.17],[1.14,17.13],
    [1.45,16.76],[1.76,16.78],[2.28,16.42],[3.95,16.27],[5.14,16.4],[5.57,16.63],
    [6.81,16.92],[9.72,16.81],[10.68,16.03],[11.24,16.05],[11.47,16.43],[11.82,16.26],
    [12,16.16],[12,.005]],(u,v)=>v<.2?0xafa08a:v<.46?m.brass:m.silk,steps);
  ranks(base,detail,5.73,4.22,.5,22,17.88,true);
  ranks(base,detail,5.32,5.46,0,22,17.95);
  if(!detail)return;
  for(const [r,h,w] of [[17.03,1.29,.114],[16.83,1.69,.126],[16.94,5.1,.165],[16.92,5.53,.143],[16.21,10.95,.129],[16.35,11.49,.16]]){
    base.ring(0,h,0,r,w,m.raised,[PI/2,0,0],92,6);
  }
  for(let i=0;i<72;i++){
    const a=TAU*i/72;
    base.oval(16.95*sin(a),5.33,16.95*cos(a),.211,.237,.18,m.hem,a,6);
  }
  for(let i=0;i<22;i++){
    const a=TAU*(i+.5)/22;
    const floret=(u,v)=>{
      const w=2*u-1;
      const t=a+(1-v**1.64)*w*PI/22*.79;
      const r=L(16,16.98,sin(v*PI))-.19*w*w;
      return [r*sin(t),6.28+4.92*v,r*cos(t)];
    };
    base.sheet(6,7,floret,m.silk);
  }
}
