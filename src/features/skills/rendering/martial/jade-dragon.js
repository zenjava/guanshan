import { Color, Quaternion, Vector3 } from 'three';
import { createGoldenDragon } from './golden-dragon.js';

const {sin,cos,min,max,PI,sqrt,abs,floor}=Math,TAU=PI*2;
const V=()=>new Vector3(),C=hex=>new Color(hex);
const ink=C('#7f3315'),gold=C('#ffbc50');
const opal=C('#ffda88'),light=C('#fff0be');
const palette=[C('#ffb443'),C('#f89a35'),C('#ffdf79')];
const clamp=x=>min(1,max(x,0));
const ease=x=>(x=clamp(x),x*x*(3-2*x));
const segments=64, subdivisions=16;
const knuckles=[[-.27,.544,.086],[-.083,.65,.088],[.111,.599,.084],[.281,.437,.073]];

// Natural cubic spline with chord-length knots. Curvature and heading are
// continuous even where the three sweeps cross the same impact point.
function spine(points,forward,lift){
  const n=points.length-1,span=new Float64Array(n),factor=new Float64Array(n+1);
  const second=points.map(V),delta=V();
  for(let i=0;i<n;i++)span[i]=max(.001,points[i].distanceTo(points[i+1]));
  for(let i=1;i<n;i++){
    const a=span[i-1],b=span[i],divisor=2*(a+b)-a*factor[i-1];
    factor[i]=b/divisor;
    second[i].subVectors(points[i+1],points[i]).multiplyScalar(6/b)
      .addScaledVector(delta.subVectors(points[i],points[i-1]),-6/a)
      .addScaledVector(second[i-1],-a).multiplyScalar(1/divisor);
  }
  for(let i=n-1;i>0;i--)second[i].addScaledVector(second[i+1],-factor[i]);

  // Integrate distance once per cast. Parallel transport keeps the up vector
  // continuous through the high bank, with a soft restoring roll from gravity.
  const samples=[],rot=new Quaternion(),level=V(),axis=V();
  for(let i=0;i<n;i++){
    const h=span[i];
    for(let j=i?1:0;j<=subdivisions;j++){
      const u=j/subdivisions,v=1-u,prev=samples[samples.length-1];
      const p=V().copy(points[i]).lerp(points[i+1],u)
        .addScaledVector(second[i],(v*v-1)*v*h*h/6)
        .addScaledVector(second[i+1],(u*u-1)*u*h*h/6);
      const dir=V().subVectors(points[i+1],points[i]).multiplyScalar(1/h)
        .addScaledVector(second[i],(1-3*v*v)*h/6)
        .addScaledVector(second[i+1],(3*u*u-1)*h/6);
      if(dir.lengthSq()<1e-9)dir.copy(prev?.dir??forward);
      dir.normalize();
      const ds=prev?p.distanceTo(prev.p):0,side=V();
      level.crossVectors(dir,lift);
      if(prev){
        side.copy(prev.side).applyQuaternion(rot.setFromUnitVectors(prev.dir,dir));
        if(level.lengthSq()>.025){
          level.normalize();
          const bank=dir.dot(axis.crossVectors(side,level));
          side.applyAxisAngle(dir,bank*min(.31,ds*1.82));
        }
      }else side.copy(level);
      if(side.lengthSq()<1e-8)side.crossVectors(forward,lift);
      side.addScaledVector(dir,-side.dot(dir)).normalize();
      samples.push({p,dir,side,arc:(prev?.arc??0)+ds});
    }
  }
  return samples;
}

function flightPath(source,goal,side,lift,aim,size,skill){
  const points=[];
  function knot(origin,x,y,z){
    points.push(origin.clone().addScaledVector(aim,x).addScaledVector(lift,y).addScaledVector(side,z));
    return (points.length-1)*subdivisions;
  }
  const d=source.distanceTo(goal),reach=max(4.85*size,d);
  // The hidden lead-in provides actual length for the uncoiling tail. The
  // wrist starts inside a broad helical turn instead of a compressed line.
  for(const [x,y,z] of [[1.3,.1,.35],[.1,1.15,-1.44],[-1.65,1.94,-1.88],
    [-3.01,1.73,-.83],[-3.14,.85,.91],[-1.68,.14,1.98]]){
    knot(source,x*size,y*size,z*size);
  }
  const start=knot(source,.14*size,.35*size,1.64*size);
  knot(source,reach*.18,1.27*size,.47*size);
  knot(source,reach*.35,1.84*size,-.76*size);
  // At arm's length the lunging neck has to come around the far shoulder.
  // Compress the longitudinal S curve there, retaining its transverse radius.
  const proximity=ease((d/size-2.4)/4.6);
  knot(source,d*.56,1.45*size,(-1.26+.79*proximity)*size);
  const approach=min(9.8*size,d);
  knot(goal,-.314*approach-.96*(1-proximity)*size,.95*size,.58*size);
  knot(goal,-(.135*approach+.63*(1-proximity)*size),.49*size,1.36*size);
  const first=knot(goal,0,0,0);
  // The strikes travel through the mark. Never reverse the direction there.
  // Each successive oval rises higher and turns farther back over the shoulder.
  const radius=size*(1.86+.58*clamp((d/size-3)/5));
  function loop(rx,ry,rz,bank){
    for(let i=1;i<8;i++){
      const t=i*TAU/8,a=sin(t),b=1-cos(t);
      knot(goal,.51*size*a-rx*b,ry*b-.28*size*a+bank*a*b,-rz*a+.17*size*b);
    }
    return knot(goal,0,0,0);
  }
  const second=loop(radius,.94*size,2.09*size,.32*size);
  const third=loop(radius*1.16,1.34*size,2.32*size,-.27*size);
  for(const [x,y,z] of [[-.35,.34,-1.73],[-1.6,1.57,-2.34],[-2.18,3.01,-1.04],
    [-1.55,4.06,.71],[.17,4.73,1.63],[1.82,5.74,1.09]]){
    knot(goal,x*size,y*size,z*size);
  }
  const path=spine(points,aim,lift);
  const arc=[start,first,second,third,path.length-1].map(i=>path[i].arc);
  const times=[0,skill.delay,skill.delay+skill.interval,skill.delay+2*skill.interval];
  times.push(times[3]+.62);
  const speed=i=>(arc[i+1]-arc[i])/(times[i+1]-times[i]);
  // A shared velocity on either side of every contact keeps impulse in the
  // travelling wave. The last climb converts forward speed into altitude.
  const v=min(2.21*speed(0),1.24*speed(1),1.22*speed(2),2.44*speed(3));
  const slope=[.29*speed(0),v,v*1.034,v*1.09,.072*speed(3)];
  function distance(t){
    let i=0;
    while(i<3&&t>times[i+1])i++;
    const dt=times[i+1]-times[i],u=clamp((t-times[i])/dt);
    return arc[i]+(arc[i+1]-arc[i])*ease(u)
      +dt*u*(1-u)*((1-u)*slope[i]-u*slope[i+1]);
  }
  return {path,distance,span:min(10.24*size,.84*(arc[2]-arc[1]),arc[0])};
}

// Sculpt the palm once. These are curved transverse sections through the wrist,
// thumb, and each phalanx, with height toward the viewer and engraved folds.
// All sections are submitted to the shared indexed stream, including the rims.
function carvedHand(){
  const brass=C('#a45019'),burnish=C('#f79f36'),glint=C('#fff0aa');
  const bands=[glint,brass,burnish,C('#ffd36d'),C('#cb701f'),C('#813816'),glint];
  const nodes=[],panels=[],lines=[];
  function node(x,y,z,tone,flex=0){
    nodes.push({x,y,z,tone,flex});
    return nodes.length-1;
  }
  function carve(contours,hand=false){
    let prev=-1;
    for(let n=0;n<contours.length;n++){
      const [x,y,z,w,h,shade,flex=0]=contours[n],first=nodes.length;
      const lo=contours[max(0,n-1)],hi=contours[min(n+1,contours.length-1)];
      const tilt=hand?0:Math.atan2(hi[0]-lo[0],hi[1]-lo[1]);
      for(let j=0;j<7;j++){
        const angle=j*PI/6,across=-cos(angle),depth=sin(angle);
        // Raised thenar and hypothenar pads flank a hollow central cup.
        const pad=hand ? .37*abs(across)*sin(PI*n/contours.length):0;
        const tone=bands[j].clone().multiplyScalar(shade*(1+pad));
        node(x+w*across*cos(tilt),y-w*across*sin(tilt),z+h*depth*(1+pad),tone,flex);
        if(n&&j)panels.push([prev+j-1,prev+j,first+j,first+j-1]);
      }
      if(n)for(const j of [0,6]){
        lines.push([prev+j,first+j,hand ? .016:.011,light,.84,true]);
      }
      prev=first;
    }
  }
  // Broad heel, rounded edge, slightly asymmetric knuckle line.
  carve([[0,-.551,0,.138,.047,.35],[0,-.514,.011,.207,.083,.76],
    [.008,-.442,.021,.261,.116,.88],[.006,-.359,.024,.314,.132,.74],
    [-.005,-.265,.016,.35,.136,.59],[0,-.151,.019,.368,.119,.76],
    [.002,-.058,.029,.369,.104,.91],[.005,.029,.031,.367,.094,.78],
    [0,.069,.032,.342,.078,.54]],true);
  // Two joint recesses and rounded terminal pads, not square finger caps.
  const profile=[[0,1.01,.72],[.17,1,.96],[.382,.90,.8],[.427,.956,.51],
    [.493,.936,1.18],[.696,.823,.63],[.772,.841,1.19],[.898,.76,.98],
    [.965,.53,1.22],[1,.135,1.48]];
  for(const [x,y,w] of knuckles){
    carve(profile.map(([f,r,k])=>[
      x*(1+.131*f+.039*f*f),.016+(y-.016)*f,.036+.022*f+.111*f*f,
      w*r,w*r*.94,k,f*f,
    ]));
  }
  carve([[-.133,-.379,.084,.093,.089,.67],[-.217,-.296,.072,.137,.104,.96],
    [-.313,-.198,.081,.126,.11,.85],[-.423,-.138,.092,.10,.08,.72],
    [-.491,-.076,.113,.093,.085,.62],[-.536,-.009,.131,.086,.081,1.02,.21],
    [-.57,.066,.154,.073,.064,.94,.42],[-.574,.104,.17,.053,.043,1.28,.53],
    [-.577,.121,.178,.017,.014,1.44,.61]]);
  function engraving(x0,y0,x1,y1,x2,y2,width){
    let last=-1;
    for(let j=0;j<=6;j++){
      const u=j/6,v=1-u;
      const x=x0*v*v+2*x1*u*v+x2*u*u,y=y0*v*v+2*y1*u*v+y2*u*u;
      const at=node(x,y,.169-.26*x*x,ink);
      node(x,y-.013,.168-.26*x*x,light);
      if(j){
        lines.push([last,at,width,ink,.78,false]);
        lines.push([last+1,at+1,width*.63,opal,.65,false]);
      }
      last=at;
    }
  }
  engraving(-.255,-.087,-.031,-.169,-.012,-.408,.023);
  engraving(-.182,-.078,.047,-.172,.269,-.198,.019);
  engraving(-.079,-.04,.093,-.107,.327,-.046,.017);
  engraving(-.145,-.446,.045,-.493,.18,-.426,.015);
  return {nodes,panels,lines};
}

export function jadeDragon(strokes){
  const {add,tint,glow,beam,camera}=strokes;
  const drawDragon=createGoldenDragon(strokes);
  const a=V(),b=V(),c=V(),d=V(),e=V(),forward=V(),right=V(),lift=V();
  const start=V(),end=V(),groundAxis=V();
  const shaded=tint.gouraud
    ? (a,b,c,d,ca,cb,cc,cd,alpha)=>tint.gouraud(a,b,c,d,ca,cb,cc,cd,alpha)
    : (a,b,c,d,ca,cb,cc,cd,alpha)=>tint.quad(a,b,c,d,ca,alpha);
  function dragon(flight,pose,time,after,focus,impact){
    const {path,span}=flight,{size,rows}=pose;
    const arc=flight.distance(time),birth=ease(time/.112),dissolve=ease((after-.04)/.578);
    const exposure=.106+.99*ease(time/.242);
    pose.time=time;pose.birth=birth;pose.dissolve=dissolve;
    pose.focus=focus;pose.impact=impact;pose.gap=span/segments;
    pose.headScale=.94*size;
    // Binary lookup for the head, then a monotone sweep down the spine.
    // Arc length and orientation depend only on simulated seconds. Seeking,
    // pausing, and frame skips do not introduce stretch or a frozen tail.
    let lo=0,hi=path.length-1;
    while(hi-lo>1){
      const mid=(lo+hi)>>1;
      if(path[mid].arc<=arc)lo=mid;else hi=mid;
    }
    let j=lo;
    for(let i=0;i<=segments;i++){
      const row=rows[i],x=row.u,at=arc-x*span;
      while(j>0&&path[j].arc>at)j--;
      const left=path[j],next=path[j+1],ds=max(.000001,next.arc-left.arc);
      const u=clamp((at-left.arc)/ds),v=1-u;
      row.p.copy(left.p).lerp(next.p,ease(u))
        .addScaledVector(left.dir,u*v*v*ds).addScaledVector(next.dir,-u*u*v*ds);
      row.dir.copy(left.dir).lerp(next.dir,u).normalize();
      row.side.copy(left.side).lerp(next.side,u);
      row.side.addScaledVector(row.dir,-row.side.dot(row.dir)).normalize();
      // A torsional wave travels down the body after the head banks.
      const twist=.171*sin(12.42*time-9.41*x)+.236*x*sin(15*time-11.8*x);
      row.up.crossVectors(row.side,row.dir).normalize();
      row.side.multiplyScalar(cos(twist)).addScaledVector(row.up,sin(twist));
      row.up.crossVectors(row.side,row.dir).normalize();
      const reveal=ease((exposure-x+.117)/.19);
      const trailing=1-ease((dissolve-(1-x)*.72)/.28);
      row.opacity=trailing*reveal*birth;
      const shoulder=.278+.046*ease(x/.144),taper=1-.956*ease((x-.155)/.868);
      row.width=size*shoulder*taper*(1+.032*sin(14*time-8.6*x)*sin(PI*x));
    }
    drawDragon(pose);
  }
  const palmAxis=V(),palmUp=V(),bodyAxis=V(),wing=V();
  const palmRight=V(),palmNormal=V(),palmLift=V();
  const {nodes,panels,lines}=carvedHand(),world=nodes.map(V);
  const faceRay=V(),offset=V();
  let faceDistance=0,faceRadius=0;
  function reserveFace(pose){
    if(!camera?.position)return;
    const head=pose.rows[0];
    faceRay.copy(head.p).addScaledVector(head.dir,.52*pose.headScale)
      .addScaledVector(head.up,.095*pose.headScale).sub(camera.position);
    faceDistance=faceRay.length();
    faceRadius=pose.headScale*.91;
    faceRay.normalize();
  }
  // Project the muzzle's protective disk to each palm's actual depth. This
  // works in the moving local frame too, where the camera can be a plain pose.
  function clearOfFace(p,r){
    if(faceDistance<.001)return 1;
    offset.subVectors(p,camera.position);
    const z=offset.dot(faceRay);
    const close=ease((offset.length()-1.06*r)/max(.36,1.72*r));
    if(z<=0||z>faceDistance+faceRadius)return close;
    const away=offset.addScaledVector(faceRay,-z).length();
    const ratio=z/faceDistance,limit=faceRadius*ratio+r;
    const clear=ease((away-limit*.79)/(.53*limit+.04));
    return close*max(clear,ease((z-faceDistance)/faceRadius));
  }
  function stamp(center,sign,opacity,size,bend,curl){
    if(opacity<=.012)return;
    // Keep the joints in profile even in the view along the attack line.
    if(camera?.position)palmNormal.subVectors(center,camera.position).normalize();
    else palmNormal.copy(forward);
    palmRight.crossVectors(palmNormal,lift);
    if(palmRight.lengthSq()<.003)palmRight.copy(right);
    palmRight.normalize();
    palmLift.crossVectors(palmRight,palmNormal).normalize();
    const co=cos(bend),si=sin(bend);
    palmAxis.copy(palmRight).multiplyScalar(sign*co).addScaledVector(palmLift,si);
    palmUp.copy(palmLift).multiplyScalar(co).addScaledVector(palmRight,-sign*si)
      .addScaledVector(palmNormal,.18+.206*si).normalize();
    bodyAxis.crossVectors(palmAxis,palmUp).multiplyScalar(sign).normalize();
    for(let i=0;i<nodes.length;i++){
      const n=nodes[i];
      world[i].copy(center).addScaledVector(palmAxis,n.x*size)
        .addScaledVector(palmUp,(n.y-.38*curl*n.flex)*size)
        .addScaledVector(bodyAxis,(n.z+curl*n.flex)*size);
    }
    for(let i=0;i<panels.length;i++){
      const [ia,ib,ic,id]=panels[i];
      shaded(world[ia],world[ib],world[ic],world[id],
        nodes[ia].tone,nodes[ib].tone,nodes[ic].tone,nodes[id].tone,opacity);
    }
    // The thin radiant rim stays in the additive stream. Engraved shadows
    // and their polished lower edges stay legible against bright scenery.
    for(let i=0;i<lines.length;i++){
      const [ia,ib,w,tone,k,edge]=lines[i],p=world[ia],q=world[ib];
      if(edge){
        const radius=size*w*3.1;
        a.copy(p).addScaledVector(palmAxis,-radius);
        b.copy(p).addScaledVector(palmAxis,radius);
        c.copy(q).addScaledVector(palmAxis,radius);
        d.copy(q).addScaledVector(palmAxis,-radius);
        glow.quad(a,b,c,d,tone,k*opacity*.49,k*opacity*.49,2);
      }else beam(p,q,w*size,tone,k*opacity,k*opacity,false);
    }
  }

  // The streamers sample the exact same fan as the palms at earlier times.
  // Their tips keep moving for a short interval after an imprint dissolves.
  function handPath(out,beat,sign,i,wave,size){
    const u=beat*(.48+.52*beat),arch=sin(u*PI);
    const turn=.69*sin(u*4.46+i*.77+wave*1.68);
    const width=sign*size*(.36*(1-u)+arch*(1.19+.17*i+.29*wave));
    const rise=.354*(1-u)+arch*(.49+floor(i/2)*.649+.17*wave+turn*sign*.611);
    out.copy(start).lerp(end,u).addScaledVector(right,width).addScaledVector(lift,rise*size);
    return turn;
  }
  const last=V(),tip=V(),wind=V(),drift=V();
  function stream(beat,sign,i,wave,size,tone,strength){
    if(strength<.01)return;
    const phase=i*2.41+wave*1.577+beat*7;
    for(let strand=-1;strand<=1;strand+=2){
      let previous=0;
      for(let j=0;j<=10;j++){
        const x=j*.1,at=clamp(beat-.287*x);
        if(at<=0)break;
        handPath(tip,at,sign,i,wave,size);
        const twist=phase+strand*1.571+x*4.34;
        wind.copy(lift).multiplyScalar(cos(twist)).addScaledVector(right,sin(twist));
        tip.addScaledVector(wind,size*(.103+.124*x)).addScaledVector(lift,size*(-.19+.134*x));
        const alpha=strength*clearOfFace(tip,size*.1)*(1-x)**1.38;
        if(j){
          beam(last,tip,size*(.027+.054*(1-x)),strand>0?tone:opal,previous*.64,alpha*.64,true);
          const width=size*(.163-.116*x);
          a.copy(last).addScaledVector(wind,width);
          b.copy(tip).addScaledVector(wind,width);
          glow.quad(last,a,b,tip,tone,previous*.097,alpha*.097,2);
        }
        last.copy(tip);previous=alpha;
      }
    }
    // Ember paths are functions of time, so pausing and seeking remain exact.
    for(let j=0;j<7;j++){
      const life=(beat*2.42+j*.618+i*.21)%1,at=clamp(beat-.231*life);
      if(!at)continue;
      handPath(tip,at,sign,i,wave,size);
      const arc=j*2.4+phase+life*2.81;
      drift.copy(right).multiplyScalar(cos(arc)).addScaledVector(lift,sin(arc));
      tip.addScaledVector(drift,(.16+.28*life)*size);
      last.copy(tip).addScaledVector(forward,-size*(.026+.11*life))
        .addScaledVector(drift,-size*.064*life);
      const alpha=strength*clearOfFace(tip,size*.062)*sin(life*PI);
      beam(last,tip,size*(.021+.025*life),j%2?light:gold,0,alpha,true);
    }
  }

  function pulse(q,wave,lifetime,radius,color){
    // Lift two asymmetric fins of spray from the actual contact radius.
    // The shared effects layer supplies the core light and impact smoke.
    const u=clamp(lifetime/.62),r=radius*(1-(1-u)**3),strength=(1-u)**2;
    const halfGravity=9.81*.5;
    // The third strike throws a wider, heavier fan of incandescent flecks.
    // Each filament follows the same ballistic arc as its trailing point.
    for(let j=0;j<(wave===2?27:13);j++){
      const angle=j*2.39996+wave*.83;
      const dt=lifetime-.009*(j%5);
      if(dt<=0||dt>.47)continue;
      const behind=max(0,dt-.042),liftSpeed=(wave===2?3.44:2.18)+1.21*sin(j*6.78);
      const speed=(wave===2?4.61:3.42)+1.43*sin(j*2.49);
      const height=.17+dt*(liftSpeed-halfGravity*dt);
      if(height<=0)continue;
      e.copy(groundAxis).multiplyScalar(speed*cos(angle)).addScaledVector(right,speed*sin(angle));
      a.copy(q).addScaledVector(e,behind);
      b.copy(q).addScaledVector(e,dt);
      a.y+=.17+behind*(liftSpeed-halfGravity*behind);
      b.y+=height;
      const alpha=(1-dt/.47)*min(height*9,1);
      beam(a,b,.025+.015*(j%3),j%3?color:light,0,alpha,true);
    }
    for(let side=-1;side<=1;side+=2){
      for(let i=0;i<=16;i++){
        const w=i/16,phi=side*(.19+1.34*w+.71*u)+wave*1.065;
        const sweep=sin(PI*w),span=r*(.72+.224*w);
        c.copy(q).addScaledVector(right,span*cos(phi)).addScaledVector(groundAxis,span*sin(phi));
        c.y+=.106+u*.28;
        d.copy(c);
        d.y+=sweep*(.54+.28*sin(w*17+u*14))*strength;
        if(i){
          glow.quad(a,b,d,c,color,.25*sweep*strength,.081*sweep*strength);
          beam(b,d,.028+.038*strength,i%3?color:gold,strength*sweep,.71*strength*sweep,false);
        }
        a.copy(c);b.copy(d);
      }
    }
  }
  return function cast(skill,p,q,cue){
    const contact=skill.delay+2*skill.interval,duration=contact+.62;
    // Paths are frozen at cast time. Outdoor tracking and moving platforms
    // still apply their common scene transform exactly once after animation.
    const source=p.clone(),goal=q.clone();
    source.y+=1.15;goal.y+=.83;
    const aim=goal.clone().sub(source),distance=aim.length(),size=.59+.41*clamp(distance/8);
    if(distance<1e-6)aim.set(0,0,-1);else aim.multiplyScalar(1/distance);
    const side=new Vector3(-aim.z,0,aim.x);
    if(side.lengthSq()<1e-8)side.set(1,0,0);else side.normalize();
    const vertical=V().crossVectors(side,aim).normalize();
    const path=flightPath(source,goal,side,vertical,aim,size,skill);
    const rows=Array.from({length:segments+1},(_,i)=>({
      p:V(),dir:V(),side:V(),up:V(),width:0,opacity:0,u:i/segments,
    }));
    const pose={rows,size,camera,time:0,focus:0,dissolve:0,birth:0,headScale:.94*size,gap:0,impact:0,
      first:skill.delay,interval:skill.interval};
    add(duration,f=>{
      const time=f*duration;
      start.copy(source);end.copy(goal);right.copy(side);lift.copy(vertical);forward.copy(aim);
      groundAxis.set(side.z,0,-side.x);
      const waveIndex=min(2,max(0,Math.round((time-skill.delay)/skill.interval)));
      const delta=time-skill.delay-waveIndex*skill.interval;
      const impact=cue?.impact??(delta>=0?ease(1-delta/.174):0);
      const focus=max(ease(1-abs(delta)/.139),impact);
      dragon(path,pose,time,max(0,time-contact),focus,impact);
      reserveFace(pose);
      for(let wave=0;wave<3;wave++){
        const t=time-wave*skill.interval;
        if(t<0||t>=skill.delay+.62)continue;
        const color=palette[wave];
        if(t>=skill.delay){
          pulse(q,wave,t-skill.delay,wave===2?skill.splash:skill.radius,color);
          if(t>=skill.delay+.096)continue;
        }
        for(let i=0;i<6;i++){
          const onset=i*.046,span=skill.delay-onset,beat=(t-onset)/span;
          if(beat<=0||beat>=1.28)continue;
          const sign=((i+wave)&1)?1:-1;
          stream(beat,sign,i,wave,size,color,ease(beat/.25)*ease((1.24-beat)/.38));
          if(beat>=1)continue;
          const turn=handPath(wing,beat,sign,i,wave,size);
          const arch=sin(PI*beat*(.48+.52*beat));
          const scale=size*(.306+.329*sqrt(arch)+.021*i);
          const intensity=ease(beat/.22)*ease((1-beat)/.31)*clearOfFace(wing,scale*.75);
          stamp(wing,sign,intensity*(.67+.19*arch),scale,turn-.20,.115*(1-beat)+.042*sin(beat*7+i));
        }
      }
    });
  };
}
