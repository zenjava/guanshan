import {Vector3} from 'three';
import {courtLayout, courtToWorld, worldToCourt} from '../domain/court-layout.js';

// The invitation uses local court coordinates, not the player's heading.
export function createCourtPresence(button, basketball, walker, flight, blocked) {
  const local = new Vector3();
  let near = false;
  function show(on) {
    if (near === on) return;
    near = on;
    button.hidden = !on;
    basketball.near = on;
  }
  function update() {
    const p = walker.position;
    if (Math.abs(p.x - courtLayout.center[0]) > 23 || Math.abs(p.z - courtLayout.center[1]) > 18 ||
        flight.active || walker.airborne || walker.portrait) return show(false);
    const v = worldToCourt(p, local);
    show(Math.abs(v.y) < .6 && Math.abs(v.x) < courtLayout.outerHalfLength + 1 &&
      Math.abs(v.z) < courtLayout.outerHalfWidth + 1 && !blocked());
  }
  return {update, hide:() => show(false), focus:courtToWorld(7, 0, 0)};
}
