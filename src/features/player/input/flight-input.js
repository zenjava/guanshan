import {watchFocus} from '../../../engine/platform/browser/input.js';
import {keyboardField,plainKey} from '../../../engine/platform/browser/keyboard-bindings.js';

export function flightInput({panel,flightKey = e => e.code,isActive,checkLift,reset}){
 const {touchPad}=panel;
 const buttons=new Set(),touch=new Set();
 const pressed=(...keys)=>Number(keys.some(key=>buttons.has(key)||touch.has(key)));
 const clear=()=>{buttons.clear();touch.clear();reset();touchPad.querySelectorAll('.pushed').forEach(b=>b.classList.remove('pushed'))};
 const controls=new Set(['KeyA','KeyD','KeyS','KeyW','ArrowRight','ArrowLeft','ArrowUp','ArrowDown','KeyQ','KeyE','KeyZ','KeyB','Space','ShiftLeft','ShiftRight']);
 window.addEventListener('keydown',e=>{
   const code=flightKey(e);
   if(!isActive()||!controls.has(code)||panel.blocked()||keyboardField(e)||!plainKey(e))return;
   if(e.repeat&&!buttons.has(code))return;
   e.preventDefault();e.stopImmediatePropagation();buttons.add(code);if(!e.repeat)checkLift();
 },true);
 window.addEventListener('keyup',e=>buttons.delete(flightKey(e)),true);
 watchFocus(clear,clear);
 for(const el of touchPad.querySelectorAll('[data-code]')){
   el.onpointerdown=e=>{e.preventDefault();el.setPointerCapture(e.pointerId);touch.add(el.dataset.code);el.classList.add('pushed');checkLift()};
   el.onlostpointercapture=el.onpointercancel=el.onpointerup=()=>{touch.delete(el.dataset.code);el.classList.remove('pushed')};
 }
 return {clear,pressed,hold(key){if(controls.has(key))buttons.add(key)}};
}
