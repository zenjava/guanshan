import {PI,TAU,sin,cos,span,metal as g,sides,mix,L,S,abs} from './gold-craft.js';
import {radial,gold as c,charm,cloud} from './puxian-craft.js';
import {tint,V} from './mesh.js';

// The short outer shawl covers both sets of shoulders. Below its rolled
// edge the arm bends in front of the torso and the sleeve hangs vertically.
function sleeve(r,d,wrist,front,seated=false){
  const {sheet,line,detail}=r;
  const elbow=[10.35*d,seated?(front&&d<0?40.59:38.78):front&&d<0?36.16:33.89,5.18];
  const upper=(u,v)=>{
    const a=TAU*(u-.5),h=sin(a),t=cos(a);
    const w=((seated?3.12:3.79)+.57*cos(6*a+7*v)*sin(PI*v))*(.28+.72*S(v,0,.18)-.58*S(v,.76,1));
    return [L(10.57,7.12,v)*d+h*w+1.33*d*sin(PI*v),
      L(elbow[1]-2.1,53.61,v)+.69*cos(a+12*v)*sin(PI*v),
      L(5.37,1.59,v)+t*w*(1.04+.49*v)];
  };
  const dye=front?g.silk:c.satin;
  sheet(detail?25:10,detail?19:7,upper,dye);
  // Close the tops and lower returns. In free flight the viewer can look
  // straight down into either shoulder or up beneath either elbow.
  for(const edge of [0,1]){
    const core=edge?[5.3*d,54.11,.69]:[9.4*d,elbow[1]-2.97,5.64];
    sheet(detail?25:10,detail?3:1,(u,v)=>{
      const p=mix(upper(u,edge),core,v);
      p[1]+=(edge?.43:-.27)*sin(PI*v);
      return p;
    },dye,!edge);
  }
  const bell=(u,v)=>{
    const t=TAU*(u-.5);
    const flare=(seated?2.87:4.12)-v*.69+.48*sin(PI*v*1.63)+.23*cos(t*9-7*v);
    const w=cos(t)*flare,h=sin(t);
    const drop=(seated?.406:1)*(1-h)**2*(.99+1.19*sin(PI*v)+.55*v+.27*cos(t*8+3*v));
    const m=mix(elbow,wrist,v*.796);
    return [m[0]+d*(w*.758+.71*sin(PI*v)),m[1]+h*flare-drop,m[2]+w*.657];
  };
  const slices=detail?32:11;
  sheet(slices,detail?17:6,bell,(u,v)=>tint(dye,.973+.067*sin(5*TAU*u+2.98*v)),d<0);
  sheet(slices,detail?5:2,(u,v)=>mix(bell(u,0),[elbow[0],elbow[1]-2.6,elbow[2]-2.14],v),dye,d>0);
  sheet(slices,detail?4:2,(u,v)=>mix(bell(u,1),mix(elbow,wrist,.54),v),c.incised,d<0);
  for(const v of detail?[.812,.881,.963,1]:[1]){
    line(span(slices,t=>bell(t,v)),v===1?.239:.126,v===.881?c.incised:c.edge,detail?6:4,slices);
  }
  // Fingers emerge from a narrow arm cast inside the deep open sleeve.
  const arm=[mix(elbow,wrist,.3),mix(elbow,wrist,.65),mix(elbow,wrist,.9),wrist];
  line(arm,[2.67,1.61,1.13,1.16],c.flesh,detail?14:6,detail?8:3);
  if(detail){
    for(const t of [.22,.57]){
      const curve=v=>upper(v,.55+.124*t+.046*sin(TAU*v));
      line(span(19,curve),.085,c.edge,6,22);
    }
  }
}

function meditation(k,r,d,seated){
  // The two palms lie level in front of the abdomen. The tips of thumb
  // and forefinger define the two loops visible in the rear reference.
  const {line,oval,detail}=r;
  const wrist=[d*5.124,31.82,10.51];
  const rise=seated?7.37:0;
  sleeve(r,d,[wrist[0],wrist[1]+rise,wrist[2]],false,seated);
  k.place([0,rise,0],1,()=>{
  line([wrist,[4.01*d,31.57,11.16],[2.36*d,31.62,11.51]],
    [1.09,1.39,1.47],c.flesh,detail?13:6,detail?6:3,.714);
  for(let j=0;j<3;j++){
    const height=30.84+j*.518,z=11.65+j*.596;
    const arc=[[3.84*d,31.36+j*.16,z-.39],[2.87*d,height,z],
      [1.71*d,height-.096,z+.22],[.44*d,height+.1,z+.11],[.078*d,height+.36,z-.16]];
    line(arc,[.41,.38,.307,.293,.19],c.flesh,detail?7:4,detail?9:4);
    if(detail)oval(...arc[4],.201,.226,.204,g.skin,7);
  }
  const index=[[3.32*d,32.05,12.17],[2.31*d,32.47,12.31],[1.12*d,32.31,12.41],
    [.45*d,32.7,12.65],[.306*d,33.32,12.27]];
  const thumb=[[3.78*d,32.17,10.73],[3.01*d,33.19,10.63],[1.93*d,33.84,10.92],
    [.86*d,33.78,11.58],[.317*d,33.45,12.12]];
  line(index,[.44,.413,.372,.316,.24],g.skin,detail?8:5,detail?12:5);
  line(thumb,[.669,.534,.438,.367,.316],g.skin,detail?8:5,detail?12:5);
  if(detail){
    oval(...thumb[4],.33,.34,.31,g.hem,7);
    oval(.611*d,33.47,12.139,.298,.187,.125,c.edge,8);
    line([[3.32*d,32.18,12.52],[2.31*d,32.57,12.688],[1.12*d,32.4,12.759],
      [.45*d,32.7,12.94]],t=>.049*sin(PI*t)+.006,g.raised,5,9);
  }
  });
}

// Fingers wrap the SAME centreline used for the cast ruyi, including
// the local tangent and normal where each hand bears the weight.
function rod(x){
  return V(x,39.71-.537*x+.453*sin(.56*x),12.75+.321*sin(.47*x));
}
function support(r,d){
  const {line,detail,oval}=r;
  const x=d<0?-5.73:4.27;
  const center=rod(x);
  const along=rod(x+.091).sub(rod(x-.091)).normalize();
  const vertical=V(-along.y,along.x,0).normalize();
  const outward=V().crossVectors(along,vertical).normalize();
  function point(a,b,h){
    return center.clone().addScaledVector(along,a*d).addScaledVector(vertical,b)
      .addScaledVector(outward,h).toArray();
  }
  const wrist=[d<0?-7.63:6.66,center.y-2.77,10.42];
  sleeve(r,d,wrist,true);
  line([wrist,point(1.31,-1.55,-.74),point(.31,-1.13,-.47),point(-.16,-1.06,-.17)],
    [1.09,1.47,1.43,1.13],g.skin,detail?12:6,detail?9:4);
  for(let j=0;j<4;j++){
    const a=(j-1.5)*.676;
    const bend=.41-.107*abs(j-1);
    const digit=[point(a*.74,-1.33,-.34),point(a,-.84,.42),
      point(a,.073,.94),point(a-.073,bend+.29,.682),point(a-.131,bend+.41,.267)];
    line(digit,[.421,.392,.361,.318,.24],c.flesh,detail?8:4,detail?11:5);
    if(detail)oval(...digit[4],.29,.298,.281,c.flesh,7);
  }
  line([point(1.49,-1.34,-.837),point(1.43,-.63,-1.01),point(1.01,.208,-1.05),
    point(.29,.756,-.521),point(-.23,.84,.047)],[.723,.628,.511,.423,.316],c.flesh,detail?9:5,detail?12:4);
}
function cloudHead(r,x,y,z){
  const {detail,line,sheet,oval}=r;
  // Triple cloud turned upward at the tall end of the instrument.
  const face=(u,v,back=false)=>{
    const [a,b]=cloud(u,v);
    return [x+1.97*a-.23*b,y+1.68*b+.29*a,z+(back?-1:1)*(.79-.54*v**2)-.113*a];
  };
  sheet(detail?28:11,detail?7:3,(u,v)=>face(u,v),g.raised);
  sheet(detail?28:11,detail?7:3,(u,v)=>face(u,v,true),c.satin,true);
  sheet(detail?28:11,1,(u,v)=>mix(face(u,1),face(u,1,true),v),c.edge);
  if(detail){
    line(span(32,u=>face(u,1)),.158,c.highlight,6,32);
    line(span(32,u=>face(u,.77)),.097,c.incised,6,32);
    charm(r,x,y,z+.697,.826);
  }
}
function ruyi(r){
  const {detail,line,oval}=r;
  const pts=span(23,t=>rod(L(-12.93,8.18,t)).toArray());
  pts.unshift([-13.41,48.82,12.29],[-13.22,48.15,12.59]);
  pts.push([9.44,35.16,12.95],[9.96,36.27,13.13],[9.17,36.48,13.37]);
  line(pts,t=>.481+.29*cos(PI*t)**6,c.satin,detail?14:7,detail?40:13);
  if(detail){
    line(pts.map(([x,y,z])=>[x,y+.13,z+.475]),.122,c.edge,6,37);
    line(pts.map(([x,y,z])=>[x,y-.214,z+.432]),.071,c.incised,5,36);
    oval(9.15,36.38,13.35,.534,.496,.545,g.raised,9);
  }
  cloudHead(r,-13.46,49.36,12.6);
}

// H078/H099. The gilt sceptre rests on an open right palm and curves
// down into the left. Its chased, broadened central strip and narrow
// bearing points share one spine, including the two thumb positions.
function offeredRuyi(k,r){
  const {detail,line,oval}=r;
  const spine=x=>[x,46.081-.652*x-.024*x*x,12.533-.012*x*x];
  const section=(x,a,offset=0)=>{
    const [b,h,z]=spine(x),wide=.538+.653*Math.exp(-(((x+3.92)/4.39)**2));
    const lift=(wide+offset)*cos(a),pitch=.652+.048*x,n=1/Math.hypot(pitch,1);
    return [b+n*pitch*lift,h+n*lift,z+(.353+offset)*sin(a)];
  };
  const steps=detail?35:13;
  r.sheet(detail?12:6,steps,(u,v)=>section(L(-13.07,7.22,v),u*TAU),c.satin);
  line([spine(-12.72),[-14,50.7,10.21],[-14.7,51.53,10.06],[-14.38,52.9,10]],
    [.48,.479,.39,.334],c.edge,detail?10:6,detail?12:5);
  line([spine(6.94),[7.54,39.72,11.93],[8.124,40.11,11.91],[7.67,40.56,12.01]],
    [.479,.48,.38,.31],c.edge,detail?10:6,detail?12:5);
  cloudHead(r,-14.125,53.02,10.17);
  if(detail){
    for(const a of [.538,PI-.538])line(span(25,t=>section(L(-12.88,6.91,t),a)),.092,c.highlight,5,26);
    for(let i=0;i<27;i++){
      const x=-7.54+.328*i;
      for(const a of [.898,PI-.898])oval(...section(x,a),.095,.103,.121,c.edge,6);
    }
    const [x,y,z]=spine(-3.7);
    k.oval(x,y,z+.307,1.513,.61,.2,c.shaded,[0,0,-.44],14);
    k.oval(x,y,z+.399,1.211,.465,.214,c.edge,[0,0,-.44],14);
    k.oval(x,y,z+.51,.739,.317,.243,g.raised,[0,0,-.44],11);
  }
  for(const d of sides){
    const lifted=d<0;
    const [x,y,z]=spine(lifted?-9.08:6.13);
    const wrist=lifted?[-7.79,46.425,10.19]:[8.331,38.22,10.671];
    sleeve(r,d,wrist,true,true);
    // The palm curves upward under the shaft. The fingertips open at
    // different heights. Neither hand closes around an imaginary cylinder.
    line([wrist,[x-.387*d,y-1.62,z-.364],[x,y-1.178,z-.119],
      [x+.695*d,y-1.012,z+.051]],[.982,1.04,.799,.568],c.flesh,detail?13:6,10,1.35);
    for(let j=0;j<4;j++){
      const h=(j-1.5)*.483,len=[1.573,1.953,1.797,1.412][j];
      const end=lifted?.631+.178*(j%2)-.517*(j===3):.278-.216*j;
      const digit=[[x+.128*d,y-1.036,z+h],[x+len*d*.586,y-.878,z+h*1.05],
        [x+len*d,y-.336,z+h*1.312],[x+(len+.279)*d,y+end,z+h*1.617]];
      line(digit,[.334,.284,.239,.179],c.flesh,detail?8:4,detail?11:5);
      if(detail){
        oval(...digit[3],.19,.212,.189,g.skin,7);
        oval(digit[3][0]+.139*d,y+end-.042,digit[3][2],.076,.146,.103,c.edge,7);
      }
    }
    const thumb=[[x-1.07*d,y-1.412,z+.445],[x-1.211*d,y-.638,z+.792],
      [x-.87*d,y-.156,z+.842],[x-.182*d,y+.011,z+.563]];
    line(thumb,[.492,.448,.357,.279],g.skin,detail?9:5,detail?13:5);
    if(detail)oval(...thumb[3],.304,.263,.283,c.flesh,8);
  }
}
export function joinedArms(k,detail,seated=false){
  const front=radial(k,0,detail),back=radial(k,PI,detail);
  if(seated)k.part('普贤 · 右掌仰托与斜持如意',()=>offeredRuyi(k,front));
  else{
    ruyi(front);
    for(const d of sides)support(front,d);
  }
  k.part('普贤 · 背身结印',()=>{for(const d of sides)meditation(k,back,d,seated)});
}
