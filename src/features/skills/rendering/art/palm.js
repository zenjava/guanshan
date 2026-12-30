import { Color, Vector3 } from 'three';
import { sourceHeight, targetHeight } from '../accents.js';
import { profile } from '../strokes.js';

const { PI, sin, cos, sqrt, abs, min, max, exp, hypot } = Math, tau = 2*PI;
const V = () => new Vector3(), C = hex => new Color(hex);
const sat = n => min(1,max(0,n));
const smooth = t => (t=sat(t), t*t*(3-2*t));
const deep=C('#023941'), ink=C('#056462'), beryl=C('#13bea7'), jade=C('#64f5ce');
const snow=C('#e7ffed'), foam=C('#b8fffd'), sky=C('#7bd9ff'), gold=C('#ffe9ac');

// Leave the webbing on the palm. The first ring of each digit inherits the
// exact points of the palm lip, so flexing the four fingers cannot open a seam.
const roots=[-.423,-.202,.031,.247,.425], webs=[.034,.113,.127,.084,-.005];
const lengths=[.824,.902,.836,.678], fan=[-.090,-.014,.088,.185];
const fingerBands=[
  [.049,.953],[.16,.871],[.304,.83],[.373,.886],[.399,.824],[.43,.875],
  [.537,.8],[.623,.771],[.669,.809],[.69,.743],[.728,.784],
  [.825,.749],[.906,.684],[.963,.515],[.99,.273],[1,0]
];
const section=[
 // y, offset, half width, thickness
 [-.857,.021,.116,.021],[-.80,.016,.237,.065],[-.71,.013,.266,.089],
 [-.62,-.004,.287,.105],[-.525,-.012,.344,.123],[-.439,-.017,.399,.127],
 [-.364,-.018,.418,.129],[-.256,-.014,.428,.126],[-.155,-.009,.43,.115],
 [-.085,-.007,.431,.101],[-.017,-.003,.427,.107],[.041,.001,.424,.104],
 [.082,.001,.424,.103]
];
const bell=x=>exp(-x*x);
function carve(){
  const nodes=[], faces=[], lines=[], ends=[];
  function node(x,y,z,shade,dx=0,dy=0,dz=0){
    const p=V().set(x,y,z);
    const n={p,delta:V().set(dx,dy,dz),normal:V(),world:V(),tone:new Color(),shade};
    nodes.push(n);
    return n;
  }
  const a=V(), b=V(), n=V();
  function face(p,q,r,s){
    n.crossVectors(a.subVectors(r.p,p.p),b.subVectors(s.p,q.p));
    for(const v of [p,q,r,s])v.normal.add(n);
    faces.push({p,q,r,s});
  }
  function line(p,q,width,tone,power,glow=false){
    lines.push({p,q,width,tone,power,glow});
  }
  function unite(base,top){
    for(let k=0;k<8;k++){
      const next=(k+1)%8;
      face(base[k],base[next],top[next],top[k]);
    }
  }
  const front=[],back=[];
  for(let j=0;j<section.length;j++){
    const [y,mid,w,d]=section[j], f=[], r=[];
    const blend=smooth((j-8)/4);
    for(let i=0;i<=16;i++){
      const k=min(3,i>>2),u=PI*(i-k*4)/4, v=.5-.5*cos(u), edge=(k+v)*.5-1;
      const root=roots[k]+v*(roots[k+1]-roots[k]);
      const rise=webs[k]+v*(webs[k+1]-webs[k])+.038*sin(u);
      const x=mid+w*edge+(root-mid-w*edge)*blend;
      const h=y+(rise-.082)*blend;
      const arch=sqrt(max(0,1-abs(edge)**3.3));
      const mound=bell((x+.212)/.159)*bell((h+.391)/.205);
      const cup=bell((x-.023)/.183)*bell((h+.25)/.204);
      const knuckle=sin(u)*.5*(roots[k+1]-roots[k])*.84;
      const depth=(d*arch)*(1-.19*cup+.39*mound);
      const pad=depth+(knuckle-depth)*blend;
      const tone=.56+.24*mound-.22*cup+.13*abs(edge)+.053*sin(j*.96);
      f.push(node(x,h,pad,tone));
      r.push(i===0||i===16||(j===section.length-1&&i%4===0)?f[i]:
        node(x,h,-pad*.876,tone*.77+.095*sin(u)));
      if(j&&i){
        face(front[j-1][i-1],front[j-1][i],f[i],f[i-1]);
        face(back[j-1][i],back[j-1][i-1],r[i-1],r[i]);
      }
    }
    if(j)for(const i of [0,16])line(front[j-1][i],f[i],.024,foam,.92,true);
    front.push(f);back.push(r);
  }
  for(let i=0;i<16;i++)face(back[0][i],front[0][i],front[0][i+1],back[0][i+1]);

  for(let k=0;k<4;k++){
    const first=k*4, f=front[front.length-1],r=back[back.length-1];
    let prev=[...f.slice(first,first+5),r[first+3],r[first+2],r[first+1]];
    const w=.5*(roots[k+1]-roots[k]), mid=roots[k]+w, length=lengths[k];
    const root=(webs[k]+webs[k+1])*.5+.016, tilt=fan[k];
    // Angles at the three phalanges. The ring and little finger open last.
    const curl=.74+.065*k;
    for(let j=0;j<fingerBands.length;j++){
      const [t,width]=fingerBands[j],top=[];
      const l0=min(t,.397)*length,l1=max(0,min(t,.69)-.397)*length,l2=max(0,t-.69)*length;
      const dy=l0*(cos(curl*.5)-1)+l1*(cos(curl*1.4)-1)+l2*(cos(curl*2.1)-1);
      const dz=l0*sin(curl*.5)+l1*sin(curl*1.4)+l2*sin(curl*2.1);
      const tipTurn=curl*(.5+.9*smooth((t-.33)/.12)+.7*smooth((t-.62)/.12));
      for(let i=0;i<8;i++){
        const angle=i*tau/8, spread=-cos(angle)*w*width;
        const depth=sin(angle)*w*width*.91;
        const x=mid+tilt*t*t+spread, y=root+length*t-spread*tilt;
        const z=.112*t*t+.046*t*t*t+depth;
        const crease=j===4||j===9;
        top.push(t===1&&i?top[0]:node(x,y,z,
          (.55+.13*sin(angle)+.29*t*t)*(crease?.59:1),
          -.52*tilt*t*t,dy-depth*sin(tipTurn),dz+depth*(cos(tipTurn)-1)));
      }
      unite(prev,top);
      for(const i of [0,4])line(prev[i],top[i],.018,j%5?foam:snow,.96,j%3===0);
      if(j===4||j===9){
        for(let i=1;i<3;i++)line(top[i],top[i+1],.009,ink,.88);
        for(let i=5;i<7;i++)line(top[i],top[i+1],.009,sky,.74);
      }
      // Pearly nail edge and a curved lunula on the back of the hand.
      if(j===10||j===13)for(let i=5;i<7;i++)line(top[i],top[i+1],.014,snow,.88);
      if(j>=11&&j<=13)for(const i of [5,7])line(prev[i],top[i],.009,foam,.8);
      prev=top;
    }
    ends.push(prev[0]);
  }
  // The thumb sweeps away from the thenar eminence on a separate axis.
  const thumb=[
    [-.178,-.459,.028,.063],[-.242,-.398,.046,.122],[-.286,-.328,.083,.15],
    [-.373,-.249,.123,.14],[-.436,-.185,.139,.114],[-.478,-.127,.145,.121],
    [-.49,-.104,.15,.108],[-.516,-.071,.155,.113],[-.537,-.028,.163,.104],
    [-.566,.037,.177,.098],[-.583,.096,.19,.092],[-.596,.138,.202,.078],
    [-.6,.169,.208,.051],[-.6,.18,.21,0]
  ];
  let prev;
  for(let j=0;j<thumb.length;j++){
    const [x,y,z,r]=thumb[j],t=j/(thumb.length-1);
    const p=thumb[max(j-1,0)],q=thumb[min(j+1,thumb.length-1)];
    const h=q[1]-p[1],w=q[0]-p[0],m=hypot(h,w),top=[];
    for(let i=0;i<8;i++){
      const u=i*tau/8, side=-cos(u)*r;
      top.push(!r&&i?top[0]:node(x+h/m*side,y-w/m*side,z+r*.91*sin(u),
        j===6?.39:.67+.17*t,.198*t*t,-.103*t*t,.228*t*t));
    }
    if(j){
      unite(prev,top);
      line(prev[0],top[0],.02,foam,.88,j%2===0);
      if(j>5)line(prev[4],top[4],.018,jade,.89);
      if(j===6||j===10)for(let i=1;i<3;i++)line(top[i],top[i+1],.01,snow,.86);
    }
    prev=top;
  }
  ends.push(prev[0]);
  // Follow the actual relief of the palm at each engraving. Mirrored in the
  // translucent back as internal threads so the caster sees the lines too.
  const tracks=[
    [1.9,9.3,7.2,8.6,6.8,3.8], [1.6,9.2,7.2,8.1,14.6,6.9],
    [5.9,9.3,11.4,8.8,15,10.1], [7.9,3.8,9.6,5.6,8.9,7.6],
    [3.4,3.2,8.5,2.5,12.8,3.6], [3.4,2.6,8.7,2.3,12.4,2.9]
  ];
  for(const [x0,y0,x1,y1,x2,y2] of tracks){
    let last;
    for(let i=0;i<=11;i++){
      const t=i/11,u=1-t;
      const x=u*u*x0+2*u*t*x1+t*t*x2, y=u*u*y0+2*u*t*y1+t*t*y2;
      const l=Math.floor(x),j=Math.floor(y);
      const p=a.copy(front[j][l].p).lerp(front[j][l+1].p,x-l);
      const q=b.copy(front[j+1][l].p).lerp(front[j+1][l+1].p,x-l);
      p.lerp(q,y-j);
      const sample=node(p.x,p.y,p.z+.002,1);
      if(last){
        const strength=.5+.5*sin(PI*(t-.046));
        line(last,sample,.027*strength,deep,.77);
        line(last,sample,.011*strength,foam,.94);
      }
      last=sample;
    }
  }
  for(const v of nodes)v.normal.normalize();
  return {nodes,faces,lines,ends};
}

export default function palm({add,beam,tint,glow,camera,right,up}){
  const model=carve();
  const pos=V(),across=V(),lift=V(),push=V(),view=V(),local=V();
  const a=V(), b=V(), c=V(), p=V(), q=V();
  const f0=V(), f1=V(), f2=V(), f3=V();
  function mist(at,w,h,color,alpha,layer=tint,shape=profile.smoke){
    if(alpha<.002)return;
    f0.copy(at).addScaledVector(right,-w).addScaledVector(up,-h);
    f1.copy(at).addScaledVector(right,w).addScaledVector(up,-h);
    f2.copy(at).addScaledVector(right,w).addScaledVector(up,h);
    f3.copy(at).addScaledVector(right,-w).addScaledVector(up,h);
    layer.quad(f0,f1,f2,f3,color,alpha,alpha,shape);
  }
  function drawHand(size,flex,strength,age){
    view.subVectors(camera.position,pos).normalize();
    local.set(view.dot(across),view.dot(lift),view.dot(push));
    for(let i=0;i<model.nodes.length;i++){
      const v=model.nodes[i],n=v.normal;
      a.copy(v.p).addScaledVector(v.delta,flex);
      v.world.copy(pos).addScaledVector(across,size*a.x).addScaledVector(lift,size*a.y)
        .addScaledVector(push,size*a.z);
      const rim=1-min(1,abs(n.dot(local)));
      const glint=bell((a.y-.33*a.x-3.7*age+.81)*12);
      const tone=v.shade+.13*n.y-.074*n.x+.25*rim*rim;
      v.tone.copy(deep).lerp(beryl,sat(1.6*(tone-.19)))
        .lerp(jade,sat((tone-.64)*2.87)).lerp(snow,sat(.59*glint+.44*rim**4));
    }
    // Rear and front sheets are translucent. The thickness under the
    // knuckles stays legible even when seen exactly along the flight path.
    for(let i=0;i<model.faces.length;i++){
      const {p,q,r,s}=model.faces[i];
      tint.gouraud(p.world,q.world,r.world,s.world,p.tone,q.tone,r.tone,s.tone,.61*strength);
    }
    for(let i=0;i<model.lines.length;i++){
      const l=model.lines[i];
      beam(l.p.world,l.q.world,size*l.width,l.tone,l.power*strength,l.power*strength,l.glow);
    }
  }

  return (skill,from,to,cue,zones)=>{
    const source=from.clone(), target=(zones?.[0]?.origin??to).clone();
    source.y+=sourceHeight.palm;
    target.y+=targetHeight.palm;
    const axis=target.clone().sub(source);
    const distance=axis.length();
    if(distance<.0001)axis.set(0,0,-1);
    else axis.multiplyScalar(1/distance);
    const side=V().set(axis.z,0,-axis.x);
    if(side.lengthSq()<.0001)side.set(1,0,0);
    side.normalize();
    const vertical=V().crossVectors(axis,side).normalize();
    const radius=zones?.[0]?.radius??cue.pulses[0]?.radius??skill.radius;
    const offset=(out,origin,x,y,z)=>out.copy(origin).addScaledVector(side,x)
      .addScaledVector(vertical,y).addScaledVector(axis,z);
    add(cue.duration,()=>{
      const {age,charge,travel,fade,delay}=cue;
      const after=age-delay, passed=max(0,after), u=travel*(.62+.38*travel);
      const open=smooth((age-.015)/max(.04,delay*.65));
      const size=.14+.36*charge+.42*smooth(travel/.78)+.114*smooth(passed/.098);
      const rot=.25*(1-open)-.144-.083*sin(PI*travel);
      const yaw=.56*(1-open)-.237*sin(PI*travel)+.252*smooth(passed/.19);
      // A rolled wrist uncurls on release. Its centre reaches the gameplay
      // point at cue.delay even for a target inside arm's reach.
      pos.lerpVectors(source,target,u).addScaledVector(vertical,.093*sin(PI*u));
      across.copy(side).multiplyScalar(cos(rot)).addScaledVector(vertical,sin(rot));
      lift.copy(vertical).multiplyScalar(cos(rot)).addScaledVector(side,-sin(rot));
      push.copy(axis).multiplyScalar(cos(yaw)).addScaledVector(across,sin(yaw));
      across.crossVectors(lift,push).normalize();
      const near=smooth((camera.position.distanceTo(pos)-.28)/max(.5,1.5*size));
      const show=fade*near*smooth(age/.047), body=show*(1-smooth((passed-.053)/.227));
      if(body>.001){
        drawHand(size,.97*(1-open)+.11*smooth(passed/.2),body,age);
        mist(pos,size*.98,size*1.22,jade,body*.27,glow,profile.bloom);
        // A separate current feeds each finger. The last point is bound to
        // the moving pad. When the palm stops, the trailing air catches up.
        const reach=min(2.9,u*distance)*(1-smooth(passed/.18));
        for(let i=0;i<model.ends.length;i++){
          const tip=model.ends[i].world;
          for(let j=0;j<=18;j++){
            const v=j/18,w=1-v,turn=tau*i/5+age*10+w*4.95;
            const amp=.5*size*w*(.59+.74*charge+.35*sin(v*PI));
            offset(p,pos,cos(turn)*amp,sin(turn)*amp,-w*reach-.39*w*size);
            p.addScaledVector(c.subVectors(tip,pos),v*v);
            const width=size*(.015+.076*sin(PI*v))*w;
            q.copy(p).addScaledVector(side,width*cos(turn+.86))
              .addScaledVector(vertical,width*sin(turn+.86));
            if(j){
              tint.quad(a,p,q,b,i%2?sky:jade,body*.37*v,0);
              beam(a,p,size*(.009+.018*v),i%2?foam:snow,body*v*.76,body*v*.84,false);
            }
            a.copy(p);b.copy(q);
          }
        }
      }
      if(travel<.20||show<.001)return;
      // Slipstream rolls around the palm. Centrifugal spread at contact
      // consumes only the assigned radius; the low-density tail is swept back.
      const split=1-exp(-passed*7.8);
      const shock=show*smooth((travel-.2)/.67)*(1-smooth(passed/.6));
      const span=radius*min(1,.417+.61*split);
      for(let k=0;k<3;k++){
        for(let j=0;j<=21;j++){
          const v=j/21, f=sin(PI*v), phase=k*tau/3+age*5.4+v*(1.91-.83*split);
          const rad=span*(.8+.18*f+.02*cos(6*phase+age*18));
          const y=max(-.91,sin(phase)*rad);
          const z=.14-(.5+split)*(1-v)-.12*sin(PI*v)-.38*split;
          offset(p,pos,cos(phase)*rad,y,z);
          offset(q,pos,cos(phase)*rad*(1-.124*f),y*(1-.124*f),z-.18*f);
          if(j){
            tint.quad(a,p,q,b,foam,shock*.48*f,0);
            beam(a,p,(.017+.04*f)*size,snow,shock*f*.84);
          }
          if(j%3===1){
            const width=.135+.167*split+.069*sin(phase*13);
            mist(p,width*1.58,width,foam,shock*f*.63);
          }
          a.copy(p);b.copy(q);
        }
      }
      if(after<0)return;
      // Dew breaks from the pressure front and falls in world gravity.
      for(let i=0;i<27;i++){
        const t=passed-.024*(i%4);
        if(t<=0)continue;
        const angle=i*2.39996+.16*cos(i*3.7), life=.31+.23*(.5+.5*sin(i*1.33));
        if(t>=life)continue;
        const prior=max(0,t-.021),speed=1.05+1.48*abs(cos(i*7.3));
        const arc=sin(angle)*1.6+.87, drift=.92+sin(i*5)*.73;
        const x=.29*cos(angle),y=.31*sin(angle);
        offset(p,target,x+cos(angle)*speed*t,y+arc*t,drift*t);
        offset(q,target,x+cos(angle)*speed*prior,y+arc*prior,drift*prior);
        p.y-=4.905*t*t;q.y-=4.905*prior*prior;
        if(p.y<=to.y+.04)continue;
        const opacity=show*sqrt(1-t/life);
        beam(q,p,.017+.016*(i%3),i%5?foam:gold,0,opacity);
        mist(p,.082,.067,i%5?sky:gold,.51*opacity,glow,profile.bloom);
      }
    });
  };
}
