import {watchFocus} from '../../../engine/platform/browser/input.js';
import {claimSurface} from '../../../engine/presentation/scene-surface.js';
import {saves} from '../../../engine/resources/saves.js';
import { createBasketballSimulation } from '../domain/basketball-simulation.js';
import { createBasketballHistory } from '../storage/basketball-history.js';
import { createBasketballCamera } from '../rendering/basketball-camera.js';
import { createBasketballRecorder,createBasketballReplay,basketballHighlights } from '../domain/basketball-replay.js';
import { createBasketballRig } from '../rendering/basketball-rig.js';
import { createCourtVisual } from '../rendering/basketball-visual.js';
import { courtLights } from '../rendering/basketball-lights.js';
import { basketballInput } from '../input/basketball-input.js';
import { createCourtUI } from '../ui/basketball-ui.js';
import { dunkAvailable } from '../domain/basketball-dunk.js';
import { courtToWorld } from '../domain/court-layout.js';

const step=1/120;
const canPlay=g=>g.clipStatus==='ready';
const inPlay=s=>s.phase==='ready'||s.phase==='live';

// One simulation clock and one renderer. Gallery, playback and pause never
// step the players or referee, nor take possession of the village visitor.
export function createBasketball({scene,camera,audio,enter,night}){
  let releaseSurface,screen='',origin,ui,archive,cam,visual,sim,rec,play;
  let reel=[],records=[],goals=[],selection,filter='',returnTo='',galleryFrom='';
  let index=0,acc=0,epoch=0,dirty=false,snap=false,loading=false,paused=false,resumeAfterSeek=false;
  let dims,frameTime=0,near=false;
  const instant={duel:true,practice:false};
  const lights=courtLights(scene);
  const input=basketballInput({screen:()=>screen,escape,action});
  const qa=new URLSearchParams(location.search);
  const isolated=qa.has('world')&&qa.has('inspect');
  const flags='guanshan-court-replays-v1';
  const invalidate=()=>{dirty=true;dims=null};
  const clear=()=>{input.clear();acc=0};
  const goto=view=>{screen=view;epoch++;loading=false;invalidate();frameTime=0};
  function keepRoute(){
    if(location.hash!=='#basketball')history.replaceState(null,'',location.pathname+location.search+'#basketball');
  }
  function open(previous){
    if(screen)return;
    if(!ui){
      ui=createCourtUI({action,seek,silent:()=>audio.silent});
      input.connect(ui.root);
      archive=createBasketballHistory({name:isolated?'guanshan-court-browser-v1':undefined,onChange:ui.storeStatus});
      ui.storeStatus(archive.status);
      if(!isolated){
        const saved=saves.load(flags);
        for(const mode of ['practice','duel'])if(typeof saved?.[mode]==='boolean')instant[mode]=saved[mode];
      }
    }
    origin=enter(previous);
    cam=createBasketballCamera(camera);
    releaseSurface=claimSurface('playing-ball');
    keepRoute();menu();
  }
  function endMatch(){
    clear();audio.clearCourt();
    if(sim){
      sim.close();
      for(const rig of Object.values(sim.rigs))rig.dispose();
      rec.clear();
    }
    sim=rec=play=selection=null;
    paused=false;reel=[];goals=[];records=[];
    visual?.render(null);
  }
  function menu(){
    endMatch();goto('menu');snap=true;
    ui.menu();audio.pause(true);
  }
  function leave(){
    if(!screen)return;
    endMatch();goto('');
    cam.reset();visual?.dispose();visual=cam=null;lights.dispose();
    ui.hide();
    releaseSurface();
    const restore=origin;origin=null;
    restore();
    audio.pause(false);
  }
  function begin(mode){
    endMatch();
    const rigs={player:createBasketballRig('player')};
    if(mode==='duel')rigs.ai=createBasketballRig('ai');
    sim=createBasketballSimulation({mode,rigs,history:archive});
    rec=createBasketballRecorder();
    rec.record(sim.frame);
    visual??=createCourtVisual(scene);
    snap=screen!=='menu';
    live();
  }
  function live(){
    goto('live');clear();play=null;
    ui.begin(sim.state);ui.hud(sim);
    audio.pause(false);
  }
  function pause(){
    clear();
    sim.cancelInput();
    goto('pause');
    audio.pause(true);
    const s=sim.state;
    ui.pause(s,instant[s.mode],inPlay(s)&&!sim.players.player.shot);
  }
  function result(){
    clear();audio.pause(true);goto('result');
    sim.close();ui.result(sim.state);
  }
  function advance(){
    if(!sim?.state.awaitingNext||!sim.next())return;
    play=null;snap=true;clear();
    if(sim.state.phase==='result')return result();
    rec.record(sim.frame);
    if(screen!=='live')live();
  }
  function nextPossession(){
    const s=sim.state;
    if(instant[s.mode]&&s.lastResult?.reason==='scored'){
      const clip=rec.getClip(s.matchId,s.lastResult.shotId);
      if(clip&&startReplay(clip,true))return;
    }
    advance();
  }
  function startReplay(clip,auto){
    const decoded=createBasketballReplay(clip,{instant:auto});
    if(!decoded)return false;
    if(!auto&&screen==='replay'&&play?.speed===.5)decoded.setSpeed(.5);
    clear();audio.clearCourt();audio.pause(true);
    visual??=createCourtVisual(scene);
    goto('replay');play=decoded;paused=resumeAfterSeek=false;snap=true;
    ui.clip(play,auto?0:index,auto?1:reel.length,auto?sim.state.goals.at(-1):reel[index]);
    return true;
  }
  function showOutside(view){
    switch(view){
      case 'pause':return pause();
      case 'result':return result();
      case 'reel':goto('reel');return showGoals();
      case 'history':goto('history');return ui.records(records);
      default:return menu();
    }
  }
  function stopReplay(){
    if(!play)return;
    const auto=play.instant;
    play=null;paused=false;snap=true;
    if(auto)return advance();
    showOutside(returnTo);
  }
  function seek(value){
    if(!play||play.instant)return;
    play.seek(value);dirty=true;
    ui.progress(play,paused);
  }
  async function displayClip(start,direction=1){
    const check=++epoch;
    loading=true;
    for(let i=start;i>=0&&i<reel.length;i+=direction){
      const g=reel[i];
      const c=rec?.getClip(g.matchId,g.shotId)||await archive.getClip(g.matchId,g.shotId);
      if(check!==epoch)return;
      if(c){
        index=i;
        if(startReplay(c,false))return;
      }
      g.clipStatus='missing';
    }
    loading=false;
    if(screen==='replay')stopReplay();
    if(screen==='reel')showGoals();
    ui.announce('片段无法播放，进球记录仍在');
  }
  function watch(which){
    if(loading)return;
    returnTo=screen;
    const source=screen==='result'?sim.state.goals:goals;
    reel=basketballHighlights(source.filter(canPlay),screen==='result'?null:filter);
    const start=which==null?0:reel.indexOf(source[which]);
    if(!reel.length||start<0)return ui.announce('暂无可播放的进球片段');
    displayClip(start);
  }
  async function historyPage(){
    goto('history');ui.records(null);
    const check=epoch,rows=await archive.list();
    if(check!==epoch)return;
    records=rows;ui.storeStatus(archive.status);ui.records(rows);
  }
  function showGoals(){ui.gallery(selection,goals,filter,canPlay)}
  async function gallery(row){
    if(!row)return;
    galleryFrom=screen;filter='';selection=row;goals=[];
    goto('reel');
    if(row===sim?.state){
      goals=row.goals;
      return showGoals();
    }
    const check=epoch;
    ui.gallery(row,null,filter,canPlay);
    const list=await archive.goals(row.matchId);
    if(check!==epoch)return;
    goals=list;showGoals();
  }
  function escape(){
    switch(screen){
      case 'menu':return leave();
      case 'live':return pause();
      case 'replay':return stopReplay();
      case 'reel':return showOutside(galleryFrom);
      case 'help':case 'history':case 'result':return menu();
      case 'pause':return ui.announce('点击“继续比赛”返回球场');
    }
  }
  function action(cmd){
    if(!screen)return;
    if(cmd==='mute'){
      audio.toggle();ui.sound();ui.focus();return;
    }
    if(cmd==='back')return escape();
    if(cmd==='leave')return leave();
    if(cmd==='menu')return menu();
    if(screen==='menu'){
      if(cmd==='duel'||cmd==='practice')return begin(cmd);
      if(cmd==='history')return historyPage();
      if(cmd==='help'){goto('help');ui.help()}
      return;
    }
    if(screen==='history'&&cmd.startsWith('match-'))return gallery(records[+cmd.slice(6)]);
    if(screen==='reel'){
      if(cmd.startsWith('filter-')){filter=cmd.slice(7);showGoals()}
      if(cmd.startsWith('goal-'))return watch(+cmd.slice(5));
      if(cmd==='all')return watch();
    }
    if(screen==='live'&&cmd==='pause')return pause();
    if((screen==='live'||screen==='pause')&&cmd==='reset'){
      if(sim.players.player.shot||!sim.resetPractice())return;
      rec.restartSegment(sim.frame);snap=true;live();
      return;
    }
    if(screen==='pause'||screen==='result'){
      const s=sim.state;
      if(cmd==='again')return begin(s.mode);
      if(cmd==='reel')return gallery(s);
      if(cmd==='all')return watch();
      if(cmd==='resume')return live();
      if(cmd==='auto'){
        instant[s.mode]=!instant[s.mode];
        ui.setAuto(instant[s.mode]);
        if(!isolated)saves.save(flags,instant);
      }
      if(cmd==='finish'&&sim.finishPractice()){
        if(s.phase==='result')result();
        else live();
      }
      return;
    }
    if(screen!=='replay'||!play)return;
    if(cmd==='end-replay')return stopReplay();
    if(play.instant)return;
    if(cmd==='toggle'){
      if(play.ended){play.seek(0);paused=false}
      else paused=!paused;
    }
    if(cmd==='scrub'){resumeAfterSeek=!paused;paused=true}
    if(cmd==='seeked'){paused=!resumeAfterSeek;resumeAfterSeek=false}
    if(cmd==='speed')play.setSpeed(play.speed===1?.5:1);
    if(cmd==='previous'&&index>0)return displayClip(index-1,-1);
    if(cmd==='next'&&index+1<reel.length)return displayClip(index+1);
    ui.progress(play,paused);
    dirty=true;
  }
  function freeze(){
    if(screen==='live')pause();
    else if(screen==='replay'&&play){
      paused=true;resumeAfterSeek=false;
      if(play.instant){
        // A hidden tab cannot finish a replay and start the other player's turn.
        advance();if(screen==='live')pause();
      }else ui.progress(play,true);
    }
  }
  watchFocus(freeze,hidden=>{
    if(hidden)freeze();
    else if(screen)invalidate();
  });
  function stepLive(dt){
    acc+=dt;
    while(acc+1e-9>=step&&screen==='live'){
      const events=sim.step(input.sample());
      acc-=step;
      const clip=rec.record(sim.frame);
      if(clip)archive.saveClip(clip);
      for(const event of events)audio.court(event,sim.ball);
      if(sim.state.awaitingNext){nextPossession();break}
    }
    if(screen==='live')ui.hud(sim);
  }
  function stepReplay(dt){
    if(!paused&&!loading)play.update(dt);
    if(!paused&&play.ended&&!loading){
      if(play.instant)return stopReplay();
      if(index+1<reel.length)return displayClip(index+1);
      paused=true;
    }
    ui.progress(play,paused);
  }
  let crowdTime=0,crowdStep=0;
  function update(now){
    const dt=frameTime?Math.min(.19,Math.max(0,(now-frameTime)/1000)):0;
    frameTime=now;
    // The background walkers keep their own menu clock. Never advance a
    // match, replay or a village cooldown while the menu is open.
    const menu=screen==='menu',run=screen==='live';
    crowdTime=menu?crowdTime+dt:0;
    if(!dirty&&!run&&(screen!=='replay'||paused||loading)&&crowdTime<1/18)return -1;
    crowdStep=menu?crowdTime:run?dt:0;
    crowdTime=0;
    if(run)stepLive(dt);
    else if(screen==='replay')stepReplay(dt);
    const frame=play?.frame||rec?.interpolate(Math.max(0,acc/step));
    const view=play?'replay':frame?'live':'menu';
    visual?.render(frame);
    dims??=ui.insets(view);
    cam.update(frame,dt,{view,snap,width:innerWidth,height:innerHeight,insets:dims,night:night()});
    snap=dirty=false;
    return run?dt:0;
  }
  const arr=p=>p?[p.x,p.y,p.z].map(v=>+v.toFixed(4)):null;
  function status(){
    if(!screen)return {active:false,near};
    const s=sim?.state,p=sim?.players.player,b=sim?.ball;
    return {active:true,screen,mode:s?.mode,phase:s?.phase,tick:s?.tick,attacker:s?.attacker,
      score:s?.score,attempts:s?.attempts,goals:s?.goals.length,possessions:s?.possessionNo,
      H:p?.shot?.H??(p?.shot?s.tick-p.shot.pressTick:s?.lastShot?.H),last:s?.lastResult?.reason,
      ball:b?.phase,shot:cam.shot,storage:archive.status,replay:play&&{auto:play.instant,
        time:+play.time.toFixed(3),duration:play.duration,speed:play.speed,paused,index,count:reel.length},
      player:arr(p?.root),velocity:arr(p?.velocity),ai:arr(sim?.players.ai?.root),point:arr(b?.p),
      net:b?.net,catchTick:b?.catchTick,catchPoint:arr(b?.catchPoint),matchId:s?.matchId,
      guard:p?.guard,jump:p?.jump,stance:p?.stance,steal:p?.stealTick,steals:s?.steals,blocks:s?.blocks,
      dunkReady:!!(p?.hasBall&&!p.shot&&s.phase==='live'&&dunkAvailable(p)),
      shotKind:p?.shot?.kind??s?.lastShot?.kind,action:sim?.frame.poses.player?.phase,
      charge:p?.shot?.pressTick,clips:rec?.clips.length,
      events:sim?.frame.events.map(e=>e.type),error:rec?.error||null};
  }
  return {open,keepRoute,update,invalidate,get status(){return status()},get active(){return !!screen},
    get crowdStep(){return crowdStep},
    get skillContext(){return screen==='live'&&sim?'court':''},
    get skillStage(){return {scene,camera,origin:courtToWorld(sim.players.player.root),lift:1.25,range:6}},
    clearSkillInput(){input.clear();frameTime=0},
    illuminate(){lights.update(night())},
    set near(value){near=value}};
}
