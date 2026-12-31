import { animalForms, characters, cloneCount } from '../domain/characters.js';

export function characterSkillControls(root, cast, transform) {
  const bar = document.createElement('section');
  bar.id = 'character-skills';
  bar.setAttribute('aria-label', '角色技能');
  bar.hidden = true;
  bar.innerHTML = `
    <style>
      #character-skills{position:absolute;left:50%;bottom:calc(98px + env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;gap:5px;justify-content:center;align-items:flex-start;flex-wrap:wrap;width:max-content;max-width:min(340px,72vw)}
      #character-skills button{border:1px solid #efce8470;border-radius:9px;padding:7px 9px;min-height:36px;background:#172c28f0;color:#ffe6b2;font:600 12px/1.25 system-ui;white-space:nowrap}
      #character-skills button:enabled:hover,#character-skills button[aria-pressed=true]{background:#47402b;border-color:#f3ce84}
      #character-skills button:disabled{color:#d9cab0;opacity:.76}
      #character-skills kbd{font:11px system-ui;margin-inline-start:5px;color:#e4d2ad}
      #character-forms{width:100%;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;max-height:min(34vh,235px);overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y}
      #character-forms[hidden]{display:none}
      #character-forms button{font-weight:450}
      body.round-menu #character-skills{display:none}
      @media(max-width:810px),(max-height:590px){
        #character-skills{bottom:calc(85px + env(safe-area-inset-bottom))}
        #character-skills button{font-size:11px;min-height:31px;padding:5px 7px}
      }
      @media(max-width:760px) and (orientation:portrait){#character-skills{bottom:calc(181px + env(safe-area-inset-bottom))}}
      @media(max-height:495px){#character-skills{bottom:calc(76px + env(safe-area-inset-bottom))}}
      @media(pointer:coarse){#character-skills kbd{display:none}}
    </style>
    <button id="character-cast" type="button" aria-keyshortcuts="]"><span></span><kbd>]</kbd></button>
    <button id="character-transform" type="button" aria-controls="character-forms" aria-expanded="false"
      title="选择动物 · 按 . 依次变身" aria-keyshortcuts="."><span>七十二变</span><kbd>.</kbd></button>
    <div id="character-forms" role="group" aria-label="七十二变形态" hidden>
      ${[['', '恢复本体'], ...Object.entries(animalForms)].map(([id, name]) =>
        `<button type="button" data-animal="${id}">${name}</button>`).join('')}
    </div>`;
  root.append(bar);
  const primary = bar.querySelector('#character-cast'), toggle = bar.querySelector('#character-transform');
  const options = bar.querySelector('#character-forms'), primaryLabel = primary.querySelector('span');
  const toggleLabel = toggle.querySelector('span');
  const buttons = [...options.querySelectorAll('button')];
  function expand(on) {
    toggle.setAttribute('aria-expanded', String(on));
    options.hidden = !on;
  }
  primary.onclick = cast;
  toggle.onclick = () => expand(options.hidden);
  for (const button of buttons) button.onclick = () => {
    if (transform(button.dataset.animal)) expand(false);
  };
  let last = '';
  return function refresh(visible, avatar, animal, cooldown, ready) {
    const seconds = Math.ceil(cooldown);
    const key = [visible, avatar, animal, seconds, ready].join('|');
    if (key === last) return;
    last = key;
    bar.hidden = !visible || avatar === 'default';
    if (bar.hidden) {
      expand(false);
      return;
    }
    const skill = avatar === 'wukong' ? '毫毛分身' : characters[avatar].ability;
    primary.title = {
      wukong: `召唤 ${cloneCount} 名分身参战 15 秒`,
      thor: '以落点为中心，直接淘汰 10 米范围内的敌人',
      zoro: '连续挥出三道剑气，攻击正面 8 米范围',
      yang: '巨化腾空 10 秒，追击敌人并向地面重炮齐射',
    }[avatar];
    primaryLabel.textContent = seconds ? skill + ' · ' + seconds + ' 秒' : skill;
    primary.disabled = !ready || seconds > 0;
    toggle.hidden = avatar !== 'wukong';
    toggleLabel.textContent = animal ? '七十二变 · ' + animalForms[animal] : '七十二变';
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.animal === animal));
    if (toggle.hidden) expand(false);
  };
}
