import {Color,MathUtils} from 'three';
const {sin,cos,atan2,abs,hypot,max,min,PI,sqrt,exp}=Math;
const {smoothstep:S,lerp}=MathUtils;
const C=hex=>new Color(hex);
const sides=[-1,1],ivory=0xffecc5;
const grain=p=>.966+.064*cos(p.x*532+p.y*403+p.z*722)+.048*sin(p.y*970-p.z*583);
const skin=(tone,p)=>C(tone).multiplyScalar(grain(p));
const bell=(x,w)=>exp(-((x/w)**2));

// Horizontal measurements from crown to lip: height, midline of the
// forehead/bridge, occiput and half width. Keep the eyelid, socket and
// whisker roots in this same coordinate system even when turning.
const profile=[
  [1.305,1.091,1.036,.018],[1.276,1.187,.941,.151],[1.243,1.254,.89,.204],
  [1.198,1.311,.86,.234],[1.157,1.351,.852,.242],[1.118,1.359,.853,.244],
  [1.079,1.364,.87,.24],[1.036,1.39,.876,.244],[.991,1.435,.903,.237],
  [.946,1.471,.934,.215],[.906,1.491,.962,.198],[.866,1.497,1.016,.181],
  [.832,1.491,1.074,.166],[.806,1.475,1.136,.149],[.788,1.452,1.212,.139],
  [.772,1.399,1.264,.104],[.763,1.358,1.319,.054]
];
function section(y){
  let k=0;
  while(k<profile.length-2&&profile[k+1][0]>y)k++;
  const a=profile[max(0,k-1)],b=profile[k],c=profile[k+1],d=profile[min(k+2,profile.length-1)];
  const t=min(1,max(0,(b[0]-y)/(b[0]-c[0])));
  const field=i=>b[i]+.5*t*(c[i]-a[i]+t*(2*a[i]-5*b[i]+4*c[i]-d[i]+t*(3*(b[i]-c[i])+d[i]-a[i])));
  return [field(1),field(2),field(3)];
}
function sculpt(y,z,[front,back,half],a){
  const side=abs(z),v=side-.095;
  const socket=.021*bell(v,.049)*bell(y-1.103-.18*v,.029);
  const brow=.011*bell(v,.064)*bell(y-1.147-.11*v,.024);
  const cheek=.025*bell(side-.161,.048)*bell(y-1.033,.052);
  const nose=.068*bell(y-.974,.096)*S(side,.038,.148);
  const pad=.038*bell(side-.073,.056)*bell(y-.853,.052);
  const cleft=.018*bell(side,.01)*bell(y-.835,.041);
  return lerp(back,front,.5+.5*a)+(brow-socket+cheek-nose+pad-cleft)*S(a,0,.76);
}
function faceAt(y,z,h=0){
  const row=section(y);
  return [sculpt(y,z,row,sqrt(max(0,1-(z/row[2])**2)))+h,y,z];
}
function pigment(x,y,side){
  const z=abs(side),v=z-.095;
  const aroundEye=hypot(v*.88,y-1.104-v*.194);
  const cheek=bell(z-.166,.076)*bell(y-.966,.061);
  const brow=bell(v,.055)*bell(y-1.145-.15*v,.024);
  const pad=(1-S(y-.065*z,.849,.931))*(1-S(z,.124,.19));
  const stripe=z-.061-(1.07-y)*.174;
  const central=1-S(z,.01,.064);
  const shade=S(x,1.05,1.23);
  return C(0xc59964).lerp(C(0x9b7147),.45+.27*cos(45*y+z*34))
    .lerp(C(0x63402b),central*.76*bell(y-.996,.157))
    .lerp(C(0xe8be80),.68*brow+.15*cheek)
    .lerp(C(0x502e1c),.94*(1-S(aroundEye,.024,.059)))
    .lerp(C(0x281e17),.883*bell(stripe,.018)*bell(y-1.047,.068))
    .lerp(C(0x443225),.64*bell(z,.015)*bell(y-1.208,.067))
    .lerp(C(0xf1c992),.42*cheek)
    .lerp(C(0xf4dcaf),pad)
    .lerp(C(0x32231d),bell(z,.007)*bell(y-.838,.042))
    .lerp(C(0x281b14),1-S(y+.026*bell(z-.064,.048),.795,.808))
    .multiplyScalar((.56+.5*shade)*(1+.05*sin(z*401+x*778+y*617)+.045*cos(y*349+z*287-x*672)));
}

function eye(g,head,s){
  const y=1.105,z=.095,r=.039;
  const lid=g.joint('eye'+s,head,faceAt(y,z)[0],y,z*s);
  // The outside canthus is higher. Avoid a floating sphere: only the
  // visible almond of the cornea reaches the air.
  const outline=(u,bottom)=>{
    const t=max(0,1-u*u);
    return .233*u+(bottom?-.607:.518)*t**.741+.074*sin(u*PI);
  };
  const at=(u,h,d)=>faceAt(y+r*h,s*(z+r*u),d);
  g.patch(32,16,lid,(i,j)=>{
    const u=(2*i-1)*s,h=lerp(outline(u,false),outline(u,true),j);
    const distance=hypot(u+.028,h-.027),theta=atan2(h,u+.028);
    const shine=.92+.147*sin(theta*33+sin(theta*14))+.112*cos(theta*17-distance*23);
    const tint=C(0xf4bf5b).lerp(C(0x8f4f22),S(h,-.35,.564)).multiplyScalar(shine)
      .lerp(C(0x562e14),S(distance,.31,.443))
      .lerp(C(0x15110a),max(1-S(distance,.176,.236),S(distance,.433,.512)));
    return [...at(u,h,.006+.0195*(1-S(distance,.08,1.12))),tint];
  },{finish:[0,.075,.19,0]});
  for(const bottom of [false,true]){
    const line=[],w=[];
    for(let i=0;i<=14;i++){
      const u=i/7-1,h=outline(u,bottom),d=hypot(u+.028,h-.027);
      line.push(at(u,h,.006+.0195*(1-S(d,.08,1.12))));
      w.push((.0029+.0008*cos(PI*u))*(bottom?.854:1.237));
    }
    g.stroke(line,w,lid,0x1e1512,6,{steps:1});
  }
  // A pale crescent under the eye and the tapering dark tear duct.
  g.patch(23,6,head,(i,j)=>{
    const u=(i*1.91-.931)*s,h=outline(u,true)-.097-(1-u*u)*.302*j;
    return [...at(u,h,.003+.003*sin(PI*j)),C(0x8b673e)
      .lerp(C(0xffebc2),sin(PI*j)**.6*(1-S(abs(u),.43,.97)))];
  });
  g.patch(8,12,head,(i,j)=>{
    const y=1.101-j*.096,u=s*(2*i-1);
    const z=.058+.007*j+.008*j*j+u*(.009-.005*j);
    const p=faceAt(y,s*z,.0014);
    return [...p,pigment(...p).lerp(C(0x291d12),(.94-.95*j*j)*(1-S(abs(u),.12,.963)))];
  });
  g.round(...at(-.147*s,.196,.025),.0032,.0033,.00318,lid,0xfffbdc,8);
  g.round(...at(.096*s,.274,.0243),.0013,.0012,.0011,lid,0xd5e7ed,6);
}

function ear(g,head,s){
  const j=g.joint('ear'+s,head,1.116,1.223,.175*s);
  g.loft([[1.106,1.198,.157*s,.034,.06],[1.12,1.246,.202*s,.04,.091],
    [1.099,1.296,.23*s,.041,.087],[1.091,1.34,.242*s,.033,.072],
    [1.078,1.369,.246*s,.018,.048],[1.069,1.383,.244*s,.002,.002]],
    j,(t,a,b,p)=>{
      const rim=max(S(abs(b),.65,.911),S(t,.573,.863));
      return a<0?C(0x4d3021).lerp(C(0xc9985a),rim).multiplyScalar(grain(p)):skin(0x291f17,p);
    },{seg:20,steps:3,hair:.009,fuzz:.76,twist:.184*s});
  for(let i=0;i<27;i++){
    const f=i/26;
    g.stroke([[1.142,1.249+.067*f,s*(.146+.036*f)],[1.153+.006*cos(i*4.3),1.251+.077*f,s*(.154+.023*f)],
      [1.145,1.267+.066*f+.013*sin(i),s*(.166+.038*f+.012*cos(i))]],[.00085,.00053,.00004],j,0xd0a664,4,{steps:1});
  }
}

function muzzle(g,head){
  const jaw=g.joint('jaw',head,1.155,.855);
  g.loft([[1.08,.84,0,.013,.017],[1.153,.802,0,.081,.124],[1.248,.772,0,.078,.137],
    [1.352,.756,0,.065,.143],[1.419,.763,0,.058,.117],[1.462,.78,0,.037,.061],[1.473,.789,0,.004,.01]],
    jaw,(t,a,b,p)=>skin(0xf2dbb4,p).lerp(C(0x281712),S(a,.322,.719)),
    {seg:22,steps:3,hair:.015,fuzz:.71});
  g.round(1.329,.799,0,.135,.026,.12,jaw,0x442322,16);
  g.round(1.344,.8,0,.092,.011,.09,jaw,0xa85f56,13);
  g.round(1.325,.826,0,.118,.031,.139,head,0x281413,14);
  for(const s of sides){
    g.stroke([[1.365,.82,.092*s],[1.383,.793,.083*s],[1.376,.736,.077*s]],
      [.017,.014,.0002],head,0xead6aa,8);
    g.stroke([[1.409,.775,.077*s],[1.423,.806,.071*s],[1.421,.838,.066*s]],
      [.014,.008,.0004],jaw,0xf6ddb2,7);
    // Sumac-coloured follicles sit directly on the surface. The vibrissae
    // bend forward at their roots, then sweep outwards and back.
    for(let i=0;i<4;i++)for(let j=0;j<6;j++){
      const d=sin(73*j+17*i),y=.892-.0137*i-.0043*j+.0027*d;
      const z=.147-.0145*j+.0041*(i%2)+.0024*d;
      const [x]=faceAt(y,z,.001),base=[x,y,s*z];
      g.round(...base,.00236,.00202,.00218,head,j===0?0x6b492e:0x503820,6);
      if((i+j)%3===0)continue;
      const end=.255+.013*j+.029*d;
      g.stroke([base,[x+.048,y+.018*d,s*(z+.045)],
        [x+.066-.013*i,y-.013*i+.046*d,s*(z+.115)],[x+.006*j-.039,y-.035-.014*i+.071*d,s*end]],
        [.00121,.00081,.00055,.000038],head,j%4?ivory:0xaa8761,4,{steps:2});
    }
  }
  for(let i=0;i<103;i++){
    const f=sin(i*2.674),z=f*.117,h=.743+.036*f*f+.013*sin(41*i);
    g.feather([[1.44-.083*f*f,h,z,.8],[1.43-.078*f*f,h-.033,z*1.04,.59],
      [1.416-.076*f*f,h-.056+.014*cos(i),z*1.069,.001]],
      [1,-.42,f],jaw,C(0xf4deba).multiplyScalar(.73+.16*cos(i)),i*.313,.0028);
  }
  // A short, wide butterfly-shaped nose with two recessed nares.
  const nose=g.joint('nose',head,1.466,.918);
  const plane=(u,v)=>{
    const l=abs(u),z=.077*u,top=.938-.016*l**1.44+.009*bell(l-.839,.19);
    const y=top-v*(.09-.068*l**.91)*sqrt(max(.0001,1-l**6));
    const pit=.015*bell(l-.73,.201)*bell(v-.519,.188);
    const h=.007+.023*(1-v**2)*(1-l**3)+.013*bell(l-.831,.167)*bell(v-.47,.375)-pit;
    return faceAt(y,z,h);
  };
  g.patch(44,13,nose,(i,j)=>{
    const u=2*i-1,l=abs(u);
    const shade=.88+.146*cos(u*218+sin(j*53)*4)*sin(j*88+cos(u*167));
    const center=bell(l,.487)*bell(j-.319,.436);
    return [...plane(u,j),C(0x20191a).lerp(C(0x8b5851),.689*center+.147*bell(j-.063,.11))
      .lerp(C(0x100f0e),bell(l-.692,.261)*bell(j-.541,.369)).multiplyScalar(shade)];
  },{finish:[0,.075,.41,0]});
  for(const s of sides){
    g.stroke([[.43,.764],[.53,.617],[.705,.47],[.837,.26],[.9,.133]]
      .map(([u,v])=>plane(s*u,v)),[.0014,.0067,.0087,.0054,.0007],nose,0x100d0b,8);
  }
  g.stroke([.861,.847,.828,.812,.8].map(y=>faceAt(y,0,.005)),[.006,.004,.003,.003,.0004],head,0x241a15,6);
}

export function makeLionFace(g,head){
  g.patch(96,58,head,(u,v)=>{
    const a=(2*u-1)*PI,y=1.305-.542*v,row=section(y),z=row[2]*sin(a);
    const x=sculpt(y,z,row,cos(a));
    const h=y+.013*bell(z,.046)*bell(y-.797,.032)*S(x,1.27,1.427);
    return [x,h,z,pigment(x,h,z)];
  },{wrap:true,finish:[1,.126,.667,.00034]});
  muzzle(g,head);
  for(const s of sides){eye(g,head,s);ear(g,head,s)}
}
