import { counts, sections } from '../domain/catalogue.js';
import { galleryStyle } from './gallery-ui.js';
const middle = {
  lily:'浮叶',canola:'田间',tea:'茶垄',ivy:'石墙',
  osmanthus:'花枝',persimmon:'果枝',camellia:'枝叶',pine:'树冠',fir:'树冠',shade:'树冠'
};
const symbols = {
  sprig:'M5 22 14 8M9 16C5 16 2 12 3 6Q11 8 9 16ZM10 15Q16 19 22 11Q15 9 10 15ZM13 10C10 6 15 3 19 2Q20 9 13 10Z',
  index:'M3 5Q7 3 12 6Q17 3 21 5V19Q16 17 12 20Q8 17 3 19ZM12 6V20',
  stock:'M3 5H5M3 12H5M3 19H5M9 5H21M9 12H21M9 19H21',
  show:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12A3 3 0 1 0 9 12A3 3 0 1 0 15 12Z',
  hide:'M3 3 21 21M9 5Q16 3 22 12L19 16M6 7Q4 9 2 12Q8 21 17 18M10 10A3 3 0 0 0 14 14',
  back:'M21 12H3M10 5 3 12 10 19',
  next:'M3 12H21M14 5 21 12 14 19',
  go:'M8 5 15 12 8 19',
  close:'M5 5 19 19M19 5 5 19',
};
const icon = key => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+symbols[key]+'"/></svg>';
const serial = i => String(i).padStart(2,'0');
const number = n => n.toLocaleString('zh-CN');
const button = (action,label,symbol,caption='') =>
  '<button type="button" class="pg-'+action+'" aria-label="'+label+'" title="'+label+'">'+
  icon(symbol)+(caption?'<span>'+caption+'</span>':'')+'</button>';

// Installed upon module import, before village and equipment shortcuts.
// Allow native keyboard activation, screen reader navigation and zoom.
let capture;
if (typeof window!=='undefined') {
  const dispatch = event => capture?.(event);
  window.addEventListener('keydown',dispatch,true);
  window.addEventListener('keyup',dispatch,true);
}

export function galleryPanel({select,frame,step,close,cancel}){
  let root,ui,list,inventory,sheet,previousFocus,wasInert,sheetTrigger,quiet;
  let viewIndex=0,viewCount=0;
  const interrupt=e=>{if(e.target.tagName==='CANVAS')cancel()};
  const main = document.querySelector('main');
  const get = selector => root.querySelector(selector);
  const unitFor = key => sections.find(group=>group.items.some(([id])=>id===key))?.unit;
  function mount() {
    root = document.createElement('section');
    root.id='plant-gallery';
    root.hidden=true;
    root.setAttribute('aria-label','观山草木志');
    root.innerHTML=`<style>${galleryStyle}</style>
      <div class="pg-veil" hidden aria-hidden="true"></div>
      <div class="pg-bar">
        <div class="pg-brand">${icon('sprig')}观山草木志</div>
        <div class="pg-nav">
          ${button('open','植物图录','index','图录')}
          ${button('stock','资源清单','stock','资源清单')}
          ${button('mask','收起界面','hide')}
          ${button('exit','返回村庄','back','返回村庄')}
        </div>
      </div>
      <div class="pg-base">
        <div class="pg-note" aria-live="polite" aria-atomic="true">
          <div class="pg-mark"><b></b><small></small><i></i><span></span></div>
          <div class="pg-name"><h2 id="plant-title"></h2><span class="pg-count"></span></div>
          <p></p>
        </div>
        <div class="pg-step">
          <small class="pg-navhelp">拖动环视　·　滚轮聚焦　·　左右键翻页</small>
          <div class="pg-focus">
            ${button('prev','上一种植物','back')}
            <div class="pg-cameras" role="group" aria-label="观察距离">
              <button type="button" data-view="close">近看</button>
              <button type="button" data-view="walk">林间</button>
              <button type="button" data-view="wide">全貌</button>
            </div>
            ${button('next','下一种植物','next')}
          </div>
        </div>
      </div>
      ${button('show','显示草木志界面','show')}
      <div class="pg-sheets" hidden>
        <div class="pg-sheet" role="dialog" aria-modal="true" aria-labelledby="pg-heading">
          <div class="pg-head"><strong id="pg-heading"></strong>${button('dismiss','收起面板','close')}</div>
          <div class="pg-total" hidden>植株合计<strong></strong></div>
          <div class="pg-index pg-list" id="plant-index" aria-label="植物目录"></div>
          <div class="pg-list" id="plant-inventory" role="region" aria-label="种植数量" tabindex="0"></div>
          <p class="pg-fine"></p>
          <button type="button" class="pg-switch"></button>
        </div>
      </div>`;
    document.body.append(root);
    list=get('#plant-index');
    inventory=get('#plant-inventory');
    sheet=get('.pg-sheets');
    ui=[get('.pg-bar'),get('.pg-base')];
    get('.pg-open').onclick = () => drawer('list');
    get('.pg-stock').onclick = () => drawer('stock');
    get('.pg-switch').onclick = () => drawer(list.hidden?'list':'stock');
    get('.pg-dismiss').onclick = () => drawer();
    sheet.onclick = e => {
      if(e.target===sheet)return drawer();
      const row=e.target.closest('[data-plant]');
      if (row) select(row.dataset.plant);
    };
    get('.pg-prev').onclick = () => step(-1);
    get('.pg-next').onclick = () => step(1);
    get('.pg-exit').onclick = () => close();
    get('.pg-mask').onclick = () => show(false);
    get('.pg-show').onclick = () => show(true);
    get('.pg-cameras').onclick = e => {
      const view=e.target.dataset.view;
      if (view) frame(view==='close'?0:view==='wide'?viewCount-1:1);
    };
  }

  function drawer(pane) {
    const stock=pane==='stock';
    if(!pane && sheet.hidden)return;
    if(pane && sheet.hidden) sheetTrigger=get(stock?'.pg-stock':'.pg-open');
    sheet.hidden=!pane;
    for(const el of ui)el.inert=!!pane;
    if(!pane) {
      sheetTrigger?.focus({preventScroll:true});
      sheetTrigger=null;
      return;
    }
    list.hidden=stock;
    inventory.hidden=!stock;
    get('.pg-total').hidden=!stock;
    get('#pg-heading').textContent=stock?'资源清单':'植物图录';
    get('.pg-switch').innerHTML=stock?icon('index')+'植物图录':icon('stock')+'资源清单';
    get('.pg-fine').textContent=stock
      ?'统计主地图的固定种植。不同计量单位分列，同一植株的远近模型只计一次。'
      :'点击名称，回到植株生长的位置。切换观察距离，可以重新对准它。';
    if (stock) {
      let planted=0;
      inventory.innerHTML=sections.map(({title,unit,items})=>{
        const total=items.reduce((sum,[key])=>sum+(counts[key]||0),0);
        if (unit==='株') planted+=total;
        const heading='<div class="pg-unit"><span>'+title+'</span><span>'+number(total)+' '+unit+'</span></div>';
        return heading+items.map(([key,label])=>{
          const point=list.querySelector('[data-plant="'+key+'"]');
          const tag=point?'button':'div';
          return '<'+tag+' class="pg-entry" '+(point?'type="button" data-plant="'+key+'"':'')+
            '><span>'+label+(point?icon('go'):'')+'</span><span>'+number(counts[key]||0)+'</span></'+tag+'>';
        }).join('');
      }).join('');
      get('.pg-total strong').textContent=number(planted)+' 株';
      inventory.scrollTop=0;
    } else {
      const row=list.querySelector('[aria-current="true"]');
      if (row) list.scrollTop=Math.max(0,row.offsetTop-list.offsetTop-(list.clientHeight-row.offsetHeight)/2);
    }
    get('.pg-dismiss').focus({preventScroll:true});
  }

  function frameControls(index,count){
    viewIndex=index;viewCount=count;
    const key=index===0?'close':index===viewCount-1?'wide':'walk';
    for(const b of root.querySelectorAll('[data-view]')) {
      b.hidden=(b.dataset.view==='walk'&&viewCount<3)||(b.dataset.view==='wide'&&viewCount<2);
      b.setAttribute('aria-pressed',String(b.dataset.view===key));
    }
  }
  function show(visible) {
    quiet=!visible;
    get('.pg-show').hidden=visible;
    root.classList.toggle('pg-quiet',quiet);
    get(quiet?'.pg-show':'.pg-mask').focus({preventScroll:true});
  }
  function describe(selected,index,total,patch){
    const place=patch?.place||selected.place;
    list.children[index].querySelector('small').textContent=place;
    get('#plant-title').textContent=selected.title;
    get('.pg-mark b').textContent=serial(index+1);
    get('.pg-mark small').textContent='/ '+serial(total);
    get('.pg-mark span').textContent=place;
    const unit=unitFor(selected.key);
    const count=get('.pg-count');
    count.hidden=!unit||!counts[selected.key];
    count.textContent=count.hidden?'':number(counts[selected.key])+' '+unit;
    get('.pg-note p').textContent=selected.note;
    for(const row of list.children)row.setAttribute('aria-current',String(row.dataset.plant===selected.key));
    get('[data-view="walk"]').textContent=patch?'整丛':middle[selected.key]||'林间';
  }
  function keyEvent(event) {
    event.stopImmediatePropagation();
    if(event.type==='keyup'||event.altKey||event.ctrlKey||event.metaKey)return;
    if (event.code==='Escape') {
      event.preventDefault();
      if(!event.repeat) sheet.hidden?close():drawer();
      return;
    }
    if(!sheet.hidden) {
      if(event.code==='Tab') {
        const from=get('.pg-dismiss'),to=get('.pg-switch');
        if(event.shiftKey&&event.target===from||!event.shiftKey&&event.target===to) {
          event.preventDefault();
          (event.shiftKey?to:from).focus({preventScroll:true});
        }
      }
      return;
    }
    if(event.repeat)return;
    switch(event.code) {
      case 'ArrowLeft': step(-1); break;
      case 'ArrowRight': step(1); break;
      case 'ArrowUp': frame(Math.max(0,viewIndex-1)); break;
      case 'ArrowDown': frame(Math.min(viewCount-1,viewIndex+1)); break;
      case 'KeyR': frame(viewIndex); break;
      case 'KeyH': show(quiet); break;
      default: return;
    }
    event.preventDefault();
  }
  function begin(available){
    if(!root)mount();
      list.innerHTML=available.map(({key,title,place},i)=>
        '<button type="button" data-plant="'+key+'"><em>'+serial(i+1)+'</em>'+title+'<small>'+place+'</small></button>'
      ).join('');
      previousFocus=document.activeElement;
  }
  function enter(){
      wasInert=main.inert;
      main.inert=true;
      document.body.classList.add('botanical');
      root.hidden=false;
      quiet=false;
      get('.pg-show').hidden=true;
      root.classList.remove('pg-quiet');
      capture=keyEvent;
      window.addEventListener('pointerdown',interrupt,true);
  }
  function leave(){
    drawer();
    window.removeEventListener('pointerdown',interrupt,true);
    capture=null;
    root.hidden=true;
    main.inert=wasInert;
    document.body.classList.remove('botanical');
  }
  function restoreFocus(restore){
    if(restore){
      const target=previousFocus?.getClientRects().length?previousFocus:document.querySelector('body>canvas');
      target?.focus({preventScroll:true});
    }
    previousFocus=null;
  }
  return {begin,enter,leave,restoreFocus,drawer,describe,frameControls,
    get veil(){return get('.pg-veil')},
    focus(){if(!quiet)get('.pg-open').focus({preventScroll:true})}
  };
}
