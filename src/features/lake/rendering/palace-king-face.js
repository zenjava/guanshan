import * as T from 'three';
import {metal,light,fiber,scaleSkin} from './palace-sculpt.js';

const {sin,cos,exp,abs,max,min,sqrt,PI}=Math,TAU=2*PI;
const gold=0xe5b461,brass=0xb97836,jade=0x74b4a6,cream=0xd6dfce;
const bell=(x,y,w,h)=>exp(-(x*x/(w*w)+y*y/(h*h)));
const section=(n,at)=>Array.from({length:n+1},(_,i)=>at(i/n));

// The cheek, brow, bridge and snout are a single continuous skin. Each line
// defines the height, skull half-width, depth, forward offset, muzzle reach
// and its effective half-width. Short steps are concentrated at the lips.
const sections=[
  [4.435,.21,.18,.049,0,.16],[4.55,.353,.235,.074,.034,.26],
  [4.651,.457,.303,.072,.093,.33],[4.717,.508,.326,.061,.238,.39],
  [4.767,.526,.343,.049,.452,.419],[4.814,.542,.356,.049,.511,.423],
  [4.875,.566,.386,.041,.509,.411],[4.955,.581,.4,.031,.485,.353],
  [5.046,.602,.427,.026,.283,.241],[5.129,.609,.437,.022,.153,.144],
  [5.226,.614,.45,.017,.089,.137],[5.326,.604,.455,.013,.041,.147],
  [5.447,.592,.444,.008,.014,.18],[5.567,.552,.41,0,0,.18],
  [5.716,.409,.301,-.032,0,.19],[5.86,.052,.117,-.053,0,.19],
];
function profile(y){
  let i=0;
  while(i<sections.length-2&&sections[i+1][0]<y)i++;
  const a=sections[max(0,i-1)],b=sections[i],c=sections[i+1],d=sections[min(sections.length-1,i+2)];
  const t=(y-b[0])/(c[0]-b[0]),q=t*t;
  const f=k=>b[k]+.5*((c[k]-a[k])*t+q*(2*a[k]-5*b[k]+4*c[k]-d[k]+
    t*(3*(b[k]-c[k])+d[k]-a[k])));
  return [f(1),f(2),f(3),f(4),f(5)];
}
function forward(x,y,cs,d,z,n,w){
  if(cs<0)return z+d*cs;
  const a=abs(x),dx=a-.184,dy=y-4.951;
  const muzzle=n*exp(-((a/w)**(2.7+1.2*min(1,max(0,(5.1-y)*7)))));
  const bridge=.023*bell(x,y-5.176,.061,.202)-.018*bell(a-.095,y-5.117,.034,.173);
  const orbital=.061*bell(a-.347,y-5.278-.178*(a-.35),.23,.06)
    -.021*bell(a-.295,y-5.151,.145,.081)+.048*bell(a-.397,y-5.023,.139,.083);
  const wing=.104*bell(dx,dy,.122,.075)-.037*bell(dx,dy-.16*dx,.063,.026)
    +.025*bell(x,y-4.905,.077,.082)-.014*bell(x,y-4.849,.019,.055);
  return z+d*cs+(muzzle+bridge+orbital+wing)*min(1,cs*2.7);
}
function mask(a,y,lift=0){
  const [w,d,z,n,r]=profile(y),x=w*sin(a);
  return [x+lift*sin(a),y,forward(x,y,cos(a),d,z,n,r)+lift*cos(a)];
}
function skin(x,y,lift=0){
  const [w,d,z,n,r]=profile(y);
  return [x,y,forward(x,y,sqrt(max(0,1-x*x/(w*w))),d,z,n,r)+lift];
}
function visage(head){
  const base=new T.Color(0x55998c),pale=new T.Color(0x9fc69d),deep=new T.Color(0x225e63);
  const tint=new T.Color();
  head.surface(()=>tint,66,44,(u,v)=>{
    const a=TAU*u-.572*sin(TAU*u),y=4.435+1.425*(v+.35/TAU*sin(TAU*v));
    const p=mask(a,y),x=abs(p[0]);
    tint.copy(base).lerp(pale,.66*bell(x,y-4.79,.401,.182)+.29*bell(x,y-5.248,.114,.19))
      .lerp(deep,min(.75,.41*(1-cos(a))+.51*bell(x-.298,y-5.132,.196,.086)
        +.42*bell(x-.177,y-4.955,.143,.062)));
    return p;
  },scaleSkin);
}

// Tapered, ridged locks with a twisting elliptical section. The changing
// section gives several silver highlights and a dark underside to each lock.
function lock(g,path,width,colors,sway,steps=15,kind=fiber){
  const pts=new T.CatmullRomCurve3(path.map(v=>new T.Vector3(...v))).getPoints(steps);
  const dirs=pts.map((p,i)=>{
    const a=pts[max(0,i-1)],b=pts[min(steps,i+1)];
    return new T.Vector3(a.y-b.y,b.x-a.x,0).normalize();
  });
  g.surface((u,v)=>colors[u===0?2:u>.25&&u<.74?0:1],7,steps,(u,v,j)=>{
    const p=pts[j],q=dirs[j],a=TAU*u+.55*sin(v*PI*2);
    const w=width*(.62+.52*sin(v*PI))*(1-v**1.48)+.0009;
    const r=w*sin(a);
    return [p.x+r*q.x,p.y+r*q.y,p.z+w*(.46*cos(a)+.08*cos(3*a))];
  },kind,(u,v)=>sway*v*v);
  if(kind!==fiber||width<.034)return;
  // A few finer hairs leave the sheet and then taper away. Their motion
  // shares the lock phase so the roots stay attached during a turn.
  for(const k of [-1,0,1]){
    const strand=pts.map((p,j)=>{
      const v=j/steps,q=dirs[j],phase=1.62*k+sin(path[0][1]*97);
      const widthAt=width*(1-v**1.48);
      const offset=widthAt*(k*.834+.222*sin(phase+6*v))+k*v*v*.017;
      return [p.x+q.x*offset,p.y+q.y*offset,p.z+widthAt*(.445+.173*cos(phase+7*v))];
    });
    g.tube(k===0?colors[2]:colors[1],strand,[.001,width*.079,width*.057,.0001],
      fiber,4,steps,(u,v)=>sway*v*v*(1+.048*k));
  }
}
function antler(head,s){
  const {tube,band}=head;
  const b=[[.44,5.477,-.04],[.687,5.747,-.157],[.911,6.098,-.306],
    [1.151,6.39,-.42],[1.256,6.608,-.46],[1.234,6.811,-.441]];
  const horn=(points,r,n=12)=>tube((u,v)=>v>.84?0xffde97:u<.28?gold:0xcd8e4b,
    points.map(([x,y,z])=>[s*x,y,z]),r,metal,n,points.length*3);
  horn(b,[.139,.119,.092,.067,.036,.002]);
  horn([b[1],[.744,5.937,-.12],[.717,6.189,-.097],[.785,6.36,-.148]],[.074,.054,.032,.002],9);
  horn([b[2],[1.148,6.18,-.293],[1.397,6.252,-.219],[1.534,6.429,-.246]],[.066,.052,.031,.002],8);
  horn([b[3],[1.044,6.543,-.46],[1.018,6.683,-.392]],[.047,.025,.003],8);
  for(let j=0;j<3;j++)band(j===1?brass:gold,s*(.493+j*.052),5.534+.057*j,
    -.067-.027*j,.178-.013*j,.137-.007*j,j===1?.026:.014,metal,16);
}
function scales(head,s){
  // The centre line of each overlapping scale rises above the cheek.
  for(let j=0;j<6;j++)for(let i=0;i<7;i++){
    const a=.682+i*.155+.064*(j%2)+.058*j;
    const h=5.071-.074*j-.019*sin(i*.9)+.047*i/6;
    const tint=[0x498f86,0x367674,0x5caa92,0x598e7d][(i*5+j*3)%4];
    head.surface((u,v)=>v===1?(i===j+1?0xd8af66:0x83bfa6):v===0?0x306b6d:tint,5,3,(u,v)=>{
      const p=2*u-1,y=h-v*(.109-.052*p*p)+p*.014;
      return mask(s*(a+p*.084*(1-.18*v)),y,.004+.019*sin(PI*v*.74)*sin(PI*u));
    },0,0,true);
  }
}
function temple(head,s){
  const pale=[0x4f867c,0x96bcac,cream],deep=[0x10454f,0x216e73,0x4da59a];
  // Folded ear with an inner groove, swept back behind the brow.
  head.surface((u,v)=>u<.31?0x6ca593:0x284c52,10,12,(u,v)=>{
    const w=.144*(1-v**1.51)+.001;
    return [s*(.44+.506*v),5.152+.271*v+.08*v*v+w*sin(TAU*u),
      -.022-.317*v+w*(.48*cos(TAU*u)-.15*cos(3*TAU*u))];
  });
  for(let j=0;j<6;j++){
    const v=j/5;
    lock(head,[[s*.464,5.265-.628*v,-.089],[s*(.716+.069*v),5.287-.789*v,-.127],
      [s*(.889+.084*sin(j)),5.418-1.022*v,-.234],[s*(1.08-.192*v),5.537-1.389*v,-.337],
      [s*(.961-.288*v),5.641-1.666*v,-.414]],.099+.018*cos(j),deep,.044,15);
    lock(head,[[s*.453,4.917-.053*j,.226],[s*(.602+j*.011),4.703-.052*j,.308],
      [s*(.617+.024*j),4.491-.083*j,.227],[s*(.846-.041*j),4.381-.081*j,.197],
      [s*(.824-.069*j),4.477-.11*j,.182]],.065,j%2?pale:deep,.039,14);
  }
  lock(head,[[s*.584,5.115,.001],[s*.714,4.901,.162],[s*.936,4.694,.033],
    [s*1.074,4.476,-.146],[s*.934,4.326,-.303]],.043,[brass,0xbf8643,gold],.027,16,metal);
}

// The amber iris sits on the same curved lens as the sclera. Its limbus
// and radial striations share an indexed mesh with the slit and catchlight.
function optic(head,eyes,irises,s){
  const orb=(u,v,d=0)=>{
    const x=.134+.344*u;
    const y=5.124+.076*u+(.146*v-.071)*sin(PI*u)**.88;
    const q=(x-.298)/.179,h=(y-5.159)/.093;
    return [s*x,y,.445-.123*q*.55-.066*q*q+.073*(1-h*h)+d];
  };
  const rim=(v,d)=>section(14,u=>orb(u,v,d));
  eyes.surface((u,v)=>v>.86||u<.081||u>.919?0x9c9670:0xe7d8ad,
    22,7,(u,v)=>orb(u,v),0,0,true);
  const polar=(u,v)=>{
    const a=TAU*u,x=.285+.063*cos(a)*v,y=5.155+.064*sin(a)*v;
    const q=(x-.298)/.179,h=(y-5.159)/.093;
    return [s*x,y,.445-.123*q*.55-.066*q*q+.073*(1-h*h)+.019+.009*(1-v*v)];
  };
  irises.surface((u,v)=>v>.92?0x482c1c:v<.398?0x83411f:
    sin(u*TAU*13+v)>0?0xefad48:0xc9772e,32,8,polar);
  irises.surface(0x111c22,18,3,(u,v)=>{
    const [x,y]=polar(u,v*.844);
    const xx=.285+(abs(x)-.285)*.377;
    const q=(xx-.298)/.179,h=(y-5.159)/.093;
    return [s*xx,y,.48-.123*q*.55-.066*q*q+.073*(1-h*h)];
  });
  irises.oval(0xfaf4cb,s*.285-.012,5.177,.554,.009,.01,.008,0,light,8);
  irises.oval(0x94daca,s*.285+.016,5.129,.55,.005,.005,.005,0,light,7);
  // Sculpt the lids into the eye socket instead of outlining an eyeball.
  for(const v of [0,1]){
    head.surface((u,k)=>k===0?0x295755:v?0x438079:0x86b49b,22,5,(u,k)=>{
      const [x,y,z]=orb(u,v);
      const q=skin(x,y+(v?1:-1)*k*(.056+.023*sin(PI*u)),-.014);
      q[2]=z+(q[2]-z)*k+.023*sin(PI*k)*sin(PI*u);
      return q;
    },0,0,true);
  }
  eyes.tube(0x182d30,rim(1,.002),[.004,.011,.014,.01,.002],0,7,19);
  eyes.tube(0x6e7255,rim(0,.003),[.003,.006,.008,.004,.002],0,6,19);
  const brow=[[s*.106,5.188,.512],[s*.23,5.265,.492],[s*.409,5.326,.432],
    [s*.586,5.341,.291],[s*.737,5.406,.181],[s*.839,5.535,.058]];
  for(let j=0;j<3;j++){
    const path=brow.map(([x,y,z],i)=>[x+s*.011*j*i,y+.038*j-.012*cos(i+j),z-.027*j]);
    lock(head,path,.047-j*.006,[0x446d6a,0x9fbeaa,cream],.018+j*.006,17);
  }
  head.tube(0x32655d,[[s*.451,5.212,.398],[s*.525,5.244,.312],[s*.596,5.273,.221]],
    [.007,.012,.001],0,6);
}

function nostril(head,s){
  // Small recessed crescent, with a tapered ala flowing into the snout.
  head.surface((u,v)=>v<.68?0x173230:v<.83?0x406456:v<.96?0x8fb690:jade,22,7,(u,v)=>{
    const a=u*TAU,q=v*cos(a),x=.183+.079*q;
    const y=4.951+.034*v*sin(a)*(1-.23*q)+.021*q-.017*q*q;
    return skin(s*x,y,.014+.012*exp(-(((v-.82)/.166)**2)));
  });
  head.tube(0x558e7e,section(12,u=>skin(s*(.097+.182*u),4.963+.047*sin(PI*u)+.019*u,.011)),
    [.002,.009,.008,.003],0,7,15);
  for(let i=0;i<5;i++){
    const x=.182+i*.029,y=4.875+.01*sin(i*2.3);
    head.oval(0x568974,...skin(s*x,y,.002),.008,.006,.008,0,0,6);
  }
}
function beard(head,jaw){
  const silver=[0x557d78,0x9ebbb0,0xd1dcca],moon=[0x79978d,0xb1c9ba,0xdee7d5];
  for(const s of [-1,1]){
    for(let j=0;j<4;j++){
      const v=j/3;
      lock(head,[[s*.244,4.868-.021*j,.854],[s*.464,4.804-.058*j,.841],
        [s*(.718+.045*v),4.728-.177*v,.737],[s*(1.02+.042*v),4.827-.35*v,.589],
        [s*(1.406-.255*v),5.024-.421*v,.453],[s*(1.602-.231*v),4.908-.604*v,.29],
        [s*(1.572-.283*v),4.735-.568*v,.284]],.054-.007*v,j%2?moon:silver,.082,23);
    }
    head.tube(gold,[[s*.303,4.901,.812],[s*.535,4.842,.788],[s*.926,4.957,.63],
      [s*1.202,5.171,.527],[s*1.49,5.148,.369],[s*1.671,5.254,.279]],
    [.023,.019,.013,.011,.007,.001],metal,7,23,(u,v)=>.067*v*v);
    head.tube(0xd8c8a0,[[s*.285,4.791,.81],[s*.309,4.675,.852],[s*.36,4.599,.814]],
      [.047,.03,.001],0,10,9);
  }
  for(let i=-5;i<=5;i++){
    const a=i/5,t=abs(a),f=.084*sin(i*2.4);
    lock(jaw,[[a*.251,4.607,.772-.102*t],[a*.327,4.394+.036*t,.794+f*.42],
      [a*.247-.036,4.183+.184*t,.84+f],[a*.334+.068,3.944+.278*t,.771+f],
      [a*.232+.026,3.739+.309*t+.083*sin(i*2.7),.836+f],
      [a*.162-.026,3.671+.388*t,.912+f]],.067-.024*t,i%3?silver:moon,.058,17);
  }
}
function mouth(head,jaw){
  const lip=(u,dy,dz)=>{
    const x=2*u-1;
    return [.361*x,4.744+.044*x*x+.005*cos(PI*3*x)+dy*(1-.66*x*x),.891-.24*x*x+dz];
  };
  const curve=(dy,dz)=>section(14,u=>lip(u,dy,dz));
  head.surface((u,v)=>v>.77?0x75473d:0x583635,22,3,(u,v)=>lip(u,-.102+.122*v,-.052+.037*v),0,0,true);
  head.tube(0x73ae94,curve(.043,-.038),[.015,.048,.054,.048,.015],0,9,24);
  head.tube(0x587a69,curve(.026,.001),[.009,.018,.022,.018,.009],0,8,24);
  jaw.oval(0x94ba9c,0,4.636,.566,.365,.109,.331,0,fiber,24);
  jaw.tube(0x91ac8f,curve(-.047,-.017),[.013,.043,.053,.043,.013],fiber,10,24);
  jaw.tube(0x907963,curve(-.024,.004),[.005,.015,.018,.015,.005],fiber,7,24);
  jaw.oval(0x98b7aa,0,4.574,.544,.311,.116,.24,0,fiber,18);
}
export function dragonFeatures(head,eyes,irises,jaw){
  visage(head);mouth(head,jaw);
  for(const s of [-1,1]){
    antler(head,s);temple(head,s);scales(head,s);
    optic(head,eyes,irises,s);nostril(head,s);
  }
  beard(head,jaw);
}
