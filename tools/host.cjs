// One public village plus the registered games. Serve only content-addressed
// documents and assets, without browsing the filesystem or accepting uploads.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {createGunzip}=require('node:zlib'),{pipeline}=require('node:stream');
const types={
  html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',
  bin:'application/octet-stream',jpg:'image/jpeg',mp3:'audio/mpeg',woff2:'font/woff2'
};
const policy="default-src 'none'; style-src 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src blob:; connect-src 'self' data: blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
function serve(req,res,root=__dirname){
  const finish=status=>{res.writeHead(status,{'Cache-Control':'no-store'});res.end()};
  if(!['GET','HEAD'].includes(req.method))return finish(405);
  const url=req.url.split('?')[0];
  if(url==='/favicon.ico')return finish(204);
  const asset=/^\/a\/([a-f0-9]{32})\.(js|bin|jpg|mp3|woff2)$/.exec(url);
  const match=/^\/v\/([a-f0-9]{12})\/?$/.exec(url);
  if(!asset&&!match&&!['/','/index.html'].includes(url))return finish(404);
  const current=()=>{
    let tag;
    try{tag=fs.readFileSync(path.join(root,'current'),'utf8').trim()}catch{return finish(503)}
    if(!/^[a-f0-9]{12}$/.test(tag)||match?.[1]===tag)return finish(503);
    // Preserve query and inherited fragment across updates and retired bookmarks.
    res.writeHead(302,{Location:'/v/'+tag+'/'+req.url.slice(url.length),'Cache-Control':'no-store'});
    res.end();
  };
  if(!asset&&!match)return current();
  const tag=(asset||match)[1],ext=asset?asset[2]:'html';
  const file=asset?path.join(root,'assets',tag+'.'+ext+'.gz'):path.join(root,'releases',tag,'index.html.gz');
  fs.stat(file,(error,stat)=>{
    if(error||!stat.isFile()){
      // Only known retired village versions get a redirect. An arbitrary
      // missing URL (including a missing asset) must still be a real 404.
      if(match)return fs.stat(path.join(root,'retained',tag,'index.html.gz'),(e,s)=>!e&&s.isFile()?current():finish(404));
      return finish(404);
    }
    const zipped=/(?:^|,)\s*gzip\s*(?=,|$|;)/i.test(req.headers['accept-encoding']||'')&&
      !/\bgzip\s*;\s*q=0(?:\.0*)?\s*(?:,|$)/i.test(req.headers['accept-encoding']||'');
    const etag='"guanshan-'+tag+(zipped?'-gz':'')+'"';
    res.setHeader('Content-Type',types[ext]);
    res.setHeader('Cache-Control',asset?'private, max-age=31536000, immutable':'private, max-age=2592000, immutable');
    res.setHeader('ETag',etag);
    res.setHeader('Vary','Accept-Encoding');
    res.setHeader('X-Scene-Version',tag);
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Content-Type-Options','nosniff');
    if(!asset)res.setHeader('Content-Security-Policy',policy);
    if(req.headers['if-none-match']===etag){res.writeHead(304);return res.end()}
    if(zipped){res.setHeader('Content-Encoding','gzip');res.setHeader('Content-Length',stat.size)}
    res.writeHead(200);
    if(req.method==='HEAD')return res.end();
    const stream=fs.createReadStream(file);
    if(zipped)pipeline(stream,res,()=>{});else pipeline(stream,createGunzip(),res,()=>{});
  });
}
module.exports=serve;
if(require.main===module){
  const server=http.createServer((req,res)=>serve(req,res));
  server.requestTimeout=30000;
  server.headersTimeout=12000;
  server.listen(Number(process.env.PORT||3817),process.env.GUANSHAN_HOST||'127.0.0.1');
}
