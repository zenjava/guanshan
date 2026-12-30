import * as T from 'three';
import {sculpt,metal,silk,light} from './palace-sculpt.js';
import {court} from '../domain/palace-court.js';
const {sin,cos,PI}=Math,S=[-1,1];
const gold=0xffcf78,brass=0xcc8f47,red=0xb94433,ink=0x0c2331,black=0x0a1019,
  jade=0x409085,pale=0xd5efe2,glint=0x72fdec,rose=0xf9c9aa;
function robe(g,colour,arms){
  const {form,tube,oval,band}=g;
  form(colour,[[.042,.363,.28],[.08,.454,.375],[.37,.366,.312],[.79,.307,.232],
    [1.12,.229,.175],[1.365,.304,.188],[1.55,.301,.156],[1.64,.113,.117],
    [1.727,.106,.093]],50,silk,.117);
  band(gold,0,1.108,0,.24,.187,.041);
  band(gold,0,.094,0,.461,.379,.012);
  for(const s of S){
    tube(gold,[[s*.156,1.601,.052],[s*.124,1.494,.174],[0,1.334,.206]],.027,metal);
    const [x,y,z]=arms[s>0?1:0];
    tube(colour,[[s*.234,1.481,0],[s*.383,1.201,.088],[x,y-.041,z-.085]],[.142,.155,.134],silk,16,13);
    tube(brass,[[x,y-.057,z-.146],[x,y,z-.057]],.138,metal,12);
    oval(rose,x,y,z,.073,.082,.104,.04);
    for(let i=0;i<4;i++)oval(rose,x+.027*i-.04,y+.018,z+.062,.015,.066,.049,.064);
    for(let j=0;j<2;j++)tube(j?brass:gold,[[s*(.06+.04*j),1.1,.195],[s*.082,.772,.247],
      [s*(.167+.052*j),.411,.294],[s*.252,.094,.318]],.014,metal);
  }
  oval(glint,0,1.091,.209,.047,.078,.031,0,light);
}
function minister(g){
  const {oval,tube,band}=g;
  oval(0x3f513a,0,1.11,-.233,.587,.719,.368,0,0,24);
  for(let i=0;i<6;i++)band(brass,0,.68+i*.13,-.29,.481,.29,.019);
  robe(g,0x2c636f,[[-.237,1.247,.385],[.52,1.398,.267]]);
  oval(0x7b9469,0,1.805,.104,.347,.28,.314,0,0,22);
  oval(0xabc184,0,1.736,.347,.284,.127,.194,0,0,21);
  for(const s of S){
    oval(gold,s*.212,1.884,.321,.096,.096,.078,0,metal);
    oval(black,s*.207,1.885,.357,.076,.079,.059);
    oval(pale,s*.178,1.911,.408,.017,.017,.017,0,light);
    tube(pale,[[s*.109,1.922,.381],[s*.246,1.988,.358],[s*.383,1.951,.276]],
      [.037,.046,.008]);
    tube(pale,[[s*.023,1.675,.49],[s*.219,1.64,.47],[s*.406,1.514,.351]],[.036,.038,.004]);
    oval(ink,s*.06,1.782,.524,.021,.019,.012);
    oval(brass,s*.342,2.121,.029,.36,.033,.067,s*.13,metal);
  }
  oval(ink,0,2.065,0,.29,.184,.236);
  band(gold,0,2.029,0,.295,.232,.023);
  oval(red,0,2.271,0,.064,.08,.064);
  for(let j=-4;j<=4;j++)tube(pale,[[j*.026,1.626,.417],[j*.023,1.455,.419],
    [j*.017,1.266+j*j*.008,.396]],[.027,.036,.004],0,7,7,(u,v)=>.029*v);
  tube(brass,[[.55,.03,.293],[.532,1.659,.282],[.597,2.09,.254]],.041,metal);
  oval(glint,.59,2.12,.27,.099,.141,.1,0,light);
  tube(0xffebba,[[-.487,1.246,.424],[.029,1.319,.418]],.061);
}
// All facial details use the same cheek and jaw surface. This keeps the
// lipstick, upper lids and brows attached when the visitor looks sideways.
function features(g,eyes,lady){
  const {sqrt,max,exp,abs}=Math;
  const width=h=>.192*(1-.29*max(0,-h-.11));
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
  const skin=new T.Color(0xf7c9af),red=new T.Color(0xd96d6a),rouge=new T.Color();
  let blush=0;
  g.surface(()=>rouge.copy(skin).lerp(red,blush),lady?74:48,lady?58:40,(u,v)=>{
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
    const rim=(u,v,d=0)=>p(.035+.089*u,1.818+.011*u+sin(PI*u)*(.034*v-.014),d);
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
    g.oval(glint,s*.198,1.674,.06,.009,.02,.009,0,light,10);
  }
  const lip=(u,v,top)=>{
    const a=2*u-1,k=1-a*a;
    const y=1.708+.009*a*a+k*v*(top?.011+.005*bell(abs(a)-.31,0,.204,1):-.014);
    return point(a*.049,y,.003+k*(.004+.004*sin(PI*v)));
  };
  for(const top of [false,true])g.surface(top?0x9e353b:0xcb5454,24,5,(u,v)=>lip(u,v,top),0,0,true);
  g.tube(0x783036,Array.from({length:11},(_,j)=>lip(j/10,0,true)),[.0005,.0019,.0005],0,5,15);
  if(lady)g.oval(0xbf4533,...point(0,1.919,.003),.007,.014,.004,0,metal,12);
}
function attendant(g,id,eyes){
  const {oval,tube,band,surface}=g;
  const fan=id==='fan',lady=id==='lady',colour=fan?0x146e7d:lady?0x397c99:0xa43c54;
  robe(g,colour,[[-.159,1.27,.325],[.153,1.315,.364]]);
  oval(black,0,1.856,-.076,.235,.263,.184);
  for(const s of S){
    tube(black,[[s*.138,1.956,-.115],[s*.174,1.61,-.188],[s*.24,1.269,-.24]],
      [.087,.083,.021],0,10,12,(u,v)=>.034*v);
    oval(black,s*.115,2.094,-.04,.132,.134,.119);
    oval(gold,s*.191,2.061,.059,.079,.046,.038,s*.46,metal);
    oval(glint,s*.239,1.777,.013,.019,.065,.021,0,light);
  }
  features(g,eyes,lady);
  band(gold,0,1.993,0,.19,.143,.015);
  for(let i=-2;i<=2;i++)oval(i%2?gold:glint,i*.053,2.052,.109,.027,.113-.02*Math.abs(i),.023,-i*.32,metal);
  if(fan){
    surface((u,v)=>v>.913?gold:0x87d9bb,26,5,(u,v)=>{
      const a=(u-.5)*2.38;
      return [-.16+.484*v*sin(a),1.256+.484*v*cos(a),.447+.03*sin(u*PI*26)];
    },silk,0,true);
    for(let j=-6;j<=6;j++)tube(gold,[[-.16,1.256,.462],[-.16+.496*sin(j*.19),1.256+.496*cos(j*.19),.462]],.007,metal,5);
  }else if(lady){
    oval(gold,0,1.276,.451,.373,.033,.194,0,metal);
    oval(glint,0,1.438,.434,.144,.144,.144,0,light,21);
  }else{
    tube(jade,[[-.456,1.22,.445],[.458,1.428,.445]],.033);
    for(let j=0;j<6;j++)oval(ink,-.195+j*.077,1.279+j*.017,.474,.013,.013,.01);
  }
}
function guard(g,crab){
  const {oval,tube,band}=g,c=crab?0xa6402f:0xe07041;
  for(const s of S){
    tube(ink,[[s*.214,.926,0],[s*.232,.532,.042],[s*.259,.154,.029]],[.16,.148,.096],silk);
    oval(0x24353e,s*.261,.111,.099,.168,.129,.29);
    oval(gold,s*.236,.533,.164,.131,.151,.06,0,metal);
    for(let i=0;i<4;i++)oval(i%2?c:brass,s*.349,1.541-i*.086,0,.244,.117,.241,-s*.34,metal);
    tube(c,[[s*.302,1.446,0],[s*.57,1.096,.062],[s*.597,1.444,.268]],[.138,.105,.096],metal);
    oval(c,s*.59,1.531,.313,.159,.179,.128,.1,metal);
    for(const a of S)tube(c,[[s*.593,1.541,.339],[s*.605+a*.099,1.736,.353],
      [s*.61+a*.038,1.83,.394]],[.073,.062,.005],metal);
    if(crab)for(let j=0;j<3;j++)tube(c,[[s*.21,1.205,-.194],
      [s*(.665+j*.053),1.081+j*.136,-.288],[s*(.834+j*.063),.684+j*.119,-.105]],
    [.052,.068,.006],metal);
  }
  oval(ink,0,1.203,0,.361,.537,.259);
  for(let i=0;i<6;i++)band(i%2?brass:c,0,.909+i*.101,0,.348,.261,.054);
  oval(gold,0,1.362,.267,.179,.188,.052,0,metal);
  oval(azureStone,0,1.365,.311,.064,.086,.018,0,metal);
  oval(c,0,1.866,.012,crab?.427:.252,.22,.232,0,metal,20);
  for(const s of S){
    const x=s*(crab?.252:.139);
    tube(c,[[x,1.899,.125],[x*1.182,2.052,.217]],.036);
    oval(black,x*1.182,2.052,.217,.076,.087,.079);
    oval(glint,x*1.182-s*.017,2.074,.279,.024,.021,.023,0,light);
    if(!crab)tube(gold,[[s*.051,1.926,.244],[s*.152,2.376,.308],[s*.47,2.596,.145],[s*.656,2.451,-.071]],
      [.02,.017,.013,.003],metal,7,18,(u,v)=>v*v*.07);
    tube(gold,[[s*.134,1.85,.221],[s*.253,1.746,.267],[s*.296,1.793,.349]],[.022,.016,.004],metal);
  }
  oval(gold,0,2.048,0,.216,.087,.164,0,metal);
  tube(red,[[0,2.101,0],[0,2.298,-.055],[0,2.281,-.319]],[.065,.036,.004],silk);
  tube(brass,[[.631,.023,.417],[.631,2.783,.417]],.028,metal);
  for(const i of [-1,0,1])tube(gold,[[.631,2.371,.417],[.631+i*.132,2.519,.417],
    [.631+i*.163,2.916-.217*Math.abs(i),.417]],[.045,.045,.002],metal);
}
const azureStone=0x43d3cd;
export function retinue(root,mat){
  const people=court.slice(1).map(v=>{
    const g=sculpt(),node=new T.Group();
    let eyes;
    root.add(node);node.name=v.title+' · '+v.name;node.position.set(v.x,v.y,v.z);node.rotation.y=v.yaw;
    if(v.id==='turtle')minister(g);
    else if(v.id==='shrimp'||v.id==='crab')guard(g,v.id==='crab');
    else {eyes=sculpt();attendant(g,v.id,eyes)}
    const m=g.mesh(node,mat,node.name);
    const gaze=eyes?.mesh(m,mat,'含笑眉眼',[0,1.824,.167]);
    m.scale.setScalar(1.056);return {v,m,node,gaze};
  });
  return (t,who,nod)=>{
    for(let i=0;i<people.length;i++){
      const {v,m,node,gaze}=people[i];
      if(gaze){
        const blink=(t+i*.791)%4.07;
        gaze.scale.y=1-.962*Math.exp(-((blink-.21)**2)/.0048);
      }
      const salute=who===v.id;
      node.rotation.y=v.yaw+.044*sin(t*.717+i);
      m.rotation.x=.009*sin(t*1.312+i)+(salute ? .094*nod : 0);
      m.scale.y=1.056+.007*sin(t*1.613+i*.81);
    }
  };
}
