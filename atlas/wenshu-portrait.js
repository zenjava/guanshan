import {sculptFace} from './gold-head.js';
import {abs,L,S,profile,smooth as G} from './gold-craft.js';
import {gilt} from './wenshu-pigments.js';

// H026 frontal proportions, H027–H028 for the turn under the jaw and
// nose. The ordinates here are in the lowered chin frame, before bowing.
const bridge=profile([
  [3.22,5.83],[3.40,6.18],[3.58,6.47],[3.77,6.575],[3.98,6.566],
  [4.41,6.45],[5.13,6.29],[5.77,6.175],[6.38,6.016]
]);

function shuxiangPlanes(x,y,z){
  if(y>=9.1||z<=-2.3)return [x,y,z];
  const a=abs(x),front=S(z,1.22,3.94),side=S(z,-2.3,.17);
  // A broad round chin turns into full cheeks. Keep the ear roots and
  // the underside of the indigo hair band in their attachment planes.
  const jaw=G(y,.77,1.21),malar=G(y,3.97,1.55);
  let width=1+side*(1-S(a,4.82,5.35))*(.081*jaw+.018*malar);
  if(!front)return [x*width,y,z];
  const cheek=G(a,3.055,1.486)*malar;
  let depth=z+front*(.206*cheek+.137*G(a,2.48,1.853)*G(y,2.343,1.32)
    +.131*G(a,0,1.885)*G(y,.655,.738));
  let lift=0;
  if(a<2.2&&y<6.38){
    // The small nose has a rounded tip with a narrow crest and a slight
    // rise on either side. Leave the two recessed nostrils under the rim.
    const wing=G(a,.848,.321)*G(y,3.565,.367);
    const tip=G(a,0,.466)*G(y,3.744,.437);
    const ridge=S(y,3.33,3.703)*(1-S(y,5.13,6.38))*(1-S(a,.11,.652));
    width-=front*.068*G(y,3.754,.614)*(1-S(a,1.04,1.72));
    depth=L(depth,bridge(y)[1]-.883*a*a,.713*front*ridge);
    depth+=front*(.057*wing+.045*tip-.082*G(a,.62,.256)*G(y,4.61,.793));
    lift+=.102*wing-.073*tip;
    if(y<3.28){
      // The red lip is short, with a shallow bow and a heavier centre.
      // Lower the outer seam, then turn it into the corner of the mouth.
      const rim=G(y,2.051,.584),corner=S(a,.293,1.34)*(1-S(a,1.34,2.18));
      const centre=G(a,0,.286),roll=G(a,0,.762);
      width-=front*.058*rim*(1-S(a,1.13,1.81));
      lift+=rim*(.047*centre-.144*corner)-.046*roll*G(y,1.843,.204);
      depth+=front*(.072*roll*G(y,1.87,.175)-.056*corner*rim
        +.048*centre*G(y,2.262,.237)-.04*roll*G(y,1.465,.188));
    }
  }
  if(y>4.5&&a<4.84){
    // Shift both margins and the inlay together. The near-horizontal slit
    // retains the narrow downward gaze even on the standing adaptation.
    const eye=G(a,2.281,1.509),tail=S(a,1.99,3.71)*(1-S(a,3.71,4.84));
    const brow=G(y,7.09,.71)*(1-S(a,3.97,4.84));
    lift+=brow*(.187*G(a,.719,.993)-.172*tail)
      -.068*tail*G(y,5.73,.473);
    depth+=front*(.084*eye*G(y,6.077,.391)-.062*brow*G(a,2.21,1.697));
  }
  return [x*width,y+front*lift,depth];
}

export function wenshuPortrait(k,detail,seated=false){
  return sculptFace(k,3,detail,{
    x:0,y:79.72,z:.66,bow:seated?.048:.03,yaw:0,reference:true,
    adjust:shuxiangPlanes,skin:gilt.skin,lipPigment:.85
  });
}
