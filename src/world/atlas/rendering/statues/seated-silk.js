// Staggered folds around a bent knee. All section rings share indices,
// including their interior caps. Horizontal knee and pendent calf have
// separate profiles so the hem widens at the ankle instead of stretching.
import {L,PI,TAU,sin,cos,sides,metal as g,profile,stroke,span} from './gold-craft.js';
import {cloth,cast} from './gold-fabric.js';
import {tint} from './mesh.js';

export function foldedKnee(k,detail,rows,color=g.silk,crease=1){
  const path=profile(rows);
  function circle(a,t,extra=0){
    const [x,cy,cz,h,d]=path(L(rows[0][0],rows.at(-1)[0],t));
    const f=sin(PI*t)**.63;
    const w=(a+1.79*t-.38*sin(PI*2*t)-.29*cos(a));
    const fold=f*(.191*sin(6*w-.41)+.111*cos(11*w)+.109*sin(4*a-10*t))*crease;
    return [x,cy-(h+fold+extra)*cos(a),cz+(d+fold+extra)*sin(a)];
  }
  cast(k,detail?64:16,detail?52:15,(a,t)=>circle(a,t),(a,t)=>tint(color,.961+.085*sin(6*(a+1.79*t-.38*sin(PI*2*t)-.29*cos(a))-.41)),true);
  if(!detail)return;
  for(let i=0;i<4;i++){
    const seam=t=>circle(1.13+i*.37+.684*cos(t*PI*1.54+.38)-.45*t,.045+.91*t,.014);
    stroke(k,span(30,seam),t=>(.053+.041*Math.sin(PI*t))*(.16+.84*sin(PI*t)),i===0?g.hem:color,6,31);
  }
}

export function pendent(k,detail,rows,color=g.silk){
  const path=profile(rows);
  const section=(a,t,extra=0)=>{
    const [y,w,d,x,z]=path(L(rows[0][0],rows.at(-1)[0],t));
    const fold=(1-t**2)*(.21*sin(5*a+t*11.7)+.13*sin(9*a-t*4.75)+.137*cos(a*3-t*13.7));
    const drape=(1.142+.53*cos(PI*t))*(1-cos(a))*(1-t**5);
    return [x+(w+fold+extra)*sin(a),y+drape,z+(d+fold+extra)*cos(a)];
  };
  cast(k,detail?70:16,detail?44:14,(a,t)=>section(a,t),(a,t)=>tint(color,.968+.062*sin(5*a+t*11.7)));
  for(const h of detail?[0,.049,.26,.52,.76]:[0]){
    stroke(k,span(detail?56:18,t=>section(t*TAU,h,.04)),h===0?.131:.074,h<.1?g.hem:color,6,detail?56:18);
  }
}

// A relief band drops from the lotus rim in shallow hanging arcs. The underside
// follows the same curve and returns into the casting without a detached edge.
export function hangingSilk(k,detail,r,y,count,h,phase=0){
  for(let i=0;i<count;i++){
    const panel=(u,v)=>{
      const a=TAU*(i+phase+u-.5)/count;
      const sag=sin(u*PI)**.74;
      const ridge=.243*cos(7.3*PI*v+.37*cos(2*PI*u));
      const d=r+.27+.92*sin(v*PI*.88)+.45*sag+ridge*sag;
      return [d*sin(a),y+.12-.95*v-sag*(.68+v*h)+.134*cos(8*PI*u),d*cos(a)];
    };
    cloth(k,detail?34:10,detail?25:6,panel,([x,b,z])=>[x*.923,b+.16,z*.923],
      (u,v)=>tint(g.silk,.945+.128*cos(7.3*PI*v+.37*cos(2*PI*u))),true,.08);
    for(const v of detail?[.763,.884,1]:[1]){
      stroke(k,span(26,t=>panel(t,v)),v===1?.136:.065,v===.884?g.brass:g.raised,5,25);
    }
    if(detail)for(let j=1;j<14;j++){
      const [x,b,z]=panel(j/14,.825);
      const d=j%2?.117:.176;
      k.oval(x*1.006,b,z*1.006,d,d*1.45,d,g.hem,0,7);
    }
  }
}

export function openFoot(k,detail,x,h,z){
  k.oval(x,h+1.21,z-.71,1.55,1.523,2.154,g.skin,[.218,.079,.15],detail?21:10);
  k.oval(x,h+.683,z+.826,1.688,.768,2.286,g.skin,[.12,.042,.092],detail?25:11);
  if(detail)for(let j=0;j<5;j++){
    const a=x-1.21+.667*j,r=.473-.045*j,b=z+2.778-.091*j;
    k.oval(a,h+.441+r*.14,b,r,r*.96,.79-.044*j,g.skin,[.11,.092,.072],11);
    k.oval(a,h+.418+r*.77,b+.388,.69*r,.27*r,.29,g.raised,[.364,.109,.12],9);
  }
}
