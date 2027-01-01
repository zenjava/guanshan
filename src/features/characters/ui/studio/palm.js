import { V, D, cos, sin, smooth } from '../../rendering/human/sculpt.js';
import { btn, row } from './controls.js';

const clips = {
  flex: [
    210,
    [
      [0, '摊手'],
      [54, '松握'],
      [105, '握紧'],
      [147, '舒展'],
    ],
  ],
  opening: [
    240,
    [
      [0, '张开'],
      [39, '内收'],
      [65, '对指'],
      [108, '舒展'],
      [164, '握拳'],
      [202, '松开'],
    ],
  ],
  rod: [
    192,
    [
      [0, '托杆'],
      [37, '合指'],
      [76, '扣住'],
      [123, '握稳'],
      [159, '放松'],
    ],
  ],
};
const angles = {
  掌心: [0, 1],
  虎口: [17, 21],
  手背: [178, 2],
  掌侧: [76, -8],
  掌根: [21, -22],
  指尖: [4, 68],
  指节: [164, 27],
  指腹: [-8, 7],
};
export const handViews = Object.keys(angles);
const closeups = [
  ['小指掌缘', '手背', 261, 9, 0.66],
  ['食指根部', '虎口', 110, 0, 1.045],
  ['虎口背面', '虎口', 158, 7, 0.89],
  ['拇指比例', '手背', 179, 1, 0.889],
];
const poses = [
  [0, '张开'],
  [65, '对指'],
  [164, '握拳'],
  [76, '握杆'],
];

export function skinCurve(f) {
  return [0, 1, 2, 3, 4].map(
    i => smooth(f, 25 + (4 - i) * 6, 78 + (4 - i) * 6) * (1 - smooth(f, 122 + 4 * i, 178 + 4 * i))
  );
}

// Values are independent of playback rate. For opposition, the thumb and
// index use the coupled joint solver instead of their ordinary curl values.
export function palmPose(mode, f, manual) {
  const pulse = (a, b, c, d) => smooth(f, a, b) * (1 - smooth(f, c, d));
  const rod = mode === 'rod' && !manual;
  const pinch = mode === 'opening' && !manual ? pulse(16, 62, 74, 108) : 0;
  const grasp = rod ? pulse(11, 75, 133, 187) : 0;
  const touch =
    manual ||
    (mode === 'flex'
      ? skinCurve(f)
      : [0, 0, 0.158, 0.244, 0.35].map((weight, i) => {
          if (rod) return 0.98 * grasp;
          const offset = (4 - i) * 6;
          return weight * pinch + pulse(114 + offset, 142 + offset, 182 + i * 3, 218 + i * 3);
        }));
  return { touch, rod, pinch, grasp };
}

export function palmStudy(ctl, s, clip, menu) {
  const { S } = ctl;
  let fixed = -1,
    detail = -1;
  const state = {
    mode: 'opening',
    section: false,
    plain: false,
    shaft: 0,
    get clip() {
      return clips[state.mode];
    },
    get title() {
      return state.section
        ? '虎口剖面'
        : state.mode === 'rod' && !s.curl
          ? '持刀握杆'
          : state.mode === 'opening' && !s.curl
            ? '拇指开合'
            : '手部肌理';
    },
    panel() {
      const { mode, shaft, section, plain } = state;
      const rod = mode === 'rod';
      const closeup = i => btn(closeups[i][0], 'detail:' + i, detail === i);
      return (
        '<h2>掌侧与拇指</h2>' +
        '<h3>局部近看<small>拖动旋转</small></h3>' +
        row(closeup(0) + closeup(1)) +
        row(closeup(2) + closeup(3)) +
        row(btn(section ? '收起剖面' : '查看开掌剖面', 'section', section)) +
        (section
          ? '<p class="note" id="web-note">沿腕部中线向拇指侧偏移 54 毫米切开模型。白点标出距弧边向掌根 3 毫米处的厚度。</p>'
          : '') +
        '<h3>手势定格</h3>' +
        row(poses.map(([frame, name]) => btn(name, 'pose:' + frame, fixed === frame)).join('')) +
        '<h3>连续慢放</h3>' +
        row(
          btn('张开到握拳', 'palm:opening', mode === 'opening' && !s.curl) +
            btn('持刀与松手', 'palm:rod', rod && !s.curl)
        ) +
        (rod && !s.curl
          ? '<div id="shaft"><h3>杆身显示</h3>' +
            row(['实色', '半透', '隐藏'].map((name, i) => btn(name, 'shaft:' + i, shaft === i)).join('')) +
            '</div>'
          : '') +
        '<h3>表面</h3>' +
        row(btn('肤色纹理', 'plain:0', !plain) + btn('素色曲面', 'plain:1', plain))
      );
    },
    view(label) {
      const [az, el] = angles[label] ?? angles['掌侧'];
      Object.assign(S, { az, el });
      if (state.section || detail >= 0) {
        state.section = false;
        detail = -1;
        menu();
      }
    },
    resume() {
      const update = state.section || fixed >= 0 || detail >= 0;
      clear();
      if (update) menu();
    },
    click(k, v) {
      const n = Number(v);
      if (k === 'detail') {
        start('opening', false);
        const [, label, az, el, zoom] = closeups[n];
        s.light = 1;
        s.wire = state.plain = false;
        state.shaft = 0;
        ctl.view(label);
        Object.assign(S, { az, el, zoom });
        detail = n;
      } else if (k === 'section') {
        if (state.section) clear();
        else {
          start('opening', false);
          s.wire = false;
          ctl.view('掌侧');
          Object.assign(S, { az: 85, el: 12 });
          state.section = true;
        }
      } else if (k === 'pose') {
        start(n === 76 ? 'rod' : 'opening', false);
        ctl.seek(n);
        fixed = n;
      } else if (k === 'palm') {
        start(v, true);
      } else if (k === 'shaft') state.shaft = n;
      else if (k === 'plain') state.plain = !!n;
      else if (k === 'auto') start('flex', true);
      else {
        if (k === 'grip' || k === 'frame' || (k === 'wire' && state.section)) clear();
        return false;
      }
      return true;
    },
    adjust() {
      // Preserve the active range input during pointer capture.
      if (state.section) {
        const button = document.querySelector('[data-act="section"]');
        button.textContent = '查看开掌剖面';
        button.classList.remove('on');
        document.getElementById('web-note').hidden = true;
      }
      const shaft = document.getElementById('shaft');
      if (shaft) shaft.hidden = true;
      clear();
      document
        .querySelectorAll('#side [data-act^="pose:"],#side [data-act^="palm:"],#side [data-act^="detail:"]')
        .forEach(b => b.classList.remove('on'));
    },
    sample(actor, f) {
      if (state.section && f !== 0) state.resume();
      const { touch, rod, pinch, grasp } = palmPose(state.mode, f, s.curl);
      s.touch = touch;
      actor.l.relief = s.relief;
      actor.l.curl(touch, rod ? 'staff' : false, pinch, grasp);
      actor.display(state.plain, state.section, rod ? state.shaft : 2);
      actor.root.updateMatrixWorld(true);
      const closed = rod ? grasp : Math.max(...touch);
      if (state.section) ctl.camera(V(0.054, 1.061, 0.012), 0.083, 0.057);
      else if (S.view === '虎口') ctl.camera(V(0.041 - 0.013 * closed, 1.057, 0.012 + 0.018 * closed), 0.163, 0.141);
      else if (S.view === '掌侧' || S.view === '侧面')
        ctl.camera(V(0.025, 1.078 - 0.017 * closed, 0.013 + 0.016 * closed), 0.242 - 0.065 * closed, 0.17);
      else if (S.view === '掌根') ctl.camera(V(0.017, 1.032, 0.014 + 0.006 * closed), 0.12, 0.132);
      else if (S.view === '指尖') ctl.camera(V(0.028, 1.092 - 0.012 * closed, 0.02 + 0.022 * closed), 0.163, 0.164);
      else if (S.view === '指节') ctl.camera(V(0, 1.079, -0.001), 0.124, 0.137);
      else if (S.view === '指腹') ctl.camera(actor.l.fingers[1][2].localToWorld(V(0, -0.01, 0)), 0.076, 0.116);
      else if (rod) ctl.camera(V(0.009, 1.063, 0.03), 0.254 - 0.061 * closed, 0.176);
      else ctl.camera(V(0.012, 1.082 - 0.032 * closed, 0.022 * closed), 0.288 - 0.067 * closed, 0.193 - 0.042 * closed);
    },
    light(app, center) {
      const az = S.az * D,
        x = sin(az),
        z = cos(az);
      app.key.position.copy(center).add(V(x * 4.96 + s.light * z * 4.7, 4.95, z * 4.96 - s.light * x * 4.7));
      app.key.intensity = 2.36;
      app.fill.intensity = 0.78;
      app.rim.intensity = 1.91;
      app.rim.position.copy(center).add(V(-x * 2.5, 3.6, -z * 4));
      const shadow = app.key.shadow;
      Object.assign(shadow.camera, { left: -0.174, right: 0.174, top: 0.174, bottom: -0.174, near: 0.6, far: 14 });
      shadow.camera.updateProjectionMatrix();
      shadow.normalBias = 0.00012;
      shadow.bias = -0.000014;
    },
  };
  function clear() {
    fixed = detail = -1;
    if (state.section) {
      state.section = false;
      ctl.view('虎口');
      state.view('虎口');
    }
  }
  function start(mode, play) {
    clear();
    s.preset = -1;
    s.curl = null;
    state.mode = mode;
    clip(play);
  }
  return state;
}
