export function dragonHud(reload){
  const hud = document.createElement('div');
  hud.id = 'arena-dragon';
  hud.innerHTML = `
    <style>
      body.dragon-duel :is(#gear,#side,#flight-height,#flight-control,#walker-jump){display:none!important}
      body.round-menu #arena-dragon,body:not(.dragon-duel) #arena-dragon{display:none}
      #arena-dragon{font-size:13px;font-variant-numeric:tabular-nums;color:var(--sand)}
      #arena-dragon .readout,#arena-dragon .legend{position:absolute;padding:8px 12px;border-radius:16px;background:var(--dark);white-space:nowrap}
      #arena-dragon .readout{top:calc(var(--gap) + 69px);left:var(--gap);color:#c0f7e0;letter-spacing:.04em}
      #arena-dragon .legend{bottom:calc(29px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%)}
      #arena[data-spell] #arena-dragon .legend{bottom:calc(105px + env(safe-area-inset-bottom))}
      #arena-dragon .weapons{position:absolute;right:var(--gap);bottom:calc(18px + env(safe-area-inset-bottom));display:grid;grid-template-columns:50px 82px;gap:7px;align-items:center}
      #arena-dragon button{touch-action:none;border:1px solid #a4ead16b;border-radius:50%;background:var(--dark);padding:0;color:#e8fff4;letter-spacing:.02em;height:50px;font-size:13px;user-select:none;-webkit-user-select:none}
      #arena-dragon button[data-active]{box-shadow:inset 0 0 0 2px #a5fbe3}
      #arena-dragon .weapons{grid-template-columns:50px 50px 82px}
      #arena-dragon .weapons .burst{grid-column:3}
      #arena-dragon .weapons :is([data-control=KeyZ],[data-control=KeyB]){border-color:#f8d28e;color:#ffe7b5}
      #arena-dragon .burst{grid-area:1 / 2 / 3 / 3;height:82px;align-self:end;display:grid;align-content:center;justify-items:center;gap:3px;border:1px solid #fde2a3;color:#fff1c7;font-size:15px;font-weight:600;background:radial-gradient(at 42% 10%,#216960,#103e38 65%,#092623);box-shadow:inset 0 0 0 3px #0d2a27,0 3px 18px #0b2d37aa}
      #arena-dragon .burst small{font-size:11px;font-weight:400;color:#c4ffea}
      #arena-dragon .burst[data-loading]{background:conic-gradient(#0f4a42 var(--charge),#0b211ee6 0)}
      #arena-dragon .reticle{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:32px;height:32px;border:1px solid #dbfff380;box-shadow:0 0 3px #051b18b3;border-radius:50%}
      #arena-dragon .reticle[data-lock]{border:2px solid #fddb88;box-shadow:0 0 5px #ac6716, inset 0 0 6px #f8bc63a6}
      #arena-dragon .reticle[data-hit]{outline:2px solid #fff9d0;outline-offset:5px}
      body.dragon-duel .rival-tag[data-target]{border-color:#fddb88;color:#fff6d6;background:#5d3814ed;box-shadow:0 0 0 2px #482910bd,0 0 8px #ffdc7a70}
      body.dragon-duel .rival-tag[data-target]::after{border-top-color:#fddb88}
      @media(max-width:860px),(max-height:520px),(pointer:coarse){#arena-dragon .legend{display:none}}
      @media(max-width:760px),(max-height:500px){
        #arena-dragon .readout{top:calc(var(--gap) + 58px);font-size:11px;padding:6px 9px}
        #arena-dragon .weapons{grid-template-columns:44px 44px 72px;gap:6px}
        #arena-dragon button{height:44px;font-size:12px}
        #arena-dragon .burst{height:72px;font-size:14px}
      }
    </style>
    <div class="readout"></div><div class="reticle" aria-hidden="true"></div>
    <div class="legend">WASD 飞行　空格升 · Q 降　Z 快升 · B 快降　左键或 J 元气炮</div>
    <div class="weapons">
      <button data-control="Space" type="button" aria-label="上升" aria-keyshortcuts="Space">上升</button>
      <button data-control="KeyZ" type="button" aria-label="快升" aria-keyshortcuts="Z">快升</button>
      <button data-control="KeyQ" type="button" aria-label="下降" aria-keyshortcuts="Q">下降</button>
      <button data-control="KeyB" type="button" aria-label="快降" aria-keyshortcuts="B">快降</button>
      <button data-control="KeyJ" type="button" class="burst" aria-label="元气炮" aria-keyshortcuts="J">元气炮<small>就绪</small></button>
    </div>`;
  document.querySelector('#arena').append(hud);
  const controls = [...hud.querySelectorAll('button')];
  const status = hud.querySelector('.readout'), reticle = hud.querySelector('.reticle');
  const fire = hud.querySelector('.burst'), indicator = fire.querySelector('small');
  const text = (el,value) => { if(el.textContent!==value)el.textContent=value };
  let gauge;
  function display(lock,flash,cooldown,height,overEdge){
    reticle.toggleAttribute('data-lock',!!lock);
    reticle.toggleAttribute('data-hit',flash>0);
    fire.toggleAttribute('data-loading',cooldown>0);
    const level=Math.round(100*(1-cooldown/reload));
    if(gauge!==level){
      gauge=level;
      fire.style.setProperty('--charge',level+'%');
    }
    text(indicator,cooldown>0?cooldown.toFixed(1)+' 秒':'就绪');
    const info=overEdge?' · 边界':lock?' · 锁定 '+lock.name:'';
    text(status,'神龙　'+height.toFixed(1)+' m'+info);
  }
  return {controls,display,show(on){document.body.classList.toggle('dragon-duel',on)}};
}
