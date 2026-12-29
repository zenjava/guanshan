// One identical frame trace for both the CLI runner and the browser-only test page.
module.exports = async function replay(mode='burst'){
  const c=document.querySelector('canvas');
  const key=(code,on)=>c.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{
    code,key:code.slice(-1).toLowerCase(),bubbles:true,cancelable:true
  }));
  const tap=code=>{key(code,true);key(code,false)};
  // A browser refresh without a game draw must never count as a fast frame.
  const raf=()=>window.arenaRecorder?.rendered()||new Promise(requestAnimationFrame);
  const frames=180,ts=[],actions=[];
  const observer=window.arenaRecorder, rapid=mode!=='burst';
  const held=mode==='burst'||mode==='rapid';
  let strafe='',last=villageStatus(),travel=0,turn=0;
  const start=last;
  let prevX=0,prevY=0;
  await raf();
  ts.push(performance.now());
  for(let i=1;i<=frames;i++) {
    const action=i%45===0&&i<frames?'KeyV':i%(rapid?20:60)===0&&i<frames?'KeyR':'';
    observer?.begin(i,action);
    if(i%30===1){
      if(strafe)key(strafe,false);
      strafe=strafe==='KeyD'?'KeyA':'KeyD';
      key(strafe,true);
    }
    // Horizontal camera travel is 520 CSS pixels either side of centre.
    const x=Math.round(520*Math.sin(i*Math.PI/45)), y=Math.round(26*Math.sin(i*Math.PI/30));
    c.dispatchEvent(new MouseEvent('mousemove',{
      movementX:x-prevX,movementY:y-prevY,buttons:1,bubbles:true,cancelable:true
    }));
    prevX=x;prevY=y;
    if(action)tap(action);
    if(mode==='single'&&i%30===19){
      for(const type of ['mousedown','mouseup'])c.dispatchEvent(new MouseEvent(type,{
        button:0,buttons:type==='mousedown'?1:0,bubbles:true,cancelable:true
      }));
    }
    await raf();
    ts.push(performance.now());
    observer?.end(ts[i]-ts[i-1]);
    if(i%5===0){
      const s=villageStatus();
      if(!s.duel.active||s.duel.mode||!s.gear.mouseLook||s.gear.repeating!==held||!s.gear.aiming)
        throw Error('Interrupted at '+i+' '+JSON.stringify([s.duel.mode,s.gear.kind,s.gear.ammo]));
      if(s.gear.ammo.rifle<9)tap('KeyT');
      travel+=Math.hypot(s.character.x-last.character.x,s.character.z-last.character.z);
      turn+=Math.abs(s.viewYaw-last.viewYaw);
      if(action)actions.push({frame:i,code:action,view:s.duel.view,ms:ts[i]-ts[i-1]});
      last=s;
    }
  }
  key(strafe,false);
  const times=ts.slice(1).map((t,i)=>t-ts[i]).sort((a,b)=>a-b);
  return {frames,fps:frames*1000/(ts[frames]-ts[0]),p95:times[Math.floor(frames*.95)],
    max:times.at(-1),travel,turn,shots:last.gear.fired-start.gear.fired,
    actions,hp:last.duel.hp,startedAt:start.duel.age,redStart:start.duel.fire,
    redShots:last.duel.fire-start.duel.fire,yawChange:last.viewYaw-start.viewYaw};
};
