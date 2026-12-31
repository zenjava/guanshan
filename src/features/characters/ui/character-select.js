import { animalForms, characters } from '../domain/characters.js';

export function walkerCharacterControls(panel) {
  const slot = document.createElement('div');
  slot.id = 'walker-character';
  slot.innerHTML = `
    <style>
      #walker-character{justify-self:stretch;display:grid;gap:5px}
      .character-choice{min-height:31px;padding:0 9px;border-radius:20px;color:inherit;font:inherit;font-size:12px}
      .character-choice option{color:#241508;background:#fff8e9}
      #walker-character:focus-within .character-choice:focus-visible{outline:2px solid #ffe6af;outline-offset:2px}
      body.in-arena #walker-character{display:none}
    </style>
    <select id="walker-avatar" class="glass character-choice" aria-label="人物造型">
      ${Object.entries(characters).map(([id, {name, shortcut}]) => `<option value="${id}">${name}${shortcut ? '（' + shortcut + '）' : ''}</option>`).join('')}
    </select>
    <select id="walker-animal" class="glass character-choice" aria-label="七十二变" hidden>
      <option value="">七十二变</option>
      ${Object.entries(animalForms).map(([id, name]) => `<option value="${id}">${name}</option>`).join('')}
    </select>`;
  panel.querySelector('#walker-portrait').before(slot);
  const avatar = slot.querySelector('#walker-avatar'), animal = slot.querySelector('#walker-animal');
  let flying = false;
  function sync() {
    slot.hidden = flying;
    animal.hidden = avatar.value !== 'wukong';
  }
  return {
    onSelect(handler) { avatar.onchange = () => { handler(avatar.value); avatar.blur(); }; },
    onTransform(handler) { animal.onchange = () => { handler(animal.value); animal.blur(); }; },
    select(id) { avatar.value = id; sync(); },
    transform(id) { animal.value = id; },
    flight(on) { flying = on; sync(); },
  };
}
