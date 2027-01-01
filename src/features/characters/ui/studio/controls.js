import { V, clamp, min, max } from '../../rendering/human/sculpt.js';
export const $ = s => document.querySelector('#' + s);
export const pad = n => String(n).padStart(2, '0');
export const btn = (label, id, act = false, title = '') =>
  '<button data-act="' +
  id +
  '" class="' +
  (act ? 'on' : '') +
  '"' +
  (title ? ' title="' + title + '"' : '') +
  '>' +
  label +
  '</button>';
export const meter = (label, id, x, a, b, step, unit = '') =>
  '<label class="meter">' +
  label +
  '<output class="data" id="out-' +
  id +
  '">' +
  x +
  unit +
  '</output><input data-range="' +
  id +
  '" data-unit="' +
  unit +
  '" type="range" aria-label="' +
  label +
  '" min="' +
  a +
  '" max="' +
  b +
  '" step="' +
  step +
  '" value="' +
  x +
  '"></label>';
export const select = (list, key, selected) =>
  '<select aria-label="选择人物" id="' +
  key +
  '">' +
  list
    .map((name, i) => '<option value="' + i + '" ' + (selected === i ? 'selected' : '') + '>' + name + '</option>')
    .join('') +
  '</select>';
export const row = html => '<div class="row">' + html + '</div>';
let toastId;
export function tip(s) {
  $('msg').innerText = s;
  clearTimeout(toastId);
  toastId = setTimeout(() => ($('msg').innerText = ''), 1700);
}
export const cams = {
  斜侧: [-59, 10],
  侧面: [-90, 6],
  正面: [0, 5],
  背面: [180, 8],
  俯视: [-90, 78],
  握刀: [-50, 20],
  面部: [-10, 3],
  五指: [19, 2],
  全身: [24, 7],
  后侧: [137, 9],
  近景: [-44, 17],
  远景: [-51, 38],
  跟随: [157, 18],
  顶视: [0, 88],
};
export function controls(app, design) {
  const S = {
    playing: false,
    speed: 0.5,
    frame: 0,
    start: 0,
    end: 144,
    loop: true,
    zoom: 1,
    az: -59,
    el: 10,
    view: '斜侧',
    pan: V(),
    drag: false,
  };
  const pointer = new Map(),
    canvas = $('gl');
  let dirty = true,
    t0 = performance.now(),
    lastDraw = 0;
  function request() {
    dirty = true;
  }
  function play(v) {
    if (v && S.frame >= S.end) S.frame = S.start;
    if (v && !S.playing) design.onPlay?.();
    S.playing = v;
    t0 = performance.now();
    $('play').innerHTML =
      '<svg viewBox="0 0 24 24">' +
      (v ? '<path d="M7 5h3v14H7zm7 0h3v14h-3z"/>' : '<path d="M7 4l13 8-13 8z"/>') +
      '</svg>';
    $('play').setAttribute('aria-label', v ? '暂停' : '播放');
    request();
  }
  function seek(v, pause = true) {
    if (pause) play(false);
    S.frame = clamp(v, S.start, S.end);
    request();
  }
  function step(d) {
    design.onSeek?.();
    seek(Math.round(S.frame) + d);
  }
  function clip(start, end, at = start, autoplay = true) {
    S.start = start;
    S.end = end;
    S.frame = clamp(at, start, end);
    $('scrub').min = start;
    $('scrub').max = end;
    play(autoplay);
  }
  function view(label, reset = true) {
    S.view = label;
    [S.az, S.el] = cams[label] || [-47, 11];
    if (reset) {
      S.zoom = 1;
      S.pan.set(0, 0, 0);
    }
    document
      .querySelectorAll('[data-act^="view:"]')
      .forEach(b => b.classList.toggle('on', b.dataset.act === 'view:' + label));
    request();
  }
  function views(list, label) {
    $('views').innerHTML =
      list.map(v => btn(v, 'view:' + v, v === label)).join('') +
      '<span class="sub">拖动旋转 · 滚轮缩放 · 双击复位</span>';
    view(label);
  }
  function camera(center, size, mobileSize = size) {
    app.look(center.clone().add(S.pan), S.az, S.el, max(size, mobileSize / app.camera.aspect) * S.zoom);
  }
  function transport() {
    $('speeds').innerHTML = [0.1, 0.25, 0.5, 0.75, 1, 1.5].map(s => btn(s + '×', 'speed:' + s, s === S.speed)).join('');
    $('loop').textContent = S.loop ? '↻ 循环' : '单次';
    $('loop').classList.toggle('on', S.loop);
  }
  const seconds = design.seconds ?? (frame => frame / 60);
  const poseFrame = design.poseFrame ?? (t => t * 60);
  function update() {
    let f = Math.round(S.frame);
    $('scrub').value = f;
    $('scrub').style.setProperty('--seek', ((S.frame - S.start) / (S.end - S.start)) * 100 + '%');
    $('clock').innerHTML =
      (seconds(S.frame) - seconds(S.start)).toFixed(2) +
      ' / ' +
      (seconds(S.end) - seconds(S.start)).toFixed(2) +
      ' s <small> · ' +
      f +
      ' 帧</small>';
  }
  function paint(staticPose = false, dt = 0.016) {
    const { clientWidth: w, clientHeight: h } = $('stage');
    app.resize(w, h);
    design.draw(dt, staticPose);
    update();
    app.draw();
    dirty = false;
  }
  function frame(now) {
    // The first queued RAF timestamp can predate a slow model build or
    // the most recent play/resume call. Never rewind the playback clock.
    now = max(t0, now);
    if (document.hidden) {
      t0 = now;
      return;
    }
    let dt = min(0.115, (now - t0) / 1000);
    t0 = now;
    if (S.playing) {
      const time = seconds(S.frame) + dt * S.speed;
      const end = seconds(S.end),
        start = seconds(S.start);
      let x = poseFrame(time);
      if (time > end) {
        if (S.loop) {
          x = poseFrame(start + ((time - end) % (end - start)));
          design.onLoop?.();
        } else {
          x = S.end;
          play(false);
        }
      }
      S.frame = x;
      dirty = true;
    }
    if (dirty || design.active?.()) {
      paint(false, min(0.1, (now - lastDraw) / 1000));
      lastDraw = now;
    }
  }
  function loop(now) {
    frame(now);
    requestAnimationFrame(loop);
  }
  function go(id) {
    const [key, v] = id.split(':');
    if (key === 'view') {
      view(v);
      design.viewChanged?.(v);
    } else if (key === 'speed') {
      S.speed = Number(v);
      transport();
    } else if (key === 'full') {
      document.body.classList.toggle('full');
      $('tools').querySelector('[data-act=full]').textContent = document.body.classList.contains('full')
        ? '展开面板'
        : '大画面';
    } else if (key === 'zoom') S.zoom = clamp(S.zoom * Number(v), 0.27, 3.1);
    else design.click(key, v);
    request();
  }
  $('reset').onclick = () => {
    design.onSeek?.();
    seek(S.start, false);
  };
  $('play').onclick = () => play(!S.playing);
  $('prev').onclick = () => step(-1);
  $('next').onclick = () => step(1);
  $('loop').onclick = () => {
    S.loop = !S.loop;
    transport();
  };
  $('scrub').oninput = e => {
    design.onSeek?.();
    seek(+e.target.value);
  };
  document.addEventListener('click', e => {
    let b = e.target.closest('[data-act]');
    if (b && !b.disabled) go(b.dataset.act);
  });
  document.addEventListener('input', e => {
    let el = e.target,
      r = el.dataset.range;
    if (!r) return;
    $('out-' + r).innerText = el.value + el.dataset.unit;
    design.input(r, Number(el.value));
    request();
  });
  document.addEventListener('keydown', e => {
    if (
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      e.isComposing ||
      e.target.matches('textarea,input:not([type=range]),select')
    )
      return;
    if (design.key?.(e)) {
      e.preventDefault();
      return;
    }
    if (e.target.matches('input') && e.code !== 'Space') return;
    if (e.code === 'Space' && !e.repeat) play(!S.playing);
    else if (e.code === 'ArrowLeft') step(e.shiftKey ? -5 : -1);
    else if (e.code === 'ArrowRight') step(e.shiftKey ? 5 : 1);
    else if (e.code === 'Home') {
      design.onSeek?.();
      seek(S.start);
    } else if (e.code === 'End') {
      design.onSeek?.();
      seek(S.end);
    } else if (e.code === 'Escape' && document.body.classList.contains('full')) go('full');
    else return;
    e.preventDefault();
  });
  canvas.onpointerdown = e => {
    pointer.set(e.pointerId, e);
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = e => pointer.delete(e.pointerId);
  const distance = () => {
    const [a, b] = [...pointer.values()];
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  };
  canvas.onpointermove = e => {
    const o = pointer.get(e.pointerId);
    if (!o) return;
    let d = pointer.size === 2 ? distance() : 0;
    pointer.set(e.pointerId, e);
    let dx = e.clientX - o.clientX,
      dy = e.clientY - o.clientY;
    if (pointer.size === 2) S.zoom = clamp((S.zoom * d) / max(distance(), 1), 0.27, 3.1);
    else if (e.shiftKey || e.buttons === 2) {
      let k = app.size / max(1, canvas.clientHeight);
      S.pan.add(V(-dx * k, dy * k, 0).applyQuaternion(app.camera.quaternion));
    } else {
      S.az -= dx * 0.38;
      S.el = clamp(S.el + dy * 0.28, -48, 89);
      document.querySelectorAll('#views button').forEach(b => b.classList.remove('on'));
    }
    request();
  };
  canvas.onwheel = e => {
    e.preventDefault();
    S.zoom = clamp(S.zoom * Math.exp(0.0016 * e.deltaY), 0.27, 3.1);
    request();
  };
  canvas.ondblclick = () => go('view:' + S.view);
  canvas.oncontextmenu = e => e.preventDefault();
  new ResizeObserver(request).observe(canvas);
  document.addEventListener('visibilitychange', () => {
    t0 = performance.now();
    if (document.hidden) design.silence?.();
  });
  transport();
  play(false);
  return {
    S,
    paint,
    play,
    clip,
    seek,
    step,
    view,
    views,
    camera,
    request,
    transport,
    go,
    start() {
      paint(true);
      $('loading').remove();
      t0 = performance.now();
      requestAnimationFrame(loop);
    },
  };
}
