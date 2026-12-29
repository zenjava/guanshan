// The Longwan statue on Putuo. H001 (1920 × 1080) gives about 350 px
// across the cheeks, 80 between canthi, 87 across the alae and 108 across
// the mouth. H002 and H004 supply the turns hidden in that frontal view.
// All of these sections live in the frame of the swept hair and diadem.
import {Color} from 'three';
import {cast} from './gold-fabric.js';
import {fitSurface} from './portrait-surface.js';
import {hanPortraits} from './han-study-landmarks.js';
import {downcastEyes} from './han-eyes.js';
import {alloy} from './guanyin-tools.js';
import {cos,sin,PI,abs,sqrt,max,clamp,L,S,profile,sides,smooth as G} from './gold-craft.js';

const pitch=.167,yaw=-.014,scale=1.199;
const cp=cos(pitch),sp=sin(pitch),cy=cos(yaw),sy=sin(yaw);
function pose(x,y,z){
  const d=y*sp+z*cp;
  return [scale*(x*cy+d*sy),76.26+scale*(y*cp-z*sp),7.82+scale*(d*cy-x*sy)];
}
const study=hanPortraits.find(p=>p.id==='putuo'),W=10.57;
const eye0=W*study.eyeGap/2,eyeW=W*study.eyeWidth;
const lipR=W*study.mouthWidth/2,noseR=W*study.noseWidth/2;
const sight=5.56,mouth=1.89,urna=7.065;
const bronze=new Color(alloy.skin),lipGold=new Color(0xc77d35),tone=new Color();

// Local height, half width, centreline of the uncarved face, depth radius.
// The broad lower cheek turns beneath the chin before receding into the
// three neck folds. Above the temple the sections meet the existing hair.
const section=profile([
  [-.92,.09,3.69,.093],[-.866,.914,4.138,.902],[-.674,1.908,4.608,1.746],
  [-.301,2.956,4.91,2.741],[.163,3.65,5.017,3.822],
  [.77,study.jawWidth*W/2,5.021,4.694],[1.76,4.664,5.054,5.361],
  [3.08,5.051,5.134,5.783],[4.43,5.241,5.329,5.982],[5.56,W/2,5.461,6.086],
  [6.87,5.263,5.553,6.155],[7.92,5.229,5.548,6.109],[8.93,5.168,5.46,6.014],
  [10.52,5.067,5.037,5.574],[11.52,4.47,4.485,5.002],[12.34,3.59,3.442,3.944],
  [12.95,2.61,2.346,2.824],[13.32,1.54,1.289,1.725],
  [13.47,.604,.251,.672],[13.499,.067,-.349,.069]
]);

// In H005 the brow rises from a low root, arches beyond the pupil and
// dwindles towards the temple. The eyelid has a short return at its tip.
const browLine=profile([[0,6.106],[.427,6.363],[1.023,6.849],[1.732,7.16],
  [2.512,7.272],[3.206,7.191],[3.996,6.902],[4.61,6.518],[5.3,6.01]]);
const eyelid=profile([[0,-.036],[.108,.018],[.314,-.018],[.508,.013],
  [.718,.158],[.913,.323],[1,.299]]);
function design(x){
  const u=clamp((x-eye0)/eyeW,0,1);
  const line=sight+eyelid(u)[1],gap=.058*eyeW*(4*u*(1-u))**.962;
  return {top:line+.24*gap,base:line-.76*gap};
}
const eye={design,eye0,eyeW};

// Sagittal depth and transverse breadth rise together at the soft tip.
// Rounding back underneath the septum keeps the tip distinct from the
// two wings in both the aerial view and the view from the foot of H004.
const bridge=profile([
  [2.68,5.318,.27],[2.94,5.396,.329],[3.027,5.59,.392],[3.154,5.99,.529],
  [3.329,6.272,.73],[3.555,6.414,.824],[3.768,6.39,.794],
  [4.17,6.268,.666],[4.961,6.176,.595],[5.55,6.12,.632],
  [6.087,6.029,.779],[6.719,5.827,1.048],[7.45,5.582,1.167]
]);
// H001 has two upper peaks over a central notch. The lower roll has
// a broad, nearly level underside before both lips turn into the dimple.
// Columns are distance from centre, seam rise, upper and lower spans.
const lips=profile([[0,-.081,.421,.486],[.167,-.036,.496,.561],
  [.33,.022,.529,.613],[.561,-.01,.394,.508],[.776,.012,.216,.327],
  [.951,.089,.104,.123],[1.047,.114,0,0]]);

function surface(X,h,c,detail){
  const x=abs(X),[, ,front,radius]=section(h);
  const plain=front-radius*(1-c);
  const mask=S(c,.027,.599)*S(h,-.9,-.38)*(1-S(h,8.216,9.268));
  const light=(.636+.364*S(h,-.92,.692))*(1-.193*G(h,9.24,.719));
  tone.copy(bronze).multiplyScalar(light);
  if(mask<=0)return pose(X,h,plain);
  if(!detail){
    const d=1.157*G(x,0,.845)*G(h,3.983,1.846)+.377*G(x,0,1.71)*G(h,mouth,.647);
    tone.multiplyScalar(1-.296*G(x,2.5,1.48)*G(h,sight,.43));
    return pose(X,h,plain+mask*d);
  }

  // Form a continuous malar plane from the outer eye to the angle of
  // the jaw. Retain the museum section only as a broad surface guide.
  const cheek=G(x,3.169,1.881)*G(h,4.25,1.504);
  const mass=G(x,3.008,2.017)*G(h,2.769,2.162);
  const jaw=G(x,2.881,1.797)*G(h,.992,1.44);
  const chin=G(x,0,1.63)*G(h,.482,.726);
  const muzzle=G(x,0,2.081)*G(h,2.099,1.059);
  const socket=G(x,2.442,1.62)*G(h,6.05,.85);
  const temple=G(x,4.381,.733)*G(h,5.97,1.305);
  const foundation=plain+mask*(.551*cheek+.394*mass+.218*jaw+.212*chin+
    .259*muzzle-.516*socket-.113*temple+.226*G(x,0,1.47)*G(h,6.61,1.253));
  const body=L(foundation,fitSurface(0,x,h+.536,c,foundation),.526);
  let d=0,shade=1-.163*socket-.097*temple,patina=0;

  if(h>3.87){
    const brow=h-browLine(x)[1];
    const width=.128-.069*S(x,1.014,4.356);
    const arc=S(x,.339,1.007)*(1-S(x,3.63,4.765));
    const ridge=G(brow,0,width)*arc,bevel=G(brow,-width-.028,.062)*arc;
    d+=.359*G(x,2.315,2.143)*G(brow,.052,.489)+.113*ridge-.042*bevel;
    shade*=1-.417*ridge-.236*bevel-.114*arc*G(brow,-.251,.29);

    const {top,base}=design(x),u=(x-eye0)/eyeW;
    const span=max(0,4*u*(1-u)),roll=span**.693;
    const cup=G(u,.463,.467);
    const hollow=G(u,.019,.089)*G(h,top+.198,.437);
    const lid=G(h,top+.431,.519)*roll;
    const fold=G(h,top+.828*roll+.177,.153)*roll;
    const upper=G(h,top+.111,.134)*roll;
    const lower=G(h,base-.173,.197)*roll;
    const crease=G(h,base-.398,.107)*roll;
    const slit=G(h,(base+top)/2,.022+.451*(top-base))*S(span,0,.334);
    d+=.606*G(h,5.794,.785)*cup+.334*lid-.082*fold-.116*hollow+
      .117*upper+.093*lower-.033*crease-.115*slit;
    shade*=1-.213*hollow-.204*fold-.249*crease-.605*slit-.265*G(h,top,.053)*roll;
  }

  if(x<2.64&&h>2.68&&h<7.45){
    const [,z,w]=bridge(h);
    const crest=G(x,0,w);
    const nose=S(h,2.68,2.979)*(1-S(h,6.141,7.45));
    const a=x/noseR;
    const ala=G(a,.714,.297)*G(h,3.49,.439);
    const turn=G(a,.987-.119*S(h,3.4,4.064),.096)*G(h,3.519,.408);
    const rim=G(a,.727,.243)*G(h,3.273,.147);
    const naris=G(a,.563,.199)*G(h,3.113+.102*G(a,.726,.23),.127);
    const sill=G(a,.563,.447)*G(h,3.039,.118);
    const flank=G(a,.438,.245)*G(h,4.617,1.051);
    d+=(z-body-d)*nose*crest+.568*ala+.128*rim-.247*naris-.081*turn-.053*sill+.11*flank;
    shade*=1-.738*naris-.187*turn-.268*sill;
  }

  if(h<3.937&&x<3.38){
    const r=x/lipR,[,rise,up,low]=lips(r),y=h-mouth-rise;
    const breadth=1-S(r,.691,1.067);
    const upper=G(y,.494*up,.071+.488*up)*breadth;
    const lower=G(y,-.43*low,.077+.431*low)*breadth;
    const cut=G(y,-.017,.067)*(1-S(r,.903,1.089));
    const edge=G(y,up,.071)*breadth,dip=G(y,-low-.024,.103)*breadth;
    const corner=G(r,1.007,.117)*G(y,-.014,.173);
    const philtrum=(G(x,.298+.097*(2.88-h),.139)-.635*G(x,0,.18))*G(h,2.648,.367);
    const smile=G(x,1.288+.456*S(3.352-h,0,1.462),.259)*G(h,2.556,.736);
    d+=.231*upper+.251*lower-.102*cut+.026*edge-.053*dip-.108*corner+
      .086*philtrum-.081*smile-.071*G(x,0,1.44)*G(h,1.109,.26);
    shade*=1-.61*cut-.181*edge-.258*dip-.22*corner-.118*smile;
    patina=.409*upper+.337*lower;
  }
  tone.copy(bronze).lerp(lipGold,patina).multiplyScalar(light*L(1,max(.094,shade),mask));
  return pose(X,h,body+mask*d);
}
function face(x,h,pad=0){
  const [,r]=section(h);
  const p=surface(x,h,sqrt(max(0,1-(x/r)**2)),true);
  // The eye inset follows the same tilted axis as the adjacent lid.
  p[0]+=scale*pad*cp*sy;p[1]-=scale*pad*sp;p[2]+=scale*pad*cp*cy;
  return p;
}

// H001 and H004 show a heavy, turned-in lobe below a much narrower
// attachment. The top helix returns beneath the swept temple lock.
const auricle=profile([
  [-.689,4.877,1.235,.054,.048],[-.628,4.882,1.23,.327,.319],
  [-.417,4.917,1.182,.531,.532],[.098,4.986,1.071,.608,.572],
  [1.26,4.991,.776,.553,.551],[2.464,4.993,.471,.461,.468],
  [3.486,5.011,.301,.522,.534],[4.933,5.127,.098,.707,.516],
  [5.991,5.221,.008,.798,.568],[6.732,5.234,-.044,.642,.501],
  [7.11,5.228,-.043,.341,.278],[7.189,5.214,-.043,.066,.061]
]);
function ear(k,sign,detail){
  cast(k,detail?36:5,detail?42:5,(a,t)=>{
    const h=L(-.689,7.189,.5-.5*cos(t*PI));
    const [,x,z,w,r]=auricle(h),s=sin(a),c=cos(a);
    const f=S(c,.053,.61)*S(h,1.417,3.83)*(1-S(h,6.81,7.189));
    const edge=G(s,.706,.195)*G(h,5.379,1.851);
    const concha=G(s,.143,.493)*G(h,5.083,1.335);
    const curl=G(s,.198+.209*cos(3*h),.165)*G(h,4.805,1.161);
    const roll=G(h,6.581,.282)*G(s,0,.764);
    const d=r*c+f*(.225*edge-.487*concha+.229*curl+.218*roll);
    const yaw=.302*S(h,2.6,5.438)-.105;
    tone.copy(bronze).multiplyScalar(.92+f*(.103*edge-.391*concha+.089*curl));
    return pose(sign*(x+w*s*cos(yaw)+d*sin(yaw)),h,z+d*cos(yaw)-w*s*sin(yaw));
  },()=>tone,sign<0);
}

// Redirect the existing sampling budget to the nose undercut, lip seam
// and lid margins. Bend those rows around the corresponding landmarks.
const levels=[-.92];
for(const [end,count] of [[-.665,3],[.486,6],[1.075,5],[1.57,8],[mouth,8],
  [2.551,14],[2.879,4],[3.547,14],[4.358,8],[5.054,7],[5.4,8],[sight,6],
  [5.811,7],[6.244,6],[6.728,6],[7.147,9],[7.731,8],[8.92,6],
  [10.85,5],[13.24,8],[13.499,3]]){
  const start=levels.at(-1);
  for(let i=1;i<=count;i++)levels.push(L(start,end,i/count));
}
const coarse=[-.92,-.388,.481,1.89,2.923,3.589,4.632,5.56,6.48,7.233,9.112,11.37,13.499];
export function putuoPortrait(k,detail){
  const rows=detail?levels:coarse;
  cast(k,detail?212:14,rows.length-1,(a,t,j,i)=>{
    const b=detail?a-.571*sin(a)-.052*sin(2*a):a-.29*sin(a);
    const s=sin(b),c=cos(b),h=rows[i];
    let y=h;
    if(detail&&c>0&&h>.47&&h<8.92){
      const x=abs(s)*section(h)[1];
      const mouthShift=lips(x/lipR)[1]*(1-S(x,1.735,2.48))*G(h,mouth,.608);
      const lidShift=eyelid((x-eye0)/eyeW)[1]*(1-S(x,4.162,4.862))*G(h,sight,.761);
      const arch=(browLine(x)[1]-7.147)*S(x,.318,1.23)*(1-S(x,3.71,4.79));
      y+=S(c,.121,.579)*(mouthShift+lidShift+arch*G(h,7.147,.633));
    }
    return surface(s*section(y)[1],y,c,detail);
  },()=>tone,false,[pose(0,-.923,3.598),pose(0,13.5,-.418)]);
  for(const sign of sides)ear(k,sign,detail);
  if(detail){
    downcastEyes(k,face,eye,0,true);
    const enamel=new Color(0xffdf93);
    k.sheet(32,8,(u,v)=>{
      const a=2*PI*u,r=.215*(1-v);
      const relief=-.018+.144*sin(v*PI/2)**.716-.024*G(v,.142,.076);
      return face(r*cos(a),urna+r*sin(a),relief);
    },(u,v)=>tone.copy(enamel).multiplyScalar(.535+.449*S(v,.052,.318)));
  }
  return {pose,centerY:pose(0,6.23,0)[1]};
}
