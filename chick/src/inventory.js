import {IDS,ITEMS} from './items';
// The badge shows free stock. The tick reserves one item until a real shot.
const $=id=>document.getElementById(id);
const slots=IDS.map((id,i)=>({id,key:i+1,button:'use'+id[0].toUpperCase()+id.slice(1),...ITEMS[id]}));
export function initInventory(onUse){
 const pack=$('pack');
 for(const {button,id,color,icon,name,key} of slots){
  const slot=document.createElement('button');
  slot.id=button;slot.type='button';slot.className='item';
  slot.style.setProperty('--accent',color);
  slot.setAttribute('aria-keyshortcuts',key);
  slot.innerHTML='<span class="token"><svg aria-hidden="true"><use href="#'+icon+'"/></svg><b id="'+id+'Count"></b></span><span class="itemName">'+name+'</span>';
  slot.onclick=()=>onUse(id);
  pack.appendChild(slot);
 }
}
export function renderInventory(m){
 for(const {id,name,key,button,tip} of slots){
  const b=$(button),armed=m.active(id),qty=m.available(id);
  const count=$(id+'Count');
  count.textContent=qty>999?'999+':qty;
  count.classList.toggle('large',qty>99);
  b.setAttribute('aria-pressed',String(armed));
  b.setAttribute('aria-disabled',String(m.status!=='idle'||!m.bag[id]));
  const info=m.status!=='idle'?itemTip(m,id):armed?'已选，再点放回':qty?'点击使用':itemTip(m,id);
  b.setAttribute('aria-label',name+'，背包剩余 '+qty+' 个，'+tip+'，'+info);
  b.title=key+' · '+name+'　'+tip+'\n'+info;
 }
}
export function bounceSlot(id,from=null){
 const item=slots.find(s=>s.id===id);
 if(!item||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const button=$(item.button);
 if(from&&button.animate){
  const image=button.querySelector('svg'),to=image.getBoundingClientRect();
  const stamp=image.cloneNode(true),s=to.width;
  stamp.classList.add('flyingItem');
  stamp.style.width=stamp.style.height=s+'px';
  $('game').appendChild(stamp);
  const x=to.left+s/2,y=to.top+s/2;
  const at=(u,v,k,angle)=>`translate3d(${u-s/2}px,${v-s/2}px,0) rotate(${angle}deg) scale(${k})`;
  const path=stamp.animate([
   {transform:at(from.x,from.y,.8,6),opacity:.55},
   {transform:at(from.x+s*.42,from.y-s*.6,1.16,-10),opacity:1,offset:.23},
   {transform:at((x+from.x)/2+s*.58,(y+from.y)/2,1.04,11),opacity:1,offset:.66},
   {transform:at(x,y,.63,0),opacity:.85}
  ],{duration:475,easing:'cubic-bezier(.2,.42,.43,1)'});
  path.onfinish=path.oncancel=()=>stamp.remove();
 }
 button.animate?.([{scale:1},{scale:1.15,translate:'0 -6px'},{scale:.97},{scale:1}],{duration:365,delay:from?348:0,easing:'ease-out'});
}
export function itemTip(m,id){
 if(m.status!=='idle')return m.status==='flight'?'等小鸡落地后再使用哦':'下回合可以继续使用';
 const slot=m.tokens.findIndex(o=>o.id===id),name=ITEMS[id].name;
 if(slot<0)return '本关没有'+name+'，其他关卡可以收集';
 if(m.taken.has(id))return '本关的'+name+'已用完，其他关卡可以收集';
 return '向左'+(slot?'上':'下')+'方拉到'+name+'，再点这里使用';
}
export function stockText(m){
 return IDS.filter(id=>m.bag[id]>0).map(id=>ITEMS[id].name+'\u00a0×'+m.bag[id]).join('　');
}
