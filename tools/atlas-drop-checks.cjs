// Local, same-origin browser fixture only. Inject the body of this function
// after the hydro preview controls. Nothing runs until a QA button is used.
module.exports=function installDropChecks(){
  const frame=document.querySelector('iframe'),nav=document.querySelector('nav');
  const result=document.createElement('div');
  result.style.whiteSpace='pre-wrap';
  result.id='atlas-drop-results';result.setAttribute('aria-live','polite');
  document.body.append(result);
  function check(chart){
    const w=frame.contentWindow,d=frame.contentDocument,query=s=>d.querySelector(s);
    const map=query('#shanhe-map'),here=s=>map.querySelector(s);
    const rows=[];
    const demand=(ok,msg)=>{if(!ok)throw Error(msg)};
    const round=n=>Math.round(n*100)/100;
    try{
      demand(w.villageStatus&&map,'请先在山河图或村庄启动新版页面');
      const open=(range=chart)=>{
        if(map.hidden)query('#atlas-open').click();
        demand(!map.hidden,'无法打开山河图');
        demand(here('[data-intent="fly"]').getAttribute('aria-pressed')==='true','默认应为御剑直达');
        here('[data-intent="drop"]').click();
        here('[data-chart="'+range+'"]').click();
        if(range==='world')here('[data-zoom="1"]').click();
        demand(here('[data-intent="drop"]').getAttribute('aria-pressed')==='true','切换地图后未保持空降');
      };
      const log=(id,name)=>{
        demand(map.hidden,name+' '+here('.aw-tip').textContent);
        const s=w.villageStatus(),p=s.character;
        const error=Math.abs(p.y-(s.roof?s.under?.y:s.ground));
        rows.push({id,name,x:round(p.x),y:round(p.y),z:round(p.z),roof:s.roof,
          heightError:round(error),message:query('#jump-note').textContent});
        demand(w.location.hash==='#person'&&s.mode===5&&!s.active&&!s.jumping&&!s.cave&&
          !s.water?.active&&!s.snow?.active&&!query('main').inert,name+' 未恢复人物控制');
        demand(error<.45&&Number.isFinite(p.x+p.y+p.z),name+' 脚底偏离地形');
        demand(!s.roof,name+' 地标不应落在屋顶');
        demand(!w.sceneErrors?.length,name+' 出现运行错误');
        return p;
      };
      if(chart==='paper'){
        // Use actual hit targets and client coordinates so label overlaps and
        // a change in pointer handling are visible. No control of the desktop.
        const tap=(x,y)=>{
          const target=d.elementFromPoint(x,y);
          if(target!==here('.aw-body'))return false;
          for(const type of ['pointerdown','pointerup','click']){
            target.dispatchEvent(new w.PointerEvent(type,{bubbles:true,cancelable:true,
              clientX:x,clientY:y,pointerId:1,pointerType:'touch',isPrimary:true}));
          }
          return true;
        };
        const pick=(points,river=false)=>{
          const paper=here('.aw-ink').getBoundingClientRect();
          const small=w.innerWidth<=850||w.innerHeight<=600,pad=small?0:216;
          const k=river?Math.min(paper.width/672,paper.height/855):
            4*Math.min((paper.width-pad)/44500,(paper.height-(small?110:0))/43300);
          for(const [east,north] of points){
            const x=paper.left+(paper.width+(river?0:pad))/2+k*(east-(river?42:0));
            const y=paper.top+paper.height*(river?.694:.5)+(!river&&small?11:0)-k*north;
            if(tap(x,y))return {east,north,k};
          }
          demand(false,'没有可点击的空白区域');
        };
        open('world');
        pick([[-2370,3310],[-2860,2600]]);
        demand(!map.hidden&&here('.aw-tip').textContent.includes('陆地或东南海域'),'圈外点击未拦截');
        const {east,north,k}=pick([[-905,609],[-1310,240],[-1580,-181],[0,-1322],[660,526]]);
        const p=log('world-paper','全境空白处');
        const az=-32*Math.PI/180,E=p.x*Math.sin(az)+p.z*Math.cos(az),N=p.x*Math.cos(az)-p.z*Math.sin(az);
        demand(Math.hypot(E-east,N-north)<64+2/k,'全境反投影偏移过大');
        open('river');
        pick([[44,348],[-85,345],[-8,290],[39,408]],true);
        const bank=log('lake-paper','沿溪青潭水面');
        demand(Math.hypot(bank.x-312,bank.z-181)>112&&rows.at(-1).message.includes('岸边'),'青潭水面未转移至岸上');
        open('world');
        here('.aw-entry').click();
        log('cave-gate','岩洞石门');
        result.textContent='空降通过 圈外拦截、全境空白、沿溪水面、岩洞石门\n'+JSON.stringify(rows,null,2);
        return;
      }
      open();
      const ids=[...map.querySelectorAll(chart==='world'?'.aw-pins [data-landmark]':'.aw-pins [data-go]')].map(b=>b.dataset.go);
      demand(ids.length===(chart==='world'?10:6),'地标数量不符');
      for(const id of ids){
        if(map.hidden)open();
        const pin=here('.aw-pins [data-go="'+id+'"]');
        const name=pin.getAttribute('aria-label');
        pin.click();log(id,name);
      }
      result.textContent='空降通过 '+chart+' '+ids.length+' 个地标\n'+JSON.stringify(rows,null,2);
    }catch(e){
      result.textContent='空降失败 '+chart+' '+e.message+'\n'+JSON.stringify(rows,null,2);
    }
  }
  for(const [chart,label] of [['world','验收空降全境'],['river','验收空降沿溪'],['paper','验收点图空降']]){
    const button=document.createElement('button');
    button.textContent=label;button.onclick=()=>check(chart);nav.append(button);
  }
  const direct=document.createElement('button');
  direct.textContent='验收御剑直达';nav.append(direct);
  direct.onclick=async()=>{
    const w=frame.contentWindow,d=w.document,map=d.querySelector('#shanhe-map');
    const demand=(ok,msg)=>{if(!ok)throw Error(msg)};
    const state=()=>w.villageStatus();
    const select=(chart,id)=>{
      if(map.hidden)d.querySelector('#atlas-open').click();
      map.querySelector('[data-chart="'+chart+'"]').click();
      if(chart==='world')map.querySelector('[data-zoom="1"]').click();
      demand(map.querySelector('[data-intent=fly]').getAttribute('aria-pressed')==='true','未默认御剑');
      map.querySelector('.aw-pins [data-go="'+id+'"]').click();
      demand(map.hidden&&!d.querySelector('main').inert,'地图没有收起');
    };
    direct.disabled=true;
    try{
      select('world','putuo');
      if(state().active){
        demand(state().flying.direct,'未进入自动飞行');
        d.querySelector('#fly').click();
        demand(!state().active&&!state().flying.direct,'打断失败');
      }
      const rows=[];
      for(const [chart,id,label] of [['river','brook','村口石桥'],['world','wutai','五台山']]){
        result.textContent='御剑直达中 '+label;
        select(chart,id);
        let ticks=0;
        while(state().active&&ticks++<45){
          w.wakeFrames(2);
          await new Promise(done=>w.requestAnimationFrame(done));
        }
        const s=state(),p=s.character;
        demand(!s.active&&!s.flying.direct&&s.mode===5&&w.location.hash==='#person','未收剑');
        demand(Math.abs(p.y-s.ground)<.45&&d.querySelector('#jump-note').textContent.includes(label),'落点错误 '+label);
        demand(!w.sceneErrors?.length,'运行错误 '+w.sceneErrors);
        rows.push(label+' '+[p.x,p.y,p.z].map(Math.round).join(','));
      }
      result.textContent='御剑直达通过 · 中途收剑 · '+rows.join(' · ');
    }catch(e){result.textContent='御剑直达失败 '+e.message}
    finally{direct.disabled=false}
  };
};
