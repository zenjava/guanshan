export const browserFrames = {
  now: () => performance.now(),
  hidden: () => document.hidden,
  request: callback => requestAnimationFrame(callback),
  cancel: handle => cancelAnimationFrame(handle),
};

// A background tab may not get animation frames. Ordinary tasks also let
// pending worker replies run between scheduler.yield continuations.
export function browserTasks() {
  let channel;
  function ordinary() {
    if (typeof MessageChannel !== 'function') return new Promise(resolve => setTimeout(resolve, 0));
    channel ??= new MessageChannel();
    return new Promise(resolve => {
      channel.port1.onmessage = () => { channel.port1.onmessage = null; resolve() };
      channel.port2.postMessage(0);
    });
  }
  return {
    now: browserFrames.now,
    hidden: browserFrames.hidden,
    ordinary,
    boosted: globalThis.scheduler?.yield ? () => globalThis.scheduler.yield() : null,
    close() {
      channel?.port1.close();
      channel?.port2.close();
      channel = null;
    },
  };
}
