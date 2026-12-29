import {sculptFace} from './gold-head.js';
import {metal as g,PI,TAU,span,stroke,cos,sin,sides,petals} from './gold-craft.js';
import {tint} from './mesh.js';
import {regalia,aureole} from './wenshu-crown.js';
import {hands} from './wenshu-ruyi.js';
import {robe} from './wenshu.js';
import {mountLion} from './shuxiang-lion.js';
import {foldedKnee,pendent,openFoot} from './seated-silk.js';

// Local front elevation from H026, with H027 for the projecting knee
// and the raised, smaller lotus that supports the descending left foot.
function riding(k,detail){
  k.oval(.12,53.75,0,8.56,4.314,6.27,g.silk,0,detail?31:11);
  foldedKnee(k,detail,[
    [-11.49,55.42,2.07,.216,.24],[-10.88,55.25,2.13,1.46,2.21],
    [-9.31,55.13,2.32,2.26,3.27],[-6.18,54.93,2.95,2.54,4.31],
    [-3.81,54.23,3.68,2.17,4.19],[-.24,54.23,4.46,1.84,3.34],
    [2.74,54.65,4.37,1.58,2.73],[4.5,54.93,4.18,.24,.31]
  ]);
  foldedKnee(k,detail,[
    [-.1,54.73,1.2,1.31,1.7],[2.11,54,1.94,2.75,3.65],
    [6.41,53.68,2.78,3.24,3.92],[9.92,52.91,3.61,2.63,3.19],[11.27,52.7,3.48,.25,.21]
  ],g.robe);
  pendent(k,detail,[
    [42.94,2.11,2.26,8.85,5.93],[44.24,2.39,2.51,8.59,5.67],
    [47.68,2.183,2.428,8.72,5.38],[51.41,2.824,3.169,8.43,4.49],
    [53.56,2.496,3.06,8.26,3.95],[54.86,1.29,1.63,8.24,3.66]
  ]);
  openFoot(k,detail,8.79,41.39,6.13);
  // Silk descending from the two bound shoulders and the sash on the hip.
  for(const s of sides){
    const r=s===1?1:.924;
    stroke(k,[[5.76*s,64,.25],[8.35*s,60.94,.31],[9.56*s,55.4,-1.6],
      [10.44*s,51.31,-1.26],[11.16*s,45.53,-.74],[10.31*s,42.45,.13]],
      [.58,.732,.733,.892,.688,.06],0xac3819,detail?10:5,detail?34:12);
    if(detail){
      const shape=span(37,t=>[s*(5.29+5.94*sin(t*PI*.65)),64.13-22.06*t,.38+.77*sin(PI*t*3.1)*r]);
      stroke(k,shape,[.089,.18,.213,.033],g.raised,6,36);
    }
  }
}

function step(k,detail){
  const x=8.76,z=7.18;
  k.revolve([[38.64,.86],[39.53,1.87],[40.33,2.446],[41.24,2.69],[41.48,2.28],[41.53,.041]].map(([y,w])=>[y,w,w,x,z]),g.hem,detail?46:15);
  petals(k,detail,x,39.36,z,1.94,.98,2.26,detail?13:10,.5);
  for(const s of sides){
    const a=[x,39.91,z];
    stroke(k,[a,[x-.39,38.35,z],[x+.88*s,36.28,z+1.62],[x+s*2.13,35.87,z+1.94],[x+s*2.47,36.72,z+2.17]],[.377,.344,.557,.427,.034],g.silk,detail?8:5,detail?22:7);
  }
}
function cloud(k,detail,s){
  // H027 shows the cloud fans as broad, outlined enamel scrolls. Each
  // branch is tangent to the outside of its spiral where it curls back.
  const pine=0x178161,lapis=0x264598,red=0xdf3926;
  const tips=[[14.28,46.03,2.05,pine],[17.54,45.69,1.88,lapis],[19.96,43.37,1.96,pine],
    [15.58,42.99,2.63,red],[12.91,42.32,1.41,lapis],[17.92,41.23,1.82,red],
    [13.81,39.33,1.57,pine],[15.87,37.23,1.37,lapis]];
  for(let j=0;j<tips.length;j++){
    if(!detail&&j>3)break;
    const [cx,cy,r,color]=tips[j],n=detail?39:18;
    const path=t=>{
      const a=TAU*1.23*t-.78,f=r*(1-.881*t);
      return [cx+f*cos(a),cy+f*sin(a)];
    };
    const [x,y]=path(0),z=4.46+j*.482;
    const points=span(n,t=>{
      const v=Math.min(t/.411,1),w=1-v;
      const [px,py]=t>.411?path((t-.411)/.589):[
        9.19*w**3+3*(10.63+.19*j)*w*w*v+3*(x-r)*v*v*w+x*v**3,
        33.94*w**3+3*(36.25+.18*j)*w*w*v+3*(y-1.27*r)*v*v*w+y*v**3];
      return [px*s,py,z-2.51*w+.119*t,r*(.162+.251*sin(t*PI))*(1-.453*t**8)];
    });
    const ribs=points.map(([x,y,z,r],i)=>{
      const a=points[Math.max(0,i-1)],b=points[Math.min(n,i+1)];
      const theta=Math.atan2(b[1]-a[1],b[0]-a[0]);
      return [x,y,z,-r*sin(theta),r*cos(theta)];
    });
    k.sheet(detail?12:6,n,(u,v,m,i)=>{
      const [x,y,z,a,b]=ribs[i],c=cos(TAU*u);
      return [x+c*a,y+c*b,z+.285*sin(TAU*u)];
    },u=>tint(detail&&Math.abs(cos(TAU*u))>.856?0xffedca:color,.931+.112*sin(TAU*u)));
    const [tx,ty,tz,f]=points[n];
    k.oval(tx,ty,tz,f*1.33,f*1.33,.297,color,0,detail?9:6);
  }
}

export function shuxiang(body,base,p,detail){
  let face;
  body.place([0,29.53,.16],[.584,.548,.573],()=>{
    face=body.part('文殊 · 头面',()=>sculptFace(body,p.kind,detail,{x:0,y:79.72,z:.66,scale:1,bow:.048,yaw:0,roll:0,reference:true}));
    robe(body,detail,true);
    body.part('五佛冠与垂饰',()=>regalia(body,face,detail));
  });
  body.part('文殊 · 斜持如意',()=>body.place([0,29.16,.35],[.639,.556,.579],()=>hands(body,detail,true)));
  body.part('文殊 · 右膝横盘与左足下垂',()=>riding(body,detail));
  mountLion(base,detail);
  base.part('足下小莲台',()=>step(base,detail));
  base.part('尖拱背光',()=>base.place([0,2.89,-.41],[1.029,.77,.928],()=>aureole(base,detail,true)));
  base.part('如意云头',()=>{for(const s of sides)cloud(base,detail,s)});
  return face.centerY*.548+29.53;
}
