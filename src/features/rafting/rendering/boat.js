import * as T from 'three';
import {kit,painted,V} from '../../../world/atlas/rendering/statues/mesh.js';
import {mix} from '../application/course.js';
import {steerAngle} from '../domain/clearance.js';

const {PI,hypot,cos,sin,sqrt,max,abs}=Math;
const black=0x19252a,rubber=0x222d2d,web=0x364249,steel=0xc1c6b8,rope=0xfff7d7;
const vermilion=0xec5425,ochre=0xffa629,pfd=0xfec63d,skin=0xad6647,shirt=0x29505c,boot=0x162025;

// +Z is the bow. Welded seam, abrasion bands, curved kick and bow rocker
// are all evaluated on the same inflated perimeter.
function chamber(a,b,r=.185){
  const s=sin(a),c=cos(a),sn=s*(1+.43*c*c);
  const dx=c*(1+.43*c*c-.86*s*s)*.49,dz=-1.055*s;
  const norm=hypot(dx,dz),k=r*cos(b)/norm;
  return [.49*sn-k*dz,.109+.127*c**6+.039*c**9+r*.94*sin(b),1.055*c+k*dx];
}
function hull(group,material){
  const b=kit(),tau=2*PI;
  b.sheet(88,28,(s,t)=>chamber(s*tau,t*tau),(s,t)=>{
    const fore=cos(tau*s);
    if(t>.51&&t<.91)return 0x344244;
    if(t<.054||t>.936)return rubber;
    if(abs(fore)>.935)return fore>0?0xdf4221:0xcc3d20;
    return abs(fore)>.80?ochre:vermilion;
  });
  for(const side of [-1,1]){
    const lead=[];
    for(let j=0;j<=52;j++){
      const a=side*(.22+j*(PI-.44)/52);
      lead.push(chamber(a,1.05-.11*abs(sin(j*PI/13)),.205));
      if(j%13===0){
        const [x,y,z]=chamber(a,1.09,.185);
        b.oval(x,y,z,.047,.026,.065,black,0,10);
        b.ring(x,y+.023,z,.03,.005,steel,[0,PI/2,0],12,5);
      }
    }
    b.path(lead,.009,rope,6,52);
    for(const t of [.5,.94,1.57,2.20,2.64]){
      b.sheet(2,23,(u,v)=>chamber(side*(t+.023*(u-.5)),tau*v,.188),0x9c391b);
    }
    for(const z of [-.42,.42]){
      b.path([[side*.52,.264,z-.089],[side*.55,.323,z-.056],[side*.55,.323,z+.056],[side*.52,.264,z+.089]],.015,black);
    }
    b.path([[-.14,.372,side*1.06],[-.07,.424,side*1.112],[.07,.424,side*1.112],[.14,.372,side*1.06]],.016,black);
    for(let i=-1;i<=1;i++)b.block(.045*i,.063,side*.75,.023,.019,.132,black);
  }
  b.oval(0,-.024,0,.49,.085,1.08,rubber,0,32);
  for(let i=-3;i<=3;i++)b.oval(i*.086,.044,0,.051,.043,.896-.023*i*i,web);
  b.pole([-.3,.115,-.298],[.3,.115,-.298],.084,black,14);
  // Bow lashings over a rolled dry bag.
  b.pole([-.215,.237,.815],[.215,.237,.815],.135,0x2b686a,18);
  for(const side of [-1,1]){
    b.path([[-.337,.24,.67+.08*side],[0,.392,.815],[.337,.24,.95-.08*side]],.012,black);
    b.block(side*.135,.365,.815,.032,.019,.093,black);
    b.block(side*.135,.375,.815,.024,.011,.023,steel);
    b.pole([side*.118,.17,-.28],[side*.147,.287,.045],.103,0x203840,12,.089);
    b.pole([side*.147,.287,.045],[side*.148,.151,.497],.086,0x203840,12,.069);
    b.oval(side*.148,.178,.527,.077,.122,.101,boot,[-.6,0,0]);
  }
  b.make(material,'双气室 · 充气艇',group);
}
function crew(group,material){
  const b=kit();
  // Waterproof shell under a panelled PFD. Torso pivots at the hips.
  b.revolve([[-.06,.151,.116],[.04,.149,.113],[.22,.169,.117],[.418,.198,.12],[.48,.143,.1],[.506,.095,.076]],shirt,22);
  b.revolve([[.081,.156,.125],[.12,.189,.145],[.29,.204,.152],[.421,.205,.146],[.46,.157,.126]],pfd,26);
  for(const y of [.146,.28]){
    b.revolve([[y,.21,.156],[y+.033,.21,.157]],black,22);
    b.block(0,y+.018,-.161,.064,.038,.016,web);
  }
  for(const s of [-1,1]){
    b.path([[.112*s,.328,-.141],[s*.115,.461,-.106],[s*.116,.487,.007],[s*.119,.4,.125]],.03,black);
    b.block(s*.091,.382,-.145,.041,.063,.014,rope);
  }
  b.block(0,.219,-.156,.123,.05,.02,vermilion);
  b.block(0,.219,-.169,.083,.014,.005,rope);
  b.pole([0,.463,0],[0,.592,.017],.074,skin);
  b.oval(0,.61,.036,.106,.135,.114,skin);
  b.oval(0,.623,-.012,.114,.122,.108,boot);
  b.oval(0,.698,.019,.134,.115,.145,rope,0,24);
  b.oval(0,.65,.078,.138,.02,.14,rope);
  b.oval(0,.641,.132,.114,.041,.036,black);
  b.oval(0,.598,.149,.017,.026,.023,skin);
  b.oval(0,.626,-.101,.06,.023,.013,vermilion);
  for(const s of [-1,1]){
    b.oval(s*.111,.605,.009,.021,.038,.026,skin);
    b.path([[s*.12,.671,.041],[s*.11,.57,.04],[s*.07,.516,.068],[0,.501,.085]],.01,black);
    b.oval(s*.053,.796,.013,.014,.012,.048,black,[0,0,-s*.35]);
    b.oval(s*.069,.719,-.1,.016,.012,.022,black);
    b.oval(s*.055,.651,.16,.034,.009,.008,steel);
  }
  return b.make(material,'领桨手 · 救生衣和头盔',group);
}
function paddle(group,material){
  const b=kit();
  b.pole([-1,0,0],[1,0,0],.018,black,12);
  b.pole([-.087,0,0],[.087,0,0],.019,steel,12);
  for(const s of [-1,1]){
    b.oval(s*.297,0,0,.062,.042,.043,black);
    b.oval(s*.298,.014,.024,.045,.031,.022,skin);
    b.pole([s*.644,0,0],[s*.665,0,0],.021,ochre);
    b.pole([s*.716,0,0],[s*.724,0,0],.043,black);
    // Slight spoon curvature and asymmetric blade tips.
    b.sheet(14,8,(u,v)=>{
      const lip=v*2-1,w=.015+.087*sin(u**.9*2.81);
      return [s*(.741+.461*u-.036*u*u*lip*lip),w*lip+.027*u,.025*(1-lip*lip)*sin(u*PI)];
    },u=>u>.91?black:u<.16?vermilion:ochre);
    b.pole([s*.734,0,.002],[s*1.124,.018,.026],.014,black,8,.003);
  }
  return b.make(material,'双叶划桨',group);
}
const up=V(0,1,0);
function arm(group,material,s){
  function link(upper){
    const b=kit();
    b.pole([0,0,0],[0,1,0],upper?.078:.062,upper?shirt:0x306878,12,upper?.065:.039);
    b.oval(0,0,0,upper?.078:.066,.212,upper?.078:.066,shirt);
    if(!upper){
      b.pole([0,.75,0],[0,.79,0],.049,rope);
      b.pole([0,.85,0],[0,.998,0],.048,black);
    }
    return b.make(material,upper?'冲锋衣 · 上臂':'冲锋衣 · 前臂',group);
  }
  const bicep=link(true),forearm=link(false);
  const shoulder=V(),elbow=V(),hand=V(),span=V(),normal=V(),d=V();
  function aim(m,a,b){
    d.subVectors(b,a);
    m.position.copy(a);m.scale.y=max(.001,d.length());
    m.quaternion.setFromUnitVectors(up,d.normalize());
  }
  return (body,blade)=>{
    shoulder.set(s*.184,.417,0).applyQuaternion(body.quaternion).add(body.position);
    hand.set(s*.297,0,0).applyQuaternion(blade.quaternion).add(blade.position);
    span.subVectors(hand,shoulder);
    const reach=span.length();
    span.normalize();
    normal.set(s*.8,-1,-.54);
    normal.addScaledVector(span,-normal.dot(span)).normalize();
    elbow.lerpVectors(shoulder,hand,.5).addScaledVector(normal,sqrt(max(.001,.301**2-.25*reach**2)));
    aim(bicep,shoulder,elbow);aim(forearm,elbow,hand);
  };
}
export function packraft(root){
  const group=new T.Group(),material=painted({roughness:.62});
  root.add(group);
  hull(group,material);
  const body=crew(group,material),blade=paddle(group,material);
  const left=arm(group,material,1),right=arm(group,material,-1);
  const strokeTip=V();
  function pose(r,clock,waiting=false){
    const bob=waiting?.014*sin(2*clock):0;
    group.position.set(r.x,r.y+bob,r.z);
    const a=r.air,tx=a?a.vx:r.q.tx,tz=a?a.vz:r.q.tz;
    const yaw=Math.atan2(tx,tz)-steerAngle(r);
    group.rotation.set(r.pitch,yaw,r.roll,'YXZ');
    const tuck=r.fold,guard=r.guard;
    const dip=1-max(tuck,guard,waiting?1:0);
    const c=cos(r.stroke),s=sin(r.stroke);
    // The active blade is usually 1.2 m from the centre. At a bank,
    // draw the grip inboard and feather the outer blade above the gravel.
    const free=r.q.width*.5-abs(r.n);
    const shore=dip*max(0,Math.min(1,(1.41-free)/.54));
    const inside=shore*max(-1,Math.min(1,r.n/.36));
    const reach=s*inside<0?1-.47*abs(inside):1;
    const lean=.12+.117*c*s*dip+.17*r.impact+.37*guard;
    body.position.set(0,.178-.046*tuck,-.315);
    body.rotation.set(mix(lean,1.49,tuck),-.31*c*dip,(-.124*s*dip+.096*r.turn-.155*inside)*(1-tuck),'YXZ');
    blade.position.set(.067*s*dip+.111*inside,mix(.587+.025*c*c,.213,tuck),.096+.074*c*s*dip+.069*guard-.174*tuck);
    blade.rotation.set(.02,mix(-.427*c*dip,PI/2,tuck),-.681*s*dip*reach,'YXZ');
    left(body,blade);right(body,blade);
    strokeTip.set((s>=0?1:-1)*1.202,.027,0).applyQuaternion(blade.quaternion).add(blade.position)
      .applyQuaternion(group.quaternion).add(group.position);
  }
  return {group,pose,strokeTip};
}
