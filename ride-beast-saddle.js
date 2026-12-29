import { sides, tau } from './ride-beast-mesh.js';

const brass=0xb18b47,hide=0x3c2015,cordovan=0x63301a,lining=0xcba666;
const {cos,sin,abs,pow}=Math;
export function saddle(kit,spine,y,z,dragon=false) {
  const {mount,strand,oval,ring,vertex,grid}=kit;
  const rider=mount(spine,y,z);
  const foot=dragon?.427:.33;
  rider.leftPedal.position.x=foot;
  rider.rightPedal.position.x=-foot;
  const radius=dragon?.399:.365;
  const base=y-radius-.052, cloth=dragon?0x822820:0x12393b;
  const l=dragon?.51:.423;
  const point=(a,t,lift=.009)=>{
    const flank=pow(abs(sin(a)),2);
    const length=t/l;
    const drop=(dragon?.047:.031)*flank*(1+.309*cos(t*5));
    // Conform to the high withers, low centre and tapering croup.
    // A circular cross section vanishes into the barrel at the flanks.
    const rise=dragon?0:length*length*(t>0?.062:.048);
    const lateral=dragon?.414:.385-.029*length*length;
    return [(lateral+lift)*sin(a),base+(radius+rise+lift)*cos(a)-drop,
      z+t*(1-.048*pow(abs(t)*2.6,3)*flank)];
  };
  function line(from,to,map,r,color,mat=1,n=18) {
    const path=[];
    for(let i=0;i<=n;i++)path.push(map(from+(to-from)*i/n));
    strand(spine,color,path,r,{steps:n,n:6,mat});
  }
  // A bound blanket, with a separately rolled border and chevrons at
  // the two rear corners that remain visible behind the rider's calves.
  grid(32,14,1,(u,t)=>{
    const a=(u-.5)*3.5;
    const p=point(a,(2*t-1)*l,.008+.003*sin(t*tau*8));
    vertex(spine,cloth,...p,u,t,.9+.13*cos(10*u)*cos(t*tau*8));
  },false,true);
  for(const s of sides) {
    for(const [d,c,w] of [[0,cordovan,.013],[.019,brass,.006],[.033,lining,.003]]) {
      line(-1.75,1.75,a=>point(a,s*(l-d),.016),w,c);
      line(-l,l,t=>point(s*(1.75-d*3),t,.016),w,c);
    }
    for(let k=0;k<4;k++) {
      const a=1.475-.195*k;
      const pts=[[a-.083,-l+.091],[a,-l+.134],[a+.083,-l+.091],[a,-l+.049],[a-.083,-l+.091]];
      strand(spine,lining,pts.map(([t,h])=>point(s*t,h,.018)),.004,{n:5});
      oval(spine,brass,point(s*a,-l+.091,.02),[.01,.012,.012],2,7,5);
    }
    const x=s*(dragon?.438:.411);
    grid(8,10,1,(u,t)=>{
      const width=.151-.039*t+.016*sin(t*tau*.5);
      const a=.3+1.032*t+.047*cos(u*tau);
      const p=point(s*a,.016+(u*2-1)*width,.028+.01*sin(Math.PI*u));
      vertex(spine,hide,...p,u,t,.748+.268*sin(Math.PI*u));
    },false,s>0);
    for(const side of [-1,1]){
      line(.368,1.369,a=>point(s*a,.016+side*(.16-.034*a),.034),.004,cordovan,1,9);
    }
    // Girth and stirrup leathers
    strand(spine,hide,[point(s*.54,.114,.025),point(s*1.23,.122,.027),[x,y-.519,z+.135],
      [x*.69,y-(dragon?.692:.612),z+.142],[0,y-(dragon?.865:.77),z+.15]],.028,{depth:.012});
    const strap=[point(s*.464,.093,.041),point(s*.847,.105,.044),[x,y-.288,z+.112],
      [x,y-.434,z+.119],[s*foot,y-.535,z+.12]];
    strand(spine,cordovan,strap,.016,{depth:.009});
    strand(spine,brass,strap.map(([x,y,z])=>[x*1.033,y,z-.009]),.002,{n:4,mat:2});
    ring(spine,brass,[x*1.03,y-.302,z+.114],.025,.005);
    // Stirrup tread sits just under the foot. The side loops stay open.
    const tread=[[-.071,0],[-.057,.078],[0,.105],[.057,.078],[.071,0],[0,-.007],[-.071,0]];
    strand(spine,brass,tread.map(([dx,h])=>[s*foot+dx,y-.647+h,z+.116]),.0075,{mat:2});
    oval(spine,hide,[s*foot,y-.658,z+.116],[.082,.009,.036],1);
    if(dragon) {
      const path=[[.18,.3,.45],[.185,.265,.449],[.188,.164,.416],[.165,.038,.372],[.112,-.04,.349]];
      strand(spine,brass,path.map(([w,h,d])=>[s*w,y+h,z+d]),.018,{mat:2,n:8});
      oval(spine,lining,[s*.18,y+.31,z+.45],[.022,.029,.022],2);
    }
  }
  oval(spine,hide,[0,y-.037,z],[.233,.045,.334],1,24,10);
  for(const k of [-1,1]) {
    const offset=k<0?-.308:.284;
    line(-.96,.96,a=>point(a,offset,.035+.053*cos(a*1.64)),.03,cordovan);
    line(-.96,.96,a=>point(a,offset,.064+.053*cos(a*1.64)),.004,brass,2);
  }
  return rider;
}

