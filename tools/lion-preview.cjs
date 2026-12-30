// Build from the working tree for one-shot inspection in a browser extension.
// The server never spins an animation loop and only listens on loopback.
const http=require('node:http'),esbuild=require('esbuild');
const page='<!doctype html><meta charset="utf-8"><title>狮岩 · 雄狮观察</title><style>body{background:#19221f;color:white;font:14px system-ui;margin:0}nav{padding:9px}button{background:#314538;color:white;border:0;padding:9px;margin:0 5px 0 0;border-radius:9px;cursor:pointer}output{display:block;padding:6px}</style><nav></nav><output>等待模型</output><script src="/study.js"></script>';
http.createServer((req,res)=>{
  res.setHeader('Cache-Control','no-store');
  if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(page)}
  else if(req.url==='/study.js'){
    res.setHeader('Content-Type','text/javascript; charset=utf-8');
    try{
      const js=esbuild.buildSync({entryPoints:['tools/lion-study.js'],bundle:true,write:false,target:'es2020',minify:true});
      res.end(js.outputFiles[0].text);
    }catch(e){res.statusCode=500;res.end(String(e))}
  }else{res.statusCode=204;res.end()}
}).listen(54585,'127.0.0.1',()=>console.log('http://127.0.0.1:54585/'));
