// Portrait coordinate frame for the four monumental castings. W is the
// *visible* cheek width, not the width across the ears. The long-axis warps
// go to zero at the junctions with the crown and the nape. Reference IDs and
// viewing directions are in docs/han-photo-study.md.
import {hanPortraits} from './han-study-landmarks.js';
import {PI,abs,sin,cos,min,max,L,S,clamp,profile,smooth as G} from './gold-craft.js';
const names=['putuo','emei','jiuhua','wutai'];
const fourth=x=>Math.exp(-(x*x*x*x));
const flat=(x,a,w)=>fourth((x-a)/w);
const unit=t=>clamp(t,0,1);
const quotient=(t,a,b)=>unit((t-a)/(b-a));
export function studyPortrait(kind,reference=false){
  const p=hanPortraits.find(entry=>entry.id===names[kind]);
  const at=(a,b,c,d)=>[a,b,c,d][kind];
  const W=at(10.57,10.08,9.94,10.472);
  const jaw=p.jawWidth*W/2;
  // The contours are not spheroids. Sample a shallow chin, a broad curved
  // jaw then the high, fairly stationary plane at the temples.
  const cheek=profile([
    [0,.015],[.095,at(1.01,1.08,1.22,.98)],[.365,at(2.147,2.115,2.17,2.098)],
    [.848,.788*jaw],[1.48,jaw],[2.49,L(jaw,W/2,.579)],[3.73,at(.479,.478,.473,.488)*W],
    [4.95,.497*W],[5.73,.50*W],[6.84,.499*W],[7.85,at(5.24,5.012,4.959,5.237)],
    [8.83,at(5.201,5.028,4.931,5.231)],[10.6,at(5.06,5.05,4.65,5.1)]
  ]);
  const chinDrop=at(.678,.71,.782,.582);
  const height=at(9.09,9.22,13.5,9.85)+chinDrop;
  const ratio=L(height/p.faceHeight,W,.5);
  const space=ratio/(1+chinDrop/10.1)*at(.985,.986,.978,.932);
  const eyeY=space*p.chinToEye,mouthY=space*p.chinToLip;
  const noseY=L(mouthY,eyeY,at(.33,.32,.369,.368));
  const eyeW=p.eyeWidth*W,eye0=p.eyeGap*W*.5;
  const arcRise=p.browArch*space;
  const lipR=p.mouthWidth*W*.493,lipT=p.lipHeight*space*at(.91,.94,.92,1.004);
  const noseR=p.noseWidth*W*.5;
  const browY=eyeY+at(.706,.619,.767,.864);
  const urnaY=browY+at(.756,.935,1.039,.69);
  const slope=p.tilt*space*.683;
  // Shuxiang has a flatter upper lid. Preserve that contour while lowering
  // the gaze to match the other three sculptures.
  const shuxiang=reference&&kind===3;
  const fold=shuxiang?.081:at(.219,.246,.182,.157);
  const cornerLift=at(.083,.069,.079,.077);
  const mouthGroove=at(.14,.144,.207,.113);
  const browBreadth=at(.108,.182,.149,.087);
  // Keep a narrow opening below the heavy upper lid. The downward gaze
  // is common to all four portraits even where a photo shows a wider eye.
  const aperture=eyeW*(shuxiang?.055:at(.056,.057,.059,.06));
  const lidWeight=clamp(p.lidGap*4.6,.097,.338);
  const bridgeWidth=at(.471,.429,.456,.427);
  const muzzle=at(.256,.246,.424,.236);
  function width(h,orig){
    return L(cheek(h)[1],orig,S(h,kind===2?8.3:9.82,11.74));
  }
  // The nape stays in the original frame: only the anterior mandible drops.
  function lower(h,c){
    return h-chinDrop*(1-S(h,-1.52,11.06))*(.46+.54*S(c,-.82,.37));
  }
  function design(x){
    const t=(x-eye0)/eyeW,u=unit(t);
    const arc=4*u*(1-u);
    const apex=eyeY+(u-.45)*slope+fold*(1-arc)+.082*arc*(2*u-1);
    const opening=aperture*arc**.973*(1.058-.125*u);
    const top=apex-.037*opening,base=apex-1.037*opening;
    const s=unit((x-.394)/(W*.405));
    const brow=browY+arcRise*sin(PI*s**at(.801,.754,.847,1.008))+.174*s;
    const r=min(1.21,x/lipR);
    const seam=mouthY+cornerLift*r**3+at(.041,.033,.027,.018)*G(r,.34,.279)-at(.034,.031,.02,.024)*G(r,0,.274)-.012*G(r,.777,.226);
    return {seam,top,base,apex,brow};
  }
  // Redistribute rows across the sculpt. The old scan landmarks remain in
  // the same order even where they are far apart in the new projection.
  function align(h,x){
    const {seam,apex,brow}=design(x);
    let v;
    if(h<2.286)v=h+(seam-2.286)*S(h,0,2.286);
    else if(h<3.71)v=h+L(seam-2.286,noseY-3.71,S(h,2.286,3.71));
    else if(h<5.844)v=h+L(noseY-3.71,apex-5.844,S(h,3.71,5.844));
    else if(h<7.19)v=h+L(apex-5.844,brow-7.19,S(h,5.844,7.19));
    else v=h+(brow-7.19)*(1-S(h,7.19,10.41));
    return L(v,h,S(x,3.87,5.16));
  }
  // Primary planes and tool marks are evaluated separately: the museum
  // sections guide the former without washing out the chased rims.
  function relief(x,h,o){
    const {seam,apex,brow,top,base}=design(x);
    const ex=(x-eye0)/eyeW,rx=(ex-.5)*2,eye=h-apex,by=h-brow;
    const clear=unit(1-rx*rx),bevel=clear**.48;
    const mask=S(ex,-.021,.095)*(1-S(ex,.893,1.045));
    const catchment=G(rx,.039,1.096);
    const browMask=S(x,.273,.924)*(1-S(x,3.345,4.54));
    const root=G(x,0,1.318)*G(h,browY+.437,1.173);
    const plane=G(x,.607+.093*(h-eyeY),.369)*G(h,eyeY,.928);
    const socket=catchment*G(eye,.513,.858);
    const tear=G(ex,.002,.105)*G(eye,.179,.52);
    const temple=G(x,4.182,.684)*G(h,eyeY+.124,1.303);
    const malar=G(x,2.916,1.516)*G(h,eyeY-1.374,1.201);
    const hollow=G(x,3.336,1.16)*G(h,2.002,1.04);
    const fat=G(x,2.402,1.619)*G(h,3.336,1.429);
    const mound=G(x,0,2.157)*G(h,mouthY+.025,1.041);
    const chin=flat(x,0,at(1.396,1.478,1.862,1.427))*G(h,at(.921,1.03,1.09,1.144),.614);
    let body=at(.491,.461,.428,.454)*malar+.29*fat-.092*hollow+.317*chin-.094*temple+
       .271*root+.142*plane-.614*socket-.177*tear+muzzle*mound;
    // Broad rolled eyebrow flowing into the nasion, fine lower arris. A
    // thin raised strip and its recessed bevel meet the upper orbital fold.
    const browShelf=G(x,2.166,2.049)*G(by,.112,.54);
    const thick=browBreadth*(1.11-.39*S(x,1.42,4.287));
    const ridge=flat(by,.002,thick)*browMask;
    const groove=G(by,-thick-.01,.061)*browMask;
    const cut=G(by,thick+.016,.068)*browMask;
    const bulge=G(rx,.006,.942)*G(eye,.229,.659);
    const bag=G(eye,-.433,.382)*catchment;
    const foldH=top+.779*bevel+.145;
    const dome=G(h,top+.312,.478)*bevel;
    const crease=G(h,foldH,.143)*bevel;
    body+=.418*browShelf+.685*bulge+.119*bag+(.147+.26*lidWeight)*dome;
    let tool=.078*ridge-.054*groove-.014*cut-.132*crease;
    const upper=G(h,top+.129,.146)*bevel;
    const lower=G(h,base-.147,.135)*bevel;
    const ditch=G(h,base-.312,.086)*bevel;
    const gap=top-base;
    const slot=(1-S(abs(h-(top+base)*.5),.206*gap,.038+.467*gap))*mask;
    const margin=G(h,top-.013,.045)*bevel;
    const lacrimal=G(ex,.043,.072)*G(eye,0,.115);
    tool+=.123*upper+.067*lower-.019*ditch-.121*slot-.031*margin-.086*lacrimal;
    // Cast bridge with a broad, gently concave slope and real undercut.
    // The alar lobes end above the septum. Their negative cuts turn up
    // into the cheek when viewed from the sides.
    const a=x/noseR,z=h-noseY,H=eyeY-noseY;
    const q=quotient(z,0,H+1.72);
    const breadth=bridgeWidth+.128*G(z,.36,.55)+.269*S(z,H*.69,H+1.52);
    const crest=flat(a,0,breadth*.886);
    const nose=G(a,0,breadth*1.089);
    const sill=S(z,-.268,.586)*(1-S(z,H*.71,H+1.536));
    const shaft=at(1.085,1.148,1.267,1.051)*(1.08-.479*q)*sill;
    const tip=G(z,.427,.503)*G(a,0,.601);
    const slope=G(a,.47-.094*q,.264)*G(z,H*.46,H*.429);
    const ala=G(a,.673,.316)*flat(z,.241,.283);
    const wing=G(a,.749,.286)*G(z,.322,.405);
    const labial=G(a,.069,.22)*G(z,-.015,.196);
    const naris=G(a,.526,.204)*G(z,.005+.053*G(a,.665,.216),.116);
    const sulcus=G(a,.989-.181*S(z,.325,.804),.1)*G(z,.362,.346);
    const rim=G(a,.706,.27)*G(z,.136,.117);
    const recess=G(z,-.072,.098)*G(a,.452,.529);
    body+=(.321*crest+.679*nose)*shaft+.376*tip+.194*slope+.413*wing;
    tool+=.126*tip+.282*ala+.083*rim+.303*labial-.331*naris-.103*sulcus-.071*recess;


    // Define the two lips by their outside silhouettes, not by one line.
    // The lower lip rolls under before entering the labiomental groove.
    const r=x/lipR,ell=unit(1-r*r),span=ell**.516;
    const d=(h-seam)/lipT;
    const twin=G(r,.341,.233);
    const U=.464*span+.053*twin-.042*G(r,0,.196)-.023*G(r,.77,.177);
    const V=.534*span+.049*G(r,.511,.234);
    const edgeMask=1-S(r,.76,1.031);
    const fillet=G(d,U,.051)*edgeMask;
    const shade=G(d,-V,.058)*edgeMask;
    const pigment=(1-S(d,U-.043,U+.092))*S(d,-V-.025,-V+.043)*edgeMask;
    const philtrum=G(x,0,.182)*G(h,mouthY+.666,.349);
    const bow=G(x,.276+.105*(noseY-.234-h),.122)*G(h,mouthY+.647,.377);
    const snuffer=G(r,1.022,.13)*G(d,.045,.152);
    const lipGap=G(d,.024,.066)*(1-S(r,.889,1.081));
    const roll=G(d,.242,.256)*(1+.241*twin);
    const labium=G(d,-.207,.274);
    const round=flat(r,.015,.764);
    const upperLip=.251*roll+.082*G(d,.105,.177)*G(r,0,.264);
    const lowerLip=.242*labium*(1+.198*round);
    const outside=G(x,noseR+.1+.53*clamp(noseY-.111-h,-.15,1.59),.223)*G(h,noseY-.738,.94);
    const weak=G(x,0,1.374)*G(d,-.719,.219);
    body+=.087*bow-.077*philtrum-mouthGroove*outside-.126*weak;
    tool+=pigment*((.43+.57*span)*(upperLip+lowerLip)+.037)+.038*fillet-.059*shade
      -.155*lipGap-.116*snuffer;
    // An undercut between the lids receives the recessed eye inlay.
    o.depth=body;
    o.tool=tool;
    o.value=(1-.163*socket-.143*tear-.317*crease-.103*temple)*
      (1-.469*slot-.356*margin-.152*ditch-.113*lacrimal)*
      (1-at(.314,.387,.516,.51)*ridge-.257*groove-.079*cut)*
      (1-.874*naris-.304*sulcus-.457*recess)*
      (1-.563*lipGap-.19*shade-.199*snuffer-.068*weak-.101*outside);
    o.lips=pigment;
  }
  return {width,align,relief,design,eyeY,eyeW,eye0,lower,urnaY,W};
}

