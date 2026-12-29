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

// Half-ellipses drape lower near the centre. Deform the surface itself at
// each fold, so relief, lower returns and cast shadow move together.
function apron(k,detail){
  const seams=[
    [3.27,3.43,.58,.82],[5.93,2.13,.81,.91],[9.88,3.73,.46,1.32],
    [13.41,3.92,.76,.91],[15.172,4.29,.46,.767],[17.91,4.43,.52,.917],
    [22.26,6.19,1.03,1.077],[25.51,6.7,.79,1.22],[28.56,6.43,.42,1.19],
    [35.75,5.63,.81,1.13],[37.97,5.13,.61,1.08],[39.87,4.74,.64,1.22],
    [45.88,1.66,.67,.95],[48.97,2.82,.69,1.19],[52.29,3.24,.73,1.05],
    [56.6,3.43,.6,1.12],[59.63,3.27,.71,.89],[61.56,2.19,.48,.58],
    [62.96,2.02,.74,.69]
  ];
  let tone;
  const panel=(u,v)=>{
    const r=2*u-1,l=abs(r),sag=r*r*(.61+.39*l*l);
    const y=L(1.55+1.61*l+.88*sin(6*r),63.28+4.47*sag+.453*r,v);
    const s=(y-2)/62;
    const x=r*(10.26-1.66*S(s,0,.31)-1.47*S(s,.71,1)+.29*cos(8*s))+.29*sin(5*s);
    let f=0,shadow=0;
    for(let i=0;i<seams.length;i++){
      const [center,h,peak,width]=seams[i];
      const delta=y-center-h*sag-r*(.71*cos(i*.88)+.37*sin(9*s))-.49*sin(3.74*r+.42*i);
      if(abs(delta)>width*4)continue;
      const trough=G(delta,-width*.79,width*.57),roll=G(delta,0,width);
      f+=peak*(roll-.54*trough);shadow+=.23*trough-.043*roll;
    }
    const pleats=(.47*cos(12.37*r+3.9*s)+.24*sin(16*r+6*s))*(1-S(s,.08,.27)+.67*l**6);
    const pad=1.03+f+pleats+.42*l**4+.49*sin(2.87*r+8.9*s);
    tone=1-shadow-.23*l**7-.197*G(y,53,3.55);
    return front(x,y,pad);
  };
  cloth(k,detail?48:16,detail?144:41,panel,([x,y,z],u,v)=>[x*.89,y+.16,z-2.59-.53*abs(2*u-1)],
    ()=>tint(dye,tone),false,.195);

  // Fold drawn from the wearer's right shoulder under the left arm.
  const wrap=(u,v)=>{
    const r=2*u-1;
    const y=L(50.7-3.93*r+1.49*r*r,59.36+1.7*r*r-.41*r,v);
    const x=r*(8.76-.52*v)-.27;
    const pleat=.51*cos(13.1*v+2.94*r)+.23*sin(21*v+4.8*r);
    const tuck=1.32*G(x,-4.3,1.97)*G(v,.82,.28);
    return front(x,y,1.95+pleat+tuck+.65*r*r);
  };
  cloth(k,detail?38:12,detail?25:8,wrap,([x,y,z])=>[x*.84,y+.26,z-2.76],(u,v)=>tint(silk,.92-.21*G(v,.14,.08)+.18*G(v,0,.045)),false,.18);

  // The separate turned-back tongue tucked into the crossing fold.
  const tongue=(u,v)=>{
    const x=-7.96+4.11*u+1.04*v+.64*v*v;
    const y=45.51+12.18*v+(.59*cos(PI*u)+1.84*u**5)*(1-v);
    return front(x,y,2.05+1.49*sin(PI*v)+.97*cos(6.14*u+1.81*v)+.39*sin(3*v)-2.09*S(v,.77,1));
  };
  cloth(k,detail?18:7,detail?23:7,tongue,([x,y,z])=>[x*.88,y+.18,z-2.16],silk,false,.21);
}

function mantle(k,detail){
  // One uninterrupted sheet: left lapel -> outer arm -> centre back ->
  // other arm -> right lapel. No separate neck cap or centre-back seam.
  const cape=(u,v)=>{
    const s=1-2*u,side=abs(s),lip=side**12;
    const heel=.38+.38*(1+sin(21*u))+.23*(1+cos(57*u))+2.67*lip;
    const y=L(heel,81.59-.37*lip,v);
    // The edges seen in H054 rise almost vertically beside the chest.
    // Tuck the same sheet into the throat instead of floating a trim above it.
    const neck=S(y,76.93,81.29),waist=G(y,57.52,7.82);
    const collar=S(y,60.82,69.76)*(1-S(y,76.73,81.1));
    const a0=.663+.118*cos(5.86*v)+.049*s*sin(TAU*v)-.164*waist+.157*neck-.159*collar;
    const a=PI-s*(PI-a0);
    const pleat=.51*cos(63*u+.65*sin(v*9))+.27*sin(86*u+6*v);
    const back=.61*cos(32*v+.99*sin(TAU*u))+.29*cos(55*v+1.09*sin(14*u));
    const border=1.13*G(side,1,.036)+.39*G(side,.923,.021)-.46*G(side,.957,.015);
    const fall=(1-neck)*(1.11+pleat+.72*back+border*(1-.438*collar)+.53*G(y,6.8,3.2));
    const p=bust(a,y,fall+.18-.47*neck**4);
    const wrap=side**6*(1-neck);
    p[2]+=wrap*(2.44+1.48*waist+.26*sin(24*v)-1.18*collar);
    p[0]-=s*lip*(1-neck)*(1.71*waist+.45*S(y,67,79));
    p[1]+=.68*sin(neck*PI)+.27*sin(TAU*u)*S(y,72,79);
    return p;
  };
  cloth(k,detail?92:32,detail?95:32,cape,([x,y,z],u,v)=>{
    const edge=abs(2*u-1),shrink=.77+.056*edge;
    return [x*shrink,y+.17-.18*v,z*(.76-.18*edge**7)];
  },(u,v)=>{
    const r=abs(2*u-1);
    return tint(silk,.884+.076*cos(63*u+.65*sin(9*v))+.172*G(r,1,.03)-.156*G(r,.953,.024)+.052*sin(v*32));
  },false,.175);
}
export function garment(k,detail){
  k.part('地藏 · 内衣与颈胸',()=>core(k,detail));
  k.part('地藏 · 袈裟前襟',()=>apron(k,detail));
  k.part('地藏 · 袈裟披肩',()=>mantle(k,detail));
}
