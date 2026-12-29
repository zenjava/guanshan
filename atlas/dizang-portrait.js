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
  [0,.055,.054,3.29],[.064,1.16,1.09,2.99],[.28,2.46,2.51,2.11],
  [.58,3.42,3.79,1.18],[1.22,4.09,4.72,.43],[1.97,4.48,5.25,-.08],
  [2.86,4.752,5.69,-.38],[4.2,5.042,6.03,-.564],
  [5.6,5.316,6.31,-.644],[7.04,5.512,6.54,-.664],
  [8.39,5.56,6.627,-.64],[9.49,5.645,6.71,-.621],
  [10.98,5.788,6.753,-.592],[11.97,5.82,6.624,-.555],
  [12.84,5.745,6.464,-.536],[13.62,5.423,6.083,-.515],
  [14.36,4.871,5.493,-.476],[15.05,4.171,4.702,-.45],
  [15.62,3.292,3.716,-.439],[16.04,2.258,2.554,-.416],
  [16.244,1.319,1.487,-.405],[16.321,.598,.671,-.401],[16.34,.065,.071,-.4]
]);
// A high arch springs directly from the nasal root. Its tail disappears
// into the outer orbital plane. The pupil is visible through a narrow
// tapered slit, including from below the lotus.
function design(x){
  const u=clamp((x-eye0)/eyeW,0,1),r=clamp(x/2.24,0,1);
  const apex=sight-.051+.19*u-.168*sin(PI*u)+.061*sin(PI*2*u+PI);
  const gap=.204*sin(PI*u)**.89;
  const arch=clamp((x-.48)/4.65,0,1);
  const brow=sight+.901+1.469*sin(PI*arch)**.84-.177*arch;
  // The mouth in H054 is almost level with a shallow central notch.
  // Both the upper and lower rim follow its double bend.
  const seam=mouth+.09*r**4+.073*G(r,.397,.217)-.052*G(r,0,.174);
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
  const cheek=G(x,3.07,1.852)*G(h,7.08,1.732);
  const mass=G(x,2.97,1.79)*G(h,4.97,2.15);
  const hollow=G(x,2.938,.808)*G(h,3.03,1.256);
  const chin=bell(x,0,2.35)*G(h,1.867,.906);
  const muzzle=bell(x,0,2.257)*G(h,3.877,1.447);
  const orbital=G(s,.077,1.09)*G(eye,.411,1.021);
  let d=.718*cheek+.405*mass-.126*hollow+.753*chin+.459*muzzle-.64*orbital;
  d-=.188*G(x,4.73,.77)*G(h,9.51,1.383);
  let shade=1-.128*hollow-.092*orbital+.021*cheek;
  // Brow, upper lid roll, inner and outer corners and under-eye fold.
  const by=h-brow,breadth=.208-.131*S(x,2.51,5.1);
  const bmask=S(x,.263,1.04)*(1-S(x,4.26,5.064));
  const ridge=bell(by,.012,breadth)*bmask;
  const chase=G(by,-breadth-.034,.093)*bmask;
  d+=.429*G(by,.019,.572)*G(x,2.57,2.374)+.127*ridge-.061*chase;
  d+=.321*G(x,0,1.459)*G(h,sight+1.3,1.964);
  shade-=.33*ridge+.426*chase+.299*G(by,-.418,.411)*bmask;
  const orb=G(s,0,.918)*G(eye,.204,.848);
  const fold=G(h,top+.951*cover+.149,.15)*cover;
  const upper=G(h,top+.138,.167)*cover;
  const lower=G(h,base-.19,.204)*cover;
  const ditch=G(h,base-.466,.151)*cover;
  const lid=G(h,top+.412,.482)*cover;
  const cut=G(h,apex,.106)*cover;
  d+=.708*orb+.534*lid-.141*fold+.107*upper+.051*lower-.033*ditch-.113*cut;
  d+=.119*G(eye,-.565,.494)*e-.128*G(u,0,.092)*G(eye,.037,.432);
  shade-=.316*fold+.142*ditch+.479*cut+.314*G(h,top+.019,.066)*cover;
  // Frontally a long, straight, narrow bridge. From below (H051) the
  // wings curl around an undercut with two separate nostril recesses.
  const n=h-nose,along=S(n,0,3.861);
  const broad=.618+.181*G(n,.492,.609)+.351*S(n,2.238,4.64);
  const bridge=G(x,0,broad)*S(n,-.434,.728)*(1-S(n,2.73,4.88));
  const tip=G(x,0,.82)*G(n,.466,.661);
  const ala=G(x,1.103,.52)*G(n,.397,.495);
  const naris=G(x,.889,.337)*G(n,.118+.109*G(x,1.14,.248),.163);
  const turn=G(x,1.575-.223*S(n,.147,1.084),.129)*G(n,.518,.56);
  const rim=G(x,1.161,.462)*G(n,.233,.201);
  const septum=G(x,0,.308)*G(n,-.061,.248);
  d+=(1.315-.388*along)*bridge+.571*tip+.794*ala-.375*naris-.082*turn+.156*rim+.469*septum;
  d+=.219*G(x,.649,.34)*G(n,2.11,1.752)-.165*G(x,.677,.7)*G(n,-.115,.174);
  shade-=.709*naris+.211*turn+.296*G(x,.747,.833)*G(n,-.109,.158)+.11*G(x,1,.36)*G(n,1.92,1.433);
  // Broad upper lip with a double bow and a turned-up edge to the lower
  // lip. Curb the smile at the dimple instead of drawing an outline.
  const q=x/2.156,lip=h-seam;
  const roll=sqrt(max(0,1-q*q)),mask=1-S(q,.85,1.124);
  const bow=G(q,.386,.266),lipH=.358+.129*bow;
  const crown=G(lip,(.284+.108*bow)*roll,lipH)*roll;
  const bowLine=G(lip,(.622+.231*bow)*roll,.114)*roll;
  const low=G(lip,-.339*roll,.369)*roll;
  const cutLip=G(lip,-.017,.082)*mask;
  const lipEdge=G(lip,-.147,.082)*mask;
  const valley=G(lip,-.705*roll-.095,.186)*roll;
  const philtrum=(G(x,.381,.22)-.64*G(x,0,.202))*G(h,5.012,.541);
  const corner=G(q,.988,.114)*G(lip,-.042,.309);
  const line=G(x,2.324-.819*S(h,3.64,5.878),.232)*G(h,4.88,.836);
  d+=.439*crown+.417*low-.127*cutLip+.022*lipEdge-.095*valley+.082*philtrum-.158*corner-.071*line-.043*bowLine;
  shade-=.684*cutLip+.263*valley+.361*corner+.204*line+.235*bowLine;
  tone.copy(polychrome).lerp(lipGold,.636*(crown+.767*low));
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
    [0,5.27,1.79,.066,.072],[.014,5.28,1.78,.392,.431],[.052,5.22,1.702,.592,.678],
    [.103,5.13,1.54,.738,.805],[.21,5.04,1.176,.796,.849],
    [.344,5.16,.843,.787,.802],[.493,5.44,.697,.841,.86],
    [.675,5.774,.653,1.019,.923],[.81,5.956,.615,1.051,.972],
    [.918,6.063,.626,.969,.783],[.972,6.196,.641,.694,.614],[.996,6.314,.7,.282,.233],
    [1,6.335,.709,.059,.053]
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
    const fork=G(s,.17-.46*S(v,.736,.888),.172)*G(v,.829,.086);
    const tragus=G(s,-.358,.238)*G(v,.628,.067);
    const keel=G(s,.365,.206)*G(v,.243,.18);
    darkness=.914+front*(.12*helix-.663*concha+.154*inner+.133*fork+.118*tragus-.07*keel);
    // Open the bowl toward a person standing to either side of the axis.
    // The lower lobe counter-turns, clearing the three neck folds.
    const yaw=.486*S(v,.282,.775)-.129;
    const u=r*s,z=d*c+front*(.231*helix+.183*top-.731*concha+
      .341*inner+.231*fork+.249*tragus+.131*keel);
    return [sign*(cx+u*cos(yaw)+z*sin(yaw)),base+L(-.577,9.698,v)+.317*s*G(v,.853,.168),
      cz+z*cos(yaw)-u*sin(yaw)];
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
