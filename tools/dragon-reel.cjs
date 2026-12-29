// A portable, offline demo. Only the optional loopback fixture accepts frames.
const fs = require('node:fs'), path = require('node:path');
const dir = path.resolve(__dirname, '../checks');
fs.mkdirSync(dir, {recursive:true});
const font = 'node_modules/@fontsource/ma-shan-zheng/';
const read = p=>fs.readFileSync(p,'utf8');
const book=process.argv.includes('--book');
const entry=book?'tools/skill-book':'tools/dragon-reel';
const file = path.join(dir,book?'观山武录.html':'降龙十八掌.html');
const render = () => {
  const js=require('esbuild').buildSync({entryPoints:[entry+'.js'],bundle:true,
    minify:true,write:false,target:'es2020'}).outputFiles[0].text;
  return read(entry+'.html')
    .replace('__FONT__',()=>fs.readFileSync(font+'files/ma-shan-zheng-chinese-simplified-400-normal.woff2').toString('base64'))
    .replace('__DEMO__',()=>js.replaceAll('</script','<\\/script'))+
    '\n<!--\n'+[read('LICENSE'),read(font+'LICENSE'),read('node_modules/three/LICENSE')].join('\n')+'\n-->';
};
fs.writeFileSync(file, render());
if (process.argv.includes('--studio')) {
  const folder=fs.mkdtempSync(path.join(dir,book?'skill-book-':'xl-reel-'));
  const port=book?54588:54587;
  const origin='http://127.0.0.1:'+port;
  const allow=require('node:crypto').randomUUID();
  const server = require('node:http').createServer((req,res)=>{
    const fail=()=>{res.statusCode=400;res.end()};
    if (req.headers.host!=='127.0.0.1:'+port)return fail();
    res.setHeader('Cache-Control','no-store');
    if(req.method==='GET'&&req.url==='/film'){
      const pathToFilm=path.join(dir,'降龙十八掌-金龙.mp4');
      if(!fs.existsSync(pathToFilm))return fail();
      res.setHeader('Content-Type','text/html;charset=utf-8');
      res.setHeader('Content-Security-Policy',"frame-ancestors 'none'");
      res.end('<!doctype html><title>金龙视频回看</title><style>body{background:#121d26;color:white}video{width:min(100%,1120px);display:block}</style><video muted controls playsinline></video><output></output><button>全速</button><button>慢镜</button><button>特写</button><script>'+
        'const film=document.querySelector("video"),label=document.querySelector("output");'+
        'film.onloadeddata=()=>{film.currentTime=.4};film.onerror=()=>{label.textContent="无法解码"};'+
        'film.onseeked=()=>{label.textContent=[film.videoWidth,film.videoHeight,film.duration,film.currentTime].join(" / ")};'+
        'document.querySelectorAll("button").forEach((b,i)=>b.onclick=()=>{film.currentTime=[.4,5.9,11.9][i]});'+
        'film.src="data:video/mp4;base64,'+fs.readFileSync(pathToFilm).toString('base64')+'";</script>');
      return;
    }
    if(req.method==='GET'&&req.url==='/'){
      res.setHeader('Content-Type','text/html;charset=utf-8');
      res.setHeader('Content-Security-Policy',"frame-ancestors 'none'");
      res.end(read(file).replace('<body>',()=>'<body data-studio="'+allow+'">'));return;
    }
    const match=req.url.match(/^\/frames\/(\d{4})$/);
    if(!match||req.method!=='POST'||req.headers.origin!==origin||req.headers['x-studio']!==allow||
      req.headers['content-type']!=='image/jpeg'||+match[1]>=480||
      !(Number(req.headers['content-length'])<=1800000))return fail();
    const chunks=[];
    req.on('data',c=>chunks.push(c));
    req.on('end',()=>{
      const jpeg=Buffer.concat(chunks);
      if(jpeg[0]!==255||jpeg[1]!==216)return fail();
      fs.writeFileSync(path.join(folder,match[1]+'.jpg'),jpeg);
      res.end('ok');
    });
  });
  server.listen(port,'127.0.0.1',()=>console.log('Studio',folder));
}
