export function flightPanel(toggle,movementTip,keyHint){
 const $=s=>document.querySelector(s);
 const hud=$('#flight-height'),flyButton=$('#fly'),touchPad=$('#flight-control');
 flyButton.onclick=toggle;
 const jumpMap=$('#jump-map'),dialog=$('dialog');
 function show(active){
   document.body.classList.toggle('flying',active);
   flyButton.setAttribute('aria-pressed',active);
   flyButton.title=(active?'立即落到正下方':'御剑飞行')+' ('+keyHint('flight')+')';
   flyButton.querySelector('span').textContent=active?'落地':'御剑';
   touchPad.hidden=hud.hidden=!active;
   $('.tip span').textContent=movementTip(active);
 }
 function update(label,speed,dashing){
   if(hud.textContent!==label)hud.textContent=label;
   hud.style.setProperty('--speed',speed+'%');
   const dash=String(dashing);
   if(hud.dataset.dash!==dash)hud.dataset.dash=dash;
 }
 return {show,update,touchPad,blocked:()=>!jumpMap.hidden||dialog.open};
}
