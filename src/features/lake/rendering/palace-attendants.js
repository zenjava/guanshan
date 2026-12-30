import * as T from 'three';
import {metal,silk,light,fiber} from './palace-sculpt.js';
import {robe} from './palace-robes.js';

const {sin,cos,PI}=Math,S=[-1,1],tau=2*PI;
const gold=0xdca557,brass=0xa56c39,ink=0x0c2331,black=0x101421,
  jade=0x297c78,pale=0xd5efe2,rose=0xe4b194;

// All facial details use the same cheek and jaw surface. This keeps the
// lipstick, upper lids and brows attached when the visitor looks sideways.
function features(g,eyes,id,jaw){
  const {sqrt,max,exp,abs,hypot,atan2}=Math;
  const lady=id==='lady',fan=id==='fan';
  const cheek=lady?.186:fan?.193:.181;
  const width=h=>cheek*(1-(fan?.284:lady?.393:.324)*max(0,-h-.099));
  const jawline=fan?.219:lady?.239:.231;
  const delta=fan?-.002:lady?.002:.006;
  const bell=(x,y,w,h)=>exp(-(x*x/(w*w)+y*y/(h*h)));
  const relief=(x,y)=>{
    const d=abs(x);
    const wing=.017*bell(d-.024,y-1.766,.014,.013);
    const philtrum=.004*bell(d-.009,y-1.739,.007,.016);
    return (.033+delta)*bell(x,y-1.808,.019,.07)+.03*bell(x,y-1.769,.022,.023)
      +wing+philtrum+.014*bell(x,y-1.708,.052,.027)
      +.013*bell(d-.098,y-1.776,.048,.042)-.009*bell(d-.078,y-1.823,.049,.036)
      +.01*bell(d-.091,y-1.865,.057,.033)+.019*bell(x,y-1.652,.058,.025)
      -.005*bell(d-.046,y-1.719,.012,.02);
  };
  const point=(x,y,d=0)=>{
    const h=(y-1.814)/jawline,w=width(h);
    return [x,y,.023+.181*sqrt(max(0,1-h*h-x*x/(w*w)))+relief(x,y)+d];
  };
  const skin=new T.Color(lady?0xe7b195:fan?0xdeaa8c:0xe5af9a),red=new T.Color(0xd96d6a),rouge=new T.Color();
  const shade=new T.Color(0x8d453b);
  g.surface(()=>rouge,78,61,(u,v)=>{
    const a=u*tau-.52*sin(u*tau),b=(v-.5)*PI,h=sin(b);
    const x=width(h)*cos(b)*sin(a),y=1.814+jawline*h,d=abs(x);
    const blush=.527*bell(d-.099,y-1.763,.051,.031)+.261*bell(d-.076,y-1.837,.049,.024)
      +.26*bell(x,y-1.766,.035,.023)+.15*max(0,-h);
    rouge.copy(skin).lerp(red,blush).lerp(shade,.32*bell(d-.076,y-1.823,.054,.032)
      +.24*bell(d-.031,y-1.758,.017,.011)+.271*bell(x,y-1.683,.039,.012)
      +.34*bell(d-.144,y-1.922,.072,.08));
    return cos(a)>0?point(x,y):[x,y,.023+.181*cos(a)*cos(b)];
  });
  for(const s of S){
    const p=(x,y,d=.003)=>point(s*x,y,d);
    // Inner and outer corners meet. The upper eyelash extends just past
    // the outer corner, with a fine fold above it.
    const canthus=fan?.034:lady?.034:.037,span=fan?.083:.079;
    const size=fan?.028:lady?.026:.025;
    const lens=(u,v)=>{
      const lid=sin(PI*u),h=1.815+(.005+delta)*u+(size*v-.009)*lid;
      return p(canthus+span*u,h,.004+.009*lid*(.71+.29*sin(PI*v)));
    };
    const iris=new T.Color(),brown=new T.Color(0x713d2b),shadow=new T.Color(0x231b21);
    const white=new T.Color(0xfdebda);
    eyes.surface(()=>iris,34,13,(u,v)=>{
      const dx=(u-.492)*span,dy=(v-.391)*sin(PI*u)*size,r=hypot(dx,dy);
      const shade=.885+.115*cos(atan2(dy,dx)*17);
      iris.copy(brown).multiplyScalar(shade*(1.341-.724*v)).lerp(shadow,
        max(1-T.MathUtils.smoothstep(r,.006,.009),T.MathUtils.smoothstep(r,.011,.014)));
      iris.lerp(white,T.MathUtils.smoothstep(r,.014,.016)).multiplyScalar(.719+.26*sin(PI*v));
      return lens(u,v);
    },0,0,true);
    const lash=[],lid=[],fold=[];
    for(let i=0;i<=12;i++){
      const u=i/12;
      lash.push(lens(u,1));lid.push(lens(u,0));fold.push(lens(u,1.369));
    }
    lash.push(p(canthus+span+.015,1.83+delta,.005));
    eyes.tube(0x30191d,lash,[.0006,.002,.0038,.0034,.0002],0,6,20);
    eyes.tube(0x8d4f49,lid,[.0004,.0011,.0016],0,5,14);
    eyes.tube(0x9a5749,fold,[.0002,.0014,.00025],0,5,14);
    for(let i=0;i<5;i++){
      const u=.689+.059*i,[x,y,z]=lens(u,1);
      eyes.tube(0x30191d,[[x,y,z],[x+s*.004,y+.002,z+.004],[x+s*.008,y+.006,z+.005]],[.0009,.0002],0,4,4);
    }
    const [x,y,z]=lens(.492-s*.071,.596);
    eyes.oval(pale,x,y,z+.002,.0026,.0026,.0018,0,light,8);
    const browY=fan?1.865:lady?1.873:1.868;
    for(let q=-2;q<=2;q++){
      const path=Array.from({length:12},(_,j)=>{
        const t=j/11;
        return p(.034+t*.102,browY+(.012+delta)*sin(t*PI)-.006*t*t+q*.0021*(1-t*t),.003);
      });
      g.tube(q===2?0x75473b:0x4f302c,path,[.0004,.0018,.0013,.0002],fiber,5,13);
    }
    g.tube(0x844438,[p(.011,1.756),p(.02,1.755),p(.028,1.758)],[.0007,.0022,.0006],0,5,8);
    g.tube(0xc87b64,[p(.027,1.754),p(.033,1.76),p(.029,1.768)],[.0003,.0011,.0003],0,5,8);
    for(let j=0;j<5;j++){
      const f=j/4;
      g.tube(j%2?0x2b1e26:0x141322,[p(.007+f*.027,1.989+.003*j,.01),
        p(.067+f*.019,1.968+.004*j,.012),p(.13+.009*f,1.927+.008*f,.009),
        p(.156-.006*f,1.89-.009*f,.009),p(.168-.004*f,1.823-.014*j,.005)],
      [.0015,.004,.006,.002,.0002],fiber,5,14);
    }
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
    const y=1.709+.006*a*a+k*v*(top?.006+.005*bell(abs(a)-.31,0,.204,1):-.011);
    return point(a*.045,y,.003+k*(.003+.003*sin(PI*v)));
  };
  g.surface(0x531b1f,24,3,(u,v)=>{
    const a=2*u-1;
    return point(a*.045,1.709+.006*a*a-.011*(1-a*a)*v,.002);
  },0,0,true);
  g.surface(0xa43845,24,6,(u,v)=>lip(u,v,true),0,0,true);
  jaw.surface(0xd35d62,24,6,(u,v)=>lip(u,v,false),0,0,true);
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
