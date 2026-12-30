import {bindKeyboard} from '../../engine/platform/browser/input.js';
import {wheelScale} from '../../engine/runtime/gestures.js';

export function bindVillageKeys(state, {$,dialog,keys,run,reset,flightToggle,toggleLock,openMap,
  terrainTour,hide,fullscreen,setMode,resetInput}) {
  // Stop village shortcuts before the guide or equipment can consume them.
  // Let the browser keep its own modified shortcuts and allow combat controls.
  function capture(e) {
    // A direct vehicle/sky URL may receive a key before any pointer event.
    // Unlock here, before the active mode takes exclusive ownership of input.
    if(!e.repeat&&!e.metaKey&&!e.ctrlKey&&!e.altKey)state.audioWorld?.unlock();
    if(state.battleSkills?.key(e))return;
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
    if(state.activities?.current?.blocksShortcuts)return;
    if(state.journeys?.active||$('main').hidden||e.target.tagName==='INPUT')return;
    if (!$('#light').hidden) {
      if (e.key === 'Escape') $('#light').click();
      return;
    }
    if (e.key === 'Escape' && state.match >= 0 && !document.body.classList.contains('clean')) {
      setMode(0);
      return;
    }
    if (
      (e.target.tagName === 'SELECT' && e.key.startsWith('Arrow')) ||
      dialog.open ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey
    )
      return;
    if (state.mode!==5&&['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyS', 'KeyA', 'KeyD'].includes(e.code)) {
      e.preventDefault();
      run(false);
      keys.add(e.code);
    }
    if (e.repeat||state.picker?.active) return;
    if (e.code === 'KeyR') reset();
    if(e.code==='KeyV'&&state.flight)flightToggle();
    if(e.code==='KeyI'&&state.world&&!state.equipment?.open)state.world.enter('rides');
    if(e.code==='KeyL')toggleLock();
    if(e.code==='KeyJ'||state.mode===5&&e.code==='KeyM')openMap();
    else if (e.code === 'KeyM') terrainTour();
    if (e.code === 'KeyH' || (e.key === 'Escape' && document.body.classList.contains('clean'))) hide();
    if (e.code === 'KeyF' && !state.loot?.take()) fullscreen();
    if (state.mode!==5&&e.code === 'Space' && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'SELECT') {
      e.preventDefault();
      run(!state.auto);
    }
    if(state.mode===5&&/^Digit[0-5]$/.test(e.code))return;
    if (/^Digit[1-6]$/.test(e.code)) setMode(Number(e.code.slice(-1)) - 1);
  }
  return bindKeyboard({capture,down,release:e=>state.activities?.key(e),
    up:e=>keys.delete(e.code),blur:resetInput});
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
