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
// Compensate for the downward pitch of the projecting nose and lips.
const browMark=px(423),sight=px(457),nose=px(503)+.218,mouth=px(531)+.167;
const eye0=.961,eyeW=3.298;
const temple=11.67;
const lowerHead=profile([
  // h, half-width at temples, sagittal radius, centre
  [0,.055,.054,3.29],[.064,1.024,1.08,3.027],[.28,2.29,2.51,2.143],
  [.58,3.116,3.79,1.176],[1.22,3.846,4.72,.436],[1.97,4.281,5.25,-.08],
  [2.86,4.648,5.69,-.38],[4.2,5.049,6.03,-.564],
  [5.6,5.367,6.31,-.644],[7.04,5.547,6.54,-.664],
  [8.39,5.56,6.627,-.64],[9.49,5.628,6.71,-.621],
  [10.98,5.801,6.743,-.592],[temple,5.823,6.714,-.565],
  [12.37,5.801,6.695,-.54]
]);
// The bare crown in H054 has a broad arc falling continuously into the
// temples. Use one curve all the way to the pole to avoid a stepped halo
// in grazing light. The occiput turns slightly sooner than the forehead.
function ring(h){
  if(h<temple)return lowerHead(h);
  const t=(h-temple)/(height-temple);
  const width=5.823*sqrt(max(0,1-t**2.19));
  const depth=(6.714-.161*t)*sqrt(max(0,1-t**2.08));
  return [h,width,depth,-.565+.165*t];
}
// A high arch springs directly from the nasal root. Its tail disappears
// into the outer orbital plane. The pupil is visible through a narrow
// tapered slit, including from below the lotus.
function design(x){
  const u=clamp((x-eye0)/eyeW,0,1),r=clamp(x/2.134,0,1);
  const apex=sight-.044+.241*u-.179*sin(PI*u)-.029*sin(PI*2*u);
  const gap=.198*sin(PI*u)**.89;
  const arch=clamp((x-.423)/4.702,0,1);
  const brow=sight+.947+1.472*sin(PI*arch)**.798-.174*arch;
  // The mouth in H054 is almost level with a shallow central notch.
  // Both the upper and lower rim follow its double bend.
  const seam=mouth+.128*r**4+.051*G(r,.376,.235)-.034*G(r,0,.182);
  return {seam,brow,apex,top:apex+.39*gap,base:apex-.61*gap};
}
const portrait={eye0,eyeW,design};
const bell=(x,c,w)=>Math.exp(-(((x-c)/w)**4));
const polychrome=new Color(0xffcf78),lipGold=new Color(0xb57138),tone=new Color();
function relief(x,h){
  const {seam,brow,apex,top,base}=design(x);
  const u=(x-eye0)/eyeW,s=2*u-1;
  const eye=h-apex,e=G(s,0,1.06);
  const cover=sqrt(max(0,1-s*s));
  const slope=1-S(x,3.84,5.51);
  // Full, high cheek planes turn inward below the outer eye. The rounded
  // chin flows into a wide mandible below the lip shelf (H051 and H054).
  const cheek=G(x,2.963,1.854)*G(h,7.126+.166*(x-2.96),1.543);
  const mass=G(x,3.132,1.782)*G(h,5.098,2.254);
  const hollow=G(x,2.981,1.064)*G(h,3.142,1.315);
  const chin=bell(x,0,2.276)*G(h,1.716,1.143);
  const muzzle=bell(x,0,2.343)*G(h,4.024,1.681);
  const orbital=G(s,.058,1.143)*G(eye,.422,1.146);
  let d=.852*cheek+.472*mass-.112*hollow+.796*chin+.434*muzzle-.714*orbital;
  d-=.188*G(x,4.73,.77)*G(h,9.51,1.383);
  let shade=1-.128*hollow-.092*orbital+.021*cheek;
  // Brow, upper lid roll, inner and outer corners and under-eye fold.
  const by=h-brow,breadth=.205-.123*S(x,2.51,5.1);
  const bmask=S(x,.256,.85)*(1-S(x,4.252,5.031));
  const ridge=bell(by,.012,breadth)*bmask;
  const chase=G(by,-breadth-.034,.093)*bmask;
  d+=.461*G(by,.037,.606)*G(x,2.57,2.374)+.119*ridge-.064*chase;
  d+=.321*G(x,0,1.459)*G(h,sight+1.3,1.964);
  shade-=.376*ridge+.459*chase+.322*G(by,-.45,.473)*bmask;
  const orb=G(s,0,.931)*G(eye,.217,.863);
  const fold=G(h,top+1.054*cover+.118,.163)*cover;
  const upper=G(h,top+.138,.167)*cover;
  const lower=G(h,base-.207,.245)*cover;
  const ditch=G(h,base-.548*cover-.083,.182)*cover;
  const lid=G(h,top+.486,.534)*cover;
  const cut=G(h,apex,.106)*cover;
  d+=.741*orb+.608*lid-.134*fold+.084*upper+.092*lower-.057*ditch-.097*cut;
  d+=.119*G(eye,-.565,.494)*e-.128*G(u,0,.092)*G(eye,.037,.432);
  shade-=.329*fold+.194*ditch+.512*cut+.278*G(h,top+.019,.066)*cover;
  // Frontally a long, straight, narrow bridge. From below (H051) the
  // wings curl around an undercut with two separate nostril recesses.
  const n=h-nose,along=S(n,.12,3.822);
  const broad=.703+.191*G(n,.551,.771)+.339*S(n,2.218,4.493);
  const bridge=G(x,0,broad)*S(n,-.397,.763)*(1-S(n,2.576,4.714));
  const tip=G(x,0,.864)*G(n,.464,.562);
  const ala=G(x,1.048,.517)*G(n,.439,.536);
  const vault=.108+.144*G(x,1.114,.323);
  const naris=G(x,.846,.344)*G(n,vault,.171);
  const turn=G(x,1.594-.291*S(n,.219,1.134),.16)*G(n,.563,.593);
  const rim=G(x,1.188,.428)*G(n,vault+.136,.235);
  const septum=G(x,0,.393)*G(n,-.016,.281);
  const sill=G(x,.837,.825)*G(n,vault-.247,.202);
  d+=(1.292-.411*along)*bridge+.594*tip+.863*ala-.413*naris-.065*turn+.164*rim+.398*septum;
  d+=.156*G(x,.698,.435)*G(n,2.055,1.734)-.139*sill;
  shade-=.724*naris+.163*turn+.286*sill+.114*G(x,1,.474)*G(n,1.959,1.519);
  // Broad upper lip with a double bow and a turned-up edge to the lower
  // lip. Curb the smile at the dimple instead of drawing an outline.
  const q=x/2.134,lip=h-seam;
  const roll=(1-.29*min(1,q)**2)*(1-S(q,.654,1.049)),mask=1-S(q,.876,1.085);
  const bow=G(q,.363,.278);
  const crown=G(lip,(.261+.089*bow)*roll,.358+.084*bow)*roll;
  const bowLine=G(lip,(.579+.174*bow)*roll,.13)*roll;
  const low=G(lip,-.322*roll,.389)*roll;
  const cutLip=G(lip,-.013,.085)*mask;
  const lipEdge=G(lip,-.148,.099)*mask;
  // Let the lower lip tuck back into a shallow, broad mental sulcus.
  // Its ends die into the cheeks before reaching the corners of the mouth.
  const valley=G(lip,-.737-.089*roll,.278)*bell(x,0,1.679);
  const philtrum=(G(x,.348,.256)-.522*G(x,0,.245))*G(h,5.139,.542);
  const corner=G(q,.992,.121)*G(lip,-.046,.339);
  const line=G(x,2.335-.843*S(h,3.674,6.057),.276)*G(h,5.102,.973);
  d+=.377*crown+.437*low-.119*cutLip+.036*lipEdge-.124*valley+
    .087*philtrum-.137*corner-.089*line-.034*bowLine;
  shade-=.719*cutLip+.235*valley+.348*corner+.175*line+.214*bowLine;
  tone.copy(polychrome).lerp(lipGold,.549*(crown+.863*low));
  tone.multiplyScalar(max(.077,shade)*(1-.22*G(h,.2,1.057)));
  return d*(.81+.19*slope);
}

function surface(X,h,c){
  const [,w,d,z]=ring(h),x=abs(X);
  const mask=S(c,.052,.677)*S(h,.137,.711)*(1-S(h,12.313,14.152));
  const depth=mask>0?relief(x,h)*mask:0;
  if(mask<1)tone.lerp(polychrome,1-mask).multiplyScalar(1-(1-mask)*(.063-.05*S(h,.86,8.3)));
  // Roll the cut planes into the back of the jaw and bow slightly.
  const jaw=.32*G(h,2.826,2.391)*S(x,1.82,4.046)*mask;
  const bevel=G(h,5.04,3.94)*sin(PI*min(1,x/max(.001,w)))**2;
  const Z=.734+.069*h+z+d*c+depth+jaw+.205*bevel*mask;
  const pitch=.122*(Z-1.463)*S(Z,1.37,3.43)*(1-S(h,11.93,16.34));
  const lean=.0459*(h-8.34)*L(S(Z,-5,1),1,S(h,11.62,16.34));
  return [X,base+h-pitch,Z+lean];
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
  for(const [end,fine,coarse] of [[.013,1,1],[1.22,7,1],[3.09,12,2],[4.864,37,2],
    [5.628,7,1],[6.694,20,2],[8.16,13,2],[9.487,35,2],[11.931,29,2]]){
    const count=detail?fine:coarse,low=levels.at(-1)||0;
    for(let i=1;i<=count;i++)levels.push(L(low,end,i/count));
  }
  const rows=detail?27:7;
  for(let i=1;i<=rows;i++)levels.push(L(11.931,height-.001,sin(.5*PI*i/rows)));
  // Centre each closing fan on its own transformed meridian.
  const poles=[surface(0,0,0),surface(0,height,0)];
  cast(k,detail?222:30,levels.length-1,(a,t,j,i)=>{
    const b=detail?a-.525*sin(a)-.078*sin(2*a):a-.17*sin(a);
    const h=levels[i],x=ring(h)[1]*sin(b);
    const {seam,apex,brow}=design(abs(x));
    const mask=S(cos(b),.183,.621);
    const shift=(seam-mouth)*G(h,mouth,.905)+(apex-sight)*G(h,sight,.849)+
      (brow-11.313)*G(h,11.313,1.21)*S(abs(x),.42,1.64)*(1-S(abs(x),3.78,4.61));
    const v=h+mask*shift;
    return surface(ring(v)[1]*sin(b),v,cos(b));
  },()=>tone,false,poles);
  for(const s of sides)ear(k,s,detail);
  if(detail)downcastEyes(k,face,portrait,2,true);
  const r=.351;
  const center=face(0,browMark,-.027);
  k.oval(...center,r,r,.273,0xffca64,0,detail?36:9);
  return base+sight-.63;
}
