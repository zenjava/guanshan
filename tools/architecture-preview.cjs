// Local-only contract page. Tests execute in the browser and are never
// bundled into the public village or added to a release directory.
const http=require('node:http');
const path=require('node:path');
const host=require('./host.cjs');
const fs=require('node:fs');
const {gunzipSync}=require('node:zlib');
const root=path.resolve(__dirname,'../checks/web');
const bundle=require('esbuild').buildSync({
  entryPoints:[path.resolve(__dirname,'../tests/architecture.browser.js')],
  loader:{'.html':'text','.css':'text'},
  bundle:true,platform:'browser',write:false,target:'es2020',
}).outputFiles[0].text;
const html='<!doctype html><meta charset="utf-8"><title>村庄架构检查</title><pre>检查中</pre><script>'+
  bundle.replace(/<\/script/gi,'<\\/script')+'</script>';
const port=Number(process.argv[2]||54589);
http.createServer((req,res)=>{
  const route=req.url.split('?')[0];
  const sample=/^\/frames\/([a-f0-9]{12})\/?$/.exec(route);
  let body=html;
  if(sample){
    const file=path.join(root,'releases',sample[1],'index.html.gz');
    if(!fs.existsSync(file)){res.writeHead(404);res.end();return}
    const probe=fs.readFileSync(path.resolve(__dirname,'../tests/frame-sample.browser.js'),'utf8');
    body=gunzipSync(fs.readFileSync(file)).toString().replace('</body>',()=>'<script>'+probe+'</script></body>');
  }else if(route==='/frame-report'){
    body='<!doctype html><meta charset="utf-8"><output></output><script>document.querySelector("output").textContent=decodeURIComponent(location.hash.slice(1))</script>';
  }else if(route!=='/checks')return host(req,res,root);
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
  res.end(body);
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/checks'));
