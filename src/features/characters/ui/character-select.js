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
      #character-studio{display:none;align-items:center;justify-content:center;text-decoration:none}
      #walker-character:has(+ #walker-portrait[aria-pressed=true]) #character-studio{display:flex}
      body.in-arena #walker-character{display:none}
      /* Keep the eyes, cheeks and mouth clear when the portrait fills a phone. */
      @media(max-width:760px) and (orientation:portrait),(max-height:515px) and (orientation:landscape){
        #walker-controls:has(#walker-portrait[aria-pressed=true]){
          grid-template-columns:minmax(0,min(36vw,144px)) minmax(0,min(30vw,115px));
          grid-template-rows:auto auto 36px 50px;gap:7px;bottom:max(125px,env(safe-area-inset-bottom))
        }
        #walker-character:has(+ #walker-portrait[aria-pressed=true]){display:contents}
        #walker-controls:has(#walker-portrait[aria-pressed=true]) :is(select,.character-choice){min-width:0;width:100%}
        #walker-controls:has(#walker-portrait[aria-pressed=true]) #walker-avatar{grid-area:1/1}
        #walker-controls:has(#walker-portrait[aria-pressed=true]) #walker-animal{grid-area:1/2}
        #walker-controls:has(#walker-portrait[aria-pressed=true]) #character-studio{grid-area:2/2}
        #walker-portrait[aria-pressed=true]{grid-area:2/1}
        #walker-portrait[aria-pressed=true] ~ #walker-stick{grid-area:3/1/5/2}
        #walker-portrait[aria-pressed=true] ~ #walker-places{grid-area:3/2;max-width:100%;align-self:center}
        #walker-controls:has(#walker-portrait[aria-pressed=true]) #walker-jump{position:static;grid-area:4/2}
        body:has(#walker-portrait[aria-pressed=true]) #gear-dock{top:max(154px,calc(env(safe-area-inset-top) + 132px))}
      }
      @media(max-width:760px) and (max-height:730px) and (orientation:portrait){
        #walker-controls:has(#walker-portrait[aria-pressed=true]){grid-template-rows:31px 31px 32px;gap:5px;bottom:max(118px,env(safe-area-inset-bottom))}
        #walker-portrait[aria-pressed=true] ~ #walker-stick{grid-area:auto;position:absolute;bottom:calc(100% + 6px);left:0;width:57px;height:57px}
        #walker-portrait[aria-pressed=true] ~ #walker-places{grid-area:3/1;width:100%}
        #walker-controls:has(#walker-portrait[aria-pressed=true]) #walker-jump{grid-area:3/2;flex-direction:row;gap:5px;width:100%;height:32px;border-radius:24px}
        body:has(#walker-portrait[aria-pressed=true]) #gear-dock{left:134px;top:max(108px,env(safe-area-inset-top))}
      }
      @media(max-height:515px) and (orientation:landscape){
        #walker-controls:has(#walker-portrait[aria-pressed=true]){
          grid-template-columns:minmax(0,min(21vw,136px)) minmax(0,min(16vw,109px));
          grid-template-rows:auto auto 30px 45px;gap:4px;bottom:65px
        }
        body:has(#walker-portrait[aria-pressed=true]) #gear-dock{top:68px;left:auto;right:max(12px,env(safe-area-inset-right))}
      }
    </style>
    <select id="walker-avatar" class="glass character-choice" aria-label="人物造型">
      ${Object.entries(characters).map(([id, {name, shortcut}]) => `<option value="${id}">${name}${shortcut ? '（' + shortcut + '）' : ''}</option>`).join('')}
    </select>
    <select id="walker-animal" class="glass character-choice" aria-label="七十二变" hidden>
      <option value="">七十二变 · 恢复本体</option>
      ${Object.entries(animalForms).map(([id, name]) => `<option value="${id}">${name}</option>`).join('')}
    </select>
    <a id="character-studio" class="glass character-choice" href="?human=1#eyes" target="_blank" rel="noopener">人物试演 ↗</a>`;
  panel.querySelector('#walker-portrait').before(slot);
  const avatar = slot.querySelector('#walker-avatar'), animal = slot.querySelector('#walker-animal');
  const studio = slot.querySelector('#character-studio');
  let flying = false;
  function sync() {
    slot.hidden = flying && avatar.value !== 'wukong';
    avatar.hidden = flying;
    animal.hidden = avatar.value !== 'wukong';
    const figure = characters[avatar.value]?.figure;
    studio.href = Number.isInteger(figure) ? '?human=1&figure=' + figure + '#eyes' : '?human=1#eyes';
  }
  return {
    onSelect(handler) { avatar.onchange = () => { handler(avatar.value); avatar.blur(); }; },
    onTransform(handler) { animal.onchange = () => { handler(animal.value); animal.blur(); }; },
    select(id) { avatar.value = id; sync(); },
    transform(id) { animal.value = id; },
    flight(on) { flying = on; sync(); },
  };
}
