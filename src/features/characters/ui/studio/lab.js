import { featureStudio } from './features.js';
import { inspect } from './optics.js';
import { stage } from './stage.js';
import { V, D, cos, sin, smooth, max, clamp } from '../../rendering/human/sculpt.js';
import { makeActor, xray } from '../../rendering/human/rig.js';
import { macro } from './macro.js';
import { strands } from '../../rendering/human/hair.js';
import { controls, $, cams, btn, pad } from './controls.js';
import { precipitation } from './rain.js';
import { panels, cast, slug, updateStat } from './panels.js';
import { views, expression, posture, skinCurve, activeClip, camera } from './play.js';
Object.assign(cams, {
  面部: [-13, 4],
  侧面: [-86, 5],
  上身: [-23, 5],
  佩刀: [70, 13],
  全身: [-22, 6],
  背面: [164, 7],
  盔冠: [-19, 6],
  双眼: [0, 0],
  左眼: [8, 0],
  斜侧: [-36, 6],
  正面: [0, 4],
  发梢: [-15, 11],
  俯视: [0, 74],
  后脑: [166, 8],
  手背: [-6, 7],
  掌心: [178, 5],
  虎口: [-91, 6],
  指节: [-16, 27],
  指腹: [172, 7],
  手腕: [-72, 13],
  眼球分层: [-59, 10],
});
const app = stage($('gl')),
  bones = xray(app.scene),
  hair = strands(),
  rain = precipitation(app.scene);
const examine = inspect(app);
const s = {
  separation: 94,
  tab: 0,
  id: 4,
  move: 'idle',
  wire: false,
  light: 1,
  manual: false,
  x: 0,
  y: 0,
  closed: 0,
  glow: 100,
  reflect: true,
  preset: -1,
  curl: null,
  touch: [0, 0, 0, 0, 0],
  relief: true,
  legacy: false,
  fur: true,
  count: 100000,
  weather: 0,
  wind: 0,
  direction: 0,
  rain: 0,
  actualWet: 0,
  view: '面部',
  hero: 4,
  guard: 11,
  eye: 3,
  features: null,
};
let actor,
  collection = new Map(),
  beats = [],
  lastPhase = -1,
  blink = null,
  loaded = false,
  first = true;
const ctl = controls(app, { draw, click, input, key, onPlay, viewChanged, onSeek: onPlay, silence: () => {} }),
  { S } = ctl;
const features = featureStudio(app, ctl);
S.speed = 0.75;
ctl.transport();
function use(id) {
  if (actor) {
    features.release(actor);
    actor.root.visible = false;
  }
  if (!collection.has(id)) {
    let r = id === -1 ? macro(app.scene) : makeActor(id);
    if (id !== -1) app.scene.add(r.root);
    collection.set(id, r);
  }
  actor = collection.get(id);
  actor.root.visible = true;
  s.id = id;
}
function menu() {
  let top = $('side').scrollTop;
  s.view = S.view;
  panels(s);
  if ($('cast')) $('cast').onchange = e => ctl.go('person:' + e.target.value);
  if ($('gaze')) {
    let el = $('gaze');
    const where = e => {
      let r = el.getBoundingClientRect(),
        x = clamp((e.clientX - r.left) / r.width, 0.05, 0.95),
        y = clamp((e.clientY - r.top) / r.height, 0.08, 0.92);
      s.x = (x - 0.5) * 49;
      s.y = (0.5 - y) * 34;
      userEye();
      ctl.request();
    };
    el.onpointerdown = e => {
      el.setPointerCapture(e.pointerId);
      where(e);
    };
    el.onpointermove = e => {
      if (el.hasPointerCapture(e.pointerId)) where(e);
    };
  }
  $('side').scrollTop = top;
}
function viewChanged(label) {
  if (s.features) {
    s.view = label;
    features.stop();
    return;
  }
  if (s.tab === 2) {
    if ($('sections')) $('sections').hidden = label !== '眼球分层';
    if ($('onface')) $('onface').hidden = label === '眼球分层';
  }
  if (s.tab === 2 && label === '斜侧') {
    S.az = 32;
    S.el = 2;
  }
  if (s.tab === 5 && label === '侧面') {
    S.az = -90;
    S.el = 3;
  }
  if (s.tab === 5 && label === '斜侧') {
    S.az = -49;
    S.el = 4;
  }
  s.view = label;
  document
    .querySelectorAll('#side [data-act^="view:"]')
    .forEach(b => b.classList.toggle('on', b.dataset.act === 'view:' + S.view));
}
function choiceViews(label) {
  if (s.features) {
    features.views();
    return;
  }
  let options = views[s.tab];
  if (!s.tab && s.id === 6) options = ['面部', '全身', '侧面', '佩刀', '背面'];
  ctl.views(options, label || options[0]);
  viewChanged(S.view);
}
function clip(go = true) {
  const [end, segments] = s.features ? [480, features.beats] : activeClip(s);
  beats = segments;
  lastPhase = -1;
  $('beats').innerHTML = segments.map(([f, name], i) => btn(pad(i + 1) + '　' + name, 'frame:' + f)).join('');
  $('marks').innerHTML = segments.map(([f]) => '<i style="left:' + (100 * f) / end + '%"></i>').join('');
  ctl.clip(0, end, 0, go);
}
function page(i, target, detail = false) {
  s.features = i === 2 && detail ? features : null;
  if (s.features) features.reset();
  s.tab = i;
  s.wire = false;
  s.manual = false;
  s.curl = null;
  s.closed = 0;
  s.preset = -1;
  blink = null;
  s.move = i === 1 ? 'ready' : i === 5 ? 'run' : 'idle';
  let id = target ?? [s.hero, s.guard, s.eye, 3, -1, 3][i];
  if (i === 2) s.eye = id;
  use(id);
  choiceViews();
  S.speed = s.features || i === 5 ? 0.5 : i === 4 ? 0.75 : 1;
  ctl.transport();
  clip();
  menu();
  $('side').scrollTop = 0;
  if (!first && innerWidth <= 880) $('work').scrollIntoView({ block: 'start', behavior: 'instant' });
  first = false;
  const kind = s.features ? '五官' : ['造型', '守军', '视线', '发丝', '手部', '跑姿'][i];
  document.title = kind + ' · 观山村人物试演';
  const selected = document.querySelector('#nav .on');
  if (selected?.offsetLeft + selected?.offsetWidth > $('nav').clientWidth)
    $('nav').scrollLeft = selected.offsetLeft - $('nav').clientWidth / 2;
  if (i === 0) $('nav').scrollLeft = 0;
}
function activate(k, on) {
  document.querySelectorAll('[data-act="' + k + '"]').forEach(b => b.classList.toggle('on', on));
}
function cancelBlink() {
  blink = null;
}
function userEye() {
  ctl.play(false);
  if (!s.manual) s.closed = 0;
  s.manual = true;
  cancelBlink();
  activate('auto', false);
}
function onPlay() {
  s.features?.play();
  if (s.tab === 2 && s.manual) {
    s.manual = false;
    s.closed = 0;
    blink = null;
    activate('auto', true);
  }
  if (s.tab === 4 && s.curl) {
    s.curl = null;
    s.preset = -1;
    menu();
  }
}
function click(k, v) {
  let n = Number(v),
    refresh = true;
  if (k === 'features') {
    page(2, s.id, !!n);
    return;
  }
  if (s.features && features.click(k, v)) {
    if (k === 'part') {
      const current = S.frame;
      clip(S.playing);
      ctl.seek(current, false);
    }
    menu();
    return;
  }
  if (k === 'tab') {
    if (n === s.tab) return;
    if (n === 2 && s.tab < 2) s.eye = s.id;
    if (n !== 2 && s.tab === 2) s.eye = 3;
    page(n);
    return;
  } else if (k === 'person') {
    if (s.tab === 0) s.hero = n;
    else if (s.tab === 1) s.guard = n;
    else s.eye = n;
    use(n);
    if (s.tab < 2) {
      choiceViews(s.tab === 0 ? '面部' : '全身');
      clip();
    }
  } else if (k === 'motion') {
    s.move = v;
    clip();
    if (v === 'walk') choiceViews('全身');
  } else if (k === 'frame') {
    s.features?.jump();
    s.manual = false;
    s.curl = null;
    s.preset = -1;
    cancelBlink();
    ctl.seek(n);
  } else if (k === 'auto') {
    s.manual = false;
    s.closed = 0;
    s.curl = null;
    s.preset = -1;
    cancelBlink();
    ctl.seek(0, false);
    ctl.play(true);
  } else if (k === 'center') {
    userEye();
    s.x = s.y = s.closed = 0;
  } else if (k === 'blink') {
    if (S.view === '眼球分层') ctl.go('view:双眼');
    const [x, y] = expression(s, S.frame);
    s.x = x;
    s.y = y;
    s.closed = 0;
    userEye();
    const token = { time: performance.now(), elapsed: 0 };
    blink = token;
    function tick(now) {
      if (blink !== token) return;
      token.elapsed += max(0, now - token.time) * S.speed;
      token.time = now;
      const t = token.elapsed;
      s.closed = 100 * smooth(t, 0, 129) * (1 - smooth(t, 177, 387));
      if (t < 420) requestAnimationFrame(tick);
      else {
        s.closed = 0;
        blink = null;
      }
      ctl.request();
    }
    requestAnimationFrame(tick);
  } else if (k === 'light') s.light = n;
  else if (k === 'fur') s.fur = !s.fur;
  else if (k === 'reflections') s.reflect = !s.reflect;
  else if (k === 'wire') s.wire = !s.wire;
  else if (k === 'legacy') s.legacy = !!n;
  else if (k === 'count') s.count = n * 10000;
  else if (k === 'weather') {
    s.weather = n;
    s.rain = [0, 0, 86][n];
    s.direction = n === 2 ? -12 : 0;
    s.wind = [0, 5, 6][n];
    s.actualWet = s.rain / 100;
  } else if (k === 'grip') {
    ctl.play(false);
    s.preset = n;
    s.curl = [
      [0, 0, 0, 0, 0],
      [0.43, 0.354, 0.42, 0.49, 0.54],
      [1, 1, 1, 1, 1],
    ][n].slice();
  } else if (k === 'muscle') s.relief = !s.relief;
  else refresh = false;
  if (refresh) menu();
}
function input(k, n) {
  if (s.features) return features.input(k, n);
  if (k === 'closed') {
    if (!s.manual) [s.x, s.y] = expression(s, S.frame);
    userEye();
    s.closed = n;
  } else if (k === 'separation') {
    s.separation = n;
  } else if (k === 'glow') {
    s.glow = n;
    s.reflect = true;
    activate('reflections', true);
  } else if (/^d[0-4]$/.test(k)) {
    ctl.play(false);
    if (!s.curl) s.curl = s.touch.slice();
    s.curl[Number(k[1])] = n * 0.01;
    s.preset = -1;
    activate('auto', false);
    for (let i = 0; i < 3; i++) activate('grip:' + i, false);
  } else {
    s[k] = n;
    if (k === 'rain') s.actualWet = n / 100;
    s.weather = -1;
    for (let i = 0; i < 3; i++) activate('weather:' + i, false);
  }
}
function key(e) {
  if (e.target === $('gaze') && e.key.startsWith('Arrow')) {
    userEye();
    s.x = clamp(s.x + ({ ArrowLeft: -2, ArrowRight: 2 }[e.key] || 0), -22, 22);
    s.y = clamp(s.y + ({ ArrowDown: -2, ArrowUp: 2 }[e.key] || 0), -14, 14);
    ctl.request();
    return true;
  }
  if (e.code === 'KeyF') {
    ctl.go('full');
    return true;
  }
  if (e.code === 'KeyR') {
    ctl.view(S.view);
    viewChanged(S.view);
    return true;
  }
  if (e.code === 'KeyB' && s.tab === 2 && !s.features) {
    ctl.go('blink');
    return true;
  }
  return false;
}
function setMeter(k, v) {
  const out = $('out-' + k);
  if (!out) return;
  const ref = document.querySelector('[data-range="' + k + '"]');
  ref.value = v;
  out.textContent = v + ref.dataset.unit;
}
function info(f) {
  let idx = 0;
  for (let j = 0; j < beats.length; j++) if (f >= beats[j][0]) idx = j;
  if (lastPhase !== idx) {
    lastPhase = idx;
    [...$('beats').children].forEach((b, i) => b.classList.toggle('current', i === idx));
  }
  const name = s.features
    ? features.title
    : s.tab < 2
      ? cast[s.id]
      : ['', '', '眼神与眨眼', '斜刘海', '手部肌理', '奔跑摆臂'][s.tab];
  $('title').textContent = name;
  $('above').textContent = s.features
    ? '03　/　五官试演'
    : pad(s.tab + 1) + '　/　' + ['角色近看', '南天门', '眼部近看', '风雨试演', '屈伸试演', '步态拆解'][s.tab];
  let act = beats[idx][1];
  if (s.tab === 4 && s.curl) act = ['展开', '松握', '握拳'][s.preset] || '单指调节';
  if (s.tab === 2 && s.manual) act = blink ? '眨眼' : '手动控制';
  $('phase').textContent =
    features.section && s.features
      ? features.section
      : s.tab === 5
        ? (s.legacy ? '初版' : '本轮') + ' · ' + act
        : s.tab === 2
          ? cast[s.id] + ' · ' + act
          : act;
}
const center = V(),
  light = V();
function draw(dt, staticPose) {
  let f = S.frame,
    t = f / 60,
    id = s.id;
  actor.root.visible = true;
  const hand = s.tab === 4,
    temple = s.tab === 1,
    eye = s.tab === 2 && !s.features,
    hairMode = s.tab === 3;
  let az = s.features ? features.angle : s.light === 1 ? 44 : s.light === -1 ? -58 : 0;
  light.set(sin(az * D) * 5.5, 3.9, cos(az * D) * 5.5);
  app.key.intensity = s.light === 0 ? 1.95 : 2.29;
  app.rim.intensity = hand ? 2.16 : 3.26;
  app.fill.intensity = 0.57;
  app.fill.position.set(s.light > 0 ? -4 : 3.8, 1.1, 4);
  app.rim.position.set(s.light > 0 ? -3.4 : 3.4, 3, -3.8);
  hair.object.visible = false;
  let wind = V();
  if (hand) {
    s.touch = s.curl || skinCurve(f);
    actor.l.relief = s.relief;
    actor.curl(s.touch);
    actor.root.updateMatrixWorld(true);
    s.touch.forEach((w, i) => setMeter('d' + i, Math.round(w * 100)));
  } else {
    const p = posture(s, f);
    const e = s.features?.sample();
    const [x, y, b] = e ? [e.x, e.y, e.blink] : expression(s, f);
    if (e) Object.assign(p, { look: 0, nod: 0, tilt: 0, pitch: 0, roll: 0, yaw: 0, hipTurn: 0 });
    actor.pose(p, f, { x, y, blink: b, sun: light, reflect: s.reflect ? s.glow * 0.01 : 0, expression: e });
    if (id === 4) actor.face.fur?.(t, light, 0.35, s.fur);
    if ([3, 5, 6].includes(id)) {
      let quick = staticPose || !S.playing || !hairMode;
      hair.object.visible = true;
      let u = hair.update(actor, t, dt * S.speed, {
        count: hairMode ? s.count : 100000,
        speed: hairMode ? s.wind : s.tab === 5 ? 1.75 : 0.17,
        dir: hairMode ? s.direction : s.tab === 5 ? 89 : 4,
        rainfall: hairMode ? s.rain / 100 : 0,
        wet: hairMode ? s.actualWet : 0,
        sun: light,
        staticPose: quick,
      });
      if (hairMode) {
        s.actualWet = u;
        wind.set(cos(s.direction * D) * s.wind * 0.39, 0, -sin(s.direction * D) * s.wind * 0.39);
        updateStat('hairStats', {
          实际绘制: s.count.toLocaleString('en-US') + ' 根',
          湿润度: Math.round(u * 100) + ' %',
        });
      }
    }
    if (s.features) features.focus(actor, hair, e);
    if (eye && $('pupil')) {
      $('pupil').style.left = clamp(50 + (x / 49) * 100, 5, 95) + '%';
      $('pupil').style.top = clamp(50 - (y / 34) * 100, 8, 92) + '%';
      $('xy').textContent = Math.round(x) + '°  /  ' + Math.round(y) + '°';
      setMeter('closed', Math.round(100 * b));
    }
    if (s.tab === 5) {
      let [a, c] = actor.sides.map(l => l.flex);
      updateStat('angles', {
        右肘: a.elbow.toFixed(1) + '°',
        左肘: c.elbow.toFixed(1) + '°',
        右腕: a.wrist.toFixed(1) + '°',
        左腕: c.wrist.toFixed(1) + '°',
      });
    }
  }
  if (!s.features) camera(ctl, s, actor);
  examine(actor, eye && S.view === '眼球分层', s.separation, ctl);
  const full =
    ['全身', '侧面', '正面', '背面', '斜侧'].includes(S.view) &&
    (temple || s.tab === 5 || (s.tab === 0 && S.view !== '侧面'));
  app.floor.visible = app.discs.visible = full;
  app.scene.fog.density = full ? 0.069 : 0.05;
  app.camera.getWorldDirection(center);
  center.multiplyScalar((app.size * 0.5) / Math.tan(15 * D)).add(app.camera.position);
  app.key.target.position.copy(center);
  app.key.position.copy(center).add(light);
  let d = max(0.227, app.size * 0.81);
  Object.assign(app.key.shadow.camera, { left: -d, right: d, top: d, bottom: -d, near: 2, far: 12 });
  app.key.shadow.camera.updateProjectionMatrix();
  app.key.shadow.normalBias = clamp(d * 0.0025, 0.00037, 0.004);
  app.key.shadow.bias = -0.000049;
  rain(t, center, wind, hairMode ? s.rain / 100 : 0);
  bones(actor, s.wire && (hand || s.tab === 5), hand ? 'hand' : 'body');
  info(f);
}
const query = new URLSearchParams(location.search);
const inspectMode = query.get('inspect') === '1';
if (inspectMode)
  window.review = {
    app,
    ctl,
    state: s,
    collection,
    get actor() {
      return actor;
    },
    hair,
    page,
    frame(f) {
      ctl.seek(f);
      ctl.paint(true);
    },
    render(f, az, el, zoom = 1) {
      S.az = az;
      S.el = el;
      S.zoom = zoom;
      ctl.seek(f);
      ctl.paint(true);
    },
  };
function route() {
  if (location.hash === '#features') page(2, s.eye, true);
  else page(max(0, slug.indexOf(location.hash.slice(1) || 'eyes')));
}
window.addEventListener('hashchange', route);
function start() {
  if (loaded) return;
  loaded = true;
  const initial = Number(query.get('figure'));
  if (Object.hasOwn(cast, initial)) {
    s.eye = initial;
    if (initial >= 9) s.guard = initial;
    else if (initial !== 3) s.hero = initial;
  }
  route();
  ctl.start();
  if (inspectMode) window.ready = true;
}
start();
