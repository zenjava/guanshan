import { practice, practiceMenu } from './practice.js';
import { studioAssets } from './assets.js';
import { $, btn, meter, row } from './controls.js';
export const topics = ['角色造型', '天兵天将', '眼神', '斜刘海', '手部肌理', '奔跑摆臂', '动作拆解', '四段突刺'];
export const slug = ['heroes', 'guards', 'eyes', 'hair', 'hands', 'run', 'motion', 'combo'];
export const cast = {
  0: '杨戬',
  3: '山行访客',
  4: '孙悟空',
  5: '雷神',
  6: '三刀游侠',
  9: '持枪天兵',
  10: '持弓天兵',
  11: '镇门天将',
};
const notes = {
  0: '霜银翎甲叠在藏青战袍上。转身时看双肩活动甲片和后背的绣边飘带。',
  3: '斜刘海从眉尾分成两束，赭色外衣搭配深色肩带。转到背面看背包和横绑的卷垫。',
  4: '金棕短毛从眉弓向额顶抬起，沿着颧骨向耳后散开。下颌收短，眼睑、鼻头与唇缘露出皮肤。',
  5: '去掉嘴唇上方、双颊和下巴的胡须。赤铜色长发向后梳，露出下颌轮廓。蓝灰鳞甲配交叉皮带。',
  6: '净面、黑发高髻。松绿交领罩衣配墨黑内衫、绛红腰封。拔刀时白鞘弯刀出鞘，腰间保留两把副刀。',
  9: '朱红短披风配铜盔和分片护腿。端起步枪时，两只手分别握住握把和护木。',
  10: '轻盔配青色短披肩，箭囊斜背。左手推弓，右手拉弦，随手臂张合调整弓梢曲率。',
  11: '双翎、兽面吞肩和深色内衬，配朱红长披风。抬戟时观察胸甲、臂甲和下摆的遮挡。',
};
const style = {
  0: ['霜银', '藏青', '碧玉'],
  3: ['赭石', '松柏', '皮褐'],
  4: ['金棕绒毛', '赤巾', '铜金箍'],
  5: ['赤铜发', '蓝灰甲', '熟皮'],
  6: ['松绿', '墨黑', '绛红', '象牙白', '绛紫'],
  9: ['朱砂', '熟铜', '金边'],
  10: ['孔雀青', '霜银', '玄青'],
  11: ['绯红', '鎏金', '靛蓝'],
};
const palette = {
  0: ['a8bfd4', '26394c', '47acac'],
  3: ['c87b32', '33565f', '774932'],
  4: ['b77640', 'ae2917', 'cd964a'],
  5: ['924929', '565e74', '754630'],
  6: ['246343', '171e21', 'a72b2b', 'eddfbe', '62233f'],
  9: ['ac3026', '98633c', 'edba65'],
  10: ['2b9186', 'cadddf', '273b4c'],
  11: ['ac2f29', 'ddaa5c', '28314d'],
};
const detail = (a, b = '') => '<h3>' + a + (b ? '<small>' + b + '</small>' : '') + '</h3>';
const title = (a, b = '') => '<h2>' + a + '</h2>' + (b ? '<p>' + b + '</p>' : '');
const note = t => '<p class="note">' + t + '</p>';
const controls = (k, vals, v) => row(vals.map(([id, label]) => btn(label, k + ':' + id, v === id)).join(''));
const stats = id => '<div id="' + id + '" class="stats"></div>';
const choice = (id, ids) =>
  '<div class="grid portraits">' +
  ids
    .map(n => {
      const img = studioAssets['person' + n];
      return btn((img ? '<img src="' + img + '" alt="">' : '') + cast[n], 'person:' + n, n === id);
    })
    .join('') +
  '</div>';
const references =
  '<details><summary>悟空的面毛参考</summary><p>猕猴眼鼻附近保留较多裸露皮肤。这里结合京剧悟空的倒桃形轮廓，把额头和脸颊的短毛向面中收拢，用绒毛过渡。金色与毛长是本次造型选择。</p><div class="refs"><a href="https://primate.wisc.edu/primate-info-net/pin-factsheets/pin-factsheet-rhesus-macaque/" target="_blank" rel="noreferrer">威斯康星大学灵长类研究中心 ↗</a><a href="https://www.cnpoc.cn/cnpoc/gjkt/200902/ece77c901432482da3397980527be8fb.shtml" target="_blank" rel="noreferrer">中国国家京剧院 · 孙悟空脸谱 ↗</a><a href="https://www.xinhuanet.com/politics/2016-02/09/c_128710909.htm" rel="noreferrer" target="_blank">新华网 · 猴戏与脸谱的流派 ↗</a></div></details>';
const light = s =>
  detail('布光') +
  controls(
    'light',
    [
      [-1, '左侧光'],
      [0, '正面光'],
      [1, '右侧光'],
    ],
    s.tab === 2 ? Math.sign(s.gaze.light) : s.light
  );
const chooseFace = id =>
  '<select id="cast" aria-label="选择人物">' +
  [0, 3, 4, 5, 6, 9, 10, 11]
    .map(n => '<option value="' + n + '" ' + (id === n ? 'selected' : '') + '>' + cast[n] + '</option>')
    .join('') +
  '</select>';
export function panels(s) {
  const { tab, id } = s;
  $('nav').innerHTML = topics.map((t, i) => btn(t, 'tab:' + i, tab === i)).join('');
  const extra =
    practice(s) || tab === 4 || tab === 5
      ? btn('骨架', 'wire', s.wire)
      : s.features
        ? btn('眼神', 'features:0')
        : tab === 2
          ? btn('反光', 'reflections', s.reflect)
          : '';
  $('tools').innerHTML =
    extra +
    btn('−', 'zoom:1.17', false, '缩小') +
    btn('＋', 'zoom:.85', false, '放大') +
    btn(document.body.classList.contains('full') ? '展开面板' : '大画面', 'full');
  let html = '';
  if (practice(s)) html = practiceMenu(s);
  else if (tab < 2) {
    html =
      title(tab ? '南天门守军' : '人物造型') +
      choice(id, tab ? [9, 10, 11] : [0, 3, 4, 5, 6]) +
      '<div class="desc"><div class="swatch">' +
      style[id]
        .map((name, j) => '<span><i style="background:#' + palette[id][j] + '"></i>' + name + '</span>')
        .join('') +
      '</div><p>' +
      notes[id] +
      '</p></div>' +
      detail('动作片段', '可逐帧查看') +
      controls(
        'motion',
        [
          [tab ? 'ready' : 'idle', tab ? ['举枪', '拉弓', '转戟'][id - 9] : '呼吸'],
          ['watch', '转头'],
          ['walk', tab ? '巡走' : '行走'],
        ],
        s.move
      ) +
      detail('检查部位') +
      (tab
        ? controls(
            'view',
            [
              ['盔冠', '盔冠'],
              ['上身', '甲胄'],
              ['背面', '背饰'],
            ],
            s.view
          )
        : controls(
            'view',
            [
              ['面部', '面部'],
              [id === 6 ? '佩刀' : '上身', id === 6 ? '佩刀' : '上身'],
              ['全身', '全身'],
            ],
            s.view
          )) +
      row(btn('查看眼神', 'tab:2') + (id === 4 ? btn(s.fur ? '隐藏毛发' : '恢复毛发', 'fur', !s.fur) : '')) +
      light(s) +
      (id === 4 ? references : '');
  } else if (s.features) {
    html =
      title('耳鼻与口腔') +
      row(btn('五官', 'features:1', true) + btn('眼神', 'features:0')) +
      chooseFace(id) +
      s.features.panel();
  } else if (tab === 2) {
    html =
      title('眼球与眼睑', '拖动光点或按方向键移动目标，观察双眼如何先于头部转向。') +
      row(btn('五官', 'features:1') + btn('眼神', 'features:0', true)) +
      chooseFace(id) +
      controls(
        'eyeMode',
        [
          ['natural', '自然注视'],
          ['sequence', '原试演'],
          ['target', '指定目标'],
        ],
        s.gaze.mode
      ) +
      '<div id="gaze" tabindex="0" aria-label="视线控制，可拖动或按方向键"><i></i><b id="pupil"></b><span id="xy"></span></div>' +
      row(btn('正视', 'center') + btn('眨一次', 'blink') + btn('完整面部', 'view:面部', s.view === '面部')) +
      meter('目标距离', 'range', s.gaze.range, 45, 400, 5, ' cm') +
      meter('注视幅度', 'scale', s.gaze.scale, 30, 110, 5, '%') +
      stats('gazeStats') +
      '<div id="onface" ' +
      (s.view === '眼球分层' ? 'hidden' : '') +
      '> ' +
      meter('眼睑闭合', 'closed', 0, 0, 100, 1, '%') +
      '</div><div id="sections" ' +
      (s.view === '眼球分层' ? '' : 'hidden') +
      '>' +
      meter('分层间距', 'separation', s.separation, 0, 100, 1, '%') +
      note('分层视图拉开三层模型供检查。间距归零时按原位组合。') +
      '</div>' +
      light(s) +
      meter('主光方位', 'gazeLight', s.gaze.light, -100, 100, 1, '°') +
      meter('角膜反光', 'glow', s.glow, 0, 130, 1, '%') +
      note('眼白随球体弧度转入眼窝。虹膜和瞳孔随视线转动，上眼睑随仰视抬起。播放可恢复自动环视。');
  } else if (tab === 3) {
    html =
      title('侧分斜刘海', '从额角向眉尾铺开，发尾错开长短。近景看发丝，俯视看分缝。') +
      detail('发丝数量') +
      controls(
        'count',
        [
          [8, '8 万'],
          [10, '10 万'],
          [12, '12 万'],
        ],
        s.count / 10000
      ) +
      detail('风雨预设') +
      controls(
        'weather',
        [
          [0, '静风'],
          [1, '侧风'],
          [2, '风雨'],
        ],
        s.weather
      ) +
      meter('风力', 'wind', s.wind, 0, 9, 0.5) +
      meter('风向', 'direction', s.direction, -180, 180, 5, '°') +
      meter('降雨', 'rain', s.rain, 0, 100, 5, '%') +
      light(s) +
      stats('hairStats') +
      note('风带动发梢，雨水增加后，发丝成束、颜色变深，摆幅减小。逐根绘制，共用引导曲线计算运动。');
  } else if (tab === 4) {
    html =
      s.palm.panel() +
      detail('五指屈伸') +
      controls(
        'grip',
        [
          [0, '展开'],
          [1, '松握'],
          [2, '握紧'],
        ],
        s.preset
      ) +
      row(
        btn('播放屈伸', 'auto', s.palm.mode === 'flex' && !s.curl) +
          btn(s.relief ? '关闭肌肉联动' : '开启肌肉联动', 'muscle', s.relief)
      ) +
      detail('指节弯曲', '单指调节') +
      ['拇指', '食指', '中指', '无名指', '小指'].map((label, i) => meter(label, 'd' + i, 0, 0, 100, 1, '%')).join('') +
      light(s) +
      note('掌心与手背共用连续表面，五指保留独立骨链。肌肉和肌腱采用随屈曲量变化的形变。');
  } else {
    html =
      title('奔跑摆臂', '上臂前后摆动，肘部保持弯曲。手腕跟随前臂，拇指贴近松握的食指。') +
      detail('动作对照', '保留当前帧') +
      controls(
        'legacy',
        [
          [0, '本轮摆臂'],
          [1, '初版摆臂'],
        ],
        s.legacy ? 1 : 0
      ) +
      detail('镜头') +
      controls(
        'view',
        [
          ['正面', '正面'],
          ['侧面', '侧面'],
          ['手腕', '手腕'],
        ],
        s.view
      ) +
      detail('关节角度', '实时') +
      stats('angles') +
      row(btn(s.wire ? '收起骨架' : '骨架透视', 'wire', s.wire) + btn('手部特写', 'tab:4')) +
      light(s) +
      note('一个完整步态共 44 帧。双脚相位相差半个周期，前摆的手与同侧腿反向运动。数值表示当前关节的屈伸角。');
  }
  if (tab === 0 || practice(s)) {
    html +=
      detail('风雨试演') +
      controls(
        'breeze',
        [
          [0, '无风'],
          [1, '侧风'],
          [2, '风雨'],
        ],
        s.breeze
      );
    if (tab === 0) {
      html += row(
        btn('分解动作', 'tab:6') + (id === 0 ? btn('四段突刺', 'tab:7') : id === 3 ? btn('斜刘海特写', 'tab:3') : '')
      );
    }
  }
  $('side').innerHTML = html + '<footer>观山村 · 人物试演</footer>';
}
export function updateStat(name, values) {
  let g = $(name);
  if (!g) return;
  let keys = Object.keys(values);
  if (g.childElementCount !== keys.length) g.innerHTML = keys.map(k => '<div>' + k + '<b></b></div>').join('');
  keys.forEach((k, i) => (g.children[i].lastElementChild.textContent = values[k]));
}
