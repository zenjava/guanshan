import {TAU,PI,sin,cos,abs,sqrt,max,metal as g,span,stroke,sides,S,smooth,profile} from './gold-craft.js';
import {tint} from './mesh.js';
import {gold as c,radial} from './puxian-craft.js';

// Retain the pair of bodies fused along the spine and lift the garment
// from the folded knees of the source into a standing, fluted lower hem.
const fit=profile([
  [1.14,11.6,9.36],[2.1,11.41,9.16],[6.5,10.53,8.83],[14,9.71,8.03],
  [23,8.62,7.37],[28.94,8.87,7.21],[31.38,8.32,7.02],[34,8.16,6.81],
  [39,8.77,7.52],[44,9.41,7.81],[47.78,9.64,8.21],[50.6,10.34,7.9],
  [52.17,10.03,7.48],[53.63,8.72,6.53],[54.39,7.31,6.46],[55.64,5.91,5.98],
  [56.71,5.77,5.79],[57.65,6.32,6.32],[59.14,6.61,6.61],[60.56,6.29,6.29],[61.8,5.64,5.64]
]);
const garment=(x,y)=> {
  const a=fit(y);
  const u=x/a[1];
  return a[2]*sqrt(max(.006,1-u*u));
};
function sculptSkirt(k,detail,seated){
  // Cut the three shallow folds into the actual skin. A denser run
  // of neck sections keeps the tiny hollows continuous around the
  // throat without increasing the tessellation of the long drape.
  const rows=detail?99:19;
  const lower=detail?51:14;
  const section=t=>{
    const j=t*rows;
    if(j<lower)return seated?29.12+24.51*j/lower:1.14+52.49*j/lower;
    const u=(j-lower)/(rows-lower);
    return 53.63+(u<.82?4.79*u/.82:4.79+3.38*(u-.82)/.18);
  };
  const hollow=h=>smooth(h,55.27,.117)+smooth(h,56.13,.115)+smooth(h,56.96,.121);
  function drape(u,v){
    const h=section(v),a=(u-.5)*TAU;
    const side=abs(sin(a));
    const front=abs(cos(a));
    const sag=.32*S(h,53.86,55.17)*(1-S(h,57.15,59.33))*(side*side+.27*sin(2*a)**2);
    const y=h+sag;
    const [,w,r]=fit(y);
    v=(h-1.14)/58;
    const loose=1-S(y,27,35),hem=1-S(y,1.51,10);
    // All angular harmonics have integral periods at the back seam.
    const pleat=a+.23*sin(3.08*v+.61)+.041*cos(7*a+4.7*v);
    const t=.59*cos(13*pleat)+.23*cos(28*a-5*v)+.26*sin(7*pleat-.6);
    // Keep the metal under the jaw. At the seated scale the four chins
    // meet the neck earlier than in the tall standing adaptation.
    const jaw=seated?-1.88*S(h,53.71,56.89)+.391*S(h,57.57,59.55):
      1.05*S(h,56.64,59.46)*(1-S(h,59.56,61.8))*(.61+.39*cos(4*a));
    const neck=detail&&h>54?.086*hollow(h-.23)-.125*hollow(h):0;
    const chest=seated?.382*smooth(h,46.48,2.51)*smooth(side,.272,.201):0;
    const puff=loose*(.47+.43*hem)*t+.69*smooth(y,17,8)*smooth(side,.26,.14)
        +.2*(1-loose)*cos(5*a)*sin(PI*v)*(1-S(h,53,55))+jaw+neck+chest;
    const overhang=.62*(1+cos(13*pleat))*hem;
    const foot=.93*smooth(cos(2*a),.73,.26)*hem;
    const rise=hem*(.45*front+overhang+foot-.49);
    return [(w+puff)*sin(a),y+rise,(r+puff)*cos(a)];
  }
  k.sheet(detail?100:32,rows,drape,(u,v)=>{
    const h=section(v),a=(u-.5)*TAU;
    v=(h-1.14)/58;
    const x=abs(sin(a));
    if(h>54&&detail)return tint(c.flesh,1-.095*hollow(h)-.074*S(h,57.34,58.79));
    if(h>53.6||h>44+7*x*x&&x<.58)return c.flesh;
    return tint(v>.49?g.silk:c.middle,.96-.116*cos(a*13+v*2.57)*S(v,.18,.63));
  });
  k.sheet(detail?76:23,1,(u,v)=>{
    const [x,y,z]=drape(u,0);
    return [(1-v)*x,y+.24*v,z*(1-v)];
  },c.shaded,true);
  k.sheet(detail?48:16,1,(u,v)=>{
    const [x,y,z]=drape(u,1);
    return [(1-v)*x,y+.39*v,z*(1-v)];
  },c.flesh);
  if(seated)return;
  for(const h of detail?[0,.0062,.0135]:[0]){
    const seg=detail?92:24;
    stroke(k,span(seg,t=>drape(t,h)),h===0?.17:.076,h===.0062?g.brass:c.edge,5,seg);
  }
  for(const a of [0,PI]){
    const {oval,line}=radial(k,a,detail);
    for(const s of sides){
      const x=3.09*s;
      oval(x,1.046,6.83,2.12,1.046,4.08,c.flesh,detail?17:8);
      oval(x,1.6,5.53,1.66,1.74,2.33,c.flesh,detail?13:6);
      if(!detail)continue;
      for(let j=0;j<5;j++){
        const h=.586-.057*j,len=.933-j*.092;
        const xx=x+s*(j*.727-1.456),z=10.33-.142*j-.12*abs(j-1);
        oval(xx,h+.026,z,.458-j*.044,h,len,c.flesh,9);
        oval(xx,1.862*h,z+.36*len,.313-.036*j,.083,.28*len,g.hem,7);
      }
      line([[x-1.56,1.47,6.47],[x,2.09,7.63],[x+1.56,1.47,6.45]],.1,c.edge,5,7);
    }
  }
}

// Low, nested U-shaped cowl. The folds are cut into a broad continuous
// sheet; the edge highlights follow the same curves at every camera angle.
function mantle(r,front,seated){
  const {detail,line,sheet,oval}=r;
  const diagonal=front&&seated;
  function collar(u,v,offset=0){
    if(diagonal){
      // H078. The cloth rises from the waist to a knot at the left
      // shoulder. The original reverse retains its nested U-shaped hem.
      const x=-6.32+11.73*u+.77*v;
      const y=37.83+1.52*u+11.74*u**3.31-4.14*v+.476*cos(5.31*u);
      const fold=.342*cos(PI*5.18*v+u*.81);
      return [x,y,garment(x,y)+.821+.46*sin(u*PI)+fold+offset];
    }
    const angle=(u-.5)*PI*.974;
    const x=(5.47+2.88*v)*sin(angle)*(1-.27*sin(angle)**8);
    const neckline=front?44.71:44.19;
    const y=53.76-((53.76-neckline)+v*10.95)*cos(angle)**.655+.37*cos(u*TAU);
    const ridge=(.59+.37*v)*(.58+.43*sin(v*PI*11+.32*cos(7*u)));
    const z=garment(x,y)+.43+ridge+.35*abs(sin(angle))+.25*v+offset;
    return [x,y,z];
  }
  r.fabric(detail?44:14,detail?32:9,collar,(u,v)=>tint(c.satin,.87+.122*sin(v*PI*11)),true);
  for(const v of detail?[0,.114,.655,.698,.96,1]:[0,1]){
    line(span(18,t=>collar(t,v,.054)),v===1?.203:.106,v===.655?g.brass:c.edge,detail?6:4,detail?28:12);
  }
  if(diagonal){
    line([[4.33,46.01,8.09],[5.27,49.02,7.82],[6.89,51.99,7.09],[7.942,51.87,6.8],
      [7.59,50.733,7.16],[6.33,51.006,7.34],[5.513,49.213,7.89]],
      [.084,.519,.657,.422,.412,.249,.132],c.satin,detail?10:5,detail?22:8);
    line([[-2.39,37.8,8.61],[-3.17,36.83,8.384],[-2.76,34.562,8.211],[-3.28,32.62,8.419]],
      [.531,.754,.421,.161],c.edge,detail?9:5,detail?12:5);
  }
  for(const side of sides){
    // The long stole runs over each shoulder and disappears between the
    // two joined sleeves. Its turned border is embroidered with half-pearls.
    const band=(u,v)=>{
      const t=u-.5;
      const x=side*(6.01+3.41*t+.67*sin(PI*v)+.42*cos(3.25*PI*v));
      let y=54.12-v*23.4+.22*cos(4.5*t);
      const z=garment(x,y)+1.28-.29*t+.42*cos(t*11)-.86*S(y,51.1,54.36);
      return [x,y,z];
    };
    r.fabric(detail?14:6,detail?23:7,band,c.satin,side>0);
    for(const u of detail?[0,.17,.88,1]:[.085]){
      line(span(18,v=>band(u,v)),u===.17?.083:.152,u===.17?c.incised:c.edge,detail?5:4,detail?18:8);
    }
    if(detail){
      for(let j=0;j<16;j++)oval(...band(.09,.05+j*.054),.155,.207,.132,g.raised,6);
    }
    if(seated)continue;
    // Embroidered vertical panel, broadening at the foot of the robe.
    const panel=(u,v)=>{
      const w=(u-.5)*2,x=side*(6.76+1.34*w+1.63*v+.991*sin(v*4.83+2.13));
      const y=31.26-26.65*v+.73*w*w;
      return [x,y,garment(x,y)+.74+.32*sin(w*5.16+v*3.4)+.24*cos(v*8.2)];
    };
    r.fabric(detail?10:5,detail?23:6,panel,g.silk,side>0);
    if(detail){
      for(const u of [0,.15,.85,1])line(span(16,v=>panel(u,v)),u===0||u===1?.138:.069,c.edge,5,17);
      for(const v of [.92,.948,1])line(span(9,u=>panel(u,v)),.092,v===.948?g.brass:c.edge,5,10);
    }
  }
  // In the rear view the inner garment is undecorated. The raised sash
  // and pendant of the scepter-facing body distinguish the two sides.
  if(front&&detail){
    for(const h of diagonal?[0,1,2]:[0,1]){
      const point=t=>{
        const a=t*PI,x=5.46*cos(a),y=diagonal?53.19-(1.62+1.919*h)*sin(a):53.76-(4.82+1.11*h)*sin(a);
        return [x,y,garment(x,y)+(diagonal?.18+.473*sin(a)**2:.39)];
      };
      line(span(23,point),diagonal?.074:.125,g.hem,5,23);
      if(h)for(let j=1;j<24;j++)oval(...point(j/24),.149,.177,.151,c.edge,6);
      if(diagonal&&h!==1){
        const [x,y,z]=point(.5);
        for(let i=0;i<8;i++)oval(x+.691*sin(i*PI/4),y+.597*cos(i*PI/4),z+.159,.259,.283,.295,c.edge,7);
        oval(x,y,z+.26,.514,.55,.317,g.raised,9);
      }
    }
    if(diagonal){
      line([[0,47.86,8.842],[0,46.65,8.767],[0,45.61,8.384]],[.071,.139,.063],g.hem,6,7);
      oval(0,45.49,8.352,.265,.491,.276,c.edge,9);
      return;
    }
    oval(0,47.4,8.66,.93,1.11,.38,c.shaded,12);
    oval(0,47.4,8.93,.61,.86,.275,g.raised,10);
    oval(0,47.4,9.127,.422,.53,.136,g.hem,8);
  }
}
function apron(r){
  const {sheet,line,detail}=r;
  // Crescent pleats run from the waistband down over the standing thighs.
  const silk=(u,v)=>{
    const a=PI*(u-.5)*.871,x=(7.12+.66*v)*sin(a);
    const y=32.73-v*(6.31+10.14*cos(a)**1.34)-.88*sin(a)**2;
    const z=garment(x,y)+.66+.39*sin(v*24.5+sin(a*3))+.45*abs(sin(a));
    return [x,y,z];
  };
  r.fabric(detail?32:9,detail?32:9,silk,(u,v)=>tint(g.silk,.98+.14*sin(v*24.5)),true);
  for(const v of detail?[.88,.964,1]:[1])
    line(span(18,t=>silk(t,v)),v===1?.188:.098,v===.964?c.shaded:c.edge,detail?6:4,detail?23:11);
}
export function joinedRobes(k,detail,seated=false){
  sculptSkirt(k,detail,seated);
  for(const side of [0,1]){
    const r=radial(k,side*PI,detail);
    mantle(r,side===0,seated);
    if(!seated)apron(r);
  }
}
