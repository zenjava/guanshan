export function createAudioPanel(prefs){
 const $=s=>document.getElementById(s);
 const icon=$('audio'),panel=$('sound-panel'),mute=$('mute'),help=$('audio-desc');
 const volumes=[$('master-level'),$('nature-level'),$('action-level')];
 if(Array.isArray(prefs?.levels))volumes.forEach((el,i)=>{
   if(Number.isFinite(+prefs.levels[i]))el.value=prefs.levels[i];
 });
 function render(values,off){
   volumes.forEach((el,i)=>{if(+el.value!==values[i])el.value=values[i]});
   volumes.forEach((q,i)=>q.nextElementSibling.textContent=values[i]+'%');
   mute.textContent=off?'开启声音':'静音';
   mute.setAttribute('aria-pressed',String(off));
   $('sound-waves').setAttribute('d',off?'M16 10l5 5m0-5-5 5':'M15.5 9q3 3 0 6M18 6q6 6 0 12');
   icon.title=off?'场景已静音 · 点击设置音量':'场景音效 · U 静音';
 }
 function panelState(on){
   if(on&&!$('climate').hidden)$('shutWeather').click();
   panel.hidden=!on;icon.setAttribute('aria-expanded',String(on));
 }
 function bind({toggle,change,unlock,visibility}){
 icon.onclick=()=>panelState(panel.hidden);
 $('sound-close').onclick=()=>panelState(false);
 document.addEventListener('pointerdown',e=>{
   if(!panel.hidden&&!panel.contains(e.target)&&!icon.contains(e.target))panelState(false);
 },true);
 mute.onclick=toggle;
 window.addEventListener('keydown',e=>{
   if(e.code==='KeyU'&&!e.repeat&&!e.metaKey&&!e.ctrlKey&&!e.altKey){e.preventDefault();toggle();}
   if(e.key==='Escape')panelState(false);
 });
 volumes.forEach((q,i)=>q.oninput=()=>change(i,+q.value));
 for(const t of ['pointerdown','touchend'])window.addEventListener(t,unlock,{capture:true,passive:true});
 document.addEventListener('visibilitychange',visibility);
 }
 return {render,bind,hidden:()=>document.hidden,levels:volumes.map(el=>+el.value),
   describe:text=>{help.textContent=text},sources:()=>JSON.parse($('sounds').textContent)};
}
