// H078, H080, H099 and the frontal photograph from the Emei Buddhist
// Association. The elephants stand on a shared lotus. Their projecting
// foreheads, pendent ears and curled trunks are visible from the stairs.
import {PI,TAU,sin,cos,profile,span,sides,stroke,L,S,metal as g,petals} from './gold-craft.js';
import {cast,cloth} from './gold-fabric.js';
import {gold as c} from './puxian-craft.js';

// Horizontal sections from the rump to the broad forehead. A single
// smoothly changing section joins the cranium to the shoulder.
const back=profile([
  [2,17,2.1,3],[6,17.45,5.91,7.73],[10,17.97,6.09,7.15],
  [13,19.12,5.67,6.14],[15.5,20.23,4.46,5.05],[17.3,20.44,3.68,4.96],
  [19.52,20.93,4.04,4.67],[21.41,21.41,4.11,4.53],
  [23.15,21.81,3.84,4.08],[24.52,22.04,3.04,3.09],[25.21,22.01,.43,.52]
]);
const leg=profile([
  [5.62,1.61,1.82,15.84],[5.94,2.02,2.14,15.83],[6.38,1.88,2.06,15.71],
  [7.24,1.59,1.66,15.41],[8.67,1.38,1.52,15.38],
  [10.03,1.53,1.71,15.57],[10.68,1.67,1.82,15.56],
  [12.23,1.7,1.98,15.28],[14.45,1.82,2.45,14.98],
  [17.93,2.49,3.26,13.8],[19.87,2.57,3,13.22],[21.61,1.16,1.32,12.82]
]);
function feet(k,detail,s){
  const x=s*3.14;
  function column(a,t){
    const [y,w,d,z]=leg(L(5.62,21.61,t));
    const fold=detail?.102*cos(y*8.2)*Math.exp(-((y-10.1)**2)):.01;
    return [x+(w+fold)*sin(a),y,z+(d+fold)*cos(a)];
  }
  cast(k,detail?16:8,detail?21:7,column,c.middle);
  // The bent rear leg comes back onto the outside of the lotus. It is
  // almost hidden face on and defines the negative space in profile.
  stroke(k,[[4.02*s,18.34,8.84],[4.57*s,14.09,9.13],[4.85*s,9.24,7.15],
    [5.19*s,6.82,7.43],[5.22*s,5.89,7.57]],[2.37,2.13,1.45,1.34,1.58],c.middle,detail?11:5,detail?11:4);
  if(!detail)return;
  for(let j=-2;j<=2;j++){
    const a=j*.56;
    k.oval(x+1.87*sin(a),6.32,15.83+2.03*cos(a),.563,.452,.142,c.edge,a,8);
  }
  for(const t of [.102,.277,.324]){
    stroke(k,span(11,u=>column((u-.5)*3.7,t)),.064,c.shaded,5,12);
  }
}
function head(k,detail,s){
  // The ear folds down from a high attachment instead of standing out
  // horizontally. The turned rim and lining share their boundary.
  const ear=(u,v)=>{
    const a=2*u-1,w=1.579+.413*sin(v*PI)-.88*v**6;
    const fluting=.202*sin(a*8+v*3.6)*sin(v*PI);
    return [s*(4.42+w*a+.982*v-.475*cos(PI*v)),24.62-10.32*v-.93*a*a*(1-2*v),
      20.98+1.1*cos(PI*(v-.45))-.89*a+fluting+.424*a*a];
  };
  cloth(k,detail?13:5,detail?16:5,ear,([x,y,z])=>[x-.43*s,y+.08,z-.72],c.satin,s>0,.124);
  if(detail){
    for(const u of [.09,.85])stroke(k,span(17,t=>ear(u,t)),t=>.065+.12*sin(PI*t),c.edge,6,19);
    for(const u of [.28,.64])stroke(k,span(14,t=>ear(u,.24+.74*t)),.062,c.shaded,5,14);
  }
  k.oval(2.33*s,21.26,23,1.628,1.79,1.666,c.satin,0,detail?16:7);
  if(detail){
    const lid=(u,n)=>[s*(1.66+1.66*u),21.43+.38*u+(n?.34:-.096)*sin(PI*u),24.54+.089*sin(PI*u)-.34*u**3];
    for(const j of [0,1])stroke(k,span(9,u=>lid(u,j)),u=>.043+.115*sin(PI*u),j?c.edge:c.incised,6,10);
    k.oval(2.359*s,21.675,24.575,.389,.144,.1,c.sable,s*.163,9);
    stroke(k,[[1.56*s,21.91,24.59],[2.47*s,22.6,24.22],[3.36*s,22.43,23.98],[3.743*s,21.41,23.6]],
      [.12,.241,.147,.043],c.edge,6,12);
  }
  // Three distinct sockets. Each tusk slopes downward out of the cheek
  // and turns only at the very tip, as seen from the side of the summit.
  for(let j=0;j<3;j++){
    const y=18.87+j*.81,h=14.39+j*.92,z=32.29+j*.674;
    const arc=[[1.965*s,y+.84,22.54],[(2.21+.217*j)*s,y,24.04],
      [(2.56+.29*j)*s,y-2.28,26.68],[(2.99+.36*j)*s,h+.675,29.17],
      [(3.34+.425*j)*s,h,z-1.01],[(3.55+.456*j)*s,h+.194,z]];
    stroke(k,arc,[.676,.566,.467,.354,.212,.009],c.highlight,detail?9:5,detail?15:6);
    if(detail)stroke(k,arc.slice(0,2),[.664,.695,.602],c.edge,8,4);
  }
}
function elephant(k,detail){
  cast(k,detail?25:10,detail?29:10,(a,t)=>{
    const [z,y,w,h]=back(L(2,25.21,t));
    const crease=.103*sin(6.41*z)*Math.exp(-(((z-16.61)/1.792)**2));
    const ridge=.21*cos(4*a)*S(z,18.5,22.4);
    return [(w+crease-ridge)*sin(a),y-(h+crease-ridge)*cos(a),z];
  },c.satin);
  for(const s of sides){feet(k,detail,s);head(k,detail,s)}
  const curve=[[0,23.68,23.14],[0,21.94,24.03],[0,19.44,24.51],[0,17.17,24.98],
    [.06,14.45,25.54],[.099,11.81,25.13],[.16,8.79,24.32],[.27,6.29,23.82],
    [.35,5.73,24.61],[.31,6.06,25.71],[.28,6.78,26.33]];
  const girth=t=>.715+1.41*(1-t)**2.41+.13*S(t,.926,1)
    +(detail?.094*sin(t*PI*49)*S(t,.185,.4)*(1-S(t,.733,.899)):0);
  stroke(k,curve,girth,c.edge,detail?14:7,detail?69:14);
  k.oval(.28,6.78,26.33,.827,.619,.746,c.satin,[-.627,0,0],detail?11:7);
  if(!detail)return;
  for(const s of sides)k.oval(.28+.296*s,7.22,26.68,.217,.077,.295,c.sable,[-.63,0,0],8);
  for(const [h,z,r] of [[23.94,25.18,.558],[21.267,25.77,.357]]){
    k.ring(0,h,z,r,.117,c.edge,0,15,5);
    k.oval(0,h,z,r,r,.201,c.middle,0,9);
    k.oval(0,h,z+.155,r*.52,r*.52,.104,g.raised,0,7);
  }
}

// An embroidered saddle cloth between each pair of heads. The rolls
// return into the shoulders. The arabesques follow the bent cloth.
function clothPanel(k,detail){
  const panel=(u,v,off=0)=>{
    const q=2*u-1,arch=sin(v*PI);
    return [q*(4.16+.781*v),25.45-12.51*v+.561*q*q,
      10.76+4.08*sin(PI*.58*v)+1.09*arch-.684*q*q+.091*cos(14*q)+off];
  };
  cloth(k,detail?14:5,detail?12:5,panel,([x,y,z])=>[.971*x,y,z-.528],c.satin,true);
  if(!detail)return;
  for(const h of [.035,.095]){
    for(const u of [h,1-h])stroke(k,span(11,v=>panel(u,v,.065)),.086,c.edge,5,11);
    stroke(k,span(14,u=>panel(u,1-h*.71,.065)),.106,c.edge,5,14);
  }
  const ornament=(x,y)=>panel(.5+x*.395,.553-y*.335,.125);
  for(const s of sides){
    stroke(k,[[0,-.97],[.38,-.679],[.79,-.601],[.874,-.293],[.65,-.16],[.534,-.312],
      [.719,-.386],[.634,-.329]].map(([x,y])=>ornament(x*s,y)),.109,g.hem,5,18);
    stroke(k,[[.076,.085],[.468,.4],[.78,.331],[.9,.54],[.678,.79],[.349,.656],
      [.389,.491],[.55,.561]].map(([x,y])=>ornament(x*s,y)),.102,c.edge,5,17);
  }
  stroke(k,span(42,t=>{
    const a=t*TAU,d=.367+.067*cos(8*a);
    return ornament(d*sin(a),d*cos(a));
  }),.141,c.edge,6,43);
  k.oval(...ornament(0,0),.623,.771,.191,c.middle,0,10);
}
export function summitElephants(k,detail){
  const n=detail?84:24;
  k.revolve([[0,27.81],[.35,27.88],[.52,27.41],[2.1,27.173],[2.51,27.88],[2.92,27.91],
    [3.03,27.52],[3.48,26.07],[5.06,22.42],[5.51,20.17],[5.92,16.87],[6.021,13.75],
    [10.28,12.78],[17.1,12.36],[21.65,12.73],[24.63,12.04],[25.81,10.72],
    [27.04,10.31],[29.93,10.56],[31.81,.027]],(u,v)=>v<.116?g.brass:v>.621?c.satin:c.middle,n);
  petals(k,detail,0,6,0,20.06,5.34,2.72,detail?24:16,.5,true);
  for(let i=0;i<4;i++){
    k.part('金顶 · 六牙象 '+(i+1),()=>k.place([0,0,0],1,()=>elephant(k,detail),i*PI*.5));
    k.place([0,0,0],1,()=>clothPanel(k,detail),i*PI*.5+PI*.25);
  }
  if(!detail)return;
  for(const y of [.42,2.89])k.ring(0,y,0,27.78,.157,c.edge,[PI*.5,0,0],n,6);
  // Golden scrolls above the lower lotus, carved on the central support.
  for(let i=0;i<8;i++)k.place([0,0,0],1,()=>{
    for(const s of sides)stroke(k,span(21,t=>{
      const a=TAU*1.025*t,r=2.612-2.21*t,b=s*(2.81-r*cos(a))/13;
      const y=9.437+r*sin(a),R=12.98-.187*(y-10.28);
      return [R*sin(b),y,R*cos(b)];
    }),t=>.178-.066*t,g.hem,5,24);
  },i*PI*.25);
}
