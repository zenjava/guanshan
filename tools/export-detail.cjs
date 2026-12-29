// Generate a self-contained glTF 2.0 binary and verify in an offline browser.
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
const root='checks/sculta/portable';
fs.mkdirSync(root,{recursive:true});
const assets={};
for(const name of fs.readdirSync('assets')){
 if(!/^(?:sky\.hdr|fanzai\.gz|(?:brick|granite|step|wood|stain)(?:-arm|-n)?\.webp)$/.test(name))continue;
 assets[name.split('.')[0]]=fs.readFileSync('assets/'+name).toString('base64');
}
const font=fs.readFileSync('node_modules/@fontsource/ma-shan-zheng/files/ma-shan-zheng-chinese-simplified-400-normal.woff2').toString('base64');
const source=require('esbuild').buildSync({entryPoints:['sculta/portable.mjs'],bundle:true,write:false,minify:true,target:'es2020'}).outputFiles[0].text;
const file=path.resolve(root+'/glb.html');
fs.writeFileSync(file,'<!doctype html><meta charset="utf-8"><style>@font-face{font-family:brush;src:url(data:font/woff2;base64,'+font+')}</style><script type="application/json" id="materials">'+JSON.stringify(assets)+'</script><script>'+source.replaceAll('</script','<\\/script')+'</script>');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const page=await browser.newPage({acceptDownloads:true});
  await page.context().setOffline(true);
  page.on('pageerror',e=>console.error(e));
  const event=page.waitForEvent('download',{timeout:130000});event.catch(()=>{});
  await page.goto(pathToFileURL(file).href,{timeout:100000});
  await page.waitForFunction(()=>window.report||window.failure,null,{timeout:120000});
  const {ok,error}=await page.evaluate(()=>({ok:window.report,error:window.failure}));
  if(error)throw Error(error);
  const out='sculta/fanzai-detailed.glb';
  const download=await event;
  await download.saveAs(root+'/candidate.glb');
  const data=fs.readFileSync(root+'/candidate.glb');
  assert.equal(data.length,ok.bytes);
  assert.equal(data.toString('ascii',0,4),'glTF');
  const json=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)));
  assert.equal(json.asset.version,'2.0');
  const packed=require('node:zlib').gunzipSync(fs.readFileSync('assets/fanzai.gz'));
  const {list}=JSON.parse(packed.toString('utf8',4,packed.readUInt32LE(0)));
  assert.equal(ok.triangles,list.reduce((n,row)=>n+row.indices/3,0));
  assert(json.images.every(i=>i.bufferView!==undefined&&!i.uri));
  assert(json.buffers.every(i=>!i.uri));
  console.log(ok);
  fs.writeFileSync(root+'/report.json',JSON.stringify(ok,null,2));
  fs.copyFileSync(root+'/candidate.glb',out);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
