import {Color,MathUtils} from 'three';
import {metal,silk,light,fiber} from './palace-sculpt.js';
const {sin,cos,PI,abs,hypot,exp,atan2,sqrt,max}=Math;
const tau=2*PI,sides=[-1,1],{smoothstep:S}=MathUtils;
const gold=0xebb451,brass=0xaf7336,sable=0x142536,bevel=0x38516a,teal=0x1b766d,
  coral=0xc45831,carmine=0x95352c,vermilion=0xa12b24,cream=0xf6daa3;
const seq=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n));
const bell=(a,d)=>exp(-((a/d)**2));

// Each guard has a different shell. The brow ridge, socket and mouth
// plates use the same carapace coordinates even under the side lights.
function visor(head,eyes,jaw,crab){
  const w=crab?.382:.284,reach=crab?.185:.138,eyeWidth=crab?.092:.073;
  const hue=new Color(crab?0x913422:0xc56337),burnish=new Color(0xe79d5c);
  const shadow=new Color(0x291a25),shade=new Color();
  function front(x,y,offset=0){
    const h=(y-1.926)/.248,r=abs(x);
    const bridge=.063*bell(x,.081)*bell(y-1.953,.141);
    const mouth=.037*bell(x,.166)*bell(y-1.828,.051);
    const orbit=-.037*bell(r-reach,eyeWidth)*bell(y-1.999,.058);
    const ridge=.036*bell(r-reach,.117)*bell(y-2.06-(r-reach)*.188,.039);
    return [x,y,.033+.246*sqrt(max(0,1-h*h-(x/w)**2))+bridge+mouth+orbit+ridge+offset];
  }
  head.surface(()=>shade,66,38,(u,v)=>{
    const a=u*tau-.398*sin(u*tau),b=(v-.5)*PI;
    const x=w*sin(a)*cos(b),y=1.926+.248*sin(b),z=cos(a),r=abs(x);
    const mottled=.93+.046*sin(188*x+11*y)+.067*cos(129*y+45*x);
    const socket=bell(r-reach,.098)*bell(y-1.998,.069);
    shade.copy(hue).lerp(burnish,.37*bell(y-1.833,.074)+.124*(1-z))
      .multiplyScalar(mottled).lerp(shadow,Math.min(1,.967*socket+.364*(1-S(y,1.68,1.83))));
    return z>0?front(x,y):[x,y,.033+.246*z*cos(b)];
  },metal);

  for(const s of sides){
    const p=(x,y,o=.003)=>front(s*x,y,o);
    const orbit=(u,v,d=0)=>{
      const a=u*2-1;
      return p(reach+eyeWidth*a,1.996+.022*a+(1-a*a)**.718*(v-.48)*.09,d);
    };
    const iris=new Color(crab?0x61ddc2:0xffb845),body=new Color(crab?0x177773:0xbc5121);
    const black=new Color(0x100f17);
    const lens=(u,v)=>{
      const a=2*u-1,b=(v-.516)*(1-a*a);
      const r=hypot((a+.035)*eyeWidth/.047,b*.09/.047);
      shade.copy(iris).lerp(body,S(b,-.237,.377)).multiplyScalar(.82+.177*sin(atan2(b,a)*24))
        .lerp(black,max(1-S(r,.48,.596),S(r,.847,1.012)));
      return orbit(u,v,.008+.041*(1-a*a)*(1-1.93*b*b));
    };
    eyes.surface(()=>shade,31,18,lens,0,0,true);
    for(const v of [0,1]){
      eyes.tube(v===1?0x321a15:0xd99042,seq(13,u=>lens(u,v)),[.001,.008,.008,.001],metal,6,16);
      head.tube(v===1?brass:0x6d281b,seq(12,u=>orbit(u,v===1?1.28:-.189,.012)),
        [.001,.009,.003],metal,6,14);
    }
    const sparkle=lens(.487-.071*s,.669);sparkle[2]+=.002;
    eyes.oval(0xfdf3bc,...sparkle,.007,.007,.005,0,light,8);
    const gleam=lens(.485+.08*s,.553);gleam[2]+=.001;
    eyes.oval(0xc7fbec,...gleam,.0032,.0038,.003,0,light,7);
    const brow=[p(.029,2.039),p(reach*.546,2.056,.016),p(reach,2.084,.021),
      p(reach+eyeWidth*.84,2.079,.01),[s*(w+.031),2.117,.076]];
    head.tube(brass,brow,[.004,.019,.027,.014,.0007],metal,9,17);
    head.tube(gold,brow.map(([x,y,z])=>[x,y+.011,z+.011]),[.002,.007,.006,.0007],metal,6,17);
    // Stacked lateral teeth on the crab, narrower swept fins on the prawn.
    for(let j=0;j<(crab?4:3);j++){
      const h=2.012-.069*j,k=1-.059*j;
      const endX=crab?w+.118-.017*j:w+.121-.023*j;
      const endY=crab?2.064-.073*j:2.096-.076*j;
      const blade=(u,v)=>{
        const r=1-v;
        return [s*(w*.639*k*r+endX*v+.028*sin(PI*v)),
          h*r+endY*v+.057*sin(tau*u)*r-.02*sin(PI*v),
          .117*r-(crab?.032:.171)*v+.091*r*cos(tau*u)];
      };
      head.surface((u,v)=>v>.801?brass:j%2?carmine:coral,13,7,blade,metal);
      head.tube(gold,seq(9,t=>blade(.086,t)),[.005,.009,.001],metal,5,9);
    }
    for(let j=0;j<3;j++){
      const line=seq(12,t=>p(.094+.019*j+t*(w*.538),1.878-.023*j+.026*sin(t*PI)-t*.045,.007));
      head.tube(j===0?brass:0x692218,line,[.001,.006,.004,.0003],metal,6,13);
    }
    for(let j=0;j<5;j++){
      head.oval(j%2?brass:0xeeb078,...p(reach-.047+j*.02,1.928+.018*sin(j*.72),.009),.006,.005,.005,0,metal,7);
    }
    // Scalloped mandibles are part of the jaw joint, not fixed whiskers.
    jaw.tube(crab?0xbd5033:0xe4954d,[p(.154,1.85,.014),p(.116,1.79,.028),p(.067,1.769,.055),
      p(.018,1.805,.064)],[.023,.043,.041,.011,.001],metal,10,15);
    jaw.tube(cream,[p(.126,1.842,.049),p(.103,1.798,.067),p(.074,1.775,.086),p(.022,1.807,.061)],
      [.001,.011,.009,.001],metal,6,12);
    for(let j=0;j<2;j++){
      const whisker=[p(.038+j*.03,1.875,.017),[s*(.128+.027*j),1.839-j*.02,.365],
        [s*(.284+.032*j),1.798-j*.051,.364],[s*(.402+.036*j),1.855-.088*j,.292],
        [s*(.378+.047*j),1.898-.098*j,.232]];
      head.tube(j===0?gold:coral,whisker,[.008,.012,.007,.003,.0002],metal,6,20,(u,v)=>.012*v*v);
    }
    if(!crab){
      const feeler=[p(.053,2.044,.014),[s*.136,2.233,.324],[s*.362,2.471,.27],
        [s*.653,2.456,.053],[s*.704,2.313,-.216],[s*.589,2.256,-.376]];
      head.tube((u,v)=>v<.25?coral:gold,feeler,[.018,.015,.009,.006,.002,.0003],metal,7,27,(u,v)=>.041*v*v);
      head.tube(brass,[p(.061,2.053,.031),[s*.095,2.15,.321],[s*.137,2.233,.322]],
        [.018,.023,.009],metal,7,8);
    }
  }
  head.oval(0x3b1820,...front(0,1.834,.004),.086,.029,.016,0,0,16);
  head.tube(brass,[front(-.093,1.852,.011),front(0,1.848,.021),front(.093,1.852,.011)],
    [.003,.012,.003],metal,7,11);
  jaw.oval(0xda7246,...front(0,1.816,.016),.062,.025,.022,0,metal,14);
  if(!crab){
    head.tube(0xd87740,[front(0,1.927,.008),front(0,2.04,.024),[0,2.197,.387]],
      [.021,.029,.001],metal,9,14);
  }
}

// A flared brim protects the sockets. The transverse rib and cheek
// fittings use the same curve as the helmet so they cannot float off.
function helm({surface,tube,oval,form,band},crab){
  const w=crab?.347:.252;
  const dome=(u,v)=>{
    const a=u*tau,z=cos(a),r=.21+.79*cos(v*PI*.5)**.71;
    return [(w+.014*cos(a*12))*sin(a)*r,2.113+.191*v-.181*(1-v)*(1-z)*.563,.221*z*r-.037];
  };
  surface((u,v)=>v<.12||v>.82?brass:crab?0x1b5358:sable,48,11,dome,metal);
  for(let i=0;i<12;i++){
    tube(i%3===0?gold:brass,seq(9,t=>dome(i/12,t)),[.011,.005,.003],metal,5,10);
  }
  tube(gold,seq(42,t=>dome(t,0)),.014,metal,7,48);
  for(const s of sides){
    tube(gold,[[0,2.084,.248],[s*.042,2.155,.221],[s*.085,2.182,.198],
      [s*.136,2.151,.148],[s*(w+.033),2.216,-.043]],[.007,.012,.015,.011,.0004],metal,7,14);
    if(crab)tube(0x9f6437,[[s*.208,2.17,-.06],[s*.34,2.201,.034],[s*.441,2.34,.067],
      [s*.438,2.455,.076]],[.042,.037,.017,.0002],metal,9,11);
  }
  oval(brass,0,2.157,.211,.047,.069,.032,0,metal,15);
  oval(crab?0x399e94:0xb73222,0,2.162,.234,.029,.049,.024,0,metal,13);
  form(brass,[[2.26,.077,.072,-.031],[2.308,.068,.064,-.031],[2.34,.036,.036,-.035]],18,metal);
  band(gold,0,2.31,-.03,.061,.062,.009,metal,18);
  for(let i=-5;i<=5;i++){
    const d=i/5;
    tube(i%3?vermilion:0xd95736,[[.022*d,2.32,-.039],[.047*d,2.444,-.099],
      [.054*d,2.472+.053*d,-.21],[.068*d,2.391+.093*d,-.373],
      [.087*d,2.154+.157*d,-.47-.034*sin(i)]],
    [.006,.018,.014,.008,.0003],fiber,5,16,(u,v)=>.023*v*v);
  }
}
function harness(g,crab){
  const {tube,oval,surface,form,band}=g;
  const dark=crab?0x183e45:sable,c=crab?carmine:coral;
  form(dark,[[.719,.343,.247],[.881,.323,.239],[1.107,.29,.208],[1.315,.368,.242],
    [1.496,.385,.221],[1.577,.342,.196],[1.689,.149,.122],[1.806,.121,.108]],36,silk);
  for(let j=0;j<5;j++){
    const y=.778+.113*j,w=.364-.034*sin(j*.925);
    const scales=(u,v)=>{
      const a=u*tau,step=.101*v+.018*cos(14*a)*(1-v);
      return [(w-.021*v)*sin(a),y+step-.049*cos(a),(.263-.019*v)*cos(a)];
    };
    surface((u,v)=>v<.159?brass:crab?0x29565b:bevel,56,4,scales,metal);
    for(let i=-3;i<=3;i++){
      const a=(i+.5)/14;
      tube(brass,[scales(a,0),scales(a,1)],.004,metal,5,2);
    }
  }
  for(const s of sides){
    tube(sable,[[s*.183,.884,0],[s*.227,.532,.042],[s*.244,.135,.029]],[.164,.141,.096],silk,11,8);
    oval(0x24353e,s*.244,.118,.122,.143,.106,.273,0,0,12);
    oval(gold,s*.229,.523,.169,.12,.142,.044,0,metal,10);
    oval(teal,s*.229,.523,.196,.099,.109,.03,0,metal,11);
    for(const y of [.191,.358,.39])band(brass,s*.238,y,.035,.123,.115,.011,metal,13);
    tube(gold,[[s*.321,1.468,.097],[s*.227,1.367,.221],[0,1.234,.262]],
      [.019,.029,.012],metal,7,11);
    // Scalloped pauldrons above a three joint claw arm.
    for(let j=0;j<3;j++){
      const flap=(u,v)=>{
        const a=tau*u,r=.127+.134*v-.017*j;
        return [s*(.357+.033*j+sin(a)*r),1.669-.102*j-.131*v+
          .044*sin(PI*v)-.079*sin(a)+.015*v*cos(7*a),.019+r*cos(a)];
      };
      surface((u,v)=>v>.84?brass:j===1?teal:dark,28,5,flap,metal);
      tube(gold,seq(28,t=>flap(t,1)),.009,metal,5,29);
      for(let i=-1;i<3;i++)oval(brass,...flap(i/7,.749),.015,.016,.016,0,metal,7);
    }
    tube(c,[[s*.347,1.421,0],[s*.496,1.067,.079],[s*.59,1.362,.289]],
      [.121,.113,.086,.071],metal,13,12);
    for(let i=0;i<3;i++)band(i===2?gold:brass,s*(.529+i*.032),1.141+i*.077,
      .142+i*.054,.098,.112,.021,metal,14);
    const x=.6*s,h=s<0?1.395:1.51;
    const pinch=s>0?.079:crab?.116:.099;
    oval(c,x,h,.331,.123,.155,.105,-s*.239,metal,15);
    for(const a of sides){
      const lip=[ [x+.035*a,h+.021,.354],[x+.098*a,h+.113,.379],
        [x+pinch*a,h+.221,.41],[x+.036*a,h+.277,.428] ];
      tube((u,v)=>v>.826?cream:c,lip,[.068,.057,.038,.017,.0004],metal,11,14);
      for(let j=0;j<3;j++){
        const dx=.066-.008*j;
        tube(cream,[[x+a*dx,h+.134+.028*j,.413],[x+a*(dx-.026),h+.145+.028*j,.425]],
          [.009,.001],0,6,3);
      }
    }
    for(let i=-1;i<=1;i++)tube(c===coral?0xe19c61:0xc26243,[
      [x+i*.046,h-.086,.413],[x+i*.055,h,.433],[x+i*.061,h+.079,.423]],
      [.001,.009,.001],metal,5,7);
    if(crab)for(let j=0;j<3;j++){
      const q=[s*(.637+j*.057),1.053+j*.144,-.312];
      tube(c,[[s*.19,1.21,-.191],q,[s*(.811+j*.075),.68+j*.124,-.1],
        [s*(.769+j*.052),.53+j*.107,.032]],[.043,.051,.033,.004],metal,8,12);
      oval(0xb57446,...q,.054,.061,.062,0,metal,8);
    }
  }
  oval(brass,0,1.358,.233,.149,.15,.044,0,metal,17);
  oval(dark,0,1.358,.26,.13,.132,.042,0,metal,16);
  for(let i=0;i<10;i++){
    const a=i*tau/10;
    oval(i%2?gold:brass,.086*sin(a),1.358+.086*cos(a),.291,.016,.037,.016,-a,metal,8);
  }
  oval(0x45978d,0,1.358,.292,.058,.059,.03,0,metal,12);
  band(brass,0,1.647,0,.231,.19,.019);
  band(0x8d2b20,0,1.688,0,.228,.182,.037,silk);
}

function trident({tube,oval,band,form},crab){
  const p=(x,y,z=0)=>[.6+x,y,.415+z];
  tube(0x693b24,[p(0,.021),p(0,2.432)],.025,0,12,4);
  for(const y of [.065,.106,1.421,1.863,2.18,2.244,2.287])band(brass,...p(0,y),.033,.033,.01,metal,12);
  for(const s of sides){
    tube(brass,[p(0,2.246),p(s*.054,2.361,.004),p(s*.126,2.413,.005),
      p(s*.151,2.561,.004),p(s*.133,crab?2.727:2.619)],
      [.014,.024,.021,.024,.001],metal,8,16);
    tube(gold,[p(s*.043,2.327,.007),p(s*.104,2.336,.01),p(s*.147,2.447,.012)],
      [.004,.009,.002],metal,6,8);
  }
  form((u,v)=>u<.05||u>.95||v>.821?0xf4dda7:0xbc8a48,[
    [2.33,.022,.021,.415,.6],[2.451,.06,.032,.415,.6],[2.57,.052,.03,.415,.6],
    [2.732,.024,.018,.415,.6],[2.861,.001,.001,.415,.6]],12,metal);
  oval(teal,...p(0,2.437,.032),.021,.038,.014,0,metal,10);
}

export function guard(g,crab,head,eyes,jaw){
  visor(head,eyes,jaw,crab);helm(head,crab);
  harness(g,crab);trident(g,crab);
}
