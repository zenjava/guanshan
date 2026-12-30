// Opt-in, budgeted Chrome preview only. All navigation uses the visible game HUD.
module.exports=function fengduChecks(){
  const frame=document.querySelector('iframe'),w=frame.contentWindow,out=document.querySelector('pre');
  const get=()=>w.villageStatus().cave;
  const check=(ok,text)=>{if(!ok)throw Error(text)};
  const wait=async()=>{
    w.wakeFrames(3);
    for(let i=0;i<2;i++)await new Promise(done=>w.requestAnimationFrame(done));
    check(!w.sceneErrors?.length,'绘制错误 '+w.sceneErrors);
    const s=get();
    check(s?.active&&s.position.every(Number.isFinite),'岩洞坐标异常');
    return s;
  };
  function add(label,fn){
    const button=document.createElement('button');button.textContent=label;document.querySelector('nav').append(button);
    button.onclick=async()=>{
      button.disabled=true;
      try{const value=await fn();out.textContent=label+'通过 '+(value||get().room)}
      catch(error){out.textContent=label+'失败 '+error.message}
      finally{button.disabled=false}
    };
  }
  async function click(cmd,i){
    const d=w.document,q='[data-cv="'+cmd+'"]'+(i===undefined?'':'[data-index="'+i+'"]');
    const b=[...d.querySelectorAll('#cavern-hud '+q)].find(o=>o.getClientRects().length&&!o.closest('[inert]'));
    check(b,'按钮不可用 '+q);
    b.click();return wait();
  }
  const press=async code=>{
    for(const type of ['keydown','keyup'])w.dispatchEvent(new w.KeyboardEvent(type,{code,cancelable:true,bubbles:true}));
    return wait();
  };
  async function chamber(i){
    await press('KeyR');const s=await click('chamber',i);
    check(s.court===i&&s.target===null&&s.platformDepth===3000,'未到 '+i);
    return s.room;
  }
  add('入酆都',async()=>{await click('city')});
  add('到审判庭',async()=>{await click('bench')});
  add('到刀山',()=>chamber(7));add('到火海',()=>chamber(16));
  add('验收十八层',async()=>{
    const start=get(),samples=start.collection.join();
    if(start.court==null)await click('city');
    check((await click('bench')).warden==='阎罗王','未遇阎罗王');
    await press('KeyE');
    const s=await click('verdict',1);check(s.verdict.includes('无罪'),'听审失败');
    const seen=new Set([await chamber(1)]);
    for(let i=2;i<=18;i++){
      const state=await press('KeyE');
      check(state.court===i&&state.platformDepth===3000,'层序异常 '+i);
      seen.add(state.room);out.textContent='正在查看 '+i+' '+state.room;
    }
    check(seen.size===18&&(await click('action')).court===0,'轮回失败');
    const pool=await click('spring');
    check(pool.room==='星海泉'&&pool.level===4&&Number.isFinite(pool.target)&&pool.collection.join()===samples,'星海泉标本异常');
    await click('floors');const entrance=await click('jump',0);
    check(entrance.platformDepth===0,'升降梯异常');
    await click('floors');await click('city');
    check(get().court===0,'升降梯入城异常');
    return '夜渡案 · '+[...seen].join(' · ')+' · 保留采集 · 回到城门';
  });
};
