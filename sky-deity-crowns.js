import { gilt, satin, sides, tau, pearl } from './sky-deity-craft.js';

const { sin, cos }=Math;

export function beard(p,kit){
  const {head,stroke,bone}=p;
  const {id,hair,beard:length}=kit;
  const pale=id==='wenzhong',warrior=id==='huang',curls=id==='gongming';
  const shades=pale?[hair,0xe4dec8,0x938e83]:curls?[hair,0x302521,0x13151a]:
    [hair,0x392621,0x201917];
  const jaw=p.beard=bone(head,'颌髯',0,1.508,.089);
  const end=p.beardTip=bone(jaw,'须梢',0,1.503-length*.46,.139);
  const bind=(x,y)=>{
    const t=Math.max(0,(1.51-y)/length);
    return [jaw,end,Math.min(1,Math.max(0,t-.26)*2.2)];
  };
  for(let i=-12;i<=12;i++){
    const t=i/12,x=t*.055,k=1-t*t;
    const wave=sin(3.17*i+kit.phase);
    const h=length*(.419+.581*k+.127*wave);
    const flare=curls?.116:pale?.087:.052;
    const d=.098+Math.min(.082,.714*h);
    const f=curls?1.264:pale?.673:.523;
    stroke(bind,shades[(i+12)%3],[
      [x,1.514+t*t*.026,.084-.045*t*t],[x,1.495+t*t*.026,.104-.034*t*t],
      [x*1.125+.003*wave,1.493-h*.23,.119+.126*h-.017*t*t],
      [x*f+.007*wave,1.496-h*.56,d-.002-.017*t*t],
      [t*flare*f+.004*wave,1.497-h,d+.013*wave]],
    .009+.002*k,{start:.184,end:.018,ridges:.28,n:7,twist:1.1*wave,steps:11});
  }
  for(const s of sides){
    for(let j=0;j<5;j++){
      const h=.007*j;
      const x=(warrior?.053:curls?.067:.05)+h*.221;
      const y=warrior||id==='tuxing'?1.532+h*.56:1.497+h;
      stroke(head,shades[(j+1)%3],[[.004*s,1.549+h*.09,.095],
        [.015*s,1.547+h*.144,.097],[.026*s,1.543+h*.162,.093],
        [.035*s,1.533+h*.227,.086],[(x-.008)*s,y+.002,curls?.103:.079],[x*s,y,curls?.114:.085]],
      .00367,{start:.124,end:.006,ridges:.241,steps:12});
    }
    stroke(head,hair,[[.064*s,1.627,.044],[.069*s,1.59,.031],[.063*s,1.549,.042],
      [.048*s,1.496,.077]],.012,{ridges:.28,end:.19});
    if(pale||curls)stroke(head,hair,[[.009*s,1.618,.091],[.033*s,1.624,.087],
      [.055*s,1.632,.072],[.068*s,1.644,.043]],.0058,{depth:.004,ridges:.366,start:.24,end:.027});
  }
}

function mane(p,kit,count,height,back) {
  const {head,bone,stroke,ring}=p;
  const base=p.plume=bone(head,'盔缨',0,1.795,-.024);
  const tip=p.plumeTip=bone(base,'缨尾',0,1.778,-.198);
  const bind=(x,y,z)=>[base,tip,Math.min(1,Math.max(0,(-z-.122)*7))];
  for(let i=0;i<count;i++){
    const angle=i*tau/count;
    const t=cos(angle),u=sin(angle);
    const h=height*(1+.093*t);
    const z=back*(.994+.12*t+.05*sin(i*2.43));
    const color=i%3===1?0xce4831:i%3===2?0x8a2224:kit.lining;
    stroke(bind,color,[[u*.012,1.78,.008*t-.026],[u*.026,1.78+h*.72,.038*t-.074],
      [u*.041,1.78+h,.022*t-.176],[u*.051,1.765+h*.58,.041*t-z*.814],
      [u*.033,1.69+h*.274,.034*t-z],[u*.026+.017*t,1.57+.016*t,-z*1.263]],
      .013,{start:.286,end:.014,depth:.009,ridges:.396,steps:12,n:7});
  }
  for(let i=0;i<3;i++)ring(head,kit.metal,[0,1.774+.012*i,-.024],.025,.005,
    {b:[0,0,1],steps:16});
}

export function warriorCrown(p,kit){
  const {head,profile,leaf,jewel,stroke,ring,egg,blossom}=p;
  const {metal,trim,gem,lining,dark,id}=kit;
  if(id==='tuxing') {
    profile(head,lining,[[1.627,.083,.107],[1.651,.089,.11],[1.671,.089,.103],[1.69,.081,.098]],
      {z:-.009,folds:.033,n:26});
    for(const h of [1.638,1.675])ring(head,metal,[0,h,-.012],.09,.0034,{ry:.111,b:[0,0,1],steps:27});
    jewel(head,gem,[0,1.655,.102],.012,metal,.019);
    for(const s of sides)p.sash(head,'巾尾 '+s,[[0,1.654,-.106],[.065*s,1.58,-.157],
      [.128*s,1.468,-.195],[.171*s,1.426,-.231]],.028,lining,metal,{phase:s*1.9,steps:17});
    return;
  }
  const gold=id==='huang',tower=id==='jing',judge=id==='wenzhong';
  const color=gold?metal:tower?0x9e5936:judge?0x232636:0x153745;
  const cap=[[1.637,.086,.11],[1.663,.095,.115],[1.705,.091,.109],
    [1.745,.072,.084],[1.773,.048,.051],[1.789,.019,.023]];
  profile(head,color,cap,{z:-.013,n:32,mat:gilt});
  for(let i=0;i<10;i++){
    const a=i*tau/10;
    stroke(head,metal,cap.map(([h,r,d])=>[sin(a)*r,h,cos(a)*d-.013]),
      .0034,{mat:gilt,steps:13,start:.35});
  }
  for(const h of [1.646,1.659])ring(head,metal,[0,h,-.013],.096,.005,{b:[0,0,1],ry:.116,steps:32});
  for(const s of sides){
    // Individual lamellae protect the temple, with a raised border and
    // alternating colours along the cheek and nape.
    for(let i=0;i<4;i++){
      const x=(.084-i*.012)*s,z=.043-.041*i;
      leaf(head,i%2?dark:color,[x,1.674,z],[(.088+.004*i)*s,1.547-.037*i,z-.025],
        .035,{axis:[s,0,.126],border:metal,bend:-.014,depth:.008,steps:10});
    }
    const width=tower?.153:judge?.174:gold?.181:.126;
    for(let i=0;i<4;i++){
      leaf(head,i%2?trim:metal,[.071*s,1.654,.061],[(width-.013*i)*s,1.702+.023*i,-.064],
        .018,{bend:.011*s,depth:.006,rise:.009,steps:11});
    }
    if(gold) {
      // A crouching tiger in relief, with rounded ears and engraved stripes.
      egg(head,metal,.045*s,1.73,.086,.021,.019,.012,gilt,12,7);
      leaf(head,0x533319,[.011*s,1.681,.118],[.048*s,1.704,.094],.006,{depth:.002});
      jewel(head,gem,[.024*s,1.684,.115],.0048,trim,.004);
      for(let j=0;j<3;j++)leaf(head,dark,[.006*s,1.708+.009*j,.112],[.034*s,1.721+.008*j,.096],
        .0036,{depth:.0016,steps:6});
      leaf(head,trim,[.018*s,1.677,.12],[.025*s,1.647,.112],.0051,{bend:.005*s});
    } else if(judge) {
      stroke(head,metal,[[.057*s,1.682,.075],[.121*s,1.77,.069],[.142*s,1.813,-.018],
        [.12*s,1.877,-.123]],.016,{end:.011,ridges:.28,mat:gilt,steps:13});
      leaf(head,0xe9d7af,[.122*s,1.772,.067],[.179*s,1.844,.103],.008,{steps:8,bend:.009*s});
    }
  }
  if(gold) {
    egg(head,metal,0,1.697,.096,.054,.057,.019,gilt,16,10);
    egg(head,dark,0,1.678,.118,.009,.005,.005,gilt,9,6);
    mane(p,kit,17,.12,.289);
  }else{
    blossom(head,[0,1.699,.106],.047,metal,gem,tower?9:6);
    if(judge)jewel(head,gem,[0,1.635,.103],.0063,metal,.016);
    if(tower)mane(p,kit,11,.082,.257);
    if(!tower&&!judge){
      for(const s of sides)leaf(head,metal,[.036*s,1.694,.091],[.039*s,1.879,-.069],
        .031,{rise:.051,bend:s*.027,border:trim});
      egg(head,gem,0,1.844,-.038,.032,.033,.032,satin,14,9);
    }
  }
}

export function courtCrown(p,kit){
  const {head,leaf,ring,stroke,jewel,egg,blossom}=p;
  const {id,metal,trim,gem,hair,lining}=kit;
  if(id==='taiyi'){
    for(const s of sides) {
      ring(head,metal,[s*.047,1.757,-.008],.044,.005,{ry:.051,steps:24});
      leaf(head,metal,[s*.051,1.716,.073],[.08*s,1.829,-.027],.023,{rise:.045,border:trim});
    }
    jewel(head,gem,[0,1.757,.028],.019,metal);
    egg(head,metal,0,1.827,-.041,.022,.045,.022,gilt,14,7);
  }
  if(id==='qiong'){
    for(const s of sides) {
      ring(head,metal,[s*.068,1.755,-.039],.071,.004,{ry:.096,start:-1.58,sweep:4.8,steps:26});
      leaf(head,trim,[.067*s,1.709,.044],[.129*s,1.872,-.036],.021,{bend:-s*.039,border:metal,rise:.026});
    }
  }
  if(id==='bi') {
    for(const s of sides) {
      egg(head,hair,s*.074,1.737,-.062,.049,.065,.047,satin,17,9);
      ring(head,metal,[s*.071,1.743,-.053],.041,.0051,{ry:.062,steps:23});
      blossom(head,[s*.111,1.716,.02],.041,pearl,gem,7);
    }
  }
  if(id==='longji') {
    for(const s of sides) {
      stroke(head,metal,[[.058*s,1.708,.031],[.069*s,1.787,.033],[.122*s,1.833,.003],
        [.101*s,1.884,-.06]],.012,{start:.46,end:.018,mat:gilt,steps:12,twist:.69,ridges:.218});
      stroke(head,trim,[[.098*s,1.82,.016],[.097*s,1.856,.031],[.072*s,1.878,.048]],
        .007,{end:.019,mat:gilt,steps:8});
    }
    jewel(head,0x95ecff,[0,1.788,.073],.017,metal,.024);
  }
  if(id==='deng'){
    mane(p,kit,14,.147,.323);
    for(const s of sides)p.sash(head,'红绦 '+s,[[0,1.774,-.069],[s*.086,1.699,-.136],
      [s*.145,1.611,-.186],[s*.161,1.444,-.267]],.014,lining,metal,{phase:s*1.77,strength:1.4});
  }
}
