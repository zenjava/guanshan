import * as T from 'three';
import { sculpt, sides, tau, smoothstep, lerp, clamp, v, knee, segment } from './ride-beast-mesh.js';
import { saddle } from './ride-beast-saddle.js';

// Gait silhouettes: Eadweard Muybridge, The Horse in Motion.
// https://www.loc.gov/pictures/item/2005684184/
// Bridle and racehorse proportions: https://www.towson.edu/magazine/fall-2022/sport-queens.html
const { abs, sin, cos, PI, pow, floor, sqrt, atan2 }=Math;
const bay=0x74381f, red=0x8d4222, flank=0x4c2418, muzzle=0x3d312f;
const leather=0x372019, gold=0xd3a15d, boot=0x301e19, cream=0xf6dfbd;
const taper=t=>.04+.96*pow(1-t, .65);
const zAxis=[0,0,1], up=[0,1,0];
const mix=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),t);
function coatTexture() {
  // Fine streaming guard hairs with a second layer of broken specular flecks.
  const n=256,pixels=new Uint8Array(n*n*4);
  let seed=2090113;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  for(let i=0;i<n*n;i++)pixels.set([216,216,216,255],i*4);
  for(let i=0;i<9200;i++) {
    const x=rand()*n,y=rand()*n,d=(rand()-.5)*.42,len=rand()*19+10,tone=(rand()-.49)*66;
    for(let j=0;j<len;j++) {
      const at=4*((floor(x+j*d)+n)%n+n*(floor(y+j)%n));
      const g=clamp(pixels[at]+tone*sin(PI*j/len),111,255);
      pixels[at]=pixels[at+1]=pixels[at+2]=g;
    }
  }
  const tex=new T.DataTexture(pixels,n,n);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.repeat.set(2.7,2.7);
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.magFilter=T.LinearFilter;
  tex.generateMipmaps=true;
  tex.needsUpdate=true;
  return tex;
}

function horseHead(kit,neck,head) {
  const { loft,oval,strand,ring,bone }=kit;
  const bind=(_x,y,z)=>[neck,head,smoothstep(z+.8*y,2.38,2.62)];
  loft(bind,bay,[
    [0,1.957,.875,.002,.002],[0,1.946,.927,.097,.132],[0,1.92,1.005,.134,.157],
    [0,1.884,1.092,.135,.174],[0,1.831,1.155,.124,.16],[0,1.765,1.215,.099,.129],
    [0,1.692,1.28,.082,.098],[0,1.632,1.327,.093,.087],[0,1.591,1.37,.097,.093],
    [0,1.547,1.405,.08,.071],[0,1.526,1.422,.042,.044],[0,1.515,1.425,.001,.001]
  ],{n:34,section(p,t,u,x,f){
    const cheek=Math.exp(-((t-.265)**2)/.019)*smoothstep(-f,-.224,.882);
    p.y-=.048*cheek;p.x*=1+.094*cheek;
    return 1-.256*cheek;
  },paint(p,t,u,x,f){
    const bright=mix(flank,red,.43+.39*f+.08*cos(14*p.y));
    const blaze=smoothstep(f,.855+.089*sin(13*t)+.039*sin(31*t),.998)*smoothstep(t,.145,.28)*(1-smoothstep(t,.62,.86));
    return bright.lerp(new T.Color(muzzle),smoothstep(t,.52,.81)).lerp(new T.Color(cream),blaze);
  }});
  loft(head,muzzle,[
    [0,1.672,1.18,.021,.021],[0,1.629,1.221,.071,.062],[0,1.568,1.282,.075,.059],
    [0,1.519,1.341,.07,.047],[0,1.496,1.369,.049,.034],[0,1.494,1.386,.004,.004]
  ],{paint:(p,t)=>mix(flank,muzzle,smoothstep(t,0,.469))});
  const ears=[];
  const reins=bone('Reins',0,1.85,.45,neck.parent);
  for(const side of sides) {
    const s=side;
    const ear=bone('Ear',s*.074,2.027,1.008,head);
    ears.push(ear);
    loft(ear,boot,[
      [s*.064,2.007,.99,.042,.056],[s*.076,2.065,.996,.044,.042],
      [s*.089,2.119,1.006,.043,.034],[s*.105,2.166,1.023,.028,.017],[s*.119,2.2,1.037,.002,.002]
    ],{axis:up,n:15,section(p,t,u,x,f){if(f<0)p.z-=.029*f*f*sin(PI*t);return 1},
      paint(p,t,u,x,f){return f<-.5&&t>.1&&t<.86?0x896050:boot}});
    const arc=[[s*.126,1.911,1.126],[s*.141,1.916,1.155],[s*.116,1.894,1.193]];
    oval(head,0x382119,[s*.113,1.898,1.158],[.025,.021,.037],1);
    oval(head,0x291a10,[s*.127,1.899,1.157],[.014,.016,.024],2);
    oval(head,0x100e0d,[s*.138,1.9,1.159],[.004,.006,.015],1);
    oval(head,0xd7dccb,[s*.1415,1.905,1.17],[.002,.0025,.003],1,6,4);
    strand(head,flank,arc.map(([x,y,z])=>[x,y+.01,z]),.011,{mat:0,shape:t=>.3+.7*sin(t*PI)});
    strand(head,0x241413,arc,.004,{shape:t=>.5+.5*sin(t*PI)});
    strand(head,0x3e1d15,[[s*.126,1.911,1.123],[s*.139,1.885,1.153],
      [s*.123,1.886,1.186],[s*.108,1.871,1.206]],.005,{shape:t=>.2+.8*sin(t*PI)});
    // Flared nostrils, soft lip and the bit at the corner of the mouth.
    oval(head,0x171412,[s*.069,1.585,1.435],[.018,.023,.026],1);
    strand(head,0x392c2a,[[s*.081,1.559,1.436],[s*.086,1.593,1.409],[s*.069,1.614,1.432],[s*.049,1.587,1.455]],.009);
    strand(head,0x281616,[[s*.076,1.571,1.294],[s*.077,1.527,1.338],[s*.049,1.5,1.386],[0,1.494,1.398]],.005);
    ring(head,gold,[s*.1,1.558,1.306],.039,.0055);
    const cheek=[[s*.071,2.057,1.004],[s*.124,1.979,1.05],[s*.136,1.852,1.095],[s*.108,1.693,1.2],[s*.096,1.58,1.308]];
    strand(head,leather,cheek,.014,{depth:.008});
    strand(head,gold,cheek.map(([x,y,z])=>[x+s*.008,y,z+.007]),.002,{mat:2});
    for(const [x,y,z] of cheek.slice(1,4))oval(head,gold,[x+s*.01,y,z],[.006,.008,.008],2,7,5);
    strand(head,leather,[[s*.072,2.051,1.01],[s*.119,2.008,1.111],[s*.062,2.018,1.183],[0,2.025,1.2]],.011);
    strand(head,leather,[[s*.087,1.635,1.245],[s*.092,1.683,1.303],[s*.062,1.734,1.339],[0,1.745,1.353]],.013);
    // Reins share the deformation of the moving jaw and withers.
    strand((x,y,z)=>[reins,head,smoothstep(z,.52,1.27)],leather,
      [[s*.18,1.85,.45],[s*.236,1.717,.682],[s*.201,1.607,.91],[s*.16,1.549,1.146],[s*.119,1.566,1.31]],.0075);
  }
  for(let i=0;i<11;i++) {
    const s=(i-5)*.009;
    strand(head,i%3?0x251815:0x51352a,[[s,2.052,.997],[s+.004,2.07,1.082],
      [s-.011,2.021,1.167],[s-.025,1.985+.025*cos(i),1.24]],.011,{shape:taper,n:5});
  }
  return {ears,reins};
}

function body(kit,spine,neck,head) {
  const {loft,strand,bone}=kit;
  // Deep barrel, high withers, hollow below the saddle, grooved croup.
  loft(spine,bay,[
    [0,1.203,-1.076,.003,.003],[0,1.207,-1.052,.098,.133],[0,1.224,-.99,.219,.219],
    [0,1.249,-.895,.287,.267],[0,1.248,-.774,.306,.302],[0,1.236,-.63,.301,.321],
    [0,1.224,-.5,.295,.306],[0,1.184,-.365,.313,.325],[0,1.149,-.189,.341,.333],
    [0,1.13,-.024,.345,.354],[0,1.132,.174,.335,.364],[0,1.147,.34,.304,.385],
    [0,1.181,.501,.277,.383],[0,1.201,.628,.264,.35],[0,1.21,.744,.238,.298],
    [0,1.223,.833,.162,.225],[0,1.24,.897,.09,.114],[0,1.253,.909,.002,.002]
  ],{axis:zAxis,n:36,section(p,t,u,s,f){
    p.y-=.021*pow(abs(f),9)*smoothstep(-p.z,.395,.69);
    p.x*=1+.047*f-.04*sin(5.2*p.z)*pow(abs(s),4);
    return .893+.174*f+.035*cos(29*p.z+.5*f)*pow(abs(s),7);
  },paint(p,t,u,s,f){return mix(flank,red,.49+.27*f+.21*sin(8*t+.9*f))}});
  const lower=(x,y,z)=>[spine,neck,smoothstep(y+.19*z,1.341,1.561)];
  loft(lower,bay,[
    [0,1.165,.521,.108,.219],[0,1.258,.569,.202,.306],[0,1.37,.604,.21,.307],
    [0,1.477,.632,.194,.289],[0,1.588,.674,.17,.269],[0,1.689,.729,.141,.229],
    [0,1.771,.795,.123,.195],[0,1.845,.86,.114,.169],[0,1.92,.936,.095,.134],
    [0,1.965,.999,.064,.071],[0,1.989,1.035,.012,.011]
  ],{axis:up,n:26,section(p,t,u,x,f){
    const tendon=Math.exp(-((f+.541-.6*t)**2)/.051)*sin(t*PI);
    p.x*=1+.081*tendon;
    return .87+.12*tendon+.097*cos(6*t+f*4);
  },paint(p,t,u,x,f){return mix(flank,red,.44+.23*f+.18*cos(8*t-2*f))}});
  // The mane follows the dorsal edge of the neck. A few flyaways lift
  // independently of the thicker locks as the horse gains speed.
  const mane=bone('Mane',0,1.814,.65,neck);
  const crest=[[0,1.515,.343],[0,1.612,.404],[0,1.757,.553],[0,1.866,.704],[0,1.964,.838],[0,2.058,.987]];
  strand(lower,0x241916,crest,.049,{depth:.028,steps:24});
  const curve=new T.CatmullRomCurve3(crest.map(p=>v(...p)));
  for(let i=0;i<51;i++) {
    const t=i/51, p=curve.getPoint(t),s=i%4?1:-1;
    const w=.221-.111*t,fall=.188+.049*cos(i*10.31);
    const tuft=(x,y,z)=>[neck,mane,smoothstep(abs(x),.043,.141)];
    strand(tuft,[0x291816,0x1e1614,0x493129,0x39231a][i%4],[
      [0,p.y-.019,p.z+.021],[s*.034,p.y+.023,p.z-.018],
      [s*w*.696,p.y-.036,p.z-.046],[s*w*.882,p.y-.11,p.z-.053],
      [s*w,p.y-fall,p.z-.091+.017*sin(i)]],
      .017,{depth:.019,shape:taper,n:5,shade:t=>.623+.358*t});
  }
  const tail=bone('Dock',0,1.357,-1.003,spine);
  const hairs=bone('Tail',0,.806,-1.238,tail);
  for(let i=0;i<34;i++) {
    const a=tau*i/34, x=cos(a), z=sin(a), end=.191+.107*cos(i*4);
    strand((x,y,z)=>[tail,hairs,1-smoothstep(y,.53,1.02)],
      [0x271b18,0x362420,0x171413,0x47312a,0x201817][i%5],
      [[.023*x,1.371,-.959],[.056*x,1.326,-1.086+.049*z],
       [.078*x,1.204,-1.163+.066*z],[.081*x,.886,-1.224+.074*z],
       [.106*x,.579,-1.257+.076*z],[.092*x+.045*cos(7*a),end,-1.313+.118*z]],
      .025,{n:5,steps:12,shape:t=>.03+.97*(1-smoothstep(t,.48,1)),shade:t=>.88+.14*sin(13*t+i)});
  }
  return {mane,tail,hairs,...horseHead(kit,neck,head)};
}


function limb(kit,spine,front,s,idx) {
  const {bone,loft,oval}=kit;
  const x=s*.193;
  const joints=front?
    [[1.288,.734],[.927,.611],[.535,.746],[.186,.728],[0,.78]]:
    [[1.267,-.702],[.877,-.514],[.546,-.846],[.186,-.832],[0,-.78]];
  const names=front?['Shoulder','Elbow','Carpus','Fetlock','Hoof']:['Hip','Stifle','Hock','Fetlock','Hoof'];
  const [a,b,c,d,e]=joints.map(([y,z],i)=>bone(names[i],x,y,z));
  const [A,B,C,D,E]=[a,b,c,d,e].map(j=>j.userData.home);
  [a,b,c,d].forEach((bone,j)=>{
    bone.userData.rest=[B,C,D,E][j].clone().sub(bone.userData.home).normalize();
    bone.userData.direction=v();
  });
  const upper=A.distanceTo(B), lower=B.distanceTo(C), cannon=C.distanceTo(D);
  const anchor=A.clone().sub(spine.userData.home);
  const highBind=(_,y)=>y>1.06?[a,spine,smoothstep(y,1.06,1.39)]:
    y>.71?[b,a,smoothstep(y,.823,.997)]:y>.345?[c,b,smoothstep(y,.458,.618)]:
    [d,c,smoothstep(y,.133,.236)];
  const rear=!front;
  const sock=idx===1?.264:idx===2?.338:.093;
  // Inside/outside muscle contours, tendons behind the cannon bone,
  // narrow pastern and a dark, bevelled hoof with a projecting toe.
  const rows=[
    [.081,.044,.043,E.z-.014],[.111,.04,.043,E.z-.024],[.147,.036,.035,E.z-.042],
    [.178,.042,.052,D.z],[.206,.047,.052,D.z],[.227,.039,.041,D.z],
    [.269,.031,.04,D.z+.19*(C.z-D.z)],[.31,.029,.042,D.z+.33*(C.z-D.z)],
    [.36,.03,.043,D.z+.493*(C.z-D.z)],[.427,.036,.045,D.z+.668*(C.z-D.z)],
    [.483,.042,.05,C.z],[C.y-.014,.05,.068,C.z-.003],[C.y+.03,.049,.069,C.z],
    [C.y+.066,.055,.075,C.z+(front?-.014:.026)],
    [.646,.059,front?.079:.087,C.z+(front?-.04:.084)],
    [.698,.067,front?.092:.124,C.z+(front?-.064:.136)],
    [.759,.074,front?.106:.154,C.z+(front?-.091:.199)],
    [.807,.078,front?.106:.168,C.z+(front?-.112:.256)],
    [B.y,.086,front?.13:.174,B.z+(front?0:-.011)],
    [.959,.095,front?.147:.211,front?.621:-.55],
    [1.015,.101,front?.151:.249,front?.636:-.593],
    [1.092,.103,front?.167:.266,front?.649:-.665],
    [1.173,.101,front?.174:.258,front?.661:-.705],
    [1.259,.093,front?.171:.239,front?.664:-.716],
    [1.324,.084,front?.146:.213,front?.649:-.725],
    [1.394,.063,.158,front?.628:-.745],
    [1.456,.007,.054,front?.58:-.776]
  ].map(([y,w,depth,z])=>[x*(1+(rear?.132:0)*smoothstep(y,.865,1.122)-.475*smoothstep(y,1.273,1.456)),y,z,w,depth]);
  loft(highBind,flank,rows,{axis:up,n:20,section(p,t,u,s,f){
    p.x+=sin(3*tau*u+t*8)*.0022;
    const band=smoothstep(p.y,.821,1.115);
    p.x+=s*.006*sin(5.19*f+t*8)*band;
    return .911+.063*f+.064*cos(u*tau*3+.6*t)+.063*band*sin(f*7.88+t*5);
  },paint(p,t,u,s,f){
    const sockLine=sock+.016*cos(u*tau*2+.5*idx);
    const base=mix(boot,bay,smoothstep(p.y,.428,1.019));
    const bodyShade=mix(flank,red,.49+.27*(p.y-1.14)/.37+.21*sin(8*(p.z+1)/2));
    return base.lerp(bodyShade,smoothstep(p.y,.986,1.22)).lerp(new T.Color(cream),1-smoothstep(p.y,sockLine-.016,sockLine+.032));
  }});
  loft(e,0x504139,[
    [x,.003,E.z,.001,.001],[x,.004,E.z+.003,.061,.084],[x,.013,E.z+.004,.068,.089],
    [x,.039,E.z,.064,.081],[x,.069,E.z-.007,.059,.069],[x,.086,E.z-.013,.052,.056],
    [x,.092,E.z-.016,.041,.041]
  ],{n:18,axis:up,mat:1,section(p,t,u,s,f){p.z-=.004*f*f;return .7+.17*t+.07*cos(u*tau*8)}});
  oval(e,sock>.12?cream:boot,[x,.085,E.z-.015],[.053,.023,.059],0,12,6);
  const hip=v(), joint=v(), bend=v(), ankle=v(), hoof=v(), axis=v(),straight=v();
  return function step(phase,delay,amount,stride,contact,canter,trot,suspension,pivot) {
    // Four-beat walk, diagonally paired trot, then a leading forefoot
    // at canter. Stance travels backwards by exactly the ground distance.
    let p=phase-delay;p-=floor(p);
    const air=clamp((p-contact)/(1-contact),0,1);
    const sweep=(p<contact?.5-p/contact:smoothstep(air,0,1)-.5)*stride*contact*amount;
    const travel=sweep*(1-abs(pivot)-pivot*s*.23);
    const curl=sin(PI*air)*amount;
    const lift=(front?.147:.131)+.096*trot+.139*canter;
    const pitch=curl*((front?.71:.67)+.24*canter)*(.82+.46*sin(tau*air));
    hoof.set(x+sweep*pivot*(front?.4:-.4),suspension+lift*curl,E.z+travel);
    hip.copy(anchor).applyQuaternion(spine.quaternion).add(spine.position);
    const dy=D.y*cos(pitch)-(D.z-E.z)*sin(pitch);
    const dz=D.y*sin(pitch)+(D.z-E.z)*cos(pitch);
    const reach=upper+lower+cannon-.009;
    const span=sqrt(Math.max(.01,reach*reach-(hip.y-hoof.y-dy)**2));
    hoof.z=clamp(hoof.z,hip.z-span-dz,hip.z+span-dz);
    ankle.set(hoof.x,hoof.y+dy,hoof.z+dz);
    const angle=atan2(C.z-D.z,C.y-D.y)+curl*(front?.81:-.77)-travel*.55;
    bend.set((hip.x+ankle.x)*.5,ankle.y+cannon*cos(angle),ankle.z+cannon*sin(angle));
    // Align the distal segment with the hip on full extension. This
    // avoids stretching a locked knee when the stride spans a hillside.
    if(bend.distanceTo(hip)>upper+lower-.012) {
      axis.subVectors(hip,ankle).normalize();
      straight.copy(ankle).addScaledVector(axis,cannon);
      const ratio=clamp((bend.distanceTo(hip)-upper-lower+.012)/
        Math.max(.001,bend.distanceTo(hip)-straight.distanceTo(hip)),0,1);
      bend.lerp(straight,ratio);
      axis.subVectors(bend,ankle).normalize();
      bend.copy(ankle).addScaledVector(axis,cannon);
    }
    knee(joint,hip,bend,upper,lower,front?-1:1);
    segment(a,hip,joint);segment(b,joint,bend);segment(c,bend,ankle);segment(d,ankle,hoof);
    e.position.copy(hoof);e.rotation.set(pitch,pivot*.21*curl,0);
    return hoof;
  };
}

export function createRideModel() {
  const kit=sculpt('赤骥');
  const spine=kit.bone('Barrel',0,1.157,0);
  const neck=kit.bone('Cervical',0,1.348,.54,spine);
  const head=kit.bone('Poll',0,1.884,.92,neck);
  const {tail,hairs,mane,ears,reins}=body(kit,spine,neck,head);
  const legs=[limb(kit,spine,true,1,0),limb(kit,spine,true,-1,1),
    limb(kit,spine,false,1,2),limb(kit,spine,false,-1,3)];
  const mounted=saddle(kit,spine,1.55,0);
  const mountPoints=mounted.seat.children.length;
  // Interpolate the right hind foot through 1.0 rather than backwards
  // across most of a cycle as a walk develops into a diagonal trot.
  const walk=[0,.5,.25,.75], pairs=[0,.5,.5,1],run=[.069,.214,.588,.727];
  kit.finish({map:coatTexture(),roughness:.654});
  let phase=0,amplitude=0,velocity=0,lastState;
  function update(dt,state) {
    const t=state.time, steer=state.steer, speed=state.speed;
    // In the carousel the reins rest on the pommel. Attaching the rider
    // restores their original bind position in his hands.
    const draped=mounted.seat.children.length===mountPoints;
    reins.position.copy(reins.userData.home).sub(spine.userData.home);
    if(draped)reins.position.set(0,.435,.317);
    if (state!==lastState) {
      lastState=state;
      amplitude=0;velocity=abs(speed);phase=0;
    }
    const pivot=steer*(1-smoothstep(abs(speed),.08,1.14));
    const cadence=speed+1.19*abs(pivot);
    velocity=lerp(velocity,abs(speed),1-Math.exp(-dt*8));
    amplitude=lerp(amplitude,smoothstep(abs(speed)+1.19*abs(pivot),.02,1.48),1-Math.exp(-dt*11));
    const trot=smoothstep(velocity,1.9,3.6), canter=smoothstep(velocity,4.65,7.5);
    const stride=clamp(1.254+.338*velocity,1.3,7.54);
    const contact=lerp(lerp(.622,.393,trot),clamp(1.38/stride,.153,.319),canter);
    phase+=dt*cadence/stride;
    phase-=floor(phase);
    const cycle=tau*phase;
    const sway=sin(cycle)*amplitude, noStride=1-amplitude;
    const nod=lerp(.038*cos(cycle*2+.46),.078*sin(cycle+.3),canter)*amplitude;
    const bounce=lerp(-(.024+.031*trot)*sin(cycle*2),.076*cos(cycle-.19),canter);
    spine.position.y=1.157+.008*sin(t*1.89)+bounce*amplitude;
    spine.rotation.set(nod,.018*sway,.022*sway+.018*steer);
    state.stridePhase=phase;
    state.stance=contact;
    const contacts=state.contacts??=[0,0,0,0];
    const feet=state.feet??=[];
    for(let i=0;i<4;i++) {
      contacts[i]=lerp(lerp(walk[i],pairs[i],trot),run[i],canter)%1;
      feet[i]=legs[i](phase,contacts[i],amplitude,stride,contact,canter,trot,clamp(state.suspension?.[i]??0,-.145,.21),pivot);
    }
    neck.rotation.set(-.022*sin(t*1.71)+nod*.27+canter*.107,steer*.129+.033*sin(t*1.21)*noStride,-.016*sway);
    head.rotation.set(.022*cos(t*2.034)+.051*sway-.27*nod,steer*.102+.032*sin(t*.93),-.049*steer);
    ears[0].rotation.z=.069+.194*pow(Math.max(0,cos(2.09*t)),15);
    ears[1].rotation.z=-.081-.209*pow(Math.max(0,cos(1.4*t+2)),9);
    for(let i=0;i<2;i++)ears[i].rotation.x=-.065-.29*canter-.248*pow(Math.max(0,cos(2.47*t+i*3)),22);
    mane.rotation.x=.028*cos(9*t)+.18*canter;
    mane.rotation.z=-.031*sin(8*t);
    const swish=pow(Math.max(0,cos(t*1.057)),9)*sin(9.2*t);
    tail.rotation.set(.03+.439*canter+.04*sin(7*t),-.19*steer,.118*sin(t*2.1)+.231*swish+.162*sway);
    hairs.rotation.set(-.096+.159*cos(t*4.12),-.087*sin(t*2.7),.121*sin(t*1.8)+.39*swish);
  }
  return {...mounted,update};
}
