import {station,berths} from '../../../world/ocean/domain/berths.js';
import {TAU,clamp} from '../../../world/ocean/domain/geography.js';
export const ships=berths.map(v=>v.name);
const loadouts=[
 [['歼-15T · 01号机','轰炸','海陆',42],['歼-15T · 02号机','轰炸','海陆',42],['歼-35 · 03号机','护航','',0],['歼-15DT · 04号机','电子支援','',0],['空警-600 · 05号机','预警','',0]],
 [['反舰发射器 A','反舰','海',30],['反舰发射器 B','反舰','海',30],['防空发射器 01','防空','空',40],['对地发射器 01','对地','陆',40],['反潜发射器 01','反潜','潜',40]],
 [['反潜发射器 01','反潜','潜',40],['防空发射器 01','防空','空',40],['反舰发射器 01','反舰','海',30]],
 [['鱼雷管 01','鱼雷','海潜',38],['鱼雷管 02','鱼雷','海潜',38]],
 [['补给站 01','补给','',0]],[['扫雷装置 01','探雷排雷','',0],['布雷装置 01','布设水雷','',0]]
];
export {station};
export function fleetGame(rng=Math.random){
  const f={ship:0,systems:loadouts.map(group=>group.map(([name,action,kinds,power])=>({name,action,kinds,power}))),
    vessels:berths.map(v=>({get x(){return v.x},get z(){return v.z},name:v.name}))};
  const selected=()=>f.systems[f.ship][f.device];
  const allowed=i=>!!(selected()?.left&&f.contacts[i]?.life>0&&selected().kinds.includes(f.contacts[i].kind));
  function cancel(){f.device=f.target=-1}
  function stop(){f.active=false;f.mission=null;cancel();f.message='已停火，待执行指令已取消。'}
  function reset(){
    stop();f.hp=100;f.mine=0;f.shield=0;f.hazard=2;
    f.centre={x:berths[0].x,z:berths[0].z};
    f.contacts=['敌舰 01','敌舰 02','敌舰 03','敌机 04','岛上靶标 05','敌潜艇 06'].map((name,i)=>{
      const a=i*TAU/6+rng()*.35,r=480+rng()*360;
      return {name,kind:'海海海空陆潜'[i],x:f.centre.x+Math.sin(a)*r,z:f.centre.z+Math.cos(a)*r,life:100};
    });
    for(const group of f.systems)for(const d of group)d.left=3;
    f.message='可先选设备和目标，进入战斗后手动确认。';
  }
  function command(key,i,options){
    if(key==='stop')return stop();
    if(key==='reset')return reset();
    if(key==='unfollow'&&f.mission){f.mission.follow=false;return}
    if(f.mission)return;
    if(key==='start'){
      if(!f.hp||!f.contacts.some(v=>v.life))reset();
      f.active=true;f.message='交战中 · 选择设备后点雷达或目标列表。';
    }
    if(key==='ship'&&f.systems[i]){cancel();f.ship=i}
    if(key==='cancel')cancel();
    if(key==='device'&&f.systems[f.ship][i]?.left){f.device=i;f.target=-1}
    if(key==='target'&&allowed(i))f.target=i;
    const d=selected();
    if(key!=='send'||!f.active||!d?.left||(d.kinds&&!allowed(f.target)))return;
    d.left--;
    const enemy=f.contacts[f.target];
    const follow=!!enemy&&options?.follow===true;
    f.mission={unit:f.ship,device:f.device,d,enemy,time:0,duration:f.ship===0?6:2.2,hit:false,follow};
    f.message=d.name+' → '+(enemy?.name||d.action)+' · 执行中';cancel();
  }
  function step(dt){
    const m=f.mission;if(!f.active||!m)return;
    // Re-time presentation only while watching. Exiting resumes normal timing.
    m.time+=dt*(m.follow?m.duration/10:1);const u=m.time/m.duration;
    if(!m.hit&&u>=.56){
      m.hit=true;
      const {enemy,d,unit}=m;
      if(enemy){
        const mined=f.mine&&enemy.kind==='海';
        enemy.life=clamp(enemy.life-d.power-(mined?15:0),0,100);
        if(mined)f.mine--;
        f.message=d.name+' → '+enemy.name+(enemy.life?' 剩余 '+enemy.life+'%':' 已清除');
      }else{
        if(unit===0)f.shield=2;
        if(unit===4)f.hp=Math.min(100,f.hp+25);
        if(unit===5){if(m.device===0)f.hazard=0;else f.mine++}
        f.message=d.action+'完成';
      }
    }
    if(u>=1){
      if(m.enemy&&f.contacts.some(v=>v.life)){
        const loss=f.shield?0:8+(f.hazard?3:0);
        if(f.shield)f.shield--;else if(f.hazard)f.hazard--;
        f.hp=Math.max(0,f.hp-loss);f.message+=loss?' · 敌方还击 -'+loss+'%':' · 护航拦截';
      }
      f.mission=null;
      if(!f.hp||!f.contacts.some(v=>v.life)){stop();f.message=f.hp?'目标已全部清除。':'舰队撤离。'}
    }
  }
  reset();return Object.assign(f,{command,step,selected,allowed});
}
