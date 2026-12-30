import {bead,contour,rosette,stoneTone,stroke} from './temple-carving.js';

const {PI,sin,cos,exp,sqrt,abs,max,min}=Math;
const {cut,deep,shade,face,edge}=stoneTone;
const sides=[-1,1];
const sq=x=>x*x;
const bell=x=>exp(-x*x);
const half=(w,x)=>sqrt(max(0,1-sq(x/w)));

// The stone below the crown rolls continuously from broad forehead to
// tapering jaw. All incised features are registered to the same surface.
function width(y){
  return .176*sqrt(max(.002,1-sq((y-1.319)/.226)))*(1+.39*(y-1.3));
}
function front(x,y){
  const w=width(y),u=abs(x);
  const z=.303-.033*bell((y-1.095)/.048)-.062*bell((y-1.546)/.077);
  const cheek=.012*bell((u-.088)/.051)*bell((y-1.231)/.042);
  const orbit=.012*bell((u-.075)/.048)*bell((y-1.287)/.026);
  const philtrum=.009*bell(x/.052)*bell((y-1.202)/.03);
  return .033+(z-.033)*half(w,x)+cheek-orbit+philtrum;
}

function portrait(a,near){
  a.sheet(near?24:14,near?19:12,(u,v)=>{
    const y=1.094+.45*v,x=width(y)*sin((u-.5)*PI);
    return [x,y,front(x,y)];
  },face,false,[.165,.151]);
  const count=near?10:6;
  // Each eye is cut to a downward crescent. The very narrow dark fissure
  // sits underneath a convex upper lid, leaving a small turned-up canthus.
  for(const side of sides){
    const eye=(offset,rise,w,tone)=>{
      a.sheet(count,2,(u,v)=>{
        const t=side<0?1-u:u,sw=sin(PI*t),x=side*(.025+.102*t);
        const y=1.285+.007*t-.012*sw+offset+(2*v-1)*w*sw;
        return [x,y,front(x,y)+.001+.003*sw+rise*sw*sin(PI*v)];
      },tone,false,[.044,.006]);
    };
    eye(.001,.001,.0038,deep);
    eye(.009,.008,.007,edge);
    eye(-.005,.004,.0037,face);
    a.sheet(count,2,(u,v)=>{
      const t=side<0?1-u:u,x=side*(.013+.125*t);
      const y=1.312+.02*t+.014*sin(PI*t)+(2*v-1)*.006*sin(PI*t);
      return [x,y,front(x,y)+.003+sin(PI*t)*sin(PI*v)*.005];
    },shade,false,[.043,.007]);
    // Pierced soft lobes descend into the space below the jaw.
    contour(a,[
      [1.082,.006,.008,side*.157,.15,shade],[1.103,.025,.021,side*.162,.156],
      [1.174,.02,.026,side*.175,.151],[1.235,.032,.034,side*.183,.148],
      [1.292,.035,.041,side*.184,.14,edge],[1.322,.018,.018,side*.172,.148,face],
      [1.333,.002,.003,side*.169,.147,shade]
    ],near?8:6);
    stroke(a,[[side*.162,1.121,.177,.003],[side*.178,1.211,.18,.007],
      [side*.198,1.265,.175,.008],[side*.192,1.296,.179,.006],
      [side*.168,1.281,.179,.002]],shade,count,3);
    if(near)bead(a,side*.162,1.121,.177,.01);
  }
  // Bridge, rounded tip and alae rise out of the cheeks as one continuous
  // surface. Both side rails are sunk into the face to avoid a pasted edge.
  a.sheet(near?12:8,near?12:8,(u,v)=>{
    const y=1.211+.118*v,t=2*u-1;
    const width=.022+.022*bell((y-1.237)/.018)+.004*v;
    const x=t*width,ala=.016*bell((abs(t)-.66)/.22)*bell((y-1.236)/.013);
    const tip=(.033*bell((y-1.24)/.021)+.021*bell((y-1.275)/.044))*bell(t/.51);
    return [x,y,front(x,y)-.001+(tip+ala)*sin(PI*min(1,v*2)*.5)];
  },face,false,[.024,.041]);
  for(const side of sides)stroke(a,[[side*.012,1.227,.327,.001],
    [side*.021,1.228,.321,.003],[side*.03,1.232,.31,.001]],cut,4,3);
  // Soft double peak above, full rolling lower lip and a line between.
  for(const lip of [-1,0,1]){
    a.sheet(count,2,(u,v)=>{
      const t=u*2-1,x=.058*t,s=1-t*t;
      const y=1.18+.006*sq(t)+lip*s*(.002+v*(lip<0?.011:.007+.005*bell((abs(t)-.32)/.23)))
        +(lip===0?(v-.5)*.0037*s:0);
      return [x,y,front(x,y)+s*(.004+(lip===0?0:sin(PI*v)*.007))];
    },lip===0?cut:lip<0?edge:face,lip<0,[.041,.008]);
  }
  bead(a,0,1.351,front(0,1.351),.009);
}

function diadem(a,crowned,near){
  if(!crowned){
    contour(a,[
      [1.39,.164,.14,0,.153,cut],[1.427,.183,.154,0,.149,shade],
      [1.507,.162,.143,0,.148,shade],[1.579,.102,.104,0,.138,cut],
      [1.608,.077,.074,0,.136,shade],[1.648,.076,.07,0,.139,shade],
      [1.685,.042,.036,0,.141,shade],[1.691,.002,.002,0,.142,face]
    ],near?18:12,([x,y,z],t,i)=>[x,y+.008*cos(7*t+i),z+.008*cos(7*t+i)]);
    for(let j=-3;j<=3;j++){
      const t=j*.34;
      bead(a,.176*sin(t),1.429-.012*cos(3*t),.149+.158*cos(t),.022,face);
    }
    return;
  }
  contour(a,[
    [1.385,.168,.157,0,.144,cut],[1.408,.196,.174,0,.146,face],
    [1.455,.205,.181,0,.136,edge],[1.481,.181,.155,0,.145,shade],
    [1.56,.165,.138,0,.148,face],[1.635,.093,.094,0,.144,shade],
    [1.701,.033,.043,0,.147,face],[1.721,.003,.003,0,.147,edge]
  ],near?20:12,([x,y,z],t,i)=>[x,y+(i<3?.024*cos(2*t):0),z]);
  const beads=near?16:10;
  for(let j=0;j<=beads;j++){
    const t=(j/beads-.5)*PI*.85;
    bead(a,.195*sin(t),1.425+.021*cos(2*t),.147+.178*cos(t),.0128);
  }
  // Raised petal crests turn around the head instead of ending in blocks.
  for(let j=-2;j<=2;j++){
    const t=j*.559,s=1-.137*abs(j),height=.242*s;
    a.place([.178*sin(t),1.458+.013*cos(t*2),.145+.154*cos(t)],1,()=>{
      a.sheet(near?6:4,near?9:6,(u,v)=>{
        const w=(2*u-1),bulge=sin(PI*v);
        return [w*.066*s*bulge**.65,v*height,.005-.023*v+(.038+.008*cos(w*2*PI))*bulge*(1-w*w)];
      },face,false,[.054,.075]);
      if(j===0||near)rosette(a,0,.109*s,.044,.051*s,6);
      else bead(a,0,.104*s,.041,.024*s);
    },t);
  }
}

function robe(a,near){
  const n=near?20:12;
  const profile=[
    [.133,.444,.264,shade],[.222,.537,.351,face],[.315,.566,.407,edge],
    [.389,.548,.407,face],[.463,.482,.372,face],[.513,.392,.337,shade],
    [.619,.338,.312,face],[.752,.322,.28,shade],[.856,.338,.243,face],
    [.976,.321,.224,face],[1.04,.259,.203,edge],[1.077,.139,.183,face],
    [1.104,.106,.153,shade],[1.18,.11,.151,cut]
  ];
  a.sheet(n,profile.length-1,(u,v,j,i)=>{
    const [y,w,d]=profile[i],q=(u-.5)*PI,x=sin(q)*w;
    const fold=.022*sin(q*11+8*y)*bell((y-.531)/.17);
    return [x,y+.008*cos(q*7)*bell((y-.388)/.114),.014+(d+fold)*cos(q)];
  },(u,v)=>profile[Math.round(v*(profile.length-1))][3],false,[.469,.333]);

  for(const s of sides){
    // Draped upper arms turn inwards towards the joined hands. Forearms
    // are thick sections rather than angular strips pasted on the torso.
    stroke(a,[[s*.146,1.02,.104,.059],[s*.26,.96,.121,.112],
      [s*.313,.806,.153,.092],[s*.315,.662,.192,.087],
      [s*.278,.579,.285,.084],[s*.189,.633,.354,.068],
      [s*.102,.739,.409,.057],[s*.077,.766,.431,.039]],face,near?21:13,near?10:7,true);
    // Low draped edge of the scarf curves underneath the elbow and
    // follows the front of the knee before it is tucked under the hem.
    for(const stripe of (near?[0,1,2]:[0,1])){
      const t=stripe*.024;
      stroke(a,[[s*(.223+t),1.012,.166,.006],[s*(.314+t),.949,.18,.023],
        [s*(.363+t),.809,.204,.027],[s*(.367+t),.65,.236,.024],
        [s*(.349+t),.49,.312,.029],[s*(.26+t),.46-t,.364,.024],
        [s*.163,.402-t,.402,.01]],stripe===1?shade:edge,near?14:9,4);
    }
    // Crossed lapels disappear under one another at the sternum.
    for(const stripe of [0,1]){
      const t=stripe*.031;
      stroke(a,[[s*(.105+t),1.083,.158,.008],[s*(.117+t),1.027,.208,.017],
        [s*(.09+t),.944,.236,.022],[s*(.024+t),.869,.274,.019],
        [-s*.124,.772-t,.292,.018],[-s*.181,.692-t,.294,.002]],
        stripe===0?edge:shade,near?13:8,4);
    }
    for(const j of [0,1,2]){
      const t=j*.035;
      stroke(a,[[s*.51,.401-t,.169,.006],[s*.416,.441-t,.281,.019],
        [s*.288,.405-t,.37,.013],[s*.158,.356-t,.412,.016],
        [s*.025,.324-t,.425-.015*j,.003]],j===1?shade:edge,near?11:7,3);
    }
    const count=near?9:5;
    for(let j=0;j<=count;j++){
      const t=j/count;
      bead(a,s*(.19-.066*t*t),1.044-.218*t,.163+.11*t,.013+.004*t,edge);
    }
  }
  for(let j=0;j<3;j++){
    const y=.677-.043*j,z=.328+.01*j;
    stroke(a,[[-.22,y+.085,.249,.003],[-.13,y,.302,.021],
      [0,y-.038,z,.019],[.146,y+.032,.294,.016],[.211,y+.079,.242,.005]],
      j===1?shade:face,near?12:8,4);
  }
}

function prayer(a,near){
  for(const s of sides){
    contour(a,[
      [.691,.023,.032,.117*s,.392,shade],[.726,.042,.061,.084*s,.414,face],
      [.787,.039,.066,.046*s,.436,edge],[.837,.032,.059,.031*s,.448,face],
      [.852,.019,.046,.029*s,.453,face]
    ],near?10:6);
    for(let j=0;j<4;j++){
      const z=.491-j*.028,h=[.933,.958,.95,.909][j],x=.019+.006*j;
      stroke(a,[[s*(x+.009),.806,z-.015,.015],[s*x,.849,z,.016],
        [s*(.01+.002*j),h-.023,z+.008,.012],[s*.01,h-.006,z+.005,.009],
        [s*.009,h,z+.004,.002]],j%2?face:edge,near?7:4,near?6:4,true);
    }
    stroke(a,[[s*.086,.746,.45,.019],[s*.067,.773,.484,.024],
      [s*.059,.811,.498,.017],[s*.05,.833,.496,.007]],face,near?8:5,6,true);
    for(const j of [0,1])stroke(a,[[s*.147,.667+j*.017,.386,.005],
      [s*.168,.694+j*.017,.43,.014],[s*.152,.734+j*.017,.445,.012],
      [s*.117,.752+j*.017,.438,.005]],j===0?shade:edge,6,4);
  }
}

function lotus(a,near){
  contour(a,[
    [.007,.582,.342,0,.06,cut],[.041,.608,.363,0,.062,face],
    [.061,.595,.352,0,.062,edge],[.082,.549,.333,0,.064,shade],
    [.158,.57,.34,0,.06,face],[.216,.604,.36,0,.05,edge],
    [.247,.587,.349,0,.041,shade]
  ],near?20:12);
  for(let i=-5;i<=5;i++){
    const t=i*.262;
    a.place([.555*sin(t),.052,.055+.353*cos(t)],1,()=>{
      a.sheet(4,near?6:4,(u,v)=>{
        const p=2*u-1,b=sin(v*PI);
        return [p*.092*b**.74,v*.182,(-.016+.083*b*(1-.76*p*p)+.009*b*cos(PI*p*2))];
      },(u,v)=>u===.5?edge:v<.16?shade:face,false,[.063,.071]);
    },t);
  }
}

export function seatedFigure(a,crowned,near){
  robe(a,near);
  prayer(a,near);
  portrait(a,near);
  diadem(a,crowned,near);
  lotus(a,near);
}
