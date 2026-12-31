import {inputScope} from '../../../engine/platform/browser/input.js';
const {max,hypot}=Math;
const keys=new Set(['KeyW','KeyS','KeyD','KeyA','ArrowLeft','ArrowRight','ArrowUp','ArrowDown',
  'KeyF','KeyV','KeyE','KeyR','KeyC','KeyZ','KeyK','ShiftLeft','ShiftRight','Space','Escape']);

export function bindCaveInput(hud,act,held,{turn,wheel,aim}){
    function clear(){
      held.clear();drag=null;stick=null;aim(0,0);
      hud.stick.firstElementChild.style.transform='';
    }
    const controls=inputScope();
    let drag=null,stick=null;
    const {listen}=controls;
    const canvas=document.querySelector('canvas');
    const keydown=e=>{
      if(!keys.has(e.code)||e.altKey||e.ctrlKey||e.metaKey)return;
      if(e.code==='Space'&&e.target instanceof HTMLButtonElement)return;
      e.stopImmediatePropagation();e.preventDefault();
      if(e.repeat)return;
      if(hud.open){
        if(e.code==='Escape'||e.code==='KeyR')act('close');
        return;
      }
      if(e.code==='Escape'){act('exit');return}
      const command={KeyE:'action',KeyV:'view',KeyF:'lamp',KeyR:'collection',
        KeyC:'crouch',KeyZ:'prone',KeyK:'leap'}[e.code];
      if(command)act(command);else held.add(e.code);
    };
    listen(window,'keydown',keydown,{capture:true});
    listen(window,'keyup',e=>held.delete(e.code),{capture:true});
    controls.focus(clear,clear);
    listen(canvas,'dblclick',e=>{e.preventDefault();e.stopPropagation()},{capture:true});
    listen(canvas,'pointerdown',e=>{
      if(hud.open||drag||e.button!==0)return;
      e.preventDefault();e.stopPropagation();
      canvas.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    },{capture:true});
    listen(canvas,'pointermove',e=>{
      if(drag?.id!==e.pointerId)return;
      turn(e.clientX-drag.x,e.clientY-drag.y);
      drag.x=e.clientX;drag.y=e.clientY;
    });
    listen(canvas,'wheel',e=>{
      if(hud.open)return;
      e.preventDefault();e.stopPropagation();
      wheel(e.deltaY);
    },{passive:false,capture:true});
    function useStick(e){
      if(stick!==e.pointerId)return;
      const box=hud.stick.getBoundingClientRect();
      const x=e.clientX-box.left-box.width*.5,y=e.clientY-box.top-box.height*.5;
      const scale=max(box.width*.352,hypot(x,y));
      const side=x/scale,ahead=-y/scale;
      aim(side,ahead);
      hud.stick.firstElementChild.style.transform=`translate(${side*29}px,${-ahead*29}px)`;
    }
    listen(hud.stick,'pointerdown',e=>{
      if(stick!==null)return;
      stick=e.pointerId;hud.stick.setPointerCapture(e.pointerId);useStick(e);
    });
    listen(hud.stick,'pointermove',useStick);
    const end=e=>{
      if(drag?.id===e.pointerId)drag=null;
      if(e.pointerId===stick){
        stick=null;aim(0,0);
        hud.stick.firstElementChild.style.transform='';
      }
    };
    for(const event of ['pointerup','pointercancel','lostpointercapture'])listen(window,event,end,{capture:true});
    return {clear,close:controls.close};
}
