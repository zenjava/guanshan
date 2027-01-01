import { attention } from '../../rendering/human/attention.js';
import { clamp, lerp, abs } from '../../rendering/human/sculpt.js';

// The moving target shares the playback clock with the rig. When paused,
// redraw only while the two springs are still settling on a dragged point.
export function gazeTracker() {
  let aim = null;
  const state = {
    mode: 'natural',
    range: 150,
    scale: 100,
    light: 32,
    clear(mode = 'natural') {
      aim = null;
      state.mode = mode;
    },
    target(x, y, t) {
      if (!aim) {
        const e = attention(t);
        aim = { x: e.gazeX, y: e.gazeY, yaw: e.yaw, headY: -e.nod };
      }
      aim.tx = clamp(x, -29, 29);
      aim.ty = clamp(y, -16, 16);
      state.mode = 'target';
    },
    get targetX() {
      return aim?.tx;
    },
    get targetY() {
      return aim?.ty;
    },
    active() {
      return (
        !!aim &&
        abs(aim.x - aim.tx) + abs(aim.y - aim.ty) + abs(aim.yaw - aim.x * 0.51) + abs(aim.headY - aim.y * 0.48) > 0.007
      );
    },
    sample(time, dt, still, manual, closed) {
      if (state.mode === 'sequence') return;
      if (aim) {
        const eye = still ? 1 : 1 - Math.exp(-39 * dt),
          head = still ? 1 : 1 - Math.exp(-6.1 * dt);
        aim.x = lerp(aim.x, aim.tx, eye);
        aim.y = lerp(aim.y, aim.ty, eye);
        aim.yaw = lerp(aim.yaw, aim.x * 0.51, head);
        aim.headY = lerp(aim.headY, aim.y * 0.48, head);
        aim.range = state.range / 100;
      }
      const e = attention(time, aim, state.scale / 100);
      if (manual) {
        e.blink = closed / 100;
        e.bias = 0;
      }
      return e;
    },
  };
  return state;
}
