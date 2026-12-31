import {keyLabel, plainKey} from '../../engine/platform/browser/keyboard-bindings.js';
import {sceneGroups} from './scene-catalog.js';

export function bindSceneMenu({shortcuts, allowed, prepare, launch, refresh}) {
  const trigger = document.getElementById('scene-open');
  const dialog = document.getElementById('scene-menu');
  const scenes = document.getElementById('scene-list');
  const settings = document.getElementById('shortcut-list');
  const showScenes = document.getElementById('scene-tab');
  const showSettings = document.getElementById('shortcut-tab');
  const status = document.getElementById('shortcut-status');
  const cards = new Map(), rows = new Map();
  let recording = null, ignoreRelease = '';

  function element(tag, text, className) {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function button(text, className) {
    const result = element('button',text,className);
    result.type = 'button';
    return result;
  }
  for (const {label, scenes:items} of sceneGroups) {
    const section = document.createElement('section');
    const grid = element('div','','scene-grid');
    section.append(element('h3',label),grid);
    scenes.append(section);
    for (const [id,name,description,buttonId] of items) {
      const card = id === 'chick' ? element('a','','scene-card') : button('','scene-card');
      card.id = buttonId ?? 'scene-'+id;
      card.dataset.scene = id;
      const hint = element('kbd','','scene-key');
      card.append(element('strong',name,'scene-name'),hint,element('small',description));
      if (id === 'chick') {
        card.href = 'chick/index.html';
        card.dataset.version = dialog.dataset.chickVersion;
        const badge = element('span','','scene-save');
        badge.hidden = true;
        card.append(badge);
      }
      if (id === 'atlas') {
        card.setAttribute('aria-haspopup','dialog');
        card.setAttribute('aria-controls','shanhe-map');
      }
      if (id === 'guide') card.setAttribute('aria-controls','tour-guide');
      if (!buttonId) card.onclick = () => launch(id);
      grid.append(card);
      cards.set(id,{card,hint});
    }
  }

  for (const {label, actions} of shortcuts.groups) {
    const section = document.createElement('section');
    section.append(element('h3',label));
    settings.append(section);
    for (const action of actions) {
      const row = element('div','','shortcut-row');
      const record = button('','shortcut-record');
      const clear = button('清除','shortcut-clear');
      clear.setAttribute('aria-label','清除'+action.label+'的快捷键');
      row.append(element('span',action.label),record);
      if (!action.keys.length) row.append(clear);
      section.append(row);
      rows.set(action.id,{action,record,clear});
      record.onclick = () => {
        recording = recording === action.id ? null : action.id;
        status.textContent = recording ? `按下「${action.label}」的新按键，Esc 取消。` : '';
        update();
      };
      clear.onclick = () => {
        recording = null;
        const {saved} = shortcuts.set(action.id,null);
        status.textContent = saved ? '已清除快捷键。' : '已清除快捷键，浏览器无法保存设置。';
        update();
        record.focus();
      };
    }
  }

  function update() {
    for (const [id,{action,record,clear}] of rows) {
      const label = shortcuts.label(id) || '未设置';
      record.textContent = recording === id ? '按下新按键…' : label;
      record.setAttribute('aria-label',`${action.label}，当前${label}，点击改键`);
      record.setAttribute('aria-pressed',String(recording === id));
      clear.hidden = !shortcuts.keys(id).length;
    }
    for (const [id,{card,hint}] of cards) {
      hint.textContent = shortcuts.label('scene:'+id);
      hint.hidden = !hint.textContent;
      if (id !== 'chick') card.title = hint.textContent ? card.querySelector('small').textContent+' ('+hint.textContent+')' : card.querySelector('small').textContent;
    }
    trigger.title = '打开场景与玩法 ('+shortcuts.label('menu')+')';
    refresh();
  }
  function show(bindings) {
    recording = null;
    status.textContent = '';
    scenes.hidden = bindings;
    settings.hidden = !bindings;
    status.hidden = !bindings;
    dialog.scrollTop = 0;
    showScenes.setAttribute('aria-pressed',String(!bindings));
    showSettings.setAttribute('aria-pressed',String(bindings));
    update();
  }
  showScenes.onclick = () => show(false);
  showSettings.onclick = () => show(true);
  document.getElementById('shortcut-reset').onclick = () => {
    recording = null;
    status.textContent = shortcuts.reset() ? '已恢复默认快捷键。' : '已恢复默认，浏览器无法保存设置。';
    update();
  };
  trigger.onclick = () => {
    if (!allowed() || dialog.open) return;
    prepare();
    show(false);
    trigger.focus({preventScroll:true});
    dialog.showModal();
    trigger.setAttribute('aria-expanded','true');
    showScenes.focus();
  };
  document.getElementById('scene-close').onclick = () => dialog.close();
  dialog.addEventListener('close',() => {
    recording = null;
    trigger.setAttribute('aria-expanded','false');
  });
  dialog.addEventListener('focusin',e => {
    if (!recording || e.target === rows.get(recording).record) return;
    recording = null;
    status.textContent = '';
    update();
  });
  dialog.addEventListener('click',e => {
    if (e.target.closest('[data-scene]')) dialog.close();
  },true);
  update();

  return {
    activate(id) {if (allowed()) cards.get(id)?.card.click()},
    key(e) {
      if (e.type === 'keyup' && ignoreRelease === e.code) {
        ignoreRelease = '';
        e.preventDefault();
        e.stopImmediatePropagation();
        return true;
      }
      if (!dialog.open) return false;
      e.stopImmediatePropagation();
      if (e.type === 'keyup' || !recording || e.code === 'Tab') return true;
      e.preventDefault();
      if (e.repeat || !plainKey(e)) return true;
      ignoreRelease = e.code;
      if (e.code === 'Escape') {
        recording = null;
        status.textContent = '';
      } else {
        const {error,saved} = shortcuts.set(recording,e.code);
        status.textContent = error || (saved ? `已设为 ${keyLabel(e.code)}。` : '已改键，浏览器无法保存设置。');
        if (!error) recording = null;
      }
      update();
      return true;
    },
    refresh:update,
  };
}
