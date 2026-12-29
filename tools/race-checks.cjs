// Injected by the local preview wrapper only. The real page never installs
// a time control unless both inspect and qa are present.
module.exports=function installRaceChecks(){
  const frame=document.querySelector('iframe'),nav=document.querySelector('nav');
  const out=document.createElement('div');
  out.id='race-check-results';out.setAttribute('role','status');out.style.whiteSpace='pre-wrap';
  nav.after(out);
  const w=frame.contentWindow;
  const get=()=>w.villageStatus?.()?.race;
  const check=(condition,why)=>{if(!condition)throw new Error(why)};
  const query=s=>frame.contentDocument.querySelector(s);
  const wait=async cond=>{
    for(let i=0;i<80;i++){if(cond())return;await new Promise(r=>setTimeout(r,60))}
    throw new Error('等待赛场超时');
  };
  async function click(id){
    // Both the lobby and the receipt drawer include a purchase action.
    // Never dispatch to the inert lobby behind an open dialog.
    const surface=query('#gs-race [role="dialog"]')||query('#gs-race .base');
    const b=surface?.querySelector('[data-race="'+id+'"]');
    check(b&&!b.disabled,'按钮不可用 '+id);
    b.click();
    await wait(()=>!get()?.busy);
  }
  const key=(code,type)=>query('canvas').dispatchEvent(new w.KeyboardEvent(type,{code,bubbles:true,cancelable:true}));
  async function open(){
    check(get(),'请先加载新版村庄');
    if(!get().active){query('#race-open').click();w.wakeFrames(5)}
    await wait(()=>get()?.active&&typeof w.villageRaceAdvance==='function');
    if(get().screen==='result')await click('again');
    check(get().isolated,'检测到正式存档，已停止');
  }
  function bind(label,run){
    const b=document.createElement('button');
    b.textContent=label;
    b.onclick=async()=>{
      try{
        out.textContent='赛马 · 检查中';await open();await run();
        w.wakeFrames(5);
      }catch(e){w.wakeFrames?.(4);out.textContent='赛马 FAIL · '+e.message}
    };
    nav.appendChild(b);
  }
  bind('赛马开跑',async()=>{
    if(get().phase==='lobby')await click('start');
    if(get().paused)await click('resume');
    w.villageRaceAdvance(7);
    out.textContent='赛马 · '+Math.round(get().metres)+' 米';
  });
  bind('赛马冲线',async()=>{
    if(get().phase==='lobby')await click('start');
    if(get().paused)await click('resume');
    w.villageRaceAdvance(190);
    await wait(()=>get().phase==='result');
    out.textContent='赛马 · '+JSON.stringify(get().last);
  });
  bind('赛马验收',async()=>{
    check(get().phase==='lobby'&&!get().screen&&get().slips.length===0,'请从全新赛马主页开始');
    const first=get();
    const start=first.coins,ride=3,serial=first.serial;
    await click('horse-'+ride);
    await click('trip-1600');check(get().distance===1600,'途程');
    await click('ticket');await click('pick-6');await click('price-20');await click('pool-place');
    check(get().coins===start&&get().slips.length===0,'未确认购票即扣款');
    const confirm=query('[data-race=confirm]');
    confirm.click();confirm.click();
    await wait(()=>!get().busy);
    check(get().coins===start-20&&get().slips.length===1,'重复扣款');
    await click('refund-'+get().slips[0].no);
    check(get().coins===start&&!get().slips.length,'退票');
    await click('ticket');await click('confirm');
    await click('ticket');await click('pick-6');await click('pool-place');await click('confirm');
    check(get().coins===start-20&&get().slips.length===2,'两种玩法');
    await click('close');await click('leave');
    check(!get().active&&!query('#gs-race')&&!query('main').inert,'村内恢复');
    await open();
    check(get().slips.length===2&&get().coins===start-20,'重进保留马票');
    await click('horse-3');await click('start');
    check(get().count>0,'倒计时');
    w.villageRaceAdvance(3.8);
    const before=get();
    key('KeyA','keydown');key('KeyW','keydown');key('Space','keydown');
    w.villageRaceAdvance(1.1);
    key('KeyA','keyup');key('KeyW','keyup');key('Space','keyup');
    check(get().metres>before.metres&&get().energy<before.energy,'骑师前进与冲刺');
    await click('camera');check(get().firstPerson,'骑师镜头');
    await click('pause');
    const paused=get().metres;
    w.villageRaceAdvance(2);
    check(get().metres===paused&&get().paused,'暂停');
    await click('resume');
    key('KeyW','keydown');w.villageRaceAdvance(190);key('KeyW','keyup');
    await wait(()=>get().phase==='result');
    const r=get().last;
    check(r.rider===ride&&r.race===serial&&new Set(r.order).size===8&&r.distance===1600,'名次/赛程');
    check(r.times.every((t,i)=>t>0&&(!i||t>=r.times[i-1])),'冲线计时');
    const paid=r.slips.reduce((sum,t)=>sum+(r.order.indexOf(t.id)<(t.pool==='win'?1:3)?Math.round(t.amount*t.rate):0),0);
    const bonus=[45,30,20][r.order.indexOf(ride)]||10;
    w.villageRaceAdvance(190);
    check(get().coins===start-20+paid+bonus&&get().history===Math.min(first.history+1,12),'独赢及位置结算或重入');
    await click('again');
    check(!get().slips.length&&get().serial===serial+1,'下一场');
    await click('history');check(get().screen==='history','历史');
    await click('close');
    out.textContent='赛马 PASS · 双票 / 退款 / 骑师 / 暂停 / 赛果 / 历史 / 退出重进 · '+JSON.stringify(r);
  });
}
