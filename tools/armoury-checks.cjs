// Local plugin-only check. Nothing in this fixture ships in the game.
module.exports=function armouryChecks(){
  if (!new URLSearchParams(location.search).has('arms')) return;
  const frame=document.querySelector('iframe'),w=frame.contentWindow;
  const box=document.createElement('div'), report=document.createElement('span');
  box.style.cssText='display:flex;align-items:center;gap:10px;margin:5px;font:14px system-ui';
  document.querySelector('nav').hidden=true;
  document.body.prepend(box);
  const el=s=>w.document.querySelector(s);
  const demand=(v,msg)=>{if(!v)throw Error(msg)};
  const state=()=>{
    const status=w.villageStatus?.();
    demand(status?.gear,'等待村庄加载');
    demand(!w.sceneErrors?.length,String(w.sceneErrors?.[0]));
    return status.gear;
  };
  let busy=false;
  const step=()=>new Promise((resolve,reject)=>{
    const token=setTimeout(()=>reject(Error('等待画面超时')),20000);
    w.requestAnimationFrame(()=>{clearTimeout(token);resolve()});
    w.wakeFrames(1);
  });
  function button(name,fn){
    const b=document.createElement('button');
    b.textContent=name;
    box.append(b);
    b.onclick=async()=>{
      if(busy)return;
      busy=true;
      try{await fn()}catch(e){report.textContent='未通过 '+e.message}finally{busy=false}
    };
  }
  function show(){
    const url=new URL(w.location.href);
    demand(url.origin===location.origin&&url.pathname==='/scene'&&url.searchParams.has('eco'),'非本地环境');
    if(!state().open)el('#gear-toggle').click();
    if(el('#arsenal-view').hidden)el('#gear-traditional').click();
    demand(!el('#arsenal-view').hidden,'没有打开兵器谱');
  }
  function onScreen(s){
    const b=el(s), r=b.getBoundingClientRect(), target=w.document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    demand(r.width&&r.height&&b.contains(target),s+' 被遮挡 '+(target?.id||target?.tagName));
  }
  function visible(){
    const c=el('#arsenal-box canvas'),context=c.getContext('2d');
    const rgba=context.getImageData(0,0,c.width,c.height).data;
    let pixels=0;
    for(let i=3;i<rgba.length;i+=20)if(rgba[i]>100)pixels++;
    demand(pixels>125,'预览空白 '+el('.case-title b')?.textContent);
    const gl=el('body > canvas').getContext('webgl2');
    demand(gl&&!gl.isContextLost()&&!gl.getError(),'WebGL 错误');
    onScreen('#arsenal-use');
    return pixels;
  }
  button('查看兵器谱',async()=>{
    show();await step();await step();
    const n=w.document.querySelectorAll('#arsenal-list button[data-form]').length;
    report.textContent='已打开 '+n+' 件 · 像素采样 '+visible();
  });
  button('逐件出招',async()=>{
    show();
    el('#arsenal-tabs button').click();
    const names=[...w.document.querySelectorAll('#arsenal-list button')].map(b=>b.dataset.form);
    demand(names.length===18,'兵器数 '+names.length);
    const traces=[];
    for(const key of names){
      report.textContent='第 '+(traces.length+1)+' 件 '+key+' · 预览';
      show();
      const item=el('#arsenal-list [data-form="'+key+'"]');
      item.click();
      await step();
      visible();
      const label=el('.case-title b').textContent;
      el('#arsenal-use').click();
      await step();
      const start=state();
      demand(start.selection===key&&!start.open,label+' 装备失败');
      demand(start.visible,label+' 角色未持械');
      onScreen('#gear-fire');
      el('#gear-fire').click();
      let active=false,hit=false,done=false;
      for(let i=0;i<28;i++){
        await step();
        const next=state();
        if(next.phase>=0)active=true;
        if(next.resolved===start.resolved+1&&next.last?.id===start.fired+1)hit=true;
        demand(next.resolved<=start.resolved+1&&next.fired<=start.fired+1,label+' 重复出招');
        if(hit&&next.phase<0&&!next.cooldown){done=true;break}
      }
      demand(active&&hit&&done,label+' 出招或收招失败 '+JSON.stringify(state()).slice(0,380));
      traces.push(key);
    }
    show();
    el('#arsenal-tabs button:last-child').click();
    const side=[...w.document.querySelectorAll('#arsenal-list button')].map(b=>b.dataset.form);
    demand(side.length===4,'随身兵器数 '+side.length);
    for(const id of side){
      show();
      el('#arsenal-tabs button:last-child').click();
      el('#arsenal-list [data-form="'+id+'"]').click();
      await step();visible();
      el('#arsenal-use').click();await step();
      demand(state().kind===id&&!state().form,id+' 切换失败');
    }
    el('#gear-toggle').click();el('#gear-stow').click();await step();
    demand(state().kind==='none','卸下装备失败');
    report.textContent='通过 '+traces.length+' 件单次出招和收招，'+side.length+' 件随身装备，WebGL 正常';
  });
  button('状态',()=>{
    const s=state();
    report.textContent=JSON.stringify([s.selection,s.visible,s.fired,s.resolved,s.open,w.worldFrames,w.sceneErrors]);
  });
  box.append(report);
};
