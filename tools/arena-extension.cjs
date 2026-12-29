// Loopback-only browser test page. No browser launcher, OS input, or real
// pointer lock. Open the printed URL using the browser extension.
const fs=require('node:fs');
const http=require('node:http');
const crypto=require('node:crypto');
const replay=require('./arena-input-replay.cjs');
const recorder=require('./arena-recorder.cjs');
const baseline=process.argv.find(arg=>/^--compare=[a-f0-9]{12}$/.test(arg))?.slice(10)||'74e1afa6bdde';
const previous='checks/'+baseline+'.html';
const candidate=process.argv.includes('--preview')?'checks/world-preview.html':'index.html';

function instruments(){
  let locked=null,requests=0,draws=0;
  const changed=()=>queueMicrotask(()=>document.dispatchEvent(new Event('pointerlockchange')));
  Object.defineProperty(document,'pointerLockElement',{get:()=>locked});
  HTMLCanvasElement.prototype.requestPointerLock=function(){
    requests++;
    if(location.search.includes('deny=1'))return Promise.reject(new Error('Test refusal'));
    locked=this;changed();return Promise.resolve();
  };
  document.exitPointerLock=()=>{locked=null;changed()};
  // The test page can exercise audio suspension without playing anything.
  const connect=AudioNode.prototype.connect;
  AudioNode.prototype.connect=function(target,...rest){
    if(target===this.context.destination){
      const silent=this.context.createGain();
      silent.gain.value=0;
      connect.call(silent,target);
      return connect.call(this,silent,...rest);
    }
    return connect.call(this,target,...rest);
  };
  const gl=WebGL2RenderingContext.prototype;
  for(const key of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
    const draw=gl[key];
    const indexed=key.includes('Elements'),instanced=key.includes('Instanced');
    gl[key]=function(){
      draws++;
      if(window.arenaRecorder)window.arenaRecorder.draw(arguments[indexed?1:2]*(instanced?arguments[indexed?4:3]:1)/3);
      return draw.apply(this,arguments);
    };
  }
  window.measure=()=>{
    const s=window.villageStatus?.();
    if(!s)return '加载场景中';
    const g=s.gear,d=s.duel,t=d.mode||(!d.active?'村庄':g.open?'装备':'对战');
    return [t,d.view,g.kind,g.aiming?'开镜':'未瞄准',locked?'模拟锁定':'已释放',
      '请求 '+requests,'方向 '+s.viewYaw.toFixed(5)+' / '+s.pitch.toFixed(5),'视野 '+s.fov.toFixed(4),
      '生命 '+d.hp,'射击 '+g.fired,'时钟 '+s.time.toFixed(2),'绘制 '+draws,'音频 '+(s.sound.context||'未启动')].join('　');
  };
  window.testRound=async(mode='burst')=>{
    const status=()=>window.villageStatus();
    const until=async fn=>{
      const start=performance.now();
      while(!fn()){
        if(performance.now()-start>24000)throw Error('等待超时 '+window.measure());
        await new Promise(requestAnimationFrame);
      }
    };
    const c=document.querySelector('canvas');
    if(!status().duel.active)throw Error('请先进入演武场');
    if(!status().duel.mode)document.querySelector('#arena-pause').click();
    document.querySelector('#arena-ready').click();
    if(!locked)c.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,code:'KeyP',key:'p'}));
    await until(()=>locked&&status().duel.fire>0);
    const button=down=>c.dispatchEvent(new MouseEvent(down?'mousedown':'mouseup',{bubbles:true,button:0,buttons:down?1:0}));
    button(true);
    try {
      await until(()=>status().gear.repeating&&status().fov<39);
      if(mode==='turn'||mode==='single'){
        // The first trigger pull may still be queued while the stock rises.
        // Wait for it before measuring a turn with no shots.
        await until(()=>!status().gear.pending);
        button(false);
        // Frame 19 can arrive before the warm-up round has cooled down
        // on a high-refresh screen. Start single shots with a free trigger.
        if(mode==='single')await until(()=>!status().gear.cooldown);
      }
      window.arenaRecorder?.reset();
      const r=await replay(mode);
      const reversals=mode==='burst'?2:8;
      if(r.actions.filter(x=>x.code==='KeyV').map(x=>x.view).join()!=='third,first,third'||!r.redShots||
        (mode==='turn'?r.shots!==0:mode==='single'?r.shots!==6:r.shots<=3)||r.travel<=1||r.turn<=10||
        Math.abs(r.yawChange-reversals*Math.PI)>.01)throw Error('转向或连射校验失败 '+JSON.stringify([r.turn,r.shots,r.redShots,r.yawChange]));
      if(window.arenaRecorder)r.profile=window.arenaRecorder.result();
      r.opponents=status().duel.total;
      r.buffer=[c.width,c.height];
      return r;
    } finally {
      button(false);
      document.querySelector('#arena-pause').click();
    }
  };
}

function testPage(){
  const frame=document.querySelector('iframe'),buttons=document.querySelectorAll('header button');
  const fit=()=>{
    const k=Math.min((innerHeight-frame.offsetTop)/768,innerWidth/1366);
    frame.style.transform='scale('+k+')';
  };
  addEventListener('resize',fit);
  fit();
  let running=false;
  setInterval(()=>{
    if(!running){
      document.querySelector('output').textContent=frame.contentWindow.measure?.()||'加载中';
      for(const button of buttons)button.disabled=!frame.contentWindow.villageStatus;
    }
  },300);
  for(const button of buttons)button.onclick=async()=>{
    running=true;for(const b of buttons)b.disabled=true;
    const mode=button.dataset.mode,all=[];
    const out=document.querySelector('pre');
    out.textContent='';
    try {
      for(let i=0;i<3;i++){
        document.querySelector('output').textContent='第 '+(i+1)+' 轮交火，采样 180 帧';
        const r=await frame.contentWindow.testRound(mode);
        all.push(r);
        out.textContent+=JSON.stringify({fps:+r.fps.toFixed(2),p95:+r.p95.toFixed(2),max:+r.max.toFixed(2),
          shots:r.shots,redShots:r.redShots,travel:+r.travel.toFixed(3),switchMs:r.actions.map(x=>+x.ms.toFixed(2)),
          ...r.profile?.summary})+'\n';
        fit();
      }
      if(all[0].profile){
        const body=JSON.stringify({version:document.querySelector('header').dataset.version,mode,all});
        const response=await fetch('/metrics',{method:'POST',headers:{'Content-Type':'application/json'},body});
        if(!response.ok)throw Error('记录失败');
        out.textContent+=await response.text()+' ';
      }
      out.textContent+='三轮完成';
    } catch(e){out.textContent+='失败 '+e.message}
    finally{running=false;for(const b of buttons)b.disabled=false;fit()}
  };
}

// Attribute CPU work inside this local page only. The counters around GL
// submissions, not these markers, delimit the frames used for FPS.
function markFrame(html, stages) {
  const at=html.indexOf('.beforeCamera(');
  const start=html.lastIndexOf('.paused)return;',at)+'.paused)return;'.length;
  const end=html.indexOf('=requestAnimationFrame(',at);
  if(at<0||at-start>750||start>=at||end-at>4000||end<=at)return html;
  const step=html.slice(start,end);
  const close=step.lastIndexOf('}');
  if(close<0)return html;
  let code=step.slice(0,close);
  if(stages){
    const marks=[
      [/\.updateProjectionMatrix\(\)/,'move'],
      [/,([\w$]+)\.update\([\w$]+,[\w$]+\),[\w$]+\?\.\([\w$]+,[\w$]+\)/,'world'],
      [/classList\.contains\("clean"\)\)/,'arena'],
      [/\.step\([\w$]+\),(?=[\w$]+\()/,'gear']
    ];
    for(const [pattern,label] of marks){
      code=code.replace(pattern,x=>x+(x.endsWith(',')?'':',')+'window.arenaRecorder.at("'+label+'")'+(x.endsWith(',')?',':''));
    }
  }
  return html.slice(0,start)+'window.arenaRecorder.at();'+code+';window.arenaRecorder.at("cpu");'+step.slice(close)+html.slice(end);
}

const server=http.createServer((req,res)=>{
  const {pathname,searchParams}=new URL(req.url,'http://localhost');
  if(pathname==='/'&&['snow-motion','snow-route'].includes(searchParams.get('world'))){
    res.setHeader('Content-Type','text/html;charset=utf-8');
    res.setHeader('Cache-Control','no-store');
    try{
      delete require.cache[require.resolve('./snow-panel.cjs')];
      res.end(require('./snow-panel.cjs').bench(searchParams.get('world').slice(5)));
    }catch(error){res.statusCode=500;res.end('<pre>'+String(error).replaceAll('<','&lt;')+'</pre>')}
    return;
  }
  if(pathname==='/metrics'&&req.method==='POST'&&req.headers.origin==='http://127.0.0.1:'+server.address().port&&
    req.headers['content-type']==='application/json'&&Number(req.headers['content-length'])<900000){
    let data='';
    req.on('data',part=>{data+=part});
    req.on('end',()=>{
      try{
        const {version,mode,all}=JSON.parse(data);
        if(!/^[a-f0-9]{12}$/.test(version)||!['turn','burst','rapid','single','proof'].includes(mode)||(mode!=='proof'&&all.length!==3))throw Error();
        const path='checks/arena/frames-'+version;
        fs.mkdirSync(path,{recursive:true});
        const name=mode+'-'+Date.now()+'.json';
        fs.writeFileSync(path+'/'+name,data,{flag:'wx'});
        res.end(name);
      }catch(e){res.writeHead(400);res.end()}
    });
    return;
  }
  const ref=searchParams.get('old')==='1';
  const proof=searchParams.has('proof');
  if(proof)delete require.cache[require.resolve('./arena-proof.cjs')];
  const detail=searchParams.has('profile');
  const inventory=searchParams.has('inventory');
  const n=searchParams.get('n')==='16'?16:searchParams.get('n')==='8'?8:12;
  const file=ref?previous:candidate;
  if(!['/','/scene'].includes(pathname)||!fs.existsSync(file)){res.writeHead(404);res.end();return}
  let scene=fs.readFileSync(file,'utf8');
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type','text/html; charset=utf-8');
  if(pathname==='/scene'){
    if(searchParams.has('rideProof')&&!ref&&searchParams.has('world')){
      delete require.cache[require.resolve('./ride-proof.cjs')];
      scene=require('./ride-proof.cjs')(scene);
    }
    if(searchParams.has('world')){
      delete require.cache[require.resolve('./world-panel.cjs')];
      const {observe}=require('./world-panel.cjs');
      scene=scene.replace('</head>',()=>'<script>('+observe+')()</script></head>');
    }
    if(proof && !ref)scene=require('./arena-proof.cjs').captureMeshes(scene);
    if(detail)scene=markFrame(scene, inventory);
    // Optional local attribution of triangle counts, outside the timed comparison.
    if(inventory&&detail){
      scene=scene.replace(/this\.renderBufferDirect=function\([^)]+\)\{/,s=>s+
        'window.arenaRecorder.object(arguments[4],arguments[3]);');
      scene=scene.replace(/([\w$]+)\.skeleton\.update\(\),([\w$]+)\.raycast\(([\w$]+),([\w$]+)\)/,
        '$1.skeleton.update(),window.arenaRecorder.ray($2,$3,$4)');
    }
    res.setHeader('Content-Security-Policy','sandbox allow-scripts allow-same-origin');
    const compare=proof?'('+require('./arena-proof.cjs').controls+')();':'';
    res.end(scene.replace('</head>',()=>'<script>'+replay+';'+(detail?'('+recorder+')();':'')+'('+instruments+')();'+compare+'</script></head>'));
    return;
  }
  const id=crypto.createHash('sha256').update(scene).digest('hex').slice(0,12);
  if(searchParams.has('world')){
    delete require.cache[require.resolve('./world-panel.cjs')];
    res.end(require('./world-panel.cjs').panel(id,searchParams));return;
  }
  if(proof){res.end(require('./arena-proof.cjs').page(id,baseline));return}
  const view=searchParams.get('roof')==='1'?'roof':n===8?'arena':'arena-'+n;
  const flags=detail?'&profile=1':'';
  const params='inspect=1&cloudSeed=237&old='+Number(ref)+'&deny='+Number(searchParams.get('deny')==='1')+flags+(inventory?'&inventory=1':'')+
    (searchParams.has('hour')?'&hour='+Number(searchParams.get('hour')):'');
  res.end('<!doctype html><meta charset="utf-8"><title>演武场浏览器测试</title>'+
    '<style>body{color:#eee;background:#132521;font:13px system-ui;margin:0;overflow:hidden}header{padding:8px}output{display:block;margin-top:5px}pre{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}iframe{border:0;transform-origin:top left}a{color:#daf1df}</style>'+
    '<header data-version="'+id+'">隔离测试 · '+id+' · 1366 × 768　<button data-mode="burst" disabled>测三轮交火</button>　'+
    (detail?'<button data-mode="turn" disabled>只转身</button> <button data-mode="rapid" disabled>转身连射</button> <button data-mode="single" disabled>六发点射</button>　<a href="/?profile=1&inventory=1&old='+Number(ref)+'">几何统计</a>　':'<a href="/?profile=1">逐帧诊断</a>　')+
    '<a href="/?n='+n+flags+'">当前版本</a>　<a href="/?old=1&n='+n+flags+'">上个版本</a>　<a href="/?deny=1">拒绝锁定</a>　<a href="/?roof=1">屋顶入口</a>　'+
    [8,12,16].map(v=>'<a href="/?n='+v+'&old='+Number(ref)+flags+'">'+v+'人场</a>').join('　')+
    '　<a href="/?proof=1">核对画面和弹道</a><output>加载中</output><pre></pre></header>'+
    '<iframe title="观山村" width="1366" height="768" sandbox="allow-scripts allow-same-origin" src="/scene?'+params+'#'+view+'"></iframe>'+
    '<script>('+testPage+')()</script>');
});
server.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/'));
