const {buildChecked}=require('./technical-layers.cjs');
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
  const priority=['relief.gz','fanzai.gz','lightField.gz','understory.gz','sapling.gz','canopy.gz','plantLevels.gz',
    'bark.webp',...['sapling-leaves','shrub_02','shrub_03'].flatMap(k=>[k+'.webp',k+'-alpha.webp']),'sky.hdr'];
  for(const name of [...priority,...filesIn.filter(name=>!priority.includes(name))]){
    const id=name.split('.')[0],raw=read('assets/'+name);
    const bytes=id==='sky'?require('./sky-pack.cjs')(raw):
      id==='lightField'?require('./light-packet.cjs')(raw):raw;
    if(id==='sky'){
      flush();
      // Split on colour plane boundaries. One very long request used to
      // monopolize its connection and delay the reflection probe bake.
      const stride=bytes.readUInt16LE(2)*bytes.readUInt16LE(4)*2;
      for(let i=0;i<3;i++){
        const part=bytes.subarray(i?bytes.length-(3-i)*stride:0,bytes.length-(2-i)*stride);
        terrain.push([add('bin',part),[['sky'+i,part.length]]]);
      }
      continue;
    }
    if(id==='alpine'||id==='alpine-sun-n'){
      snow.push([add('bin',bytes),[[id,bytes.length]]]);continue;
    }
    if(size+bytes.length>1152*1024)flush();
    pieces.push({id,bytes});size+=bytes.length;
  }
  flush();
  // Start the first two sky bands alongside the model. The third follows
  // the smaller CPU texture inputs, ahead of GPU-only albedos.
  const firstSky=terrain.findIndex(([,items])=>items[0][0]==='sky0');
  if(firstSky>=0)terrain.splice(3,0,...terrain.splice(firstSky,2));
  // Keep the large per-vertex tables out of the main JS parse. Only
  // download the set appropriate to the selected model. Keep all vertices.
  const {visibility}=require('../src/world/atlas/rendering/statues/statue-visibility.js');
  const {palmVertices,palmTriangles}=require('../src/world/atlas/rendering/statues/dayuan-palm-data.js');
  function artPack(reference){
    const entries=[['palmVertices',palmVertices],['palmTriangles',palmTriangles]];
    for(const [key,{count,data}] of Object.entries(visibility)){
      if(key.startsWith('reference-')===reference)entries.push([key,data,count]);
    }
    const pieces=entries.map(([,b64])=>Buffer.from(b64,'base64'));
    return [add('bin',Buffer.concat(pieces)),entries.map(([key,,count],i)=>[key,pieces[i].length,count])];
  }
  const art=[artPack(false),artPack(true)];
  const moon=add('jpg',read('assets/lroc_color_2k.jpg'));
  function script(studio,human=false){
    const bundle=buildChecked(esbuild,{...config,define:{HUMAN_ONLY:String(human),STUDIO_ONLY:String(studio),SPLIT_ART:String(!studio)}}).text;
    const data=Buffer.from(bundle.replace('data:image/jpeg;base64,__LUNAR_MAP__',moon));
    return [add('js',data),'sha256-'+Buffer.from(hash(data),'hex').toString('base64')];
  }
  const targets=[script(false),script(true),script(false,true)];
  const worker=add('js',buildChecked(esbuild,{
    stdin:{contents:"import './src/app/startup/geometry-sky.js';import './src/app/startup/geometry-worker.js';",resolveDir:process.cwd()},
    minify:true,bundle:true,write:false,target:'es2020'
  }).contents);
  const starter=buildChecked(esbuild,{...config,entryPoints:['tools/web-starter.cjs'],
    define:{WORKER_URL:JSON.stringify(worker),SCENE_TARGETS:JSON.stringify(targets)}}).text.replaceAll('</script','<\\/script');
  // Start the integrity-checked entry while the rest of the HTML streams.
  // Portrait URLs request their own bundle and never download the village.
  function preload(targets,initial){
    const query=new URLSearchParams(location.search);
    const studio=query.get('human')==='1'?2:Number(query.get('portraits')==='1');
    const [href,integrity]=targets[+studio];
    const link=attrs=>document.head.append(Object.assign(document.createElement('link'),{rel:'preload'},attrs));
    link({href,integrity,as:'script',fetchPriority:'high'});
    if(!studio)for(const url of initial)link({href:url,as:'fetch',crossOrigin:'anonymous'});
  }
  const hints=JSON.stringify(terrain.slice(0,3).map(([url])=>url));
  const early='<script>('+preload.toString()+')('+JSON.stringify(targets)+','+hints+')</script>';
  const html=template
    .replace('</title>',()=>'</title>'+early)
    .replace(/<style id="village-brush">[^]*?<\/style>/,()=>'<style id="village-brush">'+css+'</style>')
    .replace(/<script>document.getElementById\('loading'\)\.stage\([^)]+\)<\/script>/g,'')
    .replace('__MARINE__',()=>JSON.stringify(add('bin',read('assets/marine.pack'))))
    .replace('__HUMANS__',()=>JSON.stringify(require('./human-pack.cjs')(add)))
    .replace('__MATERIALS__',()=>JSON.stringify({terrain,snow,art}))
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
