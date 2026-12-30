// Retain the last two submissions. Never wait synchronously for the GPU.
export function createFences(gl) {
  let older, latest;
  return {
    get pending() { return !!latest },
    busy(newest) {
      const fence = newest ? latest : older;
      return !!fence && gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED;
    },
    submit() {
      if (older) gl.deleteSync(older);
      older = latest;
      latest = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
    },
    clear() {
      if (older) gl.deleteSync(older);
      if (latest) gl.deleteSync(latest);
      older = latest = null;
    },
  };
}
