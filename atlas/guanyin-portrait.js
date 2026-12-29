// H001, H004 and H005. Sculpt before inclining the head. This keeps the
// eyelid insets, ears and urna attached to the same curved face at every LOD.
import {sculptFace} from './gold-head.js';
import {cos,sin,abs,L,S,profile,smooth as G} from './gold-craft.js';

const pitch=.167,yaw=-.014,scale=1.199;
const cp=cos(pitch),sp=sin(pitch),cy=cos(yaw),sy=sin(yaw);
// Sagittal contour in the chin frame. The soft tip rolls into both the
// bridge and the septum. Keep the two cut nostrils below the blend.
const bridge=profile([[2.81,5.576],[2.971,5.871],[3.076,6.149],
  [3.238,6.456],[3.401,6.574],[3.546,6.584],[3.861,6.491],
  [4.266,6.297],[4.746,6.126]]);
function pose(x,y,z){
  const d=y*sp+z*cp;
  return [scale*(x*cy+d*sy),76.26+scale*(y*cp-z*sp),7.82+scale*(d*cy-x*sy)];
}
function portrait(x,y,z){
  if(y>8.9||z<-2.25)return pose(x,y,z);
  const a=abs(x),front=S(z,1.25,3.98);
  // The full cheek catches the light just lateral to the nose. The lobe
  // turns inward toward the jaw before it disappears inside the scarf.
  const jaw=G(y,1.59,1.81),cheek=G(y,4.12,1.41);
  const lobe=S(a,4.59,5.25)*(1-S(z,.45,1.8))*G(y,.92,2.78);
  const xx=x*(1+(.044*jaw+.009*cheek)*S(z,-2.25,-.1)-.035*lobe);
  let d=.214*G(a,3.31,1.49)*cheek+.14*jaw*G(a,3.1,1.94);
  // The centre of the tip drops *between* the two alae. Recess the
  // projecting central ridge and bring the alar wings gently forward.
  const tip=G(a,0,.705)*G(y,3.58,.632);
  const wing=G(a,.869,.336)*G(y,3.36,.358);
  d+=-.257*tip+.133*wing+.101*G(a,0,.375)*G(y,3.15,.273);
  d-=.072*G(a,.633,.255)*G(y,4.85,.862);
  // A double peak breaks the upper lip and the lower lip has a fuller
  // roll. Leave the central seam and downcast slit intact.
  const peak=G(a,.506,.317),lip=G(y,2.024,.202);
  d+=.079*peak*lip+.088*G(a,0,.963)*G(y,1.541,.237);
  d+=.099*G(a,0,1.46)*G(y,.383,.652);
  const dy=-.084*tip+.026*wing+.064*peak*lip-.053*G(a,0,.947)*G(y,1.483,.283);
  let depth=z+front*d+.284*lobe;
  if(a<1.047&&y>2.81&&y<4.746&&front>0){
    const mask=.898*S(y,2.81,3.224)*(1-S(y,3.924,4.746))*(1-S(a,.218,.914));
    depth=L(depth,bridge(y)[1]-.788*a*a,mask*front);
  }
  return pose(xx,y+dy*front+.183*lobe,depth);
}

export function putuoPortrait(k,detail){
  const local={
    sheet(cols,rows,point,tone,flip){
      k.sheet(cols,rows,(u,v,j,i)=>portrait(...point(u,v,j,i)),tone,flip);
    }
  };
  sculptFace(local,0,detail,{x:0,y:0,z:0,scale:1,bow:0,yaw:0});
  return {pose,centerY:pose(0,6.23,0)[1]};
}
