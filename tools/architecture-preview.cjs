// Local-only contract page. Tests execute in the browser and are never
// bundled into the public village or added to a release directory.
const http=require('node:http');
const path=require('node:path');
const host=require('./host.cjs');
const root=path.resolve(__dirname,'../checks/web');
const bundle=require('esbuild').buildSync({
  entryPoints:[path.resolve(__dirname,'../tests/architecture.browser.js')],
  bundle:true,platform:'browser',write:false,target:'es2020',
}).outputFiles[0].text;
const html='<!doctype html><meta charset="utf-8"><title>村庄架构检查</title><pre>检查中</pre><script>'+
  bundle.replace(/<\/script/gi,'<\\/script')+'</script>';
const port=Number(process.argv[2]||54589);
http.createServer((req,res)=>{
  if(req.url!=='/checks')return host(req,res,root);
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
  res.end(html);
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/checks'));
