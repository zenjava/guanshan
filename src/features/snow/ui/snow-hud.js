import {boardName,stations,altitudes,gates,sectionName,conditions,metres,displayTime} from '../application/snow-course.js';
import {chuteProfile as chute} from '../domain/snow-route.js';
import {rideTypes} from '../../rides/application/rides-drive.js';
import {drawTrailMap} from './snow-map.js';
import {snowStyle} from './snow-style.js';
import {lookouts} from '../domain/snow-lookout.js';
import {habits} from '../rendering/snow-crystal.js';

const icons={
  map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16',
  pause:'M8 5v14m8-14v14',
  exit:'M11 4H4v16h7m-2-8h12m-4-4 4 4-4 4',
  close:'M5 5l14 14M19 5 5 19',
  view:'M9 5h6l2 3h4v11H3V8h4zM15.3 13.2a3.3 3.3 0 1 1-6.6 0 3.3 3.3 0 1 1 6.6 0',
  clear:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  snow:'M6 14a4 4 0 0 1 0-8 6.1 6.1 0 0 1 11.6 2 3.1 3.1 0 0 1 1 6M7 18h.25m4.75-3h.25M17 18h.25M12 21h.25',
  storm:'M2 8h11a3 3 0 1 0-3-3M4 12h15a2.4 2.4 0 1 0-2.4-2.4M2 16h10a2.5 2.5 0 1 1-2.5 2.5M18 18h3',
  ski:'M2 19Q6 22 9 17L16 3M6 18l7-15M12 21q4 1 6-4l4-13m-8 14 5-14',
  snowboard:'M6 21Q2 20 3.5 16L14 4Q18 0 21 5Q22 7 20 9L10 20Q8 22 6 21ZM8 12l5 4m-1-8 5 4',
  arrow:'M3 12h17m-6-6 6 6-6 6',
  mountain:'M1 19 9 5l4 7 3-5 7 12H1ZM6 11l3 1 2-2m2 2 2 4',
  sound:'M4 9h4l5-5v16l-5-5H4zM16 9q3 3 0 6m2.5-9q6 6 0 12',
  mute:'M4 9h4l5-5v16l-5-5H4zM17 10l5 5m0-5-5 5',
  lift:'M2 7l20-5M12 5v4M6 9h12l3 6-1 5H4l-1-5zM4 15h16M12 9v6',
  pin:'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0ZM14.4 10a2.4 2.4 0 1 1-4.8 0 2.4 2.4 0 1 1 4.8 0',
  speed:'M3.6 18a9.5 9.5 0 1 1 16.8 0H3.6ZM5.1 7.6l1.6 1.2M12 4.5v2M4 13h1.7M20 13h-1.7M12 15l5.5-7M13 15a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
};
const icon=(key,w=20)=>`<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${key==='pause'?3:1.8}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[key]}"/></svg>`;
const set=(el,value)=>{if(el.textContent!==String(value))el.textContent=value};
const toggle=(el,state)=>{if(el.hidden===state)el.hidden=!state};
const pressed=(el,value)=>el.setAttribute('aria-pressed',String(!!value));
const button=(act,title,label,cls='')=>`<button type="button" data-sn="${act}" title="${title}" class="${cls}" aria-label="${title}">${label}</button>`;
const elevation=n=>Math.round(n).toLocaleString('en-US');
const trigger=`<kbd>W</kbd>`;
const challenge=chute.target+' km/h 挑战';
const chuteName=sectionName(2,{black:true});
const chuteInfo=chuteName+'　'+chute.length+' m　最陡 '+chute.angle+'°　落差 '+chute.drop+' m';
const chuteDistance=s=>Math.max(0,Math.min(1,(s-chute.start)/(chute.end-chute.start)))*chute.length;
// Keep the readout below the target until a qualifying speed is actually reached.
const speedText=v=>(v<chute.target?Math.min(v,chute.target-.1):v).toFixed(1);

export function createSnowHud({run,race,route,env,lift,act,state,training}){
 const map=drawTrailMap(route);
 const root=document.createElement('section');
 root.id='snow';root.tabIndex=-1;root.setAttribute('aria-label','霁雪岭滑雪');
 const style=document.createElement('style');style.textContent=snowStyle;
 document.head.appendChild(style);
 const opt=(act,text,graphic='')=>button(act,text,graphic+text,'sn-opt');
 const peakButton=button('warp-0','回峰顶',icon('mountain')+'回峰顶','sn-lighter sn-back');
 const keyActions=[['A D','转弯'],['W S','前压 / 控速'],['X','刹车'],['Shift','收身'],['空格','蓄力后松开起跳'],['R','回检查点']];
 const vehicleActions=[['A D','横向调整'],['W S','加速 / 控速'],['X','刹车'],['Shift','加速'],['空格','提高飞行高度'],['R','回检查点']];
 root.innerHTML=`
 <div class="sn-field"></div>
 <div class="sn-shade"></div>
 <div class="sn-brand">
  <div class="sn-title">霁雪岭</div>
  <div class="sn-meta">${icon('mountain',19)}<b id="sn-alt"></b><i></i><span id="sn-place"></span></div>
  <div class="sn-course">
   <div id="sn-progress" role="progressbar" aria-valuemin="0"><i></i>${gates.slice(1,-1).map(s=>`<em style="left:${s/46.5}%"></em>`).join('')}</div>
   <span id="sn-remain"></span>
  </div>
 </div>
 <div class="sn-tools">
   ${button('weather','切换天气 C',icon('clear')+'<span>晴天</span>','sn-icon')}
   ${button('map','雪道图 M',icon('map')+'<span>雪道图</span>','sn-icon')}
   ${button('view','切换视角 V',icon('view'),'sn-icon sn-view')}
   ${button('escape','暂停 Esc',icon('pause'),'sn-icon')}
   ${button('exit','返回观山村',icon('exit')+'<span>返回村庄</span>','sn-icon sn-exit')}
 </div>
 <div class="sn-prep sn-bottom">
   <div class="sn-intro">
    <strong id="sn-fast-title" hidden>${icon('speed',22)}${challenge}</strong>
    <span id="sn-start-line"></span><span id="sn-best"></span>
   </div>
   <div class="sn-actions">
    <div class="sn-gear">
      ${opt('ski','双板',icon('ski',23))}${opt('snowboard','单板',icon('snowboard',23))}
      <select id="sn-vehicle" aria-label="雪道载具">
        <option value="">选择载具</option>
        ${Object.entries(rideTypes).map(([id,{name}])=>`<option value="${id}">${name}</option>`).join('')}
      </select>
    </div>
    ${button('start','开始滑降','开始滑降 '+icon('arrow',23),'sn-primary')}
    ${button('sprint',challenge,icon('speed',23)+challenge,'sn-enter-fast')}
    ${peakButton}
    ${button('board','乘坐索道',icon('lift')+'<span></span>','sn-lighter')}
    ${button('again','瞬移至峰顶',icon('pin')+'回峰顶','sn-primary')}
   </div>
   <div class="sn-prep-extra">
    ${button('foot','切换单板前脚','','sn-link')}
    ${button('assist','切换弯道辅助 H','','sn-link')}
    <span class="sn-wide" id="sn-keys">${trigger} 出发　拖动环视</span>
    <span id="sn-fast-tip" hidden><kbd class="sn-wide">Shift</kbd> 收身加速，贴雪计时</span>
   </div>
 </div>
 <div class="sn-views sn-bottom" hidden>
   <div class="sn-intro"><span>拖动环视　滚轮或双指缩放　双击复位</span>
    ${button('crystal-next','换一片雪花','换一片 '+icon('arrow',16),'sn-icon')}
   </div>
   <div class="sn-actions">
    <div class="sn-gear">${Object.entries(lookouts).map(([id,label])=>button('see-'+id,label,label,'sn-opt')).join('')}</div>
    ${button('see-','回到雪道','回到雪道 '+icon('arrow',18),'sn-primary')}
   </div>
 </div>
 <div class="sn-stats">
   <div class="sn-fast-mark" hidden>
    ${icon('speed',16)}<span>≥${chute.target} km/h</span><i></i><b id="sn-streak"></b>
   </div>
   <div class="sn-speed"><b id="sn-speed">0</b><small>km/h</small></div>
   <div class="sn-slope"><span id="sn-slope"></span><i></i><span id="sn-state"></span></div>
 </div>
 <div class="sn-clock">
   <div id="sn-time">00:00.00</div>
   <div id="sn-run-name"></div>
 </div>
 <div class="sn-navigation">
   <svg viewBox="0 0 68 83" aria-hidden="true"><path id="sn-road-casing"/><path id="sn-road"/><path d="M34 56l-7 16 7-4 7 4Z" fill="#ff6533" stroke="white" stroke-width="1.4"/></svg>
   <div><b id="sn-turn"></b><span id="sn-ahead"></span></div>
 </div>
 <div class="sn-key-help">${keyActions.map(([k,t])=>`<span data-key="${k}"><kbd>${k}</kbd><span>${t}</span></span>`).join('')}</div>
 <div class="sn-fork">
  ${button('main','选择主线 1','<kbd>1</kbd> 主线')}
  ${button('detour','选择支线 2','<kbd>2</kbd> <span></span>')}
 </div>
 <div class="sn-touch">
   <div data-control="stick" role="group" aria-label="雪板方向摇杆"><i></i></div>
   <button data-control="tuck">收身</button><button data-control="brake">制动</button>
   <button data-control="jump">跳跃</button>
 </div>
 <div class="sn-float" role="status" hidden></div>
 <div class="sn-charge" hidden><i></i></div>
 <div class="sn-ride sn-bottom">
   <div><b id="sn-ride-name"></b><span id="sn-ride-time"></span></div>
   <div class="sn-rail"><i></i></div>
   ${button('skip','直达下一站','直达下一站 '+icon('arrow'),'sn-primary')}
 </div>
 <div class="sn-summary sn-bottom">
  <div class="sn-end-data"></div>
  <div id="sn-training"></div>
  <div class="sn-fast-result" role="status" hidden>
    <div class="sn-verdict"><strong id="sn-verdict"></strong><span id="sn-duration"></span></div>
    <div><span>极速</span><b><span id="sn-peak"></span> <small>km/h</small></b></div>
    <div><span>最长连续 ≥${chute.target} km/h</span><b><span id="sn-longest"></span> <small>秒</small></b></div>
  </div>
  <div class="sn-actions">
    ${button('board','乘吊椅至林线中站',icon('lift')+'乘吊椅','sn-lighter')}
    ${button('map','查看分段成绩',icon('map')+'分段成绩','sn-lighter')}
    ${peakButton}
    ${button('again','再来一趟','再来一趟 '+icon('arrow'),'sn-primary')}
  </div>
 </div>
 <div class="sn-overlay" hidden>
  <div class="sn-sheet" role="dialog" aria-modal="true" aria-labelledby="sn-heading">
    <div class="sn-head"><h2 id="sn-heading"></h2>${button('resume','关闭',icon('close',22),'sn-dismiss')}</div>
    <div class="sn-map-panel">
      ${map.map}
      <div class="sn-destinations">
        ${button('sprint',challenge,icon('speed',20)+'<b>'+challenge+'</b><span>'+chute.length+' m · '+chute.angle+'°</span>'+icon('arrow',17),'sn-dest sn-map-fast')}
        ${button('see-pines','雪山观景',icon('view')+'<b>雪山观景</b><span>云杉 · 岩群</span>'+icon('arrow',17),'sn-dest')}
        <div class="sn-sub">瞬移到站点</div>
        ${stations.map((v,i)=>button('warp-'+i,'瞬移至'+v,icon('pin',18)+'<b>'+v+'</b><span>'+elevation(altitudes[i])+' m</span>'+icon('arrow',17),'sn-dest')).join('')}
        <div class="sn-sub">选择支线</div>
        ${button('black','岩门陡槽','<i></i><b>岩门陡槽</b><span>少 110 m</span><em></em>','sn-dest sn-option')}
        ${button('blue','松林缓线','<i></i><b>松林缓线</b><span>多 255 m</span><em></em>','sn-dest sn-option')}
        <div id="sn-route-desc"></div>
        <div id="sn-splits"></div>
      </div>
    </div>
    <div class="sn-pause-panel">
     <div class="sn-prefs">
       ${button('assist','切换弯道辅助','','sn-opt')}
       ${button('view','切换视角','','sn-opt')}
       ${button('weather','切换天气','','sn-opt')}
       ${button('mute','切换声音 U','','sn-opt')}
     </div>
     <div class="sn-how">
       ${[...keyActions,['E','到站乘坐索道'],['M','雪道图与瞬移'],['拖动','环视 · 双击回正'],['滚轮','调节镜头距离']].map(([k,t])=>`<span data-key="${k}"><kbd>${k}</kbd><span>${t}</span></span>`).join('')}
     </div>
     <p id="sn-help">开启辅助后会沿选定线路控速过弯。手动转向优先。瞬移或回检查点后，本趟成绩仅作练习。</p>
     <p id="sn-fast-help" hidden>${chuteName}全长 ${chute.length} 米。收身加速，贴雪达到 ${chute.target} km/h 即挑战成功。低于目标速度、腾空或摔倒会中断计时，保留最长一次。挑战成绩单独计算。</p>
    </div>
    <div class="sn-foot">
      ${button('exit','退出雪山','返回村庄','sn-cancel')}
      ${button('reset','回到检查点','回检查点','sn-cancel')}
      ${button('resume','继续','继续 '+icon('arrow'),'sn-primary')}
    </div>
  </div>
 </div>`;
 document.body.appendChild(root);
 const nodes=new Map([...root.querySelectorAll('[id]')].map(el=>[el.id.slice(3),el]));
 const id=s=>nodes.get(s),q=s=>root.querySelector(s),by=(action,inArea='')=>q(inArea+' [data-sn="'+action+'"]');
 const front=q('.sn-prep'),ride=q('.sn-ride'),summary=q('.sn-summary'),hint=q('.sn-float');
 const branch=q('.sn-fork'),charge=q('.sn-charge'),progress=id('progress').firstElementChild;
 const overlay=q('.sn-overlay'),pause=q('.sn-pause-panel'),sheet=q('.sn-map-panel');
 const kb=q('.sn-key-help'),trail=id('road'),outline=id('road-casing');
 const fastMark=q('.sn-fast-mark'),fastResult=q('.sn-fast-result'),standardResult=q('.sn-end-data');
 const restartLabels=root.querySelectorAll('[data-key="R"] span');
 id('vehicle').onchange=e=>{act('vehicle',e.target.value);focus()};
 root.onclick=e=>{
   const b=e.target.closest('button[data-sn]');
   if(b&&!b.disabled){
     act(b.dataset.sn);
     if(e.detail&&!run.panel&&root.isConnected)focus();
   }
   else if(e.target===overlay)act('resume');
 };
 function focus(){
   const target=run.panel?by('resume','.sn-head'):root;
   target.focus({preventScroll:true});
 }
 function setIcon(el,key,text){
   const value=key+text;
   if(el.dataset.current!==value){el.innerHTML=icon(key)+'<span>'+text+'</span>';el.dataset.current=value}
 }
 const weatherButtons=[by('weather','.sn-tools'),by('weather','.sn-prefs')];
 let shownWeather;
 function weatherLabel(){
   const key=env.summonedStorm?'thunderstorm':env.weather;
   if(key===shownWeather)return;
   shownWeather=key;
   for(const button of weatherButtons)setIcon(button,env.summonedStorm?'storm':key,
     env.summonedStorm?'雷暴天气':conditions[key]);
 }
 let lastUpdate=-10;
 function sync(){
   lastUpdate=-10;
   const {phase,station,board,vehicle,foot,plan,panel,assist,sprint=false}=run;
   const ready=phase==='ready',finish=phase==='finish',moving=phase==='slide'||phase==='braking';
   root.dataset.phase=phase;
   root.dataset.run=moving?'on':'off';
   root.dataset.sprint=sprint?'on':'off';
   root.dataset.station=station;
   root.dataset.vehicle=vehicle;
   toggle(front,ready&&!run.lookout);toggle(ride,phase==='ride');toggle(summary,finish);
   toggle(q('.sn-views'),!!run.lookout);toggle(by('see-pines','.sn-map-panel'),ready);
   toggle(by('crystal-next'),run.lookout==='crystal');
   toggle(by('view','.sn-tools'),!run.lookout);toggle(by('escape','.sn-tools'),!run.lookout);
   for(const key of Object.keys(lookouts))pressed(by('see-'+key,'.sn-views'),run.lookout===key);
   toggle(q('.sn-course'),moving);
   toggle(fastMark,false);
   const poweredFlight=vehicle==='dragon'||vehicle==='jet';
   for(const [key,label] of vehicle?vehicleActions:keyActions){
     for(const row of root.querySelectorAll('[data-key="'+key+'"]')){
       toggle(row,key!=='空格'||!vehicle||poweredFlight);
       set(row.lastElementChild,label);
     }
   }
   set(q('[data-control="tuck"]'),vehicle?'加速':'收身');
   const jump=q('[data-control="jump"]');
   toggle(jump,!vehicle||poweredFlight);set(jump,vehicle?'升高':'跳跃');
   for(const label of restartLabels)set(label,sprint?'重新挑战':'回检查点');
   const total=metres(4650,plan);
   id('progress').setAttribute('aria-label',sprint?challenge+'进度':'滑降进度');
   id('progress').setAttribute('aria-valuemax',sprint?chute.length:total);
   if(ready){
     toggle(q('.sn-gear'),station!==2);
     toggle(by('start','.sn-prep'),station<2);toggle(by('again','.sn-prep'),station===2);
     toggle(by('sprint','.sn-prep'),station===0&&!sprint);
     toggle(by('warp-0','.sn-prep'),sprint);
     toggle(by('board','.sn-prep'),station>0&&!sprint);
     set(by('board','.sn-prep').lastElementChild,station===2?'乘吊椅':'乘吊厢');
     pressed(by('ski'),!vehicle&&board==='ski');pressed(by('snowboard'),!vehicle&&board==='snowboard');
     toggle(id('vehicle'),!sprint&&station<2);id('vehicle').value=vehicle;
     toggle(by('foot'),!vehicle&&board==='snowboard'&&station!==2);set(by('foot'),(foot===1?'左':'右')+'脚在前 ⇄');
     toggle(by('assist','.sn-prep'),!vehicle);
     set(by('assist','.sn-prep'),'弯道辅助 '+(assist?'开':'关'));pressed(by('assist','.sn-prep'),assist);
     toggle(q('.sn-prep-extra'),station!==2);
     toggle(id('keys'),!sprint);toggle(id('fast-tip'),sprint);toggle(id('fast-title'),sprint);
     const km=(Math.round((total-metres(state.s,plan))/10)/100).toFixed(2);
     set(id('start-line'),sprint?chuteInfo:station===2?'山谷站  →  林线中站':(station===1?'下半程练习':run.practice?'练习滑降':plan.black||plan.blue?'自选路线':'全程滑降')+'　'+km+' km　落差 '+elevation(altitudes[station]-altitudes[2])+' m');
     set(id('best'),!vehicle&&!sprint&&station===0&&run.best?'最佳 '+displayTime(run.best):'');
   }
   if(finish){
     toggle(by('board','.sn-summary'),!sprint);toggle(by('map','.sn-summary'),!sprint);
     toggle(by('warp-0','.sn-summary'),sprint);
     toggle(standardResult,!sprint);toggle(fastResult,sprint);
     toggle(id('training'),!sprint&&!vehicle);
     set(id('training'),'通过 '+training.cleared+' 道旗门　最佳连过 '+training.best+' 道　雪包腾空 '+training.air+' 次');
     if(sprint){
       const {peak,longest}=race.chute;
       fastResult.classList.toggle('sn-met',longest>0);
       set(id('verdict'),longest>0?'挑战成功':'未达 '+chute.target+' km/h');
       set(id('duration'),'用时 '+displayTime(race.time));
       set(id('peak'),speedText(peak));set(id('longest'),longest.toFixed(2));
     }else{
       standardResult.innerHTML=`<span>${race.practice?'练习完成':race.newRecord?'个人最佳':'顺利冲线'}</span><b>${displayTime(race.time)}</b><span>极速 ${Math.round(race.maxSpeed*3.6)} km/h</span>`;
     }
   }
   by('skip').disabled=run.skip;
   by('skip').title=run.skip?'正在进站，请稍候':'直达下一站';
   weatherLabel();
   const open=!!panel,planMap=panel==='map';
   toggle(overlay,open);toggle(sheet,planMap);toggle(pause,!planMap);
   for(const el of root.children)if(el!==overlay)el.inert=open;
   if(open){
     set(id('heading'),planMap?'霁雪岭 · 雪道图':'已暂停');
     const reset=by('reset');
     toggle(reset,phase==='slide'&&!planMap);
     set(reset,sprint?'重新挑战':'回检查点');
     reset.title=sprint?'重新挑战':'回到检查点';
     reset.setAttribute('aria-label',reset.title);
     setIcon(by('resume','.sn-foot'),'arrow',planMap?'返回雪场':'继续');
   }
   if(planMap){
     map.locate(id('you'),run,state,lift);
     for(const name of ['black','blue']){
       const b=by(name);
       const limit=name==='black'?2:4;
       b.disabled=sprint||(moving||finish)&&(state.s>=gates[limit]||race.checkpoint>=limit)
         ||phase==='ride'||ready&&(station===2||station===1&&name==='black');
       b.title=sprint?'挑战仅限岩门陡槽，回峰顶可切换支线':b.disabled?'这次已经过分岔，可在峰顶重新选择':name==='black'?'切换岩门陡槽':'切换松林缓线';
       const selected=sprint?name==='black':plan[name];
       pressed(b,selected);
       q('[data-line="'+name+'"]').setAttribute('stroke-dasharray',selected?'none':'3 6');
     }
     set(id('route-desc'),sprint?'挑战仅限岩门陡槽，回峰顶可切换支线。':'全程 '+(total/1000).toFixed(2)+' km　'+(moving?'途中瞬移转为练习':'红色为主线，虚线支线可选'));
     id('splits').innerHTML=race.splits.map(v=>`<span>${sectionName(v.segment,plan)}　<b>${displayTime(v.seconds)}</b></span>`).join('');
   }else if(open){
     toggle(q('[data-key="E"]'),!sprint);
     toggle(id('help'),!sprint&&!vehicle);toggle(id('fast-help'),sprint);
     toggle(by('assist','.sn-prefs'),!vehicle);
     const label=run.view==='high'?'高位视角':run.view==='helmet'?'第一人称':'跟随视角';
     setIcon(by('view','.sn-prefs'),'view',label);
     setIcon(by('mute','.sn-prefs'),run.muted?'mute':'sound',run.muted?'已静音':'声音开');
     set(by('assist','.sn-prefs'),'辅助 '+(assist?'开':'关'));
   }
 }
 const probe={};
 function navigation(p){
   const s=p.s,plan=p.plan;
   const remaining=run.sprint?chute.length-chuteDistance(s):4650-s;
   const preview=Math.max(38,Math.min(83,p.speed*3.85));
   const span=run.sprint?Math.min(remaining,preview):preview;
   let dx=0,line='M34 66',first=0,turn=0,yaw=0;
   for(let i=1;i<=12;i++){
     route.at(s+span*i/(12*p.scale),0,plan,probe);
     yaw=probe.yaw-p.routeYaw;
     if(!first&&Math.abs(yaw)>.093){first=i;turn=yaw}
     dx+=Math.sin(yaw)*4.95;
     line+='L'+Math.max(7,Math.min(61,34+dx)).toFixed(1)+' '+(66-i*4.75);
   }
   outline.setAttribute('d',line);trail.setAttribute('d',line);
   const gate=run.sprint?chute.end:gates[p.segment+1]??4650;
   const finish=remaining<100;
   set(id('turn'),finish?'冲线':first?turn<0?'左弯':'右弯':'直行');
   set(id('ahead'),first&&!finish?Math.round(first*span/12)+' m':Math.max(0,Math.round((gate-s)*p.scale))+' m');
   const fork=run.sprint?'':s<chute.start&&s>chute.start-210?'black':s<2895&&s>2670?'blue':'';
   toggle(branch,!!fork);
   if(fork){
     pressed(by('main'),!plan[fork]);pressed(by('detour'),plan[fork]);
     set(by('detour').lastElementChild,fork==='black'?'岩门陡槽':'松林缓线');
   }
 }
 function update(p,force){
   weatherLabel();
   if(!force&&env.time-lastUpdate<1/24)return;
   lastUpdate=env.time;
   const {phase,plan,sprint}=run,active=phase==='slide',moving=active||phase==='braking';
   const place=sprint?chuteName:phase==='ride'?(lift.status.kind==='chair'?'林间吊椅':'冰川吊厢'):
     moving?String.fromCharCode(65+p.segment)+' · '+sectionName(p.segment,plan):stations[run.station];
   set(id('place'),run.lookout==='crystal'?habits[run.crystal]:lookouts[run.lookout]||place);
   set(id('alt'),elevation(altitudes[2]+p.y)+' m');
   const detail=env.time<run.until?run.detail:'';
   toggle(hint,!!detail);if(detail)set(hint,detail);
   if(moving){
     const total=sprint?chute.length:metres(4650,plan);
     const travel=sprint?(active?chuteDistance(p.s):total):metres(p.s,plan);
     const inChute=plan.black&&state.s>=chute.start&&state.s<chute.end;
     const tracking=!run.vehicle&&(sprint||inChute);
     toggle(fastMark,tracking);
     if(tracking){
       const {streak,longest}=race.chute;
       const holding=active&&inChute&&streak>0;
       fastMark.classList.toggle('sn-met',holding);
       set(id('streak'),(!holding&&longest?'最长 ':'连续 ')+(holding?streak:longest).toFixed(2)+' 秒');
     }
     set(id('speed'),tracking?speedText(state.speed*3.6):Math.round(p.speed*3.6));set(id('slope'),'坡度 '+Math.round(p.slope*180/Math.PI)+'°');
     set(id('state'),phase==='braking'?'减速区':run.vehicle?rideTypes[run.vehicle].name:p.fallen?'起身':!p.grounded?'腾空 '+p.airTime.toFixed(1)+' s':
       p.parked?'驻停 · 前推起步':p.brake>.35?'制动':p.tuck>.4?'收身':p.edge>.15?'右刃':p.edge<-.15?'左刃':boardName(p.board));
     set(id('time'),displayTime(race.time));
     set(id('run-name'),run.vehicle?'载具练习':(sprint?challenge:race.practice?'练习':'计时')+' · '+(run.assist?'弯道辅助':'自由滑行'));
     progress.style.transform='scaleX('+travel/total+')';
     id('progress').setAttribute('aria-valuenow',Math.round(travel));
     set(id('remain'),'距终点 '+Math.max(0,Math.round(total-travel))+' m');
     toggle(kb,active&&race.time<13);
     if(active)navigation(p);
   }
   if(!active)branch.hidden=true;
   toggle(charge,active&&p.charge>.01);
   if(!charge.hidden)charge.firstElementChild.style.transform='scaleX('+p.charge+')';
   if(phase==='ride'){
     const info=lift.status;
     set(id('ride-name'),stations[info.from]+'　→　'+stations[info.to]);
     set(id('ride-time'),info.phase+'　'+displayTime(info.remaining,false));
     q('.sn-rail i').style.transform='scaleX('+info.progress+')';
   }
 }
 return {root,update,sync,focus,dispose(){root.remove();style.remove()}};
}
