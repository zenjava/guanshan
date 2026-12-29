// 横斩 · the sword and the rolling edge of the wave share a sampled path.
// Every sampler reads the cast's clock. Nothing is integrated on a render
// timer, so a paused or skipped frame cannot leave a gap in the wake.
const { PI, abs, sin, cos, min, max, exp } = Math;
const silk = [1,.088,.038], celadon = [.42,1,.79], indigo = [.12,.32,.93];
const length = 1.89, bladeScale = length / (1.842 + .81), endSwing = .241;

export default function slash({
  V,ease,smooth,out,seeds,mist,jade,gold,amber,white,
  disc,stroke,line,sweep,sword,local,flash,scatter,
}) {
  const tip=V(), guard=V(), axis=V(), pommel=V(), lace=V(), bead=V();
  const a=V(), b=V(), c=V(), d=V(), contact=V(), shaft=V(), root=V();
  let cast,t,after,head,past,band,thread,side,turn,travel,drift,open,range;
  let shardSeed,shardTime,shardFade;

  // Lock the guard to the wrist as the thumb rolls over, then let the
  // point decelerate after the cutting edge has passed through the centre.
  function swing(time,point,hand){
    const k=smooth(time/endSwing), angle=1.55-3.16*k;
    const tilt=.13-.27*k+.11*cos(angle);
    const across=length*cos(tilt)*sin(angle), ahead=length*cos(tilt)*cos(angle);
    local(hand,-.29+.49*k,1.34-.38*k,.38+.28*cos(angle));
    point.set(hand.x+cast.fz*across+cast.fx*ahead,
      hand.y+length*sin(tilt),hand.z-cast.fx*across+cast.fz*ahead);
  }
  function trace(u,p,q){
    swing(past+(head-past)*u,p,q);
    q.lerp(p,.23+.73*(1-u)**1.47);
    return u**1.45;
  }
  function tipLine(u,p){
    swing(past+(head-past)*u,p,root);
    if(band) p.lerp(root,.11*band*(1-u*u));
  }
  // The forged jian has a brass suspension ring at Z = -1.612. A delayed
  // sample of that exact point drives each strand. Limit the sagging silk
  // to the free length of the tassel, even at maximum angular velocity.
  function tassel(u,p){
    swing(max(0,t-.081*u),shaft,root);
    shaft.lerp(root,(1.842+1.612)/(1.842+.81)).sub(pommel);
    const phase=thread*2.4+u*5.2-23*t;
    const bend=(.026+.008*thread)*u*u;
    shaft.y-=u*(.31+.046*sin(phase));
    shaft.addScaledVector(axis,-.12*u);
    shaft.x+=bend*cos(phase);
    shaft.z+=bend*sin(phase);
    p.copy(lace).addScaledVector(shaft,(.50+.045*sin(3.3*thread))*u/max(.001,shaft.length()));
  }
  function steel(power) {
    head=min(endSwing,t); past=max(0,t-.102);
    if(head>past){
      sweep(40,trace,jade,power*.91);
      for(band=0;band<3;band++){
        stroke(36,tipLine,band?.033:.089,band===1?gold:band?jade:white,
          power*(band?.62:1.26),2);
      }
    }
    swing(head,tip,guard);
    axis.subVectors(tip,guard).normalize();
    sword(tip,axis,bladeScale,.49-.86*cast.cue.travel,power*1.27);
    pommel.copy(tip).addScaledVector(axis,-3.454*bladeScale);
    lace.copy(pommel).addScaledVector(axis,-.041);
    line(pommel,lace,.023,gold,power);
    disc(lace,.087,amber,power*.67);
    for(thread=0;thread<5;thread++){
      stroke(13,tassel,thread===4?.011:.019,thread===4?gold:silk,power*.95);
    }
    thread=0; tassel(.18,bead); disc(bead,.071,gold,power);

    // A moving glint rides the fuller up to the tip and releases the wave.
    const highlight=smooth((t-.021)/.097);
    bead.lerpVectors(guard,tip,highlight);
    flash(bead,.145,power*(1-smooth((t-.12)/.039)),celadon);
  }

  // Before release the crest is the swept tip itself. The centre reaches
  // the locked point at exactly cast.hit. After contact the two shoulders
  // roll over and drift out of the cutting plane like wingtip vortices.
  function wave(p,u,depth){
    const x=2*u-1, angle=1.438*x, dome=1-x*x;
    const curl=min(.76*range,(.18+.63*dome)*depth);
    const radius=range-curl+.53*drift*abs(x);
    const spread=radius*sin(angle)*(1-.09*depth);
    const bank=.39-.75*travel;
    const lift=1.03+x*bank+.13*dome*(1-travel)
      +.61*drift*x*(.49+depth)-.17*depth+.076*sin(x*5.48-12*t)*depth;
    local(p,spread,lift,radius*cos(angle)+.074*curl);
    if(open<1){
      swing(max(0,head-(head-past)*u),shaft,root);
      shaft.lerp(root,depth*(.072+.31*dome));
      p.lerp(shaft,1-open);
    }
    return max(0,sin(PI*u));
  }
  function body(u,p,q){
    const w=wave(p,u,0);
    wave(q,u,1);
    return w**.52;
  }
  function edge(u,p){ wave(p,u,0) }
  function pressure(u,p,q){
    const w=wave(p,u,.053);
    wave(q,u,.51);
    const height=side*w*(.106+.225*drift)*open;
    p.y+=.11*height;q.y+=height;
    return w**.61;
  }
  function flank(u,p){
    const depth=.22+band*.214+.106*sin(8.06*u+band*.81-17*t);
    const w=wave(p,u,depth);
    p.y+=w*(.09+band*.055)*cos(6*u+band*.93-12.8*t)*open;
  }
  function vortex(u,p){
    const r=(.048+.218*drift+.12*travel)*sin(PI*u);
    const s=.5+side*(.44-.23*u);
    wave(p,s,.15+.79*u);
    const phi=8.67*u+turn+band*PI;
    p.y+=r*sin(phi);
    p.x+=cast.fx*r*cos(phi);
    p.z+=cast.fz*r*cos(phi);
  }
  function air(power){
    sweep(58,body,jade,power*1.08);
    stroke(58,edge,.082,white,power*1.21,1);
    stroke(54,edge,.241,mist,power*.29,1);
    turn=17*t;
    for(side=-1;side<=1;side+=2){
      sweep(39,pressure,side===1?celadon:indigo,power*.33*open);
      for(band=0;band<2;band++){
        stroke(22,vortex,band?.03:.056,band?gold:white,
          .65*power*open*(.46+.54*drift),1);
      }
    }
    for(band=0;band<4;band++){
      stroke(40,flank,band===1?.031:.079,band===1?gold:band===3?jade:mist,
        power*(band===1?.76:.39),1);
    }
    // Compress droplets at the front and let air shear them into needles.
    // Keep them on the moving shell rather than fixed to the view plane.
    for(let i=0;i<38;i++){
      const {u,v,w}=seeds[i];
      const lag=.041+.88*v;
      const h=(w-.5)*(.15+1.23*drift)*open;
      const weight=wave(a,u,lag)*power;
      wave(b,u,lag+.068+.099*w);
      a.y+=h; b.y+=h+.041*(.5-v);
      line(b,a,.012+.016*v,i%4?celadon:gold,0,weight*1.12);
      if(i%3===0)disc(a,.08+.15*drift,mist,.34*weight);
    }
  }

  // Three points per cross section define a leaf of faceted light.
  // Front and back roll about the flight axis with independent inertia.
  function chip(u,p,q){
    const {x,z,w}=shardSeed, theta=shardTime*(11+17*w)+6.2*z;
    const width=(.019+.028*w)*sin(PI*u);
    p.lerpVectors(a,b,u); q.copy(p);
    p.x+=width*x*cos(theta); q.x-=width*x*cos(theta);
    p.y+=width*sin(theta); q.y-=width*sin(theta);
    p.z+=width*z*cos(theta); q.z-=width*z*cos(theta);
    return shardFade*(.36+.64*abs(cos(theta)))*sin(PI*u);
  }
  function breakaway(){
    const {fade,impact}=cast.cue;
    contact.copy(cast.target);contact.y+=1.03;
    const spent=after/(cast.end-cast.hit);
    scatter(contact,spent,1.37,jade,32);
    const cut=out(after/.24),reach=.14+1.97*cut;
    for(side=-1;side<=1;side+=2){
      local(c,side*reach,1.03-.33*side*cut,cast.distance+.039);
      line(contact,c,.048,white,(impact+.28*fade)*(1-.45*cut),0);
      d.lerpVectors(contact,c,.93);
      disc(d,.301,celadon,impact*.65);
    }
    for(let i=0;i<21;i++){
      shardSeed=seeds[44+i];
      const {x,z,u,v,w}=shardSeed;
      const age=after-.056*w,life=.238+.276*v;
      if(age<=0||age>=life)continue;
      shardTime=age;
      shardFade=(1-smooth(age/life))*smooth(age/.035);
      const vx=(.83+4.27*u)*x,forward=(.45+2.74*v)*z;
      const vy=-.22+3.8*w-.18*vx;
      const vxWorld=vx*cast.fz+forward*cast.fx;
      const vzWorld=forward*cast.fz-vx*cast.fx;
      const dt=max(0,age-.024),dist=(1-exp(-2.9*age))/2.9;
      const prev=(1-exp(-2.9*dt))/2.9;
      a.set(contact.x+prev*vxWorld,contact.y+dt*(vy-4.905*dt),contact.z+prev*vzWorld);
      b.set(contact.x+dist*vxWorld,contact.y+age*(vy-4.905*age),contact.z+dist*vzWorld);
      if(b.y<=cast.target.y)continue;
      const hue=i%3===0?gold:i%2===0?jade:celadon;
      sweep(4,chip,hue,1.46);
      line(a,b,.012,white,0,shardFade);
    }
  }
  return current=>{
    cast=current;t=cast.t;after=t-cast.hit;
    const {charge,release}=cast.cue;
    const focus=charge*(1-smooth((t-.192)/.146));
    if(focus>.001)steel(focus);
    const power=smooth((t-.065)/.09)*(1-smooth((after-.018)/.40));
    if(power>.001){
      head=min(endSwing,t);past=max(0,t-.102);
      travel=ease((t-release)/max(.001,cast.hit-release));
      open=smooth((t-.090)/.105);
      drift=out(after/.41);
      range=cast.distance*travel+min(1.87,.52*cast.distance)*(1-travel)+.77*drift;
      air(power);
    }
    if(after>=0)breakaway();
    cast=null;
  };
}
