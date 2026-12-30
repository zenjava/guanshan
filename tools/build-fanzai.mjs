// Build the offline mesh once. No Sculta WASM, GLB parser or tessellator is
// shipped to the players. All attributes, roof spans and bounds are preserved.
import {createRequire} from 'node:module';
import {gzipSync} from 'node:zlib';
import {writeFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {buildSync} from 'esbuild';
import {compile} from '../sculta/compile.mjs';
const require=createRequire(import.meta.url);
const assembly=await compile();
const src=buildSync({
 stdin:{contents:"export {buildHouse} from './src/world/village/rendering/house.js';export {scene,flush} from './src/world/graphics/model.js';",resolveDir:process.cwd()},
 bundle:true,write:false,platform:'node',
}).outputFiles[0].text;
const mod={exports:{}};
new Function('module','require',src)(mod,require);
const {buildHouse,scene,flush}=mod.exports;
buildHouse(assembly);flush();
const groups=new Map();
for(const mesh of scene.children){
 const name=mesh.material.name;
 let row=groups.get(name);
 if(!row)groups.set(name,row={name,vertices:0,indices:0,roofs:[],items:[]});
 const g=mesh.geometry;
 for(const [id,a,b] of mesh.userData.roofs??[])row.roofs.push([id,a+row.indices,b+row.indices]);
 row.items.push(g);row.vertices+=g.attributes.position.count;row.indices+=g.index.count;
}
const chunks=[],list=[];
let bytes=0;
function add(array){
 const size=array.byteLength,offset=bytes;
 chunks.push(Buffer.from(array.buffer,array.byteOffset,size));
 bytes+=size;
 if(bytes%4){const pad=4-bytes%4;chunks.push(Buffer.alloc(pad));bytes+=pad}
 return offset;
}
for(const {name,vertices,indices,items,roofs} of groups.values()){
 const offsets=[];
 let min=[Infinity,Infinity,Infinity],max=min.map(a=>-a);
 for(const [field,dim] of [['position',3],['normal',3],['color',3],['uv',2]]){
   const f=new Float32Array(vertices*dim);let start=0;
   for(const g of items){
     const src=g.attributes[field].array;
     f.set(src,start);start+=src.length;
   }
   assert(start===f.length&&f.every(Number.isFinite),name+' '+field);
   if(field==='position')for(let j=0;j<f.length;j++){
     const i=j%3;min[i]=Math.min(min[i],f[j]);max[i]=Math.max(max[i],f[j]);
   }
   offsets.push(add(f));
 }
 const idx=vertices>65535?new Uint32Array(indices):new Uint16Array(indices);
 let k=0,base=0;
 for(const g of items){
   for(const i of g.index.array){assert(i<g.attributes.position.count);idx[k++]=base+i}
   base+=g.attributes.position.count;
 }
 // Store modular differences at native width. Repeated tile and moulding
 // topology then compresses identically regardless of the base vertex.
 for(let i=idx.length-1;i>0;i--)idx[i]-=idx[i-1];
 offsets.push(add(idx));
 list.push({name,offsets,vertices,indices,min,max,roofs});
}
const json=Buffer.from(JSON.stringify({version:2,list}),'utf8');
const header=Buffer.alloc((json.length+7)&~3,32);
header.writeUInt32LE(header.length);json.copy(header,4);
const raw=Buffer.concat([header,...chunks]),gz=gzipSync(raw,{level:6});
writeFileSync('assets/fanzai.gz',gz);
console.log('FanzaiLou',list.length,'batches,',list.reduce((n,g)=>n+g.indices/3,0),'triangles,',gz.length,'bytes');
