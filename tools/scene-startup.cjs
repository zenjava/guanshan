// Each trial uses a new temporary browser profile. A new page in a warm
// profile benefits from the previous build's compiled shader cache.
const {chromium}=require('playwright-core'),{pathToFileURL}=require('node:url');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [id,...inputs]=process.argv.slice(2);
if(!inputs.length)throw Error('Usage: node tools/scene-startup.cjs series path1 path2 ...');
const root=path.resolve('checks/sculta/'+id);
fs.mkdirSync(root,{recursive:true});
async function trial(file){
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const errors=[];
 try{
  const p=await b.newPage({viewport:{width:1366,height:768}});
  await p.context().setOffline(true);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))});
  await p.addInitScript(()=>{
    const marks=window.timings={};
    const canvas=HTMLCanvasElement.prototype,context=canvas.getContext;
    canvas.getContext=function(type,...args){
      if(type!=='webgl2')return context.call(this,type,...args);
      marks.contextAt=Math.round(performance.now());
      const gl=context.call(this,type,...args);
      marks.contextMs=Math.round(performance.now())-marks.contextAt;
      canvas.getContext=context;
      return gl;
    };
    const proto=WebGL2RenderingContext.prototype;
    for(const f of ['linkProgram','drawElements','drawArrays']){
     const old=proto[f];
     proto[f]=function(){marks[f]=Math.round(performance.now());proto[f]=old;return old.apply(this,arguments)};
    }
    document.addEventListener('DOMContentLoaded',()=>{
      marks.parsed=Math.round(performance.now());
      const main=document.querySelector('main');
      const observe=new MutationObserver(()=>{if(!main.hidden){
        marks.ready=Math.round(performance.now());observe.disconnect();
        requestAnimationFrame(()=>requestAnimationFrame(()=>{marks.painted=Math.round(performance.now())}));
      }});
      observe.observe(main,{attributes:true,attributeFilter:['hidden']});
    });
  });
  await p.goto(pathToFileURL(path.resolve(file)).href,{waitUntil:'domcontentloaded',timeout:90000});
  await p.waitForFunction(()=>window.timings?.painted,undefined,{timeout:100000});
  assert.deepEqual(errors,[]);const row=await p.evaluate(()=>window.timings);
  console.log(file,JSON.stringify(row));return {file,...row};
 }finally{await b.close()}
}
(async()=>{const results=[];for(const file of inputs){
  results.push(await trial(file));
  fs.writeFileSync(root+'/startup.json',JSON.stringify(results,null,2));
}})().catch(e=>{console.error(e);process.exitCode=1});
