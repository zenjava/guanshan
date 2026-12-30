import { arenaSensitivity } from '../../arena/input/arena-sensitivity.js';

// The reticle is fixed to the centre. Dragging always starts at the new pointer
// position, even if the cursor was parked at the edge of the previous sweep.
export function scopeDrag({ canvas, camera, walker, watch, enabled, aim, active, inMatch, attack, consume }) {
  const touches = new Map();
  // Collect pointer samples in angular units. Each frame consumes a fraction
  // of the remaining angle, so event bursts have exactly the same endpoint.
  let yaw = 0,
    pitch = 0,
    edgeX = 0,
    edgeY = 0,
    slow = false,
    shift = false;
  const precise = document.getElementById('scope-rate');
  const show = () => precise.setAttribute('aria-pressed', String(slow || shift));
  precise.onclick = () => {
    slow = !slow;
    show();
    canvas.focus({ preventScroll: true });
  };
  watch(window, 'keydown', (e) => {
    if (e.key === 'Shift' && active() && enabled()) {
      shift = true;
      show();
    }
  });
  watch(
    window,
    'keyup',
    (e) => {
      if (e.key === 'Shift') {
        shift = false;
        show();
      }
    },
    { capture: true },
  );
  watch(window, 'blur', () => {
    shift = false;
    show();
  });
  function advance(dt) {
    if (!active() || !enabled()) {
      if (mouse || touches.size || yaw || pitch) reset();
      return;
    }
    const settled = !mouse && !touches.size,
      zooming = camera.fov > 30;
    let k = 1 - Math.exp(-dt / (settled ? 0.011 : zooming ? 0.04 : 0.025));
    if (Math.abs(yaw) + Math.abs(pitch) < 0.000003) k = 1;
    if (edge) edge.age += dt;
    const accel = edge ? clamp((edge.age - 0.16) / 0.31, 0, 1) * (slow || shift ? 0.45 : 1) *
      (inMatch() ? arenaSensitivity : 1) : 0;
    const gain = 1 - Math.exp(-dt / 0.066);
    edgeX += ((edge?.x || 0) * accel - edgeX) * gain;
    edgeY += ((edge?.y || 0) * accel - edgeY) * gain;
    if (!edge) edgeX = edgeY = 0;
    if (yaw || pitch || edgeX || edgeY)
      walker.turnBy(yaw * k - edgeX * dt * 0.98, pitch * k + edgeY * dt * 0.81);
    yaw *= 1 - k;
    pitch *= 1 - k;
  }
  let mouse = null,
    pinch = 0,
    edge = null;
  const clamp = (v, a, b) => Math.max(a, Math.min(v, b));
  const point = (e) => ({ x: e.clientX, y: e.clientY });
  const gap = () => {
    const [a, b] = touches.values();
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  function zoom(ratio) {
    const value = clamp((walker.scopeFov || 11) * ratio, 6, 28);
    walker.setScopeFov?.(value);
  }
  // A half-turn cancels residual motion but retains the current drag or pinch.
  // Releasing the buttons after the turn must not count as a new tap.
  function stopMotion() {
    yaw = pitch = edgeX = edgeY = 0;
    edge = null;
    if (mouse) mouse.dragged = true;
  }
  function reset() {
    stopMotion();
    touches.clear();
    mouse = null;
    pinch = 0;
    canvas.classList.remove('scope-drag');
  }
  function move(dx, dy, fine = false) {
    const fov = Math.min(walker.scopeFov * 1.45, camera.fov);
    const radian =
      ((slow || shift || fine ? 0.36 : 1) * (inMatch() ? arenaSensitivity : 1) * 2 * Math.tan((fov * Math.PI) / 360)) /
      Math.max(1, canvas.clientHeight);
    yaw -= (dx * radian) / Math.max(0.09, Math.cos(walker.viewPitch + pitch));
    pitch += dy * radian;
  }
  function pan(e, prev) {
    const dx = e.clientX - prev.x,
      dy = e.clientY - prev.y;
    prev.x = e.clientX;
    prev.y = e.clientY;
    move(dx, dy, e.shiftKey);
    if (dx || dy) {
      const bounds = canvas.getBoundingClientRect();
      const band = Math.min(22, bounds.width * 0.042, bounds.height * 0.045);
      const axis = (v, low, high) => clamp(1 - (high - v) / band, 0, 1) - clamp(1 - (v - low) / band, 0, 1);
      const x = axis(e.clientX, bounds.left, bounds.right),
        y = axis(e.clientY, bounds.top, bounds.bottom);
      if (!x && !y) {
        edge = null;
        return;
      }
      if (!edge) edge = { age: 0 };
      edge.x = x;
      edge.y = y;
    }
  }
  const capture = { capture: true };
  watch(
    canvas,
    'pointerdown',
    (e) => {
      if (!enabled()) return;
      if (e.pointerType === 'mouse') {
        if (!(e.button === 2 || (e.button === 0 && active()))) return;
        mouse = {
          ...point(e),
          id: e.pointerId,
          button: e.button,
          downAt: performance.now(),
          dragged: false,
          was: active(),
          chord: false,
        };
        if (!active() && !aim(true)) {
          mouse = null;
          return;
        }
      } else {
        if (!active()) return;
        touches.set(e.pointerId, point(e));
        pinch = touches.size === 2 ? gap() : 0;
        edge = null;
      }
      canvas.setPointerCapture(e.pointerId);
      canvas.classList.add('scope-drag');
      // Keep mousedown for multi-button (right-held, left to fire) sequences.
      e.stopImmediatePropagation();
    },
    capture,
  );
  watch(
    canvas,
    'mousedown',
    (e) => {
      if (!enabled() || !active()) return;
      if (e.button === 0 || e.button === 2) {
        consume(e);
        if (mouse && e.button !== mouse.button) {
          mouse.chord = true;
          if (e.button === 0) attack();
        }
      }
    },
    capture,
  );
  watch(
    canvas,
    'pointermove',
    (e) => {
      if (!enabled() || !active()) return;
      // In the arena a free mouse also turns the view. Let arenaLook
      // provide the deltas and keep scope.move's precise angular scaling.
      if (inMatch?.() && e.pointerType==='mouse' && !mouse && !(e.buttons&3)) return;
      e.stopImmediatePropagation();
      if (e.pointerType === 'mouse') {
        if (!mouse || e.pointerId !== mouse.id || !(e.buttons & 3)) return;
        if (!mouse.dragged) {
          if (Math.hypot(e.clientX - mouse.x, e.clientY - mouse.y) < 0.48) return;
          mouse.dragged = true;
        }
        const samples = e.getCoalescedEvents?.();
        if (samples?.length) for (const sample of samples) pan(sample, mouse);
        else pan(e, mouse);
      } else {
        const old = touches.get(e.pointerId);
        if (!old) return;
        if (touches.size === 1) pan(e, old);
        else if (touches.size === 2) {
          touches.set(e.pointerId, point(e));
          const next = gap();
          if (next > 5 && pinch > 5) zoom(pinch / next);
          pinch = next;
        }
      }
    },
    capture,
  );
  const release = (e) => {
    if (!mouse && !touches.has(e.pointerId)) return;
    if (e.pointerType === 'mouse' && mouse?.id === e.pointerId) {
      const tap = mouse;
      mouse = null;
      if (e.type === 'pointerup' && !tap.dragged && !tap.chord && enabled() && active()) {
        if (tap.button === 0) attack();
        else if (tap.was && (!inMatch?.() || performance.now() - tap.downAt <= 260)) aim(false);
      }
    } else touches.delete(e.pointerId);
    edge = null;
    if (!touches.size && !mouse) canvas.classList.remove('scope-drag');
    e.stopImmediatePropagation();
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    watch(canvas, type, release, capture);
  watch(
    canvas,
    'wheel',
    (e) => {
      if (!enabled() || !active()) return;
      consume(e);
      const dy = e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? innerHeight : 1);
      zoom(Math.exp(clamp(dy * 0.00195, -0.53, 0.53)));
    },
    { capture: true, passive: false },
  );
  return { reset, advance, move, stopMotion };
}
