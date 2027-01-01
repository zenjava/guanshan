import { marineRange } from '../../characters/domain/marine-forms.js';
import { stormDistanceSquared } from '../../characters/domain/storm-domain.js';
import { clamp, lerp, smoothstep } from '../../../engine/core/scalars.js';
import { vec3, unitRotation } from '../../../engine/spatial/coordinates.js';
import { sceneLayer } from '../../../engine/rendering/scene-queries.js';
import {createSkyPalace} from '../rendering/sky-palace.js';
import {createDeity} from '../rendering/sky-deities.js';
import {createSkyCombat} from './sky-combat.js';
import {readSkySkills,learnSkySkill,equipSkySkill} from '../../skills/storage/sky-skills.js';
import {createVisitor} from '../../player/rendering/walker-visitor.js';
import {skyWeapons} from './sky-weapons.js';
import {createMapPeople} from '../../people/application/village-people.js';
import {forge} from '../../player/rendering/jian.js';
import {SKY_HEIGHT} from '../rendering/sky-aether.js';
import {eastX,eastZ,northX,northZ} from '../../../world/village/domain/site.js';
import {ridge,torrent} from '../../../world/atlas/application/sites.js';
import {createGroundPosture,postureSpeed} from '../../player/domain/ground-posture.js';
import {falls,lake} from '../../../world/water/domain/watershed.js';

const V = vec3;
const {sin,cos,hypot,PI,atan2,exp,max,min}=Math;
const wrap=a=>atan2(sin(a),cos(a));
const actor=()=>({position:V(),heading:PI,speed:0,attack:0,cast:0,hit:0,defeat:0});
const stops=[['ziya',0,-20],['yang',24,-12],['nezha',25,20],['lei',-25,20],['yun',-24,-12],
  ['taiyi',-6,-17],['jing',6,-17],['wenzhong',-15,1],['gongming',15,1],
  ['qiong',-16,19],['bi',16,19],['longji',-6,31],['tuxing',6,31],
  ['huang',-5.8,44],['deng',5.8,44]];
const wind={x:2.75,z:1.02};
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const ringFloor=(x,z)=>hypot(x,z-2)<12?.018:0;

// Keep all high-altitude animation and shadows in metres relative to the court.
// World-space travel is converted at the boundary, never on skinned vertices.
export function skyCity({scene,camera,renderer,hud,input,reset,returnHome,gear,pick}){
  const palace=createSkyPalace({scene,renderer});
  const mobility=createGroundPosture();
  const people=createMapPeople({training:true,scene,camera,id:'sky',perKind:2,
    landingAt(x,z) {
      if (palace.walkable(x,z) && hypot(x,z-2)>12) return V(x,palace.floorAt(x,z),z);
    },
  });
  const masters=new Map(),player=actor(),opponent=actor();
  const grip=sceneLayer(),hero=createVisitor({
    floorAt:(x,z,y)=>ringFloor(x,z)||(palace.floorAt(x,z)??y),onRoof:true,
  },grip);
  const sword=forge();
  sword.scale.setScalar(.39);sword.position.set(0,.018,.47);
  grip.add(sword);grip.visible=false;hero.group.visible=false;scene.add(hero.group);
  let phase='off',overlay='',selected='',yaw=PI,pitch=.18,range=4.9,blend=1;
  let wideAngle=.37,widePitch=.354,wideRange=212,zoom=51,look=.15,down=1.44;
  let landscape='all';
  const distant=V(),above=V(0,6.2,115);
  let vx=0,vz=0,needsReset=true;
  const combat=createSkyCombat({scene,camera,player,opponent,onEnd:finish,castPalm:hero.castPalm});
  const weapons=skyWeapons({scene,camera,gear,player,opponent,combat,palace,grip,sword,people,pick});
  const interactive=()=>!overlay&&(phase==='fight'||phase==='walk');
  let scope=0;
  const from=V(),rot=unitRotation(),goal=V(),focus=V(),temp=V(),flightPose=V();
  let fromFov=53,initialYaw=PI,near='';
  const pose={kind:'none',swing:0,side:0,forward:1,low:0,pitch:0,locked:false};
  function warm(){
    if(masters.size>=stops.length)return;
    const [id,x,z]=stops[masters.size],npc=createDeity(id,true);
    const home=V(x,0,z),body=actor();
    // Test a margin around the feet. The island has real collision with
    // peaches, lanterns, water, and the rails along the two gardens.
    search:for(let r=0;r<=7;r+=.55){
      for(let i=0;i<16;i++){
        const u=x+r*sin(i*PI/8),v=z+r*cos(i*PI/8);
        if(hypot(u,v-2)<13.5||!palace.walkable(u,v))continue;
        if(!palace.walkable(u+.7,v)||!palace.walkable(u-.7,v)||
           !palace.walkable(u,v+.7)||!palace.walkable(u,v-.7))continue;
        if([...masters.values()].some(m=>hypot(m.home.x-u,m.home.z-v)<5.4))continue;
        home.set(u,palace.floorAt(u,v),v);break search;
      }
    }
    const a=atan2(-home.x,2-home.z);
    npc.group.position.copy(home);
    npc.group.rotation.y=body.heading=a;
    scene.add(npc.group);masters.set(id,{...npc,body,id,a,home});
  }
  function stand(avatar,animal){
    while(masters.size<stops.length)warm();
    hero.appearance.select(avatar);
    hero.appearance.transform(animal);
    player.position.set(0,0,59);
    player.heading=yaw=PI;range=4.9;pitch=.18;
    hero.group.visible=true;
    hero.land(3.5);weapons.enter();
    view('walk',true);
  }
  function view(mode,immediate=false){
    reset();weapons.clear();scope=0;vx=vz=player.speed=0;
    if(!immediate){from.copy(camera.position);rot.copy(camera.quaternion);fromFov=camera.fov}
    blend=immediate||reduce?1:0;
    if(phase!==mode)mobility.reset();
    phase=mode;overlay='';near='';
    hero.group.visible=mode!=='off'&&mode!=='talk';
    hud.view(mode);
  }
  function done(){
    combat.cancel();weapons.leave();view('off',true);
    hero.group.visible=grip.visible=false;
    selected='';needsReset=true;
  }
  function finish(result){
    reset();
    weapons.clear();phase='result';overlay='reward';grip.visible=false;
    hud.reward(result.id,result);
  }
  function releaseDuel(){
    if(combat.status.phase!=='idle'){
      combat.cancel();
      player.position.set(0,.018,9);player.heading=yaw=PI;pitch=.22;
      needsReset=true;
    }
    selected='';grip.visible=false;
  }
  // Telescope from the south platform. Keep the eye fixed and frame real
  // locations by field of view, so coastlines and hills never change scale.
  function survey(site,animate=true){
    let width,height;
    if(site==='snow'){
      distant.set(...ridge.at(0,720,-1920));
      width=5210;height=2660;
    }else if(site==='falls'){
      distant.set((torrent.x+falls.x)*.5,(torrent.y+falls.y)*.5,(torrent.z+falls.z)*.5);
      width=1330;height=1580;
    }else if(site==='lake'){
      distant.set(lake.x-35,lake.y,lake.z-10);
      width=630;height=693;
    }else if(site==='all'){
      distant.set(0,0,0);
      look=atan2(northX,northZ);down=1.563;
      width=7650;height=8140;
    }else return;
    distant.y-=SKY_HEIGHT;
    landscape=site;
    const span=max(height,width/max(.1,camera.aspect));
    zoom=clamp(360/PI*atan2(span*.5,above.distanceTo(distant)),2.25,82);
    if(animate&&!reduce){
      from.copy(camera.position);rot.copy(camera.quaternion);fromFov=camera.fov;blend=0;
    }
    hud.survey(site);
  }
  function visit(id){
    const m=masters.get(id);
    if(!m)return;
    selected=id;
    // Find a spot in front of the host without placing either model in a
    // tree or in the pool. Walking up to an NPC also works, via their tag.
    let a=m.a;
    for(let i=0;i<18;i++){
      a=m.a+Math.ceil(i/2)*(i%2?1:-1)*.328;
      temp.set(m.home.x+sin(a)*2.24,0,m.home.z+cos(a)*2.24);
      if(ok(temp.x,temp.z)&&palace.walkable(m.home.x+sin(a)*3.5,m.home.z+cos(a)*3.5))break;
    }
    temp.y=palace.floorAt(temp.x,temp.z)||0;
    player.position.copy(temp);m.body.heading=a;m.body.greet=1;
    player.heading=yaw=a+PI;pitch=.13;
    initialYaw=a;needsReset=true;
    view('talk',true);hud.greet(id);
  }
  function startDuel(id){
    releaseDuel();
    if(!combat.start(id))return;
    selected=id;
    needsReset=true;
    view('fight');yaw=PI;pitch=.29;
  }
  function action(id){
    if(overlay==='gear'){
      if(id==='gear'||id==='close'){overlay='';reset();hud.view(phase);return}
      if(id==='reload'){weapons.action(id,yaw);hud.armory(weapons.status);return}
      if(id.startsWith('slot-')||id.startsWith('form-')){
        weapons.action(id,yaw);overlay='';reset();hud.view(phase);
      }
      return;
    }
    if(interactive()){
      if(id==='crouch'||id==='prone'||id==='leap'){
        if(phase==='fight'&&combat.status.phase!=='fight')return;
        if(id==='leap')mobility.jump();else mobility.toggle(id);
        return;
      }
      if(id==='gear'){overlay='gear';reset();hud.armory(weapons.status);return}
      if(weapons.action(id,yaw))return;
    }
    if(id==='withdraw'&&phase==='fight'){
      reset();overlay='withdraw';
      hud.show('八卦擂台','结束切磋？','<p>本场将结束，已学会的招式会保留。</p>',
        '<button data-act="leave">离开擂台</button><button class="gold" data-act="close">继续切磋</button>');
      return;
    }
    if(id==='close'&&overlay==='withdraw'){overlay='';hud.view('fight');return}
    if(id==='close'||id==='leave'){
      releaseDuel();view('walk');return;
    }
    if(id==='cs'||id==='back'){
      releaseDuel();returnHome(id==='cs');return;
    }
    if(phase==='fight')return;
    if(id==='panorama'||id==='overlook'){
      view(id,true);
      if(id==='overlook')survey('all',false);
      return;
    }
    if(phase==='overlook'&&id.startsWith('land-'))return survey(id.slice(5));
    if(['masters','arena','books'].includes(id)){
      if(phase==='result'||phase==='talk'){releaseDuel();view('walk',true)}
      overlay=id;reset();hud.list(id);return;
    }
    const [op,key]=id.split('-');
    if(op==='meet')visit(key);
    if(op==='fight')startDuel(key);
    if(op==='book'||op==='learn'||op==='equip'){
      const fresh=op==='learn'&&learnSkySkill(key);
      if(op==='equip')equipSkySkill(key);
      overlay='reward';hud.reward(key,null,fresh);
    }
  }
  function hotkey(code){
    if(interactive()||overlay==='gear'){
      if(/^Digit[0-5]$/.test(code))return action('slot-'+code.at(-1));
      if(code==='KeyG')return action('gear');
      if(code==='KeyT')return action('reload');
      if(!overlay){
        if(code==='KeyC')return action('crouch');
        if(code==='KeyZ')return action('prone');
        if(code==='KeyN'||(code==='KeyK'&&phase==='walk'))return action('leap');
        if(code==='KeyF')return action('aim');
        const i=['KeyQ','KeyE','KeyX'].indexOf(code);
        if(i>=0)return action('art-'+(i+1));
      }
    }
    if(code==='Escape'){
      if(phase==='fight'&&!overlay)action('withdraw');
      else if(overlay||phase!=='walk')action('close');
      else action('back');
    }else if(phase==='walk'&&!overlay){
      if(code==='KeyR')action(near?'meet-'+near:'masters');
      else if(code==='KeyB')action('books');
      else if(code==='KeyJ')action('arena');
      else if(code==='KeyV')action('back');
    }
  }
  function drag(dx,dy){
    if(overlay)return;
    if(phase==='overlook'&&landscape!=='all'){
      const scale=2*above.distanceTo(distant)*Math.tan(PI*zoom/360)/max(1,innerHeight);
      distant.x=clamp(distant.x+scale*(dy*northX-dx*eastX),-4300,4300);
      distant.z=clamp(distant.z+scale*(dy*northZ-dx*eastZ),-4300,4300);
    }else if(phase==='overlook'){look-=dx*.006;down=clamp(down+dy*.004,.34,1.568)}
    else if(phase==='panorama'){wideAngle-=dx*.005;widePitch=clamp(widePitch+dy*.004,-.31,1.47)}
    else if(phase==='walk'){yaw-=dx*.0054;pitch=clamp(pitch+dy*.004,-.34,1.16)}
  }
  function magnify(k){
    if(overlay)return;
    if(phase==='panorama')wideRange=clamp(wideRange*k,63,492);
    else if(phase==='overlook')zoom=clamp(zoom*k,2.25,82);
    else if(phase==='walk')range=clamp(range*k,1.43,10.8);
  }
  function ok(x,z){
    if(!palace.walkable(x,z))return false;
    for(const m of masters.values()){
      if((m.home.x-x)**2+(m.home.z-z)**2<.91)return false;
    }
    return true;
  }
  function move(dt,x,z){
    const p=player.position,gain=1-exp(-dt*14);
    const speed=(input.run&&mobility.stance==='stand'?10.84:2.28)*postureSpeed(mobility.pose);
    vx=lerp(vx,x*speed,gain);vz=lerp(vz,z*speed,gain);
    const n=max(1,Math.ceil(hypot(vx,vz)*dt/.12));
    for(let i=0;i<n;i++){
      const u=p.x+vx*dt/n,v=p.z+vz*dt/n;
      if(ok(u,p.z))p.x=u;else vx=0;
      if(ok(p.x,v))p.z=v;else vz=0;
    }
    p.y=ringFloor(p.x,p.z)||palace.floorAt(p.x,p.z)||0;
    player.speed=hypot(vx,vz);
    if(player.speed>.1)player.heading+=wrap(atan2(vx,vz)-player.heading)*(1-exp(-dt*14));
  }
  function visitor(dt,time,impact){
    const fight=phase==='fight'||phase==='result';
    const a=player.attack||player.cast;
    const swing=a>0?sin(a*PI):0;
    pose.form=null;pose.phase=-1;
    pose.swing=swing;pose.kind=fight?'knife':'none';pose.locked=fight;
    pose.pitch=player.cast?-.25:-.04;
    pose.evade=fight ? combat.dodgeProgress : 0;
    pose.evadeSide=combat.dodgeSide;
    pose.low=max(mobility.pose.low,combat.status.dodging ? .76*sin(PI*pose.evade)**.67 : 0);
    pose.prone=mobility.pose.prone;
    pose.forward=fight?input.forward:1;
    pose.side=fight?-input.side:0;
    if(interactive())weapons.update(dt,time,phase==='fight',input.trigger||phase==='fight'&&input.attack&&weapons.usesGear,yaw,pitch,pose);
    else if(phase!=='walk'&&phase!=='fight')grip.visible=false;
    if(player.defeat>0){
      hero.struck(player.position,player.heading,player.defeat,player.defeat,0);
    }else{
      flightPose.copy(player.position);
      if(fight)flightPose.y=.018;
      flightPose.y+=mobility.height;
      const twist=player.attack?.54*sin((player.attack-.43)*PI*2)*swing:0;
      const facing=(weapons.formHeading ?? player.heading)+twist;
      if(mobility.time)hero.leap(dt,flightPose,facing,mobility.velocity,player.speed,mobility.time,pose);
      else {
        if(impact)hero.land(impact);
        hero.animate(dt,flightPose,facing,player.speed,wind,needsReset,player.speed>2.65,
          -.12*swing+.17*player.hit,0,pose);
      }
      hero.group.rotation.x+=.18*player.hit;
      if(interactive())weapons.afterPose(dt);
    }
    needsReset=false;
    for(const m of masters.values()){
      const guest=m.id===selected,duel=fight&&guest,body=duel?opponent:m.body;
      if(!duel){
        const p=player.position;
        const close=phase==='talk'&&guest;
        const focus=close||p.distanceToSquared(m.home)<40;
        const h=close?initialYaw:focus?atan2(p.x-m.home.x,p.z-m.home.z):m.a;
        body.heading+=wrap(h-body.heading)*(1-exp(-dt*5.3));
        body.greet=lerp(body.greet||0,focus?1:0,1-exp(-dt*4));
      }
      m.group.position.copy(duel?opponent.position:m.home);
      if(duel)m.group.position.y+=.018;
      m.group.rotation.y=body.heading;
      m.update(dt,time,body,guest?0:camera.position.distanceToSquared(m.group.position));
    }
  }
  function lens(dt,time){
    const p=player.position,vertical=camera.aspect<.9;
    const form=hero.appearance.marine;
    goal.copy(p);focus.copy(p);let fov=vertical?66:52;
    if(phase==='panorama'){
      const d=wideRange*(vertical?1.54:1);
      goal.set(sin(wideAngle)*cos(widePitch)*d,sin(widePitch)*d+5,cos(wideAngle)*cos(widePitch)*d);
      focus.set(0,2,-3);fov=vertical?65:43;
    }else if(phase==='overlook'){
      goal.copy(above);
      if(landscape==='all')focus.copy(goal).add(temp.set(sin(look)*cos(down),-sin(down),cos(look)*cos(down)));
      else focus.copy(distant);
      fov=zoom;
    }else if(phase==='talk'){
      const h=masters.get(selected).home,a=initialYaw-.32;
      const tall=['yang','huang','nezha','lei','jing','wenzhong'].includes(selected);
      const short=selected==='tuxing';
      goal.set(h.x+sin(a)*3.16,h.y+(short?1.22:1.62),h.z+cos(a)*3.16);
      const offset=vertical?0:short?-.38:-.48;
      const height=vertical?(short?.19:.29):short?.82:tall?1.32:1.13;
      focus.set(h.x-cos(a)*offset,h.y+height,h.z+sin(a)*offset);
      fov=vertical?(short?47:62):short?35:tall?52:43;
    }else if(phase==='fight'||phase==='result'){
      const dist=opponent.position.distanceTo(p),end=phase==='result';
      const a=atan2(opponent.position.x-p.x,opponent.position.z-p.z);
      yaw+=wrap(a-yaw)*(1-exp(-dt*5.4))*smoothstep(dist,.46,1.22);
      const length=max(marineRange(form,camera.aspect),(vertical?5.8:4.4)+min(dist*.49,5.2)),side=end?-2.6:-1.1;
      goal.set(p.x-sin(yaw)*length+cos(yaw)*side,2.95+dist*.28,p.z-cos(yaw)*length-sin(yaw)*side);
      focus.lerp(opponent.position,.48);focus.y=1.04+.38*mobility.height-.24*pose.low-.28*pose.prone;
      fov=vertical?63:49;
    }else{
      focus.y+=(form?.lift ?? 1.26)+mobility.height-.36*pose.low-.48*pose.prone;let d=max(range,marineRange(form,camera.aspect));
      const dx=-sin(yaw)*cos(pitch),dz=-cos(yaw)*cos(pitch);
      for(let t=.4;t<d;t+=.18){
        const x=p.x+t*dx,z=p.z+t*dz,y=palace.floorAt(x,z);
        if(y!=null&&!palace.walkable(x,z)&&focus.y+t*sin(pitch)<y+3.1){d=max(1.1,t-.22);break}
      }
      goal.set(p.x+dx*d,max(p.y+.24,focus.y+sin(pitch)*d),p.z+dz*d);
    }
    scope+=(Number(weapons.aiming&&interactive())-scope)*(1-exp(-13*dt));
    if(scope>.001){
      if(phase==='fight'){
        temp.copy(opponent.position);temp.y+=1.14;
        focus.lerp(temp,scope);
      }else if(phase==='walk'){
        goal.x+=cos(yaw)*.56*scope;focus.x+=cos(yaw)*.56*scope;
        goal.z-=sin(yaw)*.56*scope;focus.z-=sin(yaw)*.56*scope;
      }
      fov=lerp(fov,gear.kind==='sniper'?18:34,scope);
    }
    // Looking down from 10 km, a first-person near plane would quantize
    // lake and shore to depth slices tens of metres thick. The telescope
    // is clear of the island, so use the available depth precision.
    camera.near=phase==='overlook'?36:.095;
    if(phase==='overlook'&&landscape!=='all')camera.up.set(northX,0,northZ);
    camera.position.copy(goal);camera.lookAt(focus);camera.fov=fov;
    camera.up.set(0,1,0);
    if(blend<1){
      blend=min(1,blend+dt*(phase==='talk'?2.3:2.9));
      const a=1-smoothstep(blend,0,1);
      camera.position.lerp(from,a);camera.quaternion.slerp(rot,a);camera.fov=lerp(camera.fov,fromFov,a);
    }
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
  }
  function plaques(){
    if(overlay||phase!=='walk')return;
    let minDist=16;
    const labels=[];
    near='';
    for(const [id,m] of masters){
      const d=m.home.distanceToSquared(player.position);
      if(d<minDist){near=id;minDist=d}
      temp.copy(m.home);temp.y+=2.68;temp.project(camera);
      const x=(temp.x+1)*innerWidth*.5,y=(1-temp.y)*innerHeight*.5;
      const show=d<36*36&&temp.z<1&&temp.z>0&&x>50&&x<innerWidth-50&&y>100&&y<innerHeight-138;
      if(show)labels.push({id,x,y,d});else hud.tag(id,0,0,false);
    }
    labels.sort((a,b)=>a.d-b.d);
    for(let i=0;i<labels.length;i++){
      const a=labels[i];
      let show=true;
      for(let j=0;j<i;j++){
        const b=labels[j];
        if(b.show&&Math.abs(a.x-b.x)<98&&Math.abs(a.y-b.y)<37){show=false;break}
      }
      a.show=show;hud.tag(a.id,a.x,a.y,show);
    }
  }
  function battleHud(){
    hud.battle(combat.status,weapons.staffEquipped?'普攻':weapons.ranged?gear.specs[gear.kind].action:gear.form?.action||'攻击',
      weapons.usesGear?gear.cooldown:combat.status.attackCd,weapons.staffEquipped?weapons.staffCharge:null,!!gear.form?.basic);
  }
  function clearSkillInput(){
    input.side=input.forward=0;
    input.run=input.sprint=input.attack=input.trigger=input.cast=input.dodge=false;
    if(phase==='walk')vx=vz=player.speed=0;
    combat.clearInput();
    if(phase==='fight'&&!overlay)battleHud();
  }
  function update(dt,t){
    const x=sin(yaw)*input.forward-cos(yaw)*input.side;
    const z=cos(yaw)*input.forward+sin(yaw)*input.side;
    const impact=interactive()&&mobility.update(dt,phase==='walk'?input.sprint:input.dodge||combat.status.dodging);
    if(phase==='walk'&&!overlay)move(dt,x,z);
    if(phase==='fight'&&!overlay){
      const pace=postureSpeed(mobility.pose);
      combat.update(dt,{x:x*pace,z:z*pace,gearAttack:weapons.usesGear,
        attack:input.attack||input.trigger,cast:input.cast,dodge:input.dodge});
      if(phase==='fight')battleHud();
    }
    if(overlay&&(phase==='fight'||phase==='walk'))return;
    visitor(dt,t,impact);lens(dt,t);plaques();
    people.update(t,phase==='walk' ? 'sky' : null,phase==='walk' ? player.position : null,yaw);
    if(interactive()){
      hud.posture(mobility.stance, mobility.airborne);
      if(phase==='fight'){temp.copy(opponent.position);temp.y+=1.06;temp.project(camera)}
      hud.loadout(weapons.status,phase==='fight',temp);
    }
  }
  return {
    warm,stand,done,update,action,hotkey,drag,magnify,clearSkillInput,
    formAction(id) {
      if (!interactive() || (phase==='fight' && combat.status.phase!=='fight')) return false;
      return weapons.formAction(id,yaw);
    },
    staffTrigger(source,down,cancelled){return weapons.staffTrigger(source,down,cancelled||!interactive())},
    cancelStaffInput:weapons.cancelStaffInput,
    castPalm:hero.castPalm, people,
    get skillModel(){return hero.group;},
    selectAvatar(id, animal) { hero.appearance.select(id); hero.appearance.transform(animal); },
    forEachSkillEnemy(visit) {
      if (overlay || phase !== 'fight' || combat.status.phase !== 'fight') return;
      visit({id:opponent,p:opponent.position,get hp(){return combat.status.enemyHp;},
        hurt:(_,damage)=>({hit:combat.strike(damage,true,'#ace1ff')}),
      });
    },
    lightningTarget(from, damage, excluded, range = Infinity) {
      if (overlay || phase !== 'fight' || combat.status.phase !== 'fight') return null;
      const distance = stormDistanceSquared(opponent.position,from);
      if (distance > range ** 2 || excluded?.has(opponent)) return null;
      return {
        id: opponent, distance,
        strike() {
          const point = opponent.position.clone();
          point.y += 1.1;
          return combat.strike(damage, true, '#ace1ff') ? point : null;
        },
      };
    },
    backdrop(dt,t,near){palace.update(dt,t);if(near)for(const m of masters.values())m.update(dt,t,m.body,camera.position.distanceToSquared(m.group.position))},
    get interactive(){return interactive()},
    get skillContext(){
      if(!overlay&&(phase==='overlook'||phase==='panorama'))return phase;
      return interactive()&&(phase==='walk'||combat.status.phase==='fight')?phase:'';
    },
    get position(){return player.position},get phase(){return phase},get overlay(){return overlay},
    get footsteps(){return hero.stepCount},
    get status(){return {phase,overlay,selected,near,landscape:phase==='overlook'?landscape:null,position:player.position,opponent:opponent.position,
        stance:mobility.stance,jumping:mobility.airborne,jumpHeight:mobility.height,
        battle:combat.status,gear:weapons.status,skills:readSkySkills(),people:people.status};},
  };
}
