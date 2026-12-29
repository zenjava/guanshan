// Browser-extension benchmark. One visible, fixed-size frame. Run at the
// browser's native startup cadence, then park the render loop until user input.
const fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {gzipSync,gunzipSync}=require('node:zlib');
const root=path.resolve('checks/web');
const baseline=process.argv[3]||'checks/before-plants.html';
const cases=new Map();
function measure(){
  const now=()=>Math.round(performance.now()),timing={},errors=[],long=[];
  const stats={}, profile=new URLSearchParams(location.search).has('profile');
  const render=window.requestAnimationFrame.bind(window);
  let frames=0,budget=3,hold=false,id=0;
  const pending=new Map();
  const emit=(phase)=>{
    const nav=performance.getEntriesByType('navigation')[0];
    const rows=performance.getEntriesByType('resource');
    const sum=key=>rows.reduce((t,r)=>t+r[key],nav?.[key]||0);
    const stages=Object.fromEntries(performance.getEntriesByType('mark').filter(m=>m.name.startsWith('guanshan:')).map(m=>[m.name.slice(9),Math.round(m.startTime)]));
    const data={phase,route:location.hash,visible:!document.hidden,...timing,frameCount:frames,
      response:Math.round(nav?.responseEnd),fcp:Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime||0),
      transferred:sum('transferSize'),unzipped:sum('decodedBodySize'),requests:rows.length+1,
      cached:rows.filter(r=>!r.transferSize&&r.decodedBodySize).length,
      jpg:rows.filter(r=>/\.jpg\b/.test(r.name)).length,mp3:rows.filter(r=>/\.mp3\b/.test(r.name)).length,
      failed:rows.filter(r=>r.responseStatus>=400).map(r=>r.responseStatus),maxLong:Math.max(0,...long),
      totalBlocking:long.reduce((a,x)=>a+x-50,0),stages,errors,stats};
    parent.postMessage(data,location.origin);
  };
  if(PerformanceObserver.supportedEntryTypes.includes('longtask'))
    new PerformanceObserver(list=>long.push(...list.getEntries().map(r=>Math.round(r.duration)))).observe({type:'longtask',buffered:true});
  const gl=WebGL2RenderingContext.prototype;
  let screen=true;
  const oldBind=gl.bindFramebuffer;
  gl.bindFramebuffer=function(target,buffer){
    if(target===this.FRAMEBUFFER||target===this.DRAW_FRAMEBUFFER)screen=!buffer;
    return oldBind.apply(this,arguments);
  };
  for(const name of ['linkProgram','drawElements','drawArrays']){
    const original=gl[name];
    gl[name]=function(mode,count){
      if(timing[name]==null)timing[name]=now();
      if(screen&&name==='drawElements'&&count===6&&mode===this.TRIANGLES){
        if(!frames++)timing.present=now();
      }
      return original.apply(this,arguments);
    };
  }
  if(profile)for(const name of ['texSubImage2D','texImage2D','generateMipmap','bufferData','getProgramParameter','getUniformLocation','drawElements','checkFramebufferStatus','linkProgram','createShader','compileShader','getShaderParameter','getParameter','getError','texStorage2D','drawElementsInstanced','bindVertexArray','drawArrays','useProgram']){
    const original=gl[name];
    const row=stats[name]=[0,0,0];
    gl[name]=function(){
      if(frames)return original.apply(this,arguments);
      const start=performance.now(),result=original.apply(this,arguments),ms=performance.now()-start;
      row[0]++;row[1]+=ms;row[2]=Math.max(ms,row[2]);
      return result;
    };
  }
  const cancel=window.cancelAnimationFrame.bind(window);
  window.requestAnimationFrame=fn=>{
    if(hold){pending.set(--id,fn);return id}
    return render(fn);
  };
  window.cancelAnimationFrame=k=>k<0?pending.delete(k):cancel(k);
  const resume=()=>{
    if(!timing.interactive)return;
    budget=6;
    if(!hold)return;
    hold=false;
    pending.forEach(fn=>render(fn));pending.clear();
    render(record);
  };
  for(const e of ['keydown','pointerdown','wheel','hashchange'])addEventListener(e,resume,true);
  function record(){
    if(--budget>0)return render(record);
    hold=true;
    setTimeout(()=>emit('已停帧'),100);
  }
  addEventListener('error',e=>{if(e.message)errors.push(e.message.slice(0,100));});
  addEventListener('unhandledrejection',e=>errors.push(String(e.reason).slice(0,100)));
  addEventListener('webglcontextlost',()=>{errors.push('上下文丢失');emit('丢失')},true);
  const added=new MutationObserver(()=>{
    const overlay=document.getElementById('loading');
    if(overlay&&timing.intro===undefined)timing.intro=now();
    if(overlay?.classList.contains('gs-error')){
      timing.failure=now();added.disconnect();emit('失败');return;
    }
    const main=document.querySelector('main');
    if(main&&!main.hidden&&!timing.interactive){
      timing.interactive=now();
      emit('可操作');
      render(()=>render(()=>{timing.painted=now();render(record)}));
    }
    if(!overlay&&timing.interactive){
      timing.overlayGone=now();
      added.disconnect();
      if(hold)emit('已停帧');
    }
  });
  added.observe(document.documentElement,{childList:true,attributes:true,subtree:true,attributeFilter:['hidden','class']});
  addEventListener('DOMContentLoaded',()=>timing.dom=now(),{once:true});
}
function wrapper(url){
  const mode=url.searchParams.get('version')==='old'?'old':'new';
  const route=(url.searchParams.get('route')||'person').replace(/[^a-z0-9-]/gi,'');
  const flags=new URLSearchParams(url.searchParams);
  const size=url.searchParams.has('mobile')?[402,789]:[1024,576];
  return '<!doctype html><meta charset="utf-8"><title>观山 · 打开测量</title><style>html{background:#eff4f0;color:#193e34;font:15px sans-serif}body{margin:0}iframe{border:0;display:block}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:13px/1.4 monospace;max-width:1030px;margin:8px}output{display:block;padding:6px 12px}</style>'+
    '<output>载入 '+mode+'</output><pre>记录导航、绘制、输入与资源传输</pre><iframe title="实测" width="'+size[0]+'" height="'+size[1]+'" src="/'+mode+'?'+flags+'#'+route+'"></iframe>'+
    '<script>addEventListener("message",e=>{if(e.origin!==location.origin||!e.data.phase)return;document.querySelector("output").textContent=e.data.phase+" · '+mode+'";document.querySelector("pre").textContent=JSON.stringify(e.data)})</script>';
}
const cached=new Map();
const serve=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  res.setHeader('Cache-Control','no-store');
  if(url.pathname==='/blank')return res.end('idle');
  if(url.pathname==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(wrapper(url))}
  if(url.pathname.startsWith('/a/')){
    const key=url.searchParams.get('case');
    if(/^(?:once|always|partial)\d+$/.test(key)&&url.pathname.endsWith('.bin')){
      if(!cases.has(key))cases.set(key,url.pathname);
      if(cases.get(key)===url.pathname){
        if(key.startsWith('once')||key.startsWith('partial'))cases.set(key,'done');
        res.writeHead(key.startsWith('partial')?200:503,{'Content-Type':'application/octet-stream'});
        return res.end('test');
      }
    }
    return require('./host.cjs')(req,res,root);
  }
  if(!['/new','/old'].includes(url.pathname)){res.writeHead(404);return res.end()}
  const file=url.pathname==='/old'?baseline:root+'/index.html';
  if(!fs.existsSync(file)){res.writeHead(404);return res.end('package missing')}
  const tag=(url.searchParams.get('case')||'').replace(/\W/g,'');
  const mtime=fs.statSync(file).mtimeMs;
  const key=file+':'+mtime+(url.pathname==='/new'?tag:'');
  if(!cached.has(key)){
    const data=fs.readFileSync(file);
    let doc=(file.endsWith('.gz')?gunzipSync(data):data).toString('utf8');
    if(tag)doc=doc.replace(/\/a\/[a-f0-9]{32}\.(?:js|woff2|bin|jpg|mp3)\b/g,m=>m+'?case='+tag);
    const result=gzipSync(doc.replace('<head>',()=>'<head><script>('+measure.toString()+')()</script>'),{level:4});
    if(cached.size>12)cached.clear();
    cached.set(key,result);
  }
  const doc=cached.get(key);
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Encoding':'gzip','Content-Length':doc.length,
    'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'self'"});
  res.end(doc);
});
serve.listen(Number(process.argv[2]||54591),'127.0.0.1',()=>console.log('首屏测量已就绪'));
