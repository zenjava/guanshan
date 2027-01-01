import {PerspectiveCamera,Scene} from 'three';
import {droneShow} from '../src/features/fireworks/application/drone-show.js';
import {createCourtPresence} from '../src/features/basketball/application/court-presence.js';
import {courtToWorld} from '../src/features/basketball/domain/court-layout.js';
import {makeHud} from '../src/features/equipment/ui/equipment-hud.js';
import {Body,Box,SAPBroadphase,Sphere,Vec3,World} from 'cannon-es';
import {configureLeafContacts,LeafBroadphase} from '../src/features/player/application/leaf-broadphase.js';
import {createClimate} from '../src/world/weather/application/physics.js';
import {navigationPanel} from '../src/features/atlas/ui/navigation-panel.js';
import {createSpellDock} from '../src/features/skills/ui/spell-dock.js';
import {checkController} from '../tools/technical-layers.cjs';

export function framePathChecks(equal){
  return {
    '无人机演出切换远近镜头，复用位置缓冲并释放模型'(){
      const scene=new Scene(),camera=new PerspectiveCamera(52,1.6,.1,1000);
      const show=droneShow(scene,camera);
      try{
        show.move(2);
        const lights=scene.children[0].geometry;
        equal(lights.instanceCount,show.count);
        const data=lights.getAttribute('craft').data;
        equal(data.array.every(Number.isFinite),true);
        camera.fov=26;camera.updateProjectionMatrix();show.pulse(1,2);show.move(2.1);
        equal(scene.children.length,2);
        equal(data===scene.children[1].geometry.getAttribute('craft').data,true);
        camera.fov=52;camera.updateProjectionMatrix();show.move(3);
        equal(scene.children[1].visible,false);
      }finally{show.dispose()}
      equal(scene.children.length,0);
    },
    '篮球场进出只在接近状态改变时更新邀请'(){
      const walker={position:courtToWorld(0,0,0)},invites=[],game={};
      const court=createCourtPresence(on=>invites.push(on),game,walker,{},()=>false);
      court.update();court.update();equal(game.near,true);
      walker.airborne=true;court.update();court.hide();
      equal(invites,[true,false]);equal(game.near,false);
    },
    '装备面板显示、命中反馈与目的地绑定'(){
      const main=document.createElement('main');document.body.append(main);
      try{
        const hud=makeHud();
        hud.show(true);hud.showHit(true);hud.message('命中');hud.wait(true);
        equal([hud.root.hidden,hud.feedback.textContent,hud.impact.hasAttribute('hidden'),hud.fire.dataset.wait],[false,'命中',false,'true']);
        equal([hud.arena.id,hud.birds.id,hud.traditional.id],['gear-arena','gear-birds','gear-traditional']);
        hud.message();hud.showHit(false);hud.show(false);
        equal([hud.root.hidden,hud.feedback.hidden,hud.impact.hasAttribute('hidden')],[true,true,true]);
      }finally{main.remove()}
    },
    '玩法装配层拒绝直接查找和构建 DOM'(){
      for(const expr of ['document.querySelector("main")','window.document.body','panel.innerHTML = ""','node.querySelectorAll("b")','view.hidden=false','msg.textContent=text']){
        let rejected=false;
        try{checkController('src/features/player/application/walker.js',expr)}catch{rejected=true}
        equal(rejected,true);
      }
      checkController('src/features/player/ui/panel.js','document.createElement("button")');
    },
    '落叶接触对与 Cannon 基准顺序一致，涵盖移除与重入'(){
      const world=new World();
      const original=new SAPBroadphase(world),optimized=new LeafBroadphase(world);

      const add=(group,x,radius)=>{
        const body=new Body({mass:group===2?1:0,position:new Vec3(x,0,0),
          shape:group===1?new Box(new Vec3(radius,.2,.4)):new Sphere(radius),
          collisionFilterGroup:group,collisionFilterMask:group===2?5:2});
        world.addBody(body);
        return body;
      };
      const pairs=phase=>{
        const a=[],b=[];
        phase.dirty=true;
        phase.collisionPairs(world,a,b);
        return a.map((body,i)=>[body.id,b[i].id]);
      };
      const leaf=add(2,0,.04);
      add(2,.11,.04).position.y=.17;
      add(4,.2,.23);add(1,-.34,.35);add(1,.5,.1);
      for(let i=0;i<20;i++)add(i%3===0?2:1,i*.1,.12);
      for(const x of [0,1.15,-.5]){
        leaf.position.x=x;leaf.aabbNeedsUpdate=true;
        const baseline=pairs(original);
        equal(baseline.length>0,true);equal(pairs(optimized),baseline);
      }
      world.removeBody(leaf);equal(pairs(optimized),pairs(original));
      world.addBody(leaf);equal(pairs(optimized),pairs(original));
    },
    '落叶稀疏接触缓存保持碰撞结果和连续接触事件'(){
      function trajectory(sparse){
        const world=new World({gravity:new Vec3(0,-9.81,0)});
        if(sparse)configureLeafContacts(world);
        const floor=new Body({shape:new Box(new Vec3(2,.2,2)),collisionFilterGroup:1,collisionFilterMask:2});
        const leaf=new Body({position:new Vec3(0,.36,0),mass:.02,shape:new Sphere(.13),
          collisionFilterGroup:2,collisionFilterMask:5});
        world.addBody(floor);world.addBody(leaf);
        const events=[], heights=[];
        leaf.addEventListener('collide',()=>events.push(world.stepnumber));
        for(let i=0;i<36;i++){
          world.step(1/60);
          heights.push(leaf.position.y);
        }
        equal(events.length>0,true);
        return [events, heights];
      }
      equal(trajectory(true),trajectory(false));
    },
    '晴天水膜跳过空场后仍能响应水滴、雨水、重置与风向变化'(){
      const climate=createClimate();
      climate.initialize(()=>0);
      const {field,state}=climate;
      field.resetWater();
      const dryRevision=field.flowRevision;
      field.update(1/12);
      equal(field.flowRevision,dryRevision);
      equal(field.balance.stored,0);
      field.ripple(.5,.5,.8);field.update(1/12);
      equal(field.flowRevision>dryRevision,true);
      equal(field.moisture.some((v,i)=>i%4===2&&v>0),true);
      state.rainRate=20;field.update(1/12);
      equal(field.balance.stored>0,true);
      state.rainRate=0;field.resetWater();
      field.update(1/12);
      equal([state.wet,state.runoff,field.balance.stored],[0,0,0]);
      state.wind=0;field.update(1/12);
      equal(field.U.some(Boolean)||field.V.some(Boolean),false);
      state.wind=2;state.vx=0;state.vz=2;state.cosWind=0;state.sinWind=1;
      field.update(1/12);
      equal(field.V.some(v=>v>0)&&field.U.every(Number.isFinite),true);
    },
    '山河图提示重复更新无 DOM 写入，退出可恢复同名提示'(){
      const main=document.createElement('main');
      main.innerHTML='<button id="atlas-near" hidden></button><button id="atlas-open"></button>';
      document.body.append(main);
      try{
        const panel=navigationPanel(()=>{},()=>{});
        const prompt=main.firstChild;
        panel.hint('进岩洞');
        const observer=new MutationObserver(()=>{});
        observer.observe(prompt,{childList:true,attributes:true});
        panel.hint('进岩洞');equal(observer.takeRecords().length,0);
        observer.disconnect();
        panel.occupy();equal([main.inert,prompt.hidden],[true,true]);
        panel.release();panel.hint('进岩洞');
        equal([main.inert,prompt.hidden],[false,false]);
      }finally{main.remove()}
    },
    '技能栏跨场景定位、独立冷却、重新施放和隐藏'(){
      const gear=document.createElement('section');gear.id='gear-dock';document.body.append(gear);
      const casts=[];
      const dock=createSpellDock({open(){},cast:id=>casts.push(id),castBlade(){},invoke(){}});
      let time=1.1;
      const state={
        avatar:'default',gear:'none',primary:'rulai',actions:[],
        skills:[{id:'rulai',name:'如来神掌',color:'#fff'},{id:'xianglong',name:'降龙十八掌',color:'#fc0'}],
        remaining:id=>id==='rulai'?time:0,timers:{cooldown:[0,0,0],freeze:0},
      };
      const panel=document.getElementById('spell-dock');
      const current=()=>panel.querySelector('[data-skill-cast]');
      try{
        dock.draw('hunt',state);
        // The shared dock is now placed against each scene's obstacles. It
        // must not be clipped or hidden by the travelling equipment drawer.
        equal([panel.parentNode===document.body,panel.dataset.where,gear.contains(panel)], [true,'hunt',false]);
        equal([current().disabled,current().querySelector('output').textContent],[true,'1.1']);
        equal(current().getAttribute('aria-label').includes('1.1 秒'),true);
        current().click();
        panel.querySelector('[data-spell-id="xianglong"]').click();
        equal(casts,['xianglong']);
        time=0;
        dock.draw('walk',state);
        equal([panel.parentNode===document.body,panel.dataset.where,current().disabled],[true,'walk',false]);
        equal(panel.querySelectorAll('[data-spell-id]').length,2);
        current().click();
        equal(casts,['xianglong','rulai']);
        dock.draw('');equal(panel.hidden,true);
      }finally{dock.draw('');panel.remove();gear.remove()}
    }
  };
}
