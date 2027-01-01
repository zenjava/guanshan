import {createMapPeople} from '../../people/application/village-people.js';
import { clamp, lerp } from '../../../engine/core/scalars.js';
import { vec3 } from '../../../engine/spatial/coordinates.js';
import {bindCaveInput} from '../ui/cave-input.js';
import {claimSurface} from '../../../engine/presentation/scene-surface.js';
import {saves} from '../../../engine/resources/saves.js';
import {createCaveStage,release} from '../rendering/stage.js';
import {halls,area,SHAFT,trailX,ledge,waterY} from '../domain/survey.js';
import {hall,shaft} from '../rendering/geology.js';
import {field,tintField} from '../rendering/mineral.js';
import {courts,occupant} from '../domain/fengdu.js';
import {makeFengdu} from '../rendering/fengdu.js';
import {createGroundPosture,postureSpeed} from '../../player/domain/ground-posture.js';
import {display} from '../ui/view.js';

const {PI,min,max,hypot,sin,cos,atan2,exp,abs}=Math;
const V = vec3;
const archive='guanshan.cavern.samples.1';
function restoreBag(){
  try{
    const list=saves.load(archive);
    if(Array.isArray(list))return new Set(list.filter(i=>Number.isInteger(i)&&i>=0&&i<halls.length));
  }catch{}
  return new Set();
}
const winds={x:0,z:0};

export function createGrotto({exit}){
  const body=V(),mobility=createGroundPosture();
  const p=V(),velocity=V(),test=V();
  const f=field(),held=new Set();
  let scene,cam,avatar,cables,deck,ambient,hud,controls,stage,people,level=0;
  let t=0,ride=null,depth=0,bag,angle=PI,yaw=PI,pitch=.09,zoom=5.4;
  let first=false,lamp=true,sprint=false,reset=true,toast='',until=0,distance=0;
  let side=0,ahead=0,court=null,juror='';
  function discard(){
    if(!stage)return;
    stage.dispose?.();
    release(stage.group);stage=null;
  }
  let impact=0,lastSplash=-5;
  const compact=window.matchMedia('(max-width:760px),(pointer:coarse)');
  const walking={floorAt(x,z){return !stage||ride?-depth:stage.world.floorAt(x,z)-depth}};
  let lens,releaseSurface;
  function world(){
    ({scene,cam,avatar,ambient,deck,camera:lens}=createCaveStage(f,walking,body));
  }
  function load(l){
    if(court||level!==l)discard();
    court=null;deck.visible=true;scene.fog.density=.018;
    level=l;
    const room=halls[l];
    if(!stage){
      stage=hall(l,f);
      scene.add(stage.group);
    }
    stage.items.visible=!bag.has(l);
    f.gate.value.copy(stage.goal);
    tintField(f,l);
    scene.fog.color.set(room.fog);
    scene.background.set(room.fog);
    ambient.color.set(0xcce8ff).lerp(f.accent.value,.28);
  }
  function spawn(l,smooth=false){
    load(l);ride=null;depth=halls[l].depth;deck.position.y=-depth;
    p.set(0,-depth,-2.6);
    if(!smooth){angle=yaw=PI;pitch=.097;zoom=5.46}
    else angle=yaw;
    reset=true;velocity.set(0,0,0);mobility.reset();
    lastSplash=-5;
    for(const e of f.wake.value)e.z=-5;
    if(cables)cables.visible=false;
    stage.group.visible=true;
  }
  function say(msg,seconds=3){toast=msg;until=t+seconds}
  function clear(){controls?.clear()}
  function board(to,instant=false){
    if(!Number.isInteger(to)||to<0||to>=halls.length)return;
    clear();
    if(instant||to===level&&!ride||abs(halls[to].depth-depth)<.001){
      spawn(to);say('已抵达 '+halls[to].name+'　·　'+depth+' 米',2.2);return;
    }
    cables??=shaft(scene);
    cables.visible=true;
    const span=abs(halls[to].depth-depth);
    ride={from:depth,to,phase:0,duration:3.2+span/202};
    p.set(0,-depth,-2.6);angle=yaw=PI;pitch=.097;zoom=5.46;
    velocity.set(0,0,0);mobility.reset();reset=true;until=0;
  }
  function descend(index,dais=false){
    const next=courts[index];
    if(!next)return;
    clear();hud?.close();
    level=halls.length-1;depth=halls[level].depth;ride=null;until=0;
    if(cables)cables.visible=false;
    deck.visible=false;
    if(next!==court){
      discard();
      court=next;
      stage=makeFengdu(court,depth);scene.add(stage.group);
      const fog=next.kind==='ice'?0x244666:next.kind==='flame'||next.kind==='blade'?0x48191a:0x241c30;
      scene.fog.density=.026;scene.fog.color.set(fog);scene.background.set(fog);
      ambient.color.set(0xc7d4ff);
    }
    p.x=0;p.z=dais?-46.94:-2.6;p.y=walking.floorAt(p.x,p.z);
    velocity.set(0,0,0);mobility.reset();reset=true;angle=yaw=PI;
    pitch=dais?-.23:-.092;zoom=dais?3.1:5.37;
    juror='';f.run.value.set(0,0,0);
  }
  function advance(dt){
    const trip=ride;
    trip.phase=min(1,trip.phase+dt/trip.duration);
    const u=trip.phase,e=u*u*(3-2*u),end=halls[trip.to].depth;
    depth=lerp(trip.from,end,e);
    p.y=deck.position.y=-depth;
    if(e>.5&&trip.to!==level)load(trip.to);
    stage.group.visible=abs(depth-halls[level].depth)<35;
    cables.userData.fillers.forEach((m,i)=>m.visible=level!==i+1||!stage.group.visible);
    if(u>=1){
      spawn(trip.to,true);
      say('已抵达 '+halls[level].name+'　·　'+depth+' 米',2.46);
    }
  }
  const goalDistance=()=>court?null:hypot(p.x-stage.goal.x,p.z-stage.goal.z);
  const near=()=>!court&&goalDistance()<3.12&&!bag.has(level);
  function collect(){
    if(!near())return;
    bag.add(level);stage.items.visible=false;
    saves.save(archive,[...bag]);
    say(bag.size===halls.length?'集齐五种标本　·　岩洞勘探完成':'已采集 '+halls[level].item+'　·　'+bag.size+' / 5',4);
  }
  function act(key,index){
    if(!hud)return;
    if(key==='close'){hud.close();return}
    if(key==='exit'){exit();return}
    if(key==='city'){descend(0);return}
    if(key==='bench'){descend(0,!!court?.index||p.z> -42);return}
    if(key==='chamber'){descend(index);return}
    if(key==='spring'){
      clear();hud.close();spawn(halls.length-1);say('已回到星海泉');return;
    }
    if(key==='verdict'){
      hud.close();
      juror=index?'孽镜现影，渡船回头救人，错过了时辰。船夫无罪。':'阎罗王敲响惊堂木，证据尚缺。再查孽镜。';
      say(juror,7);return;
    }
    if(key==='hells'||court&&key==='collection'){clear();hud.show('hells',court.index,bag);return}
    if(key==='floors'||key==='collection'){
      clear();hud.show(key,level,bag);return;
    }
    if(key==='ride'||key==='jump'){
      if(hud.open)hud.close();
      board(index,key==='jump'||!!court);return;
    }
    if(hud.open)return;
    if(key==='crouch'||key==='prone'||key==='leap'){
      if(ride)return;
      sprint=false;
      if(key==='leap')mobility.jump();else mobility.toggle(key);
      return;
    }
    if(key==='lamp'){lamp=!lamp;say(lamp?'手电已开启':'手电已关闭',1.1)}
    if(key==='view'){first=!first;say(first?'第一人称':'第三人称',1.1)}
    if(key==='sprint')sprint=!sprint;
    if(key==='action'){
      if(court){
        if(court.index){descend((court.index+1)%courts.length);return}
        const d=occupant(p.x,p.z);
        if(d?.kind==='king'){clear();hud.show('hearing',0,bag)}
        else if(d)say(d.name+'　·　'+d.line,6);
        else act('hells');
        return;
      }
      if(ride){board(ride.to,true);return}
      if(near()){collect();return}
      if(bag.has(level)&&bag.size===halls.length){act('collection');return}
      if(bag.has(level)){
        const next=halls.findIndex((_,i)=>!bag.has(i));
        board(next);return;
      }
      if(hypot(p.x,p.z)>SHAFT){
        yaw=atan2(stage.goal.x-p.x,stage.goal.z-p.z);pitch=.124;
        say('面向'+halls[level].item+'　·　继续前进',1.9);
      }else board(level===4?0:level+1);
    }
  }
  function input(){
    controls=bindCaveInput(hud,act,held,{
      turn(dx,dy){yaw-=dx*.0051;pitch=clamp(pitch+dy*.0046,-1.26,1.24)},
      wheel(delta){zoom=clamp(zoom*exp(delta*.00128),2.36,9.61)},
      aim(x,y){side=x;ahead=y},
    });
  }
  const running=()=>sprint||held.has('ShiftLeft')||held.has('ShiftRight')||held.has('Space');
  function move(dt,run){
    const up=ahead+Number(held.has('ArrowUp')||held.has('KeyW'))-Number(held.has('ArrowDown')||held.has('KeyS'));
    const right=side+Number(held.has('KeyD'))-Number(held.has('KeyA'));
    const turn=Number(held.has('ArrowLeft'))-Number(held.has('ArrowRight'));
    yaw+=turn*dt*1.93;
    const stride=(run?7.33:2.76)*postureSpeed(mobility.pose)/max(1,hypot(up,right));
    const x=(sin(yaw)*up-cos(yaw)*right)*stride,z=(cos(yaw)*up+sin(yaw)*right)*stride;
    const k=1-exp(-(up||right?12.1:18.6)*dt);
    velocity.x=lerp(velocity.x,x,k);velocity.z=lerp(velocity.z,z,k);
    const px=p.x,pz=p.z,n=max(1,Math.ceil(hypot(velocity.x,velocity.z)*dt/.21));
    for(let i=0;i<n;i++){
      const oldX=p.x,oldZ=p.z;
      p.x+=velocity.x*dt/n;p.z+=velocity.z*dt/n;
      if(court){
        if(!court.index&&((oldZ<=-20&&p.z> -20&&abs(p.x)>2.41)||
          (oldZ>=-38&&p.z< -38&&abs(p.x)>7.85)))p.z=oldZ;
        stage.resolve(p);continue;
      }
      // Gaps in each handrail allow access to the beach. Longitudinal
      // motion slides along the rail rather than passing through it.
      const s=-p.z,target=trailX(level,s);
      if(ledge(level,s)&&s>SHAFT&&s<halls[level].walk+.44){
        const j=Math.ceil((s-SHAFT-.08)/2);
        const edge=abs(p.x-target);
        if(j>0&&j%6!==3&&edge>1.31&&edge<1.91){
          const inside=abs(oldX-trailX(level,-oldZ))<1.61;
          p.x=target+Math.sign(p.x-target)*(inside?1.31:1.91);
        }
      }
      stage.resolve(p);
    }
    if(court?.index&&p.z< -50.5){
      descend((court.index+1)%courts.length);return 0;
    }
    p.y=walking.floorAt(p.x,p.z);
    const step=hypot(p.x-px,p.z-pz);
    if(!court&&!mobility.time&&p.y+depth<waterY&&hypot(p.x,p.z)>SHAFT+1.42&&step>.001&&t-lastSplash>(run?.19:.31)){
      const a=(impact++%2?.124:-.124);
      f.wake.value[impact%6].set(p.x+a*cos(angle),p.z-a*sin(angle),t,(waterY-depth-p.y)*3.77);
      lastSplash=t;
    }
    f.run.value.set(p.x,p.z,t-lastSplash<2.1?1:0);
    distance+=step;
    if(step>.00005){
      const dir=atan2(p.x-px,p.z-pz);
      angle+=atan2(sin(dir-angle),cos(dir-angle))*(1-exp(-dt*16.2));
    }
    return dt>0?min(7.7,step/dt):0;
  }
  function camera(){
    body.copy(p);body.y+=mobility.height;
    lens(window.innerWidth/max(window.innerHeight,1),first,yaw,pitch,zoom,ride,stage,depth,lamp,mobility.pose);
  }
  function update(){
    if(court){
      const d=!court.index&&occupant(p.x,p.z);
      const label=d?.kind==='king'?'升堂听审':d?'问'+d.name:!court.index?'十八层':court.index===18?'回酆都':'下一层';
      const message=until>t?toast:d?.kind==='king'?'阎罗王　·　今日堂审《夜渡案》':d?d.name+'　·　靠近问话':court.note;
      hud.update({l:level,depth,ride,bag,lamp,first,sprint,message,mode:d?'chest':'down',label,court,atBench:!court.index&&p.z<=-42});
      hud.beacon(false);return;
    }
    const room=halls[level],d=goalDistance(),taken=bag.has(level);
    let message='',mode='down',label='';
    if(ride){
      label='直达 '+halls[ride.to].depth+' 米';
      message='正在前往 '+halls[ride.to].name;mode=ride.from<halls[ride.to].depth?'down':'up';
    }else if(near()){
      mode='chest';label='采集'+room.item;message='已找到洞内标本';
    }else if(taken){
      mode='chest';label=bag.size===halls.length?'查看标本':'下一处标本';
      message=bag.size===halls.length?'五种标本已集齐':'本层标本已采集';
    }else{
      if(hypot(p.x,p.z)>SHAFT){mode='gem';label='定位标本'}
      else if(level===4){mode='up';label='返回洞口'}
      else label='下行 '+halls[level+1].depth+' 米';
      if(t<11||hypot(p.x,p.z)<SHAFT){
        message=compact.matches?
          '向上推摇杆，沿栈道寻找'+room.item:window.innerWidth<1111?'沿栈道寻找'+room.item+'　·　WASD 移动，拖动环视':'循着灯光，沿栈道寻找'+room.item;
      }else message='寻找 '+room.item+'　·　'+Math.ceil(d)+' 米';
    }
    if(until>t&&!ride)message=toast;
    hud.update({l:level,depth:max(0,-p.y),ride,bag,lamp,first,sprint,message,mode,label,stance:mobility.stance});
    if(ride||taken||near()){hud.beacon(false);return}
    test.copy(stage.goal);test.y+=1.46-depth;
    test.project(cam);
    const behind=test.z>1||test.z< -1;
    let x=behind?test.x>0?0:100:50+test.x*50,y=behind?50:50-test.y*50;
    const side=x<15?-1:x>85?1:0;
    hud.beacon(true,clamp(x,15,85),clamp(y,26,63),room.item,d,side);
  }
  return {
    get active(){return !!hud},
    get skillContext(){return hud&&!hud.open?'cave':''},
    get skillStage(){return {scene,camera:cam,people,actor:ride?null:avatar.group,origin:p,lift:1.15,range:10,follow:!!ride,
      floorAt:walking.floorAt,castPalm:avatar.castPalm}},
    clearSkillInput:clear,
    enter(deep=false){
      if(hud)return;
      if(!scene)world();
      bag=restoreBag();t=distance=until=0;first=sprint=false;lamp=true;
      if(deep==='fengdu')descend(0);else spawn(deep?halls.length-1:0);
      releaseSurface=claimSurface('in-cave',null,undefined,null);
      hud=display(act);input();camera();update();
    },
    leave(){
      if(!hud)return;
      clear();controls.close();controls=null;hud.destroy();hud=null;
      releaseSurface();
      ride=null;
      if(cables)cables.visible=false;
      // Return the large survey lattices, formations and their GPU buffers.
      discard();court=null;people?.dispose();people=null;
    },
    frame(dt,elapsed,render){
      if(!hud)return;
      dt=hud.open?0:clamp(dt,0,.1);t+=dt;f.tick.value=t;
      let speed=0;
      let impact=false;
      const run=running();
      if(ride)advance(dt);
      else if(dt){
        speed=move(dt,run);
        const vault=stage.world.vault?.(p.x,p.z);
        impact=mobility.update(dt,run,Number.isFinite(vault)?max(0,vault-depth-p.y-1.83):Infinity);
      }
      body.copy(p);body.y+=mobility.height;
      if(mobility.time)avatar.leap(dt,body,angle,mobility.velocity,speed,mobility.time,mobility.pose);
      else {
        if(impact)avatar.land(impact);
        avatar.animate(dt,body,angle,speed,winds,reset,run,0,0,mobility.pose);
      }
      reset=false;
      if(court)stage.animate(t);
      else{stage.halo.rotation.y=t*1.16;stage.halo.position.y=stage.goal.y-.56+.16*sin(t*1.39)}
      camera();update();
      people??=createMapPeople({training:true,scene,camera:cam,id:'cave',perKind:2,
        landingAt(x,z) {
          const y=walking.floorAt(x,z);
          if(!court){
            const s=-z, edge=abs(x-trailX(level,s));
            if(y+depth<waterY-.08 && hypot(x,z)>SHAFT+1.42)return null;
            if(ledge(level,s)&&s>SHAFT&&s<halls[level].walk+.44&&edge>1.31&&edge<1.91)return null;
          }
          if (!stage.blocked(x,y+depth+0.65,z) && !stage.blocked(x,y+depth+1.7,z)) return V(x,y,z);
        },
        clear(from,to,ray) {
          ray.subVectors(to,from);
          const n=Math.ceil(ray.length()/.66);
          for(let i=1;i<n;i++){
            const u=i/n;
            if(stage.blocked(from.x+ray.x*u,from.y+depth+ray.y*u,from.z+ray.z*u))return false;
          }
          return true;
        },
      });
      people.update(t,ride ? null : court ? 'court-'+court.index : 'hall-'+level,ride ? null : p,yaw);
      render(cam,scene);
    },
    status(){
      return {active:!!hud,area,mu:area*3/2000,maximumDepth:halls.at(-1).depth,
        depths:halls.map(h=>h.depth),level,room:court?.name??halls[level].name,court:court?.index,warden:court?.index===0?occupant(p.x,p.z)?.name:null,
        verdict:court?juror:'',depth:max(0,-p.y),platformDepth:depth,
        riding:ride?halls[ride.to].depth:null,collection:bag?[...bag]:[],distance,lamp,first,
        people:people?.status,position:body.toArray(),stance:mobility.stance,jumping:mobility.airborne,
        target:stage?goalDistance():null,visible:avatar?.group.visible};
    }
  };
}
