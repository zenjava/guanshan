// Local extension QA. Serve only the bundled viewer, the test suite and a
// single budgeted tab. Browser input remains within the fixture.
const fs=require('node:fs'),http=require('node:http'),{observe}=require('./world-panel.cjs');
function panel(){
  const frame=document.querySelector('iframe'), w=frame.contentWindow, readout=document.querySelector('output');
  const get=()=>w.villageStatus?.()?.water;
  const input=(type,init)=>w.document.querySelector('canvas').dispatchEvent(new (type==='wheel'?w.WheelEvent:w.PointerEvent)(type,{...init,cancelable:true,bubbles:true}));
  for(const id of ['headwater','falls','brook','inlet','pond','orbit','lily','lake','island','torrent','high-fall','plunge','estuary','atlas','fly-falls','fly-lake','fly-snow','snow-ridge','putuo','emei','jiuhua','wutai','cave-gate','cave','cave-deep','drop','person','sky','putuo-gold','emei-gold','jiuhua-gold','wutai-gold','emei-face','putuo-face','jiuhua-face','wutai-face','putuo-side','jiuhua-side','wutai-side','emei-side','second-fall','third-fall','fourth-fall','wutai-lotus','emei-lotus','emei-reverse','putuo-figure','emei-figure','wutai-figure','jiuhua-figure','jiuhua-mani','jiuhua-reverse','wutai-air','putuo-air','emei-air','jiuhua-air','fly','snow','race','drift','raft','raft-bridge','raft-inlet','raft-source','raft-pool','raft-fall','arena','arena-12','court','basketball','hunt','rides','dragon','jet','swim','dive','submarine','dragon-dive','fish','court-ground']){
    const b=document.createElement('button');
    b.textContent=id;
    b.onclick=()=>{w.location.hash=id;w.wakeFrames(5)};
    document.querySelector('nav').appendChild(b);
  }
  function bind(name,onclick){
    const b=document.createElement('button');b.textContent=name;b.onclick=onclick;document.querySelector('nav').appendChild(b);
  }
  bind('拉远',()=>input('wheel',{clientX:411,clientY:253,deltaY:743}));
  bind('推近',()=>input('wheel',{clientX:411,clientY:253,deltaY:-421}));
  bind('持续上浮',()=>{
    const key=type=>w.document.querySelector('canvas').dispatchEvent(new w.KeyboardEvent(type,{key:' ',code:'Space',bubbles:true,cancelable:true}));
    key('keydown');
    const start=w.worldFrames;
    const run=()=>{
      if(w.worldFrames-start>=16||get().depth===0){key('keyup');return}
      w.requestAnimationFrame(run);
    };
    w.wakeFrames(21);run();
  });
  bind('游向浅滩',()=>{
    const status=get();
    if(status?.mode!=='swim')return;
    const key=(code,type)=>w.document.querySelector('canvas').dispatchEvent(new w.KeyboardEvent(type,
      {key:code==='KeyS'?'s':'Shift',code,bubbles:true,cancelable:true}));
    const start=w.worldFrames;
    const tick=()=>{
      const s=get();
      if(s?.mode!=='swim'||s.bottom<1.58||s.edge||w.worldFrames-start>=62){
        key('KeyS','keyup');key('ShiftLeft','keyup');return;
      }
      w.requestAnimationFrame(tick);
    };
    key('ShiftLeft','keydown');key('KeyS','keydown');
    w.wakeFrames(68);tick();
  });
  bind('抛竿',()=>{
    const key=type=>w.document.querySelector("canvas").dispatchEvent(new w.KeyboardEvent(type,{code:'KeyF',key:'f',bubbles:true,cancelable:true}));
    key('keydown');key('keyup');w.wakeFrames(10);
  });
  bind('寻石花',()=>{
    const state=()=>w.villageStatus?.().cave;
    if(!state()?.active)return;
    const key=(code,type)=>w.document.querySelector("canvas").dispatchEvent(new w.KeyboardEvent(type,{key:code==='KeyW'?'w':'Shift',code,bubbles:true,cancelable:true}));
    const start=w.worldFrames;
    const tick=()=>{
      const s=state();
      if(!s?.active||s.target<2.7||w.worldFrames-start>=72){key('KeyW','keyup');key('ShiftLeft','keyup');return}
      w.requestAnimationFrame(tick);
    };
    key('ShiftLeft','keydown');key('KeyW','keydown');w.wakeFrames(76);tick();
  });
  bind('前进四十帧',()=>w.wakeFrames(40));
  document.querySelector('button').onclick=()=>w.wakeFrames?.(14);
  document.querySelector('#turn').onclick=()=>{
    const key=(code,press)=>w.document.querySelector("canvas").dispatchEvent(new w.KeyboardEvent(press?'keydown':'keyup',{code,key:code.slice(-1).toLowerCase(),bubbles:true,cancelable:true}));
    key('KeyW',true);
    w.wakeFrames(20);
    const record=()=>{
      const start=w.worldFrames;
      const run=()=>{
        if(w.worldFrames-start===6)key('KeyD',true);
        if(w.worldFrames-start<13)return w.requestAnimationFrame(run);
        key('KeyW',false);key('KeyD',false);
      };run();
    };record();
  };
  document.querySelector('#status').onclick=()=>{
    const gl=w.document.querySelector('canvas')?.getContext('webgl2');
    const s=w.villageStatus?.()||{};
    const {character,mode,stance,roof,ground,under,eye,site,active,skills,skill,magic,martial,snow,ride,race,racing,drift,rafting,calls}=s;
    document.querySelector('pre').textContent=JSON.stringify({character,mode,stance,roof,ground,under,eye,site,active,skills,skill,magic,martial,snow,ride,race,racing,drift,rafting,calls,gl:gl?.getError(),lost:gl?.isContextLost(),frame:w.worldFrames,section:w.waterSection,water:get(),atlas:w.villageStatus?.()?.atlas,cave:w.villageStatus?.()?.cave,flight:w.villageStatus?.()?.flying,realm:w.villageStatus?.()?.realm,errors:w.sceneErrors});
  };
  setInterval(()=>{
    const s=get();
    readout.textContent=[w.resting?'已停帧':'运行中',w.worldFrames,s?.mode||w.location.hash,s?.catching?.phase,s?.depth?.toFixed(2),s?.speed?.toFixed(2),w.sceneErrors?.length?'异常 '+w.sceneErrors[0].slice(0,95):'0 错误'].join('  ');
  },250);
}
http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  res.setHeader('Cache-Control','no-store');
  const emit=(data,type='html')=>{res.setHeader('Content-Type','text/'+type+'; charset=utf-8');res.end(data)};
  if(/^\/ref-(guanyin|dizang|puxian|wenshu)-[0-9]\.html$/.test(url.pathname)){
    const page='checks'+url.pathname;
    if(fs.existsSync(page))return emit(fs.readFileSync(page));
  }
  if(url.pathname==='/blank')return emit('低负载休息');
  if(url.pathname==='/unit'){
    const code=require('esbuild').buildSync({entryPoints:['tools/hydro-checks.js'],bundle:true,write:false,target:'es2020'}).outputFiles[0].text;
    return emit('<meta charset=utf-8><h2>水力学数值核对</h2><pre></pre><script>'+code+'</script>');
  }
  if(url.pathname==='/gallery')return emit(fs.readFileSync('checks/portraits-preview.html'));
  if(url.pathname==='/art'){
    const view=url.searchParams.get('view')?.replace(/[^a-z-]/g,'')||'putuo-face';
    const [w,h]=url.searchParams.has('phone')?[390,768]:url.searchParams.has('large')?[1470,920]:[1100,724];
    return emit('<meta charset="utf-8"><style>body{margin:0;background:#101c1b}iframe{display:block;border:0}</style><iframe title="造像图录" width="'+w+'" height="'+h+'" src="/gallery'+(url.searchParams.has('standing')?'?form=standing':'')+'#'+view+'"></iframe>');
  }
  if(/^\/statue\/(reference\/)?(putuo|jiuhua|emei|wutai)\.glb$/.test(url.pathname)){
    res.setHeader('Content-Type','model/gltf-binary');
    return fs.createReadStream('models/statues/'+url.pathname.slice('/statue/'.length)).pipe(res);
  }
  if(url.pathname==='/glb-checks'){
    const script=require('esbuild').buildSync({entryPoints:['tools/statue-checks.js'],bundle:true,write:false,target:'es2020'}).outputFiles[0].text;
    return emit('<!doctype html><meta charset="utf-8"><title>GLB 核对</title><body><h1>四山造像 · GLB</h1><pre></pre><script>'+script+'</script>');
  }
  if(url.pathname==='/scene'){
    let page=fs.readFileSync(url.searchParams.has('plantBase')?'checks/before-plants.html':url.searchParams.has('baseline')?'checks/7bcff4632929.html':fs.existsSync('checks/atlas-preview.html')?'checks/atlas-preview.html':'checks/world-preview.html','utf8');
    if(url.searchParams.has('section'))page=require('./ride-proof.cjs')(page);
    const fixture='<script>('+observe.toString().replace('short?5:21','short?4:6').replace('short?5:14','short?4:5')+')()</script>';
    let probe='';
    if(url.searchParams.has('botany')){
      delete require.cache[require.resolve('./flora-checks.cjs')];
      probe='<script>('+require('./flora-checks.cjs').probe.toString()+')()</script>';
    }
    return emit(page.replace('</head>',()=>fixture+probe+'</head>'));
  }
  if(url.pathname==='/'){
    const route=(url.searchParams.get('view')||'lake').replace(/[^a-z0-9-]/g,'');
    const size=url.searchParams.has('mobile')?[402,789]:[1024,576];
    const options=new URLSearchParams(url.searchParams);
    options.set('eco','1');options.set('inspect','1');options.set('qa',options.has('section')?'section-hydro':'hydro');
    const controls=['fengdu-checks','stone-checks','atlas-drop-checks','instant-landing-checks','palace-checks','world-play-checks','raft-checks','race-checks','drift-checks','martial-checks','armoury-checks','flora-checks','habitat-checks'].map(name=>{
      const file='./'+name+'.cjs';
      if(!fs.existsSync('tools/'+name+'.cjs'))return '';
      delete require.cache[require.resolve(file)];
      const install=require(file);
      return typeof install==='function'?'('+install+')();':'';
    }).join('');
    return emit('<!doctype html><meta charset=utf-8><title>青潭水体验收</title><style>body{margin:0;background:#252a30;color:#fff}iframe{display:block;border:0}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style><button>推进</button> <button id="turn">游泳转弯</button> <button id="status">读取状态</button> <output></output><nav></nav>'+
      '<iframe title="观山村" width="'+size[0]+'" height="'+size[1]+'" sandbox="allow-scripts allow-same-origin" src="/scene?'+options+'#'+route+'"></iframe><pre></pre><script>('+panel+')();'+controls+'</script>');
  }
  res.writeHead(404);res.end();
}).listen(Number(process.argv[2]||54586),'127.0.0.1',()=>console.log("青潭浏览器插件预览已启动"));
