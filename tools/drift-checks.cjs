// Local Chrome extension fixture only. Simulate seconds of driving on the
// shared fixed-step model, presenting only the requested final frames.
module.exports=function installDriftChecks(){
  const frame=document.querySelector('iframe'),nav=document.querySelector('nav');
  const result=document.createElement('div');
  result.style.whiteSpace='pre-wrap';
  result.id='drift-results';result.setAttribute('aria-live','polite');document.body.append(result);
  let sequence=0;
  const bind=(label,fn)=>{
    const b=document.createElement('button');b.textContent=label;
    b.onclick=()=>{
      const id=++sequence;
      const w=frame.contentWindow,d=frame.contentDocument;
      const demand=(ok,msg)=>{if(!ok)throw Error(msg)};
      const query=s=>d.querySelector(s),state=()=>w.villageStatus()?.drift;
      const click=id=>{
        const b=query('#hq [data-do="'+id+'"]');
        demand(b,'缺少 '+id);b.click();
      };
      const key=(code,down=true)=>{
        query('#hq').dispatchEvent(new w.KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true,cancelable:true}));
      };
      const touch=(name,id,type)=>{
        query('#hq [data-hold="'+name+'"]').dispatchEvent(new w.PointerEvent(type,{
          pointerId:id,pointerType:'touch',isPrimary:id===10,bubbles:true,cancelable:true
        }));
      };
      const step=n=>w.driftStep(n);
      const summaries=[];
      const snap=(tag)=>{
        const p=state();summaries.push([tag,p?.phase,p?.vehicle,p?.direction,p?.camera,
          +p?.elapsed?.toFixed(2),Math.round(p?.speed),Math.round(p?.distance),Math.round(p?.driftMeters),p?.score,p?.collisions]);
      };
      try{
        demand(w.driftStep&&w.villageStatus,'请载入本地 inspect=1&qa=hydro 夹具');
        if(!state().active){
          const entry=query('#drift-open');
          demand(entry,'找不到赛车入口');entry.click();
        }
        demand(state()?.active&&w.location.hash==='#drift','未进入黄旗尖 '+(state()?.error||''));
        if(state().phase==='race'||state().phase==='count')click('pause');
        if(state().phase!=='garage')click('garage');
        const onPresented=fn({w,d,demand,query,click,state,step,key,touch,snap});
        if(onPresented){
          // Read the mirrors after the scene pass. Reuse only the frames
          // already budgeted by the extension, holding the same physics tick.
          result.textContent=label+'取景中';
          let remaining=6;
          const present=()=>{
            if(sequence!==id)return;
            try{
              demand(!w.sceneErrors?.length,'运行出错 '+JSON.stringify(w.sceneErrors));
              if(!w.resting&&--remaining>0){
                step(0);w.requestAnimationFrame(present);return;
              }
              result.textContent=label+'通过\n'+JSON.stringify(onPresented(state()));
            }catch(e){result.textContent=label+'失败 '+e.message}
          };
          w.requestAnimationFrame(present);
          return;
        }
        demand(!w.sceneErrors?.length,'运行出错 '+JSON.stringify(w.sceneErrors));
        result.textContent=label+'通过\n'+JSON.stringify(summaries);
      }catch(e){
        result.textContent=label+'失败 '+e.message+'\n'+JSON.stringify(summaries)+'\n'+JSON.stringify(w.sceneErrors);
      }finally{w.wakeFrames?.(3)}
    };
    nav.appendChild(b);
  };
  bind('验收漂移',({w,demand,query,click,state,step,key,touch,snap})=>{
    click('solo');
    const cars=query('#hq .hq-cars').children;
    demand(cars.length===5,'必须有五款车');
    for(let i=4;i>=0;i--){
      cars[i].click();
      demand(state().models[i]===state().vehicle&&cars[i].getAttribute('aria-pressed')==='true','选车强制回退');
    }
    query('#hq [data-dir="1"]').click();
    const low=state().altitude;
    demand(state().grade>0&&state().course>14500,'山路长度或坡度异常');
    demand(state().invalidRows===0,'赛道几何基向量不完整');
    query('#hq [data-dir="-1"]').click();
    demand(state().altitude-low>680&&state().grade<0,'正反向未使用同一座山');
    click('start');
    demand(state().phase==='count'&&state().remaining===300,'倒数应独立');
    key('KeyW');step(3);
    demand(state().phase==='race'&&state().remaining===300,'发车时钟错误');
    if(state().camera!=='chase')key('KeyC');
    key('KeyC');demand(state().camera==='cockpit','第一人称切换失败');
    key('KeyC');demand(state().camera==='chase','第三人称切换失败');
    step(2.51);snap('油门');
    demand(state().speed>52&&state().distance>15,'动力不足');
    key('KeyD');key('Space');step(.405);snap('手刹漂移');
    demand(state().drift&&state().angle>12&&state().driftMeters>1.1,'未形成可计分漂移');
    key('KeyD',false);key('Space',false);key('KeyW',false);
    const before=state().elapsed;
    key('Escape');step(3);
    demand(state().phase==='pause'&&state().elapsed===before,'暂停计时异常');
    click('resume');
    key('KeyR');
    demand(state().lateral===0&&state().speed===0,'复位失败');
    touch('gas',10,'pointerdown');touch('left',11,'pointerdown');step(1.39);
    demand(state().controls.left&&state().controls.gas&&state().lateral<0,'未响应多点触控');
    touch('gas',10,'pointerup');touch('left',11,'pointercancel');
    demand(!state().controls.left&&!state().controls.gas,'触控释放错误');
    key('ArrowUp');step(295);snap('临近终点');
    demand(state().phase==='race'&&state().remaining>0&&state().remaining<1,'五分钟提前结束');
    demand(Number.isFinite(state().distance+state().speed+state().lateral)&&Math.abs(state().lateral)<5.2&&
      state().collisions>0&&state().altitude>low,'山路或护栏越界');
    step(1);snap('五分钟');
    demand(state().phase==='finish'&&state().remaining===0&&state().elapsed===300&&state().score>0,'结算不正确');
    click('restart');step(3);
    demand(state().score===0&&state().speed===0&&state().remaining===300,'重赛未清空成绩');
    click('pause');click('garage');
    query('#hq [data-dir="1"]').click();query('#hq [data-car="2"]').click();click('start');
    key('ArrowUp');step(7.3);snap('上山');
    demand(state().vehicle==='BNR32'&&state().direction==='up'&&state().altitude>low+1,'上山未生效');
    click('pause');query('#hq .hq-modal [data-do=exit]').click();
    demand(!state().active&&!query('#hq')&&!query('main').inert&&w.location.hash!=='#drift','未恢复村庄');
  });
  bind('验收五车竞速',({query,demand,click,state,key,step,snap})=>{
    click('sprint');click('chase');
    query('#hq [data-dir="-1"]').click();
    query('#hq [data-car="2"]').click();click('start');
    const before=state();
    demand(before.mode==='sprint'&&before.standings.length===5&&before.standings.every(p=>!p[1]),'发车位差未扣除');
    key('KeyW');step(5.2);snap('同场发车');
    demand(state().standings.every(p=>p[1]>0)&&state().speed>30,'未同步起跑');
    key('KeyW',false);click('pause');
    const frozen=JSON.stringify(state().standings);
    step(5);demand(JSON.stringify(state().standings)===frozen,'暂停未冻结全场');
    click('resume');click('camera');step(.2);
    demand(state().camera==='cockpit','座舱切换失败');
    key('KeyW');step(298);key('KeyW',false);snap('五分钟');
    const end=state(),rows=end.standings;
    demand(end.elapsed===300&&end.phase==='finish'&&rows.every((p,i)=>Number.isFinite(p[1])&&(!i||p[1]<=rows[i-1][1])),'结算里程异常');
    demand(end.rank===rows.findIndex(p=>p[0]==='player')+1&&query('#hq .hq-order').children.length===5,'名次异常');
    click('restart');step(1);
    demand(state().standings.every(p=>!p[1])&&state().phase==='count','重赛未复位');
    click('pause');click('garage');click('solo');click('start');step(3.1);
    demand(!state().standings&&state().mode==='solo','单人模式残留对手');
    click('pause');click('garage');click('sprint');click('chase');click('start');
  });
  bind('黄旗尖车库',({state,query,snap})=>{
    query('#hq [data-dir="1"]').click();query('#hq [data-car="0"]').click();snap(state().phase);
  });
  for(const [label,first] of [['黄旗尖追车',false],['黄旗尖驾驶舱',true]]){
    bind(label,({query,click,state,key,step,snap})=>{
      query('#hq [data-dir="-1"]').click();query('#hq [data-car="1"]').click();
      click('start');if((state().camera==='cockpit')!==first)key('KeyC');
      key('KeyW');step(5.3);key('KeyA');key('Space');step(.38);snap('起漂');
      key('KeyW',false);key('KeyA',false);key('Space',false);
    });
  }
  // Locate the first downhill switchback by its actual HUD, including
  // direction and advisory speed. Never move the vehicle by writing a pose.
  for(const cue of ['直道','入弯','出弯','漂移','复位','追车']){
    bind('镜面'+cue,({query,click,state,key,step,demand})=>{
      query('#hq [data-dir="-1"]').click();query('#hq [data-car="1"]').click();
      click('start');if(state().camera!=='cockpit')key('KeyC');
      const caption=query('#hq .hq-caption strong'),distance=query('#hq .hq-caption small');
      key('KeyW');
      try{
        if(cue==='入弯'||cue==='出弯'){
          let p=step(4.42),entered=false,reached=false;
          for(let i=0;i<240&&p.phase==='race';i++){
            const hairpin=caption.textContent.includes('发卡弯');
            const inside=hairpin&&distance.textContent.startsWith('弯中');
            const marker=Number(/^([0-9]+) m/.exec(distance.textContent)?.[1]);
            if(cue==='入弯'?hairpin&&(inside||marker<=18):entered&&!hairpin){
              reached=true;break;
            }
            entered=entered||inside;
            const gas=p.speed<38,brake=p.speed>48;
            if(p.controls.gas!==gas)key('KeyW',gas);
            if(p.controls.brake!==brake)key('KeyS',brake);
            p=step(.5);
          }
          demand(reached,'没有抵达首个发卡弯'+cue+'机位');
        }else if(cue==='直道'){
          // The start arch is 12 m past the line. Leave space for the
          // horizontal beam to enter the narrow mirror's vertical field.
          const p=step(6.18);
          demand(p.distance>37&&p.distance<64,'没有抵达拱门后方机位');
        }else{
          step(5.3);key('KeyA');key('Space');
          const p=step(.38);
          demand(p.drift&&Math.abs(p.angle)>12,'没有形成手刹侧滑');
          if(cue==='复位')key('KeyR');
          if(cue==='追车')key('KeyC');
        }
      }finally{
        for(const code of ['KeyA','Space','KeyW','KeyS'])key(code,false);
      }
      return p=>{
        demand(p.phase==='race'&&p.vehicle==='FD3S'&&p.direction==='down','赛车状态不符');
        demand(p.camera===(cue==='追车'?'chase':'cockpit'),'视角不符');
        if(cue==='复位')demand(!p.speed&&!p.lateral&&!p.angle,'复位异常');
        return {camera:p.camera,distance:+p.distance.toFixed(2),angle:+p.angle.toFixed(2),
          speed:+p.speed.toFixed(1),sign:caption.textContent+' '+distance.textContent,
          mirrors:p.mirrors??null};
      };
    });
  }
};
