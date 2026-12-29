import {PI,TAU,sin,cos,abs,sqrt,max,profile,smooth as G,L,S} from './gold-craft.js';
import {cast,cloth} from './gold-fabric.js';
import {tint} from './mesh.js';

// Jiuhua H052–H056. All heights are in the 100 m figure frame. The
// throat, clavicles, mantle beneath the apron and skirt form one volume.
const body=profile([[0,12.54,8.39,-.6],[1.5,12.88,8.73,-.55],[4,12.42,8.66,-.31],
  [9,11.94,8.43,-.15],[21,11.38,8.17,-.15],[36,11.15,8,.18],
  [48,11.27,8.06,.12],[58,11.46,7.94,.12],[64,11.12,7.41,.14],
  [67.8,11.63,7.53,.15],[70,12.22,7.89,.15],[74.1,12.79,7.21,.08],
  [76.9,12.25,6.37,0],[78.24,10.34,5.7,-.12],[79.3,7.71,5.17,-.24],
  [80.25,5.28,4.59,-.16],[81.33,4.48,4.28,-.05],[82.5,4.04,4.32,.07],
  [84.21,4.13,4.48,.19],[85.3,4.34,4.64,.22],[87.86,3.46,3.74,.19]]);
const dye=0xf5c467,silk=0xf1b95b;
function bust(a,y,pad=0){
  const [,w,d,z]=body(y),s=sin(a),c=cos(a);
  const thigh=1-S(y,16,51);
  const b=a+.04*sin(.22*y+3*a);
  const skirt=thigh*(.219*sin(10*b)+.118*cos(17*b)+.2*cos(3*b))+.14*sin(4*b+.17*y);
  const front=S(c,0,.8);
  const chest=.796*G(y,70.62,2.39)*G(abs(s),.248,.22)-.294*G(y,68.284+.53*cos(9*a),.741)
    -.143*G(s,0,.091)*G(y,71.6,2.21)-.184*G(y,78.54-.93*abs(s),.855)*G(s,0,.51);
  const h=y-.462*s*s;
  const band=G(h,80.33,.201)+G(h,81.42,.21)+.8*G(h,82.48,.207);
  const neck=(.103*sin((h-80.58)*5.76)-.144*band)*S(y,79.59,80.4)*(1-S(y,82.77,83.6));
  const f=pad+skirt*(1-S(y,58,68))+front*(neck+.07*G(abs(s),.67,.14)*G(y,82,1.41));
  return [(w+f)*s,y,z+(d+f)*c+chest*front];
}
function front(x,y,offset){
  const [,w,d,z]=body(y);
  return [x,y,z+d*sqrt(max(.019,1-(x/w)**2))+offset];
}
function core(k,detail){
  // Increase row density at the neck; use a low, uneven hem above the
  // feet. Keep even the back of the lower robe inside the lotus rim.
  const count=detail?116:37,lower=detail?77:27;
  cast(k,detail?80:28,count,(a,t,j,i)=>{
    const heel=.18+.21*(1+sin(7*a))+.34*(1+sin(3*a))+
      S(cos(a),.62,.9)*(1.94+.41*sin(9*a));
    const y=i<=lower?L(heel,77.6,i/lower):L(77.6,87.86,(i-lower)/(count-lower));
    return bust(a,y,.47*cos(a*15+y*.08)*(1-S(y,0,17)));
  },(a,t,[x,y])=>{
    const h=y-.462*sin(a)**2,f=S(cos(a),-.26,.61);
    const line=f*(.25*G(h,80.33,.27)+.21*G(h,81.42,.26)+.18*G(h,82.48,.23));
    const shoulder=.269*G(y,76.58,5.21)*G(abs(x),5.931,1.45);
    const pec=.273*G(y,68.284+.53*cos(9*a),.798)*f;
    return tint(y>63?0xffd27b:silk,.953-line-shoulder-pec-.25*S(y,82.94,84.61));
  });
}

// H052 and H058: bundled loops at the waist, smooth cloth over the knees,
// then a deep double swag. Map whole rows onto the hanging cloth so that
// the lip and its shadow follow the same curve all the way to each hip.
// Centre height, rise at the edges, lateral pull, shift of the low point.
const fall=profile([
  [1.55,2.23,.07,.02],[5.83,3.61,-.17,.31],[12.63,3.94,-.44,.23],
  [17.43,5.01,-.15,.13],[20.44,7.47,.35,.12],[24.69,10.18,.69,.27],
  [26.41,10.53,.74,.26],[31.91,7.91,.31,.01],[36.71,6.47,-.81,-.36],
  [40.14,7.48,-.96,-.44],[44.47,6.12,-1.09,-.25],[50.26,4.42,-1.46,-.03],
  [54.87,3.46,-.47,.15],[58.39,4.18,.77,.23],[63.28,4.47,.45,.17]
]);
function apron(k,detail){
  const seams=[
    // Height, roll depth, thickness, bias towards the raised hand.
    [3.72,.43,.81,-.37],[5.83,.68,1.02,.18],
    [12.69,.98,1.17,-.14],[14.42,.38,.86,-.22],[17.43,.68,1.14,.19],
    [20.42,.76,1.39,.34],[24.69,1.07,1.19,-.03],[26.41,.57,.87,-.23],
    [36.71,.96,1.09,.18],[38.41,.69,.92,-.21],[40.14,.41,.93,-.39],
    [45.73,.49,1.36,.39],[48.71,.61,1.08,.46],[53.41,.46,1.28,.41],
    [57.67,.39,1.02,-.34],[59.84,.55,.91,.21],[61.56,.81,.82,.07],[63.28,.66,.74,-.23]
  ];
  const rows=detail?144:41;
  const bands=Array.from({length:rows+1},(_,i)=>{
    const level=L(1.55,63.28,i/rows);
    let relief=0,bias=0,shadow=0;
    for(const [centre,depth,width,pull] of seams){
      const d=(level-centre)/width;
      if(abs(d)>4)continue;
      const trough=G(d,-.83,.49),roll=G(d,0,d>0?1.08:.79);
      const fold=depth*(roll-.59*trough);
      relief+=fold;bias+=pull*fold;shadow+=depth*(.344*trough-.058*roll);
    }
    return [...fall(level),relief,bias,shadow];
  });
  let tone;
  const panel=(u,v)=>{
    const [level,rise,skew,centre,relief,bias,shadow]=bands[Math.round(v*rows)];
    const r=2*u-1,l=abs(r),sag=.31*r*r+.69*(1-sqrt(1-.96*r*r))/.8;
    const y=level+rise*sag+r*skew+.58*G(l,.425,.168)*G(level,1.55,3.36);
    const x=r*(10.26-1.66*S(v,0,.31)-1.47*S(v,.71,1)+.29*cos(8*v))+centre;
    const hem=1-S(level,6.2,15.6),edge=.365+.322*S(level,3.2,15.4);
    const tuck=G(l,edge,.085)-.58*G(l,edge+.119,.071);
    const pleats=hem*(.77*tuck+.184*cos(13.4*r+2*v))+
      .48*G(l,.755+.06*r,.074)*G(level,16.34,4.21);
    const pad=1.145+(relief+bias*r)*(1-.33*l**4)+pleats+.32*l**4+.273*sin(2.87*r+8.9*v);
    tone=1-shadow-.23*l**7-.197*G(y,53,3.55)+.094*hem*tuck;
    return front(x,y,pad);
  };
  cloth(k,detail?48:16,rows,panel,([x,y,z],u,v)=>[x*.89,y+.16,z-2.59-.53*abs(2*u-1)],
    ()=>tint(dye,tone),false,.195);

  // Fold drawn from the wearer's right shoulder under the left arm.
  const wrap=(u,v)=>{
    const r=2*u-1;
    const y=L(50.7-3.93*r+1.49*r*r,59.36+1.7*r*r-.41*r,v);
    const x=r*(8.76-.52*v)-.27;
    const diagonal=v+.151*r-.068*r*r;
    const pleat=.613*G(diagonal,.328,.17)-.34*G(diagonal,.139,.102)+.37*G(diagonal,.763,.233);
    const tuck=1.28*G(x,-4.12,1.87)*G(v,.794,.276);
    return front(x,y,1.864+pleat+tuck+.65*r*r);
  };
  cloth(k,detail?38:12,detail?25:8,wrap,([x,y,z])=>[x*.84,y+.26,z-2.76],(u,v)=>tint(silk,.92-.21*G(v,.14,.08)+.18*G(v,0,.045)),false,.18);

  // The tongue seen immediately behind the fingertips in H051 and H054
  // folds back over the cinch and narrows beside the pearl.
  const tongue=(u,v)=>{
    const x=L(-7.56+4.69*u,-4.83+2.37*u,v)-.514*sin(PI*v);
    const y=44.78+15.97*v+(.81*cos(PI*u)+1.91*u**5)*(1-v)-.91*v**4*u;
    const edge=G(u,.918,.108),gather=G(u,.341+.11*v,.208)-.68*G(u,.719,.113);
    const relief=.71*edge+.91*gather+.439*G(v,.73,.19);
    tone=.957+.117*edge+.124*gather-.221*G(v,.935,.052);
    return front(x,y,2.53+1.201*sin(PI*v)+relief-2.31*S(v,.817,1));
  };
  cloth(k,detail?18:7,detail?23:7,tongue,([x,y,z])=>[x*.88,y+.18,z-2.16],()=>tint(silk,tone),false,.21);
}

// The small fastening on the staff side is visible in H051. Anchor both
// the hanging ends and the ring to the same point on the turned lapel.
function fastening(k,detail,surface){
  const [cx,cy,cz]=surface(.983,72.37);
  const ribbon=(u,v)=>{
    const y=L(66.32+.42*u+.093*sin(PI*u),71.82,v);
    const [x,h,z]=surface(.983+(u-.5)*(.024-.007*v)-.005*(1-v),y);
    const depth=.168+.262*G(u,.219,.207)+.193*G(u,.822,.221)-.141*G(u,.537,.106);
    return [x-.36*depth,h,z+depth-.24*v**6];
  };
  cloth(k,detail?10:4,detail?15:5,ribbon,([x,y,z])=>[x+.27,y+.106,z-.51],
    (u,v)=>tint(dye,1-.274*G(u,.537,.13)-.113*v),false,.056);
  cast(k,detail?10:5,detail?28:10,(a,t)=>{
    const radius=.895+.142*cos(a),dx=radius*cos(TAU*t),dy=1.115*radius*sin(TAU*t);
    const z=.173-.142*sin(a);
    return [cx+.841*dx-.541*z,cy+dy,cz+.541*dx+.841*z-.089*dy];
  },(a,t)=>tint(0xffd171,.923+.126*cos(a)-.14*sin(a)),false,null);
}

function mantle(k,detail){
  // One uninterrupted sheet: left lapel -> outer arm -> centre back ->
  // other arm -> right lapel. No separate neck cap or centre-back seam.
  const meridian=u=>{
    const t=1-2*u;
    return t*(1.212-.212*t*t);
  };
  const edge=(u,lip)=>.38+.38*(1+sin(21*u))+.23*(1+cos(57*u))+2.67*lip;
  let tone;
  const cape=(u,v)=>{
    const s=meridian(u),side=abs(s),lip=side**12;
    const y=L(edge(u,lip),81.59-.37*lip,v);
    // The edges seen in H054 rise almost vertically beside the chest.
    // Tuck the same sheet into the throat instead of floating a trim above it.
    const neck=S(y,76.93,81.29),waist=G(y,57.52,7.82);
    const collar=S(y,60.82,69.76)*(1-S(y,76.73,81.1));
    const a0=.684+.092*cos(5.86*v)+.036*s*sin(TAU*v)-.119*waist+.157*neck-.146*collar;
    const a=PI-s*(PI-a0);
    const pleat=(.388*cos(48*u+.69*sin(v*6))+.194*sin(79*u+4.3*v))*(1-.7*lip);
    const back=.473*G(y,43.7+12.6*s*s-4*s,5.6)-.287*G(y,38.4+11.7*s*s-3*s,3.8)
      +.441*G(y,13.7+16.3*s*s+3*s,3.8);
    const border=.773*G(side,1,.04)+.28*G(side,.919,.024)-.327*G(side,.956,.016);
    const drape=(1-neck)*(1.21+pleat+back+border*(1-.438*collar)+.53*G(y,6.8,3.2));
    const p=bust(a,y,drape+.18-.47*neck**4);
    const wrap=side**6*(1-neck);
    p[2]+=wrap*(2.31+1.29*waist+.17*sin(17*v)-1.15*collar);
    p[0]-=s*lip*(1-neck)*(.98*waist+.45*S(y,67,79));
    p[1]+=.68*sin(neck*PI)+.27*sin(TAU*u)*S(y,72,79);
    tone=.918+.127*pleat+.146*G(side,1,.033)-.162*G(side,.953,.023)+.069*back;
    return p;
  };
  cloth(k,detail?92:32,detail?95:32,cape,([x,y,z],u,v)=>{
    const side=abs(meridian(u)),shrink=.77+.056*side;
    return [x*shrink,y+.17-.18*v,z*(.76-.18*side**7)];
  },()=>tint(silk,tone),false,.175);
  fastening(k,detail,(u,y)=>{
    const lip=meridian(u)**12,heel=edge(u,lip);
    return cape(u,(y-heel)/(81.59-.37*lip-heel));
  });
}
export function garment(k,detail){
  k.part('地藏 · 内衣与颈胸',()=>core(k,detail));
  k.part('地藏 · 袈裟前襟',()=>apron(k,detail));
  k.part('地藏 · 袈裟披肩',()=>mantle(k,detail));
}
