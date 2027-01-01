const fs=require('node:fs'),z=require('node:zlib');
const {MeshoptSimplifier:opt}=require('meshoptimizer');
const {buildSync}=require('esbuild');
const code=buildSync({stdin:{resolveDir:__dirname,contents:`
 export {sculpture} from './sculpt.js'
 export {data} from './data.js'
 export {volume} from './fins.js'
 export {occlude} from './coat.js'
 export {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
`},bundle:true,platform:'node',write:false,format:'cjs'}).outputFiles[0].text;
const fixture={exports:{}};
new Function('module','exports','require',code)(fixture,fixture.exports,require);
const {sculpture,data,volume,occlude,GLTFLoader}=fixture.exports;
global.self=global;
// The original atlas is copied byte-for-byte, no rasterization needed.
global.createImageBitmap=async blob=>blob;
const blocks=[],book={};
function put(a){
 const bytes=Buffer.from(a.buffer,a.byteOffset,a.byteLength);
 blocks.push(bytes);
 return bytes.length;
}
function reduce(g,target){
 const {position:p,color:c,uv}=g.attributes;
 const attr=c||uv;
 const [idx]=opt.simplifyWithAttributes(new Uint32Array(g.index.array),p.array,3,attr.array,attr.itemSize,c?[.09,.09,.09]:[.15,.15],null,Math.min(g.index.count,target*3),target<1000?.032:target<4000?.015:.006,['Prune']);
 if(!idx.length)throw Error("empty surface");
 const [remap,n]=opt.compactMesh(idx);
 if(n>65535)throw Error('index overflow '+n);
 const xyz=new Int16Array(n*3),rgb=c?new Uint8Array(n*3):new Uint16Array(n*2);
 const scale=Math.max(...g.boundingBox.max.toArray().map(Math.abs),...g.boundingBox.min.toArray().map(Math.abs))/32767;
 for(let i=0;i<p.count;i++){
   const j=remap[i];if(j>=n)continue;
   for(let k=0;k<3;k++)xyz[j*3+k]=Math.round(p.array[i*3+k]/scale);
   if(c)for(let k=0;k<3;k++)rgb[j*3+k]=Math.round(255*Math.sqrt(Math.min(1,Math.max(0,c.array[i*3+k]))));
   else for(let k=0;k<2;k++)rgb[j*2+k]=Math.round(65535*uv.array[i*2+k]);
 }
 put(xyz);put(rgb);put(new Uint16Array(idx));
 return [n,idx.length,scale];
}
(async()=>{
 await opt.ready;
 for(const [id,[name,L,,latin]] of data.entries()){
  let raw,atlas,geometry;
  if([2,4,5,10,11,12].includes(id)){
   const b=fs.readFileSync(process.argv[2]+'/'+latin.toLowerCase().replace(' ','_')+'.glb');
   const gltf=await new GLTFLoader().parseAsync(Uint8Array.from(b).buffer,'');
   const m=gltf.scene.children[0];
   raw=m.geometry;raw.center();raw.computeBoundingBox();
   const scale=L/(raw.boundingBox.max.x-raw.boundingBox.min.x);
   raw.rotateY(Math.PI);raw.scale(scale,scale,scale);
   if(id>=10){
    geometry=volume(raw,id,L);
    const doc=gltf.parser.json,view=doc.bufferViews[doc.images[0].bufferView],at=28+b.readUInt32LE(12)+view.byteOffset;
    atlas=b.subarray(at,at+view.byteLength);
   }
  }
  geometry??=sculpture(id,L,raw).geometry;
  if([0,2,4,5,6,7,8,9,14,15,17,18,19,20].includes(id))occlude(geometry);
  geometry.computeBoundingBox();
  const tex=atlas?put(atlas):0;
  const levels=[550,4800,21000].map(n=>reduce(geometry,n));
  book[name]={id,L,tex,base:-geometry.boundingBox.min.y,levels};
  console.log(name,levels.map(a=>a[1]/3));
 }
 const bytes=Buffer.concat([Buffer.from(JSON.stringify(book)+'\n'),...blocks]);
 fs.writeFileSync('assets/marine.pack',z.gzipSync(bytes,{level:9}));
})().catch(e=>{console.error(e);process.exitCode=1});
