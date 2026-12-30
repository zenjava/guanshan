// A local, test-only build with access to Three.js objects for renderer checks.
// Reuse the exact assets of the standalone page. The lab is never published.
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
module.exports=async function lab(id,run,{route='person',viewport={width:1366,height:768},patch=s=>s}={}){
 const raw=fs.readFileSync('index.html','utf8'),at=raw.lastIndexOf('<script>')+8,end=raw.indexOf('</script>',at);
 assert(at>0&&end>at);
 const main=patch(fs.readFileSync('src/main.js','utf8')).replace("  $('#loading').finish();",
    "  window.lab={T,renderer,sun,camera,render,scene,terrain,walker,flight,hosts,air,drawShadows};$('#loading').finish();");
 const src=require('esbuild').buildSync({stdin:{contents:main,resolveDir:path.resolve('src')},bundle:true,minify:true,target:'es2020',write:false}).outputFiles[0].text;
 const dir=path.resolve('checks/sculta/'+id),filename=path.join(dir,'instrumented.html');
 fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(filename,raw.slice(0,at)+src.replaceAll('</script','<\\/script')+raw.slice(end));
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const errors=[];
 try{
   const p=await b.newPage({viewport});await p.context().setOffline(true);
   p.on('pageerror',e=>{errors.push(e.message);console.error(e)});
   p.on('console',e=>{if(e.type()==='error'){errors.push(e.text());console.error(e.text().slice(0,400))}});
   await p.goto(pathToFileURL(filename).href+'?inspect=1#'+route,{timeout:110000});
   await p.waitForFunction(()=>!!window.lab,undefined,{timeout:100000});
   await run(p,dir);
   assert.deepEqual(errors,[]);
 }finally{await b.close()}
};
