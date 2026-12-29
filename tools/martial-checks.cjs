// Runs only in the local, same-origin extension fixture. No scene changes,
// private key writes, pointer lock, autonomous animation loop or external input.
module.exports=function installMartialChecks(){
  const frame=document.querySelector('iframe'),nav=document.querySelector('nav');
  const out=document.createElement('div');
  out.id='martial-results';out.setAttribute('aria-live','polite');document.body.append(out);
  let busy=false;
  function bind(label,fn){
    const b=document.createElement('button');b.textContent=label;nav.append(b);
    b.onclick=async()=>{
      if(busy)return;
      busy=true;
      try{await fn()}catch(e){out.textContent='技能检查失败 · '+e.message}finally{busy=false}
    };
  }
  const demand=(ok,why)=>{if(!ok)throw new Error(why)};
  const state=()=>{
    const w=frame.contentWindow,s=w.villageStatus?.(),k=s?.skills;
    demand(k,'请等待当前场景加载完成');
    demand(!w.sceneErrors?.length,String(w.sceneErrors?.[0]));
    return k;
  };
  const waitFrame=()=>new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error('等待画面超时')),11000);
    frame.contentWindow.requestAnimationFrame(()=>{clearTimeout(timeout);resolve()});
    frame.contentWindow.wakeFrames(1);
  });
  function key(code){
    const w=frame.contentWindow;
    for(const type of ['keydown','keyup'])w.document.querySelector('canvas').dispatchEvent(
      new w.KeyboardEvent(type,{code,key:code.slice(-1).toLowerCase(),bubbles:true,cancelable:true}));
  }
  function controls(){
    const s=state();
    if(s.mode==='arena'||s.mode==='fight')return s.mode+' 使用战斗 HUD';
    demand(s.mode,'请先进入可操作场景');
    const d=frame.contentDocument,w=frame.contentWindow;
    return ['[data-skill-open]','[data-skill-cast]'].map(selector=>{
      const btn=d.querySelector(selector);
      demand(btn,'技能按钮尚未建立');
      const r=btn.getBoundingClientRect();
      const xy=[r.x,r.y,r.width,r.height].map(Math.round).join('/');
      demand(r.width>0&&r.height>0&&r.x>=0&&r.y>=0&&r.right<=w.innerWidth+1&&r.bottom<=w.innerHeight+1,
        selector+' 超出屏幕 '+xy);
      for(const t of [.23,.5,.77]){
        const hit=d.elementFromPoint(r.left+r.width*t,r.top+r.height*.5);
        demand(btn.contains(hit),selector+' 被 '+(hit?.id||hit?.className||hit?.tagName)+' 遮挡 '+xy);
      }
      return selector+' '+xy;
    }).join('　');
  }
  function equip(id,keyboard){
    const w=frame.contentWindow,d=frame.contentDocument,k=state();
    demand(k.mode,'请进入可操作的三维场景，关闭其他菜单');
    demand(k.available.includes('xianglong')&&k.available.includes('rulai'),'两门默认掌法缺失');
    const q=s=>d.querySelector(s);
    if(!k.open){
      if(keyboard||k.mode==='arena'||k.mode==='fight')key('KeyO');
      else {
        const btn=q('[data-skill-open]');
        demand(btn?.getBoundingClientRect().width>0,'找不到屏幕选招按钮');
        btn.click();
      }
    }
    const dialog=q('#spell-picker');
    demand(dialog?.open&&state().open,'技能窗口未打开');
    demand(dialog.querySelectorAll('.sp-option').length===17,'技能总数不对');
    const option=q('#spell-picker [data-id="'+id+'"]');
    option.click();
    demand(state().selected===id,'选择未生效');
    const apply=q('#spell-picker .sp-focus button');
    demand(!apply.disabled,'默认技能被锁定');
    apply.click();
    const saved=state();
    demand(!saved.open&&saved.equipped===id,'装备未生效或未退出选单');
    demand(JSON.stringify([k.learned,k.books])===JSON.stringify([saved.learned,saved.books]),'原有天书列表变化');
    return {mode:saved.mode,cooldown:saved.cooldown,cast:q('[data-skill-cast]'),w};
  }
  const report=k=>{
    const v=k.outdoor,f=v?.effects;
    return [k.mode,k.equipped,'冷却 '+k.cooldown.toFixed(2),'视觉 '+(f?f.tint+' / '+f.glow+' 顶点':'已收招'),
      '累计 '+(v?.casts||0)+' 次','本招 '+(v?.pulses||0)+' 段','待命中 '+(v?.pending||0)].join(' · ');
  };
  async function cast(id,keyboard){
    const {mode,cooldown,cast,w}=equip(id,keyboard);
    demand(cooldown<=0,'请等冷却结束或在新页面验收');
    const combat=mode==='arena'||mode==='fight';
    if(keyboard||combat)key('KeyY');else cast.click();
    let k;
    // Trigger the actual sim, then stop in the animation instead of running
    // the renderer continuously. The eco frame budget is owned by the parent.
    for(let i=0;i<(combat?8:5);i++){
      await waitFrame();k=state();
      if(k.cooldown>0&&(combat||k.outdoor?.effects?.tint>0))break;
    }
    demand(k.cooldown>0&&k.mode===mode,'技能未释放或意外切换场景');
    if(combat)return mode+' · '+id+' · 已触发战斗冷却 '+k.cooldown.toFixed(2);
    const a=k.outdoor;
    demand(a?.lastSkill===id&&a.active>0&&a.effects?.glow>0&&a.effects?.tint>0,'未产生双层三维动效');
    demand([...a.origin,...a.point].every(Number.isFinite),'技能世界坐标非法');
    demand(a.effects.tint<18432&&a.effects.glow<18432,'顶点缓冲区已满');
    demand(cast.disabled&&cast.title.includes('冷却'),'缺少冷却防重入');
    const count=a.casts;
    cast.click();demand(state().outdoor.casts===count,'冷却时重复释放');
    return report(k);
  }
  bind('掌法快检',async()=>{
    out.textContent='检查当前场景两招与原有天书…';
    controls();
    const first=await cast('rulai',true);
    const second=await cast('xianglong',false);
    out.textContent='双掌通过　'+first+'　'+second;
  });
  bind('技能位置',()=>{out.textContent=state().mode+'　'+controls()});
  bind('剑诀快检',async()=>{
    const s=state();
    demand(s.mode,'请先进入可操作场景');
    if(!s.open)key('KeyO');
    const dialog=frame.contentDocument.querySelector('#spell-picker');
    demand(dialog.open,'选单未打开');
    const b=dialog.querySelector('[data-blade="1"]');
    demand(b&&!b.disabled,'横斩冷却或暂停中');
    b.click();
    await waitFrame();
    const after=state();
    demand(after.mode===s.mode&&!after.open,'退出选单后未回到原场景');
    demand(after.equipped===s.equipped,'仙剑速放覆盖了主招');
    demand(after.blades.count[0]===s.blades.count[0]+1&&after.blades.cooldown[0]>0,'剑招未出手');
    out.textContent='仙剑通过 · '+s.mode+'　横斩 '+after.blades.count[0]+' 次 · 主招仍为 '+s.equipped;
  });
  bind('定格金掌',async()=>{out.textContent=await cast('rulai',false);frame.contentWindow.wakeFrames(2)});
  bind('定格青龙',async()=>{out.textContent=await cast('xianglong',false);frame.contentWindow.wakeFrames(2)});
  bind('技能一帧',async()=>{await waitFrame();out.textContent=report(state())});
  bind('收招检查',async()=>{
    let s=state();
    for(let i=0;i<27&&s.outdoor?.active;i++){await waitFrame();s=state()}
    demand(s.outdoor?.active===0&&!s.outdoor.pending&&!s.outdoor.effects,'仍有在途技能或特效');
    demand(s.outdoor.pulses===(s.outdoor.lastSkill==='xianglong'?3:2),'最后一招的脉冲数不符');
    out.textContent='收招通过　'+report(s);
  });
};
