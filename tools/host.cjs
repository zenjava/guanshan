// Single-purpose viewer. Only registered, content-addressed scene documents are served.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {createGunzip}=require('node:zlib'),{pipeline}=require('node:stream');
const root=path.resolve(__dirname,'releases');
const server=http.createServer((req,res)=>{
  const finish=status=>{res.writeHead(status,{'Cache-Control':'no-store'});res.end()};
  if(!['GET','HEAD'].includes(req.method))return finish(405);
  const url=req.url.split('?')[0];
  if(url==='/favicon.ico')return finish(204);
  const match=/^\/v\/([a-f0-9]{12})\/?$/.exec(url);
  if(!match&&!['/','/index.html'].includes(url))return finish(404);
  let tag;
  try{
    tag=match?match[1]:fs.readFileSync(path.join(__dirname,'current'),'utf8').trim();
    if(!/^[a-f0-9]{12}$/.test(tag))return finish(503);
  }catch{return finish(503)}
  // The paired mini-game derives its return path from the village version.
  // Send a temporary redirect (never cached). Browsers keep the fragment,
  // e.g. /#atlas opens /v/<current>/#atlas even after a deployment.
  if(!match){
    const query=req.url.slice(url.length);
    res.writeHead(302,{'Location':'/v/'+tag+'/'+query,'Cache-Control':'no-store'});
    return res.end();
  }
  const file=path.join(root,tag,'index.html.gz');
  fs.stat(file,(error,stat)=>{
    if(error||!stat.isFile())return finish(404);
    const zipped=/\bgzip\b/.test(req.headers['accept-encoding']||'');
    const etag='"guanshan-'+tag+(zipped?'-gz':'')+'"';
    res.setHeader('Content-Type','text/html; charset=utf-8');
    res.setHeader('Cache-Control',match?'private, max-age=2592000, immutable':'private, no-cache');
    res.setHeader('ETag',etag);
    res.setHeader('Vary','Accept-Encoding');
    res.setHeader('X-Scene-Version',tag);
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'self' data: blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
    if(req.headers['if-none-match']===etag){res.writeHead(304);return res.end()}
    if(zipped){res.setHeader('Content-Encoding','gzip');res.setHeader('Content-Length',stat.size)}
    res.writeHead(200);
    if(req.method==='HEAD')return res.end();
    const stream=fs.createReadStream(file);
    if(zipped)pipeline(stream,res,()=>{});else pipeline(stream,createGunzip(),res,()=>{});
  });
});
server.requestTimeout=30000;
server.headersTimeout=12000;
server.listen(Number(process.env.PORT||3817),process.env.GUANSHAN_HOST||'127.0.0.1');
