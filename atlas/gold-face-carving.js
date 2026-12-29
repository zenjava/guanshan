// Sculpted as a continuous, closed brass surface. The incisions are negative
// relief, not outlines. Reference studies for the facial planes and finishes:
// https://cqings.blogspot.com/2021/03/blog-post_31.html
// https://digitalarchive.npm.gov.tw/Antique/Content?Dept=U&uid=2618
// https://fo.china.com/fovideo/20001228/20220127/25528130.html
// https://i.ifeng.com/c/8PzbJYMu89K
import {Color} from 'three';
import {studyPortrait} from './han-portrait.js';
import {downcastEyes} from './han-eyes.js';
import {cranialSection,fitSurface} from './portrait-surface.js';
import {PI,TAU,sin,cos,sqrt,abs,L,S,max,min,clamp,profile,sides,smooth as G,metal} from './gold-craft.js';

// [height, transverse radius, sagittal radius, offset along the sagittal axis]
// The flattened temples, receding lower jaw and volume of the occiput must
// hold up from the side and behind as well as in a frontal view.
const meridian=profile([
  [0,.018,.018,3.33],[.085,.81,1.016,3.11],[.3,1.69,1.944,2.53],
  [.74,2.69,3.31,1.422],[1.31,3.64,4.47,.33],[2.08,4.48,5.27,-.413],
  [3.07,5.077,5.63,-.657],[4.18,5.362,5.83,-.662],
  [5.18,5.536,5.99,-.645],[6.51,5.498,6.11,-.626],
  [7.88,5.44,6.11,-.58],[9.43,5.341,5.94,-.571],
  [10.56,5.075,5.574,-.541],[11.49,4.488,5.021,-.511],
  [12.29,3.628,4.01,-.505],[12.94,2.668,2.87,-.476],
  [13.318,1.548,1.728,-.43],[13.469,.61,.68,-.421],[13.5,.008,.008,-.418]
]);
// The cheek, eyelid and mouth contours are constrained by an independent
// photo study per monument, in the same units as the museum sections.
const nearRows=[0,.085,.213,.369,.574,.811,1.021,1.219,1.4,1.534,1.663,1.78,1.896,
  1.989,2.063,2.136,2.206,2.247,2.286,2.329,2.378,2.449,2.536,2.628,2.711,2.8,
  2.902,3.034,3.176,3.315,3.427,3.532,3.605,3.671,3.746,3.834,3.943,4.069,
  4.208,4.359,4.541,4.766,4.997,5.202,5.382,5.536,5.656,5.731,5.788,5.844,
  5.895,5.947,6.015,6.123,6.239,6.367,6.478,6.569,6.673,6.812,6.946,
  7.048,7.119,7.19,7.276,7.367,7.484,7.635,7.814,8.036,8.261,8.53,8.829,
  9.186,9.669,10.15,10.61,11.036,11.48,11.891,12.262,12.597,12.91,13.155,13.357,13.469,13.5];
// Ten-direction Samantabhadra has ten actual heads, but the upper ones
// never need the tessellation density of the primary portrait.
// More samples where light turns sharply at the nostril and eyelid. The
// silhouette remains lightly sampled until the visitor approaches.
const portraitRows=[];
for(const [i,y] of nearRows.entries()){
  const p=nearRows[i-1];
  if(i&&(y>1.6&&y<4.41||y>5.43&&y<8.27||y>11.9))portraitRows.push(.5*(y+p));
  portraitRows.push(y);
}
const levels=[
  {cols:10,rows:[0,.98,2.54,4.13,5.94,8.27,10.64,12.66,13.5],ear:0,mark:0},
  {cols:14,rows:[0,.73,1.86,2.56,3.52,4.09,5.76,6.13,7.31,9.35,11.49,12.84,13.5],ear:5,mark:0},
  {cols:62,rows:[0,.085,.24,.454,.74,1.021,1.32,1.69,1.844,2.01,2.16,2.286,2.36,2.47,2.56,2.68,3.05,3.32,3.54,3.624,3.71,
    3.82,3.96,4.079,4.21,4.63,5.13,5.42,5.61,5.681,5.733,5.788,5.844,5.902,5.94,6.06,6.21,6.38,6.61,6.93,7.05,7.19,7.27,7.42,7.79,8.11,
    8.52,9.04,9.59,10.31,11.13,11.82,12.45,12.98,13.36,13.5],ear:9,mark:9},
  {cols:224,rows:portraitRows,ear:48,mark:38}
];
const lamp=new Color(0xffdf96),bronze=new Color(metal.skin);
// Nine of the ten faces use the same local relief at different scales and
// angles. Reuse that relief before posing each instance, with no extra
// material or object. A fourth zero component denotes an unsampled point.
const auxiliaryTemplates=new Map();

function carveHead(kind,lod,options){
  const {
    x=0,y=79.72,z=.66,scale=1,bow=[.139,.101,.136,.039][kind],
    yaw=[-.048,.049,.028,-.061][kind],roll=0
  }=options;
  const portrait=studyPortrait(kind,options.reference);
  const skin=options.skin==null?bronze:new Color(options.skin);
  const pigment=options.lipPigment??[.213,.126,.163,.711][kind];
  const {align,relief,width,lower}=portrait;
  const a=cos(bow),b=sin(bow),c=cos(yaw),d=sin(yaw),e=cos(roll),f=sin(roll);
  const {rows,cols:n}=levels[lod+1];
  const ringAt=h=>{
    const section=cranialSection(kind,h,meridian(h));
    return [h,width(h,section[1]),section[2],section[3]];
  };
  const sections=rows.map(ringAt);
  let cache;
  if(kind===1&&lod<2){
    cache=auxiliaryTemplates.get(lod);
    if(!cache){
      cache=new Float64Array((n+1)*rows.length*4);
      auxiliaryTemplates.set(lod,cache);
    }
  }
  const angles=Array.from({length:n+1},(_,i)=>{
    const u=TAU*(i/n-.5);
    const t=u-(lod>0?.596:.292)*sin(u)-(lod===2?.049:0)*sin(2*u);
    return {s:sin(t),c:cos(t)};
  });
  // The head's world-space upper point is a datum for a shaven figure.
  // Measure it after bow and roll so its height is independent of LOD.
  let cap=0;
  if(kind===2)for(let j=rows.length-1;j>=0&&rows[j]>10;j--){
    const [h,r,l,v]=sections[j];
    for(const dir of angles)cap=max(cap,e*(h*a-(v+l*dir.c)*b)+f*r*dir.s);
  }
  const base=y+(kind===2?(13.5-cap)*scale:0);
  function pose(X,H,D){
    // The reusable template is unposed. Carve each head here so the eyes,
    // brow mark and the actual skin all follow the same local contour.
    if(options.adjust)[X,H,D]=options.adjust(X,H,D);
    const u=X*e-(H*a-D*b)*f,v=X*f+(H*a-D*b)*e,w=H*b+D*a;
    return [x+scale*(u*c+w*d),base+scale*v,z+scale*(w*c-u*d)];
  }
  const out={depth:0,value:1,lips:0,tool:0},tone=new Color();
  function surface(i,j){
    const offset=4*(i*(n+1)+j);
    if(cache&&cache[offset+3]){
      tone.copy(skin).multiplyScalar(cache[offset+3]);
      return pose(cache[offset],cache[offset+1],cache[offset+2]);
    }
    const {s,c}=angles[j];
    const level=rows[i];
    const section=sections[i];
    const front=S(c,.026,.559);
    const h=lod<=0||level<=.55||level>=10.41||front===0?level:L(level,align(level,abs(s*section[1])),front);
    const [,r,l,v]=level===h?section:ringAt(h);
    const u=s*r;
    if(lod<=0){
      // Coarse, anti-aliased planes for portraits only a few pixels high.
      out.depth=1.56*G(u,0,.858)*G(h,4.17,1.54)+.28*G(u,0,1.64)*G(h,2.46,.63);
      out.value=1-.23*G(abs(u),2.31,1.37)*G(h,5.92,.58);
    }else if(front>.001&&h>.31&&h<10.5)relief(abs(u),h,out);
    else {out.value=1;out.depth=out.tool=out.lips=0}
    const body=v+l*c+out.depth*front;
    const D=lod<=0||front===0?body:fitSurface(kind,abs(u),h,c,body)+out.tool*front;
    const finalH=lower(h,c);
    const occlusion=(.531+.469*S(h,.041,1.879))*(1-.219*G(h,9.61,.913)*(kind===2?0:1));
    const gain=occlusion*L(1,out.value,front);
    if(cache){
      cache[offset]=u;cache[offset+1]=finalH;cache[offset+2]=D;cache[offset+3]=gain;
    }
    tone.copy(skin).multiplyScalar(max(.059,gain));
    if(lod===2&&front>.01&&h<3.97&&h>1.086){
      const patina=front*out.lips*pigment;
      tone.g*=1-patina;tone.b*=1-.797*patina;
    }
    return pose(u,finalH,D);
  }
  // Expose placement on the true face plane for a forehead ornament.
  function face(X,h,pad=0){
    const [,r,l,v]=ringAt(h),s=clamp(X/r,-1,1);
    const c=sqrt(max(0,1-s*s));
    relief(abs(X),h,out);
    const body=v+c*l+S(c,.026,.559)*out.depth;
    return pose(X,lower(h,c),(lod>0?fitSurface(kind,abs(X),h,c,body)+out.tool*S(c,.026,.559):body)+pad);
  }
  return {pose,face,rows,n,surface,tone,portrait,centerY:pose(0,kind===2?6.53:6.23,0)[1]};
}


// The earlobes of the Jiuhua monk drop below the chin. The remaining
// three use a shorter lobe and leave room for separate ear ornaments.
const earSection=profile([
  [0,0,0,5.41,.237],[.006,.225,.197,5.42,.235],[.019,.37,.342,5.435,.231],[.055,.482,.47,5.461,.223],
  [.158,.523,.519,5.472,.148],[.361,.569,.496,5.391,-.022],
  [.611,.857,.577,5.357,-.315],[.821,.97,.584,5.344,-.329],
  [.939,.815,.514,5.372,-.277],[.981,.538,.388,5.43,-.218],[.995,.291,.216,5.445,-.209],[1,0,0,5.46,-.204]
]);
function ears(k,kind,n,pose){
  const color=new Color();
  const low=[-.508,.133,-2.103,1.56][kind];
  for(const sign of sides)k.sheet(n,n,(u,t)=>{
    const v=(1-cos(t*PI))*.5,cap=S(v,0,.06)*(1-S(v,.93,1));
    const a=TAU*(u-.5),x=sin(a),z=cos(a);
    const [,w,d,ox,oz]=earSection(v);
    const helix=G(x,.697,.177)*S(v,.076,.643);
    const bowl=G(x,.046,.602)*G(v,.706,.219);
    const ridge=G(x,.137+.21*sin(v*17),.192)*G(v,.66,.179);
    const rim=G(v,.926,.037)*G(x,0,.778);
    const lobe=kind===2?.636*G(v,.205,.286)-.054*G(v,.076,.079):.228*G(v,.618,.316);
    const X=ox+w*x*(kind===2?.945+.271*G(v,.173,.175):.946)-lobe-.127*G(v,.412,.217);
    const Z=oz+d*z+.418*lobe+cap*.223*x+cap*S(z,.19,.646)*
      (.266*helix-.566*bowl+.318*ridge+.276*rim+.121*G(x,-.291,.231)*G(v,.593,.07));
    color.copy(bronze).multiplyScalar(.902+.089*helix-.471*bowl+.136*ridge);
    return pose(sign*X,L(low,7.314,v),Z);
  },()=>color,sign<0);
}

function pearl(k,kind,n,face,cy){
  // Small sculpted urna with a recessed fillet. The white-metal centre
  // catches the sky, the shallow rim still reads in the shade.
  const r=[.221,.231,.321,.205][kind];
  const tone=new Color(),patina=new Color([0xffdf93,0x47191b,0xe8b05c,0x77362d][kind]);
  k.sheet(n,n>9?9:3,(u,v)=>{
    const a=TAU*u,dist=(1-v)*r;
    const offset=.013+.53*r*sin(v*1.574)**.66-.021*G(v,.111,.077);
    tone.copy(lamp).lerp(patina,S(v,.062,.322)).multiplyScalar(.465+.479*S(v,.025,.299));
    return face(dist*cos(a),cy+dist*sin(a),offset);
  },()=>tone);
}

// The pose transform is shared with the four independent headdress rigs.
// Local y=0 is the chin axis. Local y=13.5 is the crown of the skull.
export function sculptFace(k,kind,detail,options={}){
  const auxiliary=kind===1&&(Math.abs(options.yaw||0)>.1||options.scale<.8);
  const lod=options.lod??(detail?(auxiliary?1:2):(auxiliary?-1:0));
  const {ear,mark}=levels[lod+1];
  const {pose,face,rows,n,surface,tone,centerY,portrait}=carveHead(kind,lod,options);
  k.sheet(n,rows.length-1,(u,v,j,i)=>surface(i,j),()=>tone);
  if(lod>0)downcastEyes(k,face,portrait,kind,lod===2);
  if(ear&&options.ears!==false)ears(k,kind,ear,pose);
  if(mark&&options.urna!==false)pearl(k,kind,mark,face,portrait.urnaY);
  return {pose,face,centerY};
}

