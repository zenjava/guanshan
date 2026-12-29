// Runs only in the local, same-origin extension fixture. All actions use
// the real picker and renderer. The optional book profile is inspect-only.
module.exports=function installMartialChecks(){
  const frame=document.querySelector('iframe'),nav=document.querySelector('nav');
  const out=document.createElement('div');
  out.id='martial-results';out.setAttribute('aria-live','polite');document.body.append(out);
  let busy=false;
  function bind(label,fn){
    const b=document.createElement('button');b.textContent=label;nav.append(b);
    b.onclick=async()=>{
      if(busy)return;
      busy=true;out.textContent=label+'…';
      try{await fn()}catch(e){out.textContent='技能检查失败 · '+e.message}finally{busy=false}
    };
  }
  const demand=(ok,why)=>{if(!ok)throw new Error(why)};
  function inspectURL(){
    const url=new URL(frame.contentWindow.location.href);
    demand(url.origin===location.origin&&url.pathname==='/scene'&&
      url.searchParams.get('inspect')==='1'&&url.searchParams.get('eco')==='1',
      '仅允许在本地低负载验收场景运行');
    return url;
  }
  const state=()=>{
    inspectURL();
    const w=frame.contentWindow,s=w.villageStatus?.(),k=s?.skills;
    demand(k,'请等待当前场景加载完成');
    demand(!w.sceneErrors?.length,String(w.sceneErrors?.[0]));
    return {...k,duelCue:s.duel?.swordCue};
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
    demand(k.available.includes(id),'尚未学会此招，请先点「分镜存档」进入独立验收档');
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
    demand(!apply.disabled,'已学技能被锁定');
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
      if(k.cooldown>0&&(combat||k.outdoor?.effects?.tint>0&&k.outdoor.effects.glow>0))break;
    }
    demand(k.cooldown>0&&k.mode===mode,'技能未释放或意外切换场景');
    if(combat)return mode+' · '+id+' · 已触发战斗冷却 '+k.cooldown.toFixed(2);
    const a=k.outdoor;
    demand(a?.lastSkill===id&&a.active>0&&a.effects?.glow>0&&a.effects?.tint>0,'未产生双层三维动效');
    demand([...a.origin,...a.point].every(Number.isFinite),'技能世界坐标非法');
    const fx=a.effects;
    demand('droppedQuads' in fx?fx.droppedQuads===0&&fx.tint%4===0&&fx.glow%4===0:
      fx.tint<18432&&fx.glow<18432,'特效顶点不完整或缓冲区已满');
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
  async function blade(index,keyboard){
    const s=state();
    demand(s.mode,'请先进入可操作场景');
    if(!s.open){
      if(keyboard)key('KeyO');
      else frame.contentDocument.querySelector('[data-skill-open]').click();
    }
    const dialog=frame.contentDocument.querySelector('#spell-picker');
    demand(dialog.open,'选单未打开');
    const b=dialog.querySelector('[data-blade="'+(index+1)+'"]');
    demand(b&&!b.disabled,b?.title||'剑诀冷却或暂停中');
    b.click();
    await waitFrame();
    const after=state();
    demand(after.mode===s.mode&&!after.open,'退出选单后未回到原场景');
    demand(after.equipped===s.equipped,'仙剑速放覆盖了主招');
    demand(after.blades.count.every((n,i)=>n===s.blades.count[i]+Number(i===index))&&
      after.blades.cooldown[index]>0,'剑招未出手或计数串招');
    return after;
  }
  bind('剑诀快检',async()=>{
    const s=await blade(0,true);
    out.textContent='仙剑通过 · '+s.mode+'　横斩 '+s.blades.count[0]+' 次 · 主招仍为 '+s.equipped;
  });
  bind('定格金掌',async()=>{out.textContent=await cast('rulai',false);frame.contentWindow.wakeFrames(2)});
  bind('定格金龙',async()=>{out.textContent=await cast('xianglong',false);frame.contentWindow.wakeFrames(2)});
  // Independent expected sim times (seconds), so a timing regression in
  // either damage or visuals cannot silently update the expectation too.
  const spells={
    rulai:['如来神掌',.60,[.86,1.17]],xianglong:['降龙十八掌',.35,[.51,.935,1.36]],
    ziya:['打神金印',.30,[.46]],yang:['天眼神光',.15,[.18]],
    nezha:['风火双轮',.20,[.36,.504]],lei:['风雷连击',.26,[.29]],
    yun:['混元金斗',.32,[]],taiyi:['九龙神火罩',.32,[.39,.78,1.17]],
    jing:['玲珑镇塔',.32,[.48,.85]],wenzhong:['雌雄雷鞭',.21,[.25,.54]],
    gongming:['定海珠阵',.21,[.32,.78]],qiong:['流霞双剑',.15,[.22]],
    bi:['金蛟剪',.22,[.33]],longji:['四海潮生',.39,[.27,.59,.91]],
    tuxing:['地脉突起',.24,[.21]],huang:['金枪破阵',.14,[.18,.49]],
    deng:['五色飞石',.20,[.24,.355,.47,.585,.70]],
  };
  const swords={
    'sword-1':['横斩',.12,[.21],.74,1.05],
    'sword-2':['七剑',.32,[.58],1.15,3.1],
    'sword-3':['天剑',.56,[.96],1.98,6.4],
  };
  const bookIds=Object.keys(spells).slice(2);
  const select=document.createElement('select');
  select.id='martial-reel';select.setAttribute('aria-label','选择分镜招式');
  for(const [id,[name]] of Object.entries({...swords,...spells}))select.add(new Option(name,id));
  nav.append(select);

  // Deliberately opt in. Never replace the current inspect save or fetch
  // another scene in parallel. The parent owns only this one unique QA key.
  let profileKey='',shot=null;
  function clearProfile(){
    if(profileKey)localStorage.removeItem(profileKey);
    profileKey='';
  }
  window.addEventListener('pagehide',e=>{if(!e.persisted)clearProfile()});
  async function profile(){
    const url=inspectURL(),w=frame.contentWindow,previous=frame.contentDocument;
    demand(state().mode&&w.resting,'请等待当前场景停帧');
    demand(!shot,'请先完成当前招式的收招检查');
    const trial='skills-reel-'+Date.now()+'-'+Math.floor(Math.random()*1e6);
    const key='guanshan-sky-skills-v1:inspect:'+trial;
    demand(localStorage.getItem(key)===null,'临时验收档冲突');
    clearProfile();
    localStorage.setItem(key,JSON.stringify({learned:bookIds,books:[],equipped:'rulai'}));
    profileKey=key;
    url.searchParams.set('qa',trial);
    w.location.replace(url.href);
    const deadline=performance.now()+30000;
    while(frame.contentDocument===previous||!w.villageStatus||!w.resting){
      demand(performance.now()<deadline,'独立验收场景载入超时');
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    const k=state();
    demand(inspectURL().searchParams.get('qa')===trial&&k.mode&&k.learned.length===15&&
      bookIds.every(id=>k.available.includes(id)),'独立验收档未载入');
    out.textContent='分镜存档通过 · '+k.mode+' · 2 掌 / 3 剑 / 15 天书';
  }
  bind('分镜存档',profile);

  const near=(a,b)=>Math.abs(a-b)<1e-6;
  function sample(k){
    const {id,index,mode,equipped,count}=shot;
    const [name,,hits,end,cooldown]=swords[id]||spells[id];
    const sword=index>=0,v=k.outdoor;
    demand(k.mode===mode&&!k.open&&k.equipped===equipped,'分镜期间场景、菜单或主招变化');
    const age=sword?cooldown-k.blades.cooldown[index]:v?.age;
    demand(Number.isFinite(age)&&age>=0,'招式计时异常');
    const expected=hits.filter(t=>age+1e-8>=t).length;
    const cue=sword?(v?.swordCue??k.duelCue):v?.effects?.cue;
    if(sword){
      demand(k.blades.count[index]===count&&k.blades.cooldown[index]>0,'剑诀次数或冷却异常');
      demand(shot.starts===1&&shot.contacts===expected,'剑诀出手或命中时序异常');
    }else{
      demand(v.lastSkill===id&&v.casts===count&&k.cooldown>0,'施法次数或冷却异常');
      demand(v.pulses===expected&&v.pending===hits.length-expected,'伤害段数与计时不符');
      if(id==='yun')demand(v.shield===(age<4?50:0)&&near(v.shieldTime,Math.max(0,4-age)),'护盾值或剩余时间异常');
    }
    if(cue){
      demand(cue.id===id&&near(cue.age,age)&&near(cue.delay,hits[0]??0)&&
        near(cue.last,hits.at(-1)??0)&&cue.pulseIndex===(id==='yun'?0:expected-1),'视觉、判定或分段时序不一致');
      demand((cue.phase==='done'?age>=cue.duration:['charge','release','travel','impact','afterglow'].includes(cue.phase))&&
        [cue.charge,cue.travel,cue.impact,cue.fade].every(n=>n>=0&&n<=1),'分镜阶段或强度越界');
    }
    const done=age>=(end??(id==='yun'?4:hits.at(-1)+.68));
    if(sword){
      if(mode!=='hunt'||v?.swordActive)demand(v?.swordActive===!done,'剑诀激活状态与时长不符');
      if(cue!==undefined&&!near(age,end))demand(Boolean(cue)===!done,'剑诀分镜提前消失或未清除');
    }else{
      demand(v.active===Number(!done),'施法数量或收招时间不符');
      if(done)demand(!v.effects,'效果残留');
      else{
        demand(v.effects&&!v.effects.droppedQuads,'特效缓冲溢出或丢失');
        if('cue' in v.effects&&age<(hits.at(-1)??0)+.65)demand(cue,'激活期间没有可读分镜');
      }
    }
    const detail=sword?'出手 '+shot.starts+' · 命中 '+shot.contacts:
      report(k)+(id==='yun'?' · 护盾 '+v.shield+' / '+v.shieldTime.toFixed(2)+' s':'');
    return {age,done,text:name+' · '+age.toFixed(3)+' s · '+(done?'结束':cue?.phase||'施展')+
      ' · '+detail+' · 预期落点 '+(hits.join('/')||'护盾 4')+' s'};
  }
  async function seek(target,limit){
    let snap=sample(state());
    for(let i=0;i<limit&&!snap.done&&snap.age+1e-8<target;i++){
      await waitFrame();snap=sample(state());
    }
    demand(snap.done||snap.age+1e-8>=target,'未到目标时刻，停在 '+snap.text);
    return snap;
  }
  function releaseShot(){
    if(shot?.onCue)shot.window.removeEventListener('guanshan-duel',shot.onCue);
    shot=null;
  }
  frame.addEventListener('load',releaseShot);
  async function takeFrame(){
    const k=state(),id=select.value,index=Object.keys(swords).indexOf(id);
    demand(!shot&&!k.outdoor?.active&&!k.outdoor?.swordActive,'请先点「收招检查」');
    demand(k.mode&&!['arena','fight','walk'].includes(k.mode),'请在村庄人物或风景模式验收分镜');
    demand(frame.contentWindow.resting,'请等待画面停帧');
    controls();
    shot={id,index,mode:k.mode,equipped:index<0?id:k.equipped,window:frame.contentWindow,
      count:index<0?(k.outdoor?.casts||0)+1:k.blades.count[index]+1,starts:0,contacts:0};
    try{
      if(index>=0){
        shot.onCue=e=>{
          if(e.detail?.index!==index+1)return;
          if(e.detail.name==='art')shot.starts++;
          if(e.detail.name==='land')shot.contacts++;
        };
        shot.window.addEventListener('guanshan-duel',shot.onCue);
        await blade(index,false);
      }else await cast(id,false);
      const snap=await seek((swords[id]||spells[id])[1],10);
      demand(!snap.done,'定格时已收招');
      out.textContent='分镜通过 · '+snap.text;
    }catch(e){releaseShot();throw e}
  }
  bind('分镜定格',takeFrame);
  bind('分镜命中',async()=>{
    demand(shot,'请先点「分镜定格」');
    const hits=(swords[shot.id]||spells[shot.id])[2],now=sample(state()).age;
    const next=hits.find(t=>t>now+1e-8)??(hits.at(-1)??.5)+.16;
    const snap=await seek(next,10);
    demand(!snap.done,'已收招');
    out.textContent=(hits.length?'命中通过':'护盾通过')+' · '+snap.text;
  });
  bind('技能一帧',async()=>{await waitFrame();out.textContent=shot?'单帧通过 · '+sample(state()).text:report(state())});
  async function finishFrame(){
    if(shot){
      try{
        const snap=await seek(Infinity,shot.id==='yun'?54:27);
        demand(snap.done,'仍有在途招式');
        out.textContent='收招通过 · '+snap.text;
      }finally{releaseShot()}
      return;
    }
    let s=state();
    for(let i=0;i<27&&s.outdoor?.active;i++){await waitFrame();s=state()}
    demand(s.outdoor?.active===0&&!s.outdoor.pending&&!s.outdoor.effects,'仍有在途技能或特效');
    demand(s.outdoor.pulses===spells[s.outdoor.lastSkill]?.[2].length,'最后一招的脉冲数不符');
    out.textContent='收招通过　'+report(s);
  }
  bind('收招检查',finishFrame);
  // One browser, one rehearsal-only save. Await a rendered frame at each
  // step so the hidden-page and CPU budgets remain the same as a single shot.
  bind('顺序核对二十招',async()=>{
    await profile();
    const rows=[];
    try{
      for(const id of [...Object.keys(swords),...Object.keys(spells)]){
        const name=(swords[id]||spells[id])[0];
        select.value=id;
        out.textContent=rows.join('\n')+'\n检查中 '+name;
        try{
          await takeFrame();
          const v=state().outdoor,at=sample(state()).age;
          if(id==='xianglong')demand(v.effects?.dragon?.draws===1,'金龙没有绘制，或重复绘制');
          await finishFrame();
          const gl=frame.contentDocument.querySelector('canvas').getContext('webgl2');
          demand(gl.getError()===0&&!gl.isContextLost(),'WebGL 上下文异常');
          rows.push(name+' '+at.toFixed(3)+' 秒至收招正常');
        }catch(error){
          rows.push(name+' 中止 '+error.message);
          out.textContent=rows.join('\n');return;
        }
      }
      out.textContent='二十招全部通过\n'+rows.join('\n');
    }finally{
      releaseShot();
      clearProfile();
    }
  });
};
