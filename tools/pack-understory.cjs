// Convert selected CC0 glTF primitives to a compact archive for the offline viewer.
// Usage: node tools/pack-understory.cjs [path to the unpacked glTF + textures]
const fs=require('node:fs'), path=require('node:path'),zlib=require('node:zlib'),cp=require('node:child_process');
const src=process.argv[2]||'checks/round3/understory';
const source=f=>path.join(src,f);
const read=f=>JSON.parse(fs.readFileSync(source(f)));
const {Vector3,Quaternion}=require('three');
const metadata=[],chunks=[],sources={};
for(const id of ['fern_02','shrub_02','shrub_03','grass_medium_02','pine_tree_01']){
 const file=read(id+'.json'),pine=id==='pine_tree_01';
 const sourceMaps={};
 for(const [key,name,kind] of [['d','','Diffuse'],['a','-alpha','Alpha'],['n','-n','nor_gl']]){
  const asset=file[pine?({d:'twig_diff',a:'twig_alpha',n:'twig_nor_gl'})[key]:kind]['1k'].jpg;
  const input=source(id+'-'+key+'.jpg');
  if(fs.statSync(input).size!==asset.size)throw Error('Incomplete '+input);
  const out='assets/'+id+name+'.webp';
  if(!fs.existsSync(out)||fs.statSync(input).mtimeMs>fs.statSync(out).mtimeMs)
   cp.execFileSync('cwebp',['-quiet','-q',key==='n'?'86':'89',input,'-o',out]);
  sourceMaps[kind]=asset.url;
 }
 sources[id]={source:'https://polyhaven.com/a/'+id,license:'CC0 1.0',maps:sourceMaps};
 if(pine)continue;
 sources[id].model=file.gltf['1k'].gltf.url;
 const gl=read(id+'.gltf'),buf=fs.readFileSync(source(id+'.bin'));
 if(buf.byteLength!==gl.buffers[0].byteLength)throw Error('Incomplete glTF '+id);
 const get=i=>{
  const info=gl.accessors[i],view=gl.bufferViews[info.bufferView];
  if(view.byteStride)throw Error('Interleaved view');
  const C={5126:Float32Array,5123:Uint16Array}[info.componentType];
  return new C(buf.buffer,buf.byteOffset+(view.byteOffset||0)+(info.byteOffset||0),info.count*({VEC3:3,VEC2:2,SCALAR:1})[info.type]);
 };
 for(let j=0;j<gl.meshes.length;j++){
  const node=gl.nodes.find(n=>n.mesh===j),rot=new Quaternion().fromArray(node.rotation||[0,0,0,1]);
  const p=gl.meshes[j].primitives[0];
  const pos=get(p.attributes.POSITION),norm=get(p.attributes.NORMAL),uv=get(p.attributes.TEXCOORD_0),index=get(p.indices);
  const v=new Vector3();
  let yMax=0;
  for(let i=0;i<pos.length;i+=3){
   v.fromArray(pos,i).applyQuaternion(rot).toArray(pos,i);
   yMax=Math.max(yMax,pos[i+1]);
   v.fromArray(norm,i).applyQuaternion(rot).toArray(norm,i);
  }
  const n=pos.length/3,buf16=new Int16Array(n*8);
  for(let i=0;i<n;i++){
    let k=i*8;
    for(let a=0;a<3;a++){
     const value=pos[3*i+a]/yMax;
     if(Math.abs(value)>4)throw Error('Out of range '+id);
     buf16[k+a]=Math.round(8100*value);
     buf16[k+3+a]=Math.round(norm[3*i+a]*31000);
    }
    buf16[k+6]=Math.round(16000*uv[2*i]);
    buf16[k+7]=Math.round(16000*(1-uv[2*i+1]));
  }
  metadata.push([id,n,index.length]);chunks.push(Buffer.from(buf16.buffer),Buffer.from(index.buffer,index.byteOffset,index.byteLength));
  console.log(id,j,n,index.length/3,+yMax.toFixed(2));
 }
}
const head=Buffer.alloc(1024,32);head.write(JSON.stringify(metadata));
fs.writeFileSync('assets/understory.gz',zlib.gzipSync(Buffer.concat([head,...chunks]),{level:9}));
fs.writeFileSync('assets/understory-sources.json',JSON.stringify(sources,null,2)+'\n');
