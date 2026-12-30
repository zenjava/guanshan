// At the joins of the Emei portraits, one long ear and pendant fills
// each valley between faces. See the frontal section of the Klook photo
// at https://activity.eztravel.com.tw/detail/TKNKL-140610 and the
// oblique view at https://ph.trip.com/moments/poi-emei-mountain-91796/ .
import {cos,sin,TAU,PI,profile,smooth,stroke} from './gold-craft.js';
import {gold as c} from './puxian-craft.js';

// Parameter, lateral width, depth, radius for four faces and two faces.
// The upper pair is back to back, so its ear lies much closer to the axis.
const ear=profile([
  [0,.035,.04,6.91,4.12],[.046,.41,.49,7.06,4.21],
  [.14,.635,.728,7.48,4.43],[.24,.539,.771,7.63,4.56],
  [.43,.632,.829,7.67,4.67],[.64,.803,.939,7.76,4.74],
  [.82,.859,.98,7.78,4.78],[.93,.764,.81,7.76,4.77],
  [1,.031,.053,7.65,4.64]
]);

export function templeSeam(k,{s,y,N},a,detail){
  const sa=sin(a),ca=cos(a);
  const point=(x,h,z)=>[s*(x*ca+z*sa),y+s*h,s*(z*ca-x*sa)];
  const pin=(x,h,z,w,b,r,tone,n)=>k.oval(...point(x,h,z),s*w,s*b,s*r,tone,a,n);
  const quad=N===4;
  const r=quad?7.935:5.12;
  if(!detail){
    pin(0,4.61,r-.31,.69,3.25,.77,c.satin,5);
    return;
  }
  const surface=(u,v)=>{
    const [,w,d,r4,r2]=ear(v),a=TAU*(u-.5);
    const f=cos(a),x=sin(a),bowl=smooth(v,.643,.268);
    const rim=smooth(Math.abs(x),.732,.166);
    const crease=smooth(x,.262*cos(8.53*v),.275);
    const depth=(quad?r4:r2)+d*f+Math.max(0,f)*bowl*(.39*rim-.374+.226*crease);
    return point(w*x,1.19+6.94*v,depth);
  };
  k.sheet(16,15,surface,(u,v)=>v>.49&&v<.806&&Math.abs(u-.5)<.1?c.shaded:c.flesh);
  const wire=(curve,radius,n,color,sides=5)=>{
    const pts=Array.from({length:n+1},(_,i)=>curve(i/n));
    stroke(k,pts,radius*s,color,sides,n);
  };
  // Helix of the shared ear. The heavy clasp is cast through the lobe.
  wire(t=>surface(.5+.138*cos(t*PI*1.48),.577+.315*sin(t*PI*1.48)),.086,13,c.edge);
  pin(0,1.898,r-.015,.483,.563,.431,c.shaded,10);
  pin(0,1.934,r+.213,.334,.376,.346,c.highlight,9);
  const large=s>.8;
  if(large){
    // The round pendant hangs from a cast trefoil touching the lobe.
    // Both the stem and the ear remain visible beside the dropped chin.
    for(const j of [-1,0,1]){
      pin(j*.461,1.05+(j===0?.612:0),r+.189,.513,.514,.389,c.satin,11);
      pin(j*.461,1.05+(j===0?.612:0),r+.476,.341,.334,.189,c.edge,9);
    }
  }
  // Flare the pair of pendants towards the portraits. Each has a deep
  // rolled shank, a scalloped inner cup and a raised central drop.
  const yaw=.168*sin(2*a),ct=cos(yaw),st=sin(yaw);
  const enlargement=large?1.18:1;
  const place=(x,h,d)=>point(enlargement*(ct*x-st*d),enlargement*h-(large?1.489:0),r+st*x+ct*d);
  const pearl=(x,h,d,w,b,q,tone,n)=>k.oval(...place(x,h,d),w*s*enlargement,b*s*enlargement,q*s,tone,a-yaw,n);
  k.sheet(large?32:22,large?10:8,(u,v)=>{
    const t=TAU*u,q=TAU*v;
    const taper=.232-.079*cos(t)+.027*cos(8*t);
    const radius=taper*cos(q);
    return place((.864+radius)*sin(t),.745+(1.014+radius)*cos(t),
      .185+.08*(1-cos(t))+1.52*taper*sin(q));
  },(u,v)=>v>.37&&v<.609?c.shaded:v<.28?c.edge:c.satin,true);
  const cup=(u,v)=>{
    const t=TAU*u,q=v*PI;
    const l=.695*sin(q)*(1+.078*cos(t*8));
    const d=.272+.378*cos(q)+.174*sin(q)*cos(t*8);
    return place(l*sin(t),.749+l*1.163*cos(t),d);
  };
  k.sheet(large?32:24,7,cup,(u,v)=>v>.54?c.shaded:cos(8*TAU*u)>.24?c.edge:c.incised);
  for(let i=0;i<14;i++){
    const b=i*TAU/14;
    pearl(.803*sin(b),.748-.983*cos(b),.654,.157,.177,.173,c.edge,7);
  }
  pearl(0,.734,.57,.545,.663,.349,c.satin,large?16:9);
  pearl(0,.743,.872,.19,.229,.163,c.highlight,8);
  pearl(0,-.512,.308,.267,.361,.289,c.satin,8);
}
