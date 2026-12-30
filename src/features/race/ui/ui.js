import {horse,TRIPS} from '../domain/meet.js';
import {PRICE,POOLS} from '../storage/tickets.js';
import {style} from './style.js';

const number=id=>`<span class="num" style="--silk:${horse(id).silk}">${id}</span>`;
const idName=id=>`${number(id)} ${horse(id).name}`;
const btn=(name,label,extra='')=>`<button type="button" data-race="${name}" ${extra}>${label}</button>`;
const picked=(v)=>`aria-pressed="${!!v}"`;
const disabled=(v,msg)=>v?`disabled title="${msg}"`:'';
const money=v=>`<span class="coin">${v} 马币</span>`;
const time=s=>{
  const cs=Math.round(100*s);
  return `${Math.floor(cs/6000)}:${(cs%6000/100).toFixed(2).padStart(5,'0')}`;
};
const warning='本地虚拟马币仅供游戏 · 不可充值、交易或提现';
const segment=(items,name,value,format,locked='')=>`<div class="seg">${items.map(item=>btn(name+'-'+item,format(item),picked(item===value)+' '+locked)).join('')}</div>`;
const receipt=t=>`<div class="pair"><b>${idName(t.id)}</b><span>${POOLS[t.pool]} · ${t.amount} 币 × ${t.rate.toFixed(1)}</span></div>`;
const hot='class="hot"';
function lobby(state,data){
  const {card,rider,distance}=state;
  const me=card[rider-1];
  const locked=data.started||data.slips.length;
  const stat=(label,value)=>`<span>${label}<span aria-label="${value}/5" class="stat">${Array.from({length:5},(_,i)=>`<i style="opacity:${i<value?1:.2}"></i>`).join('')}</span></span>`;
  return `<div class="bar">${money(data.coins)}${btn('receipts','马票 '+data.slips.length)}${btn('history','赛绩')}${btn('leave','← 村庄')}</div>
    <div class="racecard r-paper">
      <div class="r-cap">
        <div class="eyebrow">SHA TIN  /  TURF CLUB</div>
        <div class="pair"><div class="heading">沙田赛马日</div><span>第 ${data.race} 场 · 草地</span></div>
        ${segment(TRIPS,'trip',distance,d=>d+' 米',disabled(locked,'有票或已入闸时锁定途程'))}
      </div>
      <div class="list scroll">
        <div class="rowline r-head"><span>号</span><span>选择坐骑</span><span>闸位</span><span>独赢</span><span>位置</span></div>
        ${card.map(h=>btn('horse-'+h.id,`${number(h.id)}<b>${h.name}</b><em>${h.stall}</em><span>${h.win.toFixed(1)}</span><span>${h.place.toFixed(1)}</span>`,`class="rowline" ${picked(rider===h.id)} ${disabled(data.started,'重回未完成场次，骑师坐骑已锁定')}`)).join('')}
      </div>
      <div class="r-foot">
        <div class="unit">${btn('ticket','购买马票',disabled(data.started,'已入闸，停止出票'))}${btn('start',data.started?'重新入闸':'骑 '+me.name+' 入闸 →',hot)}</div>
        <div class="small">${data.started?'上次比赛尚未完成，已保留坐骑与票据':'免费参赛 · 无需购票 · 完赛获 10 至 45 马币'}</div>
      </div>
    </div>
    <div class="hero"><div class="unit">${number(me.id)}<div class="heading">${me.name}</div></div>
      <div class="stats">${stat('起步',me.pace)}${stat('耐力',me.stay)}${stat('冲刺',me.kick)}</div></div>`;
}

function live(state){
  const control=(action,label,key)=>`<button data-hold="${action}" aria-pressed="false">${label}<span>${key}</span></button>`;
  return `<div class="bar r-live">${btn('camera',state.view?'跟随视角':'骑师视角')}${btn('pause','暂停')}</div>
    <div class="hud"><div class="pod">
      <div class="tele"><span><strong data-stat="rank"></strong> / 8</span><span><strong data-stat="remaining"></strong> m</span><span><strong data-stat="speed"></strong> km/h</span></div>
      <div class="progress"><i data-stat="distance"></i></div>
      <div class="tele"><span data-stat="clock"></span><span data-stat="energy"></span></div>
      <div class="progress"><i data-stat="bar"></i></div>
    </div><div class="standings"></div></div>
    <div class="count" aria-live="polite"></div><div class="hint"></div>
    <div class="r-controls">
      ${control('left','← 外栏','A')+control('right','内栏 →','D')+control('rest','收缰','S')+control('push','提速','W')+control('sprint','冲刺','空格')}
    </div>`;
}

function ticketPanel(state,data){
  const {pool,id,amount}=state.draft,h=state.card[id-1],rate=h[pool];
  const duplicate=data.slips.some(t=>t.id===id&&t.pool===pool);
  const reason=duplicate?'该票已持有':data.coins<amount?'余额不足':'';
  const desc=pool==='win'?'所选赛马第 1 名':'所选赛马前 3 名';
  return `<div class="pair"><b>第 ${data.race} 场 · 草地 ${state.distance} 米</b><b>余额 ${data.coins} 马币</b></div>
    <div class="r-pick">${state.card.map(h=>btn('pick-'+h.id,idName(h.id),picked(id===h.id))).join('')}</div>
    ${segment(['win','place'],'pool',pool,k=>POOLS[k]+' × '+h[k].toFixed(1))}
    ${segment(PRICE,'price',amount,n=>n+' 马币')}
    <div class="receipt"><div class="pair"><b>${idName(id)} · ${POOLS[pool]}</b><strong>扣 ${amount} 马币</strong></div>
    <div class="pair"><span>${desc}</span><b>返还 ${Math.round(amount*rate)} 马币</b></div>
    <div class="small">返还含票款，未命中返还 0。每匹马各票种限一张，开赛前可退票。</div></div>
    <div class="unit">${btn('close','返回')}${btn('confirm',reason||'确认购票',hot+' '+disabled(reason,reason))}</div>`;
}
function resultPanel(r,full){
  const rank=r.order.indexOf(r.rider)+1;
  return `<div class="receipt">
    <div class="pair"><b>${idName(r.rider)} · 第 ${rank} 名</b><b>${time(r.times[rank-1])}</b></div>
    <div class="pair">完赛奖励 +${r.bonus}　票款 −${r.cost}　返还 +${r.paid}</div></div>
    ${r.slips.map(t=>`<div class="dashes">${receipt(t)}<div class="pair small"><span>票号 ${t.no} · 第 ${r.order.indexOf(t.id)+1} 名</span><b>${t.paid?'返还 '+t.paid+' 马币':'未命中'}</b></div></div>`).join('')}
    <details ${full?'open':''}><summary>${r.distance} 米 · 全场排名</summary>
    ${r.order.map((id,i)=>`<div class="pair" style="padding-top:6px"><span>${i+1}　${idName(id)} ${id===r.rider?'· 我':''}</span><b>${time(r.times[i])}</b></div>`).join('')}</details>`;
}
function panel(state,data,saved){
  const {modal}=state;
  let title,content,back=true;
  if(modal==='ticket'){
    title='购买虚拟马票';content=ticketPanel(state,data);
  }else if(modal==='receipts'){
    title='本场马票';
    content=`<div class="pair"><span>第 ${data.race} 场 · ${state.distance} 米</span><b>余额 ${data.coins} 马币</b></div>
      ${data.slips.map(t=>`<div class="receipt">${receipt(t)}<div class="pair small">票号 ${t.no} · 可返还 ${Math.round(t.amount*t.rate)} 马币 ${btn('refund-'+t.no,'退票',disabled(data.started,'已入闸，无法退票'))}</div></div>`).join('')||'<p>本场暂无马票，可以直接参赛。</p>'}
      <div class="unit">${btn('close','返回')}${btn('ticket','购买马票',hot+' '+disabled(data.started,'已经入闸，无法购票'))}</div>`;
  }else if(modal==='history'){
    title='赛绩 · 最近十二场';
    content=data.history.map(r=>`<details><summary>第 ${r.race} 场　${horse(r.rider).name} · 第 ${r.order.indexOf(r.rider)+1} 名</summary>${resultPanel(r,false)}</details>`).join('')||'<p>暂无完赛记录，骑上你的第一匹赛马吧。</p>';
  }else if(modal==='result'){
    title='第 '+state.result.race+' 场 · 赛果';back=false;
    content=`<div class="unit">${btn('leave','返回村庄')}${btn('again','再赛一场',hot)}</div>
      ${resultPanel(state.result,true)}<b>当前余额 ${data.coins} 马币</b>`;
  }else if(modal==='pause'){
    title='比赛暂停';back=false;
    content=`<p>按住 W 提速，S 收缰回气。A 往外栏，D 往内栏。空格或 Shift 冲刺，注意保存体力。</p>
      <p class="small">手机可同时按方向与速度。C 切换镜头，Esc 暂停。离场将保留本场坐骑和马票，下次从闸门重新出发。</p>
      ${btn('mute',state.muted?'开启声音 · U':'静音 · U')}
      <div class="unit">${btn('leave','退出赛场')}${btn('resume','继续比赛',hot)}</div>`;
  }else if(modal==='retry'){
    title='等待写入赛果';back=false;
    content=`<p>${state.problem}</p><div class="unit">${btn('leave','返回村庄')}${btn('retry','重试结算',hot)}</div>`;
  }
  return `<div class="veil"><div class="r-paper slip" role="dialog" aria-modal="true" aria-label="${title}">
    <div class="pair"><div class="heading">${title}</div>${back?btn('close','×','aria-label="关闭"'):''}</div>
    ${content}
    <div class="small">${warning}${saved?'':' · 本次仅保存在内存'}</div>
  </div></div>`;
}

export function hud(state,book,onClick,onHold){
  const root=document.createElement('div');
  root.id='gs-race';
  root.innerHTML=`<style>${style}</style><div class="base"></div><div class="overlay"></div><div class="alert" role="status"></div>`;
  document.body.append(root);
  const base=root.querySelector('.base'),overlay=root.querySelector('.overlay'),alert=root.querySelector('.alert');
  let timer,stats,rows='',last=0;
  const active=new Map();
  function release(e){
    if(!active.has(e.pointerId))return;
    const key=active.get(e.pointerId);
    active.delete(e.pointerId);
    if(![...active.values()].includes(key))onHold(key,false);
  }
  root.addEventListener('pointerdown',e=>{
    const b=e.target.closest('[data-hold]');
    if(!b||state.modal)return;
    e.preventDefault();b.setPointerCapture(e.pointerId);active.set(e.pointerId,b.dataset.hold);onHold(b.dataset.hold,true);
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(event,release);
  root.addEventListener('contextmenu',e=>e.preventDefault());
  root.addEventListener('click',e=>{
    const b=e.target.closest('[data-race]');
    if(b&&!b.disabled&&!state.busy&&(!state.modal||overlay.contains(b)))onClick(b.dataset.race);
  });
  function paint(){
    const list=base.querySelector('.list'),scroll=list?.scrollTop||0;
    const menu=state.phase==='lobby';
    if(menu||!stats){
      base.innerHTML=menu?lobby(state,book.data):live(state);
      if(menu){
        base.querySelector('.list').scrollTop=scroll;
        stats=null;
      }else{
        stats=Object.fromEntries([...base.querySelectorAll('[data-stat]')].map(x=>[x.dataset.stat,x]));
        stats.count=base.querySelector('.count');stats.hint=base.querySelector('.hint');
        stats.runners=base.querySelector('.standings');rows='';last=-1;
      }
    }
    base.inert=!!state.modal;
    overlay.innerHTML=state.modal?panel(state,book.data,book.saved):'';
    const slip=overlay.querySelector('.slip');
    if(slip){
      slip.tabIndex=-1;
      slip.focus({preventScroll:true});
    }
  }
  function update(force=false){
    const heat=state.heat;
    if(!heat||!stats)return;
    const {player:h,order,distance}=heat,left=Math.max(0,distance-h.s);
    const t=heat.elapsed-state.count;
    if(!force&&t-last<.088)return;
    last=t;
    stats.count.textContent=state.count>0?Math.ceil(state.count):heat.elapsed<.76?'起跑':'';
    stats.rank.textContent=order.indexOf(h)+1;
    stats.remaining.textContent=Math.ceil(left);
    stats.speed.textContent=Math.round(h.speed*3.6);
    stats.clock.textContent=time(h.finish||heat.elapsed);
    stats.energy.textContent='体力 '+Math.ceil(h.energy)+'%';
    stats.distance.style.transform='scaleX('+(1-left/distance)+')';
    stats.bar.style.transform='scaleX('+h.energy/100+')';
    stats.bar.style.backgroundColor=h.energy<22?'#ff9c79':'#9ce9bd';
    stats.hint.textContent=h.finish?'已过终点 · 等待全场完赛':t<5?'按住 W 提速 · A / D 变线 · 空格冲刺':
      h.blocked?'前方受阻 · 向两侧变线':h.energy<10?'体力不足 · 收缰回气':left<200?'最后 200 米 · 冲刺！':h.effort===2?'全速冲刺':'';
    const orderKey=order.map(x=>x.id).join('');
    if(rows!==orderKey){
      rows=orderKey;
      stats.runners.innerHTML=order.map((x,i)=>i<3||x===h?`<div class="pair ${x===h?'me':''}"><span>${i+1}</span>${number(x.id)}<b>${x.name}</b>${x===h?'我':''}</div>`:'').join('');
    }
  }
  return {paint,update,
    keys(keys){
      for(const button of base.querySelectorAll('[data-hold]'))button.setAttribute('aria-pressed',!!keys[button.dataset.hold]);
    },
    reset(){active.clear()},
    camera(){base.querySelector('[data-race=camera]').textContent=state.view?'跟随视角':'骑师视角'},
    message(text,error=false){
      clearTimeout(timer);alert.textContent=text;alert.style.backgroundColor=error?'#96372a':'#12634e';
      timer=setTimeout(()=>{alert.textContent=''},3200);
    },
    remove(){clearTimeout(timer);root.remove()}
  };
}

export function raceViewport(canvas){
  return {
    get width(){return canvas.clientWidth||innerWidth},
    get height(){return canvas.clientHeight||innerHeight},
    card:()=>document.querySelector('#gs-race .racecard')?.getBoundingClientRect(),
  };
}
