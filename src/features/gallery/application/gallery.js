import { findSite } from '../../tour/application/tour-places.js';
import { counts, samples, sections } from '../domain/catalogue.js';
import { galleryStyle } from '../ui/gallery-ui.js';
import { plantCamera } from '../rendering/camera.js';
import { understoryViews } from '../domain/understory-views.js';

// These are views of plants rooted in the village. Returning to any view
// recomputes the lens from the same sample, including on a second visit.
const entries = [
  ['peach', '桃花', '桃花岛', '从花心细看金黄的花药，再沿着花枝，找一找还没张开的花苞。'],
  ['sakura', '樱花', '樱花大道', '花瓣顶端有一道浅浅的缺口。转到侧面，细长的花梗就露出来了。'],
  ['canola', '油菜花', '溪畔梯田', '四片花瓣排成十字。顺着田埂望远，花穗连成一道道金色的弧线。'],
  ['lily', '睡莲', '青潭栈桥', '粉色花瓣在水面层层展开，留意浮叶边缘随波起落的倒影。'],
  ['bamboo', '毛竹', '竹海小径', '沿石径抬头看，竹节一圈圈向上，风从细长的竹叶间穿过。'],
  ['tea', '铁观音', '田边茶垄', '茶垄顶端的新梢颜色浅，向下看，老叶更厚，背光处能看见叶脉。'],
  ['osmanthus', '桂花', '番仔楼旁', '小朵金桂藏在叶柄与枝条之间，绕到枝头外侧看得更清楚。'],
  ['persimmon', '柿树', '楼后坡地', '果实把细枝压出一点弧度。沿着果梗往下，能找到贴着柿肩的萼片。'],
  ['camellia', '山茶', '前埕两侧', '叶面迎光时泛起柔和的亮色，转动视角，留意中脉两侧的起伏。'],
  ['pine', '松树', '门前山坡', '松针沿着枝梢向外散开，粗糙的树皮下，细枝和针尖各自迎风。'],
  ['fir', '杉木', '屋后林地', '看侧枝怎样沿树干一层层舒展，枝梢上细长的叶片交错排列。'],
  ['shade', '阔叶树', '古厝四周', '从树干抬眼往上，枝条逐级变细，叶片在枝梢交叠着接住阳光。'],
  ['ivy', '垂藤', '前埕石墙', '藤蔓从石墙上垂下，叶片错落铺开，边缘的细齿在逆光处最清楚。'],
  ['fern_02', '蕨丛', '林下', '沿着弯曲的叶轴看，羽片向两侧铺开，到了末端渐渐变小。'],
  ['shrub_02', '灌木', '林缘', '叶片挤在枝尖，近看枝叶间的空隙，再拉远看整丛灌木的轮廓。'],
  ['shrub_03', '矮灌丛', '坡脚', '低矮的叶簇在地面上铺开，叶面有深浅不同的脉纹。'],
  ['grass_medium_02', '野草', '草坡', '草叶从根部向四周散开，风过时，叶尖比根部摆动得更明显。'],
].map(([key, title, place, note]) => ({ key, title, place, note }));

const wide = {
  tea: {eye:[-15.4,-5.36,29.6],target:[-14.62,-8.15,34.62],fov:50},
  ivy: {eye:[3.75,.51,18.73],target:[2,-1.12,13],fov:48},
  pine: {eye:[-.94,3.34,32.4],target:[-4.5,-.48,20.89],fov:56},
};
const lens = (eye,target,fov) => ({eye,target,fov});
const pullBack = ({eye,target},factor,fov) =>
  lens(target.map((q,i)=>q+(eye[i]-q)*factor),target,fov);
const middle = {
  lily:'浮叶',canola:'田间',tea:'茶垄',ivy:'石墙',
  osmanthus:'花枝',persimmon:'果枝',camellia:'枝叶',pine:'树冠',fir:'树冠',shade:'树冠'
};

// Find a mature culm by the open path. Use the fifth raised sheath ring
// at rest, including the individual lean and bow from spring-bamboo-stand.
function bambooPortrait(scene,site) {
  const hill=scene?.children.find(o=>o.name==='四川竹海 · 层峦')?.geometry;
  if(!hill)return;
  const {basePoint,habit,traits}=hill.attributes;
  let best=-Infinity,selected;
  for(let i=0;i<hill.instanceCount;i++){
    const dx=site.eye[0]-basePoint.getX(i),dz=site.eye[2]-basePoint.getZ(i);
    const d=dx*dx+dz*dz;
    if(d>26||d<1)continue;
    const radius=habit.getZ(i),spin=traits.getX(i),h=basePoint.getW(i);
    const t=(1.75+.046*Math.sin(1.75*1.62+spin))/16;
    const y=basePoint.getY(i)+t*h;
    const score=radius*12-.065*d-.52*Math.abs(y-site.eye[1])+.14*traits.getY(i);
    if(score<=best)continue;
    const bow=((.22+.48*habit.getW(i))*Math.sin(Math.PI*t)+.087*Math.sin(7.25*t))*h/16;
    const lean=(.11+.89*t)*t;
    const x=basePoint.getX(i)+lean*habit.getX(i)+Math.cos(spin)*bow;
    const z=basePoint.getZ(i)+lean*habit.getY(i)+Math.sin(spin)*bow;
    const u=dx/Math.sqrt(d),v=dz/Math.sqrt(d);
    selected=lens([x+u*(radius+.55),y-.08,z+v*(radius+.55)],
      [x+u*radius,y,z+v*radius],40);
    best=score;
  }
  return selected;
}
function sampleLenses(key, sample) {
  if (!sample) return [];
  const {x,y,z,h,detail} = sample;
  const relative = (u,v,w) => [x+h*u,y+h*v,z+h*w];
  const tall = ['fir','shade','persimmon','osmanthus','camellia'].includes(key);
  const far = tall
    ? lens(relative(.43,.92,1.48),relative(0,.54,0),48)
    : lens(relative(.42,1.64,1.98),relative(0,.42,0),53);
  let close;
  if (sample.eye&&detail) {
    // 11 cm horizontal field for the 8–10 mm flowers. The village lens
    // already widens vertically on narrow screens to protect the subject.
    const ratio=Math.max(1.02,innerWidth/innerHeight);
    const fov=key==='osmanthus'?2*Math.atan(.055/(.156*ratio))*180/Math.PI:30;
    close=lens(sample.eye,detail,fov);
  } else if (detail) {
    const [X,Y,Z] = detail;
    const radius = Math.hypot(X-x,Z-z);
    const d = key==='persimmon'?.47:key==='osmanthus'?.32:.45;
    const u = radius>.001?(X-x)/radius:0, w = radius>.001?(Z-z)/radius:1;
    close = lens([X+d*u,Y+d*.29,Z+d*w],detail,35);
  } else if (key==='fir') {
    close = lens(relative(.084,.56,.39),relative(.04,.5,.12),38);
  } else if (key==='shade') {
    close = lens(relative(.22,.72,.52),relative(.071,.66,.18),36);
  } else {
    close = lens(relative(.23,1.02,.90),relative(.02,.55,.07),41);
  }
  if(tall){
    const pull=sample.pull||2;
    const fov=Math.min(64,43*Math.max(1,1.7/pull));
    return [close,pullBack(close,pull,fov),far];
  }
  return [close,far];
}
function frames(key,scene) {
  const site = findSite(key);
  if (!site?.eye) return sampleLenses(key,samples[key]);
  if (key==='peach'||key==='sakura') {
    const blossom = findSite(key+'-flower');
    if (blossom?.eye && site.aerial) return [blossom,site,site.aerial];
  }
  if (key==='canola'&&samples.canola?.eye&&samples.canola?.detail&&site.aerial) {
    const {eye,detail,fov}=samples.canola;
    return [lens(eye,detail,fov||29),site,site.aerial];
  }
  if (key==='lily') {
    const {eye,target} = site;
    const overview = target.map((q,i) => q+(eye[i]-q)*(i===1?6.3:9));
    return [site,pullBack(site,2.72,49),lens(overview,target,56)];
  }
  if(key==='bamboo'&&scene)return [bambooPortrait(scene,site),site,site.aerial].filter(Boolean);
  const fov = {tea:40,canola:27}[key];
  const close = fov?lens(site.eye,site.target,fov):site;
  if(wide[key])return [close,pullBack(close,key==='ivy'?2:1.62,46),wide[key]];
  return [close,site.aerial||wide[key]].filter(Boolean);
}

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

export function createGallery({focus,remember,reset,dolly,read,scene}) {
  let root, ui, list, inventory, sheet, selected, views, viewIndex;
  let saved, previousFocus, wasInert, sheetTrigger, quiet;
  const camera=plantCamera(focus,dolly,read);
  const undergrowth=understoryViews(scene);
  const interrupt=e=>{if(e.target.tagName==='CANVAS')camera.cancel()};
  const main = document.querySelector('main');
  const get = selector => root.querySelector(selector);
  const setHash = hash => {
    if (location.hash!==hash) history.replaceState(null,'',location.pathname+location.search+hash);
  };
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
      if (view) frame(view==='close'?0:view==='wide'?views.length-1:1);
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

  function frame(index,transition=true) {
    viewIndex=index;
    camera.frame(views[index],transition,get('.pg-veil'));
    const key=index===0?'close':index===views.length-1?'wide':'walk';
    for(const b of root.querySelectorAll('[data-view]')) {
      b.hidden=(b.dataset.view==='walk'&&views.length<3)||(b.dataset.view==='wide'&&views.length<2);
      b.setAttribute('aria-pressed',String(b.dataset.view===key));
    }
  }
  function show(visible) {
    quiet=!visible;
    get('.pg-show').hidden=visible;
    root.classList.toggle('pg-quiet',quiet);
    get(quiet?'.pg-show':'.pg-mask').focus({preventScroll:true});
  }
  let available;
  function select(key) {
    drawer();
    const index=Math.max(0,available.findIndex(p=>p.key===key||p.key.replaceAll('_','-')===key));
    selected=available[index];
    const sample=samples[selected.key];
    if(sample?.portrait){
      Object.assign(sample,sample.portrait());
      delete sample.portrait;
    }
    const patch=undergrowth(selected.key);
    views=patch?.views||frames(selected.key,scene);
    const place=patch?.place||selected.place;
    list.children[index].querySelector('small').textContent=place;
    get('#plant-title').textContent=selected.title;
    get('.pg-mark b').textContent=serial(index+1);
    get('.pg-mark small').textContent='/ '+serial(available.length);
    get('.pg-mark span').textContent=place;
    const unit=unitFor(selected.key);
    const count=get('.pg-count');
    count.hidden=!unit||!counts[selected.key];
    count.textContent=count.hidden?'':number(counts[selected.key])+' '+unit;
    get('.pg-note p').textContent=selected.note;
    for(const row of list.children)row.setAttribute('aria-current',String(row.dataset.plant===selected.key));
    get('[data-view="walk"]').textContent=patch?'整丛':middle[selected.key]||'林间';
    frame(0,false);
    setHash('#plant-'+selected.key.replaceAll('_','-'));
  }
  function step(direction) {
    const i=available.indexOf(selected);
    select(available[(i+direction+available.length)%available.length].key);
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
      case 'ArrowDown': frame(Math.min(views.length-1,viewIndex+1)); break;
      case 'KeyR': frame(viewIndex); break;
      case 'KeyH': show(quiet); break;
      default: return;
    }
    event.preventDefault();
  }
  function open(id='peach',oldHash=location.hash) {
    if (!root) mount();
    if (!selected) {
      available=entries.filter(p=>frames(p.key).length);
      if(!available.length)return false;
      list.innerHTML=available.map(({key,title,place},i)=>
        '<button type="button" data-plant="'+key+'"><em>'+serial(i+1)+'</em>'+title+'<small>'+place+'</small></button>'
      ).join('');
      previousFocus=document.activeElement;
      saved=remember(/^#(?:plants|plant-.*)$/.test(oldHash)?'':oldHash);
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
    select(id);
    if(!quiet)get('.pg-open').focus({preventScroll:true});
    return true;
  }
  function close(restore=true) {
    if(!selected)return;
    drawer();
    window.removeEventListener('pointerdown',interrupt,true);
    camera.cancel();
    selected=null;
    capture=null;
    root.hidden=true;
    main.inert=wasInert;
    document.body.classList.remove('botanical');
    const back=saved;
    saved=null;
    if (restore) {
      if (back) back();
      else {setHash('');reset()}
      const target=previousFocus?.getClientRects().length?previousFocus:document.querySelector('body>canvas');
      target?.focus({preventScroll:true});
    }
    previousFocus=null;
  }
  return {open,close,zoom:camera.zoom,update:camera.update,
    get active(){return !!selected},get id(){return selected?.key||null}};
}
