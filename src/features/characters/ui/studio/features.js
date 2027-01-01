import { MeshStandardMaterial, DoubleSide } from 'three';
import { group, V, PI, cos, sin, smooth, lerp } from '../../rendering/human/sculpt.js';
import { $, btn, row, meter, cams } from './controls.js';

Object.assign(cams, { 耳侧: [81, 6], 耳后: [138, 6], 偏侧: [24, 2], 仰视: [12, -29], 俯看: [-15, 24] });
const parts = { face: '全脸', ear: '耳廓', nose: '鼻子', mouth: '嘴巴' };
const labels = { air: '鼻翼扩张', open: '张口', smile: '微笑', round: '拢唇', talk: '抬舌' };
const channels = {
  face: ['open', 'smile', 'round', 'air'],
  nose: ['air'],
  mouth: ['open', 'smile', 'round', 'talk'],
  ear: [],
};
const menu = (key, values, selected) =>
  row(
    Object.entries(values)
      .map(([id, name]) => btn(name, key + ':' + id, id === String(selected)))
      .join('')
  );
const band = (t, a, b, c, d) => smooth(t, a, b) * (1 - smooth(t, c, d));

// Eight seconds, sampled on the same timeline as all the other rig clips.
function expression(t) {
  const inhale = band(t, 0.02, 1.31, 1.68, 2.82),
    smile = band(t, 2.06, 2.83, 3.38, 4.26);
  const speak = band(t, 3.96, 4.55, 5.35, 6.06),
    round = band(t, 5.81, 6.22, 6.9, 7.73);
  const blink = start => band(t - start, 0, 0.075, 0.091, 0.231);
  return {
    x: 1.8 * sin((t * PI) / 2),
    y: 1.1 * cos((t * PI) / 2),
    air: inhale + 0.1 * round,
    blink: Math.max(blink(2.255), 0.66 * blink(3.79), blink(5.218), 0.85 * blink(5.488), 0.36 * blink(7.09)),
    brow: 0.24 * inhale + 0.44 * smile,
    asym: 0.22 * smile,
    smile: 0.91 * smile + 0.13 * speak,
    open: 0.155 * smile + speak * (0.86 + 0.137 * sin(t * PI * 3)) + 0.44 * round,
    talk: speak * (0.55 + 0.44 * sin(t * PI * 3)),
    round: 0.88 * round,
    squint: 0.78 * smile,
  };
}

export function featureStudio(app, ctl) {
  const { S } = ctl;
  const stand = group(app.scene, 0, 1, 0),
    clay = new MeshStandardMaterial({ color: 0xb4a393, roughness: 0.72, side: DoubleSide });
  stand.visible = false;
  let part = 'ear',
    split = false,
    spacing = 100,
    bare = false,
    plain = false,
    area = 0,
    orbit = true,
    pose,
    selected,
    batches = [];
  const target = V();
  function release(actor) {
    stand.visible = false;
    app.scene.overrideMaterial = null;
    app.set.visible = true;
    if (actor?.face?.scalp) actor.face.scalp.visible = true;
    const ear = actor?.face?.parts?.ear;
    if (ear) ear.material.userData.show.value = 0;
  }
  function views() {
    let list = ['正面', '偏侧', '侧面', '仰视'];
    if (split) list = part === 'ear' ? ['正面', '斜侧', '背面', '仰视'] : ['正面', '斜侧', '仰视', '俯看'];
    else if (part === 'ear') list = ['耳侧', '耳后', '斜侧', '俯看'];
    else if (part === 'face') list = ['正面', '偏侧', '斜侧', '侧面'];
    ctl.views(
      list,
      split ? (part === 'nose' ? '仰视' : '正面') : { ear: '耳侧', mouth: '正面', nose: '偏侧', face: '偏侧' }[part]
    );
  }
  function stop() {
    if (!orbit) return;
    orbit = false;
    document.querySelector('[data-act="orbit"]')?.classList.remove('on');
  }
  $('gl').addEventListener('pointerdown', stop, { capture: true });
  function panel() {
    const ear = part === 'ear';
    const sliders = channels[part]
      .map(k => meter(labels[k], k, Math.round((pose?.[k] ?? 0) * 100), 0, 100, 1, '%'))
      .join('');
    return (
      menu('part', parts, part) +
      (part === 'face'
        ? ''
        : row(
            btn('原位查看', 'separate:0', !split) +
              btn(ear ? '独立耳廓' : '拆开部件', 'separate:1', split) +
              (ear ? btn('环看', 'orbit', orbit) : '')
          )) +
      (ear ? '<h3>结构定位</h3>' + menu('area', ['整体', '耳轮', '内褶', '耳甲', '耳垂'], area) : '') +
      (split && !ear ? meter('拆分距离', 'spacing', spacing, 0, 100, 1, '%') : '') +
      (sliders ? '<h3>表情权重' + btn('恢复动画', 'resume') + '</h3>' + sliders : '') +
      '<h3>观察材质</h3>' +
      row(
        btn('肤色', 'clay:0', !plain) + btn('素模', 'clay:1', plain) + btn(bare ? '显示头发' : '收起头发', 'bare', bare)
      ) +
      meter('主光方位', 'faceLight', studio.angle, -100, 100, 1, '°')
    );
  }
  function click(k, v) {
    if (k === 'part') {
      part = v;
      split = false;
      area = 0;
      bare = false;
      pose = null;
      orbit = false;
      views();
    } else if (k === 'separate') {
      split = !!Number(v);
      views();
    } else if (k === 'area') area = Number(v);
    else if (k === 'clay') plain = !!Number(v);
    else if (k === 'bare') bare = !bare;
    else if (k === 'resume') {
      pose = null;
      ctl.play(true);
    } else if (k === 'orbit') orbit = !orbit;
    else return false;
    return true;
  }
  function input(k, n) {
    if (k === 'spacing') spacing = n;
    else if (k === 'faceLight') studio.angle = n;
    else if (channels[part].includes(k)) {
      ctl.play(false);
      pose ??= expression(S.frame / 60);
      pose[k] = n / 100;
      if (k === 'smile') pose.squint = (0.8 * n) / 100;
    }
  }
  // Copies share geometry, textures and morph weights with the live head.
  // Only the exploded display offsets are independent of the original rig.
  function separate(feature) {
    if (selected !== feature) {
      selected = feature;
      stand.clear();
      batches = [];
      if (part === 'ear') {
        const shell = feature.groups[0].clone();
        shell.add(feature.back());
        shell.position.copy(feature.center).negate();
        stand.add(shell);
      } else
        for (const source of feature.groups) {
          const pivot = group(stand),
            offset = group(pivot),
            copy = source.clone();
          offset.position.copy(feature.center).negate();
          offset.add(copy);
          const nodes = [],
            pairs = [];
          source.traverse(o => nodes.push(o));
          copy.traverse(o => {
            const original = nodes[pairs.length];
            if (original.morphTargetInfluences) o.morphTargetInfluences = original.morphTargetInfluences;
            pairs.push([original, o]);
          });
          // Expose the hidden oral cavity even while inspecting a closed jaw.
          copy.visible = true;
          batches.push({ pivot, pairs });
        }
    }
    if (part === 'ear') {
      ctl.camera(stand.position, 0.093, 0.084);
      return;
    }
    const q = spacing * 0.01;
    for (let i = 0; i < batches.length; i++) {
      const { pivot, pairs } = batches[i];
      for (const [src, dst] of pairs) {
        dst.position.copy(src.position);
        dst.quaternion.copy(src.quaternion);
        dst.scale.copy(src.scale);
      }
      pivot.position.set(...feature.layout[i]).multiplyScalar(q);
      pivot.rotation.y = feature.turn[i] * q;
    }
    const span = lerp(feature.size * 1.4, feature.span, q);
    ctl.camera(stand.position, lerp(feature.size, Math.max(feature.size * 1.26, feature.span * 0.62), q), 1.07 * span);
  }
  function focus(actor, hair, values) {
    const { face } = actor;
    if (!pose)
      for (const k of channels[part]) {
        const value = Math.round(values[k] * 100),
          out = $('out-' + k);
        out.textContent = value + '%';
        out.nextElementSibling.value = value;
      }
    if (orbit && part === 'ear') {
      const phase = sin((S.frame / 480) * 2 * PI);
      S.az = (split ? 0 : 82) - (split ? 134 : 50) * phase;
      S.el = 5 + 11 * phase ** 2;
    }
    actor.root.visible = !split;
    stand.visible = split;
    if (face.scalp) face.scalp.visible = !bare;
    if (bare || split || plain) hair.object.visible = false;
    face.parts.ear.material.userData.show.value = area;
    app.set.visible = !plain;
    app.scene.overrideMaterial = plain ? clay : null;
    const feature = face.parts[part];
    if (split) separate(feature);
    else if (part === 'face') ctl.camera(face.localToWorld(target.set(0, 0.095, 0.041)), 0.388, 0.305);
    else {
      const center = feature.root.localToWorld(target.copy(feature.center));
      if (part === 'nose') center.y -= 0.0045;
      if (part === 'mouth') center.z += 0.014;
      ctl.camera(center, feature.size * 1.12, part === 'mouth' ? 0.128 : 0.114);
    }
  }
  const studio = {
    angle: 32,
    views,
    release,
    panel,
    click,
    input,
    focus,
    stop,
    reset() {
      part = 'ear';
      split = plain = bare = false;
      area = 0;
      orbit = true;
      pose = null;
    },
    play() {
      pose = null;
    },
    sample() {
      return pose ?? expression(S.frame / 60);
    },
    get title() {
      return { ear: '耳廓与耳根', nose: '鼻翼与呼吸', mouth: '唇、颌与口腔', face: '面部联动' }[part];
    },
    get section() {
      return split && part !== 'ear' ? selected?.names?.join('   ·   ') : pose ? '手动表情' : '';
    },
    get beats() {
      return part === 'ear'
        ? [
            [0, '耳侧'],
            [120, '前斜侧'],
            [240, '回正'],
            [360, '耳后'],
          ]
        : [
            [0, '吸气'],
            [123, '微笑'],
            [241, '开口'],
            [353, '拢唇'],
            [437, '还原'],
          ];
    },
    jump() {
      pose = null;
      if (part === 'ear') orbit = true;
    },
  };
  return studio;
}
