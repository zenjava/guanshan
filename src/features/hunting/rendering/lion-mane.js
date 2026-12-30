import {Color,MathUtils} from 'three';
const {PI,sin,cos,max,abs}=Math;
const {smoothstep:S}=MathUtils;
const c=n=>new Color(n);
const tau=PI*2;

function paths(points,bend,noise){
  const [A,B,C,D]=points;
  const result=[];
  for(let j=0;j<6;j++){
    const t=j/5,u=1-t,v=sin(t*PI)*bend;
    const q=[0,0,0,[.51,.912,.84,.602,.303,.004][j]];
    for(let i=0;i<3;i++)q[i]=u*u*u*A[i]+3*u*u*t*B[i]+3*u*t*t*C[i]+t*t*t*D[i]+v*sin(noise+1.7*i+4.6*t);
    result.push(q);
  }
  return result;
}

// The short undercoat carries the volume and colour even between parted
// locks. Each of the longer layers has its own weight against the neck.
export function makeLionMane(g,neck,head,bind){
  const ruff=g.joint('ruff',neck,.717,1.122);
  const bib=g.joint('bib',neck,.9,.838);
  const crest=g.joint('crest',head,1.085,1.19);
  const cheek=[-1,1].map(s=>g.joint('cheek'+s,head,1.118,.977,.221*s));
  let seed=9587;
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const shift=()=>rand()-.5;
  const chocolate=0x493024,umber=0x794724,honey=0xb77c41,straw=0xdcae6c;
  g.loft([[.222,.874,0,.126,.117],[.336,.91,0,.224,.238],
    [.5,.958,0,.317,.324],[.62,.988,0,.363,.367],
    [.735,.978,0,.405,.398],[.85,.983,0,.416,.407],
    [.951,1.005,0,.38,.383],[1.063,1.023,0,.329,.311],
    [1.118,1.046,0,.255,.255],[1.159,1.062,0,.135,.161]],
    bind,(t,a,b,p,q)=>c(chocolate).lerp(c(honey),S(a+.26*t,-.657,1.07))
      .lerp(c(0xc49052),1-S(t,.117,.346))
      .multiplyScalar(.924+.13*sin(q*19+3*t)+.056*cos(q*32+5*t)),
    {seg:52,steps:3,hair:-.067,fuzz:.65});
  const hair=(control,normal,rig,tint,w,loose=false)=>{
    const r=rand()*6;
    g.feather(paths(control,.004+.007*rand(),r),normal,rig,tint,13+r*7,w,loose);
  };

  // Each band has a sweep around the shoulders. Gravity acts most strongly
  // on the side curtains; the underside stays above the front legs.
  for(let layer=0;layer<5;layer++){
    const count=[238,302,337,352,386][layer];
    const outer=layer>2;
    for(let i=0;i<count;i++){
      const a=(i+.86*shift())*tau/count,u=cos(a),v=sin(a);
      const lower=1-S(u,-1,.23),flank=abs(v),f=1-S(u,.14,1);
      const x=[.634,.908,1.077,.828,1.083][layer]+shift()*.123;
      const rad=[.353,.391,.331,.379,.328][layer]+shift()*.025;
      const L=.238+rand()*.253+.071*(1-f)+.033*(1-lower)*cos(4*a);
      const fall=(.043+f*(.067+.182*flank)+.069*rand())*(.8+.25*lower);
      const b=a+.136*shift()+v*.163;
      const fan=(outer?.017:0)+.032*shift();
      const normal=[.19,.07+u,v];
      const control=[
        [x,1.012+rad*u,rad*v],
        [x-.126,1.005+(.451+fan)*u-.126*fall,(.446+fan)*v],
        [x-L*.704,.999+(.466+fan)*cos(b)-.44*fall,(.467+fan)*sin(b)],
        [x-L,.987+(.342+fan+.096*rand())*cos(b)-fall,(.368+fan+.1*rand())*sin(b)]
      ];
      const color=c(umber).lerp(c(honey),S(u,-.76,.67))
        .lerp(c(chocolate),lower*.63).multiplyScalar(.645+.63*rand());
      const joint=u<-.26?bib:ruff;
      const rig=t=>[x>.96?head:neck,joint,S(t,0,.9)*.79];
      hair(control,normal,rig,color,outer?.0009+.0018*rand():.0058+.0073*rand(),outer);
    }
  }
  for(let i=0;i<377;i++){
    const f=i/377*2-1,x=1.033+.154*rand(),z=.295*f;
    const y=.805+.13*f*f,length=.196+rand()*.146;
    const w=shift()*.118,loose=i%3===0;
    const path=[[x,y,z],[x+.064,y-.094,z+.041*f],[x-.038,y-.205,z+w],[x-.086+shift()*.145,y-length,z*.759+w]];
    hair(path,[.978,-.29,f*.69],t=>[head,bib,S(t,0,.87)],c(chocolate).lerp(c(honey),.027+.34*rand()+.189*f*f),
      loose?.0015:.0036+.008*rand(),loose);
  }
  for(const s of [-1,1]){
    const lock=s>0?cheek[1]:cheek[0];
    for(let layer=0;layer<4;layer++)for(let i=0;i<153;i++){
      const f=(i+rand())/153,y=.8+.427*f;
      const x=1.193+.053*shift()-.038*layer;
      const z=.213-.094*(2*f-1)**2+.024*shift()+layer*.041;
      const peak=S(f,.52,1),mid=sin(PI*f);
      const h=(.128+rand()*.169+.1*mid)*(1-peak)-peak*.073;
      const tip=z+.093+.064*rand()-.035*peak;
      const depth=.045+.076*rand(),angle=.087+rand()*.113;
      const path=[[x,y,s*z],[x+depth,y-h*.161,s*(z+.058*mid+.049)],
        [x-.016,y-h*.57,s*(tip+.026)],[x-angle,y-h,s*tip]];
      const color=c(umber).lerp(c(straw),.16+.47*f+.24*shift()+.11*(1-layer));
      const loose=layer===3||i%4===0;
      hair(path,[.708,.092*(f-.5),s],t=>[head,lock,S(t,.05,1)],
        color.multiplyScalar(.74+.58*rand()),loose?.0011+.0014*rand():.0043+.0061*rand(),loose);
    }
    // Fine sideburns running out from the zygomatic arch.
    for(let i=0;i<154;i++){
      const f=rand(),x=1.251+.035*shift(),y=.859+f*.255;
      const z=.183+.026*f-.043*(1-f)**2+.02*shift();
      const dz=.067+rand()*.056,down=.035+rand()*.062+.044*(1-f);
      hair([[x,y,s*z],[x+.024,y-.016,s*(z+dz*.57)],
        [x+.014,y-.032,s*(z+dz*.94)],[x-.038,y-down,s*(z+dz)]],[.711,0,s],
        head,c(honey).lerp(c(straw),rand()*.962).multiplyScalar(.61+.39*rand()),.0016+.0025*rand(),i%2===0);
    }
  }
  // The top grows outwards from a slightly off-centre part. The hairline
  // curves back towards the pinnae, leaving their dark bowls exposed.
  for(let i=0;i<490;i++){
    const u=2*shift(),d=abs(u),z=u*.186;
    const x=1.175+.066*rand()-.13*d*d,y=1.247+.027*shift()-.044*d*d;
    const h=(.069+rand()*.139)*(1-.426*d*d),fan=.094*u+.059*shift()-.039;
    const path=[[x,y,z],[x+.035,y+h*.82,z+fan*.33],
      [x-.101,y+h*1.14,z+fan],[x-.171-rand()*.186,y+h*.873,z+fan*1.309]];
    const loose=i%2===0;
    hair(path,[.512,.82,u*.36],t=>[head,crest,S(t,0,.914)],
      c(umber).lerp(c(straw),rand()*.758+.08),loose?.0012:.003+.004*rand(),loose);
  }
  // Fine roots break up the sharp edge where the longer mane turns away
  // from the short fur on the cheek. Keep them in the close view only.
  for(const s of [-1,1]){
    for(let i=0;i<257;i++){
      const f=rand(),y=.926+f*.297,z=.172+.028*rand()-.149*(f-.47)**2;
      const x=1.264+.031*rand()-.157*(f-.384)**2;
      const dy=(f-.58)*.066+.035*shift(),sweep=.032+.067*rand();
      hair([[x,y,z*s],[x+.007,y+.27*dy,(z+sweep*.37)*s],
        [x-.032,y+.76*dy,(z+sweep*.71)*s],[x-.061,y+dy,(z+sweep)*s]],
        [.627,.21,s],head,c(honey).lerp(c(straw),rand()*.64).multiplyScalar(.61+rand()*.63),
        .00074+.0013*rand(),true);
    }
  }
  for(let i=0;i<192;i++){
    const u=2*shift(),z=.188*u,x=1.218-.095*u*u+.022*shift(),y=1.23-.046*u*u+.012*shift();
    const h=.032+.083*rand();
    hair([[x,y,z],[x+.014,y+h*.53,z+.027*shift()],[x-.024,y+h,z*1.17],
      [x-.076,y+h*1.17,z*1.24+.032*shift()]],[.761,.584,u*.491],head,
      c(umber).lerp(c(straw),.2+.722*rand()),.001+.0012*rand(),true);
  }
}
