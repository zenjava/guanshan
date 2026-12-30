import {meadow,huntMu,huntRadius,outposts} from '../domain/wildlife-range.js';
import {eastX,eastZ,northX,northZ} from '../../../world/village/domain/site.js';

// This is an overlay on the existing orthographic J map. Use its projection,
// including at very large zoom factors, rather than maintaining a second map.
const style=`
#jump-hunt{color:#ffe0a4;border-color:#f1ce8db8}
#jump-hunt[aria-expanded=true]{background:#ffedbf;color:#3a301f}
#jump-hunt-layer,#jump-hunt-layer svg{position:absolute;inset:0;overflow:hidden;width:100%;height:100%;pointer-events:none}
#jump-hunt-layer circle{stroke:#ffe4ab;stroke-width:1.45;stroke-dasharray:6 5;fill:#efc3740c}
#jump-hunt-layer circle:first-child{stroke:#1028199c;stroke-width:3;stroke-dasharray:none;fill:none}
#jump-hunt-layer line{stroke:#ffe4ab;stroke-width:1.8;stroke-dasharray:3 4}
#jump-hunt-layer button{
 position:absolute;transform:translate(-50%,-50%);pointer-events:auto;touch-action:manipulation;
 box-shadow:0 1px 5px #071a1580;border:1px solid #ffdda285;color:#fff0d2;background:#132d24e8;
 height:26px;min-width:42px;padding:0 7px;font-size:12px;white-space:nowrap;border-radius:18px
}
#jump-hunt-layer button.hunt-dot{height:12px;width:12px;min-width:0;padding:0;background:#ffe3a1;border:2px solid #443811}
#jump-hunt-layer button:is(:hover,[aria-pressed=true]){background:#ffe2a5;border-color:#fff7e4;color:#342712}
#jump-hunt-list{
 position:absolute;display:flex;flex-direction:column;gap:7px;background:#102922ed;color:#fff3d7;
 box-shadow:0 5px 24px #0b231f40;border:1px solid #ffedc65c;padding:9px;border-radius:19px
}
#jump-hunt-list .hunt-head{display:flex;align-items:center;gap:7px;padding-left:5px}
#jump-hunt-list .hunt-head svg{fill:#e9ca8f;stroke:none;width:22px;height:22px}
#jump-hunt-list .hunt-head b{font:25px/1 brush,serif}
#jump-hunt-list .hunt-head small{color:#efcf93;font-size:12px}
#jump-hunt-list .hunt-head button{margin-left:auto;width:32px;height:32px;border-radius:50%;font-size:19px}
#jump-hunt-list .hunt-choices{
 display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;overflow:auto;
 overscroll-behavior:contain;touch-action:pan-y;scrollbar-width:thin;scrollbar-color:#efd3a580 transparent
}
#jump-hunt-list [data-habitat]{
 flex-direction:column;gap:1px;line-height:1.3;min-height:45px;border:1px solid transparent;
 border-radius:10px;font-size:13px;background:#f6ffed0d;white-space:nowrap;touch-action:pan-y
}
#jump-hunt-list [data-habitat] small{font-size:11px;color:#bdcbb8}
#jump-hunt-list [data-habitat=camp]{grid-column:1/-1;flex-direction:row;gap:9px}
#jump-hunt-list [data-habitat]:hover{background:#f7e8bb1f;border-color:#efcf93a1}
#jump-hunt-list [data-habitat][aria-pressed=true]{color:#312716;background:#fce4b3}
#jump-hunt-list [data-habitat][aria-pressed=true] small{color:#6a5435}
#jump-hunt-list [data-habitat]:focus-visible{outline-offset:-2px}
#jump-hunt-list.compact{gap:4px;padding:5px;border-radius:15px}
#jump-hunt-list.compact .hunt-choices{grid-template-columns:repeat(3,minmax(0,1fr));gap:3px}
#jump-hunt-list.across .hunt-choices{grid-template-columns:repeat(5,minmax(0,1fr))}
#jump-hunt-list.compact [data-habitat]{min-height:33px;font-size:12px;grid-column:auto}
#jump-hunt-list.compact [data-habitat] small{display:none}
@media(max-width:350px){
 #jump-hunt-list.compact [data-habitat]{font-size:11px}
}
@media(min-height:516px) and (max-height:620px){
 #jump-map .map-tools{gap:4px}
 #jump-map .map-tools button{min-height:33px}
}
@media(min-width:706px) and (max-height:515px){
 #jump-map .map-tools button{padding:0 9px}
}
@media(max-width:610px) and (max-height:515px){
 #jump-map:has(#jump-hunt-list:not([hidden])) #jump-bar{bottom:auto;left:50%;top:22px;transform:translateX(-50%)}
}
@media(max-width:420px) and (max-height:515px){
 #jump-hunt-list .hunt-head{gap:4px;padding-left:2px;white-space:nowrap}
 #jump-hunt-list .hunt-head b{font-size:21px}
 #jump-hunt-list .hunt-head svg{display:none}
}
`;

const priority=['croc','lion','leopard','elephant'];
const rank=h=>h.kind==='camp'?2:priority.includes(h.kind)?0:1;
const title=h=>h.kind==='camp'?'营地':h.animal;

export function huntMap({layout,screen,view,focus,select,collapse}){
  const css=document.createElement('style');css.textContent=style;document.head.append(css);
  const get=q=>layout.querySelector(q);
  const toggle=document.createElement('button');
  toggle.id='jump-hunt';toggle.className='glass';toggle.textContent='猎场';
  toggle.setAttribute('aria-controls','jump-hunt-list');
  toggle.setAttribute('aria-expanded','false');
  toggle.title=`定位 ${huntMu} 亩猎场，选择动物栖息地`;
  toggle.onclick=focus;
  get('#jump-lake').after(toggle);
  const layer=document.createElement('div');
  layer.id='jump-hunt-layer';layer.hidden=true;
  layer.innerHTML='<svg aria-hidden="true"><circle/><circle/><line style="display:none"/></svg>';
  get('#jump-labels').after(layer);
  const rim=layer.querySelectorAll('circle'),trail=layer.querySelector('line');
  const panel=document.createElement('aside');
  panel.id='jump-hunt-list';panel.hidden=true;
  panel.setAttribute('aria-label','猎场栖息地');
  panel.innerHTML=`<div class="hunt-head">
    <svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="4" cy="9" rx="2.2" ry="3.1" transform="rotate(-21 4 9)"/>
      <ellipse cx="9" cy="5" rx="2.2" ry="3.1"/><ellipse cx="15" cy="5" rx="2.2" ry="3.1"/>
      <ellipse cx="20" cy="9" rx="2.2" ry="3.1" transform="rotate(21 20 9)"/>
      <path d="M12 10c3 0 8 6 8 9 0 5-5 2-8 2s-8 3-8-2c0-3 5-9 8-9Z"/></svg>
    <b>猎场</b><small>${huntMu} 亩</small>
    <button aria-label="收起栖息地目录" title="收起栖息地目录">×</button>
  </div><div class="hunt-choices"></div>`;
  get('.map-bottom').before(panel);
  const list=panel.querySelector('.hunt-choices');
  const points=[...outposts].sort((a,b)=>rank(a)-rank(b)).map(h=>{
    const card=document.createElement('button'),mark=document.createElement('button');
    card.dataset.habitat=h.kind;mark.dataset.track=h.kind;mark.tabIndex=-1;mark.hidden=true;
    card.textContent=mark.textContent=title(h);
    const sub=document.createElement('small');sub.textContent=h.kind==='camp'?h.animal:h.name;card.append(sub);
    for(const btn of [card,mark]){
      btn.title=h.name+' · '+h.animal;
      btn.setAttribute('aria-label','选择'+btn.title);
      btn.setAttribute('aria-pressed','false');
      btn.onclick=()=>select(h);
    }
    list.append(card);layer.append(mark);
    return {h,card,mark};
  });
  let area;
  function hide(){
    panel.hidden=true;toggle.setAttribute('aria-expanded','false');
    for(const p of points)p.mark.hidden=true;
    trail.style.display='none';
  }
  panel.querySelector('.hunt-head button').onclick=()=>{
    hide();collapse();toggle.focus({preventScroll:true});
  };
  // Reserve the real toolbar, readout and scale rectangles. On a phone use
  // three rows above the map; in landscape tuck the directory to the left.
  function fit(){
    const rect=q=>get(q).getBoundingClientRect();
    const tools=rect('.map-tools'),top=rect('.map-top');
    const rail=innerHeight>515;
    const across=rail&&innerWidth<761;
    const left=Math.max(10,top.left*.72);
    const right=rail?tools.left-10:innerWidth-left;
    const start=Math.max(top.bottom,rail?0:tools.bottom)+10;
    const bar=rect('#jump-bar');
    const bottom=Math.min(rect('.map-bottom').top,bar.top>start?bar.bottom-20:Infinity)-10;
    const compact=across||innerWidth<760||bottom-start<438;
    panel.classList.toggle('compact',compact);
    panel.classList.toggle('across',across);
    const width=across?Math.min(410,right-left):compact?Math.min(205,innerWidth*.39):226;
    const height=across?Math.min(165,(bottom-start)*.48):bottom-start;
    Object.assign(panel.style,{left:left+'px',top:start+'px',width:width+'px',maxHeight:height+'px'});
    const dir=panel.getBoundingClientRect();
    area={left:across?left:dir.right+12,right,top:across?dir.bottom+9:start,bottom};
  }
  function frame(){
    const {left,right,top,bottom}=area;
    const size=Math.max(60,Math.min(right-left,bottom-top)-14);
    const scale=2*huntRadius/size;
    const east=(innerWidth-left-right)*.5*scale,north=(top+bottom-innerHeight)*.5*scale;
    view(meadow.x+east*eastX+north*northX,meadow.z+east*eastZ+north*northZ,
      scale*Math.min(innerWidth,innerHeight));
  }
  function show(){
    panel.hidden=false;toggle.setAttribute('aria-expanded','true');
    list.scrollTop=0;fit();frame();
  }
  function inside(x,y,pad=0){
    return x>area.left+pad&&x<area.right-pad&&y>area.top+pad&&y<area.bottom-pad;
  }
  function reveal(h){
    const {x,y}=screen(h.landing.x,h.landing.z);
    if(!inside(x,y,23))frame();
  }
  function draw(scale,chosen,player,pin){
    const {x:cx,y:cy}=screen(meadow.x,meadow.z),r=huntRadius/scale;
    layer.hidden=cx+r<0||cy+r<0||cx-r>innerWidth||cy-r>innerHeight;
    if(!layer.hidden)for(const circle of rim){
      circle.setAttribute('cx',cx);circle.setAttribute('cy',cy);circle.setAttribute('r',r);
    }
    if(panel.hidden)return;
    const {x:px,y:py}=screen(player.x,player.z);
    const point=pin&&screen(pin.x,pin.y).clone();
    trail.style.display='none';
    const occupied=[];
    for(const {h,card,mark} of points){
      const active=chosen===h;
      for(const b of [card,mark])b.setAttribute('aria-pressed',String(active));
      const {x,y}=screen(h.x,h.z);
      if(active&&point){
        trail.setAttribute('x1',x);trail.setAttribute('y1',y);
        trail.setAttribute('x2',point.x);trail.setAttribute('y2',point.y);
        trail.style.display='';
      }
      // Prefer the species name. As labels get closer, reduce them to
      // individual dots before they touch a neighbour, the pin or the avatar.
      const fits=(w,d)=>inside(x,y,w+1)&&
        !(Math.abs(x-px)<w+14&&Math.abs(y-py)<d+14)&&
        !(point&&Math.abs(point.x-x)<w+19&&point.y-y<46+d&&point.y-y> -d)&&
        !occupied.some(([u,v,a,b])=>Math.abs(x-u)<w+a+3&&Math.abs(y-v)<d+b+3);
      const half=Math.max(21,title(h).length*6+8);
      const dot=r<96||!fits(half,13);
      mark.hidden=r<58||dot&&!fits(6,6);
      if(mark.hidden)continue;
      mark.classList.toggle('hunt-dot',dot);
      mark.textContent=dot?'':title(h);
      mark.style.left=x+'px';mark.style.top=y+'px';
      occupied.push([x,y,dot?6:half,dot?6:13]);
    }
  }
  return {show,hide,fit,frame,draw,reveal,layer,get active(){return !panel.hidden}};
}
