// Seven blades, one hit callback. Each trail is sampled at its own previous
// positions in simulation time, so a camera turn never drags it off the tip.
const { sin, cos, PI, abs, min, max } = Math;
const tau = 2 * PI;

export default function volley({
  V, ease, smooth, out, seeds, mist, jade, gold, amber, white,
  disc, stroke, line, sweep, sword, local, flash, scatter, camera,
}) {
  const blades = Array.from({length:7}, (_,j) => {
    const i = j-3, n = abs(i), sign = i < 0 ? -1 : 1, a = i*.501;
    return {
      i, n, sign, a, dx:sin(a), dy:cos(a),
      hue:n===0 ? white : n===2 ? gold : jade,
      edge:n===2 ? amber : mist,
      lag:n*.024+(i<0 ? .009 : 0), delay:n*.022+(i<0 ? .007 : 0),
      point:V(), base:V(), target:V(),
    };
  });
  const tangent=V(), held=V(), flank=V(), grip=V(), spark=V(), end=V(), axis=V();
  const scale=V(), edge=V(), middle=V(), origin=V(), air=V(), root=V();
  let cast, blade, next, length, extent, lift, flight, start, curtain, spin, age, width;

  // The fan is placed once at cast time. A close target needs less lateral
  // excursion, and first-person blades start beyond the near clipping plane.
  function prepare(b) {
    const open=out((cast.t-b.n*.018)/.137);
    b.open=open;
    b.launch=cast.cue.release+b.lag;
    b.land=cast.hit+b.delay;
    b.k=(cast.t-b.launch)/(b.land-b.launch);
    const arc=b.dx*2.22*extent;
    const x=arc*open, y=1.43+1.76*b.dy*open*lift;
    const z=cast.fanPlane+.52*(1-b.dy)*extent;
    b.x=x; b.y=y; b.z=z;
    local(b.base,x,y,z);
    local(b.target,b.i*.118,1.037+.077*sin(b.a*4),length);
  }

  // Fixed start and finish, banking on the way out and rolling level again
  // on approach. The centre blade reaches the target exactly at cast.hit.
  function path(p,u) {
    const b=blade, curl=sin(PI*u), arc=u*(.38+.62*u);
    const bank=b.sign*.33*curl*sin(4.1*u-.42);
    const flare=b.x*curl*(.88-.47*u);
    const x=b.x*(1-u)+.118*b.i*u+flare*cos(bank)
      +(b.n===0 ? .27*sin(tau*u)*curl*extent : 0);
    const y=b.y*(1-u)+(1.037+.077*sin(b.a*4))*u+flare*sin(bank)
      +curl*(.52+.072*min(length,19)-.156*b.n)*lift;
    return local(p,x,y,b.z+(length-b.z)*arc);
  }

  function bridge(s,p) {
    p.lerpVectors(blade.base,next.base,s);
    const arc=sin(PI*s);
    p.y-=arc*.112*lift;
    p.x-=cast.fx*arc*.128;
    p.z-=cast.fz*arc*.128;
  }
  // Seven points light up from the middle, connected by six bowed strings.
  // As the steel leaves, each socket pinches back into a single afterimage.
  function constellation() {
    for(let j=0;j<7;j++){
      const b=blade=blades[j];
      const alive=b.open*(1-smooth((cast.t-b.launch)/.13));
      if(alive<=.001)continue;
      const p=b.base;
      const wink=alive*(.49+.51*sin(PI*ease((cast.t-.018*b.n)/.168)));
      if(j<6){
        next=blades[j+1];
        const brightness=min(alive,next.open);
        stroke(12,bridge,.033,j%2 ? jade : gold,brightness*.8,1);
        bridge(ease((cast.t-.018*min(b.n,next.n))/.142),spark);
        disc(spark,.11,white,brightness*.81);
      }
      disc(p,.26,b.hue,alive*.89);
      disc(p,.066,white,alive);
      for(let k=0;k<4;k++){
        const a=k*PI*.5-.12*b.a, r=(k%2 ? .095 : .22)*wink;
        end.set(p.x+cast.fz*r*sin(a),p.y+r*cos(a),p.z-cast.fx*r*sin(a));
        line(p,end,.027,b.hue,wink,0);
      }
    }
  }

  // The first derivative of the flight path determines the pitch. The
  // scabbard-side ornament and loose threads lag the turning pommel.
  function thread(s,p) {
    const lag=sin(6.3*cast.t+blade.a*2-s*4.6);
    const swing=width*s*(.24+.76*s);
    p.copy(grip).addScaledVector(air,s)
      .addScaledVector(flank,swing+.048*lag*s*s);
    p.y-=s*s*.084*blade.open;
  }
  function bladeAndKnot() {
    const b=blade, tip=b.point;
    path(end,min(1,flight+.002));
    tangent.subVectors(end,tip);
    held.set(cast.fz*b.dx*.91,.44+.54*b.dy,-cast.fx*b.dx*.91).normalize();
    if(tangent.lengthSq()<1e-9)tangent.copy(held);
    tangent.normalize().lerp(held,1-smooth((cast.t-b.launch+.104)/.163));
    if(tangent.lengthSq()<1e-8)tangent.copy(held);
    tangent.normalize();
    const visible=b.open*(1-smooth((flight-.944)/.056));
    const size=(b.n ? .491 : .593)*b.open;
    const roll=.16*b.i+b.sign*(3.47*flight+.39*sin(tau*flight));
    sword(tip,tangent,size,roll,visible*1.18,b.n===2 ? .8 : .14);
    if(visible<.015)return;
    flank.subVectors(camera.position,tip).cross(tangent);
    if(flank.lengthSq()<1e-8)flank.set(cast.fz,0,-cast.fx);
    flank.normalize().applyAxisAngle(tangent,roll);
    grip.copy(tip).addScaledVector(tangent,-2.65*size);
    // A travelling reflection follows the actual blade and both rolled edges.
    const glint=smooth((cast.t-b.launch+.094)/.211);
    axis.copy(tip).addScaledVector(tangent,-2.35*size*(1-glint));
    for(let side=-1;side<=1;side+=2){
      spark.copy(axis).addScaledVector(flank,.069*side*size);
      end.copy(spark).addScaledVector(tangent,-.216*size*sin(PI*glint));
      line(spark,end,.017,white,sin(PI*glint)*visible*1.16,0);
    }
    air.copy(tangent).multiplyScalar(-.7*size*smooth(flight/.58));
    air.y-=.37*size*(1-.7*flight);
    air.addScaledVector(flank,.114*size*sin(4*flight+2*b.a));
    width=.045*b.open;
    stroke(8,thread,.022,b.n===2?jade:gold,.8*visible,1);
    width=-width;
    stroke(8,thread,.014,white,.62*visible,1);
    thread(.83,spark);disc(spark,.043,gold,visible*.83);
  }

  // Twist around the world-space path, not a screen-aligned trail. The
  // outside filament unspools more slowly as the blade approaches the mark.
  function wake(s,p,side) {
    const u=start+(flight-start)*s;
    path(p,u);
    const w=side*(.042+.105*sin(PI*s))*(1-s**5)*curtain;
    const twist=blade.sign*(8.62*u+.82*sin(5*u))+spin;
    p.x+=cast.fz*cos(twist)*w;
    p.z-=cast.fx*cos(twist)*w;
    p.y+=sin(twist)*w;
  }
  function ribbon(s,p,q) {
    wake(s,p,-1);wake(s,q,1);
    return s*(.7+.3*s);
  }
  const central=(s,p)=>wake(s,p,0);
  const gleam=(s,p)=>wake(s,p,-1);
  const split=(s,p)=>wake(s,p,1.27);
  function trail() {
    const b=blade;
    start=max(0,b.k-.218/(b.land-b.launch));
    curtain=smooth(b.k/.18)*(1-smooth(age/.218));
    const power=cast.cue.fade*curtain;
    spin=b.a*1.45;
    sweep(29,ribbon,b.hue,.94*power);
    stroke(28,central,.107,b.hue,.74*power,2);
    stroke(23,gleam,.038,white,.79*power,2);
    stroke(18,split,.024,b.edge,.65*power,1);
    for(let j=0;j<4;j++){
      const seed=seeds[4*(b.i+3)+j];
      const k=(b.k*.82+seed.u)%1;
      wake(1-k,spark,seed.x*1.64);
      end.copy(spark);end.y-=.032+.055*seed.v;
      line(spark,end,.012+.013*seed.w,b.hue,power*sin(k*PI),0);
    }
  }

  // A bright seam at each true endpoint peels into a short ballistic fan.
  // Secondary contacts are optical only and issue no extra damage events.
  function impact() {
    const b=blade;
    if(b.n && age<.174)flash(b.target,.253,(1-age/.174)**2,b.hue);
    if(age>.483)return;
    const u=ease(age/.483), fade=(1-u)**1.8;
    const direction=b.a+.061*b.i;
    const r=2.04*out(u), y=r*(.31+.27*cos(direction))-.91*u*u;
    const dx=r*sin(direction), dz=.16*r;
    edge.copy(b.target).addScaledVector(root,dx).addScaledVector(scale,dz);
    edge.y+=y;
    middle.lerpVectors(b.target,edge,.41);middle.y+=.16*sin(PI*u);
    line(middle,edge,.061,b.hue,0,fade*1.14);
    disc(edge,.121,white,fade);
    for(let k=0;k<3;k++){
      const seed=seeds[(b.i+3)*3+k];
      const dt=age-.052*seed.v;
      if(dt<=0)continue;
      const speed=2.7+2.38*seed.w, lag=max(0,dt-.026);
      const lateral=(sin(direction)+.32*seed.x)*speed;
      const vertical=(.33+.49*cos(direction)+.21*seed.z)*speed;
      spark.copy(b.target).addScaledVector(root,lateral*dt).addScaledVector(scale,dt*seed.u);
      end.copy(b.target).addScaledVector(root,lateral*lag).addScaledVector(scale,lag*seed.u);
      spark.y+=dt*(vertical-4.905*dt);end.y+=lag*(vertical-4.905*lag);
      line(end,spark,.019,k===1?gold:b.hue,.08*fade,1.14*fade);
    }
  }

  return current=>{
    cast=current;
    length=current.distance;
    extent=.72+.28*smooth((length-1.5)/5);
    lift=.77+.23*smooth((length-1.2)/6);
    root.set(current.fz,0,-current.fx);
    scale.set(current.fx,0,current.fz);
    for(let j=0;j<7;j++)prepare(blades[j]);
    if(current.t<current.cue.release+.22)constellation();
    for(let j=0;j<7;j++){
      blade=blades[j];
      if(blade.open<=0)continue;
      flight=ease(blade.k);age=current.t-blade.land;
      path(blade.point,flight);
      if(age<0)bladeAndKnot();
      else impact();
      if(blade.k>0&&age<.218)trail();
    }
    if(current.t>=current.hit){
      origin.copy(current.target);origin.y+=1.04;
      scatter(origin,(current.t-current.hit)/(current.end-current.hit),1.72,gold,51);
    }
    cast=null;
  };
}
