// Local Chrome extension fixture. Exercise the real lake controls without
// requiring a multi-minute live dive or changing a character's save data.
module.exports=function installPalaceChecks(){
  const frame=document.querySelector('iframe'),nav=document.querySelector('nav');
  const result=document.createElement('div'),button=document.createElement('button');
  result.id='palace-results';result.setAttribute('aria-live','polite');
  document.body.append(result);button.textContent='验收龙宫';nav.append(button);
  const add=(title,fn)=>{
    const b=document.createElement('button');b.textContent=title;nav.append(b);
    b.onclick=async()=>{
      b.disabled=true;
      try{
        const w=frame.contentWindow,d=frame.contentDocument;
        const check=(ok,msg)=>{if(!ok)throw Error(msg)};
        const status=()=>{
          const s=w.villageStatus().water;
          if(s.audience)check(!d.querySelector('#lake-ui .lc-pressure').getClientRects().length,'觐见时残留线张力');
          return s;
        };
        const advance=async()=>{
          w.wakeFrames(3);
          for(let j=0;j<2;j++)await new Promise(done=>w.requestAnimationFrame(done));
          check(!w.sceneErrors?.length,'场景异常 '+w.sceneErrors);
          return status();
        };
        const click=async id=>{
          const el=d.querySelector('#lake-ui [data-command="'+id+'"]');
          check(el&&el.getClientRects().length>0,'按钮不可见 '+id);
          el.click();return advance();
        };
        const press=async code=>{
          for(const type of ['keydown','keyup'])d.querySelector('canvas').dispatchEvent(
            new w.KeyboardEvent(type,{bubbles:true,cancelable:true,code}));
          return advance();
        };
        const text=await fn({click,press,check,status});
        result.textContent=title+'通过 '+text;
      }catch(e){result.textContent=title+'失败 '+e.message}
      finally{b.disabled=false}
    };
  };
  add('觐见特写',async({click,status,press})=>{
    if(!status().audience)await press('Digit8');
    const s=await click('inspect-king');
    return s.title+' '+s.speaker+' '+s.speech;
  });
  add('下一位朝臣',async({click})=>(await click('next-guest')).title);
  for(const [i,title] of ['龙王','龟丞相','奉珠使','执扇','虾兵','司乐','蟹将'].entries()){
    add('看'+title,async({click,check,status,press})=>{
      let s=status();
      if(!s.audience)s=await press('Digit8');
      for(let n=0;n<7&&s.guestNumber!==i+1;n++)s=await click('next-guest');
      if(!s.portraitClose)s=await click('inspect-king');
      check(s.guestNumber===i+1&&s.portraitClose&&s.title.includes(title),'近景角色错误');
      return s.title+' · '+s.speaker;
    });
  }
  add('退回龙座',async({press,check,status})=>{
    if(!status().audience)await press('Digit8');
    const s=await press('Escape');
    check(!s.audience&&s.mode==='dive'&&s.palaceLoaded,'含珠殿未恢复');
    return s.palace;
  });
  add('验收觐见',async({click,check,press,status})=>{
    if(status().audience)await press('Escape');
    let s=await press('Digit8');
    check(s.audience==='king'&&s.under&&s.depth>4970&&s.courtCount===7,'未能落在龙王正面');
    const line=s.speech;
    s=await press('KeyE');
    check(s.speech&&line!==s.speech,'没有翻到下一句');
    if(!s.portraitClose)s=await click('inspect-king');
    check(s.portraitClose,'近看无效');
    const names=[s.title],ids=['turtle','lady','fan','shrimp','flute','crab','king'];
    for(const [j,id] of ids.entries()){
      s=j%2?await press('ArrowRight'):await click('next-guest');
      check(s.audience===id&&s.portraitClose&&s.speech,'人物镜头异常 '+id);
      if(id!=='king')names.push(s.title);
    }
    check((await click('prev-guest')).audience==='crab','向前循环异常');
    check((await press('ArrowLeft')).audience==='flute','向前浏览异常');
    s=await press('Escape');
    check(!s.audience&&s.palaceLoaded&&s.mode==='dive','退回含珠殿失败');
    return names.join(' · ')+' · 已返回'+s.palace;
  });
  button.onclick=async()=>{
    const w=frame.contentWindow,d=frame.contentDocument;
    const state=()=>w.villageStatus().water;
    const demand=(ok,msg)=>{if(!ok)throw Error(msg)};
    const act=id=>{
      const el=d.querySelector('#lake-ui [data-command="'+id+'"]');
      demand(el&&!el.hidden,'缺少青潭入口 '+id);el.click();
    };
    const key=(code,down)=>d.querySelector('canvas').dispatchEvent(new w.KeyboardEvent(
      down?'keydown':'keyup',{bubbles:true,cancelable:true,code}
    ));
    const frameStep=async()=>{
      w.wakeFrames(3);
      for(let i=0;i<2;i++)await new Promise(done=>w.requestAnimationFrame(done));
      demand(!w.sceneErrors?.length,'场景错误 '+w.sceneErrors);
    };
    const reports=[];
    async function view(name,mode){
      await frameStep();
      const s=state();
      demand(s.active&&s.under&&s.palaceLoaded&&s.palace===name,'未抵达'+name);
      demand(s.mode===mode&&s.bottom===5000&&s.depth>4970&&s.depth<=s.bottom,'水层或载具错误');
      demand(Math.abs(s.y+s.depth+13.94)<.02&&Number.isFinite(s.x+s.z),'角色坐标错误');
      reports.push(name+' '+mode+' '+s.depth.toFixed(1)+'m');
    }
    button.disabled=true;
    try{
      demand(w.villageStatus&&state().active,'请先打开青潭');
      act('lake');act('dragon-palace');await view('双龙阙','dive');
      demand(w.location.hash==='#dragon-palace','直达路由异常');
      const z=state().z;
      key('KeyW',true);await frameStep();key('KeyW',false);
      demand(state().z<z,'无法朝殿内游动');
      key('Digit7',true);key('Digit7',false);await view('含珠殿','dive');
      act('dragon-palace');await view('龙宫上空','dive');
      for(const mode of ['submarine','dragon-dive']){
        act(mode);act('dragon-palace');await view('双龙阙',mode);
      }
      act('lake');await frameStep();
      demand(!state().palaceLoaded&&!state().under&&state().mode==='lake','返回码头未释放龙宫');
      result.textContent='龙宫通过 · '+reports.join(' · ')+' · 已返回码头';
    }catch(e){result.textContent='龙宫失败 · '+e.message+' · '+reports.join(' · ')}
    finally{key('KeyW',false);button.disabled=false}
  };
};
