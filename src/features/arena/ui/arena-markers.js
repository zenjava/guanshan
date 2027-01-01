// Keep information near the edge of the view. Only project labels for
// opponents visible above cover, and sort by range before resolving overlaps.
import {Vector3} from 'three';
import { GENERAL } from '../domain/heaven-guards.js';

export function createArenaMarkers(camera, pins) {
  const markers = [], empty = [];
  const pt = new Vector3();
  let marked;
  // Reuse the projection buffers. Only scalar data and the roster index
  // survive between frames, never references to a retired opponent.
  const entries = [], coords = [], pool = [], used = new Set();
  const compareDepth = (a, b) => a.d - b.d;
  function overlaps(x, y, small, width) {
    for (const c of coords) {
      const tiny = small && c.small;
      if (Math.abs(c.x - x) < (tiny ? 13 : width < 740 ? 46 : 61) &&
          Math.abs(c.y - y) < (tiny ? 12 : 32)) return true;
    }
    return false;
  }
  return function renderPins(list = empty, lockId) {
    let target;
    entries.length = coords.length = 0;
    used.clear();
    const w = innerWidth,
      h = innerHeight;
    const crowd = list.length > 16;
    let full = 0;
    const cap = w < 740 ? 4 : 7;
    for (const a of list) {
      if (!a.hp || !a.showLabel) continue;
      pt.copy(a.p);
      pt.y += a.rank ? (a.rank===GENERAL?2.34:2.11) - .23*a.low : 1.99 - .45*a.low;
      const d = pt.distanceToSquared(camera.position);
      pt.project(camera);
      if (pt.z < 0 || pt.z > 1 || Math.abs(pt.x) > 0.96 || Math.abs(pt.y) > 0.93) continue;
      const offset = pt.x * pt.x + pt.y * pt.y;
      const maxHp=a.maxHp??100;
      const important = a.id === lockId || a.deity || a.hp < maxHp || d < 17 * 17 || offset < .027;
      const rank = a.id === lockId ? -1 : !crowd ? d :
        (important ? 0 : 100000) + d + offset * 1150;
      const slot = entries.length;
      const item = pool[slot] ??= {};
      item.id = a.id;
      item.index = a.index;
      item.name = a.name;
      item.hp = a.hp;
      item.maxHp = maxHp;
      item.x = 0.5 * w * (pt.x + 1);
      item.y = 0.5 * h * (1 - pt.y);
      item.d = rank;
      item.important = important;
      entries.push(item);
    }
    entries.sort(compareDepth);
    for (const a of entries) {
      const {x, y, important} = a;
      const small = crowd && (!important || full >= cap);
      if (y < 52) continue;
      if (overlaps(x, y, small, w)) continue;
      const i = a.index,
        tag = markers[i] ?? document.createElement('div');
      if (!markers[i]) {
        markers[i] = tag;
        tag.className = 'rival-tag';
        tag.innerHTML =
          '<span></span><progress value="100" max="100" aria-label="' + a.name + '的生命"></progress>';
        pins.append(tag);
      }
      a.small = small;
      coords.push(a);
      used.add(i);
      if (lockId === a.id) target = tag;
      tag.toggleAttribute('data-far', small);
      if (!small) {
        full++;
        const label = a.name + (a.hp < a.maxHp ? ' ' + Math.ceil(a.hp) : '');
        if (tag.firstChild.textContent !== label) tag.firstChild.textContent = label;
        const title = a.name + '的生命';
        if (tag.lastChild.getAttribute('aria-label') !== title) tag.lastChild.setAttribute('aria-label', title);
        if (tag.lastChild.max !== a.maxHp) tag.lastChild.max = a.maxHp;
        if (tag.lastChild.value !== a.hp) tag.lastChild.value = a.hp;
      }
      tag.style.transform =
        'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,-100%)';
      if (tag.hidden) tag.hidden = false;
    }
    markers.forEach((m, i) => {
      if (!used.has(i) && !m.hidden) m.hidden = true;
    });
    if (marked !== target) {
      marked?.removeAttribute('data-target');
      target?.setAttribute('data-target','');
      marked = target;
    }
  };
}
