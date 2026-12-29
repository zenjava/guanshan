// The Shuxiang Temple image rides a blue-green lion turning toward the
// viewer's right. Its silhouette, hooked brows, curled mane, open jaws,
// stepped harness and bell fringe remain visible on this standing version.
// Photographic references:
// https://kyotojournal.org/blog-highlights/glimpses-of-wutai-shan/
// https://blog.udn.com/e0938767770/129282486
// https://fo.china.com/fonews/20001205/20220427/25608458.html
import {TAU,PI,cos,sin,span,stroke,petals,move} from './gold-craft.js';
import {gilt as gold,lion} from './wenshu-pigments.js';

const sides=[-1,1];
const {blue:skin,deep:navy,enamel,leaf:mint,red:coral,ivory}=lion;

function coat(k,detail){
  const n=detail?17:7;
  const flank=(x,y,z,w,h,d,c,roll=0)=>k.oval(x,y,z,w,h,d,c,[0,0,roll],n);
  // Torso carried through the flexed hocks and the extended forepaw.
  flank(-1.41,5.67,9.5,6.31,2.04,2.49,skin,-.053);
  flank(2.18,5.57,11.13,3.27,2.66,2.34,skin,.13);
  flank(-5.42,5.64,9.48,2.87,2.47,2.3,navy,-.314);
  for(const d of sides){
    for(const front of [true,false]){
      const x=front?2.25+2.13*d:-5.98-d*.96;
      const z=front?12.33-.53*d:9.53+1.41*d;
      const c=d===1||front?skin:navy;
      const thigh=front?[[x-.41,6.27],[x-.2,4.94],[x-.31,3.71],[x-.46,2.8],[x-.37,1.62],[x,1.29]]:
        [[-5.66,6.47],[-5.82,5.17],[-4.96,4.38],[-6.23-.4*d,3.23],[x-.75,2.45],[x-.48,1.52],[x,1.34]];
      stroke(k,thigh.map(([a,b])=>[a,b,z]),front?[1.2,1.13,.99,.77,.66,.68]:[1.41,1.66,1.27,.88,.72,.64,.66],c,detail?11:5,detail?13:5);
      flank(x,1.24,z,1.3,.612,.88,c,.013);
      if(detail){
        for(let j=0;j<4;j++){
          const [a,b]=thigh[j+1];
          k.oval(a+.12*(j%2),b,z+[1.09,.95,.79,.66][j],.172,.17,.089,0xb9cadd,0,7);
        }
        for(let i=-1;i<=1;i++){
          flank(x+.78,1.17,z+i*.522,.71,.429,.33,mint,-.21);
          k.pole([x+1.33,1.14,z+i*.522],[x+1.65,.88,z+i*.556],.116,ivory,6,.028);
        }
        k.ring(x-.49,1.95,z,.679,.098,gold.hem,[PI*.5,0,.21],14,5);
        k.ring(x-.48,1.86,z,.685,.102,coral,[PI*.5,0,.21],14,5);
      }
    }
  }
  const tail=[[-6.91,5.61,9],[-9.11,5.77,8.55],[-10.89,7.27,8.31],
    [-11.26,8.77,8.26],[-10.56,9.81,8.83],[-9.58,9.32,9.17],[-9.54,8.54,9.48]];
  stroke(k,tail,[.67,.48,.39,.45,.49,.53,.054],enamel,detail?9:5,detail?18:7);
  if(!detail)return;
  for(let j=0;j<=2;j++)for(let i=0;i<=6;i++){
    const a=-.83+.25*i+.068*(j%2),b=.49*(j-1);
    const p=[2.18+3.29*sin(a)*cos(b),5.57+2.67*sin(b),11.13+2.36*cos(a)*cos(b)];
    k.oval(...p,.19,.19,.15,lion.foam,0,7);
  }
  // Gold bells and the red throat tassel fall in front of the near paw.
  const collar=t=>[-.92+6.08*t,6.39-1.67*sin(PI*t),12.14+1.81*sin(PI*t)];
  stroke(k,span(18,collar),.284,coral,7,24);
  for(let i=1;i<=7;i++){
    const p=collar(i/8);
    k.oval(...move(p,0,-.18,.26),.203,.229,.187,gold.raised,0,8);
  }
  for(let i=-3;i<=3;i++){
    const a=2.19+i*.26;
    stroke(k,[[a,4.75,14.15],[a+.18,4.12,14.36],[a-.1,3.71,14.37],
      [a+.09,3.19-.19*cos(i),14.64]],[.172,.224,.152,.012],coral,6,7);
  }
  for(let i=-2;i<=2;i++){
    stroke(k,[[-10.4,9.77,8.83],[-9.5+i*.09,9.4,9.5],[-9+i*.22,8.65,9.84+i*.14],
      [-9.5+i*.32,7.79,10.14+i*.27],[-9.2+i*.31,7.55-.29*i,10.38+i*.25]],
      [.25,.39,.27,.21,.007],i%2?mint:navy,6,9);
  }
  // Cloisonné saddle cloth and brass bells.
  for(let step=0;step<3;step++){
    const r=2.44-.36*step;
    k.sheet(16,5,(u,v)=>{
      const a=(2*u-1)*PI*.5;
      return [-2.1+r*sin(a),7.32-(r+.36)*v*cos(a),12.08+.12*step+.145*sin(PI*v)];
    },[coral,gold.raised,navy][step]);
  }
  for(let i=-3;i<=3;i++){
    const a=i*.45,x=-2.1+2.26*sin(a),y=7.31-2.81*cos(a);
    k.pole([x,y,12.1],[x,y-.52,12.16],.064,gold.hem,5);
    k.pole([x,y-.64,12.16],[x,y-.28,12.16],.238,gold.sun,7,.08);
    k.oval(x,y-.68,12.16,.098,.125,.098,coral,0,6);
  }
  for(let i=0;i<12;i++){
    const a=i*TAU/12;
    flank(-2.1+.818*cos(a),6.33+.815*sin(a),12.53,.2,.49,.148,gold.sun,a-PI*.5);
  }
  flank(-2.1,6.33,12.59,.43,.45,.24,enamel);
}

export function snarlingHead(k,detail){
  const yaw=.872;
  const pt=(x,y,z)=>[4.35+x*cos(yaw)+z*sin(yaw),9.04+y,12.61+z*cos(yaw)-x*sin(yaw)];
  const box=(x,y,z,w,h,d,c,rot=0,n=detail?15:7)=>k.oval(...pt(x,y,z),w,h,d,c,[0,yaw,rot],n);
  const tube=(pts,r,c,n=9)=>stroke(k,pts.map(v=>pt(...v)),r,c,detail?7:4,detail?n:4);
  // A mass of scalloped blue-green curls radiates from the throat.
  box(0,-1.13,-1.93,2.96,3.61,2.7,enamel);
  box(0,.65,-.28,2.29,2.03,2.13,skin);
  box(0,-.36,1.68,1.69,.71,1.31,navy);
  for(let i=0;i<(detail?26:11);i++){
    const a=i*TAU/(detail?26:11),x=sin(a),y=cos(a);
    const r=2.33+(i%3)*.24;
    const start=[x*2.14,y*2.1-.17,-.08],end=[x*r,y*r-.57,-1.4];
    const c=[enamel,lion.moss,mint][i%3];
    tube([start,end,[x*r,y*r-1.23,-2.8],[x*(r+.48),y*r-1.83,-3.31],
      [x*(r+.71),y*r-1.94,-3.65]],[.46,.62,.58,.28,.014],c);
    if(detail){
      tube(span(9,u=>{const b=a+u*TAU*1.2,w=.5*(1-u);return [start[0]+w*cos(b),start[1]+w*sin(b),.16+u*.4]}),[.18,.15,.086,.01],mint,10);
    }
  }
  // The upper snout and lower jaw enclose a recessed mouth, with two
  // curved canines on either side of the vermilion tongue.
  box(0,-1.08,1.42,1.54,1.28,1.05,0x491c2a);
  box(0,-2.01,1.88,1.54,.59,1.14,skin);
  box(0,-1.58,2.26,1.29,.21,.69,coral);
  box(0,-1.39,2.35,.74,.23,.59,lion.tongue);
  for(const s of sides){
    box(s*2.06,1.75,-.61,.77,.91,.35,mint,-s*.76);
    box(s*2.04,1.77,-.28,.48,.62,.16,coral,-s*.76);
    box(s*.85,-.15,2.31,1.06,.68,.88,skin,s*.26);
    box(s*1.032,1.04,1.54,.71,.69,.57,0x522718);
    box(s*1.032,1.04,1.76,.57,.48,.48,ivory);
    box(s*.921,1,2.21,.264,.278,.111,0x152025);
    tube([[.15*s,1.16,2.19],[.58*s,1.77,1.96],[1.43*s,1.93,1.57],[2.04*s,1.71,.92],[2.53*s,2.04,.48]],[.14,.41,.42,.24,.012],mint);
    tube([[s*1.96,.11,1.64],[s*1.58,-.91,2],[s*.91,-1.64,2.83],[0,-1.73,3]],[.147,.203,.174,.11],coral);
    tube([[s*1.22,-.16,2.64],[s*1.26,-.78,2.73],[s*1.18,-1.2,2.78]], [.206,.16,.011],ivory);
    if(!detail)continue;
    for(const [x,y,z] of [[1.86,.39,1.56],[1.7,-.24,2.32],[1.66,-.83,1.94],[1.44,-1.41,1.86],[1.21,-2.1,2.49],[.53,-2.3,2.75]]){
      box(s*x,y,z,.187,.177,.171,lion.foam,0,8);
    }
    for(let i=0;i<3;i++){
      box(s*(.13+i*.294),-.586,2.844,.151,.27,.137,ivory,0,8);
      box(s*(.14+i*.259),-1.53,2.686,.151,.21,.133,ivory,0,8);
      tube([[s*.95,-.14,2.92],[s*1.87,.06-i*.25,2.52],[s*2.37,.3-i*.59,1.61],[s*2.61,.75-i*.67,.92]],[.08,.13,.11,.008],gold.sun);
    }
    for(let i=0;i<4;i++)tube([[s*(i+.5)*.35,-2.18,2.5],[s*(i+.6)*.274,-2.57,2.21],[s*(i+.79)*.28,-3.1-.19*(4-i),1.64]],[.24,.18,.012],i%2?mint:skin);
  }
  box(0,.46,2.88,1,.52,.5,0xa13b30);
  for(const s of sides)box(s*.539,.46,3.26,.232,.17,.116,0x4a2421,s*.46);
  if(detail){
    for(let j=0;j<3;j++)tube([[0,1.68,.15+j*.09],[0,2.5,-.2-j*.23],[0,2.98,-1.29-j*.39]],[.46,.34,.01],gold.hem);
    for(let i=-2;i<=2;i++){
      const p=pt(i*.87,-2.85+.24*i*i,-2.48);
      const q=move(p,.09,-.7,.05);
      k.pole(p,q,.104,coral,6);
      k.oval(...q,.28,.38,.26,gold.hem,0,7);
      k.oval(...move(q,.087,-.64,.028),.21,.41,.19,coral,0,7);
    }
  }
}

export function lionSeat(k,detail){
  const n=detail?64:20;
  k.revolve([[-.33,17.94],[.4,17.94],[.52,17.53],[.56,17.18],
    [.78,17.18],[.9,16.94],[.91,.01]],(u,v)=>v<.52?0x8b7663:gold.brass,n);
  k.revolve([[.82,12.94,11.48,0,-3],[1.49,12.94,11.48,0,-3],
    [1.92,11.9,10.42,0,-3],[2.4,11.26,10,0,-3],[6.45,10.64,9.52,0,-2.5],
    [7.61,10.88,9.7,0,-2.14],[8.07,11.48,9.89,0,-2.01],[9.2,11.76,10.45,0,-1.16],
    [11.8,12.17,11.09,0,-.74],[12,11.98,11.04,0,-.74],[12,.018,.01,0,-.74]],
    (u,v)=>v<.7?gold.old:gold.silk,n);
  petals(k,detail,0,8.56,-2.47,10.37,2.51,2.77,detail?28:16,.5);
  if(detail){
    petals(k,true,0,8.85,-2.48,10.45,1.58,3.04,28);
    for(const [r,y] of [[17.13,.66],[12.45,11.81]])k.ring(0,y,y>5?-1.18:0,r,.14,gold.raised,[PI*.5,0,0],58,5);
  }
  coat(k,detail);
  snarlingHead(k,detail);
}

