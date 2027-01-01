import { marineForms, marineRange } from '../../characters/domain/marine-forms.js';
import {navigation} from '../domain/navigation.js';
import {buoyancy,berths,deckPoint} from '../../../world/ocean/domain/berths.js';
import {extension,radial,bearing,local,islands,islandPoint,clamp} from '../../../world/ocean/domain/geography.js';
import {waveEngine,seaPressure} from '../../../world/ocean/domain/waves.js';
import {ecosystem} from '../../../world/ocean/domain/ecosystem.js';
import {fleetGame} from '../domain/fleet.js';
import {oceanView} from '../rendering/ocean-view.js';
import {oceanUI} from '../ui/ocean-ui.js';
const {sin,cos,hypot,min,max,atan2,PI}=Math;
export function createOcean({geo,terrain,scene,camera,walker,air,climate,enterWalk,notice,openMap,unlockAudio}){
  const waves=waveEngine(geo),eco=ecosystem(),fleet=fleetGame();
  waves.step(0,climate.state);
  buoyancy(waves,0);
  const s={mode:'walk',angle:0,speed:0,depth:0,shells:[],catch:[],cast:null,ride:0,goal:0};
  let view,clock=0,uiClock=0,near=false,surfSound=false;
  const pos=walker.position,lead=berths[0],nav=navigation(berths);
  s.navigation=nav;
  let anchor;
  function onCarrier(){
    if(!near||s.mode!=='walk'||walker.flying||walker.airborne)return;
    const deck=terrain.deckAt?.(pos.x,pos.z);
    if(deck?.v===lead&&!deck.obstructed&&Math.abs(pos.y-deck.y)<.4)return deck;
  }
  const ui=oceanUI({s,waves,eco,fleet,climate,go,action,status});
  function ensure(){return view??=oceanView(scene,geo,waves,eco,fleet,air)}
  function stop(){
    if(fleet.mission?.follow)fleet.command('unfollow');
    if(s.mode==='helm'){
      nav.halt();anchor=null;walker.setHelm?.(null);ui.close();
      if(!walker.flying)walker.faceView(lead.yaw,.17);
    }
    if(s.mode!=='walk'&&extension(pos.x,pos.z)&&!walker.flying)walker.dropAt(pos.x,pos.z,terrain.ground(pos.x,pos.z),false,true);
    Object.assign(s,{mode:'walk',cast:null,speed:0,goal:0,depth:0,boatY:undefined});
  }
  function go(id,arg){
    if(id==='fleet'){ui.open('fleet');return}
    if(id==='sea-map'){if(openMap){ui.close();openMap()}else ui.open('map');return}
    if(id==='village'){enterWalk();stop();walker.reset();near=false;ui.close();ui.visibility(false);return}
    let p=radial(3969),yaw=bearing(id==='ocean'?PI/4+.98:PI/4);
    if(id==='island'){
      const o=islands[arg],a=.18*sin(11*.84);
      p=islandPoint(o,a+.065,.84);
      const creek=islandPoint(o,.18*sin(11*.78),.78);
      yaw=atan2(creek.x-p.x,creek.z-p.z);
    }
    if(id==='carrier'){p=terrain.pointFor(0);yaw=p.yaw}
    if(id==='flotilla'){p=deckPoint(lead,226,286);yaw=lead.yaw+atan2(-226,-286)}
    if(id==='reef')p=radial(4150);
    if(id==='trench')p=radial(30000);
    if(id==='point')p=arg;
    if(id==='surf')p=radial(4070);
    if(id==='boat')p=radial(4048);
    if(id==='dive')p=radial(4150);
    if(!extension(p.x,p.z)||terrain.outside(p.x,p.z)){notice('请选择东南海域范围内的位置');return}
    enterWalk();stop();ensure();
    walker.dropAt(p.x,p.z,terrain.ground(p.x,p.z),false,true);walker.faceView(yaw,id==='island'?-.09:.17);
    s.angle=yaw;near=true;s.watch=id==='flotilla';
    if(['boat','surf','dive','reef','trench','flotilla'].includes(id)){
      s.mode=id==='flotilla'?'boat':id==='reef'||id==='trench'?'dive':id;
      if(s.mode==='dive')s.goal=id==='reef'?6:3;
      if(id==='surf'){s.ride=0;walker.faceView(yaw+PI,.21)}
    }
    ui.close();ui.visibility(true);
  }
  const surfable=()=>waves.state.hs>0&&waves.state.wmo<=6;
  function action(key,n){
    if(key==='take'){
      const deck=onCarrier();
      if(!deck)return notice('请先落在福建舰的空旷甲板上');
      anchor={u:deck.u,w:deck.w};
      walker.setHelm?.(nav.adjust);
      s.mode='helm';s.cast=null;s.speed=0;
      ui.open('course');return;
    }
    if(s.mode==='helm'){
      if(key==='release'){stop();notice('编队停船，已交还指挥');return}
      if(key==='halt'){nav.halt();s.speed=0;notice('全队停船');return}
      if(key==='gear'){nav.adjust(n);return}
      if(key==='rudder'){nav.turn=n;return}
      if(key==='manual'){nav.target=null;ui.open('helm');return}
      if(key==='sail'){
        if(!nav.sail(n))return notice('航线经过陆地、浅滩或航区边界，请重新选点');
        ui.close();notice('全队出发，护航舰跟随');return;
      }
      return;
    }
    if(['release','halt','gear','rudder','manual','sail'].includes(key))return;
    if(key==='hour'){climate.setHour(n,true);return}
    if(key==='grade'){waves.setGrade(n);return}
    if(key==='spectrum'){waves.setSpectrum(n);return}
    if(key==='observed'){waves.setGrade(null);return}
    if(key==='surf-sound'){surfSound=!surfSound;if(surfSound)unlockAudio?.();return}
    if(key==='tide'){waves.state.offset=n;return}
    if(key==='depth'){if(s.mode!=='dive')action('dive');s.goal=clamp(n,0,8000);return}
    if(key==='shell'){
      const item=view?.beach.shells.filter(o=>o.visible&&o.position.distanceTo(pos)<3).sort((a,b)=>a.position.distanceTo(pos)-b.position.distanceTo(pos))[0];
      if(!item){notice('靠近白沙湾潮线上的彩贝，三米内可拾取');return}
      item.visible=false;
      const name=['珊瑚粉','紫罗兰','薄荷绿','琥珀金','海蓝'][view.beach.shells.indexOf(item)%5];
      s.shells.push(name);notice('拾得 '+name+'扇贝 · 共 '+s.shells.length+' 枚');return;
    }
    if(key==='fish'){
      if(s.mode==='dive'||s.mode==='surf'||walker.flying)return notice('请回到水面或游艇上抛竿');
      if(!s.cast){
        if(!extension(pos.x,pos.z)||geo.bed(pos.x,pos.z)>waves.state.mean+1.8)return notice('请靠近海岸或驶入海域');
        s.cast={start:clock,wait:2+Math.random()*4};s.speed=0;notice('已抛竿，等浮漂提示咬钩再收线');
      }else{
        const dt=clock-s.cast.start-s.cast.wait;
        const offshore=waves.state.mean-geo.bed(pos.x,pos.z)>200;
        const bag=offshore?['三文鱼','沙丁鱼','大王乌贼']:['热带鱼','沙丁鱼','扇贝'];
        const fish=bag[Math.floor(Math.random()*bag.length)];
        if(dt>=0&&dt<6&&eco.web.take(fish)){s.catch.push(fish);notice('钓到 '+fish+' · 共 '+s.catch.length+' 尾')}
        else notice(dt<0?'收线太早':'鱼已脱钩');s.cast=null;
      }
      return;
    }
    if(key==='exit'){stop();return}
    if(key==='surf'&&!surfable())return notice('请将海况调至 WMO 1–6 级');
    if(key==='surf'){go('surf');return}
    if(walker.flying||!extension(pos.x,pos.z)||waves.state.mean-geo.bed(pos.x,pos.z)<1.6){go(key);return}
    if(s.mode==='dive'&&key==='boat')s.depth=0;
    s.cast=null;s.watch=false;s.boatY=undefined;s.mode=key;s.angle=walker.viewYaw;s.speed=0;s.goal=key==='dive'?3:0;
  }
  function steer(dt){
    const message=nav.step(dt,walker.waterInput());
    if(message)notice(message);
    const point=deckPoint(lead,anchor.u,anchor.w);
    pos.set(point.x,lead.y+lead.h,point.z);
    s.angle=lead.yaw;s.speed=nav.gear*6;
    walker.waterPose(dt,pos,s.angle,0,false);
    const range=max(1,1.1/camera.aspect),eye=deckPoint(lead,165*range,-345*range);
    camera.position.set(eye.x,lead.y+143*range,eye.z);
    camera.lookAt(lead.x,lead.y+42,lead.z);
    camera.updateMatrixWorld();return true;
  }
  function pilot(dt){
    if(!extension(pos.x,pos.z)||walker.flying){
      if(s.mode!=='walk')stop();
      if(!extension(pos.x,pos.z))s.cast=null;
      return false;
    }
    const deck=terrain.deckAt?.(pos.x,pos.z);
    if(s.mode==='helm'){
      if(deck?.v===lead)return steer(dt);
      stop();return false;
    }
    if(s.mode==='walk'&&deck){
      if(!walker.airborne&&Math.abs(pos.y-deck.y)<.38)pos.y=deck.y;
      return false;
    }
    const bed=geo.bed(pos.x,pos.z);
    if(s.mode==='walk'){
      if(waves.state.mean-bed<1.05||walker.airborne)return false;
      s.mode='swim';s.angle=walker.viewYaw;
    }
    const dir=walker.waterInput(),yaw=walker.viewYaw,pitch=walker.viewPitch;
    const boat=s.mode==='boat',surf=s.mode==='surf',dive=s.mode==='dive';
    if(surf&&!surfable()){stop();return false}
    const form=marineForms[walker.animal], swimming=form && !surf && !boat;
    const length=dir.length(),power=min(1,length/2);
    const desired=length?yaw-atan2(dir.x,dir.y):yaw;
    const turn=atan2(sin(desired-s.angle),cos(desired-s.angle));
    const steering=dt*(swimming?form.turn:boat?1.45:4);
    s.angle+=clamp(turn,-steering,steering);
    let target=power*(swimming?form.speed:boat?38:dive?8:3.8);
    if(swimming && walker.animal==='giantSquid')target*=.8+.2*cos(clock*4);
    if(surf){
      const water=waves.sample(pos.x,pos.z,bed);
      const riding=water.vy>0&&water.depth<20;
      if(riding)s.ride+=dt;
      target+=riding?7+waves.state.hs:2;
    }
    if(s.cast)target=0;
    s.speed+=(target-s.speed)*(1-Math.exp(-dt*(boat?1.3:5)));
    const drift=s.cast?0:waves.state.current*.12;
    const x=pos.x+dt*(s.speed*sin(s.angle)+drift),z=pos.z+dt*(s.speed*cos(s.angle)-drift);
    if(!terrain.outside(x,z)){
      const depth=waves.state.mean-geo.bed(x,z);
      if(depth<(boat?1.4:.8)){
        if(!boat){walker.dropAt(x,z,terrain.ground(x,z),false,true);stop();return false}
        s.speed=0;
      }else{pos.x=x;pos.z=z}
    }else s.speed=0;
    const w=waves.sample(pos.x,pos.z);
    // Depth is measured from the mean surface. Use the swimming envelope,
    // not the much taller hovering offset used above roofs.
    const available=max(0,swimming?waves.state.mean-geo.bed(pos.x,pos.z)-form.keel:w.depth-1.25);
    const targetDepth=dive?min(s.goal,available):0;
    s.depth+=clamp(targetDepth-s.depth,-dt*min(400,4+Math.abs(targetDepth-s.depth)),dt*min(400,4+Math.abs(targetDepth-s.depth)));
    s.depth=min(s.depth,available);
    if(boat){
      s.boatY??=w.y;
      s.boatY+=(w.y-s.boatY)*(1-Math.exp(-dt*1.25));
    }
    pos.y=boat?s.boatY+1.94:surf?w.y+.09:dive&&s.depth>1?waves.state.mean-s.depth:w.y-.54;
    walker.waterPose(dt,pos,s.angle,s.speed,!boat&&!surf,w.dx*sin(s.angle)+w.dz*cos(s.angle),dive&&s.depth>1);
    if(length)s.watch=false;
    if(boat&&s.watch){
      camera.position.set(pos.x,pos.y+122,pos.z);
      camera.lookAt(pos.x+sin(yaw)*490,pos.y+93-Math.tan(pitch)*625,pos.z+cos(yaw)*490);
      camera.updateMatrixWorld();return true;
    }
    const orbit=walker.waterOrbit, azimuth=orbit?.yaw ?? yaw, tilt=orbit?.pitch ?? pitch;
    const dist=orbit?.range ?? max(boat?17:surf?6:4.2,marineRange(form,camera.aspect));
    const centre=swimming?0:form?.lift ?? (boat?2:.65), reach=dist*cos(tilt);
    camera.position.set(pos.x-sin(azimuth)*reach,pos.y+(orbit?centre:boat?6:1.6)+dist*sin(tilt),pos.z-cos(azimuth)*reach);
    if(swimming && dive && s.depth>1)camera.position.y=min(waves.state.mean-.65,camera.position.y);
    else if(!dive || swimming)camera.position.y=max(camera.position.y,w.y+.42);
    camera.position.y=max(camera.position.y,geo.bed(camera.position.x,camera.position.z)+.35);
    camera.lookAt(pos.x,pos.y+centre,pos.z);camera.updateMatrixWorld();return true;
  }
  function update(dt,walking){
    clock+=dt;
    waves.step(dt,climate.state);
    const fleetNearby=hypot(pos.x-lead.x,pos.z-lead.z)<2200;
    if(fleetNearby)buoyancy(waves,dt);
    eco.update(dt,climate.state);fleet.step(dt);
    if((!walking||walker.flying)&&s.mode!=='walk')stop();
    if(s.mode==='helm')pos.y=lead.y+lead.h;
    near=walking&&hypot(pos.x,pos.z)>(walker.flying?1900:3150)&&local(pos.x,pos.z).e>-700&&local(pos.x,pos.z).s>-700;
    ui.visibility(near);
    if(near||fleet.mission?.follow)ensure().update(clock,camera,walker,s);
    else if(view)view.root.visible=false;
    if(s.cast&&clock-s.cast.start>s.cast.wait+6){s.cast=null;notice('鱼已脱钩，可重新抛竿')}
    uiClock+=dt;if(uiClock>.16){uiClock=0;ui.tick()}
  }
  function status(){
    const depth=near?max(0,waves.state.mean-geo.bed(pos.x,pos.z)):0;
    const island=near&&s.mode==='walk'&&islands.find(o=>hypot(o.x-pos.x,o.z-pos.z)<o.scale*1.5);
    return {near,canTake:!!onCarrier(),navigation:nav.status(),air:walker.flying,deck:terrain.deckAt?.(pos.x,pos.z)?.v.name,surfaces:terrain.berths?.map(v=>v.y+v.h),island:island?.name,mode:s.mode,level:geo.seaLevel,depth,submerged:s.depth,pressure:seaPressure(s.depth),speed:s.speed,ride:s.ride,
      bite:!!s.cast&&clock>=s.cast.start+s.cast.wait,fish:s.catch.length,shells:s.shells.length,prints:view?.beach.footprints||0,
      fauna:near?view?.fauna?.():null,forest:near?view?.forest?.():null,wave:waves.state.grade,hs:waves.state.hs,wmo:waves.state.wmo,surfSound,tide:waves.state.tide,eco:eco.web.status,...local(pos.x,pos.z),fleet:{following:!!fleet.mission?.follow,active:fleet.active,hp:fleet.hp,device:fleet.device,target:fleet.target,life:fleet.contacts.map(e=>e.life),message:fleet.message}};
  }
  function audioState(){
    const q=waves.state;
    if(!near||!surfSound||!q.tp)return null;
    return {hs:q.hs,phase:q.time/(q.tp/Math.sqrt(q.scaleXZ)),
      distance:Math.abs(camera.position.y-q.mean),submerged:camera.position.y<q.mean-.45};
  }
  return {go,stop,pilot,update,status,audioState,close:ui.close,
    get atHelm(){return s.mode==='helm'},
    get skillStage(){
      if(s.mode==='walk')return null;
      if(s.watch&&s.mode==='boat')return {scene,camera,range:24,freePitch:true};
      return {scene,camera,origin:pos,lift:s.mode==='dive'?.55:1.2,
        range:s.mode==='dive'?9:17,freePitch:s.mode==='dive',follow:true};
    },
  };
}
