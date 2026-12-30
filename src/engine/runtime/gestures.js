// One shared gesture across the canvas and its overlaid hotspots. Keep the
// previous two pointer samples until after computing the old pinch distance.
export function createGestures({drag, zoom}) {
  const fingers = new Map();
  let dragged = false, start;
  function begin(event) {
    fingers.set(event.pointerId,event);
    dragged = fingers.size > 1;
    start = event;
  }
  function move(event) {
    const old = fingers.get(event.pointerId);
    if (!old) return;
    if (!dragged && Math.hypot(event.x-start.x,event.y-start.y) < 4) return;
    dragged = true;
    if (fingers.size === 2) {
      const points = fingers.values();
      const a = points.next().value, b = points.next().value;
      const other = old === a ? b : a;
      const before = Math.max(1,Math.hypot(old.x-other.x,old.y-other.y));
      const after = Math.max(1,Math.hypot(event.x-other.x,event.y-other.y));
      fingers.set(event.pointerId,event);
      zoom(before/after,(other.x+event.x)*.5,(other.y+event.y)*.5);
    } else {
      drag(event.x-old.x,event.y-old.y,event);
      fingers.set(event.pointerId,event);
    }
  }
  return {begin,move,end:id=>fingers.delete(id),clear(){fingers.clear();start=null},
    get dragged(){return dragged}};
}

export function wheelScale(delta, mode, height, ctrl) {
  const pixels = delta * (mode === 1 ? 18 : mode === 2 ? height : 1);
  return Math.exp(Math.max(-1.33,Math.min(1.33,pixels*(ctrl ? .009 : .00155))));
}
