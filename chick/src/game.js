import {STEP,A,PULL,BOOST,stages,clamp} from './physics';
import {chapters} from './levels';
import {chapterBook,readCampaign,saveCampaign,firstLevel} from './book';
import {checkpoint,saveLaunch,saveFlight,openMatch,storageAvailable} from './saves';
import {Field} from './field';
import {Effects} from './effects';
import {Sound} from './audio';
import {IDS,ITEMS} from './items';
import {villageDestination} from './village';
import {initInventory,renderInventory,bounceSlot,itemTip,stockText} from './inventory';

const $=id=>document.getElementById(id);
const cvs=$('play'),vfx=$('vfx'),ctx=vfx.getContext('2d'),sound=new Sound();
let field,match,fx,drag=null,pointer=null,time=0,frac=0,prev=0,modal='',raf=0,returnTo='';
function isolate(b){
 for(const el of [cvs,$('camera'),$('pack'),document.querySelector('header')])el.inert=b;
}
const campaign=readCampaign();
let assets,goal=null,keyboard=null,stale=false,bonusTime=-4;
const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
function icon(id){return '<svg class="icon" aria-hidden="true"><use href="#'+id+'"/></svg>'}
function announce(txt){$('announce').textContent=txt}
function label(btn,str){
 btn.title=str;btn.setAttribute('aria-label',str);
}
function audioLabel(){
 const btn=$('sound');label(btn,sound.enabled?'关闭音效':'打开音效');
 btn.innerHTML=icon(sound.enabled?'volume':'quiet');
}
function status(){
 const i=match.level;
 const l=stages[i],chapter=chapters[l.chapter];
 $('stage').innerHTML='<b>'+(i+1)+'</b><i>/</i><small>108</small>';
 $('select').title='第 '+(i+1)+' 关 · 选择关卡';
 $('region').textContent=chapter.name;$('region').style.backgroundColor=chapter.ink;
 $('levelName').textContent=l.name;
 $('airflow').textContent=l.wind>0?'顺风 →':'← 逆风';$('airflow').hidden=!l.wind;
 $('region').parentElement.title=chapter.goal;
 const more=match.corn.length-match.score;
 let tip=l.tip;
 if(!i){
  const left=match.tokens.find(t=>!match.taken.has(t.id));
  if(!match.flight&&!match.taken.size)tip='向后拖过道具，松手发射';
  else if(left)tip='向左'+(left.index?'上':'下')+'拉到'+left.name+'，点道具栏使用';
  else tip='瞄准玉米，松手发射';
 }
 if(match.score&&more>0)tip='还差 '+more+' 根，瞄准剩下的玉米！';
 if(match.opened)tip='纸门打开了，瞄准玉米！';
 if(!i&&match.taken.size&&!match.flight)tip='点左下角使用，或留到下一关';
 if(match.extra)tip='已备一发，基础次数用完后使用';
 const equipped=[...match.selected].map(id=>ITEMS[id]);
 if(equipped.length===1)tip=equipped[0].name+' · '+equipped[0].tip;
 if(equipped.length>1)tip='组合技　'+equipped.map(o=>o.name).join(' + ');
 $('hint').textContent=tip;
 $('words').textContent=match.selected.size?'冲呀！':match.flight?(match.score?'还没完！':'再来一下！'):['还我玉米！','我可看见了！','看我的！'][i]||['还我玉米！','我来啦！','不许藏！','哼，等着！'][i%4];
 renderInventory(match);
 $('extraLife').hidden=!match.extra;
 $('shots').classList.toggle('extended',!$('extraLife').hidden);
 $('taken').textContent=match.score;
 $('needed').textContent=match.corn.length;
 $('shots').setAttribute('aria-label','剩余发射机会 '+match.shots+' 次');
 $('score').setAttribute('aria-label',`已收集玉米 ${match.score} 根，共 ${match.corn.length} 根`);
 [...$('shots').children].forEach((el,k)=>el.classList.toggle('spent',k===3?!match.extra:k>=Math.max(0,3-match.flight)));
}
function toast(text,id){
 bonusTime=time;
 const el=$('reward');el.hidden=false;el.dataset.color=id;
 el.classList.remove('launched');el.textContent=text;
 if(!reduce)el.animate?.([{scale:'.78',opacity:.5},{scale:'1.06',opacity:1},{scale:'1',opacity:1}],{duration:280});
}
function useItem(id){
 if(!field||!match||stale||goal||modal&&!(modal==='lost'&&id==='heart'))return;
 sound.init();
 if(!match.select(id)){toast(itemTip(match,id),id);return}
 sound.play('tap');
 if(match.status==='lost'){panel('lost');return}
 if(modal==='lost'){
  field.resetLens();fx.clear();resume();
 }else if(!pointer)cvs.focus({preventScroll:true});
}
function notice(kind,p){
 field.contact(kind,p,time);
 fx.emit(kind,p,time);sound.play(kind,p);
 if(kind==='pickup'||kind==='equip'||kind==='ready'||kind==='happy'||kind==='lost')checkpoint(match);
 else if(kind==='launch')saveLaunch(match,p);
 else if(kind==='get')saveFlight(match);
 if(kind==='pickup'){
  const pair=time-bonusTime<.8&&match.taken.size===2&&$('reward').dataset.source==='pickup';
  if(pointer)pointer.collected=true;
  status();bounceSlot(p.id,field.project(p));
  const tip=pointer?'拉回弹弓只收不发':'按 '+(IDS.indexOf(p.id)+1)+' 选用'+p.name;
  toast((pair?match.tokens.map(t=>t.name+' +1').join(' · '):p.name+' +1')+'，'+tip,p.id);
  $('reward').dataset.source='pickup';
 }
 if(kind==='equip'){
  announce(ITEMS[p.id].name+(p.active?'已选':'已放回')+'，剩余 '+match.shots+' 次');
  $('reward').dataset.source='equip';
  const heart=p.id==='heart';
  status();bounceSlot(p.id);
  if(drag){
   drag=match.prepare(drag);fx.aim(drag,match);
  }
  if(p.active){
   toast(heart?(match.flight>=3?'已准备好，用爱心再发一次':'爱心已选，基础次数用完后再扣'):ITEMS[p.id].name+'已选，再点一下可取消',p.id);
   if(heart&&!reduce)$('extraLife').animate?.([{transform:'scale(.2)'},{transform:'scale(1.2)'},{transform:'scale(1)'}],{duration:340});
  }else toast(ITEMS[p.id].name+'已放回道具栏',p.id);
 }
 if(kind==='launch'){
  const used=IDS.filter(id=>id==='heart'?match.flight>3:id==='bolt'?p.boost:p[id]);
  if(used.length){
   const text=used.length>1?used.map(id=>ITEMS[id].name).join(' + '):{heart:'使用爱心，多发一次',bolt:'闪电加力 30%',bomb:'炸弹出击！',split:'小鸡分成三路！',pierce:'穿透两层纸箱！'}[used[0]];
   toast(text,used.at(-1));
   $('reward').dataset.source='launch';
  }
  $('reward').classList.add('launched');
 }
 if(kind==='launch'||kind==='get'||kind==='ready'||kind==='happy'){
  status();
  if(kind==='get'){
   $('score').animate?.([{transform:'scale(1)'},{transform:'scale(1.24)'},{transform:'scale(1)'}],{duration:340});
   announce(`拿到了 ${match.score} 根玉米`);
  }
  if(kind==='ready'){announce(`还能发射 ${match.shots} 次`);cvs.style.cursor='default'}
 }
 if(kind==='happy'){
  saveCampaign(campaign,match.level,match.flight);
 }
 if(kind==='won'||kind==='lost'){
  announce(kind==='won'?'收齐玉米，过关啦！':'发射机会用完了，再试一次');
  goal=kind;
 }
}
function start(i=0,mode='switch'){
 saveFlight(match);
 cancelDrag();modal='';returnTo='';goal=null;
 $('overlay').hidden=true;isolate(false);
 bonusTime=-4;
 match=openMatch(i,mode);match.notify=notice;
 checkpoint(match);
 saveCampaign(campaign,i,match.status==='won'||match.status==='happy'?match.flight:0);
 // A direct share link should not pin a later refresh to an old level.
 try{
  const url=new URL(location.href);
  if(url.searchParams.has('level')&&Number(url.searchParams.get('level'))!==i+1){
   url.searchParams.delete('level');history.replaceState(history.state,'',url);
  }
 }catch{}
 frac=0;fx.clear();field.stage(match);status();
 announce(`第 ${i+1} 关，${stages[i].task}，剩余 ${match.shots} 次，本关道具${match.tokens.map(t=>t.name).join('和')}`);
 showFrame();
 if(match.status==='won'||match.status==='lost'){panel(match.status);return}
 run();
}
function resize(){
 if(!field)return;
 cancelDrag();
 const w=$('game').clientWidth,h=$('game').clientHeight,ratio=Math.min(devicePixelRatio||1,1.75);
 if(!w||!h)return;
 field.resize(w,h);vfx.width=Math.round(w*ratio);vfx.height=Math.round(h*ratio);
 ctx.setTransform(ratio,0,0,ratio,0,0);
 const rc=$('cornIcon').getBoundingClientRect();
 fx.target={x:rc.x+rc.width/2,y:rc.y+rc.height/2};
 if(match)showFrame();
}
function ui(){
 const home=match.status==='idle',aim=!!drag;
 $('reward').hidden=!!modal||time-bonusTime>1.47;
 $('route').hidden=!!modal||!home||(aim&&!match.design.wind);
 $('talk').hidden=aim||!home||!!modal;
 $('coach').hidden=!home||!!modal;
 if(home){
  const p=field.project(A.x+.66,A.y+1.16,.39);
  const min=field.height*.19;
  if(field.portraitAmount>.49){const q=field.project(A);p.y=q.y-1.39*field.px;p.x=q.x+.49*field.px}
  $('talk').style.left=p.x+'px';$('talk').style.top=Math.max(p.y,min)+'px';
  $('stash').hidden=!drag?.stashing;$('force').hidden=!aim||!!drag?.stashing;$('lesson').hidden=aim;
  if(aim){
   const pct=Math.round(drag.power*100);
   $('forceLabel').textContent=drag.boost?'闪电加力':'拉力';
   $('force').classList.toggle('energy',drag.boost);
   $('gauge').style.setProperty('--empty',(100-pct)+'%');$('percent').textContent=Math.round(drag.power*100*(drag.boost?BOOST:1))+'%';
  }
 }
}
function showFrame(dt=0){
 field.render(match,time,dt,drag,s=>{if(!reduce)fx.emit('foot',{x:A.x+s*.28+.08,y:A.y-.88,z:.45},time)});
 fx.draw(match,time,drag);
 ui();
}
function frame(stamp){
 raf=0;
 if(document.hidden||modal||stale)return;
 raf=requestAnimationFrame(frame);
 const gap=stamp-prev;
 const still=match.status==='idle'&&!drag&&field.mode===field.cameraTilt;
 if(gap<(still?(reduce?80:32.8):15.5))return;
 const dt=Math.min(.078,Math.max(0,gap*.001));prev=stamp;
 time+=dt;frac+=dt;
 while(frac>=STEP){match.step(STEP);frac-=STEP}
 showFrame(dt);
 if(goal){const g=goal;goal=null;panel(g)}
}
function run(){
 if(raf)cancelAnimationFrame(raf);
 prev=performance.now();
 raf=requestAnimationFrame(frame);
}
function cancelDrag(){
 const ptr=pointer;drag=null;pointer=null;keyboard=null;
 if(ptr&&cvs.hasPointerCapture?.(ptr.id))cvs.releasePointerCapture(ptr.id);
 cvs.style.cursor='default';
}
function canAim(){return !modal&&match?.status==='idle'&&!goal&&field&&!stale}
function hit(x,y){
 const q=field.project(A),r=Math.max(32,field.px*1.26);
 return Math.hypot(x-q.x,y-q.y)<r;
}
function aim(dx,dy){
 drag=match.aim(dx,dy,drag);
 // Allow a thumb-sized return target only after picking something up.
 if(pointer?.collected&&(!drag.valid||Math.hypot(dx,dy)<.34)){
  drag=match.aim(0,0,drag);drag.stashing=true;
 }
 fx.aim(drag,match);
 const k=Math.round(drag.power*8);
 if(k>0&&pointer&&pointer.tick!==k)sound.play('pull',drag);
 if(pointer)pointer.tick=k;
}
function point(e){
 if(!pointer||e.pointerId!==pointer.id)return;
 const p=field.unproject(e.clientX,e.clientY);
 aim(pointer.pos.x-p.x,pointer.pos.y-p.y);
}
function fire(){
 const s=drag;cancelDrag();
 if(!canAim()||!s?.valid){
  if(s?.stashing)toast('道具已入袋，点击左下角使用',[...match.taken].at(-1));
  return;
 }
 match.launch(s);frac=0;
}
function input(){
 cvs.addEventListener('pointerdown',e=>{
  if(e.button!==0||e.isPrimary===false||!canAim()||pointer||!hit(e.clientX,e.clientY))return;
  e.preventDefault();sound.init();cvs.focus({preventScroll:true});
  keyboard=null;
  pointer={pos:field.unproject(e.clientX,e.clientY),id:e.pointerId,tick:0};
  try{cvs.setPointerCapture(e.pointerId)}catch{}
  aim(0,0);cvs.style.cursor='grabbing';
 });
 cvs.addEventListener('pointermove',e=>{
  if(pointer)point(e);else if(e.pointerType!=='touch')cvs.style.cursor=canAim()&&hit(e.clientX,e.clientY)?'grab':'default';
 });
 cvs.addEventListener('pointerup',e=>{
  if(pointer?.id!==e.pointerId)return;
  point(e);fire();
 });
 for(const event of ['pointercancel','lostpointercapture'])cvs.addEventListener(event,e=>{
  if(pointer?.id===e.pointerId)cancelDrag();
 });
 cvs.addEventListener('contextmenu',e=>e.preventDefault());
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
   e.preventDefault();
   if(e.repeat)return;
   if(modal)dismiss();else if(drag)cancelDrag();else panel('pause');
   return;
  }
  if(modal){
   if(e.key==='Tab'){
    const btns=[...$('popup').querySelectorAll('button,a[href]')].filter(b=>b.offsetParent!==null);
    if(e.shiftKey&&document.activeElement===btns[0]){e.preventDefault();btns.at(-1).focus()}
    else if(!e.shiftKey&&document.activeElement===btns.at(-1)){e.preventDefault();btns[0].focus()}
   }
   return;
  }
  if(e.ctrlKey||e.metaKey||e.altKey||!canAim())return;
  if(/^[1-5]$/.test(e.key)){
   e.preventDefault();if(!e.repeat)useItem(IDS[Number(e.key)-1]);
   return;
  }
  if(pointer)return;
  const space=e.code==='Space'||e.code==='Enter';
  if(space&&e.target.closest('button,a'))return;
  if(!e.key.startsWith('Arrow')&&!space)return;
  e.preventDefault();sound.init();cvs.focus({preventScroll:true});
  if(space&&e.repeat)return;
  if(!keyboard)keyboard={angle:match.design.gate?-12:26,power:.65};
  else if(space){fire();return}
  if(e.key==='ArrowLeft')keyboard.power+=.035;
  if(e.key==='ArrowRight')keyboard.power-=.035;
  if(e.key==='ArrowUp')keyboard.angle+=3;
  if(e.key==='ArrowDown')keyboard.angle-=3;
  keyboard.power=clamp(keyboard.power,.16,1);keyboard.angle=clamp(keyboard.angle,-54,72);
  const theta=keyboard.angle*Math.PI/180;
  aim(Math.cos(theta)*keyboard.power*PULL,Math.sin(theta)*keyboard.power*PULL);
  announce(`${drag.boost?'闪电加力':'拉力'} ${Math.round(drag.power*100*(drag.boost?BOOST:1))}%，角度 ${keyboard.angle} 度，空格发射`);
 });
 window.addEventListener('blur',cancelDrag);
 window.addEventListener('pagehide',()=>saveFlight(match));
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){saveFlight(match);cancelDrag();cancelAnimationFrame(raf);raf=0}
  else if(!modal)run();
 });
 window.addEventListener('resize',resize);
 cvs.addEventListener('webglcontextlost',e=>{e.preventDefault();stale=true;cancelDrag();$('boot').hidden=false;$('bootText').textContent='正在恢复草地…'});
 cvs.addEventListener('webglcontextrestored',()=>{stale=false;$('boot').hidden=true;field.lastShadow=-5;showFrame();if(!modal)run()});
}


function click(fn){
 return ()=>{sound.init();sound.play('tap');fn()};
}
function action(name,symbol,fn,primary=false){
 const b=document.createElement('button');b.className='action '+(primary?'major':'minor');
 b.innerHTML=icon(symbol)+'<span>'+name+'</span>';b.onclick=click(fn);
 $('actions').appendChild(b);return b;
}
function panel(type){
 saveFlight(match);

 returnTo=type==='choose'?modal:'';
 modal=type;cancelDrag();cancelAnimationFrame(raf);raf=0;
 const i=match.level,won=type==='won',lost=type==='lost',choose=type==='choose',pause=type==='pause',last=i===stages.length-1;
 $('overlay').dataset.kind=type;$('actions').replaceChildren();$('choices').replaceChildren();
 $('choices').hidden=!choose;$('portrait').hidden=choose;
 $('close').hidden=won||lost;
 let main;
 const restart=()=>start(i,'new');
 if(choose){
  main=chapterBook(i,campaign,assets,start,click);
 }else{
  field.portraitTo($('portrait'),won?'happy':lost?'aim':'idle',won?.64:.12);
  if(pause){
   $('headline').textContent='休息一下';
   const receipt=storageAvailable(match)?'进度已存到本机':'仅本次打开有效';
   const held=stockText(match)||'拖过弹弓旁的道具，收入背包';
   $('message').innerHTML=`第 ${i+1} 关 · ${stages[i].name}<br>${receipt} · 剩余 ${match.shots} 发<small>${held}<br>点道具可组合，再点取消，余下带到下关<br>1 爱心加一发　2 闪电加力 30%<br>3 爆炸收集　4 分三路　5 穿两层<br>方向键瞄准，空格发射，Esc 暂停</small>`;
   action('重玩','rewind',restart);main=action('继续游戏','playIcon',resume,true);
  }else if(won){
   $('headline').textContent=last?(campaign.best.every(n=>n!==null)?'108 关全通啦！':'丰收大团圆！'):'玉米到手！';
   $('message').textContent=last?'小鸡抱紧了玉米，一点也不气啦。':`第 ${i+1} 关通过，${match.flight} 次发射收齐了玉米！`;
   if(stockText(match)){
    const keep=document.createElement('small');
    keep.textContent=(last?'留在道具栏　':'带到下一关　')+stockText(match);
    $('message').appendChild(keep);
   }
   action('重玩','rewind',restart);
   main=last?action('选择关卡','flag',()=>panel('choose'),true):action('下一关','next',()=>start(i+1),true);
  }else{
   $('headline').textContent='再试一次';
   const canSave=match.bag.heart>0;
   $('message').textContent=canSave?`还有 ${match.bag.heart} 颗爱心，可以保留现场再发一次。`:match.design.gate&&!match.opened?'向左上方拉，瞄准滚木。':match.bag.bolt?'点道具栏的闪电，下一发就能加力！':stages[i].tip;
   action('选择关卡','flag',()=>panel('choose'));
   main=action('重玩','rewind',restart,!canSave);
   if(canSave){
    main=action('用爱心再发一次','lifeToken',()=>useItem('heart'),true);
    main.classList.add('rescue');
   }
  }
 }
 $('overlay').hidden=false;isolate(true);ui();showFrame();
 main.focus({preventScroll:true});
}
function resume(){
 modal='';$('overlay').hidden=true;isolate(false);frac=0;showFrame();run();cvs.focus({preventScroll:true});
}
function dismiss(){
 if(modal==='choose'&&returnTo)panel(returnTo);
 else if(modal==='pause'||modal==='choose')resume();
}
function villageLinks(){
 const home=$('village');
 const dest=villageDestination(home.href);
 let leaving=false,timer;
 function stay(){
  if(!leaving)return;
  leaving=false;clearTimeout(timer);
  $('boot').hidden=true;
  if(!modal&&!document.hidden&&!stale)run();
 }
 for(const link of [home,$('panelVillage')]){
  link.href=dest;
  link.addEventListener('click',e=>{
   if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;
   saveFlight(match);cancelDrag();
   if(match.status==='idle')checkpoint(match);
   cancelAnimationFrame(raf);raf=0;leaving=true;
   $('bootText').textContent='正在回到观山村…';$('boot').hidden=false;
   // A browser can abort a navigation or restore the page from its history.
   timer=setTimeout(stay,12000);
  });
 }
 window.addEventListener('pageshow',stay);
}
function controls(){
 villageLinks();
 initInventory(useItem);
 audioLabel();$('sound').onclick=()=>{sound.toggle();audioLabel();cvs.focus({preventScroll:true})};
 $('camera').onclick=click(()=>{
  if(drag)return;
  field.mode=1-field.mode;$('camera').setAttribute('aria-pressed',!!field.mode);
  label($('camera'),field.mode?'恢复主视角':'切换视角');cvs.focus({preventScroll:true})
 });
 $('reset').onclick=click(()=>{start(match.level,'new');cvs.focus({preventScroll:true})});
 $('pause').onclick=click(()=>panel('pause'));
 $('select').onclick=click(()=>panel('choose'));
 $('close').onclick=click(dismiss);
 $('overlay').onclick=e=>{if(e.target===$('overlay'))dismiss()};
}
async function init(){
 const imgs=assets={};
 await Promise.all(['meadow','things','actors','logo','morning','orchards','seasons','tallOrchards','tallSeasons'].map(async id=>{imgs[id]=$(id);await imgs[id].decode()}));
 field=new Field(cvs,$('meadow'),imgs);
 const icon=$('cornIcon');icon.getContext('2d').drawImage(imgs.things,703,3,454,613,0,0,106,144);
 fx=new Effects(ctx,field,icon);
 resize();
 const badge=$('shots').children[0];field.portraitTo(badge,'idle',.32);
 for(const e of [...$('shots').children].slice(1))e.getContext('2d').drawImage(badge,0,0);
 controls();input();start(firstLevel(campaign),'boot');
 $('boot').hidden=true;
}
init().catch(e=>{
 $('bootText').textContent=/webgl/i.test(String(e))?'请用支持 WebGL 2 的浏览器打开游戏。':'场地加载失败，请刷新重试。';
 console.error(e);
});

