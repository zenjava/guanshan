import { btn, row, pad, select, meter } from './controls.js';
import { roles, arsenal, mounts, stages, links, library, sequence } from './clips.js';
import { V, D, sin, cos, smooth } from '../../rendering/human/sculpt.js';
import { actionPose } from '../../rendering/human/action-clips.js';
import { makeGear } from '../../../equipment/rendering/equipment-models.js';
import { racks } from '../../../equipment/rendering/armoury/models.js';
import { erlangSpear } from '../../../equipment/domain/forms.js';
import { thrustPhase, thrustFrame } from '../../../equipment/domain/erlang-sequence.js';
import { trajectory } from './spear-path.js';
import { instruments } from './body-measures.js';

export const MOVEMENT = 6,
  COMBO = 7;
export const practice = s => s.tab === MOVEMENT || s.tab === COMBO;
export const practiceViews = s =>
  s.tab === COMBO
    ? ['斜侧', '实战', '侧面', '正面', '背面', '俯视', '握刀', '脚步', '颈部']
    : ['全身', '斜侧', '实战', '侧面', '正面', '背面', '俯视', '双手', '脚步', '颈部'];
export const seconds = (s, f) => (s.tab === COMBO && s.fast ? thrustPhase(f) * erlangSpear.seconds : f / 60);
export const poseFrame = (s, t) => (s.tab === COMBO && s.fast ? thrustFrame(t / erlangSpear.seconds) : t * 60);
const grid = (items, columns = 2) =>
  '<div class="exercises" style="--cols:' + columns + '">' + items.join('') + '</div>';
const title = title => '<h3>' + title + '</h3>';

export function practiceMenu(s) {
  const current = sequence(s);
  let text = '';
  if (s.tab === COMBO) {
    text =
      '<h2>三尖两刃刀</h2>' +
      row(btn('实战 1.56 秒', 'timing:1', s.fast) + btn('原速 2.40 秒', 'timing:0', !s.fast)) +
      title('逐段播放') +
      row(btn('四段连播', 'stage:-1', s.stage < 0 && s.link < 0)) +
      grid(stages.map((b, i) => btn(pad(i + 1) + '　' + b.name, 'stage:' + i, s.stage === i))) +
      title('动作衔接') +
      grid(
        links.map((b, i) => btn(b.short, 'link:' + i, s.link === i, b.name)),
        3
      ) +
      '<p>' +
      (current.notes || '左脚上步平刺，侧撤后压低刀尖。转髋挑起，腾身下刺，落地回收。') +
      '</p>' +
      title('停在判定帧') +
      grid(
        stages.map((b, i) => btn(seconds(s, b.contact).toFixed(2) + ' 秒', 'hit:' + i)),
        4
      ) +
      row(btn('刀迹', 'trace', s.trace) + btn('范围', 'zone', s.zone) + btn('脚步与重心', 'steps', s.steps));
  } else {
    text =
      '<h2>动作拆解</h2>' +
      select(roles, 'cast', s.id) +
      title('动作片段') +
      grid(
        Object.entries(library).map(([id, a]) => btn(a.name, 'exercise:' + id, s.move === id)),
        4
      ) +
      '<p>' +
      (s.move === 'guard' ? arsenal[s.id] + ' · ' : '') +
      current.note +
      '</p>' +
      title('单独播放一段') +
      grid(
        [
          btn('完整动作', 'part:-1', s.part < 0),
          ...current.phases.map(([f, name], i) => btn(name, 'part:' + i, s.part === i)),
        ],
        3
      ) +
      row(btn('脚步与重心', 'steps', s.steps) + btn('四段突刺', 'tab:7'));
    if (s.move === 'watch') {
      text +=
        title('单节颈椎叠加') +
        grid(
          ['C7', 'C6', 'C5', 'C4', 'C3', 'C2', 'C1', '枕骨'].map((n, i) => btn(n, 'neck:' + i, s.neck === i)),
          4
        ) +
        meter('偏转', 'neckTurn', s.neckTurn, -10, 10, 1, '°');
    }
  }
  text +=
    title('观察骨架') +
    grid(
      [
        btn('全身', 'focus:body', s.wire && s.focus === 'body'),
        btn('颈椎', 'focus:neck', s.wire && s.focus === 'neck'),
        btn('指链', 'focus:hand', s.wire && s.focus === 'hand'),
        btn('收起', 'focus:none', !s.wire),
      ],
      4
    ) +
    '<div class="stats" id="angles"></div>';
  if (s.zone && s.tab === COMBO) text += '<p>地面轮廓取自四段实际判定范围。试演不结算伤害。</p>';
  if (s.steps) text += '<p>脚下金环和青环表示左右着地。金点为估算重心，未计器械和护甲重量。地面横线间隔 1 米。</p>';
  return text;
}
export function practiceClip(s) {
  const clip = sequence(s),
    part = s.tab === MOVEMENT ? s.part : -1;
  if (part < 0) return [clip.start, clip.end, clip.phases];
  const start = clip.phases[part][0],
    next = clip.phases[part + 1],
    end = next?.[0] ?? clip.end;
  return [start, end, next ? [clip.phases[part], next] : [clip.phases[part]]];
}
export function practiceControls(s, ctl, command, arg, { clip, views, menu, use }) {
  const n = Number(arg);
  switch (command) {
    case 'person':
      s.runner = n;
      use(n);
      break;
    case 'exercise':
      if (!Object.hasOwn(library, arg)) return false;
      s.move = arg;
      s.part = -1;
      s.neckTurn = 0;
      views(arg === 'hand' ? '双手' : arg === 'watch' ? '颈部' : arg === 'guard' ? '斜侧' : '全身');
      clip();
      break;
    case 'stage':
      s.stage = n;
      s.link = -1;
      clip();
      break;
    case 'link':
      s.link = n;
      s.stage = -1;
      clip();
      break;
    case 'part':
      s.part = n;
      clip();
      break;
    case 'hit':
      s.link = -1;
      s.stage = -1;
      clip(false);
      ctl.seek(stages[n].contact);
      break;
    case 'timing':
      s.fast = Boolean(n);
      break;
    case 'trace':
    case 'zone':
    case 'steps':
      s[command] = !s[command];
      break;
    case 'neck':
      s.neck = n;
      s.neckTurn = 0;
      break;
    case 'focus':
      s.wire = arg !== 'none';
      s.focus = s.wire ? arg : 'body';
      if (arg === 'neck') views('颈部');
      else if (arg === 'hand') views(s.tab === COMBO ? '握刀' : '双手');
      else if (arg === 'body') views(s.tab === COMBO ? '斜侧' : '全身');
      break;
    default:
      return false;
  }
  menu();
  ctl.request();
  return true;
}

export function practiceStage(app) {
  const blades = racks(),
    path = trajectory(app.scene),
    guide = instruments(app.scene, app.camera);
  let gear, equipped, owner;
  function reset() {
    if (owner) {
      if (!owner.rank) owner.weapon.clear();
      const handle = owner.root.getObjectByName('主刀柄');
      if (handle) handle.visible = true;
    }
    owner = null;
    equipped = null;
    path.update(null, app.camera, 0, false, false, false);
    guide(null, 0, 0, { steps: false, tab: '' }, false);
  }
  function equip(actor, id) {
    if (owner === actor && equipped === id) return;
    reset();
    owner = actor;
    equipped = id;
    if (actor.rank || !id) return;
    if (['knife', 'rifle', 'sniper'].includes(id)) {
      gear ??= makeGear();
      actor.weapon.add(gear[id]);
    } else {
      const m = blades.get(id, actor.id === 6 ? 'zoro' : null);
      if (m) actor.weapon.add(m);
      const handle = actor.root.getObjectByName('主刀柄');
      if (handle) handle.visible = false;
    }
  }
  function draw(s, actor, f) {
    const combo = s.tab === COMBO;
    equip(actor, combo ? 'erlang' : s.move === 'guard' ? mounts[s.id] : '');
    if (combo && s.trace) path.initialize(actor);
    return actionPose(combo ? 'combo' : s.move, f, s.id);
  }
  function after(s, actor, ctl, f) {
    const combo = s.tab === COMBO,
      v = ctl.S.view;
    const index = stages.findIndex((b, i) => f < b.end || i === 3 || (f === ctl.S.end && f === b.end));
    const target = actor.at(actor.hips);
    const aim = ctl.camera;
    if (v === '实战')
      aim(V(target.x * 0.81 - 0.066, 1.41 + 0.29 * (target.y - 0.89), target.z), 4.32 * 2 * Math.tan(31 * D), 3.4);
    else if (v === '颈部') aim(V(0, -0.027, 0.013).applyMatrix4(actor.face.matrixWorld), 0.44, 0.52);
    else if (v === '握刀' || (v === '双手' && actor.weapon.visible)) aim(actor.at(actor.weapon), 0.776, 1.11);
    else if (v === '双手') {
      const mid = actor.at(actor.sides[0].wrist).lerp(actor.at(actor.sides[1].wrist), 0.5);
      aim(mid, 0.64, 0.89);
    } else if (v === '脚步') aim(target.setY(0.439), combo || s.move === 'jump' ? 1.79 : 1.36, 1.52);
    else if (combo) {
      const lift = smooth(f, 67, 99) * (1 - smooth(f, 111, 129));
      const over = smooth(ctl.S.el, 23, 77),
        front = Math.max(0, cos(ctl.S.az * D)) ** 2;
      const rear = Math.max(0, -cos(ctl.S.az * D)) ** 2,
        side = smooth(Math.abs(sin(ctl.S.az * D)), 0.9, 1);
      const progress = 0.45 * smooth(f, 1, 21) + 0.55 * smooth(f, 70, 123);
      target.x = -0.065 + 0.07 * cos(f / 34);
      target.z = 0.938 + 0.59 * progress + 0.721 * smooth(f, 102, 131) - rear * 0.66;
      target.y = 1.004 + 0.417 * lift + 0.12 * smooth(f, 100, 112) * (1 - smooth(f, 118, 132));
      aim(
        target,
        2.65 + 0.585 * front + lift * 1.19 + over * 1.83 + 0.62 * rear + 0.263 * side,
        (3.81 + 0.25 * lift - 0.72 * front) * (1 - 0.12 * over)
      );
    } else if (s.move === 'guard') {
      target.y = 1.14;
      target.z = s.id === 0 || s.id === 4 ? 0.86 : 0.31;
      aim(target, 3.43, 3.88);
    } else if (s.move === 'jump') aim(target.setY(1.27), 3.2, 2.48);
    else aim(target.setY(1.015), s.id === 11 ? 2.94 : 2.56, 2.35);
    path.update(actor, app.camera, f, combo, s.trace, s.steps, ctl.S);
    const state = guide(
      actor,
      f,
      index,
      { steps: s.steps, zone: s.zone, tab: combo ? 'combo' : 'motion' },
      v === '实战'
    );
    const [a, b] = actor.sides.map(l => l.flex);
    const values = {
      '右膝 / 左膝': Math.round(a.knee) + '° / ' + Math.round(b.knee) + '°',
      '右肘 / 左肘': Math.round(a.elbow) + '° / ' + Math.round(b.elbow) + '°',
      颈部转角: actor.stats.neck.toFixed(1) + '°',
      骨骼: actor.bones.length + ' 节',
    };
    if (actor.state.weapon) values['握点偏差'] = (actor.stats.handError * 1000).toFixed(2) + ' mm';
    if (state.centroid) values['重心高度'] = state.centroid.y.toFixed(2) + ' m';
    if (state.zone) values['前向判定'] = state.zone.length.toFixed(2) + ' m';
    return values;
  }
  reset();
  return { reset, draw, after };
}
