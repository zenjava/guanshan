// Distances are course metres, offsets are lateral metres. The same stations
// drive the mesh, edge probes, elastic poles and AI. No hidden collision box
// or abrupt change of altitude is needed on a shaped snow roller.
const {abs,min,max,sin,cos,atan,tan,hypot}=Math;
const plans={main:{},blue:{blue:true},black:{black:true}};
const bucket=s=>Math.floor(s/16);
const clamp=(t,a,b)=>max(a,min(b,t));
const cross=(a,b,c)=>a<c&&b>=c;

export function surveyPark(route) {
  const list=[],rollers=Object.create(null);
  const gates=[],pads=[],jumps=[];
  function put(kind,s,d,lane,settings){
    const p=route.at(s,d,plans[lane]);
    const item={...settings,kind,s,d,lane,x:p.x,y:p.y,z:p.z,yaw:p.yaw,rise:tan(p.bank),tilt:0,hit:0,scored:false};
    list.push(item);
    return item;
  }
  function gate(s,side,lane='main',outer=false){
    const half=route.at(s,0,plans[lane]).width*.5;
    const outside=outer&&half>13;
    const reach=lane==='black'?5.2:outside?2.81:4.49;
    const shift=lane==='black'?0:outside?min(.52*half,7.4)*side:side*.98;
    gates.push(put('gate',s,shift,lane,{reach,side,outside,posts:[{},{}]}));
  }
  function cushion(s,side,lane='main'){
    const half=route.at(s,0,plans[lane]).width*.5;
    const d=side*min(10.7,max(4.81,(half-2.5)*.49));
    if(abs(d)+1.6<half)pads.push(put('pad',s,d,lane,{radius:.53}));
  }
  function roller(s,side,h,lane='main'){
    const p=route.at(s,0,plans[lane]),rx=3.19,rz=5.8;
    const edge=min(.5*p.width-rx-2.8,9.8);
    if(edge-rx<3.25)return;
    const item=put('roller',s,side*edge,lane,{h,rx,rz});
    jumps.push(item);
    for(let k=bucket(s-rz);k<=bucket(s+rz);k++)(rollers[k]??=[]).push(item);
  }

  // Leave the two convergence aprons, stations, bridge and run-out clear.
  const runs=[
    ['main',29,501],['main',602,1450],['main',1667,1996],['main',2240,2793],
    ['main',3040,3737],['blue',3058,3728],['main',3980,4193],['main',4378,4580]
  ];
  for(const [lane,from,to] of runs) {
    for(let i=0,s=from;s<to;i++,s+=lane==='blue'?154:142){
      const side=i%2?1:-1;
      gate(s,side,lane,i%3===1);
      if(s+31<to)cushion(s+31,-side,lane);
      if(s+56<to)roller(s+56,side,i%2?.58:.79,lane);
      if(s+79<to)gate(s+79,-side,lane);
      if(s+108<to)cushion(s+108,side,lane);
      if(i%2===0&&s+121<to)roller(s+121,-side,.54,lane);
    }
  }
  for(const s of [1686,1790,1904,1998])gate(s,s<1860?1:-1,'black');
  // Index the few features a fixed simulation step or steering query can
  // reach. Do not scan the complete course for every blade or ground vertex.
  const nearby=[];
  for(const item of list)for(let k=bucket(item.s-43);k<=bucket(item.s+9);k++)(nearby[k]??=[]).push(item);

  function dress(p,vertex){
    p.dye=0;
    const band=rollers[bucket(p.s)];
    if(!band||abs(p.d)<3)return p;
    for(const item of band) {
      if(item.lane!==p.lane)continue;
      const {rx,rz,h}=item,u=(p.d-item.d)/rx,v=(p.s-item.s)/rz;
      if(abs(u)>=1||abs(v)>=1)continue;
      const x=1-u*u,z=1-v*v;
      p.y+=h*x*x*z*z*z;
      if(vertex){
        const edge=abs(abs(u)-.8);
        const lip=abs(v-.044*sin(26*u));
        p.dye=max(0,1-9*min(edge,lip))*min(1,4*z);
      }
      if(!vertex){
        const g=tan(p.slope);
        const forward=p.scale*max(.28,1-p.curvature*p.d)/hypot(1,g);
        p.slope=atan(g+6*h*x*x*z*z*v/(rz*forward));
        p.bank=atan(tan(p.bank)-4*h*u*x*z*z*z/rx);
      }
    }
    return p;
  }

  function steer(a){
    let d=a.target;
    const band=nearby[bucket(a.s)];
    if(!band)return d;
    for(const item of band){
      const st=(item.s-a.s)*a.q.scale;
      if(st< -1.9||st>max(9,a.speed*1.74)||item.lane!==a.q.lane)continue;
      const gap=item.kind==='gate'?1.24:item.kind==='pad'?1.75:3.71;
      const post=item.kind==='gate'?item.d+(d<item.d?-item.reach:item.reach):item.d;
      if(abs(d-post)>=gap)continue;
      const side=post+gap>a.half?-1:post-gap< -a.half?1:Math.sign(a.d-post)||Math.sign(a.line);
      d=post+gap*side;
    }
    return d;
  }
  return {list,gates,pads,jumps,nearby,dress,steer};
}

// Continuous segment tests keep a fast-moving ski from skipping a flexible
// post. Contacts absorb energy and push the rider aside once per crossing.
// A jump that clears the top of a padded cylinder keeps all its speed.
export function createParkContact(park){
  let time=0;
  const status={gates:park.gates.length,pads:park.pads.length,rollers:park.jumps.length};
  function reset(){
    Object.assign(status,{cleared:0,bonus:0,streak:0,best:0,poles:0,bumps:0,air:0,jumped:0,
      event:'',serial:0,lastS:0});
    for(const item of park.list){
      item.hit=-10;item.scored=false;item.tilt=0;
      if(item.posts)for(const post of item.posts){post.hit=-10;post.tilt=0}
    }
    time=0;
  }
  function notice(item,name){
    status.lastS=item.s;status.event=name;status.serial++;
  }
  function step(a,b,dt,oldX,oldZ,oldY){
    time+=dt;
    const group=park.nearby[bucket(b.s)];
    if(!group)return false;
    const dx=b.x-oldX,dz=b.z-oldZ,dy=a.y-oldY;
    const travel=max(.0000001,dx*dx+dz*dz);
    let collided=false;
    for(const g of group){
      if(g.lane!==b.lane||abs(g.s-b.s)>8)continue;
      const forward=cross(a.s,b.s,g.s);
      if(g.kind==='roller'){
        if(!g.scored&&forward&&abs(g.d-b.d)<g.rx*.76&&!a.grounded){
          status.air++;g.scored=true;notice(g,'雪包腾空');
        }
        continue;
      }
      if(abs(g.s-b.s)>2.9)continue;
      const gate=g.kind==='gate',c=cos(g.yaw),s=sin(g.yaw);
      const radius=gate?.398:.91;
      for(let i=0;i<(gate?2:1);i++){
        const post=gate?g.posts[i]:g;
        if(time-post.hit<1.34)continue;
        const off=gate?(i?g.reach:-g.reach):0;
        const x=g.x+c*off,z=g.z+s*off;
        const k=clamp(((x-oldX)*dx+(z-oldZ)*dz)/travel,0,1);
        const ex=oldX+dx*k-x,ez=oldZ+dz*k-z;
        if(ex*ex+ez*ez>radius*radius)continue;
        const clearance=oldY+k*dy-(g.y+off*g.rise);
        if(clearance>(gate?1.97:.69)){
          if(!gate&&forward&&!g.scored){status.jumped++;g.scored=true;notice(g,'跃过软垫')}
          continue;
        }
        if(a.speed<.36)continue;
        const sign=Math.sign(ex*c+ez*s)||Math.sign(-off)||Math.sign(-g.d);
        const strength=min(1,a.speed/13);
        const loss=gate?.936:.69;
        const impulse=sign*(gate?.51:1.91)*strength;
        a.vx=a.vx*loss+c*impulse;
        a.vz=a.vz*loss+s*impulse;
        a.vy*=loss;
        a.impact=max(a.impact,(gate?.23:.76)*strength);
        a.unstable=max(a.unstable,(gate?.06:.33)*strength);
        a.lastCollision=gate?'gate':'pad';
        post.hit=time;post.tilt=-sign;
        g.scored=true;
        status.streak=0;
        if(gate)status.poles++;else status.bumps++;
        notice(g,gate?'擦到旗杆':'碰到软垫');
        collided=true;
      }
      if(gate&&forward&&!g.scored){
        g.scored=true;
        const u=clamp((g.s-a.s)/max(.00001,b.s-a.s),0,1);
        if(abs(a.d+(b.d-a.d)*u-g.d)<g.reach-radius&&!a.fallen){
          status.cleared++;status.streak++;
          if(g.outside)status.bonus++;
          status.best=max(status.best,status.streak);
          notice(g,(g.outside?'绕行旗门':'通过旗门')+(status.streak>1?' ×'+status.streak:''));
        }else status.streak=0;
      }
    }
    return collided;
  }
  reset();
  return {reset,step,status,get time(){return time}};
}
