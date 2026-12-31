import {bindKeyboard} from '../../../engine/platform/browser/input.js';
// The court consumes inputs only while open. All actions use the same state
// for mouse, keyboard and multi-touch, sampled at the next physics tick.
export function basketballInput({screen,escape,action}){
  const held=new Set(),taps=new Set(),pointers=new Map();
  const data={x:0,z:0,shoot:false,jump:false,steal:false,dunk:false,cancel:false,
    crouch:false,prone:false,leap:false,run:false};
  const actions={shoot:'Space',jump:'KeyJ',steal:'KeyE',dunk:'KeyF',crouch:'KeyC',prone:'KeyZ',leap:'KeyK',run:'ShiftLeft'};
  let stick=null,knob,centerX,centerY,radius,x=0,z=0,stickSprint=false,cancelled=false;
  function resetStick(){
    stick=null;x=z=0;stickSprint=false;
    if(knob)knob.style.transform='';
  }
  function clear(){
    held.clear();taps.clear();cancelled=false;
    for(const {button} of pointers.values())button.classList.remove('pressed');
    pointers.clear();resetStick();
  }
  function press(code){
    if(!held.has(code))taps.add(code);
    held.add(code);
  }
  function key(e){
    const mode=screen();
    if(!mode||e.metaKey||e.altKey||e.ctrlKey)return;
    e.stopImmediatePropagation();
    const down=e.type==='keydown',code=e.code;
    if(code==='Escape'||e.key==='Escape'){
      e.preventDefault();
      if(down&&!e.repeat)escape();
      return;
    }
    if(code==='KeyU'){
      e.preventDefault();if(down&&!e.repeat)action('mute');
      return;
    }
    if(mode==='replay'&&code==='Space'){
      e.preventDefault();
      if(down&&!e.repeat)action('toggle');
      return;
    }
    if(mode!=='live')return;
    if(!/^(Arrow(Left|Right|Up|Down)|Shift(Left|Right)|Space|Key[WASDJEFCZK])$/.test(code))return;
    e.preventDefault();
    if(down){if(!e.repeat)press(code)}
    else held.delete(code);
  }
  // Install before the visitor's capture listeners. Never request pointer lock.
  bindKeyboard({capture:key,release:key});

  function connect(root){
    knob=root.querySelector('.bb-knob');
    const move=e=>{
      if(stick!==e.pointerId)return;
      const dx=e.clientX-centerX,dy=e.clientY-centerY,length=Math.hypot(dx,dy),d=Math.max(radius,length);
      stickSprint=length>radius*(stickSprint?1.10:1.29);
      x=-dy/d;z=dx/d;
      if(x*x+z*z<.008)x=z=0;
      knob.style.transform='translate('+z*radius+'px,'+(-x*radius)+'px)';
    };
    root.addEventListener('pointerdown',e=>{
      if(screen()!=='live'||e.button!==0)return;
      const button=e.target.closest('[data-play]');
      if(!button)return;
      e.preventDefault();
      const what=button.dataset.play,id=e.pointerId;
      if(what==='stick'){
        if(stick!=null)return;
        stick=id;
        const r=button.getBoundingClientRect();
        centerX=r.left+r.width*.5;centerY=r.top+r.height*.5;radius=r.width*.345;
        move(e);
      }else{
        if(!actions[what]||button.disabled||button.getAttribute('aria-disabled')==='true')return;
        const code=what+id;
        press(code);
        pointers.set(id,{button,code});
        button.classList.add('pressed');
      }
      button.setPointerCapture(id);
    });
    root.addEventListener('pointermove',move);
    const release=e=>{
      if(stick===e.pointerId){resetStick();return}
      const ref=pointers.get(e.pointerId);
      if(!ref)return;
      held.delete(ref.code);
      ref.button.classList.remove('pressed');
      pointers.delete(e.pointerId);
      if(e.type!=='pointerup'&&ref.button.dataset.play!=='run')cancelled=true;
    };
    for(const name of ['pointerup','lostpointercapture','pointercancel'])root.addEventListener(name,release);
    root.addEventListener('contextmenu',e=>e.preventDefault());
  }
  function contains(keys,what){
    if(keys.has(actions[what]))return true;
    for(const key of keys)if(key.startsWith(what))return true;
    return false;
  }
  const tapped=what=>contains(taps,what);
  const active=what=>contains(held,what)||tapped(what);
  const axis=(a,b)=>Number(held.has(a)||held.has(b));
  function sample(){
    const u=x+axis('KeyW','ArrowUp')-axis('KeyS','ArrowDown');
    const v=z+axis('KeyD','ArrowRight')-axis('KeyA','ArrowLeft');
    const len=Math.max(1,Math.hypot(u,v));
    data.x=u/len;data.z=v/len;
    data.shoot=active('shoot');data.jump=active('jump');data.steal=active('steal');
    data.dunk=active('dunk');data.cancel=cancelled;
    data.crouch=tapped('crouch');data.prone=tapped('prone');data.leap=tapped('leap');
    data.run=stickSprint||contains(held,'run')||held.has('ShiftRight');
    taps.clear();cancelled=false;
    return data;
  }
  return {clear,connect,sample};
}
