const commands={
  Escape:'escape',KeyM:'map',KeyR:'reset',KeyE:'board',KeyV:'view',KeyU:'mute',KeyH:'assist',
  KeyC:'weather',KeyF:'center',Digit1:'main',Digit2:'detour',Enter:'confirm'
};
const moves=new Set(['KeyA','KeyD','KeyW','KeyS','KeyX','ShiftLeft','ShiftRight','Space',
  'ArrowLeft','ArrowRight','ArrowUp','ArrowDown']);

export function createSnowInput({root,run,act,lens}){
 const handles=new Map(),held=new Set(),cameraTouches=new Map();
 const stick=root.querySelector('[data-control="stick"]'),nub=stick.firstElementChild;
 const pad=root.querySelector('.sn-field'),options={passive:false};
 let sx=0,sy=0,stickId=null,spacing=0;
 const input={steer:0,drive:0,tuck:false,jump:false,brake:false,assist:true};
 const brake={steer:0,drive:0,tuck:false,jump:false,brake:true,assist:true};
 function key(e){
   e.stopImmediatePropagation();
   const code=e.code;
   if(e.type==='keyup'){held.delete(code);return}
   if(e.ctrlKey||e.metaKey||e.altKey||code==='Tab')return;
   if(e.target?.closest?.('select'))return;
   if((code==='Space'||code==='Enter')&&e.target?.closest?.('button')&&e.target.matches(':focus-visible'))return;
   if(!moves.has(code)&&!commands[code])return;
   e.preventDefault();
   if(e.repeat)return;
   if(commands[code]){act(commands[code]);return}
   if(run.panel)return;
   if(run.phase==='ready'&&(code==='KeyW'||code==='ArrowUp'||code==='Space')){
     act('start');
     if(code==='Space')return;
   }
   if(run.phase==='slide')held.add(code);
 }
 function releaseStick(){sx=sy=0;stickId=null;nub.style.transform=''}
 function clear(){
   held.clear();releaseStick();
   for(const {button} of handles.values())button.classList.remove('sn-down');
   handles.clear();cameraTouches.clear();lens.release();
 }
 function steer(e){
   const rec=stick.getBoundingClientRect();
   const x=e.clientX-rec.left-rec.width*.5,y=e.clientY-rec.top-rec.height*.5;
   const length=Math.max(1,Math.hypot(x,y)/(rec.width*.33));
   sx=x/(length*rec.width*.33);sy=-y/(length*rec.width*.33);
   nub.style.transform='translate('+x/length+'px,'+y/length+'px)';
 }
 const gap=()=>{
   const [a,b]=cameraTouches.values();
   return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
 };
 root.onpointerdown=e=>{
   if(e.button!==0||run.panel)return;
   const id=e.pointerId,target=e.target.closest('[data-control]');
   if(e.target===pad){
     pad.setPointerCapture(id);cameraTouches.set(id,{x:e.clientX,y:e.clientY});
     if(cameraTouches.size===2)spacing=gap();
   }else if(target){
     e.preventDefault();target.setPointerCapture(id);
     if(target===stick){stickId=id;steer(e)}
     else{handles.set(id,{button:target,type:target.dataset.control});target.classList.add('sn-down')}
   }
 };
 root.onpointermove=e=>{
   const id=e.pointerId;
   if(id===stickId){steer(e);return}
   const p=cameraTouches.get(id);if(!p)return;
   const dx=e.clientX-p.x,dy=e.clientY-p.y;
   p.x=e.clientX;p.y=e.clientY;
   if(cameraTouches.size===1)lens.drag(dx,dy);
   else if(cameraTouches.size===2){
     const d=gap();lens.zoom(Math.log(spacing/d)*1000);spacing=d;
   }
 };
 root.onlostpointercapture=root.onpointerup=root.onpointercancel=e=>{
   const id=e.pointerId;
   if(stickId===id)releaseStick();
   if(cameraTouches.delete(id)&&!cameraTouches.size)lens.release();
   const ctrl=handles.get(id);if(!ctrl)return;
   handles.delete(id);ctrl.button.classList.remove('sn-down');
 };
 pad.ondblclick=()=>lens.center();
 function wheel(e){
   e.preventDefault();
   lens.zoom(Math.max(-220,Math.min(220,e.deltaY*(e.deltaMode?21:1))));
 }
 pad.addEventListener('wheel',wheel,options);
 function read(){
   if(run.phase==='braking')return brake;
   const on=(key,alt)=>+(held.has(key)||held.has(alt));
   input.steer=Math.max(-1,Math.min(1,sx+on('KeyD','ArrowRight')-on('KeyA','ArrowLeft')));
   input.drive=Math.max(-1,Math.min(1,sy+on('KeyW','ArrowUp')-on('KeyS','ArrowDown')));
   input.tuck=held.has('ShiftLeft')||held.has('ShiftRight');
   input.jump=held.has('Space');input.brake=held.has('KeyX');
   for(const {type} of handles.values())input[type]=true;
   input.assist=run.assist;
   return input;
 }
 return {key,read,clear,dispose(){clear();pad.removeEventListener('wheel',wheel,options)}};
}
