// Local-only preview. No directory serving, API access or writing.
const fs=require('node:fs'),http=require('node:http'),p=require('node:path');
const routes={'/':'index.html','/chick/index.html':'index.html','/index.html':'../index.html','/frame':'tools/frame.html','/lab':'../checks/puff/lab.html'};
http.createServer((req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1'),route=url.pathname;
 if(route==='/'&&fs.existsSync(p.join(__dirname,'../../index.html'))){
  res.writeHead(302,{'Location':'/chick/index.html'+url.search,'Cache-Control':'no-store'});res.end();return;
 }
 const file=Object.hasOwn(routes,route)?p.join(__dirname,'..',routes[route]):null;
 res.setHeader('Cache-Control','no-store');
 res.setHeader('Content-Type','text/html; charset=utf-8');
 if(!file||!fs.existsSync(file)){res.writeHead(route==='/favicon.ico'?204:404);return res.end()}
 fs.createReadStream(file).pipe(res);
}).listen(Number(process.argv[2]||0),'127.0.0.1',function(){console.log('http://127.0.0.1:'+this.address().port+'/')})
