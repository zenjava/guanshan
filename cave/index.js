import * as T from 'three';
import {createVisitor} from '../walker-visitor.js';
import {halls,area,SHAFT,trailX,ledge,waterY} from './survey.js';
import {hall,shaft,liftCar} from './geology.js';
import {field,tintField,moteCloud} from './mineral.js';
import {display} from './view.js';

const {PI,min,max,hypot,sin,cos,atan2,exp,abs}=Math;
const {clamp,lerp}=T.MathUtils;
const V=(...q)=>new T.Vector3(...q);
const archive='guanshan.cavern.samples.1';
function restoreBag(){
  try{
    const list=JSON.parse(localStorage.getItem(archive));
    if(Array.isArray(list))return new Set(list.filter(i=>Number.isInteger(i)&&i>=0&&i<halls.length));
  }catch{}
  return new Set();
}
function release(group){
  group.removeFromParent();
  const mats=new Set(),shapes=new Set();
  group.traverse(o=>{
    if(o.material)for(const mat of [].concat(o.material))mats.add(mat);
    if(o.geometry&&!o.isSprite)shapes.add(o.geometry);
  });
  for(const g of shapes)g.dispose();
  for(const m of mats)m.dispose();
}
const keys=new Set(['KeyW','KeyS','KeyD','KeyA','ArrowLeft','ArrowRight','ArrowUp','ArrowDown',
  'KeyF','KeyV','KeyE','KeyR','ShiftLeft','ShiftRight','Space','Escape']);
const winds={x:0,z:0};

export function createGrotto({exit}){
  const p=V(),velocity=V(),target=V(),focus=V(),dir=V(),test=V();
  const f=field(),held=new Set();
  let scene,cam,avatar,cables,deck,ambient,torch,hud,controls,stage,level=0;
  let t=0,ride=null,depth=0,bag,angle=PI,yaw=PI,pitch=.09,zoom=5.4;
  let first=false,lamp=true,sprint=false,reset=true,toast='',until=0,distance=0;
  let side=0,ahead=0,drag=null,stick=null;
  let impact=0,lastSplash=-5;
  const compact=window.matchMedia('(max-width:760px),(pointer:coarse)');
  const walking={floorAt(x,z){return !stage||ride?-depth:stage.world.floorAt(x,z)-depth}};
  function world(){
    const s=new T.Scene();s.name='观山 · 地底岩洞';
    s.fog=new T.FogExp2(0x103239,.018);s.background=new T.Color();
    scene=s;cam=new T.PerspectiveCamera(57,1,.067,1090);
    avatar=createVisitor(walking);
    s.add(avatar.group);
    ambient=new T.HemisphereLight(0xccf2fa,0x987566,1.43);s.add(ambient);
    const key=new T.DirectionalLight(0xffdb9f,2.13);key.position.set(7,12,3);s.add(key);
    const rim=new T.DirectionalLight(0x9df7ef,2.38);rim.position.set(-11,7,-7);s.add(rim);
    torch=new T.PointLight(0xffcf93,15.5,12,1.8);s.add(torch);
    deck=liftCar(scene);
    s.add(moteCloud(f));
  }
  function load(l){
    if(stage&&level!==l){release(stage.group);stage=null}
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
    reset=true;velocity.set(0,0,0);
    lastSplash=-5;
    for(const e of f.wake.value)e.z=-5;
    if(cables)cables.visible=false;
    stage.group.visible=true;
  }
  function say(msg,seconds=3){toast=msg;until=t+seconds}
  function clear(){
    held.clear();drag=null;stick=null;side=ahead=0;
    if(hud)hud.stick.firstElementChild.style.transform='';
  }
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
    velocity.set(0,0,0);reset=true;until=0;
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
  const goalDistance=()=>hypot(p.x-stage.goal.x,p.z-stage.goal.z);
  const near=()=>goalDistance()<3.12&&!bag.has(level);
  function collect(){
    if(!near())return;
    bag.add(level);stage.items.visible=false;
    try{localStorage.setItem(archive,JSON.stringify([...bag]))}catch{}
    say(bag.size===halls.length?'集齐五种标本　·　岩洞勘探完成':'已采集 '+halls[level].item+'　·　'+bag.size+' / 5',4);
  }
  function act(key,index){
    if(!hud)return;
    if(key==='close'){hud.close();return}
    if(key==='exit'){exit();return}
    if(key==='floors'||key==='collection'){
      clear();hud.show(key,level,bag);return;
    }
    if(key==='ride'||key==='jump'){
      if(hud.open)hud.close();
      board(index,key==='jump');return;
    }
    if(hud.open)return;
    if(key==='lamp'){lamp=!lamp;say(lamp?'手电已开启':'手电已关闭',1.1)}
    if(key==='view'){first=!first;say(first?'第一人称':'第三人称',1.1)}
    if(key==='sprint')sprint=!sprint;
    if(key==='action'){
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
    controls=new AbortController();
    const listen=(el,evt,fn,opts={})=>el.addEventListener(evt,fn,{...opts,signal:controls.signal});
    const canvas=document.querySelector('canvas');
    const keydown=e=>{
      if(!keys.has(e.code)||e.altKey||e.ctrlKey||e.metaKey)return;
      if(e.code==='Space'&&e.target instanceof HTMLButtonElement)return;
      e.stopImmediatePropagation();e.preventDefault();
      if(e.repeat)return;
      if(hud.open){
        if(e.code==='Escape'||e.code==='KeyR')act('close');
        return;
      }
      if(e.code==='Escape'){act('exit');return}
      const command={KeyE:'action',KeyV:'view',KeyF:'lamp',KeyR:'collection'}[e.code];
      if(command)act(command);else held.add(e.code);
    };
    listen(window,'keydown',keydown,{capture:true});
    listen(window,'keyup',e=>held.delete(e.code),{capture:true});
    listen(window,'blur',clear);
    listen(document,'visibilitychange',clear);
    listen(canvas,'dblclick',e=>{e.preventDefault();e.stopPropagation()},{capture:true});
    listen(canvas,'pointerdown',e=>{
      if(hud.open||drag||e.button!==0)return;
      e.preventDefault();e.stopPropagation();
      canvas.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    },{capture:true});
    listen(canvas,'pointermove',e=>{
      if(drag?.id!==e.pointerId)return;
      yaw-=(e.clientX-drag.x)*.0051;
      pitch=clamp(pitch+(e.clientY-drag.y)*.0046,-1.26,1.24);
      drag.x=e.clientX;drag.y=e.clientY;
    });
    listen(canvas,'wheel',e=>{
      if(hud.open)return;
      e.preventDefault();e.stopPropagation();
      zoom=clamp(zoom*exp(e.deltaY*.00128),2.36,9.61);
    },{passive:false,capture:true});
    function useStick(e){
      if(stick!==e.pointerId)return;
      const box=hud.stick.getBoundingClientRect();
      const x=e.clientX-box.left-box.width*.5,y=e.clientY-box.top-box.height*.5;
      const scale=max(box.width*.352,hypot(x,y));
      side=x/scale;ahead=-y/scale;
      hud.stick.firstElementChild.style.transform=`translate(${side*29}px,${-ahead*29}px)`;
    }
    listen(hud.stick,'pointerdown',e=>{
      if(stick!==null)return;
      stick=e.pointerId;hud.stick.setPointerCapture(e.pointerId);useStick(e);
    });
    listen(hud.stick,'pointermove',useStick);
    const end=e=>{
      if(drag?.id===e.pointerId)drag=null;
      if(e.pointerId===stick){
        stick=null;side=ahead=0;
        hud.stick.firstElementChild.style.transform='';
      }
    };
    for(const event of ['pointerup','pointercancel','lostpointercapture'])listen(window,event,end,{capture:true});
  }
  function move(dt){
    const up=ahead+Number(held.has('ArrowUp')||held.has('KeyW'))-Number(held.has('ArrowDown')||held.has('KeyS'));
    const right=side+Number(held.has('KeyD'))-Number(held.has('KeyA'));
    const running=sprint||held.has('ShiftLeft')||held.has('ShiftRight')||held.has('Space');
    const turn=Number(held.has('ArrowLeft'))-Number(held.has('ArrowRight'));
    yaw+=turn*dt*1.93;
    const stride=(running?7.33:2.76)/max(1,hypot(up,right));
    const x=(sin(yaw)*up-cos(yaw)*right)*stride,z=(cos(yaw)*up+sin(yaw)*right)*stride;
    const k=1-exp(-(up||right?12.1:18.6)*dt);
    velocity.x=lerp(velocity.x,x,k);velocity.z=lerp(velocity.z,z,k);
    const px=p.x,pz=p.z,n=max(1,Math.ceil(hypot(velocity.x,velocity.z)*dt/.21));
    for(let i=0;i<n;i++){
      const oldX=p.x,oldZ=p.z;
      p.x+=velocity.x*dt/n;p.z+=velocity.z*dt/n;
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
    p.y=walking.floorAt(p.x,p.z);
    const step=hypot(p.x-px,p.z-pz);
    if(p.y+depth<waterY&&hypot(p.x,p.z)>SHAFT+1.42&&step>.001&&t-lastSplash>(running?.19:.31)){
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
    const ratio=window.innerWidth/max(window.innerHeight,1);
    const fov=first?69:ratio<.88?69:56;
    if(ratio!==cam.aspect||cam.fov!==fov){
      cam.aspect=ratio;cam.fov=fov;cam.updateProjectionMatrix();
    }
    dir.set(sin(yaw)*cos(pitch),-sin(pitch),cos(yaw)*cos(pitch));
    focus.copy(p);focus.y+=first?1.59:1.96;
    let arm=first?0:zoom;
    if(ride&&arm){
      // Keep the orbit inside the moving shaft even while looking back.
      const dot=p.x*dir.x+p.z*dir.z,h=dir.x*dir.x+dir.z*dir.z;
      const safe=SHAFT-.52;
      arm=min(arm,(dot+Math.sqrt(dot*dot+h*(safe*safe-p.x*p.x-p.z*p.z)))/max(.0001,h));
    }
    if(!first&&!ride){
      const n=Math.ceil(arm/.24);
      for(let i=1;i<=n;i++){
        const d=arm*i/n;
        test.copy(focus).addScaledVector(dir,-d);
        if(stage.blocked(test.x,test.y+depth,test.z)){arm=max(.13,d-.25);break}
      }
    }
    avatar.group.visible=!first&&arm>1.02;
    cam.position.copy(focus).addScaledVector(dir,-arm);
    target.copy(cam.position).add(dir);
    cam.lookAt(target);cam.updateMatrixWorld();
    f.beam.value.copy(dir);f.lamp.value=lamp?1:0;
    torch.position.copy(focus).addScaledVector(dir,-1.4);torch.position.y+=.29;
    torch.intensity=lamp?14.4:1.32;
  }
  function update(){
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
    hud.update({l:level,depth:max(0,-p.y),ride,bag,lamp,first,sprint,message,mode,label});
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
    get skillStage(){return {scene,camera:cam,origin:p,lift:1.15,range:10,follow:!!ride,
      floorAt:walking.floorAt,castPalm:avatar.castPalm}},
    clearSkillInput:clear,
    enter(deep=false){
      if(hud)return;
      if(!scene)world();
      bag=restoreBag();t=distance=until=0;first=sprint=false;lamp=true;
      spawn(deep?halls.length-1:0);
      document.body.classList.add('in-cave');
      hud=display(act);input();camera();update();
    },
    leave(){
      if(!hud)return;
      clear();controls.abort();hud.destroy();hud=null;
      document.body.classList.remove('in-cave');
      ride=null;
      if(cables)cables.visible=false;
      // Return the large survey lattices, formations and their GPU buffers.
      release(stage.group);stage=null;
    },
    frame(dt,elapsed,render){
      if(!hud)return;
      dt=hud.open?0:clamp(dt,0,.1);t+=dt;f.tick.value=t;
      let speed=0;
      if(ride)advance(dt);else if(dt)speed=move(dt);
      avatar.animate(dt,p,angle,speed,winds,reset,speed>3.21);
      reset=false;
      stage.halo.rotation.y=t*1.16;stage.halo.position.y=stage.goal.y-.56+.16*sin(t*1.39);
      camera();update();render(cam,scene);
    },
    status(){
      return {active:!!hud,area,mu:area*3/2000,maximumDepth:halls.at(-1).depth,
        depths:halls.map(h=>h.depth),level,room:halls[level].name,depth:max(0,-p.y),platformDepth:depth,
        riding:ride?halls[ride.to].depth:null,collection:bag?[...bag]:[],distance,lamp,first,
        position:p.toArray(),target:stage?goalDistance():null,visible:avatar?.group.visible};
    }
  };
}
