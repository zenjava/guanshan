import {Color} from 'three';
import {cast} from './gold-fabric.js';
import {downcastEyes} from './han-eyes.js';
import {PI,cos,sin,abs,sqrt,max,min,profile,sides,S,L,clamp,smooth as G} from './gold-craft.js';
import {tint} from './mesh.js';

// Dayuan Park, Jiuhua. H054, from the original 1728 × 1080 front view.
// Key ordinates in that photograph: scalp 349, urna 423, eye 457,
// alar base 503, lip 531, chin 588. The profile behind the symmetry plane
// is interpreted from H051, H052, H053 and H056. No museum head blend.
const height=16.34,base=100-height;
const px=y=>height*(588-y)/239;
const browMark=px(423),sight=px(457),nose=px(503),mouth=px(531);
const eye0=.961,eyeW=3.298;
const ring=profile([
  // h, half-width at temples, sagittal radius, centre
  [0,.055,.054,3.29],[.064,1.07,.92,2.99],[.28,2.28,2.25,2.15],
  [.58,3.22,3.47,1.22],[1.22,3.98,4.49,.47],[1.97,4.47,5.17,-.06],
  [2.86,4.863,5.67,-.378],[4.2,5.152,6.02,-.564],
  [5.6,5.392,6.31,-.644],[7.04,5.557,6.54,-.664],
  [8.39,5.56,6.627,-.64],[9.49,5.645,6.71,-.621],
  [10.98,5.788,6.753,-.592],[11.97,5.82,6.624,-.555],
  [12.84,5.679,6.411,-.536],[13.62,5.329,5.977,-.515],
  [14.36,4.73,5.31,-.476],[15.05,3.902,4.42,-.45],
  [15.62,2.922,3.313,-.439],[16.04,1.935,2.183,-.416],
  [16.244,1.118,1.267,-.405],[16.321,.527,.571,-.401],[16.34,.065,.071,-.4]
]);
// A high arch springs directly from the nasal root. Its tail disappears
// into the outer orbital plane. The pupil is visible through a narrow
// tapered slit, including from below the lotus.
function design(x){
  const u=clamp((x-eye0)/eyeW,0,1),r=clamp(x/2.24,0,1);
  const apex=sight-.132+.278*u-.223*sin(PI*u)+.043*sin(PI*2*u+PI);
  const gap=.196*sin(PI*u)**.81;
  const arch=clamp((x-.48)/4.65,0,1);
  const brow=sight+.842+1.601*sin(PI*arch)**.91-.262*arch;
  const seam=mouth+.293*r**4+.048*G(r,.393,.228)-.025*G(r,.04,.21);
  return {seam,brow,apex,top:apex+.39*gap,base:apex-.61*gap};
}
const portrait={eye0,eyeW,design};
const bell=(x,c,w)=>Math.exp(-(((x-c)/w)**4));
const polychrome=new Color(0xffcf78),lipGold=new Color(0xb66a36),tone=new Color();
function relief(x,h){
  const {seam,brow,apex,top,base}=design(x);
  const u=(x-eye0)/eyeW,s=2*u-1;
  const eye=h-apex,e=G(s,0,1.06);
  const cover=sqrt(max(0,1-s*s));
  const slope=1-S(x,3.84,5.51);
  // Transition planes between broad cheekbones and the square jaw.
  const cheek=G(x,3.23,1.713)*G(h,7.22,1.557);
  const mass=G(x,2.97,1.79)*G(h,4.97,2.15);
  const hollow=G(x,2.938,.808)*G(h,3.03,1.256);
  const chin=bell(x,0,2.24)*G(h,1.875,.996);
  const muzzle=bell(x,0,2.257)*G(h,3.877,1.447);
  const orbital=G(s,.077,1.09)*G(eye,.411,1.021);
  let d=.649*cheek+.376*mass-.168*hollow+.504*chin+.526*muzzle-.709*orbital;
  d-=.188*G(x,4.73,.77)*G(h,9.51,1.383);
  let shade=1-.128*hollow-.092*orbital+.021*cheek;
  // Brow, upper lid roll, inner and outer corners and under-eye fold.
  const by=h-brow,breadth=.194-.127*S(x,2.51,5.1);
  const bmask=S(x,.263,1.04)*(1-S(x,4.26,5.064));
  const ridge=bell(by,.012,breadth)*bmask;
  const chase=G(by,-breadth-.034,.093)*bmask;
  d+=.46*G(by,.019,.562)*G(x,2.57,2.374)+.156*ridge-.069*chase;
  d+=.321*G(x,0,1.459)*G(h,sight+1.3,1.964);
  shade-=.292*ridge+.452*chase+.258*G(by,-.412,.39)*bmask;
  const orb=G(s,0,.918)*G(eye,.204,.848);
  const fold=G(h,top+.848*cover+.176,.119)*cover;
  const upper=G(h,top+.152,.142)*cover;
  const lower=G(h,base-.179,.143)*cover;
  const ditch=G(h,base-.41,.103)*cover;
  const lid=G(h,top+.412,.482)*cover;
  const cut=G(h,apex,.106)*cover;
  d+=.714*orb+.463*lid-.165*fold+.153*upper+.087*lower-.047*ditch-.137*cut;
  d+=.134*G(eye,-.551,.385)*e-.149*G(u,0,.092)*G(eye,.037,.432);
  shade-=.297*fold+.171*ditch+.427*cut+.327*G(h,top+.019,.066)*cover;
  // Frontally a long, straight, narrow bridge. From below (H051) the
  // wings curl around an undercut with two separate nostril recesses.
  const n=h-nose,along=S(n,0,3.861);
  const broad=.58+.237*G(n,.492,.609)+.351*S(n,2.238,4.64);
  const bridge=G(x,0,broad)*S(n,-.341,.788)*(1-S(n,2.73,4.88));
  const tip=G(x,0,.828)*G(n,.492,.612);
  const ala=G(x,1.078,.53)*G(n,.379,.439);
  const naris=G(x,.872,.318)*G(n,.065+.084*G(x,1.14,.248),.135);
  const turn=G(x,1.575-.223*S(n,.147,1.084),.129)*G(n,.518,.56);
  const rim=G(x,1.161,.462)*G(n,.233,.201);
  const septum=G(x,0,.308)*G(n,-.061,.248);
  d+=(1.429-.523*along)*bridge+.618*tip+.704*ala-.339*naris-.083*turn+.144*rim+.547*septum;
  d+=.219*G(x,.649,.34)*G(n,2.11,1.752)-.165*G(x,.677,.7)*G(n,-.115,.174);
  shade-=.709*naris+.211*turn+.296*G(x,.747,.833)*G(n,-.109,.158)+.11*G(x,1,.36)*G(n,1.92,1.433);
  // Broad upper lip with a double bow and a turned-up edge to the lower
  // lip. Curb the smile at the dimple instead of drawing an outline.
  const q=x/2.244,lip=h-seam;
  const roll=sqrt(max(0,1-q*q)),mask=1-S(q,.85,1.124);
  const lipH=.396+.131*G(q,.349,.247);
  const crown=G(lip,.293*roll,lipH)*roll;
  const low=G(lip,-.309*roll,.329)*roll;
  const cutLip=G(lip,-.017,.067)*mask;
  const lipEdge=G(lip,-.137,.065)*mask;
  const valley=G(lip,-.705*roll-.095,.186)*roll;
  const philtrum=(G(x,.381,.22)-.64*G(x,0,.202))*G(h,5.012,.541);
  const corner=G(q,.988,.114)*G(lip,-.042,.309);
  const line=G(x,2.305-.896*S(h,3.55,5.908),.203)*G(h,4.81,1.093);
  d+=.467*crown+.413*low-.15*cutLip+.037*lipEdge-.11*valley+.09*philtrum-.133*corner-.077*line;
  shade-=.697*cutLip+.251*valley+.262*corner+.165*line+.069*G(lip,.716,.129)*roll;
  tone.copy(polychrome).lerp(lipGold,.529*(crown+.712*low));
  tone.multiplyScalar(max(.077,shade)*(1-.22*G(h,.2,1.057)));
  return d*(.81+.19*slope);
}

function surface(X,h,c){
  const [,w,d,z]=ring(h),x=abs(X);
  const mask=S(c,.052,.677);
  const forward=h>0.3&&h<13.6&&mask>0;
  let depth=0;
  if(forward)depth=relief(x,h)*mask;
  else tone.copy(polychrome).multiplyScalar(.937+.05*S(h,.86,8.3));
  // Roll the cut planes into the back of the jaw and bow slightly.
  const jaw=.32*G(h,2.826,2.391)*S(x,1.82,4.046)*mask;
  const bevel=G(h,5.04,3.94)*sin(PI*min(1,x/w));
  const Z=.734+.069*h+z+d*c+depth+jaw+.205*bevel*mask;
  return [X,base+h-.122*(Z-1.463)*S(Z,1.37,3.43)*(1-S(h,14.91,16.31)),Z+.17*(h-8.34)*S(Z,-5,1)*.27];
}
function face(x,h,pad=0){
  const [,r]=ring(h);
  const p=surface(x,h,sqrt(max(0,1-(x/r)**2)));
  p[2]+=pad;
  return p;
}
function ear(k,sign,detail){
  // Top helix curves outward. The narrow waist then flares into a heavy
  // pendent lobe, turned slightly forward near the neck (H051 and H058).
  const shape=profile([
    [0,5.35,1.54,.066,.072],[.014,5.35,1.54,.392,.431],[.052,5.289,1.439,.592,.678],
    [.103,5.134,1.285,.738,.745],[.21,4.976,1.06,.864,.734],
    [.344,5.14,.834,.844,.736],[.493,5.44,.682,.893,.78],
    [.675,5.766,.664,1.018,.78],[.81,5.926,.668,1.018,.784],
    [.918,6.039,.717,.917,.654],[.972,6.153,.741,.644,.511],[.996,6.238,.8,.263,.217],
    [1,6.261,.809,.059,.053]
  ]);
  let darkness;
  cast(k,detail?48:11,detail?54:15,(a,t)=>{
    const v=.5-.5*cos(t*PI);
    const [,cx,cz,r,d]=shape(v);
    const s=sin(a),c=cos(a),front=S(c,.02,.756);
    const edge=.621+.158*sin(PI*v);
    const helix=G(s,edge,.211)*S(v,.26,.69)*(1-S(v,.908,.997));
    const top=G(v,.925,.04)*G(s,0,.797);
    const concha=G(s,.151,.562)*G(v,.743,.196);
    const inner=G(s,.223+.236*cos(v*20),.181)*G(v,.68,.177);
    const keel=G(s,.365,.206)*G(v,.243,.18);
    darkness=.914+front*(.12*helix-.58*concha+.154*inner-.07*keel);
    const z=cz+d*c+.39*r*s*S(v,.276,.95)+
      front*(.263*helix+.223*top-.638*concha+.389*inner+.126*keel);
    return [sign*(cx+r*s),base+L(-.36,9.698,v)+.227*s*G(v,.853,.168),z];
  },()=>tint(0xffce78,darkness),sign<0);
}
export function jiuhuaHead(k,detail){
  const levels=[];
  // Spend resolution on lips, undercut and eyelid turns. The back of
  // the skull is sampled less densely in azimuth than the facial plane.
  for(const [end,fine,coarse] of [[.013,1,1],[1.22,7,1],[3,12,2],[4.69,37,2],
    [5.4,7,1],[6.44,20,2],[8.16,13,2],[9.487,35,2],[11.931,29,2],
    [13.37,8,2],[15.41,9,2],[16.255,7,2],[height-.001,3,1]]){
    const count=detail?fine:coarse,low=levels.at(-1)||0;
    for(let i=1;i<=count;i++)levels.push(L(low,end,i/count));
  }
  cast(k,detail?222:30,levels.length-1,(a,t,j,i)=>{
    const b=detail?a-.525*sin(a)-.078*sin(2*a):a-.17*sin(a);
    const h=levels[i],x=ring(h)[1]*sin(b);
    const {seam,apex,brow}=design(abs(x));
    const mask=S(cos(b),.183,.621);
    const shift=(seam-mouth)*G(h,mouth,.905)+(apex-sight)*G(h,sight,.849)+
      (brow-11.313)*G(h,11.313,1.21)*S(abs(x),.42,1.64)*(1-S(abs(x),3.78,4.61));
    const v=h+mask*shift;
    return surface(ring(v)[1]*sin(b),v,cos(b));
  },()=>tone,false,[[0,base,4.02],[0,100,1.829]]);
  for(const s of sides)ear(k,s,detail);
  if(detail)downcastEyes(k,face,portrait,2,true);
  const r=.351;
  const center=face(0,browMark,-.027);
  k.oval(...center,r,r,.273,0xffca64,0,detail?36:9);
  return base+sight-.63;
}
