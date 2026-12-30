import * as T from 'three';
import {waveAt,waterImpact,currentAt} from '../../../world/water/application/basin.js';
import {G} from '../../../world/water/domain/mechanics.js';
import {lake,pier} from '../../../world/water/domain/watershed.js';
import {species,bands,lures} from '../storage/lake-species.js';

const {min,max,sin,cos,PI}=Math;
const clamp=t=>min(1,max(0,t));
const ease=t=>clamp(t)**2*(3-2*clamp(t));

export function createAngler(scene,book,schools,sound){
  const root=new T.Group(),bob=new T.Group(),catchDisplay=new T.Group();
  root.name='青潭 · 浮漂与钓线';scene.add(root);root.add(bob,catchDisplay);
  const linePts=new T.BufferAttribute(new Float32Array(3*25),3);
  const line=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xffefd1,transparent:true,opacity:.77}));
  line.frustumCulled=false;line.geometry.setAttribute('position',linePts);root.add(line);
  const stick=(a,b,color,y)=>{
    const mesh=new T.Mesh(new T.CylinderGeometry(a,a,b,10),new T.MeshBasicMaterial({color}));
    mesh.position.y=y;bob.add(mesh);
  };
  stick(.066,.187,0xf5e6c9,.056);stick(.061,.114,0xdb4333,.191);
  stick(.019,.254,0x241d1b,.348);stick(.021,.138,0xfbc640,.47);
  const surface={},flow={};
  let drift=0,driftSpeed=0;
  let previous='',lastTug=0,released=false;
  const tip=new T.Vector3(),where=new T.Vector3(),forward=new T.Vector3(),side=new T.Vector3(),start=new T.Vector3();
  let bait=0,band=0,target=null,fish=null,length=0,phase='ready',age=0,time=0,reel=0,tension=0,
    strike=0,wait=0,casts=0,miss='',bite=0,held=false,castYaw=0;
  const action={tilt:0,bend:0};
  function set(state){phase=state;age=0;held=false}
  function cancel(){
    drift=driftSpeed=0;
    set('ready');fish=null;reel=tension=0;schools.showCatch(catchDisplay,null);
  }
  function track(id){
    cancel();
    target=species[id]||null;
    if(target){bait=target.bait;band=target.band}
  }
  function choose(i,lure){
    cancel();
    if(i!==undefined)band=i;
    if(lure!==undefined)bait=lure;
    target=null;
  }
  function press(on,yaw=0){
    if(!on){held=false;return}
    if(phase==='ready'||phase==='caught'||phase==='lost'){
      cancel();casts++;castYaw=yaw;
      const shoal=species.filter(f=>f.band===band),preferred=shoal.filter(f=>f.bait===bait);
      const options=preferred.length&&Math.random()<.82?preferred:shoal;
      fish=target||options[Math.floor(Math.random()*options.length)];
      length=fish.base*(.81+Math.random()*.61);
      wait=1.35+Math.random()*1.7+(fish.bait===bait?0:1.3)+band*.22;
      bite=2.52-.58*fish.difficulty;
      set('cast');sound('cast');
    }else if(phase==='bite'){
      set('reel');reel=.04;tension=.18;held=true;strike=.48;
      sound('hook');
    }else if(phase==='reel')held=true;
  }
  function lost(info){
    miss=info;set('lost');sound('lost');
  }
  function step(dt){
    if(!fish&&phase!=='ready')return;
    age+=dt;time+=dt;
    strike=max(0,strike-dt);
    if(phase==='wait'||phase==='bite'){
      currentAt(where.x,where.z,0,flow);
      // Lateral drag on the buoy is opposed by the fishing line. Hold
      // the cast length fixed as it pivots around the rod.
      const cross=flow.x*cos(castYaw)-flow.z*sin(castYaw);
      driftSpeed+=(cross-.18*drift-driftSpeed)*(1-Math.exp(-dt*3.4));
      drift=max(-1.3,min(1.3,drift+driftSpeed*dt));
    }
    if(phase==='cast'&&age>.84){set('wait');sound('splash')}
    else if(phase==='wait'&&age>wait){set('bite');sound('bite')}
    else if(phase==='bite'&&age>bite)lost('错过提竿时机');
    else if(phase==='reel'){
      const force=(.36+.32*fish.difficulty)*(1+sin(age*3.6+fish.id))*.5+.19;
      tension=clamp(tension+dt*(held?.183+.28*force:-.63-.13*(1-force)));
      reel=clamp(reel+dt*(held?.42-.113*force-.097*fish.difficulty:-.058*force));
      if(tension>=1)lost('鱼线拉断了，下次先松手卸力');
      else if(reel===0&&age>3.2||age>32)lost('鱼挣脱了');
      else if(reel>=1){
        book.note(fish,length);book.save();set('caught');sound('catch');
      }
    }
    action.tilt=phase==='cast'?.86*cos(min(1,age/.57)*PI)*Math.exp(-age*2.9):
      phase==='reel'?.31+.47*tension+strike:phase==='caught'?.79:phase==='bite'?.04*sin(age*12):.047*sin(time*1.47);
    action.bend=phase==='reel'?tension*1.18:phase==='cast'?.28*sin(age*9):.09;
  }
  function draw(actor,yaw){
    root.visible=true;
    const hooked=phase==='reel'||phase==='caught';
    const release=phase==='caught'?ease((age-1.54)/.86):0;
    bob.visible=line.visible=phase!=='ready'&&phase!=='lost'&&release===0;
    if(phase==='cast'){released=false;previous='cast'}
    if(!bob.visible)return;
    const h=castYaw;
    forward.set(sin(h),0,cos(h));side.set(cos(h),0,-sin(h));
    const pull=hooked?reel:0;
    const cross=(drift+(hooked?1.43*sin(time*2.43)*ease(age/.31):0))*(1-pull);
    const reach=10.7-7.45*pull;
    where.set(pier.x,lake.y+.061,pier.z).addScaledVector(forward,Math.sqrt(reach*reach-cross*cross));
    where.addScaledVector(side,cross);
    waveAt(where.x,where.z,surface);
    where.y+=surface.y;
    if(phase==='wait'&&previous==='cast')waterImpact(where.x,where.z,.53,-.053,.45);
    if(phase==='bite'&&previous!==phase)waterImpact(where.x,where.z,.51,-.038,.22);
    if(phase==='reel'&&(time-lastTug>.145||phase!==previous)){
      waterImpact(where.x,where.z,.44+.28*tension,-.021-.03*tension,.21+.27*tension);
      lastTug=time;
    }
    previous=phase;
    actor.tip.getWorldPosition(tip);
    if(phase==='cast'){
      const f=clamp(age/.84);
      where.lerp(tip,1-f);where.y+=.5*G*.84*.84*f*(1-f);
    }
    if(phase==='bite')where.y-=.12+.18*sin(time*17.2);
    if(phase==='caught'){
      where.copy(tip);where.y-=1.05;
      where.x+=sin(yaw)*release*1.6;where.z+=cos(yaw)*release*1.6;
      where.y+=(lake.y-.94-where.y)*release+.47*sin(release*PI);
      if(!released&&release>0&&where.y-.34<=lake.y){
        waterImpact(where.x,where.z,.68,-.061,.54);released=true;
      }
      schools.showCatch(catchDisplay,release<1?fish:null,time);
      catchDisplay.position.copy(where);
      catchDisplay.position.y-=.34;
      catchDisplay.rotation.y=yaw;
      catchDisplay.scale.setScalar(min(1.58,max(.49,length)));
    }
    bob.position.copy(where);
    bob.rotation.set(Math.atan(surface.dz),0,Math.atan(-surface.dx)+(phase==='bite'?.47:0));
    for(let j=0;j<=24;j++){
      const u=j/24;start.copy(tip).lerp(where,u);
      start.y-=.54*u*(1-u)*(1-tension);
      linePts.setXYZ(j,start.x,start.y,start.z);
    }
    linePts.needsUpdate=true;
  }
  function instruction(){
    switch(phase){
      case 'cast':return '抛竿中';
      case 'wait':return '看浮漂，等鱼咬钩';
      case 'bite':return '咬钩了！按 F 提竿';
      case 'reel':return tension>.71?'松手卸力，别让鱼线拉断':'按住 F 收线，松手卸力';
      case 'caught':return fish.name+'　'+(length*100).toFixed(1)+(age<2.4?' 厘米 · 已记录':' 厘米 · 已记录并放流');
      case 'lost':return miss;
      default:return target?'目标　'+target.name:'选好鱼饵和水层，按 F 抛竿';
    }
  }
  root.visible=false;
  return {choose,track,press,step,draw,action,cancel,
    hide(){cancel();root.visible=false},
    get status(){
      return {phase,reel,tension,casts,held,bait,lure:lures[bait],band,layer:bands[band].name,target:target?.name,
        remaining:phase==='bite'?max(0,bite-age):0,caught:phase==='caught'?fish.name:null,
        progress:Math.floor(reel*100),message:instruction()};
    }};
}
