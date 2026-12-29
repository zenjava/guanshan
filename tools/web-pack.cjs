// Online companion to the self-contained HTML. Small files travel together,
// large resources stay independently cacheable across village revisions.
// Only manifest entries are deployed. No photographs are stored in Git.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const esbuild=require('esbuild'),crypto=require('node:crypto');
const hash=data=>crypto.createHash('sha256').update(data).digest('hex');
const read=name=>fs.readFileSync(name);
const output='checks/web';
module.exports=function publish({config,font,template,notices,noPhotos}){
  fs.mkdirSync(output+'/assets',{recursive:true});
  const files=new Map();
  function add(type,data){
    const digest=hash(data),name=digest.slice(0,32)+'.'+type;
    const target=output+'/assets/'+name+'.gz';
    if(!files.has(name)){
      const body=zlib.gzipSync(data,{level:type==='js'||type==='bin'?5:1});
      files.set(name,{sha:digest,gzip:hash(body),bytes:body.length});
      fs.writeFileSync(target,body);
    }
    return '/a/'+name;
  }
  function directory(dir,format){
    if((noPhotos&&format==='jpg')||!fs.existsSync(dir))return '{}';
    return JSON.stringify(Object.fromEntries(fs.readdirSync(dir).sort()
      .filter(name=>name.endsWith('.'+format))
      .map(name=>[path.basename(name,'.'+format),add(format,read(dir+'/'+name))]))).replaceAll('<','\\u003c');
  }
  // CSS unicode-range keeps the original brush face and downloads only the
  // shards containing glyphs actually used in the current interface.
  const face=read(font+'/index.css').toString().split(/(?=@font-face)/)
    .filter(row=>row.includes('chinese-simplified-400-normal-'))
    .map(row=>row.replace("'Ma Shan Zheng'",'brush')
      .replace(/url\(\.\/(files\/[a-z0-9.-]+)\)/,(_,name)=>'url('+add('woff2',read(font+'/'+name))+')')).join('');
  if(!face.includes('/a/'))throw Error('Missing brush shards');
  const css=esbuild.transformSync(face,{loader:'css',minify:true}).code;
  const terrain=[],snow=[];
  let pieces=[],size=0;
  function flush(){
    if(!pieces.length)return;
    terrain.push([add('bin',Buffer.concat(pieces.map(p=>p.bytes))),pieces.map(p=>[p.id,p.bytes.length])]);
    pieces=[];size=0;
  }
  const filesIn=fs.readdirSync('assets').filter(name=>/\.(webp|hdr|gz)$/.test(name)).sort();
  const priority=['relief.gz','sky.hdr','fanzai.gz','lightField.gz'];
  for(const name of [...priority,...filesIn.filter(name=>!priority.includes(name))]){
    const id=name.split('.')[0],bytes=read('assets/'+name);
    if(id==='alpine'||id==='alpine-sun-n'){
      snow.push([add('bin',bytes),[[id,bytes.length]]]);continue;
    }
    if(size+bytes.length>1152*1024)flush();
    pieces.push({id,bytes});size+=bytes.length;
  }
  flush();
  const moon=add('jpg',read('assets/lroc_color_2k.jpg'));
  function script(studio){
    const bundle=esbuild.buildSync({...config,define:{STUDIO_ONLY:String(studio)}}).outputFiles[0].text;
    const data=Buffer.from(bundle.replace('data:image/jpeg;base64,__LUNAR_MAP__',moon));
    return [add('js',data),'sha256-'+Buffer.from(hash(data),'hex').toString('base64')];
  }
  const targets=[script(false),script(true)];
  const starter=esbuild.transformSync('('+require('./web-starter.cjs').toString()+')('+JSON.stringify(targets)+')',
    {minify:true,target:'es2020'}).code;
  const html=template
    .replace(/<style id="village-brush">[^]*?<\/style>/,()=>'<style id="village-brush">'+css+'</style>')
    .replace(/<script>document.getElementById\('loading'\)\.stage\([^)]+\)<\/script>/g,'')
    .replace('__MATERIALS__',()=>JSON.stringify({terrain,snow}))
    .replace('__AUDIO__',()=>directory('assets/sound','mp3'))
    .replace('__REFS__',()=>directory('photos','jpg'))
    .replace('__COURT_PHOTOS__',()=>directory('photos/courts','jpg'))
    .replace('/*SCRIPT*/',()=>starter)+notices;
  const doc=Buffer.from(html);
  const v=hash(doc).slice(0,12),gzip=zlib.gzipSync(doc,{level:6});
  fs.writeFileSync(output+'/index.html',doc);
  fs.writeFileSync(output+'/index.html.gz',gzip);
  fs.writeFileSync(output+'/manifest.json',JSON.stringify({
    v,hex:hash(doc),gzip:hash(gzip),bytes:doc.length,compressed:gzip.length,assets:Object.fromEntries(files),
  },null,2));
  console.log('网页',v,'入口压缩字节',gzip.length,'资源包',terrain.length,'离线与在线均已构建');
};
