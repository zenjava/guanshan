// Opt-in QA works through the actual tour UI. The production bundle has no probe.
module.exports=function stoneChecks(){
  const frame=document.querySelector('iframe'),w=frame.contentWindow,out=document.querySelector('pre');
  function add(label,run){
    const b=document.createElement('button');b.textContent=label;document.querySelector('nav').appendChild(b);
    b.onclick=async()=>{
      b.disabled=true;
      try{await run();out.textContent=label+'通过 '+w.location.hash}
      catch(error){out.textContent=label+'失败 '+error.message}
      finally{b.disabled=false}
    };
  }
  const check=(ok,text)=>{if(!ok)throw Error(text)};
  const wait=async()=>{
    w.wakeFrames(3);
    for(let i=0;i<2;i++)await new Promise(done=>w.requestAnimationFrame(done));
    check(!w.sceneErrors?.length,'场景异常 '+w.sceneErrors);
  };
  const seek=async pose=>{
    const d=w.document,id=w.location.hash.slice(1).split('-')[0];
    const angle=d.querySelector('[data-angle="'+pose+'"]');
    check(angle,'缺视角 '+pose);
    if(!angle.getClientRects().length)d.querySelector('#tour-stone').click();
    check(angle.getClientRects().length,'不可见 '+pose);
    angle.click();await wait();
    check(w.location.hash==='#'+id+'-'+pose&&angle.getAttribute('aria-pressed')==='true','角度未切换 '+pose);
    check(d.querySelector('#tour-here').scrollWidth<=d.querySelector('#tour-here').clientWidth+1,'按钮溢出');
  };
  for(const [k,v] of Object.entries({stone:'绣球近景',cub:'幼狮近景',relief:'石刻近景',carving:'纹饰近景'}))add(v,()=>seek(k));
  add('验收四寺',async()=>{
    for(const id of ['putuo','emei','jiuhua','wutai']){
      const done=new Promise(ok=>w.addEventListener('hashchange',ok,{once:true}));
      if(w.location.hash!=='#'+id){w.location.hash=id;await done}
      await wait();
      for(const k of ['stone','cub','relief','carving','face','stone'])await seek(k);
      out.textContent=id+' 六处视角正常';
    }
  });
  add('验收石雕',async()=>{
    for(const k of ['stone','cub','relief','carving','face','stone'])await seek(k);
  });
};
