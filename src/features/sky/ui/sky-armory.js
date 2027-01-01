import {divineWeapons, forms, formById, goldenStaff} from '../../equipment/domain/forms.js';
import { formKey } from '../../equipment/ui/form-keys.js';
import { arsenal,gearIcon } from '../../equipment/ui/equipment-hud.js';

const titles=['横斩','七剑','天剑'],letters=['Q','E','X'];
const set=(node,value)=>{if(node.textContent!==value)node.textContent=value};
const hideIf=(node,value)=>{if(node.hidden!==value)node.hidden=value};
const style=`
#cloud-city .sky-kit{display:flex;align-items:flex-end;gap:8px;position:absolute;bottom:var(--base);right:var(--pad);font-variant-numeric:tabular-nums}
#cloud-city .sky-kit button{border-radius:19px;line-height:1.14;min-height:52px;padding:9px 12px;font-size:13px;flex-direction:column;gap:4px;touch-action:none}
#cloud-city .sky-kit small{color:#ffdea2;opacity:1;font-size:11px;min-height:1em}
#cloud-city .sky-kit .saber{display:flex;gap:5px}
#cloud-city .saber button{position:relative;overflow:hidden;min-width:52px;background:linear-gradient(165deg,#1f5955eb,#072022f5);color:#e3fff4;border-color:#a3ddd692}
#cloud-city .saber button:last-child{background:linear-gradient(165deg,#926337f7,#352717ef);border-color:#f6d69395}
#cloud-city .saber button[data-dim=true]{color:#dedbd3;background:#0b2633cf}
#cloud-city .sky-kit .pack{border-color:#fdd67485;min-width:75px}
#cloud-city .sky-kit .pack span{font-weight:550}
#cloud-city .sky-kit .basic{background:#143d36ef;color:#ccf2de;border-color:#9cd3bcaa}
#cloud-city .sky-kit .shot{background:#ffe8b4;color:#412b19;border-color:#fff0ca}
#cloud-city .sky-kit .shot small{color:#4b331f}
#cloud-city .sky-kit .shot.held{background:#ffce74}
#cloud-city .sky-kit .sight[aria-pressed=true]{color:#123438;background:#b6e5d8}
#cloud-city .sky-kit .sight[aria-pressed=true] small{color:#123438}
#cloud-city .kit-message{position:absolute;bottom:calc(100% + 10px);right:0;white-space:nowrap;font-size:13px;padding:6px 12px;border-radius:13px;background:#0d3038e3;color:#ffeabf}
#cloud-city .sky-cross{position:absolute;left:50%;top:50%;height:21px;width:21px;transform:translate(-50%,-50%);border:1px solid #fffae3;border-radius:100%;pointer-events:none;box-shadow:0 1px 3px #0a192866,inset 0 0 4px #0a19285e}
#cloud-city .sky-cross:after{position:absolute;content:"";left:8px;top:8px;width:3px;height:3px;border-radius:50%;background:#ffe597;box-shadow:0 0 2px #291907}
#cloud-city .arm-option{display:grid;grid-template-columns:22px 82px auto 1fr;gap:11px;align-items:center;text-align:left;width:100%;border-radius:12px;background:#fff1;border:1px solid #e1ece319;margin-block:4px;padding:7px 10px;font-size:14px}
#cloud-city .arm-option svg{fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;width:100%;height:36px}
#cloud-city .arm-option[aria-pressed=true]{color:#ffecbf;background:#255755;border-color:#ffdc85a0}
#cloud-city .arm-option small{font:12px system-ui;text-align:right}
#cloud-city .arm-option kbd{font:12px system-ui;opacity:.68}
#cloud-city .sky-forms{margin:8px 0 6px}
#cloud-city .sky-forms summary{cursor:pointer;padding:10px 12px;background:#d2bc8d1c;border-radius:10px;color:#ffe3a4}
#cloud-city .sky-forms div{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;padding:6px 0}
#cloud-city .sky-forms button{min-width:0;display:flex;flex-direction:column;gap:3px;padding:6px;font-size:13px;border-radius:10px}
#cloud-city .sky-forms button small{font-size:11px;opacity:.78}
#cloud-city .sky-forms button[aria-pressed=true]{border-color:#ffd781;background:#31594e}
#cloud-city .kit-help{font-size:12px;color:#c9ded7}
#cloud-city[data-mode=fight] .sky-kit{right:auto;left:var(--pad)}
@media(max-width:1110px) {
 #cloud-city[data-mode=walk] .sky-kit{bottom:calc(var(--base) + 100px)}
 #cloud-city[data-mode=fight] .sky-kit{left:50%;transform:translateX(-50%);bottom:calc(var(--base) + 83px)}
}
@media(max-width:780px){
 #cloud-city .sky-kit{gap:4px}
 #cloud-city .sky-kit button{min-height:47px;padding:7px 8px;font-size:12px;border-radius:16px}
 #cloud-city .sky-kit .pack{min-width:61px}
 #cloud-city .sky-kit .saber{gap:4px}
 #cloud-city .sky-kit .saber button{min-width:44px;padding:7px 5px}
 #cloud-city .arm-option{font-size:13px;grid-template-columns:17px 61px auto 1fr;gap:8px}
 #cloud-city[data-mode=walk] .sky-kit{bottom:var(--base)}
 #cloud-city[data-mode=walk] .saber{position:absolute;right:0;bottom:calc(100% + 5px)}
 #cloud-city[data-mode=walk] .sky-kit:has(.saber:not([hidden])) .kit-message{bottom:calc(100% + 63px)}
}
@media(max-width:780px) and (min-height:531px){
 #cloud-city[data-mode=walk] .sky-actions{bottom:calc(var(--base) + 128px)}
 #cloud-city[data-mode=walk] .sky-note{bottom:calc(var(--base) + 186px)}
}
@media(max-height:530px){
 #cloud-city[data-mode=walk] .sky-kit{bottom:calc(var(--base) + 105px)}
 #cloud-city[data-mode=walk] .sky-note{display:none}
 #cloud-city[data-mode=walk] .saber{position:static}
}
@media(min-width:1111px) and (pointer:coarse){
 #cloud-city[data-mode=fight] .sky-kit{left:calc(var(--pad) + 124px)}
}
`;

export function createSkyArmory(el,press){
  const kit=document.createElement('div');
  kit.className='sky-kit';kit.hidden=true;
  kit.innerHTML=`<style>${style}</style>
  <div class="saber">${titles.map((label,i)=>`<button type="button" data-act="art-${i+1}" aria-keyshortcuts="${letters[i]}"><span>${label}</span><small>${letters[i]}</small></button>`).join('')}</div>
  <button type="button" class="pack" data-act="gear" aria-keyshortcuts="G" title="打开装备栏（G）"><span>装备</span><small>G</small></button>
  <button type="button" class="sight" data-act="aim" aria-keyshortcuts="F"><span>瞄准</span><small>F</small></button>
  <button type="button" class="basic" data-act="basic" hidden><span></span><small></small></button>
  <button type="button" class="shot"><span>开火</span><small>按住</small></button>
  <output class="kit-message" hidden></output>`;
  const cross=document.createElement('div');
  cross.className='sky-cross';cross.hidden=true;
  el.append(kit,cross);
  const q=s=>kit.querySelector(s),pack=q('.pack'),shot=q('.shot'),sight=q('.sight');
  const saber=q('.saber'),message=q('.kit-message'),basic=q('.basic');
  let trigger=null;
  function release(cancelled=true){
    if(trigger===null)return;
    const id=trigger;trigger=null;
    if(shot.hasPointerCapture(id))shot.releasePointerCapture(id);
    shot.classList.remove('held');press('trigger',false,cancelled);
  }
  shot.onpointerdown=e=>{
    if(e.button!==0||trigger!==null)return;
    e.preventDefault();trigger=e.pointerId;shot.setPointerCapture(trigger);
    shot.classList.add('held');press('trigger',true);
  };
  shot.onlostpointercapture=shot.onpointerup=shot.onpointercancel=e=>{if(e.pointerId===trigger)release(e.type!=='pointerup')};
  shot.onclick=e=>{if(!e.detail){press('trigger',true);press('trigger',false)}};
  function hide(){release();kit.hidden=cross.hidden=true}
  function update(s,fight,aimPoint){
    if(kit.hidden)kit.hidden=false;
    const spec=formById.get(s.form)||arsenal[s.kind],ranged=!!spec?.capacity;
    set(pack.firstElementChild,spec?spec.name:'装备');
    set(pack.lastElementChild,ranged?'G · '+s.ammo[s.kind]+'/'+spec.capacity:'G · 换装');
    hideIf(sight,!ranged);hideIf(shot,fight||!spec);
    hideIf(basic,!spec?.basic);
    if(spec?.basic){
      set(basic.firstElementChild,spec.basic.action);
      set(basic.lastElementChild,s.cooldown>0?s.cooldown.toFixed(1)+'s':'普攻 '+formKey('basic'));
      const label='普攻 · '+spec.basic.action;
      if(basic.title!==label)basic.title=label;
    }
    set(sight.firstElementChild,s.aiming?'收镜':s.kind==='sniper'?'开镜':'瞄准');
    if(sight.getAttribute('aria-pressed')!==String(s.aiming))sight.setAttribute('aria-pressed',String(s.aiming));
    const staff=spec===goldenStaff,charging=staff&&s.staffCharge>0;
    if(spec)set(shot.firstElementChild,charging?'蓄力':staff?'普攻':spec.action);
    set(shot.lastElementChild,charging?Math.floor(s.staffCharge*100)+'%':s.cooldown>0?s.cooldown.toFixed(1)+'s':staff?'长按蓄力':spec?.basic?'技能 '+formKey('weapon'):s.form?'点击':'按住');
    for(let i=0;i<3;i++){
      const b=saber.children[i],d=s.skills[i];
      set(b.lastElementChild,d>.001?d.toFixed(1)+'s':letters[i]);
      if((d>.001)!==(b.dataset.dim==='true'))b.dataset.dim=String(d>.001);
      const hint=d>.001?'冷却剩余 '+d.toFixed(1)+' 秒':titles[i]+'（'+letters[i]+'）';
      if(b.title!==hint)b.title=hint;
    }
    hideIf(message,!s.note);set(message,s.note);
    hideIf(cross,!ranged||(!fight&&!s.aiming));
    if(!cross.hidden){
      cross.style.left=(fight?50+50*aimPoint.x:50)+'%';
      cross.style.top=(fight?50-50*aimPoint.y:50)+'%';
    }
  }
  return {update,release,hide};
}

export function armoryList(state){
  const options=Object.entries(arsenal).map(([id,s])=>`<button class="arm-option" type="button" data-act="slot-${s.slot}" aria-pressed="${id===state.kind&&!state.form}"><kbd>${s.slot}</kbd>${gearIcon(id)}<span>${s.name}</span><small>${s.capacity?state.ammo[id]+' / '+s.capacity:id==='sword'?'剑法三式':'近身'}</small></button>`).join('');
  const card = f => '<button type="button" data-act="form-'+f.id+'" title="'+f.skill.description+'" aria-pressed="'+(state.form===f.id)+'">'+f.name+'<small>'+(f===goldenStaff?'五段普攻 · 蓄力':f.basic?f.basic.action+' · '+f.action:f.action)+'</small></button>';
  const catalogue = '<details class="sky-forms"><summary>十八般兵器</summary><div>'+forms.map(card).join('')+'</div></details>';
  const relic = '<details class="sky-forms"><summary>神兵</summary><div>'+divineWeapons.map(card).join('')+'</div></details>';
  return options+catalogue+relic+'<p class="kit-help">数字 1–5 切换装备，T 补给。Q 横斩，E 七剑，X 天剑。十八般兵器用 '+formKey('basic')+' 普攻、'+formKey('weapon')+' 施展技能，擂台上空格闪避，L 施法。</p>';
}
