import { pivot,coachwork,finish,allTerrainWheel,brakeLights,black,rubber,graphite,steel,bright,glass,
  bronze,light,amber,redLamp,CLEAR_COAT } from './ride-auto-kit.js';

const enamel=finish(0x116055,.239,.41,0,CLEAR_COAT),dark=finish(0x163a38,.32,.36);
const ivory=finish(0xffe8b9,.33,.23),saddle=finish(0x48372b,.79,.025);
const orange=finish(0xd75c1e,.37,.22),forkGold=finish(0xe4ac51,.26,.67);
const {sin,cos,PI}=Math;
const frontRadius=.35,rearRadius=.327;
const seatOffset=[0,.87,-.16],stem=[0,1.125,.42];
const forkAngle=Math.atan2(stem[2]-.75,stem[1]-frontRadius);
const forkLength=Math.hypot(stem[2]-.75,stem[1]-frontRadius);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

function makeWheel(parent,front){
  const b=coachwork();
  const radius=front?frontRadius:rearRadius,w=front?.109:.155,rim=front?.262:.224;
  allTerrainWheel(b,radius,w,rim,true);
  b.axle([[-.032,rim-.004],[-.027,rim+.006],[.027,rim+.006],[.032,rim-.004],
    [.024,rim-.019],[-.024,rim-.019],[-.032,rim-.004]],graphite);
  b.hub(0,.114,.048,graphite);
  b.hub(0,.185,.023,steel,12);
  for(const s of [-1,1]){
    b.ring(s*.031,rim-.004,.0035,bronze);
    b.hub(s*.036,.014,.059,steel,24);
    for(let j=0;j<18;j++){
      const a=PI*(j+(s>0?.5:0))/9,h=a+(j%2?.41:-.41);
      b.rod([s*.037,.053*cos(h),.053*sin(h)],[s*.014,(rim-.013)*cos(a),(rim-.013)*sin(a)],
        .0025,bright,.00185,5);
      b.hub(s*.046,.006,.0044,bright,6,.051*cos(h),.051*sin(h));
    }
  }
  const side=front?1:-1,r=front?.147:.123;
  b.axle([[side*.071,r-.038],[side*.071,r],[side*.077,r],
    [side*.077,r-.038],[side*.071,r-.038]],steel,34);
  for(let i=0;i<8;i++){
    const a=PI*i/4;
    b.rod([side*.069,.045*cos(a+.265),.045*sin(a+.265)],[side*.076,(r-.03)*cos(a),(r-.03)*sin(a)],
      .015,graphite,.009,6);
    b.hub(side*.081,.009,.0062,bronze,7,(r-.033)*cos(a),(r-.033)*sin(a));
    for(let j=0;j<3;j++){
      const t=a+PI*j/12;
      b.hub(side*.077,.003,.0045,black,6,(r-.012)*cos(t),(r-.012)*sin(t));
    }
  }
  if(!front){
    b.hub(.093,.014,.118,graphite,26);
    b.ring(.102,.104,.009,bronze,30);
    for(let j=0;j<10;j++){
      const a=PI*j/5;
      b.hub(.101,.005,.015,black,8,.082*cos(a),.082*sin(a));
      b.hub(.106,.012,.006,bright,6,.059*cos(a),.059*sin(a));
    }
  }
  return b.make(parent,front?'前轮 · 交叉钢丝辐条':'后轮 · 链盘');
}

function chassis(b){
  // Tubular spine, engine cradle and pannier rail.
  for(const s of [-1,1]){
    b.pipe([[s*.064,.921,.414],[s*.098,.767,.31],[s*.129,.578,.27],
      [s*.13,.307,.185],[s*.118,.277,-.079],[s*.095,.459,-.196],
      [s*.103,.707,-.236],[s*.089,.838,.109],[s*.064,.921,.414]],.021,dark,8,42);
    b.pipe([[s*.093,.387,-.14],[s*.118,.663,-.487],[s*.104,.824,-.883],
       [s*.095,.833,-.96]],.015,graphite);
    b.rod([s*.113,.689,-.171],[s*.12,.823,-.871],.014,steel);
    b.pipe([[s*.074,.79,-.519],[s*.152,.853,-.693],[s*.15,.858,-.902],
      [s*.083,.813,-.947]],.011,steel);
    b.rod([s*.11,.405,-.111],[s*.24,.372,-.116],.014,steel);
    b.box([s*.194,.377,-.115],[.095,.027,.071],rubber,.006);
    for(let n=-2;n<=2;n++)b.box([s*(.194+n*.017),.392,-.115],[.011,.006,.069],steel);
    b.rod([s*.1,.725,.176],[s*.056,.885,.405],.019,steel);
    b.pipe([[s*.076,.78,.33],[s*.19,.73,.345],[s*.203,.545,.28],
       [s*.172,.411,.184],[s*.107,.389,.095]],.014,graphite);
    b.panel([[-.526,.786],[-.355,.684],[-.128,.612],[-.095,.692],[-.237,.745]],.031,enamel,s*.103,.008);
    b.hub(s*.128,.011,.0085,bright,6,.682,-.218);
  }
  b.hub(0,.257,.051,graphite,24,.435,-.085);
  b.hub(0,.275,.025,steel,8,.435,-.085);
  b.rod([0,.446,-.371],[0,.712,-.203],.029,steel);
  b.spring([0,.479,-.36],[0,.694,-.222],.051,.009,orange,9);
  // Crankcase, cooling fins and the metal undertray.
  b.hub(0,.229,.133,graphite,24,.429,.061);
  for(const s of [-1,1]){
    b.hub(s*.12,.041,.114,steel,25,.428,.054);
    b.hub(s*.146,.022,.087,graphite,25,.428,.054);
    b.ring(s*.158,.076,.004,steel,24,.428,.054);
    b.hub(s*.161,.013,.046,graphite,18,.428,.054);
    for(let i=0;i<7;i++){
      const t=PI*2*i/7;
      b.hub(s*.141,.015,.007,bright,6,.428+.098*cos(t),.054+.098*sin(t));
    }
  }
  b.box([0,.59,.144],[.181,.247,.172],black,.013,[.309,0,0]);
  for(let i=0;i<9;i++){
    b.box([0,.527+i*.017,.124+i*.0053],[.21,.011,.186],i===8?bronze:steel,.004,[.309,0,0]);
  }
  b.box([0,.675,.316],[.28,.197,.045],rubber,.006,[-.214,0,0]);
  for(let i=0;i<9;i++)b.box([0,.61+i*.018,.359-i*.0039],[.233,.006,.013],graphite);
  b.panel([[-.129,.273],[.167,.254],[.269,.332],[.247,.41],[.169,.307],[-.093,.308]],.294,steel,0,.006);
  // Stepped header, heat shield and muffler.
  b.pipe([[-.082,.654,.209],[-.116,.599,.289],[-.146,.391,.217],
    [-.143,.327,.028],[-.114,.337,-.212],[-.141,.61,-.474],[-.179,.678,-.673]],.021,bronze,9,38);
  b.rod([-.172,.642,-.558],[-.178,.804,-.945],.064,steel,.052,18);
  b.rod([-.178,.804,-.941],[-.178,.823,-.989],.055,graphite,.043,16);
  b.rod([-.178,.816,-.98],[-.178,.832,-1.008],.033,black,.03,14);
  b.rod([-.172,.648,-.562],[-.172,.668,-.611],.067,graphite,.067);
  b.rod([-.178,.769,-.856],[-.178,.783,-.89],.06,graphite,.06);
}

function fairing(b){
  b.loft([[-.193,.707,.043,.022],[-.093,.744,.108,.048],[.014,.819,.143,.11],
    [.206,.837,.18,.147],[.339,.826,.143,.134],[.43,.804,.019,.012]],enamel);
  b.rod([0,.978,.167],[0,.993,.167],.049,steel,.046,22);
  b.rod([0,.993,.167],[0,.997,.167],.031,graphite,.033,16);
  b.loft([[-.936,.83,.02,.01],[-.824,.817,.114,.052],[-.627,.797,.129,.061],
    [-.37,.745,.129,.059],[-.168,.718,.114,.056],[-.021,.736,.093,.066],
    [.081,.819,.016,.03]],saddle,.56);
  for(const s of [-1,1]){
    b.pipe([[s*.094,.858,-.816],[s*.116,.836,-.589],[s*.113,.794,-.365],
      [s*.104,.76,-.181],[s*.086,.77,-.067],[s*.067,.798,.025]],.0037,ivory,5,20);
    // Layered, tapered fairing flanks with a flowing ceramic pinstripe.
    const flank=(u,v)=>{
      const x=.121+.079*sin(u*PI*.86)+.025*sin(v*PI);
      return [s*x,.646+.107*u+.18*v+.038*sin(PI*u),-.055+.36*u+.053*v];
    };
    b.skin(16,8,flank,enamel);
    b.skin(16,2,(u,v)=>{
      const p=flank(u,.36+.27*u+.117*v);
      p[0]+=s*.002;
      return p;
    },ivory);
    b.skin(13,2,(u,v)=>{
      const p=flank(.17+u*.83,.302+.221*u+.032*v);
      p[0]+=s*.003;
      return p;
    },bronze);
    b.pipe([[s*.1,.826,-.661],[s*.111,.849,-.82],[s*.126,.9,-.961]],.009,graphite);
    b.rod([s*.073,.81,-.92],[s*.182,.802,-.922],.011,black);
    b.oval([s*.178,.802,-.928],[.039,.019,.023],amber);
  }
  b.loft([[-1.05,.851,.018,.01],[-.95,.841,.131,.023],[-.724,.789,.112,.038],[-.53,.719,.086,.02]],enamel);
  b.box([0,.807,-.959],[.207,.048,.069],black,.015);
  b.box([0,.817,-.998],[.181,.032,.025],redLamp,.011);
  b.box([0,.732,-.994],[.158,.121,.021],rubber,.006,[.264,0,0]);
  // Short under-seat rack and a strapped canvas tool roll.
  b.box([0,.884,-.839],[.295,.027,.201],graphite,.009);
  b.rod([-.172,.948,-.83],[.172,.948,-.83],.071,dark,.071,20);
  for(const x of [-.121,.121]){
    b.hub(x,.03,.074,saddle,16,.948,-.83);
    b.box([x,.951,-.902],[.035,.041,.014],bronze,.005);
    b.box([x,.951,-.91],[.022,.026,.008],saddle,.002);
    const side=Math.sign(x);
    b.ring(side*.173,.054,.006,dark,16,.948,-.83);
    b.ring(side*.175,.029,.004,graphite,16,.948,-.83);
    b.hub(side*.177,.006,.016,saddle,12,.948,-.83);
  }
}

function rearArm(parent){
  const b=coachwork();
  const dy=rearRadius-.435,dz=-.75+.085;
  for(const s of [-1,1]){
    b.panel([[0,.047],[dz-.012,dy+.034],[dz-.035,dy-.018],[-.11,-.057],[.02,-.037]],
      .037,graphite,s*.122,.004);
    b.hub(s*.128,.05,.031,steel,14,dy,dz);
    b.hub(s*.151,.024,.014,bright,6,dy,dz);
  }
  b.rod([.104,.061,0],[.104,dy+.117,dz],.009,steel,.009,6);
  b.rod([.104,-.05,0],[.104,dy-.117,dz],.009,steel,.009,6);
  for(let i=1;i<22;i++){
    const t=i/22;
    b.hub(.111,.011,.008,bronze,6,.061+t*(dy+.056),dz*t);
    b.hub(.111,.011,.008,bronze,6,-.05+t*(dy-.067),dz*t);
  }
  b.box([-.084,dy+.057,dz+.096],[.039,.072,.057],bronze,.011);
  const swing=pivot(parent,'后摇臂',[0,.435,-.085]);
  b.make(swing,'链条与后制动');
  const wheel=makeWheel(swing,false);
  wheel.position.set(0,dy,dz);
  return {wheel,swing};
}

function steering(group){
  const root=pivot(group,'前叉倾角',stem);
  root.rotation.x=forkAngle;
  const head=pivot(root,'转向柱');
  const upper=coachwork();
  for(const s of [-1,1]){
    upper.rod([s*.102,-.074,0],[s*.102,-.552,0],.028,forkGold,.024,16);
    upper.rod([s*.102,-.503,0],[s*.102,-.544,0],.029,graphite,.029);
    upper.rod([s*.102,-.083,0],[s*.102,-.065,0],.03,steel,.029);
  }
  for(const y of [-.113,-.237])upper.box([0,y,0],[.273,.032,.072],graphite,.013);
  upper.rod([0,-.221,0],[0,-.024,0],.027,steel);
  upper.make(head,'倒置液压叉');
  const axle=pivot(head,'前轮行程',[0,-forkLength,0]);
  const lower=coachwork();
  for(const s of [-1,1]){
    lower.rod([s*.102,0,0],[s*.102,.444,0],.018,bright,.018,12);
    lower.rod([s*.102,-.012,0],[s*.102,.13,0],.028,graphite,.024);
    lower.hub(s*.104,.049,.029,graphite);
    lower.hub(s*.132,.009,.017,bright,6);
    lower.box([s*.102,.132,.026],[.059,.24,.031],ivory,.01);
  }
  lower.box([.082,.089,-.111],[.045,.116,.052],bronze,.014,[-.45,0,0]);
  lower.make(axle,'制动与叉芯');
  const mud=pivot(axle,'前挡泥板');
  mud.rotation.x=-forkAngle;
  const guard=coachwork();
  guard.skin(8,26,(u,v)=>{
    const a=-1.27+2.155*v,r=.403+.016*sin(PI*u)+.027*v**3;
    return [(u-.5)*(.151+.022*v),r*cos(a),r*sin(a)];
  },enamel);
  for(const s of [-1,1]){
    guard.pipe([[s*.081,.212,-.101],[s*.076,.342,-.203],[s*.073,.396,-.081]],.009,graphite);
    guard.pipe([[s*.075,.306,-.271],[s*.075,.39,-.127],[s*.075,.403,.013],[s*.078,.36,.196],
      [s*.086,.273,.33]],.005,bronze);
  }
  guard.make(mud,'弧形挡泥瓦');
  const wheel=makeWheel(axle,true);
  const bars=pivot(head,'车把');
  bars.rotation.x=-forkAngle;
  const b=coachwork();
  for(const s of [-1,1]){
    b.pipe([[0,-.049,0],[s*.125,-.046,.024],[s*.209,.022,.068],[s*.318,.004,.011],[s*.441,0,-.012]],
       .014,steel,8,20);
    b.rod([s*.309,.004,.013],[s*.447,0,-.015],.021,rubber,.018,12);
    b.rod([s*.321,.028,.042],[s*.439,.029,.041],.0068,bright);
    b.pipe([[s*.296,0,.033],[s*.332,.007,.079],[s*.435,.01,.064],[s*.459,0,-.007]],.013,graphite);
    b.box([s*.387,.005,.069],[.113,.068,.018],ivory,.008,[.23,s*.195,0]);
    b.box([s*.287,.01,.027],[.043,.055,.061],rubber,.008);
    b.rod([s*.242,.008,.036],[s*.335,.181,.012],.008,graphite);
    b.oval([s*.346,.182,.017],[.067,.044,.021],rubber,[0,s*.202,-s*.191]);
    b.oval([s*.346,.182,-.002],[.058,.036,.009],steel,[0,s*.202,-s*.191]);
    b.pipe([[s*.293,0,.008],[s*.214,-.056,.106],[s*.1,-.092,.111],[s*.063,-.182,.079]],.005,black);
    b.rod([s*.096,-.159,.163],[s*.204,-.131,.161],.009,black);
    b.oval([s*.202,-.131,.161],[.036,.021,.026],amber);
  }
  b.box([0,.008,.127],[.171,.101,.052],graphite,.014,[-.521,0,0]);
  b.box([0,.016,.101],[.136,.077,.012],glass,.005,[-.521,0,0]);
  b.box([0,-.148,.153],[.219,.216,.142],dark,.046,[.098,0,0]);
  b.box([0,-.158,.221],[.181,.18,.052],graphite,.021,[.092,0,0]);
  for(const y of [-.194,-.113]){
    b.rod([0,y,.224],[0,y,.266],.048,steel,.042,22);
    b.rod([0,y,.261],[0,y,.268],.038,glass,.038,24);
    b.rod([0,y,.267],[0,y,.274],.024,light,.022,20);
  }
  b.skin(14,8,(u,v)=>{
    const x=(u-.5)*(.231+.057*sin(v*PI));
    return [x,-.079+v*.273-.035*(u-.5)**2,.24-.097*v-.041*(2*u-1)**2];
  },glass);
  b.pipe([[-.116,.183,.103],[0,.196,.143],[.116,.183,.103]],.005,steel);
  b.make(bars,'护手、风挡与双投射灯');
  return {head,wheel,axle};
}

export function createRideModel(){
  const group=pivot(null,'松石 · 林道摩托');
  const seat=pivot(group,'鞍座',seatOffset);
  const b=coachwork();
  chassis(b);fairing(b);
  const brakes=brakeLights(b.make(group,'车架与发动机'));
  const front=steering(group),rear=rearArm(group);
  const leftGrip=pivot(seat,'leftGrip'),rightGrip=pivot(seat,'rightGrip');
  const leftPedal=pivot(seat,'leftPedal',[.195,-.485,.045]);
  const rightPedal=pivot(seat,'rightPedal',[-.195,-.485,.045]);
  const arm=Math.hypot(.665,.435-rearRadius),rest=Math.asin((rearRadius-.435)/arm);
  function update(dt,state={}){
    const {steer=0,distance=0,suspension=[]}=state;
    brakes(state);
    const yaw=.56*steer;
    front.head.rotation.y=yaw;
    const dx=.385*cos(yaw),dz=-.385*sin(yaw),vertical=-sin(forkAngle)*dz;
    leftGrip.position.set(dx,.255+vertical,.58+cos(forkAngle)*dz);
    rightGrip.position.set(-dx,.255-vertical,.58-cos(forkAngle)*dz);
    const fork=clamp(((suspension[0]||0)+(suspension[1]||0))*.5,-.13,.107);
    const swing=clamp(((suspension[2]||0)+(suspension[3]||0))*.5,-.129,.085);
    front.axle.position.y=-forkLength+fork/cos(forkAngle);
    rear.swing.rotation.x=Math.asin((rearRadius-.435+swing)/arm)-rest;
    front.wheel.rotation.x=distance/frontRadius;
    rear.wheel.rotation.x=distance/rearRadius;
  }
  update(0);
  return {group,seat,leftGrip,rightGrip,leftPedal,rightPedal,update};
}
