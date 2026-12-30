const css = `
#tour-host{width:100%;justify-content:start;gap:7px;padding:9px 6px 2px;font-size:13px;letter-spacing:.08em;color:#f6daa3}
#tour-host:hover{background:none;color:white}
#tour-host svg,#host-greet svg,#host-dialog svg{width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;flex:none}
#tour-host span{margin-left:auto;font-size:17px;line-height:1}
#host-greet{position:fixed;z-index:4;transform:translate(-50%,-100%);transition:background .15s;white-space:nowrap;gap:7px;height:39px;padding:0 11px 0 14px;border:1px solid #f3deb9aa;border-radius:22px;background:#152a26ed;color:#fff6df;font-size:13px;box-shadow:0 2px 12px #1b221f44}
#host-greet:hover{background:#603322}
#host-greet:after{position:absolute;width:7px;height:7px;bottom:-5px;background:inherit;transform:rotate(45deg);border:solid #f3deb9aa;border-width:0 1px 1px 0;content:""}
#host-greet svg{color:#e9c386}
#host-greet kbd{display:inline-grid;place-items:center;border:1px solid #fff3d96b;border-radius:6px;width:21px;height:21px;font:12px system-ui;color:#f9e2b0}
body.host-chat main{visibility:hidden}
#host-dialog{position:fixed;inset:0;display:flex;align-items:flex-end;justify-content:flex-end;z-index:42;background:linear-gradient(270deg,#0b25253b,transparent 51%),linear-gradient(0deg,#1b211842,transparent 34%);padding:max(20px,env(safe-area-inset-top)) max(5vw,env(safe-area-inset-right)) max(8vh,env(safe-area-inset-bottom)) 14px;touch-action:none;color:#fffaec}
#host-card{position:relative;background:linear-gradient(123deg,#1e342ef7,#0e2422ef);border:1px solid #e3d8b055;box-shadow:0 13px 49px #071c2047;width:min(426px,46vw);max-height:100%;backdrop-filter:blur(16px);border-radius:23px;padding:23px 27px 24px;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;scrollbar-width:thin}
#host-meta,#host-actions,#host-heading,#host-by{display:flex;align-items:center;gap:10px}
#host-dialog button{min-height:36px;border-radius:23px;gap:7px;letter-spacing:.04em;font-size:13px}
#host-dialog button:focus-visible{outline-offset:1px}
#host-meta{font-size:12px;color:#e7c993;letter-spacing:.08em}
#host-by{gap:8px;flex:1}
#host-by b{font-weight:520;color:#fff2d4;font-size:15px}
#host-by:before{content:"";height:13px;width:3px;border-radius:3px;background:#d79860}
#host-dialog #host-voice{padding:0 6px;font-size:12px;color:#eed6ac}
#host-voice[aria-pressed=true]{background:#f6d7a421}
#host-close{width:36px;margin-right:-6px;border:1px solid #fcf2dc55}
#host-heading{margin:12px 0 10px;gap:12px}
#host-dialog h2{display:inline;font:500 clamp(23px,2.3vw,34px)/1.3 STKaiti,KaiTi,"Songti SC",serif;letter-spacing:.06em;overflow-wrap:anywhere;margin:0}
#host-confidence{font-size:11px;letter-spacing:.06em;white-space:nowrap;color:#d9ccb4;border:1px solid #e4d5ab59;border-radius:5px;padding:3px 6px}
#host-subtitle{display:flex;align-items:center;gap:8px;letter-spacing:.075em;color:#e4bf83;font-size:13px}
#host-subtitle:after{content:"";height:1px;flex:1;background:linear-gradient(90deg,#d1c29e61,transparent)}
#host-story{font-family:"Songti SC","Noto Serif CJK SC",serif;line-height:1.85;font-size:17px;min-height:7.4em;font-weight:500;letter-spacing:.035em;margin:13px 0 16px;user-select:text}
#host-page{font:13px Georgia,serif;font-variant-numeric:tabular-nums;color:#c8c6ac}
#host-actions{gap:8px}
#host-actions button{min-height:42px;padding:0 13px}
#host-actions #host-study{margin-left:auto;border:1px solid #f3e7c846}
#host-actions #host-next{padding:0 18px;background:#faebca;color:#462e1f}
#host-actions #host-next:hover{background:#fff7e6}
@media(max-width:760px),(max-height:550px){
  #tour-host{padding-top:6px;font-size:12px}
  #host-greet{height:42px}
  #host-dialog{padding:max(12px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(14px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))}
  #host-card{width:min(49vw,390px);border-radius:20px;padding:14px 18px 16px}
  #host-heading{margin:5px 0 6px}
  #host-story{font-size:15px;margin:9px 0 13px;line-height:1.72;min-height:6.88em}
  #host-actions button{min-height:40px}
}
@media(max-aspect-ratio:4/5),(max-width:560px) and (orientation:portrait){
  #host-dialog{justify-content:center;background:linear-gradient(0deg,#1b211878,transparent 62%)}
  #host-card{width:min(100%,460px);max-height:56dvh}
}
@media(max-height:490px),(max-width:365px){
  #host-dialog{padding:8px max(10px,env(safe-area-inset-right)) max(9px,env(safe-area-inset-bottom)) max(10px,env(safe-area-inset-left))}
  #host-card{padding:9px 15px 13px}
  #host-story{font-size:14px;line-height:1.62;min-height:4.86em;margin:6px 0 10px}
  #host-heading{margin:2px 0 4px}
  #host-dialog h2{font-size:21px}
  #host-actions button,#host-actions #host-next{padding:0 11px}
}
@media(pointer:coarse){#host-greet kbd{display:none}#host-greet{padding-right:14px}}
@media(prefers-reduced-motion:no-preference){#host-card{animation:host-enter .22s ease-out both}@keyframes host-enter{from{opacity:.2;transform:translateY(8px)}}}
`;

// SpeechSynthesisVoice has no standard gender field. A local voice can
// identify itself by a label or a familiar installed system voice name.
function localMandarin(voices){
  const choices=[];
  for(const voice of voices){
    const lang=voice.lang?.replace(/_/g,'-')||'';
    if(voice.localService!==true||!/^(?:zh|cmn|zh-cmn)(?:-Han[st])?(?:-CN|-SG|-TW)?$/i.test(lang))continue;
    const label=[voice.name,voice.voiceURI,voice.gender].join(' ');
    if(/https?:\/\/|online|remote|network|cloud|在线|线上|線上|网络|網路|云端|雲端|远程|遠端|粤语|粵語|Cantonese/i.test(label))continue;
    // Reject explicit male labels and known system voices *before* ranking
    // defaults. Neither a missing female voice nor an error may select one.
    const compact=label.replace(/[\s._-]/g,'');
    const male=/男|(?:^|[^a-z])(?:male|man|masculine|boy|yun[ ._-]?[a-z]+)(?:$|[^a-z])/i.test(label)
      ||/kangkang|yunxi|yunyang|yunjian|yunhao|yunfeng|yunye|yunze|zhiwei|康康|志偉|志伟|[云雲][希熙西扬揚健建剑劍峰枫楓皓浩夏野泽澤哲龙龍]/i.test(compact);
    if(male||/^m$/i.test(voice.gender))continue;
    const female=/female|woman|女[声音聲性]|婷婷|美佳|莉莉|慧慧|瑶瑶|涵涵|晓晓|晓伊|雅婷/i.test(label)
      ||/tingting|meijia|lili|huihui|yaoyao|hanhan|xiaoxiao|xiaoyi|yating/i.test(compact);
    const fallback=/-CN$|-TW$/i.test(lang)&&(voice.default===true||/\bdefault\b|默认|默認|預設/i.test(label));
    if(!female&&!fallback)continue;
    const rank=(female?4:0)+(/-CN$|-Hans$/i.test(lang)?2:0)+(voice.default?1:0);
    choices.push({voice,female,rank});
  }
  return choices.sort((a,b)=>b.rank-a.rank);
}

export function hostUi({main,start,close,study,next}) {
  const style=document.createElement('style');
  style.textContent=css;
  document.head.append(style);
  const prompt=document.createElement('button');
  prompt.id='host-greet';prompt.hidden=true;
  prompt.setAttribute('aria-keyshortcuts','N');
  prompt.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 1-8 8H9l-5 3 1-6a8.2 8.2 0 1 1 15-5Z"/><path d="M8 10h8m-8 4h5"/></svg><span></span><kbd>N</kbd>';
  prompt.onclick=start;
  main.append(prompt);
  const panel=document.createElement('section');
  panel.id='host-dialog';panel.hidden=true;
  panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');
  panel.setAttribute('aria-labelledby','host-place');
  panel.setAttribute('aria-describedby','host-by host-subtitle host-story');
  panel.innerHTML=`
    <div id="host-card">
      <div id="host-meta">
        <div id="host-by"><b></b>虚拟讲解员</div>
        <button id="host-voice" hidden aria-pressed="false" title="使用设备上的普通话语音">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9H3Zm13 0q3 3 0 6m3-9q6 6 0 12"/></svg><span>朗读</span>
        </button>
        <button id="host-close" aria-label="结束讲解，返回步行" title="结束讲解 · Esc"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6"/></svg></button>
      </div>
      <div id="host-heading"><h2 id="host-place"></h2><span id="host-confidence"></span></div>
      <div id="host-subtitle"></div>
      <p id="host-story" aria-live="polite"></p>
      <div id="host-actions">
        <span id="host-page"></span>
        <button id="host-study"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.8"/><path d="m15 15 6 6M7 10h6m-3-3v6"/></svg>近看古厝</button>
        <button id="host-next" aria-keyshortcuts="N" title="继续 · N"><span></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg></button>
      </div>
    </div>`;
  document.body.append(panel);
  const $=s=>panel.querySelector('#host-'+s);
  $('close').onclick=()=>close();
  $('study').onclick=study;
  $('next').onclick=next;
  // Never send a house name or dialogue to a remote synthesizer. A local
  // Mandarin voice is optional; the text and navigation always work offline.
  const voiceButton=$('voice'), synth=window.speechSynthesis;
  let choices=[],utterance,speak=false;
  const voiceTitle=choice=>choice?.female?'使用设备上的普通话女声':'使用设备上的本地普通话语音';
  function voices(){
    choices=window.SpeechSynthesisUtterance?localMandarin(synth?.getVoices?.()||[]):[];
    voiceButton.hidden=!choices.length;
    if(!utterance)voiceButton.title=voiceTitle(choices[0]);
  }
  function stopVoice(){
    if(utterance){utterance=null;synth.cancel()}
    voiceButton.title=voiceTitle(choices[0]);
    voiceButton.querySelector('span').textContent='朗读';
    voiceButton.setAttribute('aria-pressed','false');
  }
  function read(list=choices){
    stopVoice();
    if(!list.length||!speak||panel.hidden)return;
    const {voice}=list[0];
    const line=new SpeechSynthesisUtterance($('story').textContent);
    utterance=line;
    line.onend=()=>{
      if(line!==utterance)return;
      utterance=null;stopVoice();
    };
    line.onerror=event=>{
      if(line!==utterance)return;
      utterance=null;
      if(['voice-unavailable','language-unavailable','synthesis-failed','synthesis-unavailable'].includes(event.error)&&list.length>1){
        read(list.slice(1));
      }else{
        speak=false;
        stopVoice();
      }
    };
    voiceButton.title=voiceTitle(list[0]);
    voiceButton.setAttribute('aria-pressed','true');
    voiceButton.querySelector('span').textContent='停止';
    try{
      line.lang=voice.lang;
      line.voice=voice;
      line.rate=.94;
      // Preserve native pitch, including when only a fallback voice exists.
      synth.speak(line);
    }catch{
      line.onerror({error:'synthesis-failed'});
    }
  }
  voiceButton.onclick=()=>{speak=!utterance;read()};
  synth?.addEventListener('voiceschanged',voices);
  function show(host,page){
    const {site,story}=host;
    if(panel.hidden)voices();
    $('by').querySelector('b').textContent=story[0];
    $('place').textContent=site.title;
    $('confidence').textContent=site.confidence;
    $('subtitle').textContent=story[1];
    $('story').textContent=story[page+2];
    $('page').textContent=page?'02 / 02':'01 / 02';
    $('next').querySelector('span').textContent=page?'去走走':'接着听';
    $('next').title=page?'返回步行 · N':'下一段 · N';
    panel.hidden=false;
    $('card').scrollTop=0;
    $('next').focus({preventScroll:true});
    read();
  }
  function cycle(back){
    const buttons=[...panel.querySelectorAll('button:not([hidden])')];
    const i=buttons.indexOf(document.activeElement);
    buttons[(i+(back?-1:1)+buttons.length)%buttons.length].focus();
  }
  function hide(){
    stopVoice();speak=false;
    panel.hidden=true;
  }
  function dispose(){
    hide();
    synth?.removeEventListener('voiceschanged',voices);
    panel.remove();prompt.remove();style.remove();
  }
  return {prompt,show,hide,cycle,dispose};
}
