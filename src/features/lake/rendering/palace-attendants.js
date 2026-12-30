import * as T from 'three';
import {metal,silk,light,fiber} from './palace-sculpt.js';
import {robe} from './palace-robes.js';

const {sin,cos,PI}=Math,S=[-1,1],tau=2*PI;
const gold=0xdca557,brass=0xa56c39,ink=0x0c2331,black=0x101421,
  jade=0x297c78,pale=0xd5efe2,rose=0xe4b194;

// All facial details use the same cheek and jaw surface. This keeps the
// lipstick, upper lids and brows attached when the visitor looks sideways.
function features(g,eyes,id,jaw){
  const {sqrt,max,exp,abs}=Math;
  const lady=id==='lady',fan=id==='fan';
  const width=h=>(lady?.192:fan?.198:.187)*(1-(fan?.235:.302)*max(0,-h-.11));
  const bell=(x,y,w,h)=>exp(-(x*x/(w*w)+y*y/(h*h)));
  const relief=(x,y)=>{
    const d=abs(x);
    return .027*bell(x,y-1.803,.023,.061)+.035*bell(x,y-1.769,.025,.021)
      +.014*bell(d-.027,y-1.764,.015,.013)+.011*bell(x,y-1.718,.057,.026)
      +.012*bell(d-.103,y-1.769,.056,.039)-.008*bell(d-.078,y-1.823,.051,.034)
      +.013*bell(x,y-1.649,.058,.025);
  };
  const point=(x,y,d=0)=>{
    const h=(y-1.814)/.234,w=width(h);
    return [x,y,.023+.181*sqrt(max(0,1-h*h-x*x/(w*w)))+relief(x,y)+d];
  };
  const skin=new T.Color(lady?0xe7b195:fan?0xdeaa8c:0xe5af9a),red=new T.Color(0xd96d6a),rouge=new T.Color();
  let blush=0;
  g.surface(()=>rouge.copy(skin).lerp(red,blush),74,53,(u,v)=>{
    const a=u*PI*2-.52*sin(u*PI*2),b=(v-.5)*PI,h=sin(b);
    const x=width(h)*cos(b)*sin(a),y=1.814+.234*h,d=abs(x);
    blush=.42*bell(d-.109,y-1.77,.052,.033)+.24*bell(d-.081,y-1.837,.052,.029)
      +.22*bell(x,y-1.764,.035,.022)+.11*max(0,-h);
    return cos(a)>0?point(x,y):[x,y,.023+.181*cos(a)*cos(b)];
  });
  for(const s of S){
    const p=(x,y,d=.003)=>point(s*x,y,d);
    // Inner and outer corners meet. The upper eyelash extends just past
    // the outer corner, with a fine fold above it.
    const rim=(u,v,d=0)=>p(.035+.089*u,1.818+(fan?.006:lady?.011:.016)*u+sin(PI*u)*(.03*v-.012),d);
    eyes.surface(0xffedd6,18,5,(u,v)=>rim(u,v,.003+.005*sin(PI*u)*sin(PI*v)),0,0,true);
    const lash=[],lid=[],fold=[];
    for(let i=0;i<=9;i++){
      lash.push(rim(i/9,1,.006));lid.push(rim(i/9,0,.005));fold.push(rim(i/9,1.32,.003));
    }
    lash.push(p(.139,1.842,.002));
    eyes.tube(0x351f23,lash,[.001,.004,.005,.004,.0006],0,6,19);
    eyes.tube(0x6a3832,lid,[.0005,.0017,.002],0,5,13);
    eyes.tube(0xc7785f,fold,[.0005,.0017,.0006],0,5,13);
    const [x,y,z]=p(.076,1.825,.009);
    eyes.oval(0x402521,x,y,z,.016,.0165,.005,0,0,15);
    eyes.oval(0x75422b,x,y-.002,z+.003,.012,.014,.004,0,0,13);
    eyes.oval(0x1a1820,x,y,z+.006,.008,.011,.004);
    eyes.oval(pale,x-.004,y+.005,z+.01,.0032,.0031,.0018,0,light,8);
    g.tube(0x522c24,[p(.032,1.864),p(.055,1.87),p(.099,1.883),p(.131,1.877),p(.148,1.868)],
      [.0028,.0054,.0056,.0029,.0004],0,7,16);
    g.tube(0x8d493e,[p(.014,1.753),p(.022,1.754),p(.029,1.758)],[.0009,.0026,.0005],0,5,7);
    g.tube(black,[[s*.008,2.013,.109],[s*.086,1.976,.146],[s*.152,1.922,.112],
      [s*.177,1.864,.077],[s*.171,1.771,.084]],[.021,.033,.023,.019,.002],0,10,22);
    g.oval(rose,s*.183,1.788,.027,.026,.05,.024,-s*.16);
    g.tube(gold,[[s*.197,1.759,.058],[s*.198,1.686,.061]],.003,metal);
    g.oval(jade,s*.198,1.674,.06,.012,.022,.012,0,metal,11);
    for(const q of [-1,1]){
      g.tube(gold,[[s*.197,1.742,.063],[s*(.198+q*.017),1.696,.067],[s*.198,1.646,.066]],
        [.001,.0028,.001],metal,5,9);
    }
    g.oval(pale,s*.198,1.638,.06,.007,.01,.007,0,light,9);
    for(let i=-1;i<=1;i++)g.tube(i===0?0x171a25:black,[[s*(.17+.005*i),1.899,.087],
      [s*(.164+.008*i),1.767,.105],[s*(.188+.007*i),1.666,.097],
      [s*(.159-.009*i),1.602+.014*i,.127]],[.006,.005,.002,.0002],fiber,5,13,(u,v)=>.007*v*v);
  }
  const lip=(u,v,top)=>{
    const a=2*u-1,k=1-a*a;
    const y=1.708+.009*a*a+k*v*(top?.011+.005*bell(abs(a)-.31,0,.204,1):-.014);
    return point(a*.049,y,.003+k*(.004+.004*sin(PI*v)));
  };
  g.surface(0x531b1f,24,3,(u,v)=>{
    const a=2*u-1;
    return point(a*.049,1.708+.009*a*a-.014*(1-a*a)*v,.002);
  },0,0,true);
  g.surface(0x902732,24,6,(u,v)=>lip(u,v,true),0,0,true);
  jaw.surface(0xc1424f,24,6,(u,v)=>lip(u,v,false),0,0,true);
  g.tube(0x783036,Array.from({length:11},(_,j)=>lip(j/10,0,true)),[.0005,.0019,.0005],0,5,15);
  if(lady)g.oval(0xbf4533,...point(0,1.919,.003),.007,.014,.004,0,metal,12);
}

function ornaments(g,id){
  const {oval,tube,band}=g,lady=id==='lady',fan=id==='fan';
  const petal=lady?0x87cde1:fan?0x9cdcc1:0xe57465;
  oval(black,0,1.865,-.064,.213,.244,.185,0,fiber,28);
  if(!fan){
    oval(black,0,2.093,-.093,.156,.146,.149,0,fiber,22);
    band(gold,0,2.08,-.087,.161,.149,.009);
    if(lady)tube(black,[[-.131,2.095,-.088],[-.098,2.219,-.106],[.015,2.263,-.104],
      [.117,2.197,-.09],[.142,2.092,-.092]],[.038,.053,.042,.053,.044],fiber,11,21);
    else oval(0x8f2f37,0,2.227,-.097,.053,.045,.061,0,silk,14);
  }
  for(const s of S){
    tube(black,[[s*.142,1.949,-.078],[s*.153,1.627,-.157],[s*.21,1.328,-.197]],
      [.079,.067,.012],fiber,12,14,(u,v)=>.028*v);
    if(fan){
      oval(black,s*.149,2.082,-.026,.103,.107,.102,s*.47,fiber,20);
      tube(jade,[[s*.237,2.016,.006],[s*.171,2.125,.071],[s*.087,2.153,.022]],
        [.009,.017,.006],silk,7,12);
    }
    for(let j=0;j<9;j++){
      const r=j/8;
      tube(j%2?0x1c1b24:0x14141d,[[s*(.001+.047*r),2.006-.019*r,.101+.013*r],
        [s*(.063+.064*r),2.066-.103*r,.081+.023*r],[s*(.147+.045*r),2.013-.114*r,.038+.03*r],
        [s*(.18+.027*r),1.943-.11*r,-.04],[s*.145,1.82-.13*r,-.134]],
      [.007,.012,.013,.009,.003],fiber,6,13);
    }
    const scale=fan?1.08:lady?.81:s<0?1.22:.61;
    const x=s*.179,y=2.023,z=.092;
    for(let i=0;i<7;i++){
      const a=i*tau/7;
      oval(i%2?petal:gold,x+scale*.043*sin(a),y+scale*.043*cos(a),z,
        .016*scale,.043*scale,.018,-a,metal,10);
    }
    oval(brass,x,y,z+.014,.031*scale,.031*scale,.022,0,metal,13);
    oval(lady?jade:0xe6d8bb,x,y,z+.033,.019*scale,.018*scale,.013,0,metal,12);
    for(let j=0;j<2;j++){
      const X=.223+.022*j,H=y-(.164+.082*j)*(fan?.66:1);
      tube(gold,[[s*.165,y,.088],[s*X,y-.028,.053],[s*X,H,.055]],.0028,metal,5,9);
      for(let i=1;i<=4;i++){
        const h=H+(y-H-.052)*i/5;
        oval(i%2?gold:0xe0dac6,s*X,h,.055,.006,.007,.006,0,metal,7);
      }
      oval(petal,s*X,H-.011,.055,.011,.027,.01,0,metal,10);
    }
  }
  band(gold,0,1.998,-.024,.19,.152,.008);
  const count=lady?6:3;
  for(let i=-count;i<=count;i++){
    const a=i/count,h=2.055-(a*a)*.028;
    const x=a*.144,z=.12-a*a*.046;
    oval(i%2?gold:petal,x,h,z,.014,(lady?.084:.05)-.032*a*a,.017,-a*.72,metal,11);
    oval(0xe7d8c6,x,h-.031,z+.019,.009,.009,.008,0,metal,9);
  }
  if(lady){
    for(const s of S)tube(gold,[[0,1.937,.176],[s*.057,1.962,.161],[s*.131,1.984,.113],
      [s*.184,2.028,.072]],[.002,.004,.004,.002],metal,5,12);
    oval(brass,0,1.954,.174,.02,.026,.012,0,metal);
    oval(jade,0,1.954,.189,.012,.02,.008,0,metal);
  }
}

function fanProp({tube,oval,surface}){
  const fold=(u,v,d=0)=>{
    const a=(u-.54)*2.17-.111,r=.456*v;
    return [-.183+r*sin(a),1.226+r*cos(a),.429+.018*cos(u*tau*12)*v+d];
  };
  surface((u,v)=>v>.958||v<.43?brass:v<.492?0x296d71:0x76ba9d,72,13,(u,v)=>fold(u,.289+.711*v),silk,0,true);
  for(let j=0;j<=12;j++){
    const end=j===0||j===12;
    tube(end?brass:gold,[fold(j/12,-.123),fold(j/12,1.024,.002)],
      end?[.012,.009]:[.005,.0028],metal,end?7:5,4);
  }
  for(const v of [.589,.907,.926]){
    const line=Array.from({length:49},(_,j)=>fold(j/48,v+.043*sin(j*PI/4),.004));
    tube(v<.8?0x28565e:gold,line,.0029,metal,5,64);
  }
  for(let i=2;i<=10;i+=2){
    const u=i/12;
    for(const s of S)tube(0x356a68,[fold(u,.61,.005),fold(u+s*.037,.747,.013),
      fold(u+s*.017,.824,.014),fold(u,.772,.006)],[.002,.005,.004,.001],silk,5,10);
    oval(gold,...fold(u,.755,.01),.012,.026,.007,-(u-.5)*2,metal,8);
  }
  oval(brass,...fold(.5,0,.026),.028,.028,.014,0,metal);
}
function pearlProp({form,oval,band}){
  form(0xb58343,[[1.25,.06,.051,.43],[1.274,.298,.149,.43],[1.286,.327,.193,.43],
    [1.317,.361,.217,.43],[1.337,.36,.216,.43],[1.341,.111,.112,.43]],44,metal);
  band(gold,0,1.331,.43,.36,.217,.008);
  for(let j=0;j<12;j++){
    const a=tau*j/12;
    oval(j%2?jade:gold,.166*cos(a),1.346,.43+.16*sin(a),.047,.045,.045,-cos(a)*.533,metal,10);
  }
  const sea=new T.Color(0x217473),shimmer=new T.Color(0x9fe9da),tone=new T.Color();
  oval((u,v)=>tone.copy(sea).lerp(shimmer,.385+.31*v+.12*sin(tau*u*4+7*v)),
    0,1.483,.427,.141,.141,.141,0,metal,28);
  oval(0x8ce9d5,-.048,1.551,.539,.016,.026,.013,-.49,light,12);
}
function fluteProp({tube,oval}){
  const p=(u,d=0)=>[-.456+.914*u,1.214+.214*u,.438+d];
  tube(0x276969,[p(0),p(1)],.026,0,15);
  for(const u of [0,.062,.085,.223,.72,.885,.934,.977]){
    tube(u===0||u===.977?brass:gold,[p(u),p(u+.015)],.03,metal,12);
  }
  for(let j=0;j<7;j++)oval(ink,...p(.283+j*.076,.025),.01,.01,.004,0,0,10);
  for(let i=-2;i<=2;i++){
    tube(i%2?brass:0xce363e,[p(.068,.014),[-.407+i*.002,1.153,.418],
      [-.376+i*.005,1.06,.408],[-.421+i*.009,.932+.014*i,.38]],[.002,.005,.009,.001],silk,6,11,(u,v)=>.018*v*v);
  }
  oval(jade,-.399,1.14,.42,.028,.037,.026,0,metal);
}

export function attendant(g,id,head,eyes,jaw){
  const fan=id==='fan',lady=id==='lady';
  const colour=fan?0x156f76:lady?0x397594:0xa43c54;
  const hands=fan?[[-.185,1.241,.393],[.055,1.259,.271]]:
    lady?[[-.152,1.218,.391],[.148,1.221,.391]]:[[-.207,1.237,.364],[.141,1.321,.365]];
  robe(g,id,colour,hands);
  features(head,eyes,id,jaw);
  ornaments(head,id);
  if(fan)fanProp(g);
  else if(lady)pearlProp(g);
  else fluteProp(g);
}
