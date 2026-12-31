import {buildingDamage,fanzaiBuilding} from '../../../world/village/application/building-damage.js';
import { clamp, lerp, smoothstep } from '../../../engine/core/scalars.js';
import { vec3 } from '../../../engine/spatial/coordinates.js';
import { isBrook } from '../../../world/terrain/application/valley.js';
import {isLake,inCreek,waterHeight} from '../../../world/water/domain/watershed.js';
import { roadOccupied } from '../../../world/terrain/rendering/village-roads.js';
import {jetDrive,jetSpawn,jetSpec} from './ride-jet-drive.js';
import {LOCAL_CEILING} from '../../sky/domain/sky-boundaries.js';

const {sin,cos,hypot,atan2,abs,max,min,sqrt}=Math;
const approach=(v,target,step)=>v+clamp(target-v,-step,step);
const relax=(v,target,rate,dt)=>lerp(v,target,1-Math.exp(-rate*dt));

// Wheel centres, body envelope, longitudinal limits and camera framing in metres.
// A steed can turn in place. A bike/car steers about its rear axle and a tank
// can run its tracks in opposite directions even when the chassis is still.
export const rideTypes={
  motorcycle:{name:'越野摩托',sub:'两轮倾弯',axle:.75,track:.105,width:.37,length:.98,cruise:17,top:32,reverse:4,power:8.1,brake:13,grade:1.35,steering:.56,grip:9.5,travel:.22,pivot:0,look:.92,range:5.1,fov:55,preview:[-.86,.22,.50,.72,3.2]},
  horse:{name:'骏马',sub:'林间驰骋',axle:.78,track:.25,width:.39,length:1.06,nose:1.51,cruise:6.6,top:14.7,reverse:2.5,power:4.9,brake:8,grade:1.25,steering:.75,grip:7.6,travel:.21,pivot:1.64,look:1.49,range:5.9,fov:53,preview:[.84,.14,.52,1.28,4.5]},
  dragon:{name:'神龙',sub:'腾云登天',axle:1.4,track:.44,width:.68,length:1.85,nose:4.08,cruise:11.5,top:22,reverse:6,power:7.9,brake:11,grade:1.65,steering:.71,grip:10,travel:.42,pivot:1.53,look:1.72,range:13.5,fov:61,preview:[-.92,.34,.43,1.75,12.2]},
  tank:{name:'99B 主战坦克',sub:'原地转向',axle:2.39,track:1.36,width:1.69,length:3.18,nose:5.75,cruise:9.4,top:18.5,reverse:6,power:3.7,brake:7.7,grade:1.23,steering:.56,grip:5.4,travel:.33,pivot:1.06,look:1.48,range:10.5,fov:58,preview:[-.84,.37,.54,1.38,11.1]},
  car:{name:'越野跑车',sub:'四轮疾行',axle:1.36,track:.845,width:.96,length:2.17,cruise:23,top:46,reverse:8,power:9.8,brake:16,grade:1.01,steering:.54,grip:10.8,travel:.235,pivot:0,look:.85,range:6.8,fov:55,preview:[.78,.24,.64,.61,6.3]},
  jet:jetSpec,
};

// The main complex and the stone bridge have geometry finer than the outer
// footprint data. Keep the bridge open down the paved centre between its rails.
const trees=[[14.236,-5.092,.23],[3.764,-13.062,.25],[-15.842,7.147,.2],[15.664,6.901,.2],[16.495,8.11,.2],[-19.6,8.68,.27],[20,-6.4,.25],[-21.68,-3.4,.32],[-7.9,-26.68,.37],[10.5,-24.32,.47],[-13.1,-20.9,.38]];
function localWall(x,z,treeBlocked,mainStanding){
  if(z>30&&z<56&&x>-35&&x< -26){
    const u=(x+30.5)*.993395+(z-43)*.114747;
    const v=(z-43)*.993395-(x+30.5)*.114747;
    if(abs(v)<10.4&&abs(u)>1.29&&abs(u)<1.87)return true;
  }
  if(z<14&&z> -28&&abs(x)<24){
    if(mainStanding&&x> -17&&x<11.9&&z> -10.2&&z<12.27)return true;
    if(abs(x+12.46)<2.56&&abs(z-1.05)<7.52)return true;
    for(const [tx,tz,r] of trees)if((x-tx)**2+(z-tz)**2<r*r&&treeBlocked?.(tx,tz))return true;
  }
  return false;
}
function probe(){
  return {y:0,center:0,pitch:0,roll:0,rise:0,cross:0,rough:0,heights:new Float64Array(4)};
}

// The four corners of the chassis are wider and longer than the four suspension
// probes. Sweep both sides too, so a turning vehicle can't pass through a wall
// between the wheels or clip a stream bank while the centre stays on the span.
export function rideGround(terrain,walker,plants,scene){
  const houses=scene&&buildingDamage(scene);
  const treeBlocked=(x,z)=>!plants?.fallenAt(x,z);
  function at(x,z){
    if(isLake(x,z)||inCreek(x,z))return waterHeight(x,z);
    return x> -51&&x<46&&z> -32&&z<69?walker.supportAt(x,z):terrain.ground(x,z);
  }
  const wall=(x,z,includeTrees=true)=>localWall(x,z,includeTrees?treeBlocked:null,!houses?.down(fanzaiBuilding));
  function obstacle(x,z,tank=false){
    return terrain.isBlocked(x,z)||wall(x,z,!tank)||isBrook(x,z)||!!terrain.roofAt(x,z);
  }
  function envelope(s,x,z,sy,cy){
    const tank=s===rideTypes.tank;
    if(obstacle(x,z,tank))return false;
    if(s.nose){
      // A long muzzle, head or neck may overhang a stream, but not enter a wall.
      for(let r=s.nose;r>s.length;r-=.72){
        const u=x+sy*r,v=z+cy*r;
        if(terrain.isBlocked(u,v)||wall(u,v,!tank)||terrain.roofAt(u,v))return false;
      }
    }
    const ax=cy*s.width,az=-sy*s.width,dx=sy*s.length,dz=cy*s.length;
    const n=max(2,Math.ceil(s.length/.83));
    for(let i=0;i<=n;i++){
      const p=i*2/n-1;
      const xx=x+p*dx,zz=z+p*dz;
      if(obstacle(xx+ax,zz+az,tank)||obstacle(xx-ax,zz-az,tank))return false;
      if(i===0||i===n){
        if(obstacle(xx,zz,tank))return false;
        if(s.width>1.3&&(obstacle(xx+ax*.5,zz+az*.5,tank)||obstacle(xx-ax*.5,zz-az*.5,tank)))return false;
      }
    }
    return true;
  }
  function plane(s,x,z,sy,cy,out){
    const ax=cy*s.track,az=-sy*s.track,dx=sy*s.axle,dz=cy*s.axle;
    const a=at(x+ax+dx,z+az+dz),b=at(x-ax+dx,z-az+dz);
    const c=at(x+ax-dx,z+az-dz),d=at(x-ax-dx,z-az-dz);
    const avg=.25*(a+b+c+d);
    const rise=(a+b-c-d)/(4*s.axle),cross=(a+c-b-d)/(4*s.track);
    // Residuals relative to the least-squares axle plane. The centre point
    // prevents the chassis from cutting across the tip of a convex crest.
    out.center=at(x,z);
    const twist=.25*(a-b-c+d),lift=max(0,out.center-avg-s.travel*.4);
    out.rise=rise;
    out.cross=cross;
    out.y=avg+max(lift,abs(twist)-s.travel,0);
    out.rough=max(abs(twist),lift);
    out.pitch=Math.atan(rise);
    out.roll=Math.atan(cross/sqrt(1+rise*rise));
    out.heights[0]=a;
    out.heights[1]=b;
    out.heights[2]=c;
    out.heights[3]=d;
    return Number.isFinite(out.y)&&max(abs(rise),abs(cross))<=s.grade&&out.rough<s.travel*2.85;
  }
  const bed=probe();
  function room(s,x,z,heading,out=bed){
    const sy=sin(heading),cy=cos(heading);
    return envelope(s,x,z,sy,cy)&&plane(s,x,z,sy,cy,out);
  }
  function spawn(s,origin,heading){
    if(s===jetSpec)return jetSpawn(api);
    // Prefer the current spot, but don't point straight into a wall. Scan a few
    // headings and the immediate surroundings before falling back to the lane.
    let best=null,cost=Infinity;
    const ox=origin.x,oz=origin.z;
    function candidate(x,z,yaw,r){
      if(cost<r||obstacle(x,z,s===rideTypes.tank))return;
      const sy=sin(yaw),cy=cos(yaw);
      if(!room(s,x,z,yaw,bed)||abs(bed.roll)>.51||abs(bed.pitch)>.49)return;
      const y=bed.y;
      let score=r+abs(atan2(sin(yaw-heading),cos(yaw-heading)))*.78;
      score+=abs(bed.roll)*6+abs(bed.pitch)*2+bed.rough*6;
      if(score>=cost)return;
      for(let j=1;j<=4;j++){
        if(!room(s,x+sy*j*1.5,z+cy*j*1.5,yaw)){score+=2*(5-j);break}
      }
      if(score<cost){
        cost=score;best={x,z,y,heading:yaw,offset:hypot(x-ox,z-oz)};
      }
    }
    for(const offset of [0,Math.PI/2,-Math.PI/2,Math.PI,Math.PI/4,-Math.PI/4,Math.PI*.75,-Math.PI*.75]){
      candidate(ox,oz,heading+offset,0);
    }
    for(const r of [1.4,3,6,10,16,25,41]){
      if(r>=cost)break;
      for(let i=0;i<12;i++){
        const a=2*Math.PI*i/12,x=ox+r*sin(a),z=oz+r*cos(a);
        candidate(x,z,heading,r);
        candidate(x,z,a+Math.PI*.5,r+.01);
      }
    }
    if(!best)candidate(-14,31.77,1.54,1e3);
    return best;
  }
  const high=(x,z,floor)=>{
    if(terrain.outside(x,z))return Infinity;
    const roof=terrain.roofAt(x,z);
    if(roof)return roof.y;
    const y=floor??at(x,z);
    return terrain.isBlocked(x,z)||wall(x,z)?y+11:y;
  };
  // Same threshold as high(x,z) > eye. The 11 m fallback is only
  // relevant when the camera is between terrain and obstruction heights.
  function occludes(x,z,eye){
    if(terrain.outside(x,z))return true;
    const roof=terrain.roofAt(x,z);
    if(roof)return roof.y>eye;
    const y=at(x,z);
    return y>eye||y+11>eye&&(terrain.isBlocked(x,z)||wall(x,z));
  }
  function surface(p,center){
    const {x,z}=p;
    if(abs((x+30.5)*.993395+(z-43)*.114747)<1.59&&abs(z-43)<12)return 'stone';
    if(roadOccupied(x,z))return 'road';
    // The fine village meshes sit directly on the terrain bed. Compare
    // supports only where the walker's fine-grained triangle index exists.
    if(x> -51&&x<46&&z> -32&&z<69){
      const raised=(center??at(x,z))-terrain.ground(x,z);
      if(raised>.035&&raised<.34)return 'road';
    }
    return 'earth';
  }
  function trace(p,dir,length){
    // The walker already indexes the detailed village walls, rails and props.
    if(p.x< -53||p.x>48||p.z< -34||p.z>71||p.y>15)return length;
    return walker.clearance(p,dir,length,true);
  }
  function wreckFloor(x,z){
    const y=terrain.ground(x,z);
    return Math.max(y,terrain.roofAt(x,z)?.y??y);
  }
  const api={at,room,spawn,high,shotHeight:(x,z)=>terrain.outside(x,z)?Infinity:Math.max(terrain.ground(x,z),isLake(x,z)||inCreek(x,z)?waterHeight(x,z):-Infinity),obstacle,surface,occludes,trace,wreckFloor,radius:terrain.radius};
  return api;
}

export function rideDrive(id,ground,spawn){
  if(id==='jet')return jetDrive(ground,spawn);
  const s=rideTypes[id],dragon=id==='dragon',bike=id==='motorcycle',horse=id==='horse';
  const position=vec3(spawn.x,spawn.y,spawn.z);
  const velocity=vec3();
  let plane=probe(),test=probe();
  ground.room(s,position.x,position.z,spawn.heading,plane);
  const state={id,position,velocity,heading:spawn.heading,pitch:plane.pitch,roll:plane.roll,
    get patch(){return plane},
    speed:0,sideSpeed:0,steer:0,distance:0,travelled:0,suspension:[0,0,0,0],grounded:true,
    time:0,climb:0,flying:false,blocked:'',accel:0,grip:1,throttle:0,altitude:0,boost:false,grade:plane.pitch,
    surface:ground.surface(position,plane.center),wet:0};
  let surfaceX=position.x,surfaceZ=position.z;
  // Support and obstacle maps are immutable. Climbing vertically does not
  // change any footprint sample, and yaw alone does not change the centre.
  let airX,airZ,airYaw,airFloor,airCenter,airNear;
  let pitchV=0,rollV=0,bumpV=0,bump=0,airY=0,residual=0,power=0,blockedTime=0;
  const step=1/120;
  const strutBlend=1-Math.exp(-34*step);
  let rejectedX,rejectedZ,rejectedYaw;
  // Each hoof uses the model's own phase, including the blended offsets
  // between walk / trot / canter. A touchdown supplies both audio and dust
  // with the fraction of this frame at which the hoof met the ground.
  const priorPhase=new Float64Array(4);
  let continuous=false;
  function footfalls(dt){
    if(!state.contacts)return;
    const {contacts,stridePhase,stance,grounded,speed,steer}=state;
    const hits=state.footfalls??=new Float32Array(4);
    const moving=grounded&&dt>0&&(abs(speed)>.03||abs(steer)>.03);
    for(let i=0;i<4;i++){
      const phase=(stridePhase-contacts[i]+2)%1;
      const old=priorPhase[i];
      priorPhase[i]=phase;
      hits[i]=-1;
      if(!continuous||!moving)continue;
      if(speed>=-.03&&phase<old-.36)hits[i]=(1-old)/(phase+1-old);
      if(speed<-.03){
        const start=(old-stance+1)%1,end=(phase-stance+1)%1;
        if(end>start+.36)hits[i]=start/(1+start-end);
      }
    }
    continuous=moving;
  }
  function block(reason){
    blockedTime=.24;
    state.blocked=reason;
  }
  function movement(x,z,yaw,travel){
    // A held accelerator against a wall retries the exact same footprint
    // every physics tick. Do not cache relative step-height failures.
    if(x===rejectedX&&z===rejectedZ&&yaw===rejectedYaw)return false;
    if(!ground.room(s,x,z,yaw,test)){
      rejectedX=x;rejectedZ=z;rejectedYaw=yaw;
      return false;
    }
    if(test.y>plane.y+.15+travel*s.grade)return false;
    const prior=plane;plane=test;test=prior;
    return true;
  }
  function flight(x,z,yaw,dt,input){
    const sy=sin(yaw),cy=cos(yaw);
    // Forecast terrain and roofs. Brake in front of a sudden obstruction until
    // the dragon has sufficient altitude instead of snapping it onto the roof.
    const margin=s.length+.21;
    const speed=state.speed,side=state.sideSpeed,sign=speed<0?-1:1;
    if(airX!==x||airZ!==z){
      airX=x;airZ=z;airYaw=undefined;
      airFloor=ground.at(x,z);
      airCenter=ground.high(x,z,airFloor);
    }
    if(airYaw!==yaw){
      airYaw=yaw;
      airNear=max(airCenter,ground.high(x+sy*margin,z+cy*margin),
        ground.high(x-sy*margin,z-cy*margin),ground.high(x+sy*s.nose,z+cy*s.nose)-1.3);
      if(side){
        const lead=Math.sign(side)*s.width;
        airNear=max(airNear,ground.high(x+cy*lead,z-sy*lead));
      }
    }
    let near=airNear,floor=airFloor;
    let ahead=near;
    const descending=input.lift<0;
    if(!Number.isFinite(near)||near>position.y+.46&&near>floor+1.6){
      x=position.x;z=position.z;yaw=state.heading;
      state.speed=state.sideSpeed=0;
      block('前方有障碍，按住空格升高');
      floor=ground.at(x,z);
      near=ground.high(x,z,floor);
      if(!Number.isFinite(ahead))ahead=near;
    }
    const canLand=descending&&position.y<near+4&&ground.room(s,x,z,yaw,test);
    const lower=canLand?test.y:near+.8;
    const rapid=input.fastLift,up=rapid?105:36,down=rapid?90:22;
    const lift=descending?-down:input.lift>0?up:0;
    // Reserve room to decelerate both near the ceiling and above a roof.
    const top=max(floor+290,LOCAL_CEILING),ceiling=min(max(46,up),sqrt(max(0,top-position.y)*116));
    const floorSpeed=min(down,sqrt(max(0,position.y-lower)*108));
    const base=max((lower-position.y)*3.7,lift);
    // The forecast can only increase the target. Once climb acceleration
    // or the ceiling is saturated, later probes cannot change this step.
    // At zero speed they all coincide with the existing front sample.
    const saturated=min(ceiling,state.climb+86*dt);
    if(!descending&&(speed||side)&&base<saturated&&Number.isFinite(airNear)){
      for(let i=1;i<=5&&(ahead+.85-position.y)*2<saturated;i++){
        const span=sign*margin+speed*i*.23,offset=side*i*.23;
        const tx=airX+cy*offset,tz=airZ-sy*offset;
        let y=ground.high(tx+sy*span,tz+cy*span);
        if(side)y=max(y,ground.high(tx,tz));
        if(!Number.isFinite(y))break;
        ahead=max(ahead,y-.42*i*i);
      }
    }
    const target=clamp(descending?base:max(base,(ahead+.85-position.y)*2),-floorSpeed,ceiling);
    const arrest=(!input.lift&&abs(state.climb)>2)||state.climb*target<0;
    const rise=arrest?414:rapid||abs(state.climb)>36||abs(target)<abs(state.climb)?86:target>state.climb?29:24;
    state.climb=approach(state.climb,target,dt*rise);
    const next=position.y+state.climb*dt;
    if(canLand&&next<=lower+.055&&state.climb<.6){
      const prior=plane;plane=test;test=prior;
      state.flying=false;state.grounded=true;
      state.climb=state.sideSpeed=0;airY=0;bumpV=-.65;
      state.speed=clamp(state.speed,-s.reverse,s.top);
      position.y=lower;
    }else{
      if(descending&&!canLand&&position.y<lower+.16)block('此处无法落地，移到空旷地面');
      position.y=min(top,max(next,min(position.y,lower)));
      if(position.y!==next)state.climb=0;
    }
    position.x=x;position.z=z;
    state.heading=yaw;
    state.altitude=max(0,position.y-(state.flying?floor:plane.y));
  }
  function contact(x,z,yaw,path,dt){
    const angular=yaw!==state.heading;
    const move=path>.00001;
    if(angular||move){
      if(movement(x,z,yaw,path)){
        position.x=x;position.z=z;state.heading=yaw;
      }else if(angular&&move&&movement(x,z,state.heading,path)){
        position.x=x;position.z=z;
      }else{
        if(angular&&movement(position.x,position.z,yaw,0))state.heading=yaw;
        state.speed=0;
        block('地势受阻，后退或转向');
      }
    }
    // Carry momentum across drops, then settle the suspension on contact.
    // Vertical motion is ballistic whenever the axles clear the ground.
    const delta=plane.y-position.y;
    const vertical=sin(plane.pitch)*state.speed*.82;
    if(!state.grounded||delta<min(-.048,airY*dt-.032)){
      airY-=9.81*dt;
      position.y+=airY*dt;
      if(position.y>plane.y){
        state.grounded=false;
        state.climb=airY;
        return;
      }
      bumpV+=max(-2.65,airY*.2);
    }else{
      airY=relax(airY,vertical,15,dt);
      bumpV+=clamp(-delta*.5,-.068,.068);
    }
    state.grounded=true;
    state.climb=0;
    position.y=plane.y;
  }
  function tick(dt,input,wet){
    state.time+=dt;
    blockedTime-=dt;
    if(blockedTime<=0)state.blocked='';
    const thrust=input.boost;
    if(dragon&&!state.flying&&input.lift>0){
      state.flying=true;
      state.grounded=false;
      state.climb=max(state.climb,2.5);
    }
    const v0=state.speed,absv=abs(v0),flying=state.flying;
    const hover=flying&&absv<3&&abs(input.throttle)<.12;
    const lateral=hover&&!input.brake&&abs(input.steer)>.05?input.steer:0;
    const throttle=hover?0:clamp(input.throttle,-1,1);
    const side0=state.sideSpeed;
    state.sideSpeed=flying?approach(side0,lateral*11,(lateral?21:32)*dt):0;
    state.boost=!!thrust;
    state.throttle=throttle;
    state.steer=hover?0:relax(state.steer,input.steer,12,dt);
    const soil=state.surface==='earth';
    const traction=flying?1:clamp(1-(soil?.095:0)-(soil?.31:.24)*wet-.3*abs(plane.roll)-.33*plane.rough/s.travel,.38,1);
    state.grip=traction;
    const vmax=flying?(thrust?98:34):thrust?s.top:s.cruise;
    let desired=throttle*(throttle<0?(flying?14:s.reverse):vmax);
    const stop=!!input.brake||v0*throttle<0;
    if(stop)desired=0;
    const turning=abs(state.steer);
    const a=flying?23:s.power*traction;
    const slowdown=1-.46*(absv/(flying?98:s.top))**2;
    const thrustPower=a*clamp(slowdown,.37,1);
    const drag=flying?9:horse?3.8:1.22+.085*absv+.12*abs(plane.cross);
    const decel=stop?(flying?33:s.brake*sqrt(traction)):drag;
    // Grade only resists a moving or powered vehicle. At a standstill a
    // parking brake, or a planted hoof, holds it on the hillside.
    const grade=(flying?0:9.81*sin(plane.pitch))*Math.sign(desired||v0);
    const motor=abs(desired)>absv?max(.76,thrustPower-.67*grade):max(.91,decel+.39*grade);
    const next=approach(v0,desired,motor*dt);
    power=relax(power,(next-v0)/dt,stop?18:10,dt);
    state.accel=power;
    // Keep tire slip bounded on wet terrain. A pivot turn remains available to
    // a tank or a mount. Brake before a sharp corner to tighten its radius.
    let yawRate;
    if(flying)yawRate=state.steer*lerp(1.35,.57,smoothstep(absv,8,98));
    else if(s.pivot){
      const r=lerp(s.pivot,min(s.pivot,s.grip*traction/max(absv,.1)),smoothstep(absv,1,5));
      yawRate=state.steer*r;
    }else{
      const bicycle=next*Math.tan(s.steering*state.steer)/(2*s.axle);
      const limit=max(.17,s.grip*traction/max(absv,.1));
      yawRate=clamp(bicycle,-limit,limit);
    }
    if(!state.grounded&&!flying)yawRate*=.09;
    if(turning<.0008)yawRate=0;
    const y0=position.y,x0=position.x,z0=position.z,yaw=state.heading+yawRate*dt;
    state.speed=next;
    const arc=.5*(v0+next)*dt;
    const path=arc*(flying?1:cos(plane.pitch));
    const mid=(yaw+state.heading)*.5,sy=sin(mid),cy=cos(mid);
    const side=.5*(side0+state.sideSpeed)*dt;
    const x=x0+sy*path+cy*side;
    const z=z0+cy*path-sy*side;
    if(flying)flight(x,z,yaw,dt,input);
    else contact(x,z,yaw,abs(path),dt);
    const dist=hypot(position.x-x0,position.z-z0)*(flying?1:1/max(.48,cos(plane.pitch)));
    state.distance+=Math.sign(arc)*dist;
    state.travelled+=dist;
    velocity.set((position.x-x0)/dt,(position.y-y0)/dt,(position.z-z0)/dt);
    if(!flying)state.altitude=max(0,position.y-plane.y);
    state.grade=plane.pitch;

    const pitch=state.flying?.31*Math.atan2(state.climb,max(9,absv)):plane.pitch;
    const bank=state.flying?-.011*state.sideSpeed:plane.roll;
    const sway=state.flying?-.042:bike?-.073:horse?-.023:.012;
    const lean=clamp(yawRate*state.speed*sway,-.46,.46);
    const wishPitch=clamp(pitch+clamp(power*.006,-.079,.069),-1,1);
    const wishRoll=clamp(bank+lean,-.92,.92);
    const frequency=state.flying?8:horse?13:17;
    pitchV+=dt*(frequency**2*(wishPitch-state.pitch)-1.7*frequency*pitchV);
    rollV+=dt*(frequency**2*(wishRoll-state.roll)-1.64*frequency*rollV);
    state.pitch+=pitchV*dt;
    state.roll+=rollV*dt;
    bumpV+=dt*(-372*bump-29*bumpV);
    bump=clamp(bump+bumpV*dt,-s.travel*.43,s.travel*.43);
    state.bump=bump;
    if(!state.grounded){
      const extension=state.flying?0:-s.travel*.67;
      for(let i=0;i<4;i++)state.suspension[i]=lerp(state.suspension[i],extension,strutBlend);
      return;
    }
    // Pitch and roll shorten the projected wheelbase. Evaluate the fitted
    // surface at those projected contact patches, keeping the measured twist.
    // The strut travels along chassis-up, not world-up, on a hillside.
    const sp=sin(state.pitch),cp=cos(state.pitch),sr=sin(state.roll),cr=cos(state.roll);
    const slopeFactor=max(.52,cr*cp+plane.rise*sp*cr+plane.cross*sr);
    for(let i=0;i<4;i++){
      const front=i<2?s.axle:-s.axle,left=i%2===0?s.track:-s.track;
      const horizontal=front*(cp-1)-left*sr*sp;
      const patch=plane.heights[i]+horizontal*plane.rise+left*(cr-1)*plane.cross;
      const local=front*sp+left*sr*cp;
      const residual=(patch-position.y-bump-local)/slopeFactor;
      const extension=clamp(residual,-s.travel,s.travel);
      state.suspension[i]=lerp(state.suspension[i],extension,strutBlend);
    }
  }
  function update(dt,input,wet=0){
    residual+=clamp(dt,0,.20);
    state.wet=clamp(wet,0,1);
    while(residual>=step-1e-10){
      tick(step,input,state.wet);
      residual-=step;
    }
    if(!state.grounded)state.surface='air';
    else if(surfaceX!==position.x||surfaceZ!==position.z||state.surface==='air'){
      state.surface=ground.surface(position,plane.center);
      surfaceX=position.x;surfaceZ=position.z;
    }
  }
  return {state,update,footfalls};
}
