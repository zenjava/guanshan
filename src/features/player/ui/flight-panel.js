export function flightPanel(toggle,movementTip,keyHint,silent){
 const $=s=>document.querySelector(s);
 const hud=$('#flight-height'),flyButton=$('#fly'),touchPad=$('#flight-control');
 const readout=document.createElement('span');
 const controls=document.createElement('span');
 controls.hidden=true;
 controls.innerHTML=' <button type="button">选配乐</button> <button type="button" hidden>暂停</button><input type="file" accept="audio/*" hidden>';
 hud.append(readout,controls);
 const [choose,play]=controls.querySelectorAll('button');
 const picker=controls.querySelector('input');
 const track=new Audio();
 track.loop=true;
 track.volume=.55;
 track.preservesPitch=true;
 let enabled=false;
 function sync(){
   const playing=enabled&&!controls.hidden&&!document.hidden;
   play.textContent=enabled?'暂停':'播放';
   if(!playing)track.pause();
   else {
     track.muted=silent();
     const url=track.src;
     track.play().catch(error=>{
       if(error.name==='AbortError'||track.src!==url)return;
       enabled=false;
       play.textContent='播放';
       if(track.error)choose.textContent='换配乐';
     });
   }
 }
 choose.onclick=()=>picker.click();
 picker.onchange=()=>{
   const file=picker.files[0];
   if(!file)return;
   track.pause();
   if(track.src)URL.revokeObjectURL(track.src);
   track.src=URL.createObjectURL(file);
   picker.value='';
   play.hidden=false;
   enabled=true;
   sync();
 };
 play.onclick=()=>{enabled=!enabled;sync()};
 document.addEventListener('visibilitychange',sync);
 function music(visible,intensity=0){
   if(controls.hidden===visible){
     controls.hidden=!visible;
     sync();
   }
   if(!visible||!track.src)return;
   const muted=silent();
   if(track.muted!==muted)track.muted=muted;
   const rate=intensity <= .64 ? .94+.06*intensity/.64 : 1+.08*(intensity-.64)/.36;
   if(Math.abs(rate-track.playbackRate)>.003)track.playbackRate=rate;
 }
 flyButton.onclick=toggle;
 const jumpMap=$('#jump-map'),dialog=$('dialog');
 function show(active){
   document.body.classList.toggle('flying',active);
   flyButton.setAttribute('aria-pressed',active);
   flyButton.title=(active?'立即落到正下方':'起飞')+' ('+keyHint('flight')+')';
   flyButton.querySelector('span').textContent=active?'落地':'起飞';
   touchPad.hidden=hud.hidden=!active;
   $('.tip span').textContent=movementTip(active);
 }
 function update(label,speed,dashing){
   if(readout.textContent!==label)readout.textContent=label;
   hud.style.setProperty('--speed',speed+'%');
   const dash=String(dashing);
   if(hud.dataset.dash!==dash)hud.dataset.dash=dash;
 }
 return {music,show,update,touchPad,blocked:()=>!jumpMap.hidden||dialog.open};
}
