// Compare real paints of frozen release files in the same browser. Do not use
// renderer.info after the post pass, which reports just one fullscreen quad.
const { chromium }=require('playwright-core');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const [file='index.html',name='new',routes='orbit,person,run,roof,terrain,arena-12',sample='120']=process.argv.slice(2);
const dir='checks/sculta/'+name;
fs.mkdirSync(dir,{recursive:true});
const viewport={width:1366,height:768};
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const errors=[];
 try {
 const page=await browser.newPage({viewport});
 page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
 page.on('console',msg=>{if(msg.type()==='error'){let t=msg.text().slice(0,500);errors.push(t);console.error(t)}});
 if(!file.startsWith('http'))await page.context().setOffline(true);
 await page.addInitScript(()=>{
   const canvas=HTMLCanvasElement.prototype,get=canvas.getContext;
   canvas.getContext=function(kind,...args){
     if(kind!=='webgl2'||window.glStart!=null)return get.call(this,kind,...args);
     window.glStart=performance.now();
     const gl=get.call(this,kind,...args);
     window.glEnd=performance.now();canvas.getContext=get;
     return gl;
   };
   document.addEventListener('DOMContentLoaded',()=>{
     window.domReady=performance.now();
     const main=document.querySelector('main');
     const ready=()=>{if(main.hidden)return;
       window.readyTime=performance.now();
       observer.disconnect();
       requestAnimationFrame(()=>{window.firstRaf=performance.now()});
     };
     const observer=new MutationObserver(ready);
     observer.observe(main,{attributes:true,attributeFilter:['hidden']});ready();
   });
 });
 const url=(file.startsWith('http')?file:pathToFileURL(path.resolve(file)).href)+'?inspect=1&cloudSeed=237';
 await page.goto(url,{timeout:100000});
 await page.waitForFunction(()=>window.firstRaf,null,{timeout:100000});
 const startup=await page.evaluate(()=>{
  const canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2'),debug=gl.getExtension('WEBGL_debug_renderer_info');
  const {readyTime,firstRaf,glStart,glEnd,domReady}=window;
  return {readyMs:Math.round(readyTime),firstRafMs:Math.round(firstRaf),glAt:Math.round(glStart),glInitMs:Math.round(glEnd-glStart),
     domMs:Math.round(domReady),afterContextMs:Math.round(readyTime-glEnd),gpu:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):'unknown',width:canvas.width,height:canvas.height};
 });
 const report={url,viewport,...startup,errors,scenes:{}};
 console.log(JSON.stringify(startup));
 for(const key of routes.split(',')){
   await page.evaluate(hash=>location.hash=hash,key==='run'?'person':key);
   await page.waitForTimeout(400);
   const result=await page.evaluate(async ([n,route])=>{
    const raf=()=>new Promise(requestAnimationFrame);
    const canvas=document.querySelector('canvas');
    const key=(code,pressed)=>canvas.dispatchEvent(new KeyboardEvent(pressed?'keydown':'keyup',{
       code,key:code==='Space'?' ':code.slice(-1).toLowerCase(),bubbles:true,cancelable:true}));
    for(let i=0;i<10;i++)await raf();
    // Same input sequence and camera mode in both builds. Alternate
    // left/right sprints to stay near the forecourt and avoid a wall.
    const running=route==='run',start=window.villageStatus().character;
    let direction='KeyD',travel=0,last=start,peak=0;
    if(running){key(direction,true);key('Space',true)}
    const ts=[];
    for(let i=0;i<=n;i++){
      if(running&&i>0&&i<n&&i%30===0){key(direction,false);direction=direction==='KeyD'?'KeyA':'KeyD';key(direction,true)}
      await raf();ts.push(performance.now())
      if(running&&i%10===0){
        const {character:p,speed}=window.villageStatus();
        travel+=Math.hypot(p.x-last.x,p.z-last.z);last=p;peak=Math.max(peak,Math.hypot(speed.x,speed.z));
      }
    }
    const elapsed=ts[n]-ts[0];
    const ms=ts.slice(1).map((t,i)=>t-ts[i]).sort((a,b)=>a-b),round=x=>Math.round(x*100)/100;
    const frame={frames:n,ms:round(elapsed/n),fps:round(n*1000/elapsed),median:round(ms[Math.floor(n/2)]),p95:round(ms[Math.floor(.95*n)])};
    const gl=document.querySelector('canvas').getContext('webgl2');
    const backups={},counts=[];
    let total,calls;
    for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
     const orig=backups[name]=gl[name];
     const indexed=name.includes('Elements'),instanced=name.endsWith('Instanced');
     gl[name]=function(...args){calls++;total+=args[indexed?1:2]*(instanced?args[indexed?4:3]:1);return orig.apply(this,args)};
    }
    for(let j=0;j<4;j++){total=calls=0;await raf();counts.push({calls,tris:Math.round(total/3)})}
    Object.assign(gl,backups);
    const {mode,eye,site,character,speed}=window.villageStatus();
    const detail={};
    if(running){
      key(direction,false);key('Space',false);
      detail.motion={start,character,speed,travel,peak};
      if(travel<.2||peak<.5)throw Error('No character motion during sprint '+JSON.stringify(detail.motion));
    }
    // Dispatch just after a frame. Count up to the first RAF that observes
    // a new eye position. This is a software latency, not display scanout.
    if(route==='orbit'){
     const samples=[];
     for(let i=0;i<24;i++){
       await raf();
       const code=i%2?'KeyD':'KeyA',x=window.villageStatus().eye.x,t0=performance.now();
       key(code,true);
       for(let j=0;j<10;j++){await raf();if(window.villageStatus().eye.x!==x)break}
       key(code,false);
       if(window.villageStatus().eye.x===x)throw Error('Orbit did not respond');
       samples.push(performance.now()-t0);
     }
     samples.sort((a,b)=>a-b);
     detail.turnMs={median:round((samples[11]+samples[12])/2),p95:round(samples[22])};
    }
    return {mode,site,eye,...frame,counts,...detail};
   },[Number(sample),key]);
   report.scenes[key]=result;
   console.log(key,JSON.stringify(result));
   fs.writeFileSync(dir+'/performance.json',JSON.stringify(report,null,2));
   await page.screenshot({path:dir+'/'+key+'.jpg',quality:93,timeout:30000});
 }
 if(errors.length)throw Error('runtime errors');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
