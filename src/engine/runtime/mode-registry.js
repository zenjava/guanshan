// Activity definitions are immutable after assembly. The controller remains
// the sole source of liveness, including synchronous transfers during a tick.
export function createModeRegistry(definitions) {
  const list = Array.from(definitions);
  const ids = new Map();
  for (const item of list) {
    if (ids.has(item.id)) throw Error('重复的活动标识 ' + item.id);
    ids.set(item.id, item);
  }
  function resolve(key) {
    return ids.get(key) ?? list.find(item => item.matches?.(key));
  }
  // Called by the frame loop. No filtering, sorting or arrays per frame.
  function active() {
    for (let i = 0; i < list.length; i++) {
      if (list[i].controller.active) return list[i];
    }
  }
  return {resolve, active};
}
