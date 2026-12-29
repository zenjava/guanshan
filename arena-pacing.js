// Keep one view in flight while aiming. If even the preceding
// view is pending, yield to the compositor instead of extending the queue.
// Never spin, wait synchronously, or replace a shot's exact depth sample.
export function arenaPacing(gl) {
  let older, latest;
  return {
    busy(interval, equipment) {
      // At most one high-refresh interval on a 120 Hz display. A slow
      // frame must still run. Its original elapsed time is never discarded.
      if (!latest || interval>=11) return false;
      // A shot needs the most recent view. Test that fence directly just
      // before a shot, so the main thread can accept input while it finishes.
      const fence=equipment.needsSightSample(interval)?latest:older;
      return fence && gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED;
    },
    submit() {
      if (older) gl.deleteSync(older);
      older=latest;
      latest=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
      gl.flush();
    },
    clear() {
      if (older) gl.deleteSync(older);
      if (latest) gl.deleteSync(latest);
      older=latest=null;
    }
  };
}
