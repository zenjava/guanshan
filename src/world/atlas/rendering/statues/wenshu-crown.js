// Wutai Shan, Shuxiang Temple. Five-Buddha diadem and indigo hairline.
// Text and photographs (different viewpoints of the same sculpture):
// https://www.xzrbw.com/info/3078/394325.htm
// https://blog.udn.com/e0938767770/129282486
// https://kyotojournal.org/blog-highlights/glimpses-of-wutai-shan/
// https://fo.china.com/fonews/20001205/20220427/25608458.html
// Secondary study for the crown-side strands: Ding Guanpeng, fourth lunar
// month of 1761, National Palace Museum, Taipei, 故畫003711N000000000.
// https://digitalarchive.npm.gov.tw/Collection/Detail/13614?dep=P
// W. Chou, Imperial Apparitions, figs. 10 (modern shrine) and 19–20
// (historical painted variants of the crown, not modern photographs).
// The small chased patterns and unphotographed rear are interpretations.
import {TAU,PI,span,stroke,move,cos,sin,L,abs,mix,profile,S} from './gold-craft.js';
import {gilt as g} from './wenshu-pigments.js';
import {tint} from './mesh.js';
const lapis=0x334966,malachite=0x45816b,vermilion=0x9e3e2b;
const sides=[-1,1];

// Angle from forehead, hairline height, half-width, sagittal radius.
// Behind the ears the locks join the nape instead of stopping at a band.
const hairEdge=profile([
  // H026: shallow scallops in the indigo band above the temples.
  [0,9.83,5.22,5.82],[.171,9.966,5.22,5.81],[.324,9.885,5.22,5.81],
  [.487,9.982,5.24,5.82],[.67,9.76,5.28,5.85],
  [.997,9.24,5.37,5.97],[1.186,8.78,5.42,6.04],[1.288,7.82,5.454,6.11],
  [1.388,7.11,5.451,6.11],[1.536,7.17,5.42,6.11],[1.689,6.38,5.45,6.12],
  [1.878,3.96,5.41,5.83],[2.155,2.64,4.94,5.52],[2.57,1.74,4.39,4.94],
  [PI,1.62,4.33,4.91]
]);
const diademY=a=>10.13+.911*cos(a);
function hair(k,{pose,face},detail){
  const n=detail?164:34;
  const loc=(a,v,off=0)=>{
    const b=abs(a),[,y,w,d]=hairEdge(b),side=S(b,1.05,2.21);
    const t=v*(2-v),arch=sin(PI*v);
    const wave=detail?.053*cos(46*a+3.64*arch*sin(a))+.024*sin(77*a-.71*arch):0;
    const sink=.783*S(b,1.879,2.89)*(1-S(v,0,.32));
    const ridge=(.131+.418*side)*arch+wave*(.28+.72*arch)+off-sink;
    const h=L(y+.095*(1-S(b,.65,1.22)),diademY(a)+.47,v);
    const x=sin(a)*(L(w,5.983,t)+ridge);
    const z=cos(a)*(L(d,6.35,t)+ridge)-.563;
    // Fit the first row into the shared forehead rather than cutting a
    // straight line through it. At the temples resume a closed surface.
    const p=pose(x,h,z);
    return v<.32&&b<1.224?mix(face(x,h,-.037+v*.937+off),p,Math.max(S(b,.97,1.224),S(v,0,.32))):p;
  };
  k.sheet(n,detail?12:5,(u,v)=>loc((u-.5)*TAU,v),(u,v)=>{
    const a=(u-.5)*TAU;
    return tint(0x314570,.52+.28*sin(PI*v)+.135*sin(46*a+2.13*sin(PI*v)*sin(a))+.053*cos(77*a));
  });
  if(!detail)return;
  for(const s of sides){
    const lock=(a,b,r,c)=>{
      const points=span(8,v=>loc(s*(a+b*sin(PI*.74*v)),v,.009));
      stroke(k,points,[.007,r,r*.84,.013],c,5,8,.74);
    };
    for(let i=1;i<14;i++){
      const p=i*.097+.012*cos(i*5.7);
      lock(p,.056+.093*sin(i*.215),.054,0x50628c);
      lock(p+.034,.054+.094*sin(i*.215),.025,0x2e405f);
    }
    for(let i=0;i<10;i++)lock(1.587+i*.151,.196,.11,0x333955);
    // The outer lock rolls in front of the top of the helix.
    stroke(k,[loc(1.16*s,.71),loc(1.232*s,.45),loc(1.275*s,.17),
      pose(5.46*s,7.18,.996),pose(5.429*s,6.61,.863)],
      [.052,.206,.185,.121,.008],0x292c43,7,11);
  }
}

// The outline is a broad, scalloped leaf enclosing a pearl-framed niche.
// A separately shaped perimeter is important in both silhouette and profile.
const leafProfile=profile([
  [0,1.89],[.102,2.125],[.23,2.008],[.32,2.243],[.42,2.071],[.58,2.17],
  [.674,2.049],[.79,1.518],[.833,1.039],[.91,.749],[1,.033]
]);
const seatedBody=profile([
  [0,.592,.276],[.23,.659,.397],[.54,.605,.417],[.978,.791,.532],
  [1.203,.786,.475],[1.407,.426,.327],[1.53,.257,.278]
]);

function shrine(k,detail,pt,i){
  const a=i*.662,extent=7.96-.627*abs(i),scale=extent/7.96;
  const f=(x,y,z=0)=>{
    const t=y/7.96,b=a+x/6.58;
    return pt(b,6.53+.371*t+.738*sin(PI*t)+z,
      L(diademY(b),diademY(a),t)+.645+y*scale);
  };
  const path=(points,r,c,n=10)=>stroke(k,points,r,c,detail?5:4,detail?n:6);
  const bead=(x,y,z,w,h,d,c,rot=0,n=7)=>k.oval(...f(x,y,z),w,h*scale,d,c,[.03,a+x/6.58,rot],detail?n:5);
  const leaf=(u,v)=>{
    const x=2*u-1;
    return f(x*leafProfile(v)[1],7.96*v,.166*x*x-.096*cos(v*PI*7)*x*x);
  };
  k.sheet(detail?12:4,detail?23:7,leaf,(u,v)=>tint(g.brass,.484+.356*cos(TAU*u)+.147*v+.085*cos(8*PI*v)));
  for(const s of sides){
    path(span(detail?19:6,t=>leaf(.5+s*.5,t)),[.119,.159,.128,.064],g.raised,20);
    if(!detail)continue;
    path(span(16,t=>leaf(.5+s*.438,.977*t)),.056,g.sun,16);
    // C-scrolls rise around the lotus dais and into the crown-point.
    for(const [x,y,w,h] of [[1.588,.25,.44,1.17],[1.586,1.552,.453,1.129],
      [1.59,2.86,.419,1.27],[1.581,4.17,.408,1.267],[1.161,5.62,.52,.92]]){
      const scroll=span(9,v=>{
        const t=-1.18+1.467*PI*v;
        return f(s*(x+w*cos(t)*(1.21-.88*v)),y+h*(.547+.466*sin(t)+.19*v),.297+.067*sin(t));
      });
      path(scroll,[.046,.131,.093,.054,.019],g.hem,10);
    }
    path([f(s*.693,6,.26),f(s*.599,6.79,.369),f(s*.238,7.15,.309),
      f(s*.104,7.602,.17)],[.14,.117,.09,.02],g.sun);
  }

  seated(k,detail,f,bead,path);
  bead(0,6.71,.363,.29,.414,.247,i===0?vermilion:malachite);
  // Round boss and repoussé leaflets conceal the junction with the band.
  bead(0,.542,.448,.731,.627,.28,g.hem);
  if(detail)for(let j=0;j<8;j++){
    const b=TAU*j/8;
    bead(.572*sin(b),.589+.521*cos(b),.561,.117,.242,.144,g.silk,-b,5);
  }
  bead(0,.579,.716,.283,.325,.24,i===0?0x983624:0x2d6e57);
}

function seated(k,detail,f,bead,path){
  // A small seated figure in relief, with crossed knees, gathered sleeves,
  // a narrow shoulder sash and the hands meeting over the lap.
  bead(0,3.86,.178,1.538,2.389,.238,g.old,0,detail?12:5);
  bead(0,4.93,.33,1.081,1.219,.192,g.silk,0,detail?11:5);
  bead(0,1.828,.543,1.527,.211,.67,g.silk);
  bead(0,2.317,.641,1.313,.369,.548,g.raised);
  if(detail){
    const arc=u=>f(1.074*sin(TAU*u),4.93+1.269*cos(TAU*u),.444);
    path(span(23,arc),.081,g.sun,23);
    for(let j=0;j<7;j++){
      const q=(j-3)*.381;
      bead(q,1.552+.137*q*q,.842-.148*q*q,.197,.337,.212,g.hem,-q*.46,6);
    }
    for(const s of sides){
      bead(.482*s,2.3,.98,.78,.292,.327,g.sun,-s*.176);
      path([f(.473*s,3.812,.752),f(.805*s,3.597,.841),f(.944*s,2.978,.88),
        f(.589*s,2.718,1.167),f(.108*s,2.692,1.302)],
        [.186,.235,.229,.153,.11],g.hem,9);
      bead(.123*s,2.683+.056*s,1.334,.235,.123,.184,g.sun);
      bead(.496*s,4.693,.787,.117,.261,.114,g.raised);
    }
    k.sheet(10,8,(u,v)=>{
      const [,w,d]=seatedBody(v*1.53);
      return f(w*sin(u*TAU),2.46+1.53*v,.796+d*cos(TAU*u));
    },g.raised);
    path([f(.591,3.77,1.143),f(.254,3.518,1.33),f(-.367,3.123,1.174),
      f(-.595,2.912,1.087)],[.072,.107,.069,.03],g.silk,7);
    bead(0,4.144,.81,.29,.364,.225,g.raised);
    bead(0,5.427,.775,.251,.268,.243,g.hem);
    bead(0,5.701,.764,.105,.12,.123,g.sun);
    bead(0,4.76,1.25,.073,.134,.083,g.sun);
    for(const s of sides)path([f(.079*s,4.866,1.238),f(.218*s,4.878,1.229),
      f(.348*s,4.917,1.14)],[.011,.034,.009],g.old,4);
  }else bead(0,3.245,.69,.826,1.095,.561,g.raised);
  bead(0,4.851,.816,.512,.612,.459,g.sun,0,10);
}

function pendants(k,h,detail,s){
  const {pose}=h;
  const point=(x,y,z)=>pose(s*x,y,z);
  const tube=(p,r,c,n)=>stroke(k,p,r,c,detail?6:4,detail?n:8);
  // No long drops can be resolved in modern views. A small pierced
  // mount and folded petal sit directly on the shared ear.
  const eye=u=>point(5.726+.323*cos(TAU*u),1.932+.47*sin(TAU*u),
    .669-.164*cos(TAU*u)+.13*sin(TAU*u));
  tube(span(detail?16:8,eye),.097,g.sun,16);
  k.oval(...point(5.706,2.199,.71),.306,.337,.207,g.silk,[0,s*.214,0],detail?12:6);
  if(detail){
    for(let j=0;j<6;j++){
      const b=TAU*j/6;
      k.oval(...point(5.712+.23*sin(b),2.228+.24*cos(b),.82-.04*sin(b)),
        .095,.162,.104,g.raised,[0,s*.214,-s*b],6);
    }
    k.oval(...point(5.714,2.219,.937),.133,.165,.103,g.sun,0,7);
    k.oval(...point(5.724,1.497,.659),.127,.158,.149,g.raised,0,8);
  }

  // Ribbon fold behind the ear. The root is sunk under the side plaque.
  const sash=(u,v)=>{
    const b=TAU*u,d=sin(v*PI);
    const w=(.475+.848*d)*(1-.795*v**6);
    return point(5.935+.954*d+2.008*v+w*cos(b),
      11.376-17.264*v+.448*sin(b)*v,
      -.672-3.287*v+.638*sin(TAU*v)+w*(.622*cos(b)+.19*sin(b)));
  };
  k.sheet(detail?10:4,detail?25:7,sash,(u,v)=>tint(g.silk,.727+.241*cos(2*TAU*u)-.058*sin(TAU*v)),s>0);
  if(!detail)return;
  for(const u of [.014,.493])tube(span(17,v=>sash(u,v)),[.06,.094,.048],g.raised,18);
  // Keep the side pearls against the ribbon and behind the ear. The
  // earlier painted image shows these strands splayed much farther out.
  const strand=t=>{
    const v=.054+.441*t;
    return move(sash(.112+.057*sin(t*PI),v),s*.074,.081,.154);
  };
  tube(span(15,strand),.049,g.silk,17);
  for(let j=0;j<=18;j++){
    const t=j/18,r=j===18?.225:j%6===0?.16:.103;
    k.oval(...strand(t),r,1.235*r,r,j===18?0x285949:j%6===0?g.hem:g.pearl,0,5);
  }
  // The temple locks return to the neck rather than ending abruptly
  // where the crown meets the top of the ear.
  for(let j=0;j<2;j++){
    const d=.646*j;
    tube([point(5.357,7.79,-2.31-d),point(5.6,6.24,-2.92-d),
      point(5.557,4.098,-2.787-d),point(4.796,1.783,-2.267-d),
      point(4.088,.208,-2.442-d),point(4.497,-1.748,-2.98-d),
      point(5.598,-3.21,-2.736-d),point(6.873,-5.152,-2.181-d)],
      [.16,.393,.454,.391,.341,.386,.287,.009],j?0x25273c:0x343753,18);
  }
  // Small openwork palmettes turn back above the helix. No floating
  // prongs beside the face when the head is seen in profile.
  for(let i=0;i<3;i++){
    const a=.392*i;
    const root=point(5.871,11.154-.412*i,-.163-a);
    const leaf=(u,v)=>{
      const t=2*u-1,p=sin(PI*v),spread=.751+.291*i;
      return move(root,s*(spread*p+v*.676+.164*t*p),-v*(1.593+.48*i)+.414*p-.178*t*p,
        -v*.817+.574*t*p+.19*(1-t*t)*p-.643*i);
    };
    k.sheet(7,10,leaf,(u,v)=>tint(i===1?g.brass:g.hem,.689+.3*sin(PI*u)+.168*sin(PI*v)),s<0);
    tube(span(10,v=>leaf(.5,v)),[.034,.094,.017],g.sun,10);
  }
}

export function regalia(k,h,detail){
  const pt=(a,r,y)=>h.pose(r*sin(a),y,r*cos(a)-.523);
  const n=detail?76:24;
  const stem=(p,r,c,n)=>stroke(k,p,r,c,detail?6:4,n);
  hair(k,h,detail);
  // Concave gilt undercut, dark fillet and beaded rim follow the tilted
  // brow line. The undercut closes the gap visible from below the face.
  const rim=[[5.484,-.278],[5.853,-.173],[6.115,-.111],[6.291,.004],
    [6.324,.132],[6.213,.256],[6.25,.521],[6.429,.658],[6.398,.76]];
  const width=(a,r)=>r+.283*cos(a)**2;
  k.sheet(n,rim.length-1,(u,v,j,i)=>{
    const [r,y]=rim[i],a=TAU*u;
    return pt(a,width(a,r),diademY(a)+y);
  },(u,v)=>v<.24?g.old:v<.51?g.raised:v<.78?g.brass:g.hem);
  const cap=(a,v,off=0)=>{
    const b=cos(.5*PI*v);
    const r=width(a,6.41)*b+.163*sin(12*a)*sin(PI*v)+off;
    return pt(a,r,L(diademY(a)+.714,17.744,sin(PI*v*.5)));
  };
  k.sheet(n,detail?21:8,(u,v)=>cap(TAU*u,v),(u,v)=>tint(g.brass,.707+.192*sin(12*TAU*u)+.135*v));
  for(const [r,dy,w] of [[6.329,.055,.087],[6.413,.722,.143]]){
    stem(span(n,u=>pt(TAU*u,width(TAU*u,r),diademY(TAU*u)+dy)),w,g.sun,n);
  }
  if(detail){
    for(let i=0;i<66;i++){
      const a=TAU*i/66;
      k.oval(...pt(a,width(a,6.284),diademY(a)+.417),.148,.172,.142,
        i%6===0?g.pearl:g.raised,0,6);
    }
    // Gadroons converge at the knotted finial on the rear of the cap.
    for(let j=0;j<9;j++){
      const a=1.713+.354*j;
      stem(span(14,v=>cap(a+.068*sin(PI*v),v,.054)),[.13,.166,.236,.08],g.hem,14);
    }
    k.oval(...pt(0,0,17.626),.761,.492,.751,g.raised,0,13);
    k.oval(...pt(0,0,18.126),.486,.663,.487,g.silk,0,11);
  }
  for(let i=-2;i<=2;i++)shrine(k,detail,pt,i);
  for(const s of sides)pendants(k,h,detail,s);
}

// Gilt chased flowers in the lacquer recess. Curved overlapping petals
// throw independent highlights in the face close-up, particularly at the
// shoulders. The coloured enamel lies in the deep outer petal flutes.
function blossom(k,center,r,phase,enamel){
  for(const inner of [false,true]){
    const count=inner?5:8;
    for(let i=0;i<count;i++){
      const a=TAU*i/count+phase+(inner?.417:0),b=sin(a),c=cos(a);
      const h=r*(inner?.591:1)*(.936+.077*sin(i*5.09+phase));
      k.sheet(5,4,(u,v)=>{
        const t=2*u-1;
        const lead=.206+v*(.847-.151*t*t-.083*cos(PI*t*1.58));
        const w=t*(.161+.322*sin(PI*.719*v))*(inner?1.48:1);
        const z=.166+.134*v+.203*v*v+.127*cos(PI*t)+.117*sin(PI*v);
        return move(center,h*(lead*b+w*c),h*(lead*c-w*b),r*z+(inner?.223:0));
      },(u,v)=>tint(v===1?g.hem:inner?g.silk:enamel,
        .572+.332*v+.117*cos(TAU*u)+.071*sin(phase+i)));
    }
  }
  k.oval(...move(center,0,0,r*.483),r*.25,r*.237,r*.251,g.silk,0,8);
  k.oval(...move(center,0,0,r*.669),r*.144,r*.144,r*.139,g.sun,0,7);
}

// The original mandorla nearly fills the altar's height. A tall, pointed
// arch, floral recess and openwork flame finials keep the shape at a distance.
export function aureole(k,detail,reference=false){
  const top=120.9,foot=57.2,n=detail?96:32;
  const line=(u,w=0,dz=0)=>{
    const t=2*u-1,a=abs(t);
    const x=Math.sign(t)*((1-(1-a)**4.36)*16.71-.99*a+.32*sin(6*PI*a)*a);
    const y=top-(top-foot)*(.435*a+.565*a*a);
    const z=-10.94-.84*cos(PI*a);
    return [x+w*(t<0?-1:1)*Math.min(1,a*4),y+w*(1-Math.min(1,a*4)),z+dz];
  };
  const strip=(a,b,c,z,depth=0)=>k.sheet(n,detail?6:1,(u,v)=>line(u,L(a,b,v),z+depth*sin(v*PI)),c);
  strip(-1.62,1.13,g.brass,.25,.21);
  strip(-1.1,-.04,lapis,.64,.06);
  strip(1,2.94,g.silk,.18,.25);
  for(const t of [-1.31,-.07,.46,1.21,2.54])stroke(k,span(n,u=>line(u,t,.62)),t===.46?.29:.142,g.raised,detail?7:4,n);
  // Solid carved lacquer panel tapering towards the belt; lotus and vine
  // carvings fill both shoulders while the outline remains readable.
  k.sheet(detail?17:5,detail?42:13,(u,v)=>{
    const right=line(.5+.5*v,-1.21),z=right[2]-.56+u*(1-u)*2.42;
    return [(2*u-1)*right[0],right[1],z];
  },(u,v)=>tint(reference?0x6d221a:0x8f4225,.61+v*.35+.137*cos(31*u)*sin(62*v)));
  // A sixth, separate shrine crowns the pointed rear screen. It is not
  // part of the figure's five-Buddha headdress or the measured 100 m.
  k.oval(0,118.18,-11.29,2.64,3.81,1.04,g.raised,0,detail?19:7);
  k.oval(0,118.18,-10.73,2.38,3.47,.88,lapis,0,detail?19:7);
  const panel=(x,y,z)=>[1.206*x,113.536+1.216*y,-9.946+z];
  const plaque=(x,y,z,w,h,d,c,rot=0,n=7)=>
    k.oval(...panel(x,y,z),1.206*w,1.216*h,d,c,[0,0,rot],detail?n:5);
  seated(k,detail,panel,plaque,(p,r,c,n)=>stroke(k,p,r,c,5,n));
  for(const s of sides){
    k.pole([8.72*s,52,-3.97],[13.24*s,foot+.74,-9.99],1.19,g.old,8);
    k.pole([4.65*s,84,-3.83],[11*s,92,-11.43],1.04,g.old,7);
  }
  const count=detail?(reference?154:96):28;
  for(let i=0;i<count;i++){
    const u=(i+.5)/count,start=line(u,2.19,.29);
    const a=line(Math.max(0,u-.006),2.19,.31),b=line(Math.min(1,u+.006),2.19,.31);
    const angle=Math.atan2(a[1]-b[1],b[0]-a[0]);
    const w=(detail?(reference?.617:.92):2.17)*(1+abs(2*u-1)*.29),h=2.59+.65*sin(.946*i);
    k.sheet(detail?5:2,detail?6:2,(q,v)=>{
      const d=(q*2-1)*w*(.81+sin(PI*v)*.27)*(1-v**1.68)+.38*sin(v*2*PI+.2*i);
      const t=h*v;
      return move(start,cos(angle)*d+sin(angle)*t,-sin(angle)*d+cos(angle)*t,.52*sin(PI*q)*sin(PI*v));
    },i%3===1?g.sun:g.hem);
  }
  if(!detail)return;
  for(const s of sides){
    const inner=span(35,u=>line(.5+s*(.033+.44*u),-.65,.867));
    for(let i=0;i<inner.length;i++)k.oval(...inner[i],.219,.252,.211,g.sun,0,6);
  }
  for(const s of sides){
    for(let j=0;j<=6;j++){
      const t=.219+j*.102,p=line(.5+s*.5*t,-1.44,.17);
      const flower=move(p,-s*(2.35+.21*sin(j*2.47)),0,.67);
      const r=1.73+.48*cos(j*2.13);
      blossom(k,flower,r,.57*j+s*.47,[0x245960,g.brass,0x892714,0x394574][j%4]);
      const vine=span(13,u=>{const w=(u-.54)*2.46;
        return move(flower,s*(-1.93+2.6*sin(PI*w)*.54),w*3.21,.08+.084*sin(PI*u))});
      if(reference){
        for(let turn=0;turn<3;turn++){
          const v=turn*2.17+j*.831;
          const dx=-s*(1.89+1.57*turn);
          const a=span(31,t=>{
            const rot=v+TAU*1.37*t,r=(1-t)*3.33+.341;
            return move(flower,dx+s*r*cos(rot),r*sin(rot)*1.212,.26+.213*sin(PI*t));
          });
          stroke(k,a,[.068,.214,.138,.157,.034],g.raised,6,32);
          for(let q=1;q<16;q+=3){
            const b=a[q],w=v+TAU*1.37*q/31,c=cos(w),d=sin(w);
            k.oval(...b,.384,.813,.215,q%2?g.silk:g.hem,[.14,.242,-s*w],10);
            k.oval(...move(b,s*.421*c,.32*d,.067),.26,.599,.163,g.hem,[0,.145,-s*(w+1.13)],8);
          }
        }
        const shell=move(flower,-6.11*s,-1.58,.116);
        if(j<5)blossom(k,shell,r*.63,.37*j-s*.31,[0x118469,0xc95b37,0x232f73][j%3]);
      }else stroke(k,vine,[.047,.34,.388,.14,.04],g.hem,6,15);
    }
  }
}

