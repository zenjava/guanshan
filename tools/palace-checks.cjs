// Local Chrome extension fixture. Exercise the real lake controls without
// requiring a multi-minute live dive or changing a character's save data.
module.exports=function installPalaceChecks(){
  const frame=document.querySelector('iframe'),nav=document.querySelector('nav');
  const result=document.createElement('div'),button=document.createElement('button');
  result.id='palace-results';result.setAttribute('aria-live','polite');
  document.body.append(result);button.textContent='验收龙宫';nav.append(button);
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
