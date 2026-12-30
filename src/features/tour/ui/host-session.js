import {hostUi} from './heritage-host-ui.js';
const compact='(max-aspect-ratio:4/5),(max-width:560px) and (orientation:portrait)';
const overlays='dialog[open],#light:not([hidden]),#jump-map:not([hidden]),#climate:not([hidden]),#sound-panel:not([hidden]),body.clean,body.round-menu';
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));

export function hostSession({start,close,study,next}){
  const main=document.querySelector('main');
  const narrow=matchMedia(compact);
  const ui=hostUi({main,start,close,study,next});
  const {prompt}=ui;
  const label=prompt.querySelector('span');
  let lastPrompt;
  return {
    ...ui,
    get portrait(){return narrow.matches},
    get blocked(){return main.inert||!!document.querySelector(overlays)},
    get busy(){return main.inert||!!document.querySelector('dialog[open],#jump-map:not([hidden])')},
    active(on){main.inert=on;document.body.classList.toggle('host-chat',on)},
    dismiss(){lastPrompt=null;prompt.hidden=true},
    suggest(host,point){
      if(lastPrompt!==host){
        label.textContent='听'+host.story[0]+'讲古厝';
        prompt.setAttribute('aria-label',host.site.title+' · 听'+host.story[0]+'讲古厝');
        prompt.hidden=false;
        lastPrompt=host;
      }
      prompt.style.left=clamp((1+point.x)*innerWidth/2,82,innerWidth-82).toFixed(1)+'px';
      prompt.style.top=clamp((1-point.y)*innerHeight/2,64,innerHeight-70).toFixed(1)+'px';
    }
  };
}
