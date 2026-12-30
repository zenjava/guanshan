import { MathUtils } from 'three';
import { tiles } from '../../../world/graphics/surfaces.js';

const {smoothstep,clamp,lerp}=MathUtils;
const {cos,sin,exp,abs,sign,pow,sqrt,max}=Math;
const bell=(x,r)=>exp(-x*x/(r*r));

// Measured landmarks on the four 627 px tiles of guide-faces.webp.
// The rows are registered independently, including the iris, nose and lips.
//                eye   nose   lip   chin   cx   lip x   jaw   cheeks   bridge
const portraits=[
  [225,385,463,611, 315,316, .895,.984, 1.00],
  [222,375,455,609, 317,319, .967,1.012,.90],
  [214,384,466,608, 315,318, .891,.962, 1.07],
  [215,382,460,602, 317,320, .948,.993, .951],
];
const knots=[-185,145,442,523,552,574,744,799,897,957,1012,1242];

export function guideFaceMaterials(source){
  const skin=source.material[3].clone(),eyes=source.material[4].clone();
  skin.map=eyes.map=tiles['guide-faces']||null;
  skin.roughness=.82;
  eyes.roughness=.34;
  return {skin,eyes};
}

// Build a new front surface on the shared anatomical rings. The portrait
// atlas already contains small shadows under the lashes, nostrils and lip.
// Broad, continuous volumes give those same features a natural profile
// under moving sunlight without adding a second set of sharp creases.
function relief(X,v){
  const e=X-175, q=e/81;
  const eye=bell(e,105);
  const lid=552-4*q+12*q*q;
  const opening=pow(max(0,1-q*q),.68);
  let z=1.55*bell(X-156,157)*bell(v-460,60);
  z+=eye*(-4.5*bell(v-551,77)+3.39*bell(e,94)*bell(v-554,49));
  z+=eye*(.72*bell(v-lid+27*opening-2,11)+.28*bell(v-lid-21*opening,17)
    -.43*bell(v-lid+27*opening+15,13));
  z-=1.6*bell(X-334,84)*bell(v-491,104);
  z+=5.98*bell(X-242,139)*bell(v-689,129);
  z+=1.56*bell(X-289,119)*bell(v-837,119);

  const root=smoothstep(v,403,690)*(1-smoothstep(v,737,844));
  const bridge=11.66*root*bell(X,59+13*smoothstep(v,540,744));
  const tip=7.56*bell(X,58)*bell(v-749,64);
  const wing=6.72*bell(X-78,48)*bell(v-771,54);
  const base=2.38*bell(X,36)*bell(v-805,27)-1.05*bell(X-63,26)*bell(v-803,18);
  const nose=bridge+tip+wing+base;

  const lip=957+3*sin(X/30)-5*smoothstep(X,57,153);
  z+=.57*bell(X-29,20)*bell(v-872,56)-.16*bell(X,16)*bell(v-876,43);
  z+=bell(X,132)*(3.12*bell(v-lip+21,24)+3.64*bell(v-lip-28,31)-.85*bell(v-lip,10));
  z-=.86*bell(X-141,33)*bell(v-951,29);
  z+=1.34*bell(X,151)*bell(v-1125,80)-1.42*bell(X,105)*bell(v-1040,43);
  return {z,nose};
}

// Each head is rebuilt from the visitor's *rest* positions, never from a
// previous occupant of a pooled rig. The skull rows run from chin to crown.
// The ear shells and the small glossy corneas follow the pole of the crown.
export function faceSculpt(a,vertices,headHeight){
  const features=[],ears=[],rowsByY=new Map();
  let detailIndex=Infinity,lastY=-Infinity;
  for(const i of vertices){
    const y=a.position.getY(i);
    if(y<lastY){detailIndex=i;break}
    lastY=y;
    const x=abs(a.position.getX(i));
    const row=rowsByY.get(y);
    if(!row||x>row.radius)rowsByY.set(y,{radius:x,side:a.position.getZ(i)});
  }
  for(const i of vertices){
    const x=a.position.getX(i),y=a.position.getY(i),z=a.position.getZ(i);
    const v=1228-(y-1.492)/.000166;
    const u=a.uv.getX(i)*1254;
    const X=u-633-9*smoothstep(v,500,947)+3*smoothstep(v,1030,1220);
    if(i>=detailIndex&&abs(x)>.056){
      const s=sign(x),py=281+(1.582-y)*2500,lobe=smoothstep(py,306,351);
      const px=(s<0?52:576)-s*14*lobe+(u-(s<0?176:1095))*(.4-.17*lobe);
      ears.push({i,x:x*.979,y:1.582+.908*(y-1.582),z:z*.94,px,py,shade:a.color.getX(i)});
      continue;
    }
    const cornea=i>=detailIndex&&v>500;
    const row=rowsByY.get(y);
    const radius=cornea ? .074 : row.radius;
    const sideZ=cornea ? -.00192 : row.side;
    const side=abs(X);
    const front=smoothstep(z-sideZ,.002,.042);
    const reshape=front*smoothstep(v,302,422)*(1-smoothstep(v,1134,1210));
    const base=.088+.0015*bell(v-594,217)+.00172*bell(v-945,94)-.00067*smoothstep(v,911,1080);
    const c=sqrt(max(0,1-(x/(radius||1))**2));
    const {z:form,nose}=relief(side,v);
    const depth=lerp(sideZ,base,pow(c,.79))+form*.001;
    const cheek=bell(v-718,134)*bell(side-227,139)*front;
    const orbital=bell(v-550,91)*bell(side-175,117)*front;
    const mouth=bell(v-958,112)*front;
    const corner=smoothstep(side,18,151)*(1-smoothstep(side,153,310))*mouth;
    const jaw=smoothstep(v,700,1144);
    let line=1;
    while(line<knots.length-1&&v>knots[line])line++;
    const mix=clamp((v-knots[line-1])/(knots[line]-knots[line-1]),0,1);
    const fade=1-smoothstep(z-sideZ,-.013,.024);
    // As the jaw narrows, sample around the temples and underneath the
    // chin from the cheek itself. Never stretch the studio background or
    // the pictured hairline round the atlas edge onto the live face.
    const lateral=clamp(abs(x)/(radius||1),0,1);
    const half=213-45*(1-smoothstep(v,75,459))-25*smoothstep(v,753,943)
      -74*smoothstep(v,931,1135)-98*smoothstep(v,1126,1242);
    const projected=lerp(abs(X)*.609,abs(x)*3380,smoothstep(lateral,.63,.96));
    const compression=max(0,radius*3380-half);
    const power=lerp(4.4,2.1,smoothstep(v,522,797));
    const mapped=projected-compression*pow(lateral,power);
    const horizontal=lerp(sign(x)*mapped,sign(x)*150,fade);
    const crease=bell(v-959,4.3)*bell(side,126)*front;
    const shade=a.color.getX(i)*(1+.093*bell(side-175,113)*bell(v-604,38)*front
      +.045*bell(side-228,147)*bell(v-702,112)*front-.37*crease);

    const film=cornea ? .00045+.00053*bell(side-175,75)*bell(v-552,24):0;
    features.push({i,x,y,v,cornea,shade,side,front,cheek,mouth,corner,jaw,line,mix,fade,horizontal,
      eyeY:(y-1.604)*orbital,eyeX:(x-sign(x)*.0314)*orbital,orbit:orbital*sign(x),
      centre:smoothstep(v,590,910),lip:mouth*bell(side,195),
      brow:front*bell(v-453,58)*bell(side-175,125),
      surface:lerp(z,depth,reshape)+film-.0049*smoothstep(v,987,1181),nose:nose*.001*reshape});

  }
  return (geometry,id,portrait)=>{
    const [eye,noseY,lip,chin,eyeCentre,lipCentre,taper,round,profile]=portraits[portrait];
    const lids=[];
    const rows=[10,34,eye-68,eye-21,eye,eye+17,noseY-35,noseY,lip-31,lip,lip+35,chin];
    const jawWidth=taper+.026*sin(id*1.713);
    const width=round+.014*cos(id*2.21),length=.0023*sin(id*2.23);
    const smile=.0023+.0011*sin(id*4.38);
    const eyeSize=.425+.061*cos(id*2.61),bridge=profile+.05*sin(id*2.33);
    const {position,uv,color,skinWeight}=geometry.attributes;
    const lipWidth=.052*sin(id*3.65);
    const eyeDistance=.00107*sin(id*2.71);
    const lift=.0014*sin(id*1.26);
    const cheekbone=.00125*sin(id*3.17);
    const tone=1.025+.06*cos(id*2.02);
    const blockX=(portrait%2)*.5,blockY=Math.floor(portrait/2)*.5;
    const textured=!!tiles['guide-faces'];
    for(const {i,x,y,z,px,py,shade} of ears){
      position.setXYZ(i,x*width,headHeight+(y-headHeight)*.978,z);
      uv.setXY(i,blockX+px/1254,1-blockY-py/1254);
      const c=shade*tone;
      if(textured)color.setXYZ(i,c,c*.995,c*.973);
      else color.setXYZ(i,c*.83,c*.461,c*.33);
    }
    for(const f of features){
      const {i,x,y,v,cheek,mouth,corner,jaw,line,mix,fade,horizontal,shade}=f;
      const nx=x*(lerp(width,jawWidth,jaw)-.008*mouth+lipWidth*f.lip)
        +.156*f.eyeX+eyeDistance*f.orbit;
      let ny=y+.0057*jaw+length*jaw*jaw+smile*corner+eyeSize*f.eyeY+lift*f.brow;
      const nz=f.surface+bridge*f.nose+cheekbone*cheek;
      const px=lerp(eyeCentre,lipCentre,f.centre)+horizontal;
      const py=lerp(lerp(rows[line-1],rows[line],mix),329+10*sign(x),fade)-corner*13;
      // Let the existing jaw bone part the lips at the lip line. The upper
      // lip stays with the cheek instead of stretching the whole face.
      if(v>909&&v<994&&f.front>.99){
        const weight=lerp(smoothstep(v,921,981),smoothstep(v,953,965),1-smoothstep(f.side,68,174));
        skinWeight.setXY(i,1-weight,weight);
      }
      ny=headHeight+(ny-headHeight)*.978;
      position.setXYZ(i,nx,ny,nz);
      if(v>453&&v<641){
        const row=lid(f,ny,nz,eyeSize);
        if(row)lids.push(row);
      }
      uv.setXY(i,blockX+clamp(px,9,618)/1254,1-blockY-clamp(py,9,618)/1254);
      const c=shade*tone;
      if(textured)color.setXYZ(i,c,c*.995,c*.973);
      else color.setXYZ(i,c*.83,c*.461,c*.33);
    }
    position.clearUpdateRanges();
    const state={lids:expressionBand(lids),uploaded:false};
    position.onUpload(()=>{state.uploaded=true});
    expressions.set(geometry,state);
    uv.needsUpdate=true;
  };
}

// Vertex-local animation. At rest there are no attribute uploads, and only
// a small contiguous band around the lids (plus the two corneas) changes
// while blinking. Rest values are captured afresh whenever a rig is reused.
const expressions=new WeakMap();

function lid(f,y,z,stretch){
  const {i,side,v,front,cornea}=f;
  if(v<454||v>640||front<.95||side<76||side>274)return;
  const e=clamp((side-175)/98,-1,1);
  const arc=pow(max(0,1-e*e),.6);
  const centre=552-12*e+5*e*e;
  const top=centre-35*arc,bottom=centre+26*arc;
  const shut=centre+18*arc;
  const amount=smoothstep(v,454,top)*(1-smoothstep(v,bottom,640));
  const delta=(shut-clamp(v,top,bottom))*amount;
  const dy=-delta*.000166*(1+stretch*.91)*.978;
  const dz=cornea?-.00132*arc:-.00069*bell(v-546,25)*arc;
  return [i,y,z,dy,dz];
}

function expressionBand(rows){
  if(!rows.length)return null;
  const spans=[];
  let from=rows[0][0],last=from;
  for(const [i] of rows){
    if(i-last>165){spans.push(from,last);from=i}
    last=i;
  }
  spans.push(from,last);
  return {rows,spans,previous:0};
}
function setAmount(position,band,weight){
  if(!band||band.previous===weight)return;
  for(const [i,y,z,dy,dz] of band.rows){
    position.setY(i,y+dy*weight);
    position.setZ(i,z+dz*weight);
  }
  if(!position.updateRanges.length){
    for(let j=0;j<band.spans.length;j+=2){
      const from=band.spans[j],to=band.spans[j+1];
      position.addUpdateRange(from*3,(to-from+1)*3);
    }
  }
  position.needsUpdate=true;
  band.previous=weight;
}
export function animateGuideFace(geometry,time,speaking,id,near=true){
  const state=expressions.get(geometry);
  if(!state?.uploaded)return;
  if(!near){
    if(state.lids?.previous)setAmount(geometry.attributes.position,state.lids,0);
    return;
  }
  const blinkTime=(time+.39*sin(time*.81+id)+id*.643+2.115+speaking*.063)%4.14;
  const blink=.883*smoothstep(blinkTime,0,.084)*(1-smoothstep(blinkTime,.103,.214));
  setAmount(geometry.attributes.position,state.lids,blink);
}
