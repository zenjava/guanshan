import {pointerDevice} from '../../../engine/platform/browser/input.js';
import {createPointerLock} from '../../../engine/runtime/pointer-lock.js';
import { arenaSensitivity } from './arena-sensitivity.js';

// Both modes share one pointer lock and one sensitivity setting. The
// ordinary weapon controller is deliberately disabled while riding.
const riders = new WeakMap();
export function setArenaRider(canvas, controls) {
  if (controls) riders.set(canvas, controls);
  else riders.delete(canvas);
}

// Free-cursor and pointer-lock input use the same angular response. Never
// queue motion across a menu, an off-canvas trip or a pointer-lock change.
export function arenaLook({ canvas, watch, enabled: onFoot, move, turnEdge, onButton, stop, pause, notice }) {
  const button = document.getElementById('arena-look');
  const enabled = () => riders.get(canvas)?.enabled() ?? onFoot();
  const device = pointerDevice(canvas);
  const {locked} = device;
  const capture = { capture: true };
  let sample=null, edge=0, elapsed=0;
  function stopEdge() {
    edge = elapsed = 0;
  }
  function clear() {
    sample = null;
    stopEdge();
  }
  function anchor(e){
    if(e.pointerType!=='mouse')return;
    clear();
    if(!locked()&&enabled())sample={x:e.clientX,y:e.clientY,id:e.pointerId};
  }
  function pan(e){
    if(locked()||!enabled()||e.pointerType!=='mouse')return false;
    const old=sample;
    if(!old||old.id!==e.pointerId){anchor(e);return true}
    const dx=e.clientX-old.x,dy=e.clientY-old.y;
    old.x=e.clientX;old.y=e.clientY;
    if(dx||dy)move(dx,dy,e.shiftKey);
    // Hold a drag against the edge to keep turning without a mouse lock.
    // An idle free cursor at the edge never spins the camera.
    const width=canvas.clientWidth;
    const x=e.clientX;
    const next=(e.buttons&3)&&width>0?Math.max(0,Math.min(1,(x-width+24)/24))
      -Math.max(0,Math.min(1,(24-x)/24)):0;
    if(!(next*edge>0))elapsed=0;
    edge=next;
    return true;
  }
  function advance(dt){
    if(!edge)return;
    if(!enabled()||locked())return clear();
    elapsed+=dt;
    const weight=Math.min(1,Math.max(0,(elapsed-.065)/.13));
    if(weight>0)turnEdge(-edge*weight*Math.min(dt,.06)*3.7*arenaSensitivity);
  }
  for (const type of ['pointerenter', 'pointerdown']) watch(canvas, type, anchor, capture);
  // The equipment listener forwards on-foot cursor motion through pan().
  // A mounted visitor has no weapon, so forward it here instead.
  watch(canvas, 'pointermove', e => {
    if (riders.has(canvas) && pan(e)) e.stopImmediatePropagation();
  }, capture);
  // Remember the end of each drag before the scope handles the release.
  // This also preserves a single fast mouse movement after pointerup.
  watch(window, 'pointerup', e => {
    if (e.target === canvas) anchor(e);
  }, capture);
  for (const type of ['pointerleave', 'pointercancel', 'lostpointercapture']) {
    watch(canvas, type, e => {
      if (e.pointerType !== 'mouse') return;
      if (type === 'lostpointercapture' && !e.buttons) return;
      clear();
    }, capture);
  }
  watch(window, 'mouseup', e => { if (!(e.buttons & 3)) stopEdge() }, capture);
  watch(window,'blur',clear);
  watch(document,'visibilitychange',clear);
  watch(window,'resize',clear);
  const lock = createPointerLock(device, {
    enabled,clear,pause,
    stop(){riders.get(canvas)?.clear();stop()},
    reject:()=>notice('鼠标未锁定 · 可自由转向，按 P 重试'),
    indicate(on) {
      button.setAttribute('aria-pressed', String(on));
      button.textContent = on ? '释放鼠标 P' : '锁定鼠标 P';
    },
  });
  const {release,enter,engage,toggle,changed,denied,request}=lock;
  const api = {
    locked, release, enter, engage, pan, advance, stopEdge,
    get waiting() { return lock.waiting },
    get capturing() { return lock.capturing },
    update() {
      if (api.capturing && !enabled()) release();
    },
  };
  if (!device.supported) {
    button.hidden = true;
    return api;
  }
  watch(button, 'click', toggle);
  watch(document, 'pointerlockchange', changed);
  watch(document, 'pointerlockerror', denied);
  watch(
    window,
    'keydown',
    (e) => {
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.target?.closest?.('input,select,textarea,[contenteditable=true]')
      )
        return;
      if (e.code === 'KeyP' && (enabled() || locked())) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat) toggle();
      }
    },
    capture,
  );
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'dblclick']) {
    watch(
      window,
      type,
      (e) => {
        if (type === 'pointerdown' && lock.waiting && e.isTrusted && enabled()) {
          if (e.pointerType !== 'mouse' || e.target !== canvas) lock.cancelWait();
          else if (e.button === 0 || e.button === 2) {
            // Use the activation click only for capture, never as a shot.
            e.preventDefault();
            e.stopImmediatePropagation();
            request();
            return;
          }
        }
        if (locked() && e.target === canvas) e.stopImmediatePropagation();
      },
      capture,
    );
  }
  watch(
    window,
    'mousemove',
    (e) => {
      if (!locked() || !enabled()) return;
      e.stopImmediatePropagation();
      if (Number.isFinite(e.movementX + e.movementY)) move(e.movementX, e.movementY, e.shiftKey);
    },
    capture,
  );
  for (const type of ['mousedown', 'mouseup']) {
    watch(
      window,
      type,
      (e) => {
        if (!locked() || !enabled()) return;
        e.stopImmediatePropagation();
        e.preventDefault();
        (riders.get(canvas)?.button ?? onButton)(e.button, type === 'mousedown');
      },
      capture,
    );
  }
  return api;
}
