import {clamp, HALF} from './course.js';
import {GRID, TIME, newRun} from './handling.js';

const DT=1/120;
const drivers=[
  {name:'林澈',pace:.83,launch:.88},
  {name:'沈岚',pace:.77,launch:.93},
  {name:'周野',pace:.91,launch:.98},
  {name:'夏禾',pace:.87,launch:.96}
];
const lanes=[-3.2,0,3.2];

// Look ahead along the route, not in world space (a switchback can otherwise
// make the next stretch look like a nearby vehicle). Work backwards from
// each corner speed using v² = u² + 2as to find a safe entry speed.
function plan(r,track,field){
  const v=r.speed, tire=10.9*r.car.grip*r.pace*r.pace;
  const horizon=Math.max(72,v*v/13+15);
  let limit=(r.car.limit*r.pace)**2, apex=0;
  for(let d=0;d<=horizon;d+=6){
    const {k}=track.sample(r.s+d,r.dir,r.next);
    limit=Math.min(limit,tire/Math.max(.001,Math.abs(k))+13*Math.max(0,d-v*.18));
    if(d<=18)apex+=k*24;
  }
  r.targetSpeed=Math.sqrt(limit);
  // Leave a corridor down the middle during launch, including late starts.
  if(r.s-r.start<38)return;
  const line=clamp(apex,-1.9,1.9)+r.side*.35;
  let best=Infinity, planned=line;
  for(let i=-1;i<lanes.length;i++){
    const lane=i<0?line:lanes[i];
    let cost=Math.abs(line-lane)+Math.abs(lane-r.targetLane)*.7;
    for(const other of field){
      if(other===r)continue;
      const gap=other.s-r.s;
      const range=12+v*.42+Math.max(0,v-other.speed)*1.2;
      if(gap < -8||gap>range)continue;
      // Keep an occupied side clear throughout a pass, including the
      // intermediate space traversed when changing lanes.
      if(Math.abs(gap)<7&&(lane-other.offset)*(r.offset-other.offset)<0)cost+=25;
      const lateral=Math.abs(other.offset-lane);
      if(lateral<3.1)cost+=(3.1-lateral)*(gap<7?10:5*(1-gap/range));
    }
    if(cost<best){best=cost;planned=lane}
  }
  r.targetLane=planned;
  for(const other of field){
    const gap=other.s-r.s;
    if(gap<=0||gap>40||Math.abs(other.offset-r.offset)>2.45)continue;
    // Brake into a queue when boxed in, accelerate again as the pass clears.
    const space=gap-5.2-v*.25;
    r.targetSpeed=Math.min(r.targetSpeed, Math.max(0,other.speed+space*1.3));
  }
}

function drive(r,track){
  const {car,speed:v}=r;
  const {k,g}=track.sample(r.s,r.dir,r.pose);
  const power=car.pull*r.launch*Math.min(1,19/Math.max(1,v));
  const load=.22+.00205*v*v+9.81*g/Math.sqrt(1+g*g);
  const demand=(r.targetSpeed-v)*3+load;
  r.brake=clamp(-demand/11.4,0,1);
  r.throttle=clamp(demand/power,0,1);
  r.accel=power*r.throttle-r.brake*11.4-load;
  r.speed=clamp(v+r.accel*DT,0,car.limit);

  // Smooth lane transitions with a bounded lateral acceleration and derive
  // the body yaw, countersteer and wheel rotation from the resulting path.
  const lateral=clamp((r.targetLane-r.offset)*1.55,-3.8,3.8);
  const heading=clamp(lateral/Math.max(v,3),-.24,.24);
  const yaw=clamp((heading-r.heading)*5,-6/Math.max(6,v),6/Math.max(6,v));
  r.heading+=yaw*DT;
  const along=v*Math.cos(r.heading)/(1-k*r.offset);
  r.s=Math.min(track.length-GRID,r.s+along*DT);
  const clearance=HALF-.19-extent(r,false);
  r.offset=clamp(r.offset+v*Math.sin(r.heading)*DT,-clearance,clearance);
  r.turn=k*along+yaw;
  r.steer=clamp(Math.atan(car.wheelbase*r.turn/Math.max(3,v))*(1+.0067*v*v)/.53,-1,1);
  const slip=car.loose*clamp(k*26,-1,1)*clamp((Math.abs(k)*v*v-5)*.05,0,.21);
  r.slip+=(slip-r.slip)*DT*7;
  r.tread+=v*DT;
}

// Conservative extents projected onto the track tangent and normal, including
// the extra width presented by a car sliding sideways.
function extent(r,longitudinal){
  const a=r.heading+r.slip,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a));
  const {length,width}=r.car;
  return (longitudinal?length*c+width*s:width*c+length*s)*.5;
}
function contact(a,b){
  const gap=b.s-a.s, side=b.offset-a.offset;
  if(Math.abs(gap)>7||Math.abs(side)>5)return false;
  const wa=extent(a,false),wb=extent(b,false);
  const overlap=wa+wb+.06-Math.abs(side);
  if(overlap<=0)return false;
  const scale=1-(a.pose.k+b.pose.k)*(a.offset+b.offset)*.25;
  const depth=(extent(a,true)+extent(b,true)+.06)/scale-Math.abs(gap);
  if(depth<=0)return false;
  if(depth<=overlap || Math.abs(side)<.3){
    const back=gap>0?a:b, front=gap>0?b:a;
    back.s-=depth;
    back.speed=Math.min(back.speed,front.speed);
    back.brake=1;
  }else{
    const sign=side<0?-1:1;
    const room=HALF-.19;
    const moveA=clamp(overlap*.5,overlap-(room-wb-sign*b.offset),room-wa+sign*a.offset);
    a.offset-=sign*moveA;
    b.offset+=sign*(overlap-moveA);
    if(a.heading*sign>0)a.heading*=.35;
    if(b.heading*sign<0)b.heading*=.35;
  }
  return true;
}

export function createCompetition(track,player,cars){
  const available=cars.filter(car=>car.id!==player.car.id);
  const rivals=drivers.map((driver,i)=>{
    const r=newRun(available[i],player.dir);
    const side=i%2?1:-1, start=GRID+(i<2?7:-7);
    Object.assign(r,driver,{id:'rival-'+i,side,start,s:start,offset:side*2.75,
      targetLane:side*2.75,targetSpeed:0});
    track.sample(start,r.dir,r.pose);
    return r;
  });
  // Player handling runs before this module. Sweep its actual frame motion
  // across the same fixed steps so a slow frame cannot skip through a rival.
  const proxy={...player,pose:{}};
  const field=[proxy,...rivals];
  let elapsed=0,accumulator=0,step=0;
  function advance(seconds){
    const tick=Math.min(TIME-elapsed,Math.max(0,seconds));
    if(!tick)return;
    elapsed=Math.min(TIME,elapsed+tick);
    accumulator+=Math.min(.25,tick);
    const count=Math.floor((accumulator+1e-10)/DT);
    if(!count)return;
    accumulator-=count*DT;
    let ds=(player.s-proxy.s)/count;
    const dx=(player.offset-proxy.offset)/count;
    proxy.speed=player.speed;proxy.heading=player.heading;proxy.slip=player.slip;
    let touched=false;
    for(let n=0;n<count;n++){
      proxy.s+=ds;
      proxy.offset+=dx;
      track.sample(proxy.s,proxy.dir,proxy.pose);
      // 10 Hz planning, staggered across cars. Physics stays at 120 Hz.
      for(let i=0;i<rivals.length;i++){
        const r=rivals[i];
        if(!step||step%12===i*3)plan(r,track,field);
        drive(r,track);
      }
      step++;
      for(let pass=0;pass<3;pass++){
        let changed=false;
        for(let i=0;i<field.length-1;i++){
          for(let j=i+1;j<field.length;j++){
            if(!contact(field[i],field[j]))continue;
            changed=true;
            if(i===0){
              touched=true;
              ds=Math.min(ds,proxy.speed*DT/(1-proxy.pose.k*proxy.offset));
            }
          }
        }
        if(!changed)break;
      }
    }
    if(touched){
      player.s=proxy.s;player.offset=proxy.offset;
      player.speed=proxy.speed;player.heading=proxy.heading;
      track.sample(player.s,player.dir,player.pose);
    }else{
      proxy.s=player.s;proxy.offset=player.offset;
    }
    for(const r of rivals)track.sample(r.s,r.dir,r.pose);
  }
  function standings(){
    const rows=[{id:'player',name:'你',car:player.car,distance:player.s-GRID,player:true}];
    for(const r of rivals)rows.push({id:r.id,name:r.name,car:r.car,distance:r.s-r.start,player:false});
    return rows.sort((a,b)=>b.distance-a.distance);
  }
  return {rivals,advance,standings,
    get rank(){
      let place=1;
      for(const r of rivals)if(r.s-r.start>player.s-GRID)place++;
      return place;
    },
    get finished(){return elapsed>=TIME}
  };
}
