export function flightPanel(toggle){
 const $=s=>document.querySelector(s);
 const hud=$('#flight-height'),flyButton=$('#fly'),touchPad=$('#flight-control');
 flyButton.onclick=toggle;
 const jumpMap=$('#jump-map'),dialog=$('dialog');
 function show(active){
   document.body.classList.toggle('flying',active);
   flyButton.setAttribute('aria-pressed',active);
   flyButton.title=active?'立即落到正下方 (V)':'御剑飞行 (V)';
   flyButton.querySelector('span').textContent=active?'落地':'御剑';
   touchPad.hidden=hud.hidden=!active;
   $('.tip span').textContent=active?(innerWidth<760?'点落地立即收剑 · 按住快降可控下降':'空格升 · Q 降 · Z 快升 · B 快降 · Shift 加速 · Shift + 空格登云 · V 立即落地'):(innerWidth<760?'摇杆行走 · 拖动转向':'WASD 移动 · 空格跑步 · K 跳跃');
 }
 function update(label,speed,dashing){
   if(hud.textContent!==label)hud.textContent=label;
   hud.style.setProperty('--speed',speed+'%');
   const dash=String(dashing);
   if(hud.dataset.dash!==dash)hud.dataset.dash=dash;
 }
 return {show,update,touchPad,blocked:()=>!jumpMap.hidden||dialog.open};
}
