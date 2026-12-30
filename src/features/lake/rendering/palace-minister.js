import {Color,MathUtils} from 'three';
import {fiber,silk,metal,light} from './palace-sculpt.js';

const {PI,sin,cos,max,abs,sqrt,exp,hypot,atan2}=Math;
const {smoothstep:S}=MathUtils;
const sides=[-1,1],tau=2*PI,C=h=>new Color(h);
const bell=(x,w)=>exp(-((x/w)**2));
const ink=0x0e2430,bronze=0x905a32,brass=0xc58441,gold=0xeba85b,
  jade=0x389586,ivory=0xe2c690;

// The scutes are part of the shell, not intersecting hoops. The five
// vertebral plates have their own seam and the sides alternate by half a row.
function carapace({surface,tube}){
  const plate=C(0),honey=C(0x966335),teal=C(0x394e3b),groove=C(0x202b23);
  surface(()=>plate,76,39,(u,v)=>{
    const a=u*tau,b=(v-.5)*PI,h=sin(b),x=sin(a)*cos(b),z=cos(a)*cos(b);
    const col=Math.floor(3*Math.abs(x)+.5),right=abs(3*abs(x)-col);
    const f=h*2.88+(col%2)*.5+.53*right*right;
    const joint=max(S(right,.354,.5),S(abs(f-Math.round(f)),.352,.5));
    const roll=bell(z,.054),r=1+.058*roll-.029*joint;
    plate.copy(teal).lerp(honey,.24+.142*sin(a*17+h*41)+.36*roll).lerp(groove,joint*.78);
    return [.545*x*r,1.102+.725*h*r,-.219+.361*z*r];
  });
  const rim=Array.from({length:39},(_,i)=>[.559*cos(tau*i/38),1.1+.743*sin(tau*i/38),-.218]);
  tube(0xbb995e,rim,.031,metal,8,49);
}

function hat({form,tube,band,oval,surface}){
  form((u,v)=>C(ink).multiplyScalar(.72+.33*cos(12*tau*u)),[
    [2.009,.297,.259,.057],[2.046,.287,.257,.049],[2.141,.25,.214,.028],
    [2.186,.179,.154,.011],[2.199,.093,.085],[2.201,.001,.001]
  ],48,silk);
  band(bronze,0,2.016,.05,.302,.264,.014);
  band(gold,0,2.032,.051,.296,.258,.0057);
  band(0x9f452b,0,2.049,.048,.291,.251,.009);
  band(brass,0,2.199,0,.086,.082,.012);
  oval(0x93271c,0,2.248,0,.042,.057,.044,0,metal,16);
  for(let i=-3;i<=3;i++){
    const a=i*.431;
    tube(i%2?0x315861:0x294452,[[.28*sin(a),2.05,.049+.251*cos(a)],[.24*sin(a),2.149,.025+.211*cos(a)],
      [.165*sin(a),2.186,.015+.162*cos(a)],[.041*sin(a),2.199,.043*cos(a)]],.004,silk,6,8);
  }
  // Gilt filigree on the wings of the official cap.
  for(const s of sides){
    const wing=(u,v)=>[s*(.232+.427*u),2.083+.055*u+.069*u**3+v*(.054-.046*u),.038-.141*u+.026*v];
    surface((u,v)=>.19< v&&v<.81?ink:brass,20,8,(u,v)=>wing(u,v*2-1),metal,0,true);
    for(const edge of sides)tube(gold,Array.from({length:9},(_,j)=>wing(j/8,edge)),.006,metal,5,10);
    tube(gold,Array.from({length:17},(_,j)=>{const p=wing(j/16,.51*sin(j*1.11));p[2]+=.008;return p}),
      [.002,.005,.001],metal,5,19);
    oval(0x3b8875,s*.653,2.205,-.1,.017,.021,.018,0,metal,9);
  }
  oval(brass,0,2.054,.31,.061,.061,.018,0,metal,16);
  oval(0x21504d,0,2.055,.324,.044,.046,.013,0,metal,16);
  oval(jade,0,2.058,.332,.032,.036,.017,0,metal,16);
  oval(0xadffe7,-.008,2.07,.348,.006,.006,.004,0,light,8);
}

// A continuous hooked upper beak blends into the bony eye sockets. The eye
// and the sculpted folds below it are sampled from this same surface.
function front(x,y,offset=0){
  const h=(y-1.84)/.257;
  const d=abs(x);
  const lid=-.022*bell(d-.162,.056)*bell(y-1.865,.032);
  const cheek=.026*bell(d-.193,.069)*bell(y-1.812,.056);
  const ridge=.023*bell(d-.171,.093)*bell(y-1.924,.026);
  const snout=(.162*bell(y-1.767,.086)+.058*bell(y-1.712,.026))*bell(x,.162);
  return [x,y,.08+.28*sqrt(max(0,1-h*h-(x/.306)**2))+lid+cheek+ridge+snout+offset];
}
function face(head,eyes,jaw){
  const olive=C(0x648370),warm=C(0xbb985d),dark=C(0x182e2a),skin=C(0);
  head.surface(()=>skin,82,51,(u,v)=>{
    const a=tau*u-.45*sin(tau*u),b=PI*(v-.5);
    const x=.306*sin(a)*cos(b),y=1.84+.257*sin(b),d=abs(x);
    const hue=bell(y-1.748,.077)*bell(x,.174);
    const g=.83+.077*sin(93*x+cos(112*y))+.047*cos(48*y+sin(x*88))+.037*cos(144*y+169*x);
    skin.copy(olive).lerp(warm,.83*hue).multiplyScalar(g)
      .lerp(dark,.68*bell(y-1.865,.054)*bell(d-.166,.081)+.35*(1-S(y,1.65,1.73)));
    return cos(a)>0?front(x,y):[x,y,.08+.28*cos(a)*cos(b)];
  });
  for(const s of sides){
    const p=(x,y,o=.003)=>front(s*x,y,o);
    // Follow the lens with both lids, including a heavier upper lash.
    const orbit=(u,v,d=0)=>{
      const a=u*2-1;
      return p(.163+.067*a,1.869+.003*a+(v-.51)*.067*(1-a*a)**.756,d);
    };
    const eye=C(0);
    eyes.surface(()=>eye,28,15,(u,v)=>{
      const a=(u-.483)*2,b=(v-.514)*(1-a*a)*1.01,r=hypot(a,b);
      const gold=.91+.154*sin(atan2(b,a)*24+r*13);
      eye.set(0xd89243).lerp(C(0x713c19),S(b,-.307,.372)).multiplyScalar(gold)
        .lerp(C(0x181413),max(1-S(r,.232,.288),S(r,.386,.482)))
        .lerp(C(0x5d4932),.39*S(r,.556,.924));
      return orbit(u,v,.005+.026*(1-S(r,.07,1.053)));
    },0,0,true);
    for(const upper of [0,1]){
      const path=Array.from({length:15},(_,i)=>{
        const u=i/14,a=2*u-1;
        return orbit(u,upper,.005+.026*(1-S(hypot(a,.5*(1-a*a)),.07,1.053)));
      });
      eyes.tube(upper?0x1e1a14:0x59422b,path,upper?[.002,.008,.006,.001]:[.001,.004,.001],0,6,17);
    }
    eyes.oval(0xfff8cd,...orbit(.5-s*.082,.653,.031),.005,.005,.004,0,light,9);
    eyes.oval(0xebd6a3,...orbit(.5+s*.087,.592,.031),.0024,.0025,.0021,0,light,6);
    for(let j=0;j<3;j++){
      const path=Array.from({length:11},(_,i)=>{
        const u=i/10;
        return p(.092+.152*u,1.856-.011*j-.028*sin(PI*u)+.012*u,.002);
      });
      head.tube(j===0?0x91a67a:0x384d3e,path,[.0004,j===0?.0045:.0024,.00015],0,5,13);
    }
    // Long silver eyebrows break into wisps at the temples.
    for(let i=-4;i<=4;i++){
      const f=i/4;
      head.tube(i%3?0xc8c6a4:0x909b87,[
        p(.064+.006*f,1.941+.009*f,.012),p(.119,1.952+.022*f,.029),
        p(.191,1.953+.025*f,.032),[s*(.268+.012*f),1.936+.027*f,.288],
        [s*(.312+.017*cos(3*i)),1.912+.032*f,.259]
      ],[.0008,.0072,.0071,.0049,.0001],fiber,5,14,(u,v)=>.003*v);
    }
    head.tube(0x796242,[p(.02,1.796),p(.039,1.803),p(.059,1.804),p(.067,1.791)],
      [.0003,.006,.005,.00065],0,6,8);
    head.oval(0x1f271f,...p(.041,1.792,.003),.014,.008,.009,.28*s,0,12);
    for(let i=0;i<8;i++){
      const v=i%4;
      head.oval(i%2?0x8b9c6a:0x455538,...p(.208+v*.017,1.798-.008*v-.018*(i>>2)),
        .009,.005,.005,.41*s,0,6);
    }
  }
  for(let j=0;j<2;j++){
    const path=Array.from({length:15},(_,i)=>front((i-7)*.0162,1.96+.021*j+.011*cos(i*.92),.002));
    head.tube(0x3e5949,path,[.0003,.002,.002,.0003],0,5,17);
  }
  const smile=(u,d,o)=>{
    const a=2*u-1,x=.217*a,y=1.707+.029*a*a-.009*bell(a,.16);
    const [,,z]=front(x,y);
    return [x,y+d*(1-.76*a*a),z+o];
  };
  const curve=(d,o)=>Array.from({length:21},(_,i)=>smile(i/20,d,o));
  head.surface(0x351f1a,32,4,(u,v)=>smile(u,(v-1)*.041,.005-.009*(1-v)),0,0,true);
  head.tube(0x837041,curve(.005,.008),[.002,.009,.008,.009,.002],0,7,28);
  jaw.tube(0xb49f63,curve(-.013,.007),[.001,.011,.014,.009,.001],0,8,25);
  jaw.oval(0x958b5e,0,1.666,.27,.164,.061,.186,0,0,19);
  for(let i=-9;i<=9;i++){
    const f=i/9,a=abs(f);
    jaw.tube(i%3?0xbfc5af:0x8e9d8b,[
      [f*.129,1.639,.407-.071*f*f],[f*.121,1.549,.432-.069*f*f],
      [f*.069+.024,1.377+.069*a,.451-.046*f*f],[f*.027+.036,1.261+.183*a+.023*sin(10*i),.452-.017*f*f]
    ],[.004,.014,.011,.005,.0002],fiber,6,13,(u,v)=>v*v*.017);
  }
  for(const s of sides)for(let j=-4;j<=4;j++){
    const f=j/4;
    head.tube(j%3?0xcacfbd:0x989e87,[
      front(s*.05,1.726+.007*f,.008),[s*.131,1.693+.012*f,.468+.009*f],
      [s*.227,1.631+.026*f,.407],[s*.318,1.518+.031*f,.325],
      [s*(.381+.024*sin(j*13)),1.529+.056*f,.299]
    ],[.004,.0081,.007,.003,.0002],fiber,5,17,(u,v)=>v*v*.018);
  }
}

function waterRecord({tube,oval}){
  const p=(t,y=0,z=0)=>[-.5+.504*t,1.245+.077*t+y,.444-.023*t+z];
  tube(bronze,[p(-.084),p(1.084)],.034,metal,16);
  tube(ivory,[p(0),p(1)],.052,0,20);
  for(const x of [0,1]){
    const k=x?-1:1;
    tube(gold,[p(x-k*.091),p(x-k*.053)],.041,metal,12);
    tube(0x164642,[p(x-k*.064),p(x-k*.017)],.035,metal,12);
    tube(gold,[p(x),p(x+k*.014)],.053,metal,14);
    oval(brass,...p(x-k*.088),.013,.039,.039,.15,metal);
  }
  tube(0x9b281c,[p(.477),p(.525)],.054,silk,14);
  tube(brass,[p(.49),p(.506)],.055,metal,12);
  oval(gold,...p(.5,0,.055),.021,.02,.009,0,metal);
  for(let i=0;i<7;i++){
    const dx=(i-3)*.007,a=i/7;
    tube(i%3?0x9f2d23:0xd15c31,[p(.5,-.02,.054),p(.51+dx,-.087,.04),
      p(.47+dx,-.16,.017),p(.41+dx*2,-.254+.025*cos(a*11),-.001)],[.001,.005,.006,.001],silk,5,9,(u,v)=>.015*v*v);
  }
  oval(jade,...p(.49,-.119,.024),.024,.029,.023,0,metal);
}
function ruyi({tube,oval,band}){
  const h=(a,d=0)=>[.51+.101*cos(a),1.967+.111*sin(a),.281+d];
  tube(0x4a291c,[[.553,.032,.294],[.533,1.42,.283],[.524,1.816,.278],[.561,1.917,.276]],
    [.028,.035,.026,.026,.041],0,12,14);
  for(const [x,y] of [[.553,.07],[.534,1.3],[.528,1.513],[.524,1.736],[.525,1.797]]){
    band(brass,x,y,.284,.035,.035,.009,metal,16);
    band(gold,x,y+.02,.284,.03,.03,.005,metal,14);
  }
  const curl=Array.from({length:27},(_,i)=>h(-1.91+6.89*i/26));
  tube(0x9c592d,curl,.022,metal,8,31);
  for(const s of sides){
    tube(gold,curl.map(([x,y,z])=>[x,y,z+s*.021]),.005,metal,5,28);
    tube(brass,[h(-1.55),[.522+s*.095,1.898,.288],[.521+s*.147,1.973,.286],[.518+s*.117,2.05,.286]],
      [.011,.02,.012,.0002],metal,7,15);
  }
  tube(brass,[[.518,1.858,.279],[.548,1.926,.273],[.49,1.951,.277],[.465,1.923,.286]],
    [.008,.012,.014,.0003],metal,7,12);
  oval(0x157c68,.506,1.969,.286,.046,.054,.047,0,metal,17);
  oval(0xa5fce0,.495,1.982,.329,.009,.011,.005,0,light,9);
}
export function minister(g,head,eyes,jaw){
  carapace(g);waterRecord(g);ruyi(g);
  hat(head);face(head,eyes,jaw);
}
