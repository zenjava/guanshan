import {bindKeyboard} from '../../engine/platform/browser/input.js';
import {keyboardField, plainKey} from '../../engine/platform/browser/keyboard-bindings.js';
import {shortcutScope} from './village-shortcuts.js';
import {wheelScale} from '../../engine/runtime/gestures.js';

export function bindVillageKeys(state, {$,dialog,keys,run,reset,flightToggle,toggleLock,openMap,
  terrainTour,hide,fullscreen,setMode,resetInput,shortcuts,sceneMenu}) {
  const scope = () => state.flight?.active ? 'flight' : state.mode === 5 ? 'walk' : 'view';
  // Stop village shortcuts before the guide or equipment can consume them.
  // Let the browser keep its own modified shortcuts and allow combat controls.
  function capture(e) {
    if (sceneMenu.key(e)) return;
    if (!plainKey(e) || keyboardField(e)) return;
    const current = shortcutScope(state);
    if (shortcuts.redirect(e,current)) return;
    const intent=shortcuts.action(e,current);
    if (intent==='keys' && !state.battleSkills?.visible) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) sceneMenu.settings();
      return;
    }
    // A direct vehicle/sky URL may receive a key before any pointer event.
    // Unlock here, before the active mode takes exclusive ownership of input.
    if(!e.repeat&&!e.metaKey&&!e.ctrlKey&&!e.altKey)state.audioWorld?.unlock();
    const local=intent?.startsWith('mode:') || intent==='turnRight';
    if ((!local || state.battleSkills?.visible) && state.battleSkills?.key(e,intent)) return;
    if(state.gallery?.active)return state.gallery.key(e);
    if(state.journeys?.active)return;
    if(!state.activities?.current?.capture&&state.duel?.lobby.key(e))return;
    if(state.activities?.active)return state.activities.key(e);
    const owner=state.world?.current;
    if(!owner?.capture&&state.danger?.active){
      if(!e.metaKey&&!e.ctrlKey&&!['Tab','Enter','Space'].includes(e.code))e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    state.world?.key(e,owner);
  }
  function down(e) {
    if (!$('#light').hidden) {
      if (e.key === 'Escape') $('#light').click();
      return;
    }
    if(state.activities?.active||state.journeys?.active||$('main').hidden||$('main').inert||keyboardField(e))return;
    if (e.key === 'Escape' && state.match >= 0 && !document.body.classList.contains('clean')) {
      setMode(0);
      return;
    }
    if (dialog.open || !plainKey(e) || state.world?.occupied) return;
    const context = scope();
    const code = context === 'view' && shortcuts.control(e,context);
    if (code && !state.picker?.active) {
      e.preventDefault();
      run(false);
      keys.add(code);
    }
    if (e.repeat || state.picker?.active) return;
    if (e.key === 'Escape' && document.body.classList.contains('clean')) return hide();
    const action = shortcuts.action(e,shortcutScope(state));
    if (!action || code || (e.code === 'Space' && e.target.closest?.('button,a'))) return;
    if (action.startsWith('scene:')) {
      if (state.world?.current && action !== 'scene:rides') return;
      e.preventDefault();
      return sceneMenu.activate(action.slice(6));
    }
    if (action.startsWith('view:')) {
      e.preventDefault();
      return setMode(Number(action.slice(5)));
    }
    const handlers = {
      cycle:()=>setMode((state.mode+1)%6), previous:sceneMenu.previous,
      zoomIn:()=>$('#plus').click(),zoomOut:()=>$('#minus').click(),
      turnLeft:()=>$('#back').click(),turnRight:()=>$('#forward').click(),
      reset, flight:flightToggle, lock:toggleLock, hide, map:openMap,
      terrain:context === 'view' ? terrainTour : openMap,
      fullscreen:() => {if (!state.loot?.take()) fullscreen()},
      auto:() => run(!state.auto), menu:() => $('#scene-open').click(),
    };
    if (!handlers[action]) return;
    e.preventDefault();
    if (['flight','hide','map','terrain','reset'].includes(action)) state.equipment?.cancel();
    handlers[action]();
  }
  return bindKeyboard({capture,down,release:e=>{
    if (sceneMenu.key(e) || shortcuts.redirect(e,shortcutScope(state))) return;
    if (state.battleSkills?.release(e)) return;
    if (state.gallery?.active) return state.gallery.key(e);
    state.activities?.key(e);
  },up:e=>keys.delete(shortcuts.control(e,'view')),blur(){
    shortcuts.clear();
    state.battleSkills?.cancelInput();
    resetInput();
  }});
}

export function bindVillagePointer(canvas,surfaces,gestures,{blocked,frozen,aiming,armed,stop,zoom,focus}) {
  for(const surface of surfaces){
    surface.onpointerdown=e=>{
      if(blocked()||frozen())return;
      stop();
      surface.setPointerCapture(e.pointerId);
      gestures.begin(e);
    };
    surface.onlostpointercapture=e=>gestures.end(e.pointerId);
    surface.onpointermove=e=>{if(!frozen())gestures.move(e)};
    surface.onwheel=e=>{
      e.preventDefault();
      if(blocked()||frozen()||aiming())return;
      zoom(wheelScale(e.deltaY,e.deltaMode,innerHeight,e.ctrlKey),e.clientX,e.clientY);
    };
  }
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.ondblclick=e=>{
    if(blocked())return;
    // A second click can follow a shot after the weapon has lowered.
    if(armed()){e.preventDefault();return}
    focus(e.clientX,e.clientY);
  };
}
