import {Color,MathUtils} from 'three';
const {sin,cos,abs,max,min,PI,exp}=Math;
const {smoothstep:S,lerp}=MathUtils;
const C=n=>new Color(n),sand=0xddb376;
const hair=p=>1+.048*cos(p.x*319+p.y*576-p.z*407)+.043*sin(p.z*589+p.x*721-p.y*85);
const mix=(a,b,t,l,h)=>[a,b,S(t,l,h)];
const bell=(x,w)=>exp(-((x/w)**2));

// Cross-sections from the tail to the base of the neck. Both legs in a pair
// share these samples on the centre of the back and the linea alba.
const profile=[
  [-.879,.843,0,0],[-.854,.841,.117,.118],[-.797,.847,.204,.196],
  [-.699,.855,.244,.239],[-.55,.849,.269,.258],[-.382,.847,.245,.229],
  [-.236,.836,.233,.213],[-.105,.809,.263,.243],[.089,.782,.31,.291],
  [.25,.806,.34,.311],[.408,.83,.341,.287],[.569,.864,.319,.25],
  [.756,.932,.241,.201],[.899,.99,.129,.144]
];
function rib(x){
  let i=0;
  while(i<profile.length-2&&x>profile[i+1][0])i++;
  const from=profile[i],to=profile[i+1],left=profile[max(0,i-1)],right=profile[min(profile.length-1,i+2)];
  const d=to[0]-from[0],t=(x-from[0])/d;
  const field=k=>{
    const m=d*(to[k]-left[k])/(to[0]-left[0]),n=d*(right[k]-from[k])/(right[0]-from[0]);
    return lerp(from[k],to[k],t*t*(3-2*t))+t*(1-t)*(m*(1-t)-n*t);
  };
  return [field(1),field(2),field(3)];
}

// Parametric rings from the upper limb to the paw. The oval nearest the
// trunk is pitched high on the outside, low on the inside. The radii then
// narrow at the elbow, carpus and the backward-facing tarsal joint.
// [x, y, lateral centre, width, depth, lateral slope, fore-aft slope]
const back=[
  [-.557,.717,.177,.261,.117,.2,.018],[-.55,.674,.185,.249,.137,.157,.022],
  [-.536,.626,.194,.226,.137,.118,.03],[-.509,.58,.191,.197,.127,.087,.034],
  [-.475,.536,.189,.161,.113,.058,.035],[-.448,.498,.187,.132,.101,.027,.033],
  [-.448,.458,.184,.112,.089,.011,.004],[-.486,.424,.183,.096,.078,.006,-.029],
  [-.536,.386,.181,.078,.072,0,-.048],[-.613,.322,.177,.059,.058,0,-.041],
  [-.669,.27,.175,.051,.051,0,-.022],[-.689,.24,.175,.059,.051,0,0],
  [-.671,.203,.175,.047,.046,0,.016],[-.636,.158,.175,.044,.047,0,.024],
  [-.595,.101,.175,.052,.062,0,.023],[-.581,.069,.175,.056,.065,0,.009],
  [-.574,.05,.175,.036,.046,0,0]
];
const front=[
  [.508,.737,.17,.184,.131,.241,-.008],[.503,.68,.186,.177,.137,.196,-.014],
  [.492,.623,.196,.166,.135,.149,-.016],[.463,.569,.195,.141,.121,.094,-.021],
  [.416,.529,.19,.117,.102,.062,-.015],[.379,.498,.186,.108,.092,.031,-.008],
  [.37,.468,.183,.099,.087,.017,.006],[.391,.432,.178,.09,.078,.006,.018],
  [.42,.391,.176,.081,.071,0,.031],[.465,.313,.171,.067,.062,0,.032],
  [.502,.251,.171,.058,.056,0,.017],[.523,.209,.171,.057,.055,0,.008],
  [.531,.17,.171,.055,.054,0,.007],[.543,.14,.171,.056,.056,0,.01],
  [.564,.101,.171,.062,.063,0,.021],[.58,.069,.171,.061,.063,0,.007],
  [.59,.05,.171,.035,.041,0,0]
];
function coat(x,y,z,angle,bend){
  const light=bell(x+.316,.27);
  const muscle=.96+.059*sin(15*x+7*y+abs(z))+.058*cos(9*angle+16*y)*bend;
  const side=abs(z);
  const belly=(1-S(y,.474,.614))*(1-S(side,.042,.16))*(1-S(bend,.1,.82));
  return C(0xc89760).lerp(C(0x795031),.46*S(y,.857,1.12)+.138*light)
    .lerp(C(0xe7c18c),1-S(y,.117,.441)).lerp(C(0xf4d8b2),.479*belly)
    .multiplyScalar(muscle*hair({x,y,z}));
}

function legSurface(fore,s,ring){
  const x0=fore?.448:-.559;
  const before=fore?-.19:-.879,after=fore?.899:-.19;
  const rows=fore?front:back;
  return (u,t)=>{
    const a=2*PI*u*s,h=cos(a),w=sin(a),box=max(abs(h),abs(w));
    const innerX=x0+(fore?.236:.265)*h,innerA=1.835-w*1.211;
    if(t<=0){
      const outerX=x0+(h<0?x0-before:after-x0)*h/box;
      const x=lerp(innerX,outerX,-t/ring);
      const arc=lerp(innerA,(.5-.5*w/box)*PI,-t/ring);
      const [cy,ry,rz]=rib(x);
      const y=cy+ry*cos(arc),z=s*rz*sin(arc);
      return [x,y,z,coat(x,y,z,a,0)];
    }
    // Catmull-Rom over the tilted sections. The first control shape is the
    // open edge of the trunk, so upper-leg skin has no separate end cap.
    const [cy,ry,rz]=rib(innerX);
    const joint=[innerX,cy+ry*cos(innerA),rz*sin(innerA)];
    const at=i=>{
      if(i<1)return joint;
      const [x,y,z,rx,rz,dy,tilt]=rows[min(rows.length,i)-1];
      const muscle=1+.017*sin(3*a*s+i*.342)*bell(i-4,4);
      return [x+rx*h*muscle,y+w*dy+h*tilt,z+rz*w*muscle];
    };
    const i=Math.floor(t),p=t-i;
    const l=at(i-1),b=at(i),c=at(i+1),d=at(i+2);
    const value=k=>b[k]+.5*p*(c[k]-l[k]+p*(2*l[k]-5*b[k]+4*c[k]-d[k]+p*(3*(b[k]-c[k])+d[k]-l[k])));
    const x=value(0),y=value(1),z=s*value(2);
    return [x,y,z,coat(x,y,z,a*s,S(t,0,3))];
  };
}

function limb(g,spine,bind,s,fore){
  const key=(fore?'1:':'-1:')+s,x=fore?.52:-.562,z=(fore?.171:.175)*s;
  const knee=fore?.375:-.409,h=fore?.514:.484;
  const wrist=fore?.523:-.689,w=fore?.209:.24;
  const toe=fore?.565:-.593;
  const leg=g.joint('leg'+key,spine,x,fore?.879:.893,z);
  leg.userData.bindX=x;
  leg.userData.bindY=fore?.879:.893;
  const shin=g.joint('shin'+key,leg,knee,h,z);
  const heel=g.joint('heel'+key,shin,wrist,w,z);
  const paw=g.joint('foot'+key,heel,toe,.097,z);
  const ring=6,sections=ring+back.length;
  const surface=legSurface(fore,s,ring);
  const skinWeights=(u,v,point)=>{
    const t=v*sections-ring;
    if(t<=0)return bind(0,point);
    // Pull the front and inner sides along before the top of the haunch.
    const outside=sin(2*PI*u*s),f=t-.73*outside;
    if(t<5.5){
      const upper=bind(0,point)[fore?1:0];
      const amount=S(t,.091,5.2+.23*outside);
      return [upper,leg,amount];
    }
    if(t<9)return mix(leg,shin,f,5.85,8.85);
    if(t<14)return mix(shin,heel,t,10.23,13.79);
    return mix(heel,paw,t,14.062,16.58);
  };
  g.patch(32,2*sections,skinWeights,(u,v)=>surface(u,v*sections-ring),
    {wrap:true,join:true,vertical:true,finish:[1,.177,.74,.00046]});
  g.loft([[toe-.058,.076,z,.014,.014],[toe-.023,.073,z,.06,.074],
    [toe+.05,.063,z,.059,.092],[toe+.122,.046,z,.039,.072],[toe+.149,.032,z,.011,.04]],
    paw,(t,a,b,p)=>C(sand).lerp(C(0x5b4232),1-S(a,-.9,-.39)).multiplyScalar(hair(p)),
    {seg:16,steps:3,hair:.006,fuzz:.35});
  for(let i=0;i<4;i++){
    const f=i-1.5,px=toe+.121-.013*f*f,pz=z+.0423*f;
    g.round(px,.044,pz,.059,.043,.0321,paw,(t,a)=>C(0xe1b67a).lerp(C(0xbc8855),.72*a*a),10);
    g.round(px-.006,.011,pz,.035,.011,.0214,paw,0x513d30,7);
    if(i<3)g.stroke([[px-.027,.078,pz+.021],[px+.029,.068,pz+.021],[px+.048,.046,pz+.021]],
      [.0006,.002,.00046],paw,0x926642,4);
  }
}

export function makeLionBody(g,spine,hip,chest){
  const trunk=(t,q)=>mix(hip,chest,q[0],-.292,.207);
  for(const s of [-1,1]){
    limb(g,spine,trunk,s,true);
    limb(g,spine,trunk,s,false);
  }
}
