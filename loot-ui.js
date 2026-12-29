import * as T from 'three';

// The ground marker belongs to the scene. It is projected only in walking
// mode, so moving the camera cannot move the actual pickup point.
export function lootUi({ camera, walker, canvas, wildlife, equipment, notice }) {
  const root = document.querySelector('#gear');
  const pack = document.querySelector('#gear-total');
  const style = document.createElement('style');
  style.textContent = `
 #gear-meat{font-size:12px;color:var(--warm);white-space:nowrap}
 #gear-meat strong{font-size:15px;font-weight:500;margin-left:3px}
 #game-pick{pointer-events:auto;position:absolute;left:50%;top:33%;transform:translate(-50%,-50%);gap:9px;min-height:46px;background:#ffefd2;color:#402d1d;border-color:#fceacf;border-radius:30px;padding:7px 16px;font-size:14px;white-space:nowrap;box-shadow:0 5px 18px #131b1540}
 #game-pick kbd{font-size:13px;box-shadow:inset 0 0 0 1px #60341663}
 #game-pick svg{width:21px;height:21px}
 #game-pick small{font-size:11px;color:#72542d}
 #game-finder{position:absolute;inset:0;pointer-events:none;overflow:hidden}
 .game-pin{position:absolute;display:flex;align-items:center;white-space:nowrap;gap:6px;color:#fff5da;font-size:12px;letter-spacing:.045em;line-height:1;padding:6px 10px;background:#14241ddd;border-radius:18px;border:1px solid #ecdbaf70;transform:translate(-50%,-100%);text-shadow:0 1px 2px #0004}
 .game-pin svg{color:#ffd48f;width:15px;height:15px}
 .game-pin[data-ahead=true]:after{content:'';position:absolute;left:50%;bottom:-11px;transform:translateX(-50%);border:5px solid transparent;border-top-color:#ffefc4}
 .gear-open :is(#game-finder,#game-pick){visibility:hidden}
 @media(max-width:760px),(pointer:coarse){#game-pick kbd{display:none}#game-pick{font-size:13px;padding:7px 12px;gap:6px}
 #gear-meat{font-size:11px}#gear-meat strong{font-size:12px}#gear-total{gap:3px}#gear-total svg{display:none}#gear-title{font-size:25px}}
 @media(max-width:361px){#gear-pouch .gear-head{gap:5px}#gear-title{font-size:22px}#gear-total strong{font-size:13px}}
 `;
  const counter = document.createElement('span');
  counter.id = 'gear-meat';
  counter.innerHTML = '肉 <strong>0</strong> 份';
  pack.after(counter);
  const layer = document.createElement('div');
  layer.id = 'game-finder';
  layer.setAttribute('aria-hidden', 'true');
  const button = document.createElement('button');
  button.id = 'game-pick';
  button.hidden = true;
  button.setAttribute('aria-keyshortcuts', 'F');
  button.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 2 11h14l2-11ZM7 10l5-7 5 7M9 13v5m6-5v5"/></svg><span></span><small></small><kbd>F</kbd>';
  root.append(style, layer, button);
  const count = counter.querySelector('strong'),
    label = button.querySelector('span'),
    timer = button.querySelector('small');
  const scenePoint = new T.Vector3(),
    cameraPoint = scenePoint.clone(),
    markers = new Map();
  const text = (el, value) => {
    if (el.textContent !== value) el.textContent = value;
  };
  const clamp = T.MathUtils.clamp;
  function marker(id) {
    if (markers.has(id)) return markers.get(id);
    const pin = document.createElement('div');
    pin.className = 'game-pin';
    pin.innerHTML = '<svg viewBox="0 0 18 18"><path d="M9 2v14m-6-6 6 6 6-6"/></svg><span></span>';
    layer.append(pin);
    markers.set(id, pin);
    return pin;
  }
  function update() {
    text(count, String(wildlife.meat));
    const ready = !root.hidden && !equipment.open && walker.active && !walker.flying;
    const near = ready ? wildlife.nearestLoot() : null;
    button.hidden = !near;
    if (near) {
      button.dataset.id = near.id;
      text(label, '拾取' + near.name + '肉 × ' + near.amount);
      text(timer, Math.ceil(near.remaining) + ' 秒');
    }
    const show = ready && !equipment.aiming && !near;
    layer.hidden = !show;
    if (!show) return;
    const keep = new Set(),
      rects = [];
    const w = innerWidth,
      h = innerHeight;
    let closest = Infinity,
      arrow = null;
    for (const item of wildlife.drops) {
      if (!item.landed) continue;
      scenePoint.fromArray(item.point);
      const distance = scenePoint.distanceTo(walker.position);
      if (distance > 130) continue;
      scenePoint.y += 0.58;
      cameraPoint.copy(scenePoint).applyMatrix4(camera.matrixWorldInverse);
      scenePoint.project(camera);
      const x = (1 + scenePoint.x) * w * 0.5,
        y = (1 - scenePoint.y) * h * 0.5;
      if (cameraPoint.z >= 0 || x < 64 || x > w - 75 || y < 80 || y > h - 125) {
        if (distance < closest) {
          closest = distance;
          const dx = item.point[0] - walker.position.x,
            dz = item.point[2] - walker.position.z;
          arrow = { item, rotation: walker.viewYaw - Math.atan2(dx, dz) + Math.PI };
        }
        continue;
      }
      const el = marker(item.id);
      keep.add(item.id);
      text(el.lastChild, item.name + ' · ' + Math.round(distance) + ' m');
      let top = y;
      for (const p of rects) if (Math.abs(x - p.x) < 110 && Math.abs(top - p.top) < 32) top = p.top - 33;
      rects.push({ x, top });
      el.dataset.ahead = 'true';
      el.firstChild.style.transform = '';
      el.style.left = x.toFixed(1) + 'px';
      el.style.top = top.toFixed(1) + 'px';
    }
    if (arrow) {
      const el = marker(arrow.item.id);
      keep.add(arrow.item.id);
      text(el.lastChild, arrow.item.name + ' · ' + Math.round(closest) + ' m');
      el.dataset.ahead = 'false';
      el.firstChild.style.transform = 'rotate(' + arrow.rotation + 'rad)';
      el.style.left = '50%';
      el.style.top = h < 500 ? '37%' : '27%';
    }
    for (const [id, el] of markers)
      if (!keep.has(id)) {
        el.remove();
        markers.delete(id);
      }
  }
  function take() {
    if (root.hidden || equipment.open || button.hidden || walker.flying) return false;
    const result = wildlife.collect(button.dataset.id);
    if (result.ok) {
      notice('已拾取' + result.name + '肉 × ' + result.amount + ' · 背包共 ' + result.total + ' 份');
      canvas.focus({ preventScroll: true });
    }
    update();
    return true;
  }
  button.onclick = take;
  return { update, take };
}
