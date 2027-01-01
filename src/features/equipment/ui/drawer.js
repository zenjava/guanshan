import { divineWeapons, forms, goldenStaff } from '../domain/forms.js';
import { formKey } from './form-keys.js';
import { inspectionStand } from '../rendering/armoury/stand.js';

const css = `
#gear-items #gear-traditional{background:radial-gradient(ellipse at top,#c7a16526,transparent),#9774401c;border-color:#e8c48d77}
#gear-items #gear-traditional[aria-pressed=true]{background:#f6deb1}
#gear-items #gear-traditional .figure svg{height:46px}
#gear-items #gear-traditional .caption{justify-content:center;gap:5px;padding:0 3px}
#gear-items #gear-traditional b{font-size:14px}
#gear-pouch.is-cabinet{width:min(850px,calc(100vw - 2 * var(--rail)));max-height:calc(100dvh - 24px);background:radial-gradient(ellipse at 28% -30%,#4a5b47,#192e29 55%,#10221f);gap:14px;color:#fff7e6}
#gear-pouch.is-cabinet>:not(.gear-head,#arsenal-view),#gear-pouch.is-cabinet :is(#gear-total,#gear-meat){display:none}
#gear-pouch.is-cabinet #gear-exit{margin-left:auto}
#gear-pouch.is-cabinet #gear-title{margin-left:5px}
#arsenal-back{border-radius:18px;font:13px system-ui;gap:4px;background:#ffffff14;height:32px;padding:0 11px}
#arsenal-back svg{width:14px;height:14px}
#arsenal-view{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(295px,1fr);gap:19px}
#arsenal-view button:focus-visible{outline:2px solid #eaba78;outline-offset:-3px}
#arsenal-stage{display:grid;grid-template-rows:1fr auto;min-width:0;gap:13px}
#arsenal-box{position:relative;display:flex;flex-direction:column;min-height:222px;overflow:hidden;isolation:isolate;background:radial-gradient(ellipse at 53% 44%,#566451,#293e38 72%,#1f332f);border:1px solid #dec28b40;border-radius:16px}
#arsenal-box:before,#arsenal-box:after{content:'';position:absolute;left:50%;top:50%;width:56%;aspect-ratio:1;transform:translate(-50%,-50%);border:1px solid #ffe6b61e;border-radius:50%;z-index:-1}
#arsenal-box:after{width:52%;border-style:dashed}
#arsenal-box canvas{display:block;width:100%;height:100%;position:absolute;inset:0;transform:scaleY(-1);touch-action:none;cursor:grab;outline:none;filter:drop-shadow(1px -9px 7px #0916118a)}
#arsenal-box canvas:active{cursor:grabbing}
#arsenal-box .case-title{margin:16px;pointer-events:none;z-index:1;display:flex;align-items:center;gap:10px}
#arsenal-box b{font:32px/1 brush,serif;letter-spacing:.03em}
#arsenal-box em{color:#eed7ad;font:13px/1.4 serif;letter-spacing:.15em}
#arsenal-optics{position:absolute;bottom:10px;left:11px;right:11px;display:flex;gap:7px;align-items:center}
#arsenal-optics small{font-size:11px;color:#e2e8d6;margin-right:auto;pointer-events:none}
#arsenal-optics button{border:1px solid #f2f0d339;background:#13262199;height:33px;min-width:33px;border-radius:18px;font-size:19px}
#arsenal-optics button:last-child{padding:0 11px;font-size:12px}
#arsenal-equip{gap:10px;display:flex;align-items:center;justify-content:space-between}
#arsenal-info{display:grid;gap:5px}
#arsenal-info .arsenal-pair{display:flex;gap:4px 13px;flex-wrap:wrap;font-size:13px;letter-spacing:0}
#arsenal-info .arsenal-pair span{white-space:nowrap}
#arsenal-info .arsenal-pair span:first-child{color:#c7ebd8}
#arsenal-use{flex-shrink:0}
#arsenal-info strong{font-weight:500;font-size:18px;letter-spacing:.09em;color:#f6d69e}
#arsenal-info small{font-size:12px;color:#d3dcca}
#arsenal-use{height:46px;padding:0 23px;gap:10px;background:#ffecc7;border-radius:25px;color:#342811;font-size:16px;font-weight:550}
#arsenal-use:hover{background:#fff6db}
#arsenal-use svg{width:17px;height:17px}
#arsenal-rail{display:grid;gap:11px;align-content:start}
#arsenal-tabs{display:flex;gap:5px;align-items:center;border-bottom:1px solid #cbdaba35}
#arsenal-tabs button{font-size:14px;gap:6px;padding:5px 7px 11px;color:#d4dace;position:relative}
#arsenal-tabs small{font:11px/1.2 system-ui;opacity:.82}
#arsenal-tabs button[aria-pressed=true]{color:#ffe3a7}
#arsenal-tabs button[aria-pressed=true]:after{content:'';height:2px;position:absolute;inset:auto 6px 0;background:#f6c278}
#arsenal-list{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
#arsenal-list button{border:1px solid #cad9c024;position:relative;overflow:hidden;border-radius:10px;height:51px;gap:5px;background:#e7f9e809;flex-direction:column;font-size:14px}
#arsenal-list button small{font-size:11px;color:#c1c8b5;letter-spacing:.09em}
#arsenal-list button:hover{background:#fff1da1c}
#arsenal-list [aria-pressed=true]{color:#ffeabb;border-color:#f2cb80;background:#cba7642b}
#arsenal-list [aria-pressed=true] small{color:#e5c698}
#arsenal-list [data-held=true]:after{content:'';position:absolute;top:6px;right:6px;width:4px;height:4px;background:#8ff2bb;border-radius:50%}
@media(max-width:695px){
 #arsenal-view{grid-template-columns:1fr;gap:12px}
 #gear-pouch.is-cabinet{max-width:460px;left:50%;translate:-50% 0;gap:10px;padding:13px}
 #arsenal-box{min-height:clamp(184px,30vh,252px)}
 #arsenal-box .case-title{margin:11px}
 #arsenal-box b{font-size:25px}
 #arsenal-box em{font-size:12px}
 #arsenal-stage{gap:10px}
 #arsenal-info strong{font-size:16px}
 #arsenal-use{height:40px;padding:0 15px;font-size:14px}
 #arsenal-list button{height:46px;gap:3px;font-size:13px}
 #arsenal-rail{gap:7px}
 #arsenal-optics{bottom:7px;left:9px;right:7px;gap:4px}
 #arsenal-optics small{font-size:10px}
 #arsenal-optics button{height:29px;min-width:29px}
}
@media(max-height:500px) and (min-width:696px){
 #arsenal-list button{height:41px;gap:2px}
 #arsenal-info strong{font-size:16px}
 #arsenal-view{gap:13px}
 #arsenal-list{gap:4px}
 #arsenal-rail{gap:7px}
}
`;
const sidearms=[
  {id:'knife',name:'山刀',action:'挥刀'},
  {id:'bow',name:'弓箭',action:'放箭'},
  {id:'rifle',name:'步枪',action:'开火'},
  {id:'sniper',name:'狙击枪',action:'开镜'},
];
const groups = [forms, divineWeapons, sidearms];
const chevron='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12m-6-6 6 6-6 6"/></svg>';

export function openCabinet(ui,renderer,modelFor,equip){
  const {pouch}=ui;
  const query=s=>pouch.querySelector(s);
  const title=query('#gear-title'),entry=query('#gear-traditional');
  title.insertAdjacentHTML('beforebegin','<button id="arsenal-back" hidden>'+chevron.replace('<path','<path transform="translate(20 0) scale(-1 1)"')+'装备</button>');
  pouch.insertAdjacentHTML('beforeend',`<style>${css}</style>
    <div id="arsenal-view" hidden>
      <div id="arsenal-stage">
        <div id="arsenal-box">
          <canvas aria-label="兵器三维预览，拖动旋转，放大后拖动平移"></canvas>
          <div class="case-title"><b></b><em></em></div>
          <div id="arsenal-optics"><small>拖动旋转 · 放大后平移</small>
            <button aria-label="缩小兵器">−</button><button aria-label="放大兵器">+</button><button>复位</button>
          </div>
        </div>
        <div id="arsenal-equip">
          <div id="arsenal-info" aria-live="polite"><strong></strong><small></small></div>
          <button id="arsenal-use">装备${chevron}</button>
        </div>
      </div>
      <div id="arsenal-rail">
        <div id="arsenal-tabs"><button>十八般兵器 <small>18</small></button><button>神兵</button><button>随身兵器 <small>04</small></button></div>
        <div id="arsenal-list"></div>
      </div>
    </div>`);
  const view=query('#arsenal-view'),back=query('#arsenal-back'),list=query('#arsenal-list');
  const tabs=[...query('#arsenal-tabs').children];
  const optical=query('#arsenal-optics').querySelectorAll('button');
  let stand, selected, held, tab=-1;
  function pick(info, which){
    selected=info;
    const model=modelFor(info.id);
    if (tab!==which) {
      tab=which;
      tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===tab)));
      list.replaceChildren();
      for(const item of groups[tab]){
        const b=document.createElement('button');
        b.dataset.form=item.id;
        b.dataset.held=String(held===item.id);
        b.innerHTML=item.name+'<small>'+(item===goldenStaff?'五段普攻':item.action)+'</small>';
        b.onclick=()=>pick(item,tab);
        list.append(b);
      }
    }
    for(const b of list.children)b.setAttribute('aria-pressed',String(b.dataset.form===info.id));
    query('.case-title b').textContent=info.name;
    query('.case-title em').textContent=model.name.split(' · ')[1]||'';
    const caption=query('#arsenal-info strong');
    caption.classList.toggle('arsenal-pair',!!info.basic);
    if(info.basic){
      const basic=document.createElement('span'),skill=document.createElement('span');
      basic.textContent=formKey('basic')+' 普攻 · '+info.basic.action;
      skill.textContent=formKey('weapon')+' 技能 · '+info.action;
      caption.replaceChildren(basic,skill);
    }else caption.textContent=info===goldenStaff?'五段普攻 · 蓄力重击':info.action;
    query('#arsenal-info small').textContent=info.skill ? info.skill.description + '。左键或 [ 也可出招。' :
      '随身兵器 · 数字 '+(sidearms.indexOf(info)+1)+' 快捷切换';
    const use=query('#arsenal-use');
    use.firstChild.data=held===info.id?'已装备':'装备';
    use.setAttribute('aria-label','装备'+info.name);
    stand.display(model,info.id);
  }
  function open(id){
    held=id;tab=-1;
    if(!stand)stand=inspectionStand(renderer,query('canvas'));
    pouch.classList.add('is-cabinet');
    view.hidden=back.hidden=false;
    title.textContent='观山兵器谱';
    const which=groups.findIndex(group=>group.some(item=>item.id===id));
    const index=which<0?0:which;
    pick(groups[index].find(item=>item.id===id)||forms[0],index);
    pouch.scrollTop=0;
    back.focus({preventScroll:true});
  }
  function close(){
    if(view.hidden)return;
    stand.close();
    view.hidden=back.hidden=true;
    title.textContent='随身装备';
    pouch.classList.remove('is-cabinet');
    entry.focus({preventScroll:true});
  }
  back.onclick=close;
  tabs.forEach((tab,index)=>{tab.onclick=()=>pick(groups[index][0],index)});
  optical[0].onclick=()=>stand.magnify(1/1.55);
  optical[1].onclick=()=>stand.magnify(1.55);
  optical[2].onclick=()=>stand.reset();
  query('#arsenal-use').onclick=()=>equip(selected.id);
  return {open,close,get active(){return !view.hidden},dispose:close};
}
