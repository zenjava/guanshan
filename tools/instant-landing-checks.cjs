// Local Chrome fixture only. Each assertion runs inside the initiating
// event, before a frame can hide a delayed landing or a sliding camera.
module.exports=function installInstantLandingChecks(){
  const frame=document.querySelector('iframe'),button=document.createElement('button');
  const result=document.createElement('div');
  button.textContent='验收立即落地';
  result.id='instant-landing-results';result.setAttribute('aria-live','polite');
  document.querySelector('nav').append(button);document.body.append(result);
  button.onclick=()=>{
    const w=frame.contentWindow,d=frame.contentDocument,events=[],rows=[];
    const listen=e=>events.push(e.detail);
    const check=(condition,msg)=>{if(!condition)throw Error(msg)};
    const key=()=>{
      for(const type of ['keydown','keyup'])d.querySelector('canvas').dispatchEvent(
        new w.KeyboardEvent(type,{key:'v',code:'KeyV',bubbles:true,cancelable:true}));
    };
    function open(id){
      const oldURL=w.location.href;
      w.history.replaceState(null,'','#'+id);
      w.dispatchEvent(new w.HashChangeEvent('hashchange',{oldURL,newURL:w.location.href}));
    }
    function land(name,act,roof=false,high=false){
      const before=w.villageStatus(),p=before.character,n=events.length;
      check(before.active&&before.mode===5,name+' 未飞行');
      if(high)check(p.y-before.ground>30,name+' 高度不足');
      act();
      const s=w.villageStatus(),q=s.character,eye=s.eye;
      check(!s.active&&!s.jumping&&!s.flying.landing&&s.mode===5,name+' 未即时落地');
      check(Math.hypot(p.x-q.x,p.z-q.z)<.001,name+' 发生横向偏移');
      check(s.roof===roof&&Math.abs(q.y-(roof?s.under?.y:s.ground))<.01,name+' 支撑面不正确');
      check(s.flying.speed===0&&Math.abs(s.flying.y-q.y)<.001,name+' 仍有飞行惯性');
      check(Math.hypot(eye.x-q.x,eye.y-q.y,eye.z-q.z)<11,name+' 镜头仍在高空');
      check(events.length===n+1&&events[n].roof===roof&&Math.abs(events[n].y-q.y)<.001,
        name+' 落地事件缺失或重复');
      check(!d.body.classList.contains('flying')&&d.querySelector('#flight-control').hidden,name+' 飞行控件未退出');
      rows.push(name+' '+Math.round(p.y-q.y)+'m');
    }
    w.addEventListener('guanshan-land',listen);
    try{
      check(w.villageStatus,'请先加载村庄');
      open('fly-snow');land('雪山 V 键',key,false,true);
      open('fly-lake');land('青潭按钮',()=>d.querySelector('#fly').click(),false,true);
      open('roof-flight');land('屋顶 V 键',key,true);
      key();land('再次起飞后收剑',()=>d.querySelector('#fly').click(),true);
      check(!w.sceneErrors?.length,'场景报错');
      result.textContent='立即落地通过　'+rows.join(' · ');
    }catch(error){
      result.textContent='立即落地失败　'+error.message+'　'+rows.join(' · ');
    }finally{w.removeEventListener('guanshan-land',listen)}
  };
};
