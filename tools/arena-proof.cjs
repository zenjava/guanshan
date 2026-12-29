// Local extension fixture only. Compare two builds with the same simulated
// clock and inputs. Readback serializes the GPU. NEVER use this run for FPS.
function captureMeshes(html) {
  // Capture the existing native mesh and its query view in the local copy.
  // The production page has no hooks or extra raycasts.
  return html.replace(/\.raycast\.call\([\w$]+,[\w$]+,[\w$]+\)\)\},[\w$]+\.set\(([\w$]+),([\w$]+)\)/,
    '$&,window.pairedTargets.push([$1,$2])')
    .replace(/([\w$]+)\.skeleton\.update\(\),([\w$]+)\.raycast\(([\w$]+),([\w$]+)\)/,
      '$1.skeleton.update(),window.exampleRay=$3.ray,$2.raycast($3,$4)');
}
function controls() {
  const nativeFrame = window.requestAnimationFrame.bind(window);
  const callbacks = new Map(), hits = [];
  const interrupts=[];
  for(const type of ['blur','focus','pagehide','pointerlockchange','visibilitychange','keydown']){
    (type==='pointerlockchange'||type==='visibilitychange'?document:window).addEventListener(type,e=>{
      if(type==='keydown'&&e.code!=='Escape')return;
      interrupts.push([type,performance.now(),document.visibilityState,document.hasFocus(),!!document.pointerLockElement]);
    });
  }
  window.pairedTargets=[];
  const coverage={rays:0,close:0,distant:0,hit:0,miss:0,different:0};
  function checkContacts(step){
    if(!window.pairedTargets.length||!window.exampleRay)return;
    for (const [model,probe] of window.pairedTargets) {
      const ray=window.exampleRay.clone(),geometry=model.geometry;
      const point=ray.origin.clone(), v=point.clone(), index=geometry.index;
      // Aim from different sides through known triangle centroids. Check
      // short segments that stop before the surface as well as full rays.
      for(let j=0;j<8;j++){
        const face=(step*887+j*1709)%(index.count/3);
        point.set(0,0,0);
        for(let k=0;k<3;k++)point.add(model.getVertexPosition(index.getX(face*3+k),v));
        point.multiplyScalar(1/3).applyMatrix4(model.matrixWorld);
        ray.direction.set(Math.sin(step+j),.32*Math.cos(j),Math.cos(step+j)).normalize();
        ray.origin.copy(point).addScaledVector(ray.direction,-2);
        const query={ray,near:0,far:j===0?.6:j===1?1.999:5};
        const a=[],b=[];
        model.raycast(query,a);
        probe.raycast(query,b);
        coverage.rays++;
        coverage[geometry.groups.length?'close':'distant']++;
        coverage[a.length?'hit':'miss']++;
        if(a.length!==b.length||a.some((h,i)=>h.distance!==b[i].distance||h.faceIndex!==b[i].faceIndex||
          !h.point.equals(b[i].point)))coverage.different++;
      }
    }
  }
  let id = 0, clock = 1000, seed = 237;
  Object.defineProperty(performance, 'now', {value: () => clock});
  Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  window.requestAnimationFrame = cb => { callbacks.set(++id, cb); return id };
  window.cancelAnimationFrame = n => callbacks.delete(n);
  addEventListener('guanshan-impact', e => hits.push(e.detail));

  window.proof = async function(progress,inspect) {
    // Compare identical physical input gain against builds predating the
    // sensitivity slider. Its default, separately checked, is now 60%.
    const gain = document.querySelector('#arena-sensitivity');
    if (gain) {
      gain.value = '100';
      gain.dispatchEvent(new Event('input', {bubbles:true}));
    }
    const canvas = document.querySelector('canvas'), gl = canvas.getContext('webgl2');
    const key = (code,on) => canvas.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{
      code, key:code==='Escape'?'Escape':code.slice(-1).toLowerCase(), bubbles:true,cancelable:true
    }));
    const tap = code => {key(code, true); key(code, false)};
    const trigger = down => canvas.dispatchEvent(new MouseEvent(down?'mousedown':'mouseup',
      {bubbles:true,button:0,buttons:down?1:0}));
    const status = () => window.villageStatus();
    const aim = s => JSON.stringify([s.duel.view,s.viewYaw,s.pitch,s.fov,s.eye,s.character]);
    const send = (x,y) => canvas.dispatchEvent(new MouseEvent('mousemove',{
      movementX:x,movementY:y,buttons:1,bubbles:true,cancelable:true
    }));
    const screen = [canvas.width, canvas.height], pixel = new Uint8Array(4);
    const rgba = new Uint8Array(screen[0]*screen[1]*4);
    const recording = [], views = [], images = [];
    const targets = new Set([1, 90, 176, 189, 195, 212, 213, 224, 235, 236, 246, 259, 277, 278, 280, 302, 318, 337, 354, 360]);
    let previousX=0, previousY=0;
    if (!status().duel.active) throw Error('未进入演武场');
    // Let iframe navigation, focus and initial layout settle before the
    // first simulated input. The game clock stays stopped during this.
    await new Promise(nativeFrame);
    await new Promise(nativeFrame);
    if (status().duel.mode==='pause') document.getElementById('arena-resume').click();
    if (!document.pointerLockElement) tap('KeyP');
    for(let i=1;i<=480;i++){
      await new Promise(nativeFrame);
      if (i===177 || i===280) trigger(true);
      if (i===196) key('KeyD',true);
      if (i===238) { key('KeyD',false); key('KeyA',true) }
      if (i===268) key('KeyA',false);
      if (i===361) { trigger(false);tap('Digit4');tap('KeyC') }
      if (i===382||i===458) { trigger(true);trigger(false) }
      if (i===409||i===448) tap('KeyR');
      if (i===419) tap('KeyZ');
      if (i===469) tap('KeyV');
      if (i===212 || i===235 || i===259 || i===302 || i===318 || i===337) tap('KeyR');
      if (i===224 || i===278 || i===354) tap('KeyV');
      if (i>=196) {
        const x=Math.round(520*Math.sin((i-196)*Math.PI/45));
        const y=Math.round(26*Math.sin((i-196)*Math.PI/30));
        send(x-previousX,y-previousY); previousX=x; previousY=y;
      }
      if (i===275) {
        const s=status();
        tap('Escape');
        await new Promise(nativeFrame);
        if (status().duel.mode!=='pause'||document.pointerLockElement||callbacks.size||status().time!==s.time)
          throw Error('暂停期间仍有输入、时钟或动画');
        trigger(false);
        document.getElementById('arena-resume').click();
        // Scripted clicks have no user activation. Take the game's explicit
        // P fallback here. Test the trusted click separately in the extension.
        if (status().gear.waitingForMouse && !document.pointerLockElement) tap('KeyP');
        await new Promise(nativeFrame);
        if (status().duel.mode||!document.pointerLockElement||aim(s)!==aim(status())||callbacks.size!==1)
          throw Error('恢复异常 '+JSON.stringify([status().duel.mode,!!document.pointerLockElement,aim(s)===aim(status()),callbacks.size]));
      }
      if (callbacks.size!==1) throw Error('动画回调异常 '+i+' / '+callbacks.size+' '+status().duel.mode+' '+document.visibilityState+' '+JSON.stringify(interrupts.slice(-6)));
      const next=Array.from(callbacks.values());
      callbacks.clear();
      clock=1000+i*1000/60;
      for(const cb of next) cb(clock);
      if(!callbacks.size||gl.isContextLost())throw Error('未完成渲染 '+i);
      const capture=targets.has(i)||i%6===0;
      const bytes=capture?rgba:pixel;
      gl.readPixels(0,0,capture?screen[0]:1,capture?screen[1]:1,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
      const s=status();
      const {duel, gear, eye, viewYaw, pitch, character, fov, speed, heading, stance, time, shadows}=s;
      if (!duel.active||duel.mode||!gear.mouseLook)throw Error('中断 '+i);
      recording.push(JSON.stringify({duel,gear,eye,viewYaw,pitch,character,fov,speed,heading,stance,time,shadows}));
      if (capture){
        if(inspect&&[1,126,195,224,282,420,480].includes(i))inspect(i,screen,bytes);
        if(!bytes.some((v,j)=>j%4!==3&&v!==0))throw Error('空白画面 '+i);
        const hash=await crypto.subtle.digest('SHA-256',bytes);
        images.push({frame:i, data:Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')});
        views.push([i,duel.view,+viewYaw.toFixed(3),+pitch.toFixed(3),gear.fired,duel.hp,gear.kind,stance,+fov.toFixed(2)]);
      }
      if(i===212||i===325||i===459)checkContacts(i);
      if (i%30===0) progress(i);
    }
    trigger(false);
    const last=status();
    tap('Escape');
    if (!last.gear.fired||!last.duel.fire||!hits.length) throw Error('未完成交火');
    return {screen,recording,images,views,hits,coverage,shots:last.gear.fired,red:last.duel.fire,hp:last.duel.hp};
  };
}

async function verify() {
  const button=document.querySelector('button'), iframe=document.querySelector('iframe');
  const out=document.querySelector('pre'), info=document.querySelector('output');
  const raw=new Map(),samples=[];
  const inspect=(old,i,[w,h],bytes)=>{
    if(old){raw.set(i,bytes.slice());return}
    const saved=raw.get(i);
    let count=0,maximum=0,total=0,left=w,top=h,right=0,bottom=0,big=0;
    for(let j=0;j<bytes.length;j+=4){
      const d=Math.max(Math.abs(saved[j]-bytes[j]),Math.abs(saved[j+1]-bytes[j+1]),Math.abs(saved[j+2]-bytes[j+2]));
      if(!d)continue;
      const x=(j/4)%w,y=h-1-Math.floor(j/4/w);
      count++;maximum=Math.max(maximum,d);total+=d;big+=d>2;
      left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);
    }
    samples.push({i,count,maximum,big,total,rect:count?[left,top,right,bottom]:[]});
    if(big&&!document.querySelector('figure')){
      const figure=document.createElement('figure');
      figure.textContent='第 '+i+' 帧的差异区域。左为原图，右为当前图。';
      figure.append(document.createElement('br'));
      const x=Math.max(0,left-36),y=Math.max(top-36,0),width=Math.min(w,right+37)-x,height=Math.min(h,bottom+37)-y;
      for(const src of [saved,bytes]){
        const canvas=document.createElement('canvas');
        canvas.width=width;canvas.height=height;
        canvas.style.cssText='max-width:45vw;max-height:39vh;object-fit:contain;margin:4px';
        const c=canvas.getContext('2d'),im=c.createImageData(width,height);
        for(let row=0;row<height;row++){
          const index=((h-1-y-row)*w+x)*4;
          im.data.set(src.subarray(index,index+width*4),row*width*4);
        }
        c.putImageData(im,0,0);
        figure.append(canvas);
      }
      out.after(figure);
    }
    raw.delete(i);
  };
  const load=async old=>{
    const name=old?'上个版本':'当前版本';
    info.textContent='正在加载'+name;
    const loaded=new Promise(resolve=>iframe.onload=resolve);
    iframe.src='/scene?inspect=1&cloudSeed=237&proof=1&old='+Number(old)+'#arena-12';
    await loaded;
    const w=iframe.contentWindow, start=performance.now();
    while(!w.villageStatus?.()?.duel.active){
      if(performance.now()-start>30000)throw Error('场景未就绪');
      await new Promise(requestAnimationFrame);
    }
    const r=await w.proof(n=>info.textContent=name+' '+n+' / 480 帧',(...args)=>inspect(old,...args));
    out.textContent+=name+' · '+r.shots+' 次射击 · '+r.hits.filter(h=>h.hit).length+' 次命中 · 对手 '+r.red+' 次射击 · 生命 '+r.hp+'\n';
    return r;
  };
  button.disabled=true;
  document.querySelector('figure')?.remove();
  out.textContent='';
  try{
    const a=await load(true),b=await load(false);
    let mismatch=0,first,keys,priorMismatch=0;
    // Retain the strict recording and pixel comparisons. Additionally
    // distinguish newly reported fields from a change in a previous value.
    const added=new Set(),changedFields=new Set();
    function compareOld(a,b,key){
      if(a===b)return true;
      if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b)){
        changedFields.add(key);return false;
      }
      let equal=true;
      if(Array.isArray(a)&&a.length!==b.length){changedFields.add(key+'.length');equal=false}
      for(const name of Object.keys(a)){
        if(!compareOld(a[name],b[name],key?key+'.'+name:name))equal=false;
      }
      for(const name of Object.keys(b))if(!(name in a))added.add(key+'.'+name);
      return equal;
    }
    for(let i=0;i<a.recording.length;i++){
      if(a.recording[i]!==b.recording[i]){
        if(!compareOld(JSON.parse(a.recording[i]),JSON.parse(b.recording[i]),''))priorMismatch++;
        mismatch++;
        if(!first){
          first=i+1;
          const x=JSON.parse(a.recording[i]),y=JSON.parse(b.recording[i]);
          keys=Object.keys(x).filter(k=>JSON.stringify(x[k])!==JSON.stringify(y[k]));
        }
      }
    }
    const pixels=[];
    for(let i=0;i<a.images.length;i++){
      const {frame,data:x}=a.images[i],y=b.images[i].data;
      if(a.screen.join()!==b.screen.join())throw Error('渲染尺寸变化');
      pixels.push({frame,old:x,current:y});
    }
    const hits=JSON.stringify(a.hits)===JSON.stringify(b.hits);
    const data={version:button.dataset.version,baseline:button.dataset.baseline,mode:'proof',
      screens:[a.screen,b.screen],frames:a.recording.length,mismatch,first,keys,pixels,hits,samples,
      priorMismatch,added:[...added],changed:[...changedFields],
      oldHits:a.hits,newHits:b.hits,views:b.views,shots:b.shots,red:b.red,hp:b.hp,coverage:b.coverage};
    const res=await fetch('/metrics',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    if(!res.ok)throw Error('保存记录失败');
    const different=pixels.filter(p=>p.old!==p.current);
    out.textContent+=await res.text()+' · '+b.screen.join(' × ')+' · 状态差异 '+mismatch+' / '+a.recording.length+
      (first?' 从第 '+first+' 帧开始 '+keys:'')+' · 旧字段差异 '+priorMismatch+' · 弹道一致 '+hits+' · 画面差异 '+different.length+' / '+pixels.length+
      (different.length?' '+different.map(p=>p.frame).join(','):'')+' · 近远网格 '+JSON.stringify(b.coverage);
    if(different.length)out.textContent+='\n抽样 '+JSON.stringify(samples);
    const {close,distant,hit,miss,different:changed}=b.coverage;
    info.textContent=!close||!distant||!hit||!miss?'失败 未覆盖网格':mismatch||!hits||different.length||changed?'发现差异':'核对通过';
  }catch(e){info.textContent='失败 '+e.message}
  finally{button.disabled=false}
}
function page(id,baseline) {
  return '<!doctype html><meta charset="utf-8"><title>新旧版本核对</title>'+
    '<style>body{background:#12281f;color:white;font:14px system-ui;overflow:hidden}pre{white-space:pre-wrap}iframe{border:0;transform:scale(.7);transform-origin:top left}a{color:#ddf7dd}</style>'+
    '<header>隔离核对 · '+baseline+' → '+id+'　<button data-version="'+id+'" data-baseline="'+baseline+'">核对画面和弹道</button>　<a href="/?profile=1">返回帧率测试</a>　<output>待核对</output><pre></pre></header>'+
    '<iframe title="观山村" width="1366" height="768" sandbox="allow-scripts allow-same-origin"></iframe>'+
    '<script>document.querySelector("button").onclick='+verify+'</script>';
}
module.exports={page,controls,captureMeshes};
