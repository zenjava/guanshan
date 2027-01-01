import { gazeTracker } from './gaze.js';
import { featureStudio } from './features.js';
import {
  practice,
  MOVEMENT,
  COMBO,
  practiceClip,
  practiceStage,
  practiceControls,
  practiceViews,
  seconds,
  poseFrame,
} from './practice.js';
import { roles, sequence } from './clips.js';
import { inspect } from './optics.js';
import { stage } from './stage.js';
import { V, D, cos, sin, smooth, max, clamp } from '../../rendering/human/sculpt.js';
import { makeActor, xray } from '../../rendering/human/rig.js';
import { macro } from './macro.js';
import { palmStudy } from './palm.js';
import { strands } from '../../rendering/human/hair.js';
import { controls, $, cams, btn, pad } from './controls.js';
import { precipitation } from './rain.js';
import { panels, cast, slug, updateStat } from './panels.js';
import { views, expression, posture, activeClip, camera } from './play.js';
Object.assign(cams, {
  实战: [-169, 10],
  脚步: [-68, 8],
  握刀: [-72, 15],
  双手: [-27, 19],
  颈部: [-56, 8],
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
  手腕: [-72, 13],
  眼球分层: [-59, 10],
});
const app = stage($('gl')),
  bones = xray(app.scene),
  hair = strands(),
  rain = precipitation(app.scene);
const examine = inspect(app);
const s = {
  runner: 3,
  stage: -1,
  link: -1,
  part: -1,
  fast: true,
  trace: true,
  steps: false,
  zone: false,
  focus: 'body',
  neck: 5,
  neckTurn: 0,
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
  breeze: 0,
  wind: 0,
  direction: 0,
  rain: 0,
  actualWet: 0,
  view: '面部',
  hero: 4,
  guard: 11,
  eye: 3,
  features: null,
  palm: null,
  gaze: gazeTracker(),
};
let rehearsal;
let actor,
  collection = new Map(),
  beats = [],
  lastPhase = -1,
  blink = null,
  loaded = false,
  first = true;
const ctl = controls(app, {
    draw,
    click,
    input,
    key,
    onPlay,
    viewChanged,
    active: s.gaze.active,
    onSeek: onPlay,
    silence: () => {},
    seconds: frame => seconds(s, frame),
    poseFrame: t => poseFrame(s, t),
  }),
  { S } = ctl;
const features = featureStudio(app, ctl);
S.speed = 0.75;
ctl.transport();
function use(id) {
  if (actor) {
    actor.release?.();
    features.release(actor);
    actor.root.visible = false;
  }
  if (!collection.has(id)) {
    let r = id === -1 ? macro(app) : makeActor(id);
    if (id !== -1) app.scene.add(r.root);
    collection.set(id, r);
  }
  actor = collection.get(id);
  actor.root.visible = true;
  s.id = id;
}
function target(x, y) {
  const wasSequence = s.gaze.mode === 'sequence';
  const frame = S.frame,
    playing = S.playing;
  s.gaze.target(x, y, frame / 60);
  if (wasSequence) {
    clip(playing);
    ctl.seek(frame, false);
  }
  s.manual = false;
  cancelBlink();
  for (const mode of ['sequence', 'natural', 'target']) activate('eyeMode:' + mode, s.gaze.mode === mode);
  ctl.request();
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
        x = (e.clientX - r.left) / r.width,
        y = (e.clientY - r.top) / r.height;
      target((x - 0.5) * 58, (0.5 - y) * 32);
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
  if (s.palm) s.palm.view(label);
  if (s.features) {
    s.view = label;
    features.stop();
    return;
  }
  if (s.tab === 2) {
    if ($('sections')) $('sections').hidden = label !== '眼球分层';
    if ($('onface')) $('onface').hidden = label === '眼球分层';
  }
  if (s.tab === 2 && label === '面部') {
    S.az = 0;
    S.el = 1;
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
  let options = practice(s) ? practiceViews(s) : views[s.tab];
  if (!s.tab && s.id === 6) options = ['面部', '全身', '侧面', '佩刀', '背面'];
  ctl.views(options, label || options[0]);
  viewChanged(S.view);
}
function clip(go = true) {
  const [start, end, segments] = s.features ? [0, 480, features.beats] : practice(s) ? practiceClip(s) : [0, ...activeClip(s)];
  beats = segments;
  lastPhase = -1;
  $('beats').innerHTML = segments.map(([f, name], i) => btn(pad(i + 1) + '　' + name, 'frame:' + f)).join('');
  $('marks').innerHTML = segments
    .map(([f]) => '<i style="left:' + (100 * (f - start)) / (end - start) + '%"></i>')
    .join('');
  ctl.clip(start, end, start, go);
}
function page(i, target, detail = false) {
  s.gaze.clear();
  s.features = i === 2 && detail ? features : null;
  if (s.features) features.reset();
  s.tab = i;
  s.palm = i === 4 ? palmStudy(ctl, s, clip, menu) : null;
  rehearsal?.reset();
  s.part = s.stage = s.link = -1;
  s.neckTurn = 0;
  s.focus = 'body';
  if (practice(s)) rehearsal ??= practiceStage(app);
  s.wire = false;
  s.manual = false;
  s.curl = null;
  s.closed = 0;
  s.preset = -1;
  blink = null;
  s.move = i === 1 ? 'ready' : i === 5 || i === MOVEMENT ? 'run' : i === COMBO ? 'combo' : 'idle';
  let id = target ?? [s.hero, s.guard, s.eye, 3, -1, 3, s.runner, 0][i];
  if (i === 2) s.eye = id;
  use(id);
  choiceViews(i === 2 && location.hash === '#gaze' ? '面部' : undefined);
  S.speed = s.features || practice(s) || i === 5 ? 0.5 : i === 4 ? 0.25 : 1;
  ctl.transport();
  clip();
  menu();
  $('side').scrollTop = 0;
  if (!first && innerWidth <= 880) $('work').scrollIntoView({ block: 'start', behavior: 'instant' });
  first = false;
  const kind = s.features ? '五官' : ['造型', '守军', '视线', '发丝', '手部', '跑姿', '动作拆解', '四段突刺'][i];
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
  s.palm?.resume();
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
  if (practice(s) && practiceControls(s, ctl, k, v, { clip, views: choiceViews, menu, use })) return;
  let n = Number(v),
    refresh = true;
  if (s.palm?.click(k, v)) {
    menu();
    return;
  }
  if (k === 'eyeMode') {
    s.manual = false;
    cancelBlink();
    if (v === 'target') target(s.gaze.targetX ?? 0, s.gaze.targetY ?? 0);
    else {
      const frame = S.frame;
      s.gaze.clear(v);
      clip(S.playing);
      ctl.seek(frame % S.end, false);
    }
    menu();
    return;
  }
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
    if (n === MOVEMENT && s.tab < 2) s.runner = s.id;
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
    target(0, 0);
    s.x = s.y = s.closed = 0;
  } else if (k === 'blink') {
    if (S.view === '眼球分层') ctl.go('view:双眼');
    if (s.gaze.mode !== 'sequence') {
      ctl.seek(135);
      ctl.play(true);
      return;
    }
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
  } else if (k === 'light') {
    if (s.tab === 2) s.gaze.light = n === -1 ? -58 : n * 44;
    else s.light = n;
  } else if (k === 'fur') s.fur = !s.fur;
  else if (k === 'reflections') s.reflect = !s.reflect;
  else if (k === 'wire') s.wire = !s.wire;
  else if (k === 'legacy') s.legacy = !!n;
  else if (k === 'count') s.count = n * 10000;
  else if (k === 'breeze') s.breeze = n;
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
  if (k === 'gazeLight') {
    s.gaze.light = n;
    for (const direction of [-1, 0, 1]) activate('light:' + direction, direction === Math.sign(n));
    return;
  }
  if (k === 'range') {
    s.gaze.range = n;
    target(s.gaze.targetX ?? 0, s.gaze.targetY ?? 0);
    return;
  }
  if (k === 'scale') {
    s.gaze.scale = n;
    return;
  }
  if (k === 'closed') {
    if (!s.manual) [s.x, s.y] = expression(s, S.frame);
    userEye();
    s.closed = n;
  } else if (k === 'separation') {
    s.separation = n;
  } else if (k === 'neckTurn') {
    s.neckTurn = n;
    ctl.play(false);
  } else if (k === 'glow') {
    s.glow = n;
    s.reflect = true;
    activate('reflections', true);
  } else if (/^d[0-4]$/.test(k)) {
    ctl.play(false);
    s.palm.adjust();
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
    target(
      (s.gaze.targetX ?? 0) + ({ ArrowLeft: -3.19, ArrowRight: 3.19 }[e.key] || 0),
      (s.gaze.targetY ?? 0) + ({ ArrowDown: -1.92, ArrowUp: 1.92 }[e.key] || 0)
    );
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
  if (e.code === 'KeyB' && s.palm) {
    ctl.go('wire');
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
  if (practice(s)) {
    const step = sequence(s);
    $('title').textContent = step.name;
    $('above').textContent = roles[s.id] + '　/　' + (s.tab === COMBO ? '三尖两刃刀' : '动作拆解');
    $('phase').textContent = beats[idx][1];
    return;
  }
  const name = s.features
    ? features.title
    : s.tab < 2
      ? cast[s.id]
      : ['', '', '眼神与眨眼', '斜刘海', '手部肌理', '奔跑摆臂'][s.tab];
  $('title').textContent = s.palm?.title ?? name;
  $('above').textContent = s.features
    ? '03　/　五官试演'
    : pad(s.tab + 1) + '　/　' + ['角色近看', '南天门', '眼部近看', '风雨试演', '屈伸试演', '步态拆解'][s.tab];
  let act = beats[idx][1];
  if (s.palm?.section) act = '弧边厚度　' + actor.web.thickness.toFixed(1) + ' mm';
  if (s.tab === 4 && s.curl) act = ['展开', '松握', '握拳'][s.preset] || '单指调节';
  if (s.tab === 2 && s.gaze.mode === 'target') act = '指定目标';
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
  const az = s.features ? features.angle : eye ? s.gaze.light : s.light === 1 ? 44 : s.light === -1 ? -58 : 0;
  light.set(sin(az * D) * 5.5, 3.9, cos(az * D) * 5.5);
  app.key.intensity = az === 0 ? 1.95 : 2.29;
  app.rim.intensity = hand ? 2.16 : 3.26;
  app.fill.intensity = 0.57;
  app.fill.position.set(az > 0 ? -4 : 3.8, 1.1, 4);
  app.rim.position.set(az > 0 ? -3.4 : 3.4, 3, -3.8);
  hair.object.visible = false;
  const breeze = s.tab === 0 || practice(s) ? s.breeze : 0;
  const rainfall = hairMode ? s.rain / 100 : breeze === 2 ? 0.86 : 0;
  const running = s.tab === 5 || s.move === 'run';
  const speed = hairMode ? s.wind : breeze === 2 ? 9.1 : breeze === 1 ? 5.4 : running ? 3.4 : 0;
  const direction = hairMode ? s.direction : running ? 89 : 10;
  const wind = V(cos(direction * D) * speed * 0.39, 0, -sin(direction * D) * speed * 0.39);
  if (hand) {
    s.palm.sample(actor, f);
    s.touch.forEach((w, i) => setMeter('d' + i, Math.round(w * 100)));
  } else {
    const p = practice(s) ? rehearsal.draw(s, actor, f) : posture(s, f);
    const e = s.features?.sample() ?? (eye ? s.gaze.sample(t, dt * S.speed, staticPose, s.manual, s.closed) : null);
    const [x, y, b] = e ? [e.x, e.y, e.blink] : expression(s, f);
    if (e) Object.assign(p, { look: e.yaw, nod: e.nod, tilt: e.tilt, pitch: 0, roll: 0, yaw: 0, hipTurn: 0 });
    const settings = { x, y, blink: b, sun: light, reflect: s.reflect ? s.glow * 0.01 : 0, expression: e };
    if (s.tab === MOVEMENT && s.move === 'watch') Object.assign(settings, { neck: s.neck, bend: s.neckTurn });
    actor.pose(p, f, settings);
    if (id === 4) actor.face.fur?.(t, light, speed * 0.21, s.fur);
    if ([0, 3, 5, 6, 8].includes(id)) {
      const quick = staticPose || !S.playing;
      const close = (['面部', '上身', '发梢', '斜侧', '侧面'].includes(S.view) && !practice(s)) || eye;
      hair.object.visible = true;
      let u = hair.update(actor, t, dt * S.speed, {
        count: hairMode ? s.count : close ? 100000 : 22000,
        speed,
        dir: direction,
        rainfall,
        wet: hairMode ? s.actualWet : rainfall,
        sun: light,
        staticPose: quick,
      });
      if (hairMode) {
        s.actualWet = u;
        updateStat('hairStats', {
          实际绘制: s.count.toLocaleString('en-US') + ' 根',
          湿润度: Math.round(u * 100) + ' %',
        });
      }
    }
    if (s.features) features.focus(actor, hair, e);
    if (eye && $('pupil')) {
      const tx = s.gaze.targetX ?? e?.gazeX ?? x,
        ty = s.gaze.targetY ?? e?.gazeY ?? y;
      $('pupil').style.left = clamp(50 + (tx / 58) * 100, 3, 97) + '%';
      $('pupil').style.top = clamp(50 - (ty / 32) * 100, 6.5, 93.5) + '%';
      $('xy').textContent = e ? e.distance.toFixed(2) + ' m' : Math.round(x) + '° / ' + Math.round(y) + '°';
      updateStat('gazeStats', {
        眼球偏转: x.toFixed(1) + '°',
        头部转向: (e?.yaw ?? actor.stats.neck).toFixed(1) + '°',
        单眼会聚: (e?.vergence ?? 0.95).toFixed(2) + '°',
        瞳孔比例: Math.round((e?.pupil ?? 1) * 100) + '%',
      });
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
  const perspective = practice(s) && S.view === '实战' ? 62 : 30;
  if (app.camera.fov !== perspective) {
    app.camera.fov = perspective;
    app.camera.updateProjectionMatrix();
  }
  if (practice(s)) updateStat('angles', rehearsal.after(s, actor, ctl, f));
  else if (!s.features && !hand) camera(ctl, s, actor);
  examine(actor, eye && S.view === '眼球分层', s.separation, ctl);
  const full = practice(s)
    ? !['颈部', '双手', '握刀'].includes(S.view)
    : ['全身', '侧面', '正面', '背面', '斜侧'].includes(S.view) &&
      (temple || s.tab === 5 || (s.tab === 0 && S.view !== '侧面'));
  app.floor.visible = app.discs.visible = full;
  app.scene.fog.density = full ? 0.069 : 0.05;
  app.camera.getWorldDirection(center);
  center.multiplyScalar((app.size * 0.5) / Math.tan(15 * D)).add(app.camera.position);
  app.key.target.position.copy(center);
  if (hand) s.palm.light(app, center);
  else {
    app.key.position.copy(center).add(light);
    let d = max(0.227, app.size * 0.81);
    Object.assign(app.key.shadow.camera, { left: -d, right: d, top: d, bottom: -d, near: 2, far: 12 });
    app.key.shadow.camera.updateProjectionMatrix();
    app.key.shadow.normalBias = clamp(d * 0.0025, 0.00037, 0.004);
    app.key.shadow.bias = -0.000049;
  }
  rain(t, center, wind, rainfall);
  bones(actor, s.wire && (hand || s.tab === 5 || practice(s)), hand ? 'hand' : practice(s) ? s.focus : 'body');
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
  if (/^#hands?(?:\?|$)/.test(location.hash)) {
    page(4);
    const [name, args] = location.hash.slice(1).split('?');
    const params = new URLSearchParams(args);
    if (name === 'hands') {
      ctl.go('auto');
      ctl.go('speed:0.75');
      ctl.go('view:手背');
    }
    if (params.has('detail')) ctl.go('detail:' + clamp(+params.get('detail') | 0, 0, 3));
    if (params.get('clip') === 'rod') ctl.go('palm:rod');
    if (params.has('plain')) ctl.go('plain:1');
    if (params.has('shaft')) ctl.go('shaft:' + clamp(+params.get('shaft') | 0, 0, 2));
    const view = params.get('view');
    if (views[4].includes(view)) ctl.go('view:' + view);
    else if (view === '侧面') ctl.go('view:掌侧');
    if (params.has('section')) ctl.go('section');
    else if (params.has('f')) ctl.seek(+params.get('f') || 0);
  } else if (location.hash === '#features') page(2, s.eye, true);
  else if (location.hash === '#gaze') page(2, s.eye);
  else if (location.hash === '#cast') page(0);
  else page(max(0, slug.indexOf(location.hash.slice(1) || 'eyes')));
}
window.addEventListener('hashchange', route);
function start() {
  if (loaded) return;
  loaded = true;
  const initial = query.has('figure') ? Number(query.get('figure')) : -1;
  if (Number.isInteger(initial) && roles[initial]) s.runner = initial;
  if (Object.hasOwn(cast, initial)) {
    s.eye = initial;
    if (initial >= 9) s.guard = initial;
    else s.hero = initial;
  }
  route();
  ctl.start();
  if (inspectMode) window.ready = true;
}
start();
